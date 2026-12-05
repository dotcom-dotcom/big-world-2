'use strict';
/* Máy chủ cho "Đấu Trường Tri Thức": phục vụ trang game, ghép trận và chuyển tin giữa các người chơi (long-polling), lưu bảng xếp hạng lên Supabase.
   Không cần cài thêm gói nào: chỉ cần Node.js 18 trở lên.  Chạy:  node server.js   (mặc định cổng 3000, đổi bằng biến PORT) */
const http = require('http'), fs = require('fs'), path = require('path');
const PORT = +process.env.PORT || 3000;
const DATA = process.env.DATA_FILE || path.join(__dirname, 'data.json');
const HTML = path.join(__dirname, 'index.html');

// Cấu hình Supabase (ưu tiên biến môi trường trên Render)
const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://mcvllaoymuiyjwzwntkx.supabase.co').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '';

let DB = { rank: {} };
try { DB = Object.assign({ rank: {} }, JSON.parse(fs.readFileSync(DATA, 'utf8'))); } catch (e) {}
let dirty = false;

function flushDB() {
  if (!dirty) return;
  try { fs.mkdirSync(path.dirname(DATA), { recursive: true }); fs.writeFileSync(DATA, JSON.stringify(DB)); dirty = false; }
  catch (e) { console.error('Không thể lưu bảng xếp hạng local:', e.message); }
}
setInterval(flushDB, 5000);

// Gọi REST API của Supabase bằng fetch có sẵn của Node 18+
function sbHeaders(extra) {
  return Object.assign({
    'apikey': SUPABASE_KEY,
    'Authorization': 'Bearer ' + SUPABASE_KEY,
    'Content-Type': 'application/json'
  }, extra || {});
}

async function loadRankFromSupabase() {
  if (!SUPABASE_KEY) {
    console.warn('Chưa cấu hình SUPABASE_KEY, đang chạy tạm bằng dữ liệu local.');
    return;
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rank_players?select=uid,data`, {
      headers: sbHeaders()
    });
    if (!res.ok) {
      console.error('Lỗi tải rank từ Supabase:', res.status, await res.text());
      return;
    }
    const rows = await res.json();
    if (Array.isArray(rows)) {
      rows.forEach(r => {
        if (r && r.uid && r.data) DB.rank[r.uid] = r.data;
      });
      dirty = true;
      console.log(`Đã đồng bộ ${rows.length} người chơi từ Supabase.`); } } catch (e) { console.error('Không kết nối được Supabase khi khởi động:', e.message); } }  async function syncPlayerToSupabase(uid, playerData) { if (!SUPABASE_KEY) return; try { const res = await fetch(`${SUPABASE_URL}/rest/v1/rank_players?on_conflict=uid`, {
      method: 'POST',
      headers: sbHeaders({ 'Prefer': 'resolution=merge-duplicates,return=minimal' }),
      body: JSON.stringify({
        uid,
        data: playerData,
        updated_at: new Date().toISOString()
      })
    });
    if (!res.ok) {
      console.error('Lỗi lưu rank lên Supabase:', res.status, await res.text());
    }
  } catch (e) {
    console.error('Lỗi mạng khi lưu rank lên Supabase:', e.message);
  }
}

const now = () => Date.now();
const toks = new Map();            // uid -> token (gắn ở lần đầu thấy)
const peers = new Map();           // peerId -> {peer, uid, q, seq, waiters, last, rooms, hits}
const rooms = new Map();           // name -> {p: Map(peerId -> presence)}
const OK_UID = /^[a-z0-9]{6,40}$/i, OK_TOK = /^[a-f0-9]{16,64}$/, OK_ROOM = /^[a-zA-Z0-9_-]{1,32}$/, OK_TOPIC = /^[a-z0-9_-]{1,16}$/;
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f<>&"'`]/g, '').slice(0, n);
const send = (res, code, obj) => { const b = JSON.stringify(obj); res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(b); };
function body(req, cb) { let s = ''; req.on('data', c => { s += c; if (s.length > 6000) req.destroy(); }); req.on('end', () => { try { cb(JSON.parse(s || '{}')); } catch (e) { cb(null); } }); }
function push(p, ev) {
  ev.n = ++p.seq; p.q.push(ev); if (p.q.length > 200) p.q.shift();
  const w = p.waiters.splice(0);
  w.forEach(x => { clearTimeout(x.t); x.res && send(x.res, 200, { events: p.q.filter(e => e.n > x.since), next: p.seq }); });
}
function peerList(room) { const r = rooms.get(room); return r ? [...r.p.entries()].filter(([id]) => peers.has(id)).map(([id, pr]) => ({ peer: id, by: peers.get(id).uid, presence: pr })) : []; }
function broadcastPeers(room) { const r = rooms.get(room); if (!r) return; const list = peerList(room); [...r.p.keys()].forEach(id => { const p = peers.get(id); if (p) push(p, { k: 'peers', room, peers: list }); }); }
function leave(p, room) { const r = rooms.get(room); if (!r) return; r.p.delete(p.peer); p.rooms.delete(room); if (!r.p.size) rooms.delete(room); else broadcastPeers(room); }
function dropPeer(p) { [...p.rooms].forEach(rm => leave(p, rm)); p.waiters.splice(0).forEach(x => { clearTimeout(x.t); try { x.res.end(); } catch (e) {} }); peers.delete(p.peer); }
// Long-poll có thể chờ tối đa 20 giây; timeout peer dài hơn để tránh rớt phòng giữa các lượt poll.
setInterval(() => { const t = now(); [...peers.values()].forEach(p => { if (t - p.last > 45000) dropPeer(p); }); }, 5000);
function auth(b) { const p = peers.get(String(b.peer || '')); if (!p) return { err: 'unknown peer' }; if (toks.get(p.uid) !== b.tok) return { err: 'bad token' }; p.last = now(); const t = now(); p.hits = (p.hits || []).filter(x => t - x < 10000); if (p.hits.length > 150) return { err: 'rate limit' }; p.hits.push(t); return { p }; }
const int = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(+v || 0)));

function setRank(uid, d) {
  const old = DB.rank[uid], t = now();
  let rp = int(d.rp, 0, 4000);
  if (old) { if (t - (old.t || 0) < 8000) return 'quá nhanh'; rp = Math.max(old.rp - 45, Math.min(old.rp + 45, rp)); } else rp = Math.max(900, Math.min(1400, rp));
  const record = { nick: clean(d.nick, 16) || 'Người chơi', av: clean(d.av, 4) || '🧙', rp, w: int(d.w, 0, 100000), l: int(d.l, 0, 100000), d: int(d.d, 0,
