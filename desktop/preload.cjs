'use strict'

const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('aegisDesktop', Object.freeze({
  isDesktop: true,
  platform: process.platform,
  versions: Object.freeze({
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node
  }),
  readConfig: key => ipcRenderer.sendSync('aegis:read-config', key),
  writeConfig: (key, value) => ipcRenderer.sendSync('aegis:write-config', key, value),
  toggleFullscreen: () => ipcRenderer.invoke('aegis:toggle-fullscreen'),
  getSystemInfo: () => ipcRenderer.invoke('aegis:get-system-info'),
  quit: () => ipcRenderer.send('aegis:quit')
}))
