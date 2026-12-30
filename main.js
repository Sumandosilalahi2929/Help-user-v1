const { app, BrowserWindow, ipcMain, session, desktopCapturer, screen: display } = require('electron');
const path = require('path');
const { mouse, keyboard, screen, Point, Button, Key } = require('@nut-tree-fork/nut-js');
mouse.config.autoDelayMs = 0;
keyboard.config.autoDelayMs = 0;

let win, active = false, queue = Promise.resolve();
const held = new Set(), buttons = new Set();
const BTN = [Button.LEFT, Button.MIDDLE, Button.RIGHT];
const NAMES = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  ShiftLeft: 'LeftShift', ShiftRight: 'RightShift', ControlLeft: 'LeftControl', ControlRight: 'RightControl',
  AltLeft: 'LeftAlt', AltRight: 'RightAlt', MetaLeft: 'LeftSuper', BracketLeft: 'LeftBracket',
  BracketRight: 'RightBracket', Backquote: 'Grave' };
const toKey = code => Key[NAMES[code] ?? code.replace(/^Key/, '').replace(/^Digit/, 'Num')];

async function apply(e) {
  if (e.t === 'move' || e.t === 'down' || e.t === 'up') {
    if (!(e.x >= 0 && e.x <= 1 && e.y >= 0 && e.y <= 1)) return;
    const w = await screen.width(), h = await screen.height();
    await mouse.setPosition(new Point(Math.round(e.x * (w - 1)), Math.round(e.y * (h - 1))));
    const b = BTN[e.b];
    if (e.t === 'down' && b !== undefined) { buttons.add(b); await mouse.pressButton(b); }
    if (e.t === 'up' && b !== undefined) { buttons.delete(b); await mouse.releaseButton(b); }
  } else if (e.t === 'wheel') {
    await (e.d > 0 ? mouse.scrollDown(100) : mouse.scrollUp(100));
  } else if (e.t === 'keydown' || e.t === 'keyup') {
    const k = toKey(String(e.code));
    if (k === undefined) return;
    if (e.t === 'keydown') { held.add(k); await keyboard.pressKey(k); }
    else { held.delete(k); await keyboard.releaseKey(k); }
  }
}
const run = fn => { queue = queue.then(fn).catch(console.error); };

ipcMain.on('input', (_, e) => { if (active) run(() => apply(e)); });
ipcMain.on('session', (_, on) => {
  active = !!on;
  win.setAlwaysOnTop(active);      // klien selalu melihat bahwa ia sedang diremote
  win.setMinimizable(!active);
  if (!active) run(async () => {   // lepas tombol yang masih tertekan
    for (const k of held) await keyboard.releaseKey(k);
    for (const b of buttons) await mouse.releaseButton(b);
    held.clear(); buttons.clear();
  });
});

app.whenReady().then(() => {
  session.defaultSession.setDisplayMediaRequestHandler(async (_, callback) => {
    const sources = await desktopCapturer.getSources({ types: ['screen'] });
    const main = String(display.getPrimaryDisplay().id);
    callback({ video: sources.find(s => s.display_id === main) || sources[0] });
  });
  win = new BrowserWindow({ width: 1000, height: 700, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js') } });
  win.loadFile('index.html');
});
app.on('window-all-closed', () => app.quit());
