const { app, BrowserWindow, ipcMain, screen, shell, safeStorage } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { MIN_SIZE, restoreBounds } = require('./window-bounds');
const { getChromeMedia } = require('./services/chrome-media');
const { createGoogleCalendar } = require('./services/google-calendar');
const { getTopNewsFeed, isNewsArticle } = require('./services/top-news');
const { isRecommendationLink } = require('./services/recommendations-links');
const { createRankedRecommendations } = require('./services/ranked-recommendations');
const { getNotionTodos } = require('./services/notion-todos');
const { getOrsayCrowd, orsayLinks } = require('./services/orsay-crowd');
const { updateOrsaySnapshots } = require('./services/orsay-snapshots');

const MAXIMIZED_LAYOUT = { width: 1158, height: 632 };

const configPath = path.join(__dirname, '.env');
if (fs.existsSync(configPath)) process.loadEnvFile(configPath);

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
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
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
  win.webContents.setZoomMode('isolated');
  let wasMaximized;

  function adjustLayout(synchronize = false) {
    if (win.isMinimized()) return;
    const maximized = win.isMaximized();
    const [width, height] = win.getContentSize();
    const scale = maximized ? Math.min(width / MAXIMIZED_LAYOUT.width, height / MAXIMIZED_LAYOUT.height) : 1;
    if (Math.abs(win.webContents.getZoomFactor() - scale) > 0.001) {
      win.webContents.setZoomFactor(scale);
    }
    if (synchronize || wasMaximized !== maximized) {
      win.webContents.send('dashboard:layout-mode', { maximized, ...MAXIMIZED_LAYOUT });
      wasMaximized = maximized;
    }
  }

  for (const event of ['resize', 'maximize', 'unmaximize', 'restore']) {
    win.on(event, () => adjustLayout());
  }
  win.webContents.on('did-finish-load', () => adjustLayout(true));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === 'https://open-meteo.com/' || orsayLinks.has(url) || isNewsArticle(url) || isRecommendationLink(url)) {
      shell.openExternal(url).catch(error => console.error('Could not open external source:', error));
    }
    return { action: 'deny' };
  });

  const calendar = createGoogleCalendar({
    credentialsFile: path.join(__dirname, 'google-calendar-client.json'),
    userData: app.getPath('userData'),
    safeStorage,
    openBrowser: url => shell.openExternal(url)
  });
  const recommendations = createRankedRecommendations({
    cacheFile: path.join(app.getPath('userData'), 'recommendation-rankings.json')
  });
  const handlers = {
    'dashboard:recommendations-cached': () => recommendations.cached(),
    'dashboard:recommendations': () => recommendations.list(),
    'dashboard:recommendation-details': url => recommendations.getDetails(url),
    'dashboard:calendar-upcoming': () => calendar.getUpcoming(),
    'dashboard:calendar-connect': () => calendar.connect(),
    'dashboard:top-news': () => getTopNewsFeed(),
    'dashboard:chrome-media': getChromeMedia,
    'dashboard:notion-todos': () => getNotionTodos(),
    'dashboard:orsay-crowd': async () => {
      const data = await getOrsayCrowd();
      try {
        const file = path.join(app.getPath('userData'), 'orsay-forecast-snapshots.json');
        return { ...data, snapshots: updateOrsaySnapshots(file, data) };
      } catch (error) {
        console.error('Could not save Orsay forecasts:', error);
        return { ...data, snapshots: null };
      }
    }
  };

  for (const [channel, handle] of Object.entries(handlers)) {
    ipcMain.handle(channel, (event, ...args) => {
      if (event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame) return;
      return handle(...args);
    });
  }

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
        bounds
      }, null, 2));
      fs.renameSync(file + '.tmp', file);
    } catch (error) {
      console.error('Could not save window state:', error);
    }
  });
  win.on('closed', () => {
    calendar.dispose();
    screen.off('display-removed', ensureVisible);
    screen.off('display-metrics-changed', ensureVisible);
    for (const channel of Object.keys(handlers)) ipcMain.removeHandler(channel);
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
