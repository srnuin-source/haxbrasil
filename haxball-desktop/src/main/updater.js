'use strict';
// Atualização preparada: para ativar, defina "build.publish" no package.json
// (ex.: provider "generic" ou "github"). Sem isso, a verificação é ignorada com segurança.
const { app } = require('electron');

module.exports = function initUpdater(notify) {
  if (!app.isPackaged) return;
  let autoUpdater;
  try { ({ autoUpdater } = require('electron-updater')); } catch { return; }
  autoUpdater.on('update-downloaded', (i) => notify(`Atualização ${i.version} baixada. Será instalada ao fechar o app.`));
  autoUpdater.on('error', () => { /* sem servidor configurado: silencioso */ });
  autoUpdater.checkForUpdatesAndNotify().catch(() => {});
};
