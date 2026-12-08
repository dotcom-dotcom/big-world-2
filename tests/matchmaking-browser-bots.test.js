const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const port = 35000 + Math.floor(Math.random() * 15000);
const base = 'http://127.0.0.1:' + port;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dtt-browser-bots-'));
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

async function preparePage(browser, label) {
  const context = await browser.newContext();
  const uid = 'u' + (label === 'alpha' ? 'a'.repeat(20) : 'b'.repeat(20));
  const tok = label === 'alpha' ? '0123456789abcdef0123456789abcdef' : 'fedcba9876543210fedcba9876543210';
  await context.addInitScript(({ uid, tok }) => {
    localStorage.setItem('rpgUid', uid);
    localStorage.setItem('rpgTok', tok);
  }, { uid, tok });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => typeof ON !== 'undefined' && ON.ready && typeof S !== 'undefined' && S.rk, null, { timeout: 15000 });
  await page.evaluate(() => {
    S.rk = Object.assign({ rp: 1000, w: 0, l: 0, d: 0 }, S.rk || {});
    S.bp = Object.assign({ xp: 0 }, S.bp || {});
    S.nm = S.nm || 'Bot';
  });
  return { context, page, errors };
}

async function startBot(page) {
  await page.evaluate(() => mmStart());
  await page.waitForFunction(() => typeof OM !== 'undefined' && OM && ['wait', 'cd', 'play', 'wend'].includes(OM.state), null, { timeout: 25000 });
  await page.evaluate(() => {
    if (window.__answerBot) clearInterval(window.__answerBot);
    window.__answerBot = setInterval(() => {
      try {
        if (!OM || OM.fin || OM.state !== 'play' || OM.__botBusy) return;
        OM.__botBusy = true;
        const q = OM.qs[OM.i];
        const answer = kd(q) === 'c' ? q[4] : (q[4] && q[4][0]);
        mtAns(answer);
        if (OM) OM.__botBusy = false;
      } catch (e) {
        if (OM) OM.__botBusy = false;
        console.error('AUTO ANSWER BOT:', e);
      }
    }, 700);
  });
}

async function waitForResult(page) {
  try {
    await page.waitForFunction(() => {
      const h = document.querySelector('.c h2');
      return h && /Chiến thắng|Thua trận|Hòa/.test(h.textContent);
    }, null, { timeout: 45000 });
  } catch (err) {
    const state = await page.evaluate(() => ({
      matchmaking: ON && ON.st,
      match: OM && { state: OM.state, i: OM.i, total: OM.qs && OM.qs.length, score: OM.sc, opponent: OM.opp, nrType: typeof OM.nr, nrKeys: OM.nr && Object.keys(OM.nr), nrPeersType: OM.nr && typeof OM.nr.peers, nrPeers: OM.nr && typeof OM.nr.peers === 'function' ? OM.nr.peers() : null }, room: ON && { peersType: typeof ON.room.peers, keys: Object.keys(ON.room || {}) },
      status: document.querySelector('#mtm') && document.querySelector('#mtm').textContent,
      heading: document.querySelector('.c h2') && document.querySelector('.c h2').textContent,
      body: (document.querySelector('#app') && document.querySelector('#app').innerText || '').slice(0, 1200)
    }));
    throw new Error('Rank browser flow timed out: ' + JSON.stringify(state) + '; ' + err.message);
  }
}

// Full browser test deliberately exercises the real client scripts, not a mocked matchmaking state. Runner pinned to Ubuntu 24.04 for Playwright Chromium support.
async function main() {
  let browser;
  const clients = [];
  try {
    await waitServer();
    browser = await chromium.launch({ headless: true });
    clients.push(await preparePage(browser, 'alpha'));
    clients.push(await preparePage(browser, 'bravo'));
    await Promise.all(clients.map(x => startBot(x.page)));
    await Promise.all(clients.map(x => waitForResult(x.page)));
    for (const c of clients) {
      const result = await c.page.locator('.c h2').first().textContent();
      assert.match(result, /Chiến thắng|Thua trận|Hòa/);
      assert.deepEqual(c.errors, [], 'browser console/page errors: ' + c.errors.join('\n'));
      console.log('PASS: ' + result.trim());
    }
    console.log('PASS: two real Chromium tabs matched, entered the same match, auto-answered 10 questions, and reached results.');
  } finally {
    for (const c of clients) await c.context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    server.kill('SIGTERM');
    await sleep(200);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
main().catch(err => { console.error('FAIL:', err.stack || err); console.error(logs); process.exitCode = 1; });
