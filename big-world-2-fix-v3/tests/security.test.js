const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const port = 31000 + Math.floor(Math.random() * 20000);
const base = 'http://127.0.0.1:' + port;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dtt-bots-'));
const server = spawn(process.execPath, [path.join(root, 'server.js')], {
  cwd: root,
  env: { ...process.env, PORT: String(port), DATA_FILE: path.join(tmp, 'data.json'), SUPABASE_KEY: '' },
  stdio: ['ignore', 'pipe', 'pipe']
});
let logs = '';
server.stdout.on('data', d => logs += d);
server.stderr.on('data', d => logs += d);

const sleep = ms => new Promise(r => setTimeout(r, ms));
const post = async (r, b) => { const x = await fetch(base + r, { method: 'POST', body: JSON.stringify(b) }); return { s: x.status, d: await x.json() }; };
const join = async (uid, c) => { const tok = c.repeat(32); const h = await post('/api/hello', { uid, tok }); return { uid, tok, peer: h.d.peer }; };
const room = (u, r, op, extra) => post('/api/room', { ...u, room: r, op, ...extra });
const save = (u, data) => post('/api/db', { ...u, path: 'rank/' + u.uid, data });
const row = async u => (await (await fetch(base + '/api/db?doc=rank/' + u.uid)).json()).data;
(async () => {
  try {
    await sleep(800);
    const a = await join('playeraaa', 'a'), b = await join('playerbbb', 'b');
    assert.equal((await post('/api/hello', { uid: a.uid, tok: 'c'.repeat(32) })).s, 403);
    await save(a, { rp: 1000, w: 50 });
    assert.equal((await row(a)).w, 0, 'không có trận thì không được cộng thắng');
    await room(a, 'm-t1', 'join'); await room(b, 'm-t1', 'join');
    await save(a, { rp: 1030, w: 50 });
    assert.deepEqual([(await row(a)).w, (await row(a)).rp], [1, 1030]);
    await save(a, { rp: 1075, w: 51 });
    assert.equal((await row(a)).rp, 1030, 'một trận chỉ tính một lần');
    await room(a, 'p-t', 'join'); await room(b, 'p-t', 'join');
    await room(b, 'p-t', 'presence', { presence: { partyHost: 1 } });
    assert.equal((await room(b, 'p-t', 'kick', { target: a.peer })).s, 403);
    assert.equal((await room(b, 'p-t', 'emit', { topic: 'party', data: { type: 'start' } })).s, 403);
    assert.equal((await room(a, 'p-t', 'kick', { target: b.peer })).s, 200);
    const c = await join('playerccc', 'd');
    await room(c, 'p-t', 'join');
    const hit = u => room(u, 'p-t', 'emit', { topic: 'party', data: { type: 'hit', turn: 0, target: u === a ? c.peer : a.peer, damage: 999 } });
    await room(a, 'p-t', 'emit', { topic: 'party', data: { type: 'claim', turn: 0 } });
    assert.equal((await hit(c)).s, 403);
    assert.equal((await hit(a)).s, 200);
    assert.equal((await hit(a)).s, 403);
    console.log('PASS: kiểm tra bảo mật');
  } catch (e) { console.error(e, logs); process.exitCode = 1; } finally { server.kill(); }
})();
