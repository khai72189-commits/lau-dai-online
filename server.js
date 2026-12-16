'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer, WebSocket } = require('ws');

const PORT = Number(process.env.PORT || 3000);
const ROOT = path.join(__dirname, 'public');
const rooms = new Map();

function send(ws, data) {
  if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}
function cleanName(value) {
  return String(value || 'Người chơi').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 18) || 'Người chơi';
}
function cleanCode(value) {
  return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}
function makeCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  do {
    code = Array.from({ length: 5 }, () => chars[crypto.randomInt(chars.length)]).join('');
  } while (rooms.has(code));
  return code;
}
function makeRoom(code, chapter, practice) {
  const room = {
    code,
    chapter: [1, 2, 3].includes(Number(chapter)) ? Number(chapter) : 1,
    practice: !!practice,
    started: false,
    startRequested: false,
    players: new Map(),
    history: [],
    shared: new Set(),
    liftTriggered: false,
    createdAt: Date.now()
  };
  rooms.set(code, room);
  return room;
}
function playerList(room) {
  return [...room.players.values()].map(p => ({
    id: p.id,
    slot: p.slot,
    name: p.name,
    active: !!p.active,
    x: p.x,
    z: p.z,
    yaw: p.yaw,
    LV: p.LV,
    chapter: p.chapter,
    phase: p.phase,
    state: p.state,
    lightOn: p.lightOn,
    hid: p.hid
  }));
}
function broadcast(room, data, except) {
  for (const p of room.players.values()) {
    if (p.ws && p.ws !== except) send(p.ws, data);
  }
}
function roster(room) {
  broadcast(room, { type: 'roster', room: room.code, players: playerList(room), count: [...room.players.values()].filter(p => p.active).length });
}
function startRoom(room) {
  if (room.started) return false;
  const players = [...room.players.values()].filter(p => p.active);
  if (players.length < 2 || players.length > 3) return false;
  room.started = true;
  broadcast(room, {
    type: 'start', room: room.code, chapter: room.chapter, practice: room.practice,
    players: playerList(room), history: room.history, playerCount: players.length
  });
  return true;
}
function tryStart(room) {
  // Đủ 3 người thì tự bắt đầu; 2 người có thể bấm nút Bắt đầu trong sảnh.
  const active = [...room.players.values()].filter(p => p.active);
  if (!room.started && active.length === 3) startRoom(room);
}
function maybeAdvanceElevator(room) {
  if (room.liftTriggered || !room.started || room.chapter !== 1) return;
  // Chỉ tính người đang kết nối: phòng 2 người chờ 2/2, phòng 3 người chờ 3/3.
  const ps = [...room.players.values()].filter(p => p.active);
  if (ps.length < 2 || ps.length > 3 || !ps.every(p => p.chapter === 1 && p.LV === 1 && p.phase >= 3 && p.state !== 'over')) return;
  // Vùng bên trong cabin ở chân thang máy; không dịch chuyển người chưa bước vào.
  if (ps.every(p => Number.isFinite(p.x) && p.x < 2.6 && Math.abs((p.z || 25.5) - 25.5) < 3.2)) {
    room.liftTriggered = true;
    room.chapter = 2;
    for (const p of ps) p.chapter = 2;
    broadcast(room, { type: 'transition', chapter: 2, count: ps.length, reason: `Cả ${ps.length} người đã vào thang máy.` });
  }
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname === '/healthz') {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
    return res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
  }
  let file = url.pathname === '/' ? 'index.html' : path.basename(url.pathname);
  const full = path.join(ROOT, file);
  if (!full.startsWith(ROOT) || !fs.existsSync(full) || !fs.statSync(full).isFile()) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    return res.end('Not found');
  }
  const ext = path.extname(full).toLowerCase();
  const type = ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream';
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache' });
  fs.createReadStream(full).pipe(res);
});

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 24 * 1024 });
wss.on('connection', ws => {
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('message', raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'join') {
      if (ws.room) return;
      const requested = cleanCode(msg.room);
      const code = requested || makeCode();
      let room = rooms.get(code);
      // Chỉ tạo phòng khi client gửi mã trống (nút Tạo phòng mới).
      // Nếu người chơi nhập mã tham gia không tồn tại, báo lỗi thay vì tự tạo phòng khác.
      if (!room && requested) {
        send(ws, { type: 'error', message: 'Không tìm thấy phòng này. Hãy kiểm tra mã phòng với chủ phòng.' });
        return;
      }
      if (!room) room = makeRoom(code, msg.chapter, msg.practice);

      const token = String(msg.token || '').slice(0, 100);
      let player = token ? [...room.players.values()].find(p => p.token === token) : null;
      if (player) {
        if (player.active && player.ws && player.ws.readyState === WebSocket.OPEN) {
          send(ws, { type: 'error', message: 'Phiên người chơi này đang mở ở một cửa sổ khác.' });
          return;
        }
      } else {
        if (room.started) {
          send(ws, { type: 'error', message: 'Phòng đã bắt đầu và đủ chỗ. Hãy dùng lại phiên cũ hoặc tạo phòng mới.' });
          return;
        }
        if (room.players.size >= 3) {
          send(ws, { type: 'error', message: 'Phòng đã đủ 3 người.' });
          return;
        }
        let slot = 0;
        while ([...room.players.values()].some(p => p.slot === slot)) slot++;
        player = {
          id: crypto.randomUUID(),
          slot,
          token: crypto.randomBytes(24).toString('hex'),
          name: cleanName(msg.name),
          active: false,
          x: 43.5,
          z: 25.5,
          yaw: 0,
          LV: 1,
          chapter: room.chapter,
          phase: 1,
          state: 'menu',
          lightOn: true,
          lastStateAt: 0,
          lastBroadcastAt: 0,
          ws: null
        };
        room.players.set(player.id, player);
      }
      player.name = cleanName(msg.name || player.name);
      player.active = true;
      player.ws = ws;
      ws.room = room;
      ws.player = player;
      send(ws, {
        type: 'welcome',
        id: player.id,
        slot: player.slot,
        token: player.token,
        room: room.code,
        chapter: room.chapter,
        practice: room.practice,
        started: room.started,
        players: playerList(room),
        history: room.history
      });
      roster(room);
      tryStart(room);
      return;
    }

    const room = ws.room;
    const player = ws.player;
    if (!room || !player || !player.active) return;

    if (msg.type === 'startGame') {
      if (player.slot !== 0) {
        send(ws, { type: 'error', message: 'Chỉ chủ phòng mới có thể bắt đầu khi phòng có 2 người.' });
        return;
      }
      const active = [...room.players.values()].filter(p => p.active);
      if (active.length < 2) {
        send(ws, { type: 'error', message: 'Cần ít nhất 2 người trong phòng để bắt đầu.' });
        return;
      }
      if (!startRoom(room)) send(ws, { type: 'error', message: 'Không thể bắt đầu phòng lúc này.' });
      return;
    }

    if (msg.type === 'chat') {
      const text = String(msg.text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 240);
      const now = Date.now();
      if (!text || (player.lastChatAt && now - player.lastChatAt < 450)) return;
      player.lastChatAt = now;
      broadcast(room, { type: 'chat', id: player.id, name: player.name, text, time: now });
      return;
    }

    if (msg.type === 'signal') {
      const to = String(msg.to || '').slice(0, 80);
      const target = room.players.get(to);
      const signal = msg.signal;
      if (!target || !target.active || !target.ws || !signal || typeof signal !== 'object') return;
      const kind = String(signal.type || 'candidate');
      if (!['offer', 'answer', 'candidate'].includes(kind)) return;
      // Chỉ chuyển tiếp tín hiệu WebRTC đến người chơi trong cùng phòng; âm thanh đi ngang hàng.
      send(target.ws, { type: 'signal', from: player.id, signal });
      return;
    }

    if (msg.type === 'state') {
      const now = Date.now();
      if (now - player.lastStateAt < 55) return;
      player.lastStateAt = now;
      const d = msg.data || {};
      const num = (v, fallback) => Number.isFinite(Number(v)) ? Number(v) : fallback;
      player.x = Math.max(-500, Math.min(1000, num(d.x, player.x)));
      player.z = Math.max(-500, Math.min(1000, num(d.z, player.z)));
      player.yaw = num(d.yaw, player.yaw);
      player.LV = num(d.LV, player.LV);
      player.chapter = room.chapter;
      player.phase = num(d.phase, player.phase);
      player.state = String(d.state || player.state).slice(0, 20);
      player.lightOn = !!d.lightOn;
      player.hid = !!d.hid;
      if (now - player.lastBroadcastAt >= 85) {
        player.lastBroadcastAt = now;
        broadcast(room, {
          type: 'positions',
          players: playerList(room)
        }, ws);
      }
      maybeAdvanceElevator(room);
      return;
    }

    if (msg.type === 'action') {
      const action = String(msg.action || '').slice(0, 24);
      const data = msg.data && typeof msg.data === 'object' ? msg.data : {};
      const key = String(data.key || data.name || data.index || data.slot || '').slice(0, 100);
      const evt = {
        type: action,
        data,
        playerId: player.id,
        playerName: player.name,
        time: Date.now()
      };
      const localOnly = action === 'batteryLog';
      if (!localOnly) {
        const dedupe = `${action}:${key}`;
        if (room.shared.has(dedupe)) {
          // Nhánh truyện tầng hầm chỉ được chọn một lần; gửi lại lựa chọn đầu tiên
          // cho người vừa chọn khác để tất cả máy khách tiếp tục cùng một nhánh.
          if (action === 'c2path') {
            const firstChoice = room.history.find(item => item.type === 'c2path');
            if (firstChoice) send(ws, { type: 'action', event: firstChoice });
          }
          return;
        }
        room.shared.add(dedupe);
        room.history.push(evt);
        if (room.history.length > 350) room.history.splice(0, room.history.length - 350);
      }
      broadcast(room, { type: 'action', event: evt });
      return;
    }
  });

  ws.on('close', () => {
    const room = ws.room;
    const player = ws.player;
    if (!room || !player) return;
    // Giữ slot và token để người chơi có thể tải lại trang rồi quay lại cùng phòng.
    player.active = false;
    player.ws = null;
    if (!room.started) room.players.delete(player.id);
    roster(room);
  });
  ws.on('error', () => {});
});

const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (ws.isAlive === false) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
}, 30000);
server.on('close', () => clearInterval(heartbeat));

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Lau Dai online server listening on ${PORT}`);
});
