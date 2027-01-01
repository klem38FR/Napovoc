const { contextBridge, ipcRenderer } = require('electron');
ipcRenderer.on('port', e => window.postMessage('napovoc:port', '*', e.ports));
contextBridge.exposeInMainWorld('napovoc', { connecte: () => ipcRenderer.send('connecte') });
