const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dashboard', {
  alwaysOnTop: enabled => ipcRenderer.invoke('dashboard:always-on-top', enabled)
});
