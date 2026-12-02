const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dashboard', {
  onLayoutMode: handler => {
    ipcRenderer.on('dashboard:layout-mode', (_event, mode) => handler(mode));
  },
  cachedRecommendations: () => ipcRenderer.invoke('dashboard:recommendations-cached'),
  recommendations: () => ipcRenderer.invoke('dashboard:recommendations'),
  recommendationDetails: url => ipcRenderer.invoke('dashboard:recommendation-details', url),
  alwaysOnTop: enabled => ipcRenderer.invoke('dashboard:always-on-top', enabled),
  upcomingCalendarEvents: () => ipcRenderer.invoke('dashboard:calendar-upcoming'),
  connectCalendar: () => ipcRenderer.invoke('dashboard:calendar-connect'),
  topNewsFeed: () => ipcRenderer.invoke('dashboard:top-news'),
  chromeMedia: () => ipcRenderer.invoke('dashboard:chrome-media'),
  notionTodos: () => ipcRenderer.invoke('dashboard:notion-todos')
});
