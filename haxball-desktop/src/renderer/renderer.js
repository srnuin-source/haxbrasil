'use strict';
const api = window.hx;
const $ = (s) => document.querySelector(s);
let S;

const FPS = ['30', '60', '75', '120', '144', '165', '240', '300'].map((v) => [v, v + ' FPS']);
const SCHEMA = [
  { s: 'Vídeo', items: [
    { k: 'video.mode', t: 'select', l: 'Modo de exibição', o: [['window', 'Janela'], ['borderless', 'Sem bordas'], ['fullscreen', 'Tela cheia']] },
    { k: 'video.stretchX', t: 'range', l: 'Stretch largura', min: 50, max: 200, step: 1, u: '%' },
    { k: 'video.stretchY', t: 'range', l: 'Stretch altura', min: 50, max: 200, step: 1, u: '%' },
    { k: 'video.keepAspect', t: 'check', l: 'Manter proporção (usa a largura nos dois eixos)' },
    { k: 'video.zoom', t: 'range', l: 'Zoom da página', min: 50, max: 200, step: 5, u: '%' },
    { k: 'video.vsync', t: 'check', l: 'V-Sync (exige reiniciar)' },
    { k: 'video.customRes.enabled', t: 'check', l: 'Resolução personalizada (modo janela)' },
    { k: 'video.customRes.w', t: 'number', l: 'Largura (px)', min: 640, max: 7680 },
    { k: 'video.customRes.h', t: 'number', l: 'Altura (px)', min: 480, max: 4320 }
  ] },
  { s: 'Desempenho', items: [
    { k: 'perf.fpsPreset', t: 'select', l: 'Limite de FPS', o: [...FPS, ['unlimited', 'Ilimitado (reinicia)'], ['custom', 'Personalizado']] },
    { k: 'perf.fpsCustom', t: 'number', l: 'FPS personalizado', min: 10, max: 1000 },
    { k: 'perf.background', t: 'check', l: 'Reduzir consumo em segundo plano' },
    { k: 'perf.showHud', t: 'check', l: 'Mostrar indicadores no jogo' }
  ] },
  { s: 'Interface', items: [
    { k: 'ui.theme', t: 'select', l: 'Tema', o: [['dark', 'Escuro'], ['light', 'Claro']] },
    { k: 'ui.accent', t: 'color', l: 'Cor de destaque' },
    { k: 'ui.panelOpacity', t: 'range', l: 'Transparência do painel', min: 40, max: 100, step: 1, u: '%' },
    { k: 'ui.uiScale', t: 'range', l: 'Escala da interface', min: 80, max: 150, step: 5, u: '%' },
    { k: 'ui.hudPos', t: 'select', l: 'Posição dos indicadores', o: [['top-left', 'Topo esquerdo'], ['top-right', 'Topo direito'], ['bottom-left', 'Base esquerda'], ['bottom-right', 'Base direita']] }
  ] },
  { s: 'Áudio', items: [
    { k: 'audio.volume', t: 'range', l: 'Volume geral', min: 0, max: 100, step: 1, u: '%' },
    { k: 'audio.muted', t: 'check', l: 'Silenciar' }
  ] }
];

const get = (o, p) => p.split('.').reduce((a, k) => a[k], o);
function patch(p, v) { const k = p.split('.'), o = {}; let c = o; k.slice(0, -1).forEach((x) => { c = c[x] = {}; }); c[k[k.length - 1]] = v; return o; }

function build() {
  const f = $('#form'); f.innerHTML = '';
  for (const sec of SCHEMA) {
    const h = document.createElement('h3'); h.textContent = sec.s; f.appendChild(h);
    for (const it of sec.items) {
      const row = document.createElement('div'); row.className = 'row';
      const lb = document.createElement('label'); lb.textContent = it.l; row.appendChild(lb);
      const val = get(S, it.k); let el;
      if (it.t === 'select') {
        el = document.createElement('select');
        it.o.forEach(([v, n]) => { const o = document.createElement('option'); o.value = v; o.textContent = n; el.appendChild(o); });
        el.value = val;
      } else {
        el = document.createElement('input');
        el.type = it.t === 'check' ? 'checkbox' : it.t;
        if (it.t === 'range' || it.t === 'number') { el.min = it.min; el.max = it.max; if (it.step) el.step = it.step; }
        if (it.t === 'check') el.checked = val; else el.value = val;
      }
      let vs;
      if (it.t === 'range') { vs = document.createElement('span'); vs.className = 'v'; vs.textContent = val + it.u; }
      el.addEventListener(it.t === 'range' || it.t === 'color' ? 'input' : 'change', async () => {
        let v = it.t === 'check' ? el.checked : (it.t === 'range' || it.t === 'number') ? Number(el.value) : el.value;
        if (it.t === 'number') { v = Math.min(it.max, Math.max(it.min, v || it.min)); el.value = v; }
        if (vs) vs.textContent = v + it.u;
        S = await api.set(patch(it.k, v)); theme();
      });
      row.appendChild(el); if (vs) row.appendChild(vs); f.appendChild(row);
    }
  }
}

function theme() {
  const r = document.documentElement;
  r.dataset.theme = S.ui.theme;
  r.style.setProperty('--accent', S.ui.accent);
  r.style.setProperty('--pa', S.ui.panelOpacity / 100);
}

let toastT;
function toast(msg, info) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false; t.className = info ? 'info' : '';
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 5000);
}

function wire() {
  document.querySelectorAll('[data-w]').forEach((b) => b.addEventListener('click', () => api.win(b.dataset.w)));
  document.querySelectorAll('[data-nav]').forEach((b) => b.addEventListener('click', () => api.nav(b.dataset.nav)));
  $('#play').addEventListener('click', () => api.nav('game'));
  $('#roomGo').addEventListener('click', () => { const u = $('#roomUrl').value.trim(); if (u) api.room(u); });
  $('#btnPanel').addEventListener('click', api.panel);
  $('#closePanel').addEventListener('click', api.panel);
  $('#btnReload').addEventListener('click', api.reload);
  $('#btnFull').addEventListener('click', async () => {
    S = await api.set({ video: { mode: S.video.mode === 'fullscreen' ? 'window' : 'fullscreen' } }); build();
  });
  $('#relaunch').addEventListener('click', api.relaunch);
  $('#reset').addEventListener('click', async () => { S = await api.reset(); build(); theme(); });

  api.on('state', (st) => {
    document.body.classList.toggle('panel', st.panelOpen);
    document.body.classList.toggle('fs', st.fs);
    document.querySelectorAll('[data-nav]').forEach((b) => b.classList.toggle('on', b.dataset.nav === st.view));
    $('#home').style.display = st.view === 'home' ? 'flex' : 'none';
  });
  api.on('metrics', (m) => {
    $('#sFps').textContent = m.fps || '—'; $('#sStab').textContent = m.fps ? m.stab + '%' : '—';
    $('#sCpu').textContent = m.cpu + '%'; $('#sMem').textContent = m.mem + ' MB';
    $('#mini').textContent = `FPS ${m.fps || '—'}  CPU ${m.cpu}%  RAM ${m.mem} MB`;
  });
  api.on('restart-needed', (n) => { $('#restart').hidden = !n; });
  api.on('error', (m) => toast(m));
  api.on('info', (m) => toast(m, true));
}

(async () => { S = await api.get(); theme(); build(); wire(); })();
