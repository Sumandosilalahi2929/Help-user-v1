const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('api', {
  session: on => ipcRenderer.send('session', on),
  input: e => ipcRenderer.send('input', e)
});
