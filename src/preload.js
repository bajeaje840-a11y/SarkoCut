const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('api', {
  importMedia: () => ipcRenderer.invoke('import-media'),
  saveProject: j => ipcRenderer.invoke('save-project', j),
  openProject: () => ipcRenderer.invoke('open-project'),
  exportVideo: (p, preset) => ipcRenderer.invoke('export', p, preset),
  makeProxy: f => ipcRenderer.invoke('make-proxy', f),
  onProxyProgress: cb => ipcRenderer.on('proxy-progress', (e, d) => cb(d)),
  pathForFile: f => webUtils.getPathForFile(f),
  onProgress: cb => ipcRenderer.on('export-progress', (e, pct) => cb(pct)),
  importSubtitle: () => ipcRenderer.invoke('import-subtitle'),
  saveAsset: (dataUrl, name) => ipcRenderer.invoke('save-asset', dataUrl, name),
  chooseFolder: () => ipcRenderer.invoke('choose-folder'),
  crashCheck: () => ipcRenderer.invoke('crash-check'),
  hwEncoder: codec => ipcRenderer.invoke('hw-encoder', codec),
  transcribe: (p, lang) => ipcRenderer.invoke('transcribe', p, lang),
  onCaptionProgress: cb => ipcRenderer.on('caption-progress', (e, pct) => cb(pct)),
});
