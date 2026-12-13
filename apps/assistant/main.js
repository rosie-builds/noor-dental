'use strict';
/**
 * Noor Dental — Assistant (desktop program 3 of 3)
 * The station next to the dentist: queue, patient prep, notes to the doctor.
 */
const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, Menu } = require('electron');

// In the repo the shared core sits at ../../core; in a packaged build
// (scripts/package.mjs) it is copied next to main.js as ./core.
const CORE = fs.existsSync(path.join(__dirname, 'core'))
  ? path.join(__dirname, 'core')
  : path.join(__dirname, '..', '..', 'core');
const { registerIpc } = require(path.join(CORE, 'ipc'));

app.setName('Noor Dental Assistant');

function createWindow() {
  const win = new BrowserWindow({
    width: 1420,
    height: 920,
    minWidth: 1100,
    minHeight: 700,
    show: false,
    backgroundColor: '#080e18',
    title: 'Noor Dental — Assistant',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(CORE, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });
  win.once('ready-to-show', () => win.show());
  if (process.env.NOOR_DEV_URL) win.loadURL(process.env.NOOR_DEV_URL);
  else win.loadFile(path.join(__dirname, 'dist/index.html'));
  return win;
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  registerIpc();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => app.quit());
