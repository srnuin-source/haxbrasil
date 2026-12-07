'use strict';
const fs = require('fs');
const path = require('path');

const DEFAULTS = {
  version: 1,
  video: {
    mode: 'window', stretchX: 100, stretchY: 100, keepAspect: false, zoom: 100,
    vsync: true, customRes: { enabled: false, w: 1280, h: 720 }
  },
  perf: { fpsPreset: '60', fpsCustom: 90, background: true, showHud: true },
  ui: { theme: 'dark', accent: '#4cc2ff', panelOpacity: 92, uiScale: 100, hudPos: 'top-right' },
  audio: { volume: 100, muted: false },
  window: { width: 1280, height: 760, x: null, y: null }
};

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

// Mescla `patch` sobre `base`, aceitando apenas chaves conhecidas e do mesmo tipo.
function merge(base, patch) {
  const out = structuredClone(base);
  if (!isObj(patch)) return out;
  for (const k of Object.keys(patch)) {
    if (!(k in out)) continue;
    if (isObj(out[k])) { if (isObj(patch[k])) out[k] = merge(out[k], patch[k]); continue; }
    if (out[k] !== null && typeof patch[k] !== typeof out[k]) continue;
    out[k] = patch[k];
  }
  return out;
}

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

// Carrega configurações; se o arquivo estiver corrompido tenta o backup; senão usa o padrão.
function load(dir) {
  const file = path.join(dir, 'settings.json');
  for (const f of [file, file + '.bak']) {
    try { return merge(DEFAULTS, readJson(f)); } catch { /* tenta o próximo */ }
  }
  return structuredClone(DEFAULTS);
}

// Gravação atômica com backup da versão anterior.
function save(dir, settings) {
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'settings.json');
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(settings, null, 2));
  try { readJson(file); fs.copyFileSync(file, file + '.bak'); } catch { /* sem arquivo válido anterior */ }
  fs.renameSync(tmp, file);
}

module.exports = { DEFAULTS, merge, load, save };
