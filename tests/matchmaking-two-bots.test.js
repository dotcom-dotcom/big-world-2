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
    await a.presence(room, { rdy: 1, mid: 'bot-match-1', ack: 0 });
    viewA = await a.join(room);
    assert.equal(peerFor(viewA, b.uid), undefined, 'A must not see B before B joins');

    let viewB = await b.join(room);
    assert.ok(peerFor(viewB, a.uid), 'B must see A after joining');
    await b.presence(room, { rdy: 1, mid: 'bot-match-1', ack: 0 });
    viewA = await a.join(room);
    assert.ok(peerFor(viewA, b.uid), 'A must see B after both join');
    assert.equal(Number(peerFor(viewA, b.uid).presence.ack), 0, 'opponent ACK starts false');

    // First side ACKs: the simulated client must still not start.
    await a.presence(room, { ack: 1 });
    viewB = await b.join(room);
    assert.equal(Number(peerFor(viewB, a.uid).presence.ack), 1, 'B sees A ACK');
    assert.equal(Number(peerFor(viewB, b.uid).presence.ack), 0, 'B has not ACKed');
    const bMayStart = Number(peerFor(viewB, a.uid).presence.ack) === 1 &&
      Number(peerFor(viewB, b.uid).presence.ack) === 1;
    assert.equal(bMayStart, false, 'one-sided ACK must not start the match');

    // Second side ACKs: both snapshots must now satisfy the mutual-ACK gate.
    await b.presence(room, { ack: 1 });
    viewA = await a.join(room);
    viewB = await b.join(room);
    const aPeer = peerFor(viewA, b.uid);
    const bPeer = peerFor(viewB, a.uid);
    assert.equal(Number(aPeer.presence.ack), 1);
    assert.equal(Number(bPeer.presence.ack), 1);
    assert.equal(Number(peerFor(viewA, a.uid).presence.ack), 1);
    assert.equal(Number(peerFor(viewB, b.uid).presence.ack), 1);

    await b.leave(room);
    viewA = await a.join(room);
    assert.equal(peerFor(viewA, b.uid), undefined, 'leaving bot must disappear from room roster');

    await a.leave(room);
    console.log('PASS: two independent bots joined the same room');
    console.log('PASS: one-sided ACK did not satisfy mutual-ready gate');
    console.log('PASS: mutual ACK state was visible to both bots');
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
