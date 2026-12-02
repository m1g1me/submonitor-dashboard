const { app, BrowserWindow, ipcMain, screen, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { restoreBounds } = require('./window-bounds');

function loadState(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) ?? {};
  } catch (error) {
    if (error.code !== 'ENOENT') console.error('Could not read window state:', error);
    return {};
  }
}

function visibleBounds(bounds) {
  return restoreBounds(bounds, screen.getAllDisplays().map(display => display.workArea),
    screen.getPrimaryDisplay().workArea);
}

async function openDashboard() {
  const file = path.join(app.getPath('userData'), 'window-state.json');
  const state = loadState(file);
  const win = new BrowserWindow({
    ...visibleBounds(state.bounds),
    minWidth: 280,
    minHeight: 210,
    alwaysOnTop: state.alwaysOnTop === true,
    backgroundColor: '#111716',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === 'https://open-meteo.com/') {
      shell.openExternal(url).catch(error => console.error('Could not open weather source:', error));
    }
    return { action: 'deny' };
  });

  ipcMain.handle('dashboard:always-on-top', (event, enabled) => {
    if (event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) return;
    if (typeof enabled === 'boolean') win.setAlwaysOnTop(enabled);
    return win.isAlwaysOnTop();
  });

  function ensureVisible() {
    if (win.isMinimized() || win.isMaximized()) return;
    const current = win.getBounds();
    const next = visibleBounds(current);
    if (next !== current) win.setBounds(next);
  }

  screen.on('display-removed', ensureVisible);
  screen.on('display-metrics-changed', ensureVisible);
  win.on('restore', ensureVisible);
  win.on('close', () => {
    try {
      const bounds = visibleBounds(win.getNormalBounds());
      fs.writeFileSync(file + '.tmp', JSON.stringify({
        bounds,
        alwaysOnTop: win.isAlwaysOnTop()
      }, null, 2));
      fs.renameSync(file + '.tmp', file);
    } catch (error) {
      console.error('Could not save window state:', error);
    }
  });
  win.on('closed', () => {
    screen.off('display-removed', ensureVisible);
    screen.off('display-metrics-changed', ensureVisible);
    ipcMain.removeHandler('dashboard:always-on-top');
  });
  win.once('ready-to-show', () => win.show());
  await win.loadFile(path.join(__dirname, 'index.html'));
}

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(openDashboard).catch(error => {
    console.error(error);
    app.exit(1);
  });
} else {
  app.quit();
}
