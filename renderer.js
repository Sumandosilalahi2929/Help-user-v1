const $ = id => document.getElementById(id);
// Untuk akses lewat internet, tambahkan server TURN Anda di sini.
const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] };
let ws, pc, channel, stream, role;

const signal = data => ws.send(JSON.stringify({ type: 'signal', data }));
const status = t => { $('status').textContent = t; };

function stop(text = 'Sesi berakhir.') {
  api.session(false);
  stream?.getTracks().forEach(t => t.stop());
  pc?.close();
  if (ws) { ws.onclose = null; ws.close(); }
  ws = pc = channel = stream = role = null;
  $('banner').hidden = $('viewer').hidden = true;
  $('home').hidden = false;
  $('code').textContent = '';
  status(text);
}

function newPeer() {
  pc = new RTCPeerConnection(ICE);
  pc.onicecandidate = e => e.candidate && signal({ candidate: e.candidate });
  pc.onconnectionstatechange = () => ['failed', 'disconnected'].includes(pc?.connectionState) && stop('Koneksi terputus.');
}

function open(myRole, first) {
  stop('Menghubungkan ke server...');
  role = myRole;
  try { ws = new WebSocket($('server').value.trim()); } catch { return stop('Alamat server tidak valid.'); }
  ws.onopen = () => ws.send(JSON.stringify(first));
  ws.onclose = () => stop('Server tidak bisa dihubungi atau terputus.');
  ws.onmessage = async ({ data }) => {
    const m = JSON.parse(data);
    if (m.type === 'code') { $('code').textContent = m.code; status('Berikan kode ini hanya kepada orang yang Anda kenal.'); }
    if (m.type === 'error') stop(m.text);
    if (m.type === 'bye') stop();
    if (m.type === 'request' && role === 'host') accept();
    if (m.type === 'signal') handle(m.data);
  };
}


async function accept() {
  if (!confirm('Seseorang ingin melihat layar dan mengendalikan komputer ini.\n\nJangan izinkan jika Anda tidak mengenalnya. Izinkan?')) return stop('Permintaan ditolak.');
  try { stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false }); }
  catch { return stop('Layar gagal dibagikan.'); }
  if (!ws) return stream.getTracks().forEach(t => t.stop());
  newPeer();
  stream.getTracks().forEach(t => pc.addTrack(t, stream));
  channel = pc.createDataChannel('input');
  channel.onmessage = e => api.input(JSON.parse(e.data));
  channel.onclose = () => stop();
  await pc.setLocalDescription(await pc.createOffer());
  signal({ sdp: pc.localDescription });
  api.session(true);
  $('banner').hidden = false;
}

async function handle(d) {
  if (!pc) {
    if (role !== 'viewer') return;
    newPeer();
    pc.ontrack = e => {
      $('video').srcObject = e.streams[0];
      $('home').hidden = true; $('viewer').hidden = false; $('video').focus();
    };
    pc.ondatachannel = e => { channel = e.channel; channel.onclose = () => stop(); };
  }
  if (d.candidate) return pc.addIceCandidate(d.candidate).catch(console.error);
  await pc.setRemoteDescription(d.sdp);
  if (d.sdp.type === 'offer') {
    await pc.setLocalDescription(await pc.createAnswer());
    signal({ sdp: pc.localDescription });
  }
}


const video = $('video');
const send = e => channel?.readyState === 'open' && channel.send(JSON.stringify(e));
function pos(ev) {
  const r = video.getBoundingClientRect();
  const s = Math.min(r.width / video.videoWidth, r.height / video.videoHeight);
  const w = video.videoWidth * s, h = video.videoHeight * s;
  return { x: (ev.clientX - r.left - (r.width - w) / 2) / w, y: (ev.clientY - r.top - (r.height - h) / 2) / h };
}
let last = 0;
video.onmousemove = e => { if (Date.now() - last > 30) { last = Date.now(); send({ t: 'move', ...pos(e) }); } };
video.onmousedown = e => { video.focus(); send({ t: 'down', b: e.button, ...pos(e) }); };
video.onmouseup = e => send({ t: 'up', b: e.button, ...pos(e) });
video.oncontextmenu = e => e.preventDefault();
video.onwheel = e => send({ t: 'wheel', d: Math.sign(e.deltaY) });
video.onkeydown = video.onkeyup = e => { e.preventDefault(); send({ t: e.type, code: e.code }); };

$('share').onclick = () => open('host', { type: 'host' });
$('connect').onclick = () => open('viewer', { type: 'join', code: $('target').value.trim() });
$('stopHost').onclick = $('stopViewer').onclick = () => stop();
