
const { WebSocketServer } = require('ws');
const { randomInt } = require('crypto');
const PORT = process.env.PORT || 8080;
const hosts = new Map();   
const tries = new Map();   
setInterval(() => tries.clear(), 60000);
const send = (ws, m) => ws && ws.readyState === 1 && ws.send(JSON.stringify(m));

new WebSocketServer({ port: PORT, maxPayload: 64 * 1024 }).on('connection', (ws, req) => {
  const ip = req.socket.remoteAddress;
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m) return;
    if (m.type === 'host' && !ws.code) {
      do ws.code = String(randomInt(100000000, 1000000000)); while (hosts.has(ws.code));
      hosts.set(ws.code, ws);
      send(ws, { type: 'code', code: ws.code });
    } else if (m.type === 'join' && !ws.peer) {
      tries.set(ip, (tries.get(ip) || 0) + 1);
      const host = hosts.get(m.code);
      if (tries.get(ip) > 10 || !host || host.peer) return send(ws, { type: 'error', text: 'Kode salah, sedang dipakai, atau terlalu banyak percobaan.' });
      ws.peer = host; host.peer = ws;
      send(host, { type: 'request' });
    } else if (m.type === 'signal') send(ws.peer, m);
  });
  ws.on('close', () => {
    if (ws.code) hosts.delete(ws.code);
    if (ws.peer) { send(ws.peer, { type: 'bye' }); ws.peer.peer = null; }
  });
});
console.log('Server signaling di port ' + PORT);
