'use strict';
const { app, BrowserWindow, WebContentsView, ipcMain, screen } = require('electron');
const path = require('path');
const store = require('./store');
const initUpdater = require('./updater');

const TITLE = 36, SIDE = 56, PANEL = 360;
const HOME_URL = 'https://www.haxball.com/play';

const dir = app.getPath('userData');
let S = store.load(dir);

// Flags do Chromium só valem no início: mudar depois exige reiniciar.
const startup = { unlimited: S.perf.fpsPreset === 'unlimited', vsync: S.video.vsync };
const vsyncOff = (s) => s.perf.fpsPreset === 'unlimited' || !s.video.vsync;
const startupVsyncOff = startup.unlimited || !startup.vsync;
if (startup.unlimited) app.commandLine.appendSwitch('disable-frame-rate-limit');
if (startupVsyncOff) app.commandLine.appendSwitch('disable-gpu-vsync');

if (!app.requestSingleInstanceLock()) app.quit();

let win, game, view = 'home', panelOpen = false, loaded = false;
let prevBounds = null, isBorderless = false, hist = [], saveTimer = null;

const zoomUi = () => S.ui.uiScale / 100;
const modeKey = (s) => JSON.stringify([s.video.mode, s.video.customRes]);
const isHax = (u) => { try { const h = new URL(u).hostname; return h === 'haxball.com' || h.endsWith('.haxball.com'); } catch { return false; } };
const send = (ch, d) => { if (win && !win.isDestroyed()) win.webContents.send(ch, d); };

function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 300); }
function flush() {
  clearTimeout(saveTimer);
  try { store.save(dir, S); } catch (e) { send('error', 'Não foi possível salvar as configurações: ' + e.message); }
}

function gameCfg() {
  const v = S.video, p = S.perf;
  const limit = p.fpsPreset === 'unlimited' ? 0 : p.fpsPreset === 'custom' ? p.fpsCustom : Number(p.fpsPreset);
  const sx = v.stretchX / 100;
  return {
    limit, gain: S.audio.muted ? 0 : S.audio.volume / 100,
    sx, sy: v.keepAspect ? sx : v.stretchY / 100,
    hud: { show: p.showHud, pos: S.ui.hudPos }
  };
}

function forFrames(fn) {
  try { for (const f of game.webContents.mainFrame.framesInSubtree) fn(f); } catch { /* view destruída */ }
}
function pushCfg() {
  const js = 'window.__hx&&window.__hx.apply(' + JSON.stringify(gameCfg()) + ')';
  forFrames((f) => f.executeJavaScript(js).catch(() => {}));
}

function layout() {
  if (!win || !game) return;
  const fs = win.isFullScreen(), z = zoomUi();
  const [W, H] = win.getContentSize();
  const t = fs ? 0 : Math.round(TITLE * z), s = fs ? 0 : Math.round(SIDE * z), p = panelOpen ? Math.round(PANEL * z) : 0;
  game.setBounds({ x: s, y: t, width: Math.max(1, W - s - p), height: Math.max(1, H - t) });
  game.setVisible(view === 'game');
}
function notifyState() {
  send('state', { view, panelOpen, fs: win.isFullScreen(), maximized: win.isMaximized() });
}

function setMode() {
  const m = S.video.mode;
  if (m === 'fullscreen') { if (!win.isFullScreen()) win.setFullScreen(true); return; }
  if (win.isFullScreen()) win.setFullScreen(false);
  if (m === 'borderless') {
    if (!isBorderless) { prevBounds = win.getBounds(); isBorderless = true; }
    win.setBounds(screen.getDisplayMatching(win.getBounds()).bounds);
  } else {
    if (isBorderless) { isBorderless = false; if (prevBounds) win.setBounds(prevBounds); }
    const r = S.video.customRes;
    if (r.enabled) win.setContentSize(r.w, r.h);
  }
}

function apply(prev) {
  win.webContents.setZoomFactor(zoomUi());
  game.webContents.setZoomFactor(S.video.zoom / 100);
  game.webContents.setBackgroundThrottling(S.perf.background);
  if (!prev || modeKey(prev) !== modeKey(S)) setMode();
  pushCfg(); layout(); notifyState();
  const need = (S.perf.fpsPreset === 'unlimited') !== startup.unlimited || vsyncOff(S) !== startupVsyncOff;
  send('restart-needed', need);
}

function update(patch) {
  const prev = S;
  S = store.merge(S, patch);
  scheduleSave();
  apply(prev);
  return S;
}

function showView(v) {
  view = v;
  if (v === 'game' && !loaded) { loaded = true; game.webContents.loadURL(HOME_URL); }
  layout(); notifyState();
}
function togglePanel() { panelOpen = !panelOpen; layout(); notifyState(); }
function toggleFullscreen() { update({ video: { mode: S.video.mode === 'fullscreen' ? 'window' : 'fullscreen' } }); }

