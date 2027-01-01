// Application de bureau : une fenêtre pour le jeu, un processus à part pour la reconnaissance vocale.
const { app, BrowserWindow, protocol, net, session, utilityProcess, MessageChannelMain, ipcMain, Menu, shell } = require('electron');
const path = require('node:path'), fs = require('node:fs'), os = require('node:os'), { pathToFileURL } = require('node:url');

const ressource = (emballe, source) => app.isPackaged ? path.join(process.resourcesPath, emballe) : path.join(__dirname, source);
const JEU = ressource('jeu', '../jeu'), MODELE = ressource('modele-vocal', 'modele-vocal'), ORIGINE = 'app://napovoc';
const arg = n => process.argv.find(a => a.startsWith(`--${n}=`))?.slice(n.length + 3);

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (arg('essai')) process.on('uncaughtException', e => { fs.mkdirSync(arg('essai'), { recursive: true }); fs.writeFileSync(path.join(arg('essai'), 'essai.txt'), 'ÉCHEC au démarrage : ' + e.stack); app.exit(2); });
if (arg('essai')) app.setPath('userData', fs.mkdtempSync(path.join(app.getPath('temp'), 'napovoc-essai-'))); else if (!app.requestSingleInstanceLock()) app.exit();

let fen, vocal;
function connecte() {
  const { port1, port2 } = new MessageChannelMain();
  if (!vocal) {
    vocal = utilityProcess.fork(path.join(__dirname, 'vocal.cjs'), [MODELE], { serviceName: 'Reconnaissance vocale' });
    vocal.once('spawn', () => { try { os.setPriority(vocal.pid, os.constants.priority.PRIORITY_ABOVE_NORMAL); } catch { /* droits insuffisants : sans gravité */ } });
    vocal.once('exit', c => { vocal = null; if (!app.quitte) console.error('reconnaissance vocale arrêtée, code ' + c); });
  }
  vocal.postMessage('port', [port1]); fen.webContents.postMessage('port', null, [port2]);
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle('app', q => {
    const f = path.normalize(path.join(JEU, decodeURIComponent(new URL(q.url).pathname)));
    return f.startsWith(JEU + path.sep) ? net.fetch(pathToFileURL(f).href) : new Response('interdit', { status: 403 });
  });
  const permis = (p, o) => o?.startsWith(ORIGINE) && ['media', 'fullscreen', 'pointerLock'].includes(p);
  session.defaultSession.setPermissionRequestHandler((w, p, r) => r(permis(p, w.getURL())));
  session.defaultSession.setPermissionCheckHandler((w, p, o) => permis(p, o));
  ipcMain.on('connecte', connecte);
  fen = new BrowserWindow({ ...(arg('essai') ? { width: 640, height: 400 } : { width: 1440, height: 860, minWidth: 900, minHeight: 600 }), backgroundColor: '#10332a', show: !arg('essai'), title: 'Napovoc', icon: path.join(__dirname, 'icone.png'), webPreferences: { preload: path.join(__dirname, 'preload.cjs'), sandbox: true, contextIsolation: true, backgroundThrottling: !arg('essai') } });
  fen.webContents.setWindowOpenHandler(({ url }) => { if (url.startsWith('https://')) shell.openExternal(url); return { action: 'deny' }; });
  fen.webContents.on('will-navigate', (e, u) => { if (!u.startsWith(ORIGINE)) e.preventDefault(); });
  fen.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { fen.setFullScreen(!fen.isFullScreen()); e.preventDefault(); } });
  fen.loadURL(ORIGINE + '/index.html');
  fen.modele = MODELE;
  if (arg('essai')) require('./essai.cjs')(fen, arg('essai'));
});
app.on('second-instance', () => { if (fen) { if (fen.isMinimized()) fen.restore(); fen.focus(); } });
app.on('before-quit', () => { app.quitte = true; });
app.on('window-all-closed', () => app.quit());
