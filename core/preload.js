'use strict';
const { contextBridge, ipcRenderer } = require('electron');

async function call(method, args) {
  const res = await ipcRenderer.invoke('noor:api', { method, args: args || {} });
  if (!res || res.ok === false) {
    const err = new Error((res && res.error) || 'Unexpected error');
    err.code = (res && res.code) || 'ERROR';
    throw err;
  }
  return res.data;
}

contextBridge.exposeInMainWorld('noor', {
  call,
  print: (template, payload) => ipcRenderer.invoke('noor:print', { template, payload }),
  render: (template, payload) => ipcRenderer.invoke('noor:render', { template, payload }),
  csv: (filename, content) => ipcRenderer.invoke('noor:csv', { filename, content }),
  info: () => ipcRenderer.invoke('noor:info'),
  openFolder: (p) => ipcRenderer.invoke('noor:openFolder', p),
  openExternal: (url) => ipcRenderer.invoke('noor:openExternal', url),
  pickImage: () => ipcRenderer.invoke('noor:pickImage'),
  platform: process.platform,
});
