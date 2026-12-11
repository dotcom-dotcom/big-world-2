'use strict';
/* Máy chủ cho "Đấu Trường Tri Thức": phục vụ trang game, ghép trận và chuyển tin giữa các người chơi (long-polling), lưu bảng xếp hạng lên Supabase.
   Không cần cài thêm gói nào: chỉ cần Node.js 18 trở lên.  Chạy:  node server.js   (mặc định cổng 3000, đổi bằng biến PORT) */
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = +process.env.PORT || 3000;
const DATA = process.env.DATA_FILE || path.join(__dirname, 'data.json');
const HTML = path.join(__dirname, 'index.html');

const SUPABASE_URL = String(process.env.SUPABASE_URL || 'https://mcvllaoymuiyjwzwntkx.supabase.co')
  .trim()
  .replace(/\/+$/, '');
const SUPABASE_KEY = String(
  process.env.SUPABASE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  ''
).trim();

let DB = { rank: {} };
try {
  const raw = fs.readFileSync(DATA, 'utf8');
  DB = Object.assign({ rank: {} }, JSON.parse(raw));
  if (!DB.rank || typeof DB.rank !== 'object') DB.rank = {};
} catch (e) {}

let dirty = false;
let supabaseState = {
  configured: Boolean(SUPABASE_KEY),
  connected: false,
  lastCheckedAt: null,
  lastError: null,
  syncedPlayers: 0
};

function flushDB() {
  if (!dirty) return;
  try {
    fs.mkdirSync(path.dirname(DATA), { recursive: true });
    fs.writeFileSync(DATA, JSON.stringify(DB));
    dirty = false;
  } catch (e) {
    console.error('Không thể lưu bảng xếp hạng local:', e.message);
  }
}

setInterval(flushDB, 5000);

function sbHeaders(extra) {
  return Object.assign(
    {
      apikey: SUPABASE_KEY,
      Authorization: 'Bearer ' + SUPABASE_KEY,
      'Content-Type': 'application/json'
    },
    extra || {}
  );
}

async function loadRankFromSupabase() {
  supabaseState.lastCheckedAt = new Date().toISOString();
  if (!SUPABASE_KEY) {
    supabaseState.connected = false;
    supabaseState.lastError = 'Chưa cấu hình khóa Supabase.';
    console.warn('Chưa cấu hình SUPABASE_KEY / SUPABASE_PUBLISHABLE_KEY, đang chạy tạm bằng dữ liệu local.');
    return;
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rank_players?select=uid,data`, {
      headers: sbHeaders(),
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) {
      const errText = await res.text();
      supabaseState.connected = false;
      supabaseState.lastError = `HTTP ${res.status}`;
      console.error('Lỗi tải rank từ Supabase:', res.status, errText);
      return;
    }
    const rows = await res.json();
    if (Array.isArray(rows)) {
      let count = 0;
      for (const r of rows) {
        if (r && r.uid && r.data && typeof r.data === 'object') {
          DB.rank[r.uid] = r.data;
          count++;
        }
      }
      supabaseState.connected = true;
      supabaseState.lastError = null;
      supabaseState.syncedPlayers = count;
      dirty = true;
      console.log(`Đã đồng bộ ${count} người chơi từ Supabase.`);
    }
  } catch (e) {
    supabaseState.connected = false;
    supabaseState.lastError = e.name === 'TimeoutError' ? 'Hết thời gian chờ kết nối.' : 'Không thể kết nối Supabase.';
    console.error('Không kết nối được Supabase khi khởi động:', e.message);
  }
}

async function syncPlayerToSupabase(uid, playerData) {
  if (!SUPABASE_KEY) return;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rank_players?on_conflict=uid`, {
      method: 'POST',
      headers: sbHeaders({
        Prefer: 'resolution=merge-duplicates,return=minimal'
      }),
      body: JSON.stringify({
        uid,
        data: playerData,
        updated_at: new Date().toISOString()
      }),
      signal: AbortSignal.timeout(10000)
    });
    supabaseState.lastCheckedAt = new Date().toISOString();
    if (!res.ok) {
      const errText = await res.text();
      supabaseState.connected = false;
      supabaseState.lastError = `Lưu dữ liệu thất bại (HTTP ${res.status}).`;
      console.error('Lỗi lưu rank lên Supabase:', res.status, errText);
      return;
    }
    supabaseState.connected = true;
    supabaseState.lastError = null;
  } catch (e) {
    supabaseState.connected = false;
    supabaseState.lastError = e.name === 'TimeoutError' ? 'Hết thời gian chờ khi lưu.' : 'Lỗi mạng khi lưu dữ liệu.';
    console.error('Lỗi mạng khi lưu rank lên Supabase:', e.message);
  }
}

