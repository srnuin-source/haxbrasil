'use strict';
// Roda em TODOS os frames do HaxBall (inclusive o iframe do jogo), antes dos scripts da página.
const { webFrame, ipcRenderer } = require('electron');

function bootstrap(init) {
  if (window.__hx) return;
  const w = window;
  const s = (w.__hx = { limit: 0, frames: 0, fps: 0, last: 0, gain: 1, cfg: init, ctxs: [] });

  // Limitador de FPS de renderização (não altera a simulação de 60 Hz do jogo).
  const raf = w.requestAnimationFrame.bind(w);
  w.requestAnimationFrame = (cb) => raf(function loop(t) {
    if (s.limit > 0 && t - s.last < 1000 / s.limit - 2) return raf(loop);
    s.last = t; s.frames++; cb(t);
  });
  setInterval(() => { s.fps = s.frames; s.frames = 0; }, 1000);

  // Volume geral: redireciona tudo que vai ao destino de áudio por um GainNode mestre.
  const oc = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (d, ...a) {
    if (typeof AudioDestinationNode !== 'undefined' && d instanceof AudioDestinationNode) {
      const c = this.context;
      if (!c.__m) { c.__m = c.createGain(); oc.call(c.__m, c.destination); s.ctxs.push(c); }
      c.__m.gain.value = s.gain;
      return oc.call(this, c.__m, ...a);
    }
    return oc.call(this, d, ...a);
  };

  s.hud = (t) => { const h = document.getElementById('__hxh'); if (h) h.textContent = t; };

  s.apply = (c) => {
    s.cfg = c; s.limit = c.limit; s.gain = c.gain;
    s.ctxs.forEach((x) => { x.__m.gain.value = c.gain; });
    if (!document.documentElement) return;
    let st = document.getElementById('__hxs');
    if (!st) { st = document.createElement('style'); st.id = '__hxs'; (document.head || document.documentElement).appendChild(st); }
    st.textContent = 'html,body{overflow:hidden!important}' +
      'canvas{transform:scale(' + c.sx + ',' + c.sy + ')!important;transform-origin:center center!important}';
    if (w === w.top && document.body) {
      let h = document.getElementById('__hxh');
      if (!h) { h = document.createElement('div'); h.id = '__hxh'; document.body.appendChild(h); }
      const p = c.hud.pos.split('-');
      h.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;padding:4px 8px;' +
        'font:600 12px/1.3 Consolas,monospace;color:#fff;background:rgba(0,0,0,.55);border-radius:6px;' +
        'display:' + (c.hud.show ? 'block' : 'none') + ';' + p[0] + ':6px;' + p[1] + ':6px;';
    }
  };
  document.addEventListener('DOMContentLoaded', () => s.apply(s.cfg));
  s.apply(init);
}

const cfg = ipcRenderer.sendSync('game:cfg');
webFrame.executeJavaScript('(' + bootstrap.toString() + ')(' + JSON.stringify(cfg) + ')');
