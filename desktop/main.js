// SKYWAY de bureau : sert desktop/www sous app://skyway/ (origine stable et sécurisée : localStorage, micro, modules ES).
const { app, BrowserWindow, Menu, protocol, session, shell } = require('electron');
const fs = require('fs'), path = require('path');

const WWW = path.join(__dirname, 'www'), ORIGIN = 'app://skyway';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8'
};
// Aucune ressource distante ; wss: = mode En ligne (mise en relation des pilotes)
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; " +
  "media-src 'self' data: blob: mediastream:; worker-src 'self' blob:; connect-src 'self' data: blob: wss:; object-src 'none'; base-uri 'none'";

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu');   // PC portables à deux cartes graphiques

async function serve(req) {
  const url = new URL(req.url);
  let name;
  try { name = decodeURIComponent(url.pathname); } catch (e) { return new Response('', { status: 400 }); }
  const file = path.join(WWW, name === '/' ? 'index.html' : name);
  if (url.host !== 'skyway' || !file.startsWith(WWW + path.sep)) return new Response('', { status: 403 });
  try {
    const body = await fs.promises.readFile(file);
    return new Response(body, { headers: { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'content-security-policy': CSP } });
  } catch (e) { return new Response('', { status: 404 }); }
}

const ours = url => url.startsWith(ORIGIN + '/');
const isGame = url => ['/', '/index.html'].includes(new URL(url).pathname);
const external = url => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); };

// ── État de la fenêtre (plein écran) ──
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
const loadState = () => { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch (e) { return {}; } };
const saveState = s => { try { fs.writeFileSync(stateFile(), JSON.stringify(s)); } catch (e) { } };

// Fenêtre réduite ou recouverte : Chromium arrête le rendu, donc on met le vol en pause et on suspend le son,
// sinon le moteur resterait bloqué sur sa dernière note. En ligne le son continue (voix des autres pilotes).
const WHEN_HIDDEN = `document.addEventListener('visibilitychange', () => {
  const ctx = typeof Snd !== 'undefined' && Snd.ctx;
  if (!document.hidden) { if (ctx) ctx.resume(); return; }
  if (window.SKYWAY_PLATFORM) SKYWAY_PLATFORM.pause();
  if (ctx && !(window.SKYWAY_ONLINE && SKYWAY_ONLINE.active())) ctx.suspend();
}); 0`;

let game = null;

function secure(win) {
  const wc = win.webContents;
  wc.setWindowOpenHandler(({ url }) => { if (ours(url)) openPage(url); else external(url); return { action: 'deny' }; });
  wc.on('will-navigate', e => {
    if (!ours(e.url)) { e.preventDefault(); external(e.url); }
    else if (win !== game && isGame(e.url)) { e.preventDefault(); win.close(); if (game) game.focus(); }   // « Jouer » dans le guide
  });
}

const pref = { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false };

function openPage(url) {   // guide, confidentialité
  if (isGame(url)) { game.focus(); return; }
  const win = new BrowserWindow({ width: 1100, height: 800, backgroundColor: '#0b1118', webPreferences: pref });
  secure(win);
  win.loadURL(url);
}

function openGame() {
  const st = loadState();
  game = new BrowserWindow({
    width: 1280, height: 720, minWidth: 900, minHeight: 540, show: false, title: 'SKYWAY',
    backgroundColor: '#0b1118', fullscreen: !!st.fullscreen, webPreferences: pref
  });
  if (!st.fullscreen) game.maximize();
  game.show();
  secure(game);
  const wc = game.webContents;
  game.on('page-title-updated', e => e.preventDefault());
  game.on('enter-full-screen', () => saveState({ fullscreen: true }));
  game.on('leave-full-screen', () => { saveState({ fullscreen: false }); if (st.fullscreen) { st.fullscreen = false; setTimeout(() => game && game.maximize(), 100); } });   // lancé en plein écran : jamais agrandie jusque-là
  wc.on('before-input-event', (e, k) => {
    if (k.type === 'keyDown' && k.key === 'F11' && !k.isAutoRepeat) { e.preventDefault(); game.setFullScreen(!game.isFullScreen()); }
  });
  wc.on('dom-ready', () => wc.executeJavaScript(WHEN_HIDDEN).catch(() => { }));
  game.on('closed', () => { game = null; app.quit(); });
  game.loadURL(ORIGIN + '/');
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (game) { if (game.isMinimized()) game.restore(); game.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('app', serve);
    const OK = ['media', 'fullscreen', 'clipboard-sanitized-write', 'pointerLock'];
    const allow = (perm, origin, d) => OK.includes(perm) && origin.startsWith(ORIGIN) && !(d.mediaTypes || [d.mediaType]).includes('video');
    session.defaultSession.setPermissionRequestHandler((wc, perm, cb, d) => cb(allow(perm, d.requestingUrl || '', d)));
    session.defaultSession.setPermissionCheckHandler((wc, perm, origin, d) => allow(perm, origin || '', d));
    openGame();
  });
}