const now = () => Date.now();
const toks = new Map();            // uid -> token (gắn ở lần đầu thấy)
const peers = new Map();           // peerId -> {peer, uid, q, seq, waiters, last, rooms, hits}
const rooms = new Map();           // name -> {p: Map(peerId -> presence)}

const OK_UID = /^[a-z0-9]{6,40}$/i;
const OK_TOK = /^[a-f0-9]{16,64}$/;
const OK_ROOM = /^[a-zA-Z0-9_-]{1,32}$/;
const OK_TOPIC = /^[a-z0-9_-]{1,16}$/;

const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>&"'`]/g, '').slice(0, n);
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || 0)));

function send(res, code, obj) {
  const b = JSON.stringify(obj);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(b);
}

function body(req, cb) {
  let s = '';
  req.on('data', c => {
    s += c;
    if (s.length > 6000) req.destroy();
  });
  req.on('end', () => {
    try {
      cb(JSON.parse(s || '{}'));
    } catch (e) {
      cb(null);
    }
  });
}

function push(p, ev) {
  ev.n = ++p.seq;
  p.q.push(ev);
  if (p.q.length > 200) p.q.shift();
  const w = p.waiters.splice(0);
  w.forEach(x => {
    clearTimeout(x.t);
    if (x.res) send(x.res, 200, { events: p.q.filter(e => e.n > x.since), next: p.seq });
  });
}

function peerList(room) {
  const r = rooms.get(room);
  if (!r) return [];
  return [...r.p.entries()]
    .filter(([id]) => peers.has(id))
    .map(([id, pr]) => ({ peer: id, by: peers.get(id).uid, presence: pr }));
}

function broadcastPeers(room) {
  const r = rooms.get(room);
  if (!r) return;
  const list = peerList(room);
  [...r.p.keys()].forEach(id => {
    const p = peers.get(id);
    if (p) push(p, { k: 'peers', room, peers: list });
  });
}

function leave(p, room) {
  const r = rooms.get(room);
  if (!r) return;
  r.p.delete(p.peer);
  p.rooms.delete(room);
  if (!r.p.size) rooms.delete(room);
  else broadcastPeers(room);
}

function dropPeer(p) {
  [...p.rooms].forEach(rm => leave(p, rm));
  p.waiters.splice(0).forEach(x => {
    clearTimeout(x.t);
    try {
      x.res.end();
    } catch (e) {}
  });
  peers.delete(p.peer);
}

// Long-poll có thể chờ tối đa 20 giây; timeout peer dài hơn để tránh rớt phòng giữa các lượt poll.
setInterval(() => {
  const t = now();
  [...peers.values()].forEach(p => {
    if (t - p.last > 45000) dropPeer(p);
  });
}, 5000);

function auth(b) {
  const p = peers.get(String(b.peer || ''));
  if (!p) return { err: 'unknown peer' };
  if (toks.get(p.uid) !== b.tok) return { err: 'bad token' };
  p.last = now();
  const t = now();
  p.hits = (p.hits || []).filter(x => t - x < 10000);
  if (p.hits.length > 150) return { err: 'rate limit' };
  p.hits.push(t);
  return { p };
}

