'use strict';
/**
 * IPC bridge shared by the three programs.
 * One channel (`noor:api`) carries every service call; a second set of
 * channels handles printing to PDF, CSV export and small desktop helpers.
 */
const fs = require('fs');
const path = require('path');
const { ipcMain, BrowserWindow, dialog, shell, app } = require('electron');
const services = require('./services');
const print = require('./print');
const dbmod = require('./db');

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}

async function htmlToPdf(html, filename) {
  const dir = dbmod.exportsDir();
  fs.mkdirSync(dir, { recursive: true });
  const tmp = path.join(dir, `.render-${stamp()}.html`);
  fs.writeFileSync(tmp, html, 'utf8');
  const win = new BrowserWindow({
    show: false,
    webPreferences: { offscreen: true, javascript: false, contextIsolation: true },
  });
  try {
    await win.loadFile(tmp);
    const pdf = await win.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: { top: 0.4, bottom: 0.4, left: 0.4, right: 0.4 },
      preferCSSPageSize: false,
    });
    const safe = String(filename || 'document.pdf').replace(/[^\w.\-\u0600-\u06FF]+/g, '-');
    const out = path.join(dir, safe);
    fs.writeFileSync(out, pdf);
    return { path: out, dir };
  } finally {
    win.destroy();
    try { fs.unlinkSync(tmp); } catch (e) { /* temp already gone */ }
  }
}

function buildDocument(template, payload) {
  const fn = print[template];
  if (!fn) throw new Error(`Unknown template ${template}`);
  return fn(payload);
}

function registerIpc() {
  ipcMain.handle('noor:api', (event, { method, args }) => {
    try {
      return { ok: true, data: services.call(method, args) };
    } catch (err) {
      return { ok: false, error: err.message || String(err), code: err.code || 'ERROR' };
    }
  });

  ipcMain.handle('noor:print', async (event, { template, payload }) => {
    try {
      const doc = buildDocument(template, payload);
      const res = await htmlToPdf(doc.html, doc.filename);
      return { ok: true, ...res, filename: doc.filename };
    } catch (err) {
      return { ok: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('noor:render', (event, { template, payload }) => {
    try {
      return { ok: true, html: buildDocument(template, payload).html };
    } catch (err) {
      return { ok: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('noor:csv', (event, { filename, content }) => {
    try {
      const dir = dbmod.exportsDir();
      fs.mkdirSync(dir, { recursive: true });
      const safe = String(filename || 'export.csv').replace(/[^\w.\-]+/g, '-');
      const out = path.join(dir, safe);
      fs.writeFileSync(out, '\ufeff' + content, 'utf8');
      return { ok: true, path: out, dir };
    } catch (err) {
      return { ok: false, error: err.message || String(err) };
    }
  });

  ipcMain.handle('noor:info', () => ({
    appVersion: app.getVersion(),
    electron: process.versions.electron,
    node: process.versions.node,
    chrome: process.versions.chrome,
    dataDir: dbmod.dataDir(),
    exportsDir: dbmod.exportsDir(),
    mediaDir: dbmod.mediaDir(),
    dbFile: dbmod.file(),
    platform: process.platform,
  }));

  ipcMain.handle('noor:openFolder', (event, target) => {
    const dir = target || dbmod.exportsDir();
    return shell.openPath(dir);
  });

  ipcMain.handle('noor:openExternal', (event, url) => {
    if (!/^https:\/\//.test(String(url))) return { ok: false, error: 'blocked' };
    shell.openExternal(url);
    return { ok: true };
  });

  ipcMain.handle('noor:pickImage', async () => {
    const res = await dialog.showOpenDialog({
      title: 'اختر صورة الأشعة',
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['jpg', 'jpeg', 'png', 'webp'] }],
    });
    if (res.canceled || !res.filePaths.length) return null;
    return res.filePaths[0];
  });
}

module.exports = { registerIpc };