function hotkeys(wc) {
  wc.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    if (i.key === 'F10') { e.preventDefault(); togglePanel(); }
    else if (i.key === 'F11') { e.preventDefault(); toggleFullscreen(); }
  });
}

async function tick() {
  if (!win || win.isDestroyed()) return;
  let fps = 0;
  if (view === 'game' && loaded) {
    const jobs = [];
    forFrames((f) => jobs.push(f.executeJavaScript('window.__hx?window.__hx.fps:0').then((v) => { fps = Math.max(fps, v || 0); }).catch(() => {})));
    await Promise.all(jobs);
  }
  hist.push(fps); if (hist.length > 30) hist.shift();
  const avg = hist.reduce((a, b) => a + b, 0) / hist.length;
  const stab = avg > 0 ? Math.round((Math.min(...hist) / avg) * 100) : 0;
  const m = app.getAppMetrics();
  const cpu = Math.round(m.reduce((a, p) => a + p.cpu.percentCPUUsage, 0));
  const mem = Math.round(m.reduce((a, p) => a + p.memory.workingSetSize, 0) / 1024);
  send('metrics', { fps, stab, cpu, mem });
  if (view === 'game' && S.perf.showHud) {
    const t = `FPS ${fps} | estab. ${stab}% | CPU ${cpu}% | RAM ${mem} MB`;
    try { game.webContents.mainFrame.executeJavaScript('window.__hx&&window.__hx.hud(' + JSON.stringify(t) + ')').catch(() => {}); } catch { /* ignora */ }
  }
}

function createWindow() {
  const b = S.window;
  const pos = Number.isFinite(b.x) && Number.isFinite(b.y) ? { x: b.x, y: b.y } : {};
  win = new BrowserWindow({
    ...pos, width: b.width, height: b.height, minWidth: 900, minHeight: 560,
    frame: false, show: false, backgroundColor: '#0d1117', title: 'HaxBall Desktop',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });

  game = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'game-preload.js'), contextIsolation: true, nodeIntegration: false,
      nodeIntegrationInSubFrames: true, sandbox: false, backgroundThrottling: S.perf.background
    }
  });
  win.contentView.addChildView(game);

  // Tudo fica na mesma janela: nenhum link abre navegador ou nova janela.
  game.webContents.setWindowOpenHandler(({ url }) => {
    if (isHax(url)) game.webContents.loadURL(url);
    return { action: 'deny' };
  });
  game.webContents.on('will-navigate', (e, u) => { if (!isHax(u)) e.preventDefault(); });
  game.webContents.on('did-finish-load', pushCfg);
  game.webContents.on('did-frame-finish-load', pushCfg);
  game.webContents.on('did-fail-load', (_e, code, desc, _u, main) => {
    if (main && code !== -3) send('error', `Falha ao carregar o HaxBall (${desc}). Verifique sua conexão.`);
  });
  game.webContents.on('render-process-gone', () => {
    send('error', 'O jogo travou e foi recarregado automaticamente.');
    setTimeout(() => { try { game.webContents.reload(); } catch { /* ignora */ } }, 800);
  });
  hotkeys(win.webContents); hotkeys(game.webContents);

  win.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => { win.show(); apply(null); });
  for (const ev of ['resize', 'enter-full-screen', 'leave-full-screen', 'maximize', 'unmaximize']) {
    win.on(ev, () => { layout(); notifyState(); });
  }
  win.on('close', () => {
    if (S.video.mode === 'window' && !win.isFullScreen() && !win.isMaximized()) {
      const r = win.getBounds();
      S.window = { width: r.width, height: r.height, x: r.x, y: r.y };
    }
    flush();
  });
}

ipcMain.on('game:cfg', (e) => { e.returnValue = gameCfg(); });
ipcMain.handle('settings:get', () => S);
ipcMain.handle('settings:set', (_e, patch) => update(patch));
ipcMain.handle('settings:reset', () => {
  const prev = S; S = store.merge(store.DEFAULTS, { window: S.window });
  scheduleSave(); apply(prev); return S;
});
ipcMain.on('win:min', () => win.minimize());
ipcMain.on('win:max', () => (win.isMaximized() ? win.unmaximize() : win.maximize()));
ipcMain.on('win:close', () => win.close());
ipcMain.on('nav', (_e, v) => showView(v === 'game' ? 'game' : 'home'));
ipcMain.on('panel', togglePanel);
ipcMain.on('room', (_e, url) => {
  if (!isHax(url)) return send('error', 'Link inválido: use um link de sala do haxball.com.');
  loaded = true; game.webContents.loadURL(url); showView('game');
});
ipcMain.on('reload', () => { if (loaded) game.webContents.reload(); });
ipcMain.on('relaunch', () => { flush(); app.relaunch(); app.exit(0); });

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('before-quit', flush);
app.on('window-all-closed', () => app.quit());

app.whenReady().then(() => {
  createWindow();
  setInterval(tick, 1000);
  initUpdater((m) => send('info', m));
});