function setRank(uid, d) {
  const old = DB.rank[uid];
  const t = now();
  let rp = int(d.rp, 0, 4000);
  if (old) {
    if (t - (old.t || 0) < 8000) return 'quá nhanh';
    rp = Math.max(old.rp - 45, Math.min(old.rp + 45, rp));
  } else {
    rp = Math.max(900, Math.min(1400, rp));
  }
  const record = {
    nick: clean(d.nick, 16) || 'Người chơi',
    av: clean(d.av, 4) || '🧙',
    rp,
    w: int(d.w, 0, 100000),
    l: int(d.l, 0, 100000),
    d: int(d.d, 0, 100000),
    tw: int(d.tw, 0, 999),
    lv: int(d.lv, 1, 999),
    t
  };
  DB.rank[uid] = record;
  dirty = true;
  syncPlayerToSupabase(uid, record);
  return null;
}

/* Trang nặng ~1 MB: nén gzip một lần rồi giữ trong bộ nhớ, và trả 304 nếu trình duyệt đã có bản mới nhất. */
const zlib = require('zlib');
const staticCache = new Map();
function sendStatic(req, res, file, type, transform, missing) {
  fs.stat(file, (err, st) => {
    if (err) { res.writeHead(404); return res.end(missing); }
    let c = staticCache.get(file);
    const done = () => {
      const headers = { 'Content-Type': type, 'Cache-Control': 'no-cache', 'ETag': c.etag, 'Vary': 'Accept-Encoding' };
      if (req.headers['if-none-match'] === c.etag) { res.writeHead(304, headers); return res.end(); }
      if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
        headers['Content-Encoding'] = 'gzip';
        res.writeHead(200, headers);
        return res.end(c.gz);
      }
      res.writeHead(200, headers);
      res.end(c.raw);
    };
    if (c && c.mtime === st.mtimeMs) return done();
    fs.readFile(file, (e, b) => {
      if (e) { res.writeHead(404); return res.end(missing); }
      const raw = transform(b);
      c = { mtime: st.mtimeMs, raw, gz: zlib.gzipSync(raw, { level: 9 }), etag: '"' + st.mtimeMs.toString(36) + '-' + raw.length.toString(36) + '"' };
      staticCache.set(file, c);
      done();
    });
  });
}

