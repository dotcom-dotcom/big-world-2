const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const port = 36000 + Math.floor(Math.random() * 12000);
const base = 'http://127.0.0.1:' + port;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dtt-party-browser-'));
const server = spawn(process.execPath, [path.join(root, 'server.js')], {
  cwd: root,
  env: { ...process.env, PORT: String(port), DATA_FILE: path.join(tmp, 'data.json'), SUPABASE_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe']
});
let logs = '';
server.stdout.on('data', d => logs += d);
server.stderr.on('data', d => logs += d);
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function waitServer() {
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) throw new Error('Server exited: ' + logs);
    try { if ((await fetch(base + '/api/ping')).ok) return; } catch (_) {}
    await sleep(150);
  }
  throw new Error('Server did not start: ' + logs);
}
async function makeClient(browser, index) {
  const context = await browser.newContext();
  const uid = 'partybot' + String(index).padStart(2, '0') + 'abcdef';
  const tok = (index.toString(16).padStart(2, '0') + '1234567890abcdef1234567890abcd').slice(0, 32);
  await context.addInitScript(({ uid, tok }) => {
    localStorage.setItem('rpgUid', uid);
    localStorage.setItem('rpgTok', tok);
  }, { uid, tok });
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => ON && ON.ready && S && S.rk, null, { timeout: 15000 });
  await page.evaluate(i => { S.nm = 'Party bot ' + i; }, index);
  return { context, page, errors };
}
async function createRoom(host, guests) {
  await host.page.evaluate(() => partyCreate());
  await host.page.waitForFunction(() => PARTY && PARTY.state === 'lobby', null, { timeout: 10000 });
  const code = await host.page.evaluate(() => PARTY.code);
  for (const guest of guests) {
    await guest.page.evaluate(code => {
      partyMenu();
      document.querySelector('#pcode').value = code;
      return partyJoinInput();
    }, code);
    await guest.page.waitForFunction(() => PARTY && PARTY.state === 'lobby', null, { timeout: 10000 });
  }
  await Promise.all([host, ...guests].map(c => c.page.waitForFunction(() => PARTY && PARTY.room.peers().length === guestsCount, { timeout: 10000 }).catch(() => {})));
  return code;
}
async function runPartyMode(clients, mode) {
  const host = clients[0];
  await host.page.evaluate(mode => { PARTY.mode = mode; partyLobbyDraw(); return partyLaunch(); }, mode);
  await Promise.all(clients.map(c => c.page.waitForFunction(() => PARTY && PARTY.state === 'play', null, { timeout: 12000 })));
  for (const c of clients) {
    await c.page.evaluate(() => {
      if (window.__partyBot) clearInterval(window.__partyBot);
      window.__partyBot = setInterval(() => {
        try {
          if (!PARTY || PARTY.state !== 'play' || PARTY.__botBusy) return;
          PARTY.__botBusy = true;
          const q = PARTY.qs[PARTY.i], answer = kd(q) === 'c' ? q[4] : q[4][0];
          partyAnswer(answer);
          if (PARTY) PARTY.__botBusy = false;
        } catch (e) {
          if (PARTY) PARTY.__botBusy = false;
          console.error('PARTY AUTO ANSWER BOT:', e);
        }
      }, 100);
    });
  }
  await Promise.all(clients.map(c => c.page.waitForFunction(() => {
    const h = document.querySelector('.c h2');
    return PARTY && PARTY.state === 'result' && h && h.textContent.length;
  }, null, { timeout: 35000 })));
  for (const c of clients) {
    const state = await c.page.evaluate(() => ({ state: PARTY && PARTY.state, mode: PARTY && PARTY.mode, questions: PARTY && PARTY.qs.length }));
    assert.equal(state.state, 'result');
    assert.equal(state.mode, mode);
    assert.equal(state.questions, 10);
    assert.deepEqual(c.errors, [], 'browser errors: ' + c.errors.join('\\n'));
  }
  console.log('PASS: private room mode ' + mode + ' completed by ' + clients.length + ' Chromium clients');
}
async function main() {
  let browser;
  const clients = [];
  try {
    await waitServer();
    browser = await chromium.launch({ headless: true });
    for (let i = 1; i <= 4; i++) clients.push(await makeClient(browser, i));
    await createRoom(clients[0], [clients[1]]);
    await runPartyMode(clients.slice(0, 2), 'duel');
    await Promise.all(clients.slice(0, 2).map(c => c.page.evaluate(() => partyLeave())));
    await createRoom(clients[0], [clients[1], clients[2], clients[3]]);
    await runPartyMode(clients, 'teams');
    await Promise.all(clients.map(c => c.page.evaluate(() => partyLobbyAgain())));
    await runPartyMode(clients, 'ffa');
    console.log('PASS: create/join room, 1v1, 2v2, and free-for-all room flows');
  } finally {
    for (const c of clients) await c.context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    server.kill('SIGTERM');
    await sleep(200);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
main().catch(err => { console.error('FAIL:', err.stack || err); console.error(logs); process.exitCode = 1; });
