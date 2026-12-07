'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hx', {
  get: () => ipcRenderer.invoke('settings:get'),
  set: (p) => ipcRenderer.invoke('settings:set', p),
  reset: () => ipcRenderer.invoke('settings:reset'),
  win: (a) => ipcRenderer.send('win:' + a),
  nav: (v) => ipcRenderer.send('nav', v),
  panel: () => ipcRenderer.send('panel'),
  room: (u) => ipcRenderer.send('room', u),
  relaunch: () => ipcRenderer.send('relaunch'),
  reload: () => ipcRenderer.send('reload'),
  on: (ch, fn) => ipcRenderer.on(ch, (_e, d) => fn(d))
});
