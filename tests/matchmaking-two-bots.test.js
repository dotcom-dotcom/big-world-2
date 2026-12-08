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
async function request(route, body) {
  const res = await fetch(base + route, body ? {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body)
  } : {});
  const data = await res.json();
  assert.equal(res.ok, true, route + ' HTTP ' + res.status + ': ' + JSON.stringify(data));
  assert.equal(data.error, undefined, route + ' API error: ' + JSON.stringify(data));
  return data;
}
async function waitServer() {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error('Server exited early: ' + logs);
    try {
      const r = await fetch(base + '/');
      if (r.ok) return;
    } catch (_) {}
    await sleep(150);
  }
  throw new Error('Server did not start: ' + logs);
}
async function makeBot(uid, tab) {
  const tok = uid === 'botalpha01' ? '0123456789abcdef0123456789abcdef' : 'fedcba9876543210fedcba9876543210';
  const hello = await request('/api/hello', { uid, tok, tab });
  return {
    uid, tok, peer: hello.peer,
    async join(room) { return request('/api/room', { peer: this.peer, tok, room, op: 'join' }); },
    async presence(room, presence) { return request('/api/room', { peer: this.peer, tok, room, op: 'presence', presence }); },
    async leave(room) { return request('/api/room', { peer: this.peer, tok, room, op: 'leave' }); }
  };
}
function peerFor(snapshot, uid) {
  return (snapshot.peers || []).find(p => p.by === uid);
}
async function main() {
  try {
    await waitServer();
    const room = 'm-botmatchtest';
    const a = await makeBot('botalpha01', 'tabA');
    const b = await makeBot('botbravo02', 'tabB');

    let viewA = await a.join(room);
    assert.equal((viewA.peers || []).length, 1, 'A alone must be the only room member');
    await a.presence(room, { rdy: 1, mid: 'bot-match-1' });
    viewA = await a.join(room);
    assert.equal(peerFor(viewA, b.uid), undefined, 'A must not see B before B joins');

    let viewB = await b.join(room);
    assert.ok(peerFor(viewB, a.uid), 'B must see A after joining');
    await b.presence(room, { rdy: 1, mid: 'bot-match-1' });
    viewA = await a.join(room);
    assert.ok(peerFor(viewA, b.uid), 'A must see B after both join');
    assert.equal(peerFor(viewA, b.uid).presence.mid, 'bot-match-1');

    await b.leave(room);
    viewA = await a.join(room);
    assert.equal(peerFor(viewA, b.uid), undefined, 'leaving bot must disappear from room roster');

    await a.leave(room);
    console.log('PASS: two independent bots joined the same room');
    console.log('PASS: both bots see each other without a presence-ACK deadlock');
    console.log('PASS: departed bot disappeared from room roster');
    console.log('NOTE: this is server/protocol integration coverage, not a real browser UI test.');
  } finally {
    server.kill('SIGTERM');
    await sleep(150);
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
main().catch(err => {
  console.error('FAIL:', err.stack || err);
  console.error(logs);
  process.exitCode = 1;
});
