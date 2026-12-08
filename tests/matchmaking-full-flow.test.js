const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const port = 31000 + Math.floor(Math.random() * 20000);
const base = 'http://127.0.0.1:' + port;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dtt-full-flow-'));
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
  const res = await fetch(base + route, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {});
  const data = await res.json();
  assert.equal(res.ok, true, route + ' HTTP ' + res.status + ': ' + JSON.stringify(data));
  assert.equal(data.error, undefined, route + ' API error: ' + JSON.stringify(data));
  return data;
}
async function waitServer() {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error('Server exited: ' + logs);
    try { if ((await fetch(base + '/api/ping')).ok) return; } catch (_) {}
    await sleep(150);
  }
  throw new Error('Server did not start: ' + logs);
}
async function bot(uid, tab) {
  const tok = uid === 'flowalpha01' ? '0123456789abcdef0123456789abcdef' : 'fedcba9876543210fedcba9876543210';
  const hello = await request('/api/hello', { uid, tok, tab });
  let seq = 0;
  return {
    uid, tok, peer: hello.peer,
    async room(room, op, extra) { return request('/api/room', { peer: this.peer, tok, room, op, ...(extra || {}) }); },
    async pollOnce() { const d = await request('/api/poll?peer=' + encodeURIComponent(this.peer) + '&tok=' + this.tok + '&since=' + seq); seq = d.next || seq; return d.events || []; },
    async waitEvent(topic, timeout) {
      const end = Date.now() + (timeout || 4000);
      while (Date.now() < end) {
        const events = await this.pollOnce();
        const found = events.find(e => e.topic === topic || e.k === topic);
        if (found) return found;
        await sleep(40);
      }
      throw new Error(this.uid + ' timed out waiting for ' + topic);
    }
  };
}
function findPeer(snapshot, uid) { return (snapshot.peers || []).find(p => p.by === uid); }
async function main() {
  try {
    await waitServer();
    const lobby = 'rank-bot-flow';
    const a = await bot('flowalpha01', 'tabA');
    const b = await bot('flowbravo02', 'tabB');
    await a.room(lobby, 'join');
    await a.room(lobby, 'presence', { presence: { q: 1, rp: 1100, nick: 'Alpha' } });
    await b.room(lobby, 'join');
    await b.room(lobby, 'presence', { presence: { q: 1, rp: 1120, nick: 'Bravo' } });
    let lobbyA = await a.room(lobby, 'join');
    assert.ok(findPeer(lobbyA, b.uid), 'A sees B in matchmaking queue');
    assert.equal(Number(findPeer(lobbyA, b.uid).presence.q), 1);
    const matchId = 'mflow123';
    await a.room(lobby, 'emit', { topic: 'mm', data: { to: b.peer, m: matchId } });
    const invite = await b.waitEvent('mm');
    assert.equal(invite.data.to, b.peer, 'invite targets B');
    assert.equal(invite.data.m, matchId, 'invite carries match id');
    const matchRoom = 'm-' + matchId;
    await a.room(matchRoom, 'join');
    await b.room(matchRoom, 'join');
    await a.room(matchRoom, 'presence', { presence: { rdy: 1, mid: matchId, ack: 0, i: 0, sc: 0, done: 0 } });
    await b.room(matchRoom, 'presence', { presence: { rdy: 1, mid: matchId, ack: 0, i: 0, sc: 0, done: 0 } });
    let snapA = await a.room(matchRoom, 'join');
    assert.ok(findPeer(snapA, b.uid), 'A sees B in match room');
    assert.equal(findPeer(snapA, b.uid).presence.mid, matchId);
    await a.room(matchRoom, 'presence', { presence: { ack: 1 } });
    let snapB = await b.room(matchRoom, 'join');
    const bSeesA = findPeer(snapB, a.uid);
    const bMayStart = !!bSeesA && Number(bSeesA.presence.ack) === 1 && Number(findPeer(snapB, b.uid).presence.ack) === 1;
    assert.equal(bMayStart, false, 'one-sided ACK cannot start');
    await b.room(matchRoom, 'presence', { presence: { ack: 1 } });
    snapA = await a.room(matchRoom, 'join');
    snapB = await b.room(matchRoom, 'join');
    assert.equal(Number(findPeer(snapA, b.uid).presence.ack), 1);
    assert.equal(Number(findPeer(snapB, a.uid).presence.ack), 1);
    console.log('PASS: matchmaking queue presence and targeted invite');
    console.log('PASS: both clients joined the same match room');
    console.log('PASS: one-sided ACK blocked; mutual ACK confirmed');
    await a.room(matchRoom, 'presence', { presence: { i: 1, sc: 15 } });
    await b.room(matchRoom, 'presence', { presence: { i: 1, sc: 12 } });
    snapA = await a.room(matchRoom, 'join');
    assert.equal(Number(findPeer(snapA, b.uid).presence.i), 1, 'A sees B question progress');
    assert.equal(Number(findPeer(snapA, b.uid).presence.sc), 12, 'A sees B score');
    await a.room(matchRoom, 'emit', { topic: 'fin', data: { sc: 15 } });
    const finish = await b.waitEvent('fin');
    assert.equal(Number(finish.data.sc), 15, 'B receives A final score');
    console.log('PASS: live question progress and score synchronization');
    console.log('PASS: finish event and final score delivered');
    await b.room(matchRoom, 'leave');
    snapA = await a.room(matchRoom, 'join');
    assert.equal(findPeer(snapA, b.uid), undefined, 'departed opponent is removed');
    console.log('PASS: opponent leaving mid-match is visible to survivor');
    await a.room(matchRoom, 'leave');
    await a.room(lobby, 'leave');
    await b.room(lobby, 'leave');
    console.log('NOTE: server/API end-to-end protocol test; browser rendering and client timers are not exercised.');
  } finally { server.kill('SIGTERM'); await sleep(200); fs.rmSync(tmp, { recursive: true, force: true }); }
}
main().catch(err => { console.error('FAIL:', err.stack || err); console.error(logs); process.exitCode = 1; });
