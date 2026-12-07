'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const store = require('../src/main/store');

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'hxd-'));

test('sem arquivo retorna padrões', () => {
  assert.deepStrictEqual(store.load(tmp()), store.DEFAULTS);
});

test('salvar e carregar mantém as configurações', () => {
  const d = tmp();
  store.save(d, store.merge(store.DEFAULTS, { video: { stretchX: 140 }, perf: { fpsPreset: '144' } }));
  const r = store.load(d);
  assert.strictEqual(r.video.stretchX, 140);
  assert.strictEqual(r.perf.fpsPreset, '144');
});

test('merge ignora chaves desconhecidas e tipos errados', () => {
  const r = store.merge(store.DEFAULTS, { hack: 1, video: { zoom: 'abc', stretchY: 120 } });
  assert.strictEqual(r.hack, undefined);
  assert.strictEqual(r.video.zoom, 100);
  assert.strictEqual(r.video.stretchY, 120);
});

test('arquivo corrompido recupera do backup', () => {
  const d = tmp();
  store.save(d, store.merge(store.DEFAULTS, { audio: { volume: 30 } }));
  store.save(d, store.merge(store.DEFAULTS, { audio: { volume: 40 } }));
  fs.writeFileSync(path.join(d, 'settings.json'), '{ quebrado');
  assert.strictEqual(store.load(d).audio.volume, 30);
});

test('tudo corrompido volta aos padrões', () => {
  const d = tmp();
  fs.writeFileSync(path.join(d, 'settings.json'), 'x');
  assert.deepStrictEqual(store.load(d), store.DEFAULTS);
});