const server = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname;

  if (req.method === 'GET' && (p === '/' || p === '/index.html')) {
    sendStatic(req, res, HTML, 'text/html; charset=utf-8', b => Buffer.from(b.toString('utf8').replace('</body>', '<script src="/multiplayer-upgrade.js"></script></body>')), 'Thiếu file index.html cạnh server.js');
    return;
  }

  if (req.method === 'GET' && p === '/multiplayer-upgrade.js') {
    sendStatic(req, res, path.join(__dirname, 'multiplayer-upgrade.js'), 'application/javascript; charset=utf-8', b => b, 'Thiếu file multiplayer-upgrade.js');
    return;
  }

  if (req.method === 'GET' && p === '/api/ping') {
    return send(res, 200, { ok: true, game: 'rpg-rank', peers: peers.size });
  }

  // Chỉ trả trạng thái tổng quát; tuyệt đối không gửi URL/khóa bí mật về trình duyệt.
  if (req.method === 'GET' && p === '/api/status') {
    return send(res, 200, {
      ok: true,
      game: 'rpg-rank',
      peers: peers.size,
      rankPlayers: Object.keys(DB.rank).length,
      supabase: {
        configured: supabaseState.configured,
        connected: supabaseState.connected,
        lastCheckedAt: supabaseState.lastCheckedAt,
        lastError: supabaseState.lastError,
        syncedPlayers: supabaseState.syncedPlayers
      }
    });
  }

  if (req.method === 'GET' && p === '/api/poll') {
    const b = { peer: u.searchParams.get('peer'), tok: u.searchParams.get('tok') };
    const a = auth(b);
    if (a.err) return send(res, 200, { error: a.err });
    const pr = a.p;
    const since = +u.searchParams.get('since') || 0;
    const ev = pr.q.filter(e => e.n > since);
    if (ev.length) return send(res, 200, { events: ev, next: pr.seq });
    const w = {
      res,
      since,
      t: setTimeout(() => {
        pr.waiters = pr.waiters.filter(x => x !== w);
        send(res, 200, { events: [], next: pr.seq });
      }, 20000)
    };
    pr.waiters.push(w);
    // Theo dõi vòng đời response, không phải request: request GET đã hoàn tất ngay
    // sau khi nhận header nên req 'close' có thể chạy trước khi long-poll được trả dữ liệu.
    res.on('close', () => {
      clearTimeout(w.t);
      pr.waiters = pr.waiters.filter(x => x !== w);
    });
    return;
  }

  if (req.method === 'GET' && p === '/api/db') {
    if (u.searchParams.get('doc')) {
      const m = /^rank\/([a-z0-9]+)$/i.exec(u.searchParams.get('doc'));
      return send(res, 200, { data: m ? DB.rank[m[1]] || null : null });
    }
    if (u.searchParams.get('c') === 'rank') {
      const n = int(u.searchParams.get('limit'), 1, 50);
      const docs = Object.entries(DB.rank)
        .map(([id, data]) => ({ id, data }))
        .sort((a, b) => b.data.rp - a.data.rp)
        .slice(0, n);
      return send(res, 200, { docs });
    }
    return send(res, 400, { error: 'bad query' });
  }

  if (req.method === 'POST') {
    return body(req, b => {
      if (!b) return send(res, 400, { error: 'bad json' });
      if (p === '/api/hello') {
        const uid = String(b.uid || '');
        const tok = String(b.tok || '');
        const tab = String(b.tab || '').replace(/[^a-z0-9]/gi, '').slice(0, 12) || 'x';
        if (!OK_UID.test(uid) || !OK_TOK.test(tok)) return send(res, 400, { error: 'bad id' });
        if (toks.has(uid) && toks.get(uid) !== tok) return send(res, 403, { error: 'bad token' });
        toks.set(uid, tok);
        const peer = uid + '.' + tab;
        if (peers.has(peer)) dropPeer(peers.get(peer));
        peers.set(peer, {
          peer,
          uid,
          q: [],
          seq: 0,
          waiters: [],
          last: now(),
          rooms: new Set(),
          hits: []
        });
        return send(res, 200, { peer });
      }

      const a = auth(b);
      if (a.err) return send(res, a.err === 'rate limit' ? 429 : 401, { error: a.err });
      const pr = a.p;

      if (p === '/api/room') {
        const room = String(b.room || '');
        if (!OK_ROOM.test(room)) return send(res, 400, { error: 'bad room' });
        if (b.op === 'join') {
          /* Remove stale memberships before applying limits: old tabs/reconnects must not block a player from joining. */
          for (const joined of [...pr.rooms]) {
            const activeRoom = rooms.get(joined);
            if (!activeRoom || !activeRoom.p.has(pr.peer)) pr.rooms.delete(joined);
          }
          let r = rooms.get(room);
          if (!r) rooms.set(room, r = { p: new Map() });
          for (const id of [...r.p.keys()]) {
            if (!peers.has(id)) r.p.delete(id);
          }
          if (!r.p.size && rooms.get(room) === r) rooms.delete(room);
          if (!rooms.has(room)) rooms.set(room, r = { p: new Map() });
          const roomLimit = room === 'lobby' ? 200 : room.startsWith('p-') ? 6 : 8;
          if (pr.rooms.size >= 12 && !pr.rooms.has(room)) return send(res, 400, { error: 'Bạn đang ở quá nhiều phòng. Hãy rời bớt phòng cũ rồi thử lại.' });
          if (r.p.size >= roomLimit && !r.p.has(pr.peer)) return send(res, 400, { error: 'Phòng đã đủ ' + roomLimit + ' người.' });
          if (!r.p.has(pr.peer)) r.p.set(pr.peer, {});
          pr.rooms.add(room);
          broadcastPeers(room);
          return send(res, 200, { ok: true, peers: peerList(room) });
        }
        if (!pr.rooms.has(room)) return send(res, 400, { error: 'not in room' });
        if (b.op === 'leave') {
          leave(pr, room);
          return send(res, 200, { ok: true });
        }
        if (b.op === 'presence') {
          const cur = rooms.get(room).p.get(pr.peer) || {};
          const patch = b.presence && typeof b.presence === 'object' ? b.presence : {};
          Object.keys(patch).slice(0, 12).forEach(k => {
            if (!/^[a-zA-Z0-9_]{1,12}$/.test(k)) return;
            const v = patch[k];
            if (v === null) delete cur[k];
            else if (typeof v === 'number' || typeof v === 'boolean') cur[k] = v;
            else if (typeof v === 'string') {
              if (k === 'avImg') {
                // Avatar thumbnails are the only presence string allowed to exceed the short text limit.
                // Accept a small JPEG data URL only; all other presence strings remain tightly bounded.
                if (v.length <= 4300 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v)) cur[k] = v;
                else delete cur[k];
              } else cur[k] = clean(v, 40);
            }
          });
          rooms.get(room).p.set(pr.peer, cur);
          broadcastPeers(room);
          return send(res, 200, { ok: true });
        }
        if (b.op === 'kick') {
          const r = rooms.get(room);
          const host = r && r.p.get(pr.peer) || {};
          if (!r || host.partyHost !== 1) return send(res, 403, { error: 'only host can kick' });
          const target = String(b.target || '');
          if (!target || target === pr.peer || !r.p.has(target)) return send(res, 400, { error: 'invalid target' });
          const victim = peers.get(target);
          if (!victim) return send(res, 404, { error: 'player not found' });
          push(victim, { k: 'msg', room, topic: 'party', data: { type: 'kicked' }, from: { peer: pr.peer, by: pr.uid } });
          leave(victim, room);
          return send(res, 200, { ok: true });
        }
        if (b.op === 'emit') {
          const topic = String(b.topic || '');
          if (!OK_TOPIC.test(topic)) return send(res, 400, { error: 'bad topic' });
          const data = JSON.stringify(b.data === undefined ? null : b.data).length < 1500 ? b.data : null;
          [...rooms.get(room).p.keys()].forEach(id => {
            const q = peers.get(id);
            if (q) push(q, { k: 'msg', room, topic, data, from: { peer: pr.peer, by: pr.uid } });
          });
          return send(res, 200, { ok: true });
        }
        return send(res, 400, { error: 'bad op' });
      }

      if (p === '/api/db') {
        const m = /^rank\/([a-z0-9]+)$/i.exec(String(b.path || ''));
        if (!m || m[1] !== pr.uid) return send(res, 403, { error: 'chỉ được ghi hàng của chính bạn' });
        const e = setRank(pr.uid, b.data || {});
        return send(res, e ? 429 : 200, e ? { error: e } : { ok: true });
      }

      return send(res, 404, { error: 'not found' });
    });
  }

  res.writeHead(404);
  res.end('Not found');
});

loadRankFromSupabase().finally(() => {
  server.listen(PORT, () => console.log('Đấu Trường Tri Thức đang chạy tại http://localhost:' + PORT));
});

process.on('SIGINT', () => {
  flushDB();
  server.close(() => process.exit(0));
});

process.on('SIGTERM', () => {
  flushDB();
  server.close(() => process.exit(0));
});
