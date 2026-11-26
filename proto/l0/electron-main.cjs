const { app, BrowserWindow } = require('electron');
const path = require('node:path');
app.whenReady().then(() => {
  const w = new BrowserWindow({ width: 1280, height: 800, show: true, webPreferences: { contextIsolation: true } });
  w.loadFile(path.join(__dirname, 'index.html'), { search: process.env.L0_QUERY || '' });
});
