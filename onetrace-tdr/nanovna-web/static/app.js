'use strict';
/* NanoVNA Web Control - client */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const COLORS = ['#ffe31f', '#00bfe7', '#1fe300', '#e7079f'];   // device default trace colors
const BASE_TYPES = ['logmag', 'phase', 'delay', 'smith', 'polar', 'linear', 'swr', 'real', 'imag', 'r', 'x'];
const DISLORD_TYPES = [...BASE_TYPES, 'z', 'zp', 'q', 'g', 'b', 'y', 'rp', 'xp', 'sc', 'sl', 'pc', 'pl', 'rser', 'xser', 'zser', 'rsh', 'xsh', 'zsh', 'q21'];
const TYPE_LABEL = {
  logmag: 'LogMag', phase: 'Phase', delay: 'Delay', smith: 'Smith', polar: 'Polar', linear: 'Linear', swr: 'SWR',
  real: 'Real', imag: 'Imag', r: 'R', x: 'X', z: '|Z|', zp: 'Z phase', q: 'Q',
  g: 'G', b: 'B', y: '|Y|', rp: 'Rp', xp: 'Xp', sc: 'Cs', sl: 'Ls', pc: 'Cp', pl: 'Lp',
  rser: 'Rser (S21)', xser: 'Xser (S21)', zser: '|Zser| (S21)', rsh: 'Rsh (S21)', xsh: 'Xsh (S21)', zsh: '|Zsh| (S21)', q21: 'Q (S21)',
};
const TYPE_SHORT = {
  logmag: 'LOG', phase: 'PHS', delay: 'DLY', smith: 'SMITH', polar: 'POLAR', linear: 'LIN', swr: 'SWR',
  real: 'RE', imag: 'IM', r: 'R', x: 'X', z: '|Z|', zp: 'ZPH', q: 'Q',
  g: 'G', b: 'B', y: '|Y|', rp: 'Rp', xp: 'Xp', sc: 'Cs', sl: 'Ls', pc: 'Cp', pl: 'Lp',
  rser: 'Rser', xser: 'Xser', zser: '|Zser|', rsh: 'Rsh', xsh: 'Xsh', zsh: '|Zsh|', q21: 'Q21',
};
const UNIT = {
  logmag: 'dB', phase: '°', delay: 's', linear: '', swr: '', real: '', imag: '', r: 'Ω', x: 'Ω', smith: '', polar: '',
  z: 'Ω', zp: '°', q: '', g: 'S', b: 'S', y: 'S', rp: 'Ω', xp: 'Ω', sc: 'F', sl: 'H', pc: 'F', pl: 'H',
  rser: 'Ω', xser: 'Ω', zser: 'Ω', rsh: 'Ω', xsh: 'Ω', zsh: 'Ω', q21: '',
};
// firmware trace_info[]: default refpos and scale unit per format
const DEF_REFPOS = {
  logmag: 7, phase: 4, delay: 4, smith: 0, polar: 0, linear: 0, swr: 0, real: 4, imag: 4, r: 0, x: 4,
  z: 0, zp: 4, q: 0, g: 0, b: 4, y: 0, rp: 0, xp: 4, sc: 4, sl: 4, pc: 4, pl: 4,
  rser: 0, xser: 4, zser: 0, rsh: 0, xsh: 4, zsh: 0, q21: 0,
};
const SCALE_UNIT = {
  logmag: 10, phase: 90, delay: 1e-9, smith: 1, polar: 1, linear: 0.125, swr: 1, real: 0.25, imag: 0.25, r: 100, x: 100,
  z: 100, zp: 90, q: 10, g: 1e-2, b: 1e-2, y: 1e-2, rp: 100, xp: 100, sc: 1e-9, sl: 1e-6, pc: 1e-9, pl: 1e-6,
  rser: 100, xser: 100, zser: 100, rsh: 100, xsh: 100, zsh: 100, q21: 10,
};
const typeLabel = t => TYPE_LABEL[t] || t;
const typeShort = t => TYPE_SHORT[t] || String(t || '').toUpperCase();
const typeUnit = t => UNIT[t] ?? '';
const DEFAULT_TRACES = [['logmag', 0], ['logmag', 1], ['smith', 0], ['phase', 1]];
const isPolar = t => t === 'smith' || t === 'polar';
const Z0 = 50, C0 = 299792458;
const CAL_ITEMS = [['open', 'OPEN'], ['short', 'SHORT'], ['load', 'LOAD'], ['isoln', 'ISOLN'], ['thru', 'THRU'], ['Es', 'Es'], ['Er', 'Er'], ['Et', 'Et'], ["cal'ed", 'APPLIED']];
const PRESETS = [
  ['Full 10k–1.5G', 10e3, 1.5e9], ['10k–300M', 10e3, 300e6], ['HF 1–30M', 1e6, 30e6], ['160m', 1.8e6, 2.0e6],
  ['80m', 3.5e6, 4.0e6], ['60m', 5.25e6, 5.45e6], ['40m', 7.0e6, 7.3e6], ['30m', 10.1e6, 10.15e6],
  ['20m', 14.0e6, 14.35e6], ['17m', 18.068e6, 18.168e6], ['15m', 21.0e6, 21.45e6], ['12m', 24.89e6, 24.99e6],
  ['10m', 28.0e6, 29.7e6], ['6m', 50e6, 54e6], ['FM bcast', 88e6, 108e6], ['Airband', 108e6, 137e6],
  ['2m', 144e6, 148e6], ['1.25m', 222e6, 225e6], ['70cm', 420e6, 450e6], ['ISM 433', 433.05e6, 434.79e6],
  ['ISM 868/915', 863e6, 928e6], ['23cm', 1240e6, 1300e6],
];

const S = {
  connected: false, ident: null, port: '', sweep: null, freqs: [], s11: [], s21: null,
  traces: DEFAULT_TRACES.map(([type, ch], id) => ({ id, enabled: false, type, ch, scale: SCALE_UNIT[type], refpos: DEF_REFPOS[type] })),
  markers: [1, 2, 3, 4].map(id => ({ id, enabled: false, index: 50, freq: 0 })),
  active: 0, cal: [], edelay: 0, vbat: null, shadow: { running: true },
  view: localStorage.getItem('view') || 'auto', vf: +(localStorage.getItem('vf') || 70),
  tab: localStorage.getItem('tab') || 'sweep', panelOpen: localStorage.getItem('panel') !== '0',
  seq: 0, pollN: 0, markersDirty: true, busy: 0, drag: false, yTrace: null, series: [], hist: [], histPos: 0, tdCache: null,
};

/* ------------------------------------------------------------ utilities */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function eng(v, digits = 4) {               // compact engineering notation: 1.234k, 12.3n
  if (v == null || Number.isNaN(v)) return '—';
  if (!isFinite(v)) return v < 0 ? '-∞' : '∞';
  const a = Math.abs(v);
  if (a === 0) return '0';
  const P = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p'], [1e-15, 'f']];
  const e = P.find(([m]) => a >= m * 0.99995) || P[P.length - 1];
  let s = (v / e[0]).toPrecision(digits);
  if (s.includes('e')) s = String(+s);
  if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  return s + e[1];
}
function si(v, unit = '', d = 4) {
  const s = eng(v, d);
  if (!/\d/.test(s)) return s;
  const m = s.match(/^(.*?)([GMkmµnpf]?)$/);
  return m[1] + (m[2] || unit ? ' ' + m[2] + unit : '');
}
function fmtFreq(f, minDec = 3) {
  if (f == null || !isFinite(f)) return '—';
  const a = Math.abs(f);
  const [d, u, p] = a >= 1e9 ? [1e9, 'GHz', 9] : a >= 1e6 ? [1e6, 'MHz', 6] : a >= 1e3 ? [1e3, 'kHz', 3] : [1, 'Hz', 0];
  let s = (f / d).toFixed(p);
  if (p) {
    s = s.replace(/0+$/, '');
    const dec = s.length - s.indexOf('.') - 1;
    if (dec < minDec) s += '0'.repeat(minDec - dec);
    s = s.replace(/\.$/, '');
  }
  return s + ' ' + u;
}
/** Parse "145.5M", "10 kHz", "1.2G" (freq: m = MHz) or "1n", "250m", "-3" (SI). */
function parseSI(str, freq = false) {
  const m = String(str).trim().replace(/,/g, '').match(/^([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*([a-zA-Zµ°Ω]*)\s*$/i);
  if (!m) return NaN;
  let v = parseFloat(m[1]);
  const u = m[2];
  if (freq) {
    if (/^g/i.test(u)) v *= 1e9; else if (/^m/i.test(u)) v *= 1e6; else if (/^k/i.test(u)) v *= 1e3;
    return Math.round(v);
  }
  const MUL = { G: 1e9, M: 1e6, k: 1e3, K: 1e3, m: 1e-3, u: 1e-6, 'µ': 1e-6, n: 1e-9, p: 1e-12, f: 1e-15 };
  if (u && !/^(db|deg|ohm|s|hz|x|°|Ω)$/i.test(u) && MUL[u[0]] !== undefined) v *= MUL[u[0]];
  return v;
}
function setVal(el, v) { if (el && document.activeElement !== el) el.value = v; }

let toastT;
function toast(msg, kind = '') {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'show ' + kind;
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.className = kind; }, kind === 'err' ? 4500 : 2200);
}

/* ------------------------------------------------------------------ API */
async function api(method, url, body) {
  const opt = { method, headers: {} };
  if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  let r;
  try { r = await fetch(url, opt); } catch { throw new Error('web server unreachable'); }
  const ct = r.headers.get('Content-Type') || '';
  if (ct.startsWith('application/json')) {
    const j = await r.json();
    if (!r.ok || j.ok === false) throw new Error(j.error || r.statusText);
    return j;
  }
  if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
  return r;
}
function setBusy(d) { S.busy += d; renderConn(); }

/** Send shell command(s). Returns output lines, or null on error (already reported). */
async function send(cmds, { okMsg, log = true } = {}) {
  const list = Array.isArray(cmds) ? cmds : [cmds];
  S.seq++;
  setBusy(+1);
  try {
    const j = await api('POST', '/api/cmd', { cmds: list });
    Object.assign(S.shadow, j.shadow || {});
    if (log) termLog(list.join(' ; '), j.out);
    if (okMsg) toast(okMsg, 'ok');
    return j.out;
  } catch (e) {
    termLog(list.join(' ; '), ['ERROR: ' + e.message]);
    toast(e.message, 'err');
    return null;
  } finally {
    S.seq++;
    setBusy(-1);
    renderAll();
    kick();
  }
}

/* ------------------------------------------------------------- polling */
let wakeFn = null;
function kick() { if (wakeFn) wakeFn(); }
function nap(ms) {
  return new Promise(res => {
    const done = () => { clearTimeout(t); wakeFn = null; res(); };
    const t = setTimeout(done, ms);
    wakeFn = done;
  });
}
const needS21 = () => S.view !== 'tdr' && (S.pollN === 0 || S.traces.some(t => t.enabled && t.ch === 1));

async function pollLoop() {
  for (;;) {
    if (document.hidden) { await nap(1000); continue; }
    const wantM = S.markersDirty || S.pollN % 4 === 0;
    const seq0 = S.seq;
    try {
      const d = await api('GET', `/api/poll?s21=${needS21() ? 1 : 0}&markers=${wantM ? 1 : 0}`);
      S.pollN++;
      if (wantM && seq0 === S.seq) S.markersDirty = false;
      applyPoll(d, seq0);
    } catch (e) {
      S.connected = false;
      S.connErr = e.message;
      renderConn();
      await nap(2000);
      continue;
    }
    await nap(S.shadow.running ? 50 : 1500);
  }
}

function applyPoll(d, seq0, single = false) {
  S.connected = true; S.connErr = '';
  S.ident = d.ident; S.port = d.port; S.sweep = d.sweep;
  applyCaps();
  S.freqs = d.freqs; S.s11 = d.s11; S.s21 = d.s21;
  S.cal = d.cal; S.vbat = d.vbat;
  Object.assign(S.shadow, d.shadow);
  S.tdCache = null;
  if (seq0 === S.seq) {            // ignore settings that may predate a local change
    d.traces.forEach((t, i) => { if (t.enabled) S.traces[i] = t; else S.traces[i].enabled = false; });
    if (d.markers && !S.drag) d.markers.forEach((m, i) => { if (m.enabled) S.markers[i] = m; else S.markers[i].enabled = false; });
    S.edelay = d.edelay;
    // A single scan returns fresh S11 but leaves the instrument paused.
    updateTdrSweeps(single || S.shadow.running);
  }
  if (!S.markers[S.active].enabled) {
    const k = S.markers.findIndex(m => m.enabled);
    if (k >= 0) S.active = k;
  }
  if (S.shadow.transform != null) TDR.autoOff = false;
  if (S.view === 'tdr' && S.shadow.transform == null && !TDR.autoOff) {   // e.g. page or server restarted in TDR view
    TDR.autoOff = true;
    send('transform off', { okMsg: 'device transform set to Freq for Enhanced TDR' });
  }
  renderAll();
}

/* --------------------------------------------------------- measurement math */
const tdOn = () => S.shadow.transform === 'on';
function zOf(re, im) {
  const d = Z0 / ((1 - re) * (1 - re) + im * im);
  return [((1 + re) * (1 - re) - im * im) * d, 2 * im * d];
}
function groupDelay(data, i) {
  const f = S.freqs, n = data.length;
  if (n < 2) return null;
  const [a, b, df] = i === n - 1 ? [data[i - 1], data[i], f[i] - f[i - 1]] : [data[i], data[i + 1], f[i + 1] - f[i]];
  if (!a || !b || a[0] == null || b[0] == null || !df) return null;
  return Math.atan2(b[0] * a[1] - b[1] * a[0], b[0] * a[0] + b[1] * a[1]) / (2 * Math.PI * df);
}
function yOf(re, im) {
  const [R, X] = zOf(re, im), d = R * R + X * X;
  return d ? [R / d, -X / d] : [Infinity, Infinity];
}
function zSerOf(re, im) {
  const d = re * re + im * im;
  if (!d) return [Infinity, Infinity];
  return [2 * Z0 * ((re - d) / d), -2 * Z0 * (im / d)];
}
function zShOf(re, im) {
  const dr = 1 - re, d = dr * dr + im * im;
  if (!d) return [Infinity, Infinity];
  return [0.5 * Z0 * ((re * dr - im * im) / d), 0.5 * Z0 * (im / d)];
}
function calc(type, data, i) {
  const v = data[i];
  if (!v || v[0] == null || v[1] == null) return null;
  const [re, im] = v;
  const w = 2 * Math.PI * (S.freqs[i] || 0);
  switch (type) {
    case 'logmag': return 10 * Math.log10(re * re + im * im);
    case 'phase': return Math.atan2(im, re) * 180 / Math.PI;
    case 'delay': return groupDelay(data, i);
    case 'swr': { const x = Math.hypot(re, im); return x >= 1 ? Infinity : (1 + x) / (1 - x); }
    case 'real': return re;
    case 'imag': return im;
    case 'r': return zOf(re, im)[0];
    case 'x': return zOf(re, im)[1];
    case 'z': { const [R, X] = zOf(re, im); return Math.hypot(R, X); }
    case 'zp': { const [R, X] = zOf(re, im); return Math.atan2(X, R) * 180 / Math.PI; }
    case 'q': { const [R, X] = zOf(re, im); return R ? Math.abs(X / R) : Infinity; }
    case 'g': return yOf(re, im)[0];
    case 'b': return yOf(re, im)[1];
    case 'y': { const [G, B] = yOf(re, im); return Math.hypot(G, B); }
    case 'rp': { const G = yOf(re, im)[0]; return G ? 1 / G : Infinity; }
    case 'xp': { const B = yOf(re, im)[1]; return B ? -1 / B : Infinity; }
    case 'sc': { const X = zOf(re, im)[1]; return w && X ? -1 / (w * X) : null; }
    case 'sl': { const X = zOf(re, im)[1]; return w ? X / w : null; }
    case 'pc': { const B = yOf(re, im)[1]; return w ? B / w : null; }
    case 'pl': { const B = yOf(re, im)[1]; return w && B ? -1 / (w * B) : null; }
    case 'rser': return zSerOf(re, im)[0];
    case 'xser': return zSerOf(re, im)[1];
    case 'zser': { const [R, X] = zSerOf(re, im); return Math.hypot(R, X); }
    case 'rsh': return zShOf(re, im)[0];
    case 'xsh': return zShOf(re, im)[1];
    case 'zsh': { const [R, X] = zShOf(re, im); return Math.hypot(R, X); }
    case 'q21': { const [R, X] = zSerOf(re, im); return R ? Math.abs(X / R) : Infinity; }
    default: return Math.hypot(re, im);  // linear, smith, polar (|Γ|, used for search)
  }
}
function deviceTdrData() {
  // The firmware does not report these settings; zero-valued property bits mean Bandpass / Normal by default.
  const mode = ['impulse', 'step', 'bandpass'].includes(S.shadow.tdfunc) ? S.shadow.tdfunc : 'bandpass';
  const win = ['minimum', 'normal', 'maximum'].includes(S.shadow.tdwindow) ? S.shadow.tdwindow : 'normal';
  const cache = S.tdCache;
  if (cache && cache.sourceS11 === S.s11 && cache.sourceS21 === S.s21 && cache.mode === mode && cache.win === win) return cache;
  const size = tdrFftSize(S.freqs.length);
  return S.tdCache = {
    sourceS11: S.s11, sourceS21: S.s21,
    s11: tdrDeviceTransform(S.s11, mode, win, size),
    s21: S.s21 && tdrDeviceTransform(S.s21, mode, win, size),
    mode, win,
  };
}
const traceData = t => {
  const raw = t.ch === 1 ? S.s21 : S.s11;
  if (!tdOn()) return raw;
  const transformed = deviceTdrData();
  return t.ch === 1 ? transformed.s21 : transformed.s11;
};
function traceSeries(t) {
  const data = traceData(t);
  if (!data || !data.length) return null;
  return data.map((_, i) => calc(t.type, data, i));
}
/** Divisions from the top of the 8-division grid (firmware plot.c trace_into_index). */
function yDiv(t, val) {
  const rp = 8 - t.refpos;
  return t.type === 'swr' ? rp + (1 - val) / t.scale : rp - val / t.scale;
}
const idxTime = i => (S.freqs.length > 1 ? i / ((S.freqs[1] - S.freqs[0]) * tdrFftSize(S.freqs.length)) : 0);
const idxDist = i => idxTime(i) * C0 / 2 * S.vf / 100;
const xText = i => (tdOn() ? `${si(idxTime(i), 's')} ${si(idxDist(i), 'm')}` : fmtFreq(S.freqs[i]));

function fmtVal(type, v) {
  if (v == null || Number.isNaN(v)) return '—';
  switch (type) {
    case 'logmag': return v.toFixed(2) + ' dB';
    case 'phase': case 'zp': return v.toFixed(1) + '°';
    case 'delay': return si(v, 's');
    case 'swr': return isFinite(v) ? v.toFixed(3) : '∞';
    case 'q': case 'q21': return isFinite(v) ? v.toFixed(2) : '∞';
    case 'r': case 'x': case 'z': case 'rp': case 'xp':
    case 'rser': case 'xser': case 'zser': case 'rsh': case 'xsh': case 'zsh':
      return si(v, 'Ω');
    case 'g': case 'b': case 'y': return si(v, 'S');
    case 'sc': case 'pc': return si(v, 'F');
    case 'sl': case 'pl': return si(v, 'H');
    default: return isFinite(v) ? v.toFixed(4) : '∞';
  }
}
function zText(re, im) {
  const [R, X] = zOf(re, im);
  return `${eng(R)}${X < 0 ? '−' : '+'}j${eng(Math.abs(X))}Ω`;
}
function lcText(X, f) {
  if (!f || !isFinite(X) || X === 0) return '';
  return X > 0 ? si(X / (2 * Math.PI * f), 'H') : si(-1 / (2 * Math.PI * f * X), 'F');
}
function valText(t, i) {
  const data = traceData(t);
  const v = data && data[i];
  if (!v || v[0] == null) return '—';
  if (t.type === 'smith') return zText(v[0], v[1]);
  if (t.type === 'polar') return `${Math.hypot(v[0], v[1]).toFixed(3)}∠${(Math.atan2(v[1], v[0]) * 180 / Math.PI).toFixed(1)}°`;
  return fmtVal(t.type, S.series[t.id] ? S.series[t.id][i] : calc(t.type, data, i));
}
const SI_SCALE_TYPES = new Set(['delay', 'g', 'b', 'y', 'sc', 'sl', 'pc', 'pl']);
const fmtScale = t => (SI_SCALE_TYPES.has(t.type) ? si(t.scale, typeUnit(t.type), 3) : String(+(+t.scale).toPrecision(4)));

/* ---------------------------------------------------------------- charts */
const rectCv = $('#rect'), smithCv = $('#smith');
function fitCanvas(cv) {
  const w = cv.clientWidth, h = cv.clientHeight;
  if (!w || !h) return null;
  const dpr = window.devicePixelRatio || 1;
  const W = Math.round(w * dpr), H = Math.round(h * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}
function effectiveView() {
  if (S.view !== 'auto') return S.view;
  const en = S.traces.filter(t => t.enabled);
  const hasP = en.some(t => isPolar(t.type)), hasR = en.some(t => !isPolar(t.type));
  return hasP && hasR ? 'split' : hasP ? 'smith' : 'rect';
}
function layoutCharts() {
  const c = $('#charts');
  const v = effectiveView();
  const wide = c.clientWidth > c.clientHeight * 1.2;
  const cls = 'm-' + v + (v === 'split' ? (wide ? ' h' : ' v') : '');
  if (c.className !== cls) c.className = cls;
}
function drawMarker(ctx, x, y, num, color, act) {
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x - 6, y - 11); ctx.lineTo(x + 6, y - 11); ctx.closePath();
  ctx.fillStyle = act ? color : '#000'; ctx.fill();
  ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.stroke();
  ctx.fillStyle = act ? '#000' : color;
  ctx.font = 'bold 9px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(num, x, y - 7);
}
function legendLayout(ctx, traces, x0, maxX) {
  ctx.font = '10px ui-monospace, Consolas, monospace';
  const items = [];
  let x = x0, line = 0;
  for (const t of traces) {
    const txt = `${t.ch ? 'S21' : 'S11'} ${typeShort(t.type)} ${fmtScale(t)}${SI_SCALE_TYPES.has(t.type) ? '' : typeUnit(t.type)}/`;
    const w = ctx.measureText(txt).width;
    if (x > x0 && x + w > maxX) { line++; x = x0; }
    items.push({ t, txt, x, line });
    x += w + 9;
  }
  return { items, lines: line + 1 };
}
function drawLegend(ctx, lay) {
  ctx.font = '10px ui-monospace, Consolas, monospace'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  for (const it of lay.items) { ctx.fillStyle = COLORS[it.t.id]; ctx.fillText(it.txt, it.x, 2 + it.line * 11); }
}

function drawRect() {
  const g = fitCanvas(rectCv);
  if (!g) return;
  const { ctx, w, h } = g;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  const traces = S.traces.filter(t => t.enabled && !isPolar(t.type));
  const L = 38, R = 6, B = 14;
  const lay = legendLayout(ctx, traces, L, w - 2);
  const T = 4 + lay.lines * 11;
  const W = Math.max(10, w - L - R), H = Math.max(10, h - T - B);
  S.rectGeom = { L, T, W, H };
  ctx.strokeStyle = '#363636'; ctx.lineWidth = 1; ctx.beginPath();
  for (let i = 0; i <= 10; i++) { const x = Math.round(L + W * i / 10) + 0.5; ctx.moveTo(x, T); ctx.lineTo(x, T + H); }
  for (let j = 0; j <= 8; j++) { const y = Math.round(T + H * j / 8) + 0.5; ctx.moveTo(L, y); ctx.lineTo(L + W, y); }
  ctx.stroke();

  const n = S.freqs.length;
  drawLegend(ctx, lay);
  const pt = traces.find(t => t.id === S.yTrace) || traces[0];
  ctx.font = '10px ui-monospace, Consolas, monospace';
  if (pt) {                                          // y labels for one trace (tap axis to cycle)
    ctx.fillStyle = COLORS[pt.id]; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    const step = H / 8 < 13 ? 2 : 1;
    for (let j = 0; j <= 8; j += step) {
      const k = 8 - pt.refpos - j;
      const val = pt.type === 'swr' ? 1 + k * pt.scale : k * pt.scale;
      ctx.fillText(eng(val, 3), L - 3, clamp(T + H * j / 8, T + 4, T + H - 4));
    }
  }
  if (n) {
    const lab = i => (tdOn() ? si(idxTime(i), 's', 3) : fmtFreq(S.freqs[i], 0));
    const a = lab(0), c = lab((n - 1) >> 1), z = lab(n - 1);
    const aw = ctx.measureText(a).width, cw = ctx.measureText(c).width, zw = ctx.measureText(z).width;
    ctx.fillStyle = '#9aa0a6'; ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left'; ctx.fillText(a, L, h - 1);
    if (L + W / 2 - cw / 2 > L + aw + 6 && L + W / 2 + cw / 2 < L + W - zw - 6) { ctx.textAlign = 'center'; ctx.fillText(c, L + W / 2, h - 1); }
    if (L + W - zw > L + aw + 6) { ctx.textAlign = 'right'; ctx.fillText(z, L + W, h - 1); }
  }
  for (const t of traces) {                          // reference position arrows
    const y = T + H * clamp(8 - t.refpos, 0, 8) / 8;
    ctx.fillStyle = COLORS[t.id]; ctx.beginPath();
    ctx.moveTo(L + 7, y); ctx.lineTo(L, y - 4); ctx.lineTo(L, y + 4); ctx.closePath(); ctx.fill();
  }
  if (n < 1) return;
  const X = i => L + (n > 1 ? W * i / (n - 1) : W / 2);
  const Y = (t, v) => T + H * clamp(yDiv(t, v), 0, 8) / 8;
  ctx.save(); ctx.beginPath(); ctx.rect(L, T - 1, W, H + 2); ctx.clip();
  ctx.lineJoin = 'round';
  for (const t of traces) {
    const s = S.series[t.id];
    if (!s) continue;
    ctx.strokeStyle = COLORS[t.id]; ctx.lineWidth = 1.6; ctx.beginPath();
    let pen = false;
    s.forEach((v, i) => {
      if (v == null || Number.isNaN(v)) { pen = false; return; }
      const x = X(i), y = Y(t, v);
      if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      pen = true;
    });
    ctx.stroke();
  }
  ctx.restore();
  S.markers.forEach((m, k) => {
    if (!m.enabled || m.index == null || m.index >= n) return;
    const x = X(m.index), act = k === S.active;
    ctx.strokeStyle = act ? '#ffffffa0' : '#ffffff40'; ctx.setLineDash([3, 3]); ctx.beginPath();
    ctx.moveTo(Math.round(x) + 0.5, T); ctx.lineTo(Math.round(x) + 0.5, T + H); ctx.stroke(); ctx.setLineDash([]);
    for (const t of traces) {
      const s = S.series[t.id];
      if (s && s[m.index] != null && !Number.isNaN(s[m.index])) drawMarker(ctx, x, Y(t, s[m.index]), k + 1, COLORS[t.id], act);
    }
  });
}

function drawSmith() {
  const g = fitCanvas(smithCv);
  if (!g) return;
  const { ctx, w, h } = g;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  const traces = S.traces.filter(t => t.enabled && isPolar(t.type));
  const lay = legendLayout(ctx, traces, 4, w - 4);
  const top = lay.lines * 11 + 3;
  const R = Math.max(10, Math.min(w, h - top) / 2 - 6), cx = w / 2, cy = top + (h - top) / 2;
  S.smithGeom = { cx, cy, R };
  const smithGrid = !traces.length || traces.some(t => t.type === 'smith');
  ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.clip();
  ctx.strokeStyle = '#363636'; ctx.lineWidth = 1;
  if (smithGrid) {
    for (const r of [0.2, 0.5, 1, 2, 5]) { ctx.beginPath(); ctx.arc(cx + R * r / (1 + r), cy, R / (1 + r), 0, 2 * Math.PI); ctx.stroke(); }
    for (const x of [0.2, 0.5, 1, 2, 5]) for (const sg of [1, -1]) {
      ctx.beginPath(); ctx.arc(cx + R, cy - sg * R / x, R / x, 0, 2 * Math.PI); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.stroke();
  } else {
    for (let k = 1; k < 5; k++) { ctx.beginPath(); ctx.arc(cx, cy, R * k / 5, 0, 2 * Math.PI); ctx.stroke(); }
    for (let a = 0; a < 180; a += 30) {
      const c = Math.cos(a * Math.PI / 180) * R, s = Math.sin(a * Math.PI / 180) * R;
      ctx.beginPath(); ctx.moveTo(cx - c, cy + s); ctx.lineTo(cx + c, cy - s); ctx.stroke();
    }
  }
  ctx.lineJoin = 'round';
  for (const t of traces) {
    const data = traceData(t);
    if (!data) continue;
    const k = R / (t.scale || 1);
    ctx.strokeStyle = COLORS[t.id]; ctx.lineWidth = 1.6; ctx.beginPath();
    let pen = false;
    for (const v of data) {
      if (!v || v[0] == null || v[1] == null) { pen = false; continue; }
      const x = cx + v[0] * k, y = cy - v[1] * k;
      if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      pen = true;
    }
    ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#6a6a6a'; ctx.beginPath(); ctx.arc(cx, cy, R, 0, 2 * Math.PI); ctx.stroke();
  drawLegend(ctx, lay);
  S.markers.forEach((m, mk) => {
    if (!m.enabled) return;
    for (const t of traces) {
      const data = traceData(t), v = data && data[m.index];
      if (!v || v[0] == null) continue;
      const k = R / (t.scale || 1);
      drawMarker(ctx, cx + v[0] * k, cy - v[1] * k, mk + 1, COLORS[t.id], mk === S.active);
    }
  });
}

function renderCharts() {
  S.series = S.traces.map(t => (t.enabled ? traceSeries(t) : null));
  layoutCharts();
  const v = effectiveView();
  if (v === 'tdr') return drawTdr();
  if (v !== 'smith') drawRect();
  if (v !== 'rect') drawSmith();
}

/* -------------------------------------------------- chart interaction */
function idxFromRect(e) {
  const g = S.rectGeom, n = S.freqs.length;
  if (!g || n < 2) return null;
  const x = e.clientX - rectCv.getBoundingClientRect().left;
  return clamp(Math.round((x - g.L) / g.W * (n - 1)), 0, n - 1);
}
function idxFromSmith(e) {
  const g = S.smithGeom, t = S.traces.find(t => t.enabled && isPolar(t.type));
  const data = t && traceData(t);
  if (!g || !data) return null;
  const r = smithCv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, k = g.R / (t.scale || 1);
  let best = null, bd = Infinity;
  data.forEach((v, i) => {
    if (!v || v[0] == null) return;
    const d = (g.cx + v[0] * k - px) ** 2 + (g.cy - v[1] * k - py) ** 2;
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}
function moveMarkerLocal(idx) {
  if (idx == null) return;
  const m = S.markers[S.active];
  m.enabled = true; m.index = idx; m.freq = S.freqs[idx];
  S.seq++;
  renderCharts(); renderReadout(); renderMarkers();
}
const commitMarker = () => { const m = S.markers[S.active]; S.markersDirty = true; return send(`marker ${S.active + 1} ${m.index}`, { log: false }); };
function bindChart(cv, idxFn) {
  cv.addEventListener('pointerdown', e => {
    if (cv === rectCv && S.rectGeom && e.offsetX < S.rectGeom.L) {   // tap y-axis: cycle label trace
      const rt = S.traces.filter(t => t.enabled && !isPolar(t.type));
      if (rt.length) { const i = rt.findIndex(t => t.id === S.yTrace); S.yTrace = rt[(i + 1) % rt.length].id; renderCharts(); }
      return;
    }
    S.drag = true;
    cv.setPointerCapture(e.pointerId);
    moveMarkerLocal(idxFn(e));
  });
  cv.addEventListener('pointermove', e => { if (S.drag) moveMarkerLocal(idxFn(e)); });
  const end = () => { if (S.drag) { S.drag = false; commitMarker(); } };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
}

/* ------------------------------------------- Enhanced TDR (computed in the browser) */
const TDR_COLORS = ['#b0b4bb', '#00bfe7', '#ffa726', '#9ccc65', '#e7079f', '#ff7043', '#64b5f6', '#ce93d8'];
const TDR_MODES = ['sig', 'step', 'env'];    // chart panels, top to bottom
const TDR_AVG_COUNTS = [1, 3, 5, 10, 16];
const lsNum = (k, d) => { const v = parseFloat(localStorage.getItem(k)); return Number.isFinite(v) ? v : d; };
const lsBool = (k, d) => localStorage.getItem(k) == null ? d : localStorage.getItem(k) === '1';
const TDR = {
  avg: TDR_AVG_COUNTS.includes(lsNum('tdrAvg', 3)) ? lsNum('tdrAvg', 3) : 3,
  avgMethod: localStorage.getItem('tdrAvgMethod') === 'mean' ? 'mean' : 'median',
  range: lsNum('tdrRange', 60), floor: lsNum('tdrFloor', -50), thr: lsNum('tdrThr', -40),
  live: localStorage.getItem('tdrLive') !== '0', refs: loadRefs(), prevView: 'auto', autoOff: false,
  buf: [], freqs: [], key: '', ver: 0, liveKey: '', liveRes: null, cursor: null, drag: false, geom: null,
  base: localStorage.getItem('tdrBase') || '', diffKey: '', diffRes: null,
  win: TDR_WINDOWS[localStorage.getItem('tdrWin')] ? localStorage.getItem('tdrWin') : 'hann', modes: loadTdrModes(),
  showLabels: lsBool('tdrLabels', true), showThrLine: lsBool('tdrThrLine', true),
  axis: ['time', 'm', 'ft'].includes(localStorage.getItem('tdrAxis')) ? localStorage.getItem('tdrAxis') : 'time',
};
const tdrCv = $('#tdr');
const dbOf = v => 20 * Math.log10(Math.max(v, 1e-12));
const tdrDist = t => si(t * 1e-9 * C0 / 2 * S.vf / 100, 'm', 3);
const tdrAxisFactor = () => TDR.axis === 'time' ? 1 : C0 * 1e-9 / 2 * S.vf / 100 * (TDR.axis === 'ft' ? 3.280839895 : 1);
const tdrAmp = (v, sig) => `${sig == null ? '' : sig < 0 ? '−' : '+'}${v.toFixed(3)} ${dbOf(v).toFixed(1).replace('-', '−')} dB`;
const tdrSigned = v => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(3)}`;
const tdrZText = s => (s >= 1 ? '∞ Ω' : si(tdrImpedance(s), 'Ω', 3));
const tdrColor = ref => TDR_COLORS[ref.color % TDR_COLORS.length];

function loadTdrModes() {
  const m = (localStorage.getItem('tdrModes') || 'sig,env').split(',').filter(k => TDR_MODES.includes(k));
  return m.length ? m : ['sig', 'env'];
}

function loadRefs() {
  try {
    const a = JSON.parse(localStorage.getItem('tdrRefs') || '[]');
    if (!Array.isArray(a)) return [];
    return a.filter(r => r && typeof r.label === 'string' && Array.isArray(r.freqs) && Array.isArray(r.s11) && r.freqs.length === r.s11.length)
      .map((r, i) => {
        const note = String(r.note || '');
        // Traces stored before cal/E-delay were recorded keep the calibration state in their note.
        const cal = typeof r.cal === 'boolean' ? r.cal : /\bcal on\b/.test(note) ? true : /\bno cal\b/.test(note) ? false : null;
        return {
          label: r.label, freqs: r.freqs, s11: r.s11, note, show: r.show !== false, color: Number.isInteger(r.color) ? r.color : i,
          id: typeof r.id === 'string' && r.id ? r.id : newRefId(), cal, edelay: Number.isFinite(r.edelay) ? r.edelay : null,
        };
      });
  } catch { return []; }
}
function newRefId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function saveRefs() {
  try {
    localStorage.setItem('tdrRefs', JSON.stringify(TDR.refs.map(({ label, freqs, s11, note, show, color, id, cal, edelay }) =>
      ({ label, freqs, s11, note, show, color, id, cal, edelay }))));
  } catch (e) { toast(`stored traces not saved: ${e.message}`, 'err'); }
}
function tdrSetupKey() {
  return [S.port, S.freqs, S.cal, S.edelay, S.shadow.transform].join('|');
}
function updateTdrSweeps(fresh) {
  const key = tdrSetupKey();
  if (key !== TDR.key) { TDR.key = key; TDR.buf = []; }
  if (!fresh || S.shadow.transform !== 'off') return;
  if (S.freqs.length < 2 || !S.s11 || S.s11.length !== S.freqs.length) return;
  TDR.freqs = S.freqs;
  TDR.buf.push(S.s11);
  if (TDR.buf.length > 16) TDR.buf.shift();
  TDR.ver++;
}
function tdrLiveRes() {
  if (S.shadow.transform !== 'off') return { error: 'set device Transform to Freq' };
  if (!TDR.buf.length || TDR.key !== tdrSetupKey()) {
    return { error: S.shadow.running ? 'waiting for sweep data' : 'paused - resume or press 1×' };
  }
  const key = `${TDR.ver}|${TDR.avg}|${TDR.avgMethod}|${TDR.range}|${TDR.thr}|${TDR.win}`;
  if (TDR.liveKey !== key) {
    const k = Math.min(TDR.avg, TDR.buf.length), sweeps = TDR.buf.slice(-k);
    const s11 = TDR.avgMethod === 'mean' ? meanTrace(sweeps) : medianTrace(sweeps);
    const r = tdrCompute(TDR.freqs, s11, TDR.range, TDR.win);
    if (!r.error) Object.assign(r, { peaks: tdrPeaks(r, TDR.thr), k, s11 });
    TDR.liveKey = key;
    TDR.liveRes = r;
  }
  return TDR.liveRes;
}
function tdrRefRes(ref) {
  const key = `${TDR.range}|${TDR.thr}|${TDR.win}`;
  if (ref._key !== key) {
    const r = tdrCompute(ref.freqs, ref.s11, TDR.range, TDR.win);
    if (!r.error) r.peaks = tdrPeaks(r, TDR.thr);
    ref._res = r;
    ref._key = key;
  }
  return ref._res;
}
const tdrBaseRef = () => TDR.refs.find(r => r.id === TDR.base) || null;
/** Why trace a cannot be subtracted from baseline b; cal and edelay are only compared when both are known. */
function tdrMismatch(a, b) {
  if (a.freqs.length !== b.freqs.length || a.freqs.some((f, i) => Math.abs(f - b.freqs[i]) > 1)) return 'sweep differs from baseline';
  if (a.cal != null && b.cal != null && a.cal !== b.cal) return 'calibration differs from baseline';
  if (a.edelay != null && b.edelay != null && Math.abs(a.edelay - b.edelay) > 1e-3) return 'E-delay differs from baseline';
  return '';
}
/** TDR of the complex S11 difference: reflections common to both traces cancel. */
function tdrDiff(src, base) {
  const err = tdrMismatch(src, base);
  if (err) return { error: err };
  const s11 = src.s11.map((v, i) => [v[0] - base.s11[i][0], v[1] - base.s11[i][1]]);
  const r = tdrCompute(src.freqs, s11, TDR.range, TDR.win);
  if (!r.error) r.peaks = tdrPeaks(r, TDR.thr);
  return r;
}
function tdrRefDiff(ref, base) {
  const key = `${TDR.range}|${TDR.thr}|${TDR.win}|${base.id}`;
  if (ref._dkey !== key) {
    ref._dres = tdrDiff(ref, base);
    ref._dkey = key;
  }
  return ref._dres;
}
function tdrLiveDiff(base) {
  const r = tdrLiveRes();
  if (r.error) return r;
  const key = `${TDR.liveKey}|${base.id}`;
  if (TDR.diffKey !== key) {
    const d = tdrDiff({ freqs: TDR.freqs, s11: r.s11, cal: S.cal.includes("cal'ed"), edelay: S.edelay }, base);
    if (!d.error) d.k = r.k;
    TDR.diffKey = key;
    TDR.diffRes = d;
  }
  return TDR.diffRes;
}
/** Visible curves; stored traces first so the live trace draws on top. With a baseline, each is trace − baseline. */
function tdrCurves() {
  const base = tdrBaseRef(), out = [];
  for (const ref of TDR.refs) {
    if (!ref.show || ref === base) continue;
    out.push({ label: base ? `${ref.label} − ${base.label}` : ref.label, color: tdrColor(ref), r: base ? tdrRefDiff(ref, base) : tdrRefRes(ref) });
  }
  if (TDR.live) {
    const r = base ? tdrLiveDiff(base) : tdrLiveRes(), name = r.k > 1 ? `Live (${TDR.avgMethod} ${r.k})` : 'Live';
    out.push({ label: base ? `${name} − ${base.label}` : name, color: COLORS[0], r, live: true });
  }
  return out;
}
function niceStep(range, maxTicks, mults = [1, 2, 5]) {
  const raw = range / Math.max(1, maxTicks), p = 10 ** Math.floor(Math.log10(raw));
  return [...mults, 10].map(m => m * p).find(s => s >= raw * (1 - 1e-9));
}

function drawTdr() {
  const g = fitCanvas(tdrCv);
  if (!g) return;
  const { ctx, w, h } = g, MUTED = '#9aa0a6', L = 40, R = 8;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
  ctx.font = '10px ui-monospace, Consolas, monospace'; ctx.textBaseline = 'top'; ctx.textAlign = 'left';
  const curves = tdrCurves(), ok = curves.filter(c => !c.r.error), base = tdrBaseRef();
  const info = (ok.find(c => c.live) || ok[0] || {}).r, lp = ok.some(c => c.r.sig);
  let y = 3;
  if (info) {
    ctx.fillStyle = MUTED;
    const note = !lp && TDR.modes.some(m => m !== 'env') ? '  (impulse/step need start ≤ step/20)' : '';
    ctx.fillText(`S11 TDR${base ? ' change vs baseline' : ''}  ${fmtFreq(info.start, 0)}–${fmtFreq(info.start + info.span, 0)}  ${info.n} pts  ${TDR_WINDOWS[info.win].name} window  ~${(1e9 / info.span).toPrecision(2)} ns resolution  alias-free to ${info.maxDelay.toFixed(0)} ns${note}`, 4, y);
    y += 13;
  }
  let x = 4;
  for (const c of curves) {
    const txt = c.r.error ? `${c.label}: ${c.r.error}` : c.label, tw = ctx.measureText(txt).width + 12;
    if (x > 4 && x + tw > w - R) { x = 4; y += 12; }
    ctx.fillStyle = c.color; ctx.fillRect(x, y + 4, 9, 2);
    ctx.fillStyle = c.r.error ? '#f0a020' : c.color; ctx.fillText(txt, x + 12, y);
    x += tw + 10;
  }
  if (curves.length) y += 15;
  const axisH = h - y > 220 ? 26 : 14, W = Math.max(10, w - L - R), avail = Math.max(20, h - y - axisH);
  TDR.geom = null;
  if (!ok.length) {
    ctx.fillStyle = MUTED; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(curves.length ? 'No TDR data yet' : 'No traces: tick "live trace" or store / import one in the TDR tab', w / 2, y + avail / 2);
    return;
  }
  const end = Math.max(...ok.map(c => c.r.end)), X = t => L + W * t / end;
  let modes = TDR.modes.filter(m => m === 'env' || lp);
  for (const k of ['step', 'sig']) if (modes.length > 1 && avail < 75 * modes.length) modes = modes.filter(m => m !== k);
  if (!modes.length) {
    ctx.fillStyle = MUTED; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('Impulse and step need a sweep from near DC (start ≤ step/20, e.g. 10 kHz–900 MHz): tick envelope', w / 2, y + avail / 2);
    return;
  }
  const WT = { sig: 1, step: 1, env: 1.4 }, gap = 14, wsum = modes.reduce((a, m) => a + WT[m], 0);
  const free = avail - gap * (modes.length - 1), P = {};
  let pt = y;
  modes.forEach((m, k) => {
    const H = k < modes.length - 1 ? Math.round(free * WT[m] / wsum) : y + avail - pt;
    P[m] = { T: pt, H };
    pt += H + gap;
  });
  const first = P[modes[0]], last = P[modes[modes.length - 1]];
  TDR.geom = { L, W, end };
  const axisFactor = tdrAxisFactor(), axisEnd = end * axisFactor;
  const xs = niceStep(axisEnd, Math.max(2, Math.floor(W / 48))), nx = Math.floor(axisEnd / xs + 1e-9);
  const frame = (p, yTicks, Y) => {
    ctx.strokeStyle = '#363636'; ctx.lineWidth = 1; ctx.beginPath();
    for (let k = 0; k <= nx; k++) { const px = Math.round(X(k * xs)) + 0.5; ctx.moveTo(px, p.T); ctx.lineTo(px, p.T + p.H); }
    for (const v of yTicks) { const py = Math.round(Y(v)) + 0.5; ctx.moveTo(L, py); ctx.lineTo(L + W, py); }
    ctx.stroke();
    ctx.fillStyle = MUTED; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    for (const v of yTicks) ctx.fillText(Math.abs(v) < 1e-12 ? '0' : String(+v.toPrecision(3)), L - 3, clamp(Y(v), p.T + 5, p.T + p.H - 5));
  };
  const linFrame = (p, lo, hi) => {
    const Y = v => p.T + p.H * (hi - clamp(v, lo, hi)) / (hi - lo), ys = niceStep(hi - lo, Math.max(2, Math.floor(p.H / 16)), [1, 2.5, 5]), ticks = [];
    for (let v = Math.ceil(lo / ys - 1e-9) * ys; v <= hi + 1e-9; v += ys) ticks.push(v);
    frame(p, ticks, Y);
    return Y;
  };
  const hline = (py, color, dash) => {
    py = Math.round(py) + 0.5;
    ctx.strokeStyle = color; ctx.lineWidth = 1; if (dash) ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(L, py); ctx.lineTo(L + W, py); ctx.stroke(); ctx.setLineDash([]);
  };
  const plot = (p, c, arr, Y) => {
    ctx.save(); ctx.beginPath(); ctx.rect(L, p.T, W, p.H); ctx.clip();
    ctx.strokeStyle = c.color; ctx.lineWidth = c.live ? 1.6 : 1.3; ctx.lineJoin = 'round'; ctx.beginPath();
    for (let j = 0; j < arr.length; j++) { const px = X(c.r.t[j]), py = Y(arr[j]); if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); }
    ctx.stroke(); ctx.restore();
  };
  const title = (p, txt) => {        // top-right: entry reflections usually peak at the left
    const tw = ctx.measureText(txt).width;
    ctx.textAlign = 'right'; ctx.textBaseline = 'top'; ctx.fillStyle = MUTED;
    ctx.fillText(txt, L + W - 4, p.T + 3);
    return [L + W - tw - 6, p.T + 1, tw + 4, 13];
  };
  // Changes vs a baseline are usually small: symmetric autoscale.
  const symHi = key => {
    let m = 0;
    for (const c of ok) if (c.r[key]) for (const v of c.r[key]) m = Math.max(m, Math.abs(v));
    return niceStep(Math.max(m, 0.01), 1, [1, 2, 2.5, 5]);
  };
  if (P.sig) {
    let lo = 0, hi = 0;
    if (base) { hi = symHi('sig'); lo = -hi; } else {
      for (const c of ok) if (c.r.sig) for (const v of c.r.sig) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      lo = Math.min(-0.25, Math.floor(lo * 4) / 4); hi = Math.max(0.25, Math.ceil(hi * 4) / 4);
    }
    const Y = linFrame(P.sig, lo, hi);
    hline(Y(0), '#6a6a6a');
    for (const c of ok) if (c.r.sig) plot(P.sig, c, c.r.sig, Y);
    title(P.sig, base ? 'Signed change vs baseline (+ = toward open, − = toward short)' : 'Signed impulse (low-pass; +1 = open, −1 = short)');
  }
  if (P.step) {
    if (base) {
      const hi = symHi('step'), Y = linFrame(P.step, -hi, hi);
      hline(Y(0), '#6a6a6a');
      for (const c of ok) if (c.r.step) plot(P.step, c, c.r.step, Y);
    } else {
      let zmax = 0;
      for (const c of ok) if (c.r.step) for (const v of c.r.step) { const z = tdrImpedance(v); if (z < Infinity) zmax = Math.max(zmax, z); }
      const Y = linFrame(P.step, 0, niceStep(clamp(zmax, 100, 250), 1, [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8]));
      hline(Y(TDR_Z0), '#f0a02070', true);
      for (const c of ok) if (c.r.step) plot(P.step, c, c.r.step, v => Y(tdrImpedance(v)));
    }
    title(P.step, base ? 'Step change vs baseline (+ = higher impedance)' : `Impedance from step (Ω; dashed = ${TDR_Z0} Ω)`);
  }
  if (P.env) {
    const p2 = P.env;
    let top = 0;
    for (const c of ok) for (const v of c.r.env) top = Math.max(top, dbOf(v));
    top = Math.ceil(top / 10) * 10;
    const bot = Math.min(TDR.floor, top - 10), dbs = p2.H * 10 / (top - bot) >= 14 ? 10 : 20, dbTicks = [];
    const Y2 = db => p2.T + p2.H * clamp((top - db) / (top - bot), 0, 1);
    for (let v = top; v >= bot - 1e-9; v -= dbs) dbTicks.push(v);
    frame(p2, dbTicks, Y2);
    if (TDR.showThrLine && TDR.thr > bot && TDR.thr < top) hline(Y2(TDR.thr), '#f0a02070', true);
    for (const c of ok) plot(p2, c, c.r.env, v => Y2(dbOf(v)));
    const placed = [title(p2, base ? 'Change vs baseline (dB; 0 dB = full reflection)' : 'Envelope (dB; 0 dB = full reflection)')], labels = [];
    for (const c of ok) for (const p of c.r.peaks || []) {
      const px = X(p.t), py = Y2(dbOf(p.amp));
      ctx.fillStyle = c.color; ctx.beginPath(); ctx.arc(px, py, 2.5, 0, 2 * Math.PI); ctx.fill();
      labels.push({ px, py, amp: p.amp, color: c.color, txt: `${p.t.toFixed(2)} ns` });
    }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const lb of labels.sort((a, b) => b.amp - a.amp)) {     // strongest first; skip labels that would overlap
      const tw = ctx.measureText(lb.txt).width + 2, cx = clamp(lb.px, L + tw / 2, L + W - tw / 2);
      for (const cy of [lb.py - 10, lb.py + 10]) {
        const box = [cx - tw / 2, cy - 6, tw, 12];
        if (box[1] < p2.T || box[1] + 12 > p2.T + p2.H) continue;
        if (placed.some(b => box[0] < b[0] + b[2] && b[0] < box[0] + box[2] && box[1] < b[1] + b[3] && b[1] < box[1] + box[3])) continue;
        placed.push(box);
        if (TDR.showLabels) { ctx.fillStyle = lb.color; ctx.fillText(lb.txt, cx, cy); }
        break;
      }
    }
  }
  if (TDR.cursor != null && TDR.cursor <= end) {
    const px = Math.round(X(TDR.cursor)) + 0.5;
    ctx.strokeStyle = '#ffffffa0'; ctx.setLineDash([3, 3]); ctx.beginPath();
    ctx.moveTo(px, first.T); ctx.lineTo(px, last.T + last.H); ctx.stroke(); ctx.setLineDash([]);
  }
  ctx.fillStyle = MUTED; ctx.textBaseline = 'top'; ctx.textAlign = 'center';
  const yb = last.T + last.H + 2;
  for (let k = 0; k <= nx; k++) {
    const xv = k * xs, txt = String(+xv.toPrecision(3)), half = ctx.measureText(txt).width / 2;
    ctx.fillText(txt, clamp(X(xv / axisFactor), half + 1, w - half - 1), yb);
  }
  if (axisH > 14) {
    const label = TDR.axis === 'time' ? `Round-trip delay (ns) · 1 ns ≈ ${tdrDist(1)} at VF ${S.vf}%`
      : `One-way distance (${TDR.axis}; VF ${S.vf}%)`;
    ctx.fillText(label, L + W / 2, yb + 12);
  }
}

function tdrReadout() {
  const ok = tdrCurves().filter(c => !c.r.error), rows = [], t = TDR.cursor, base = tdrBaseRef();
  const stepTxt = r => (!TDR.modes.includes('step') || !r.stepAt ? '' : base ? ` · step ${tdrSigned(r.stepAt(t))}` : ` · ${tdrZText(r.stepAt(t))}`);
  if (t != null) {
    let h = `<div class="mrow act"><span class="v0"><span class="mk">⌖</span>${t.toFixed(2)} ns ${esc(tdrDist(t))}</span>`;
    for (const c of ok) h += `<span class="v" style="color:${c.color}">${t <= c.r.end ? esc(tdrAmp(c.r.envAt(t), c.r.sigAt && c.r.sigAt(t)) + stepTxt(c.r)) : '—'}</span>`;
    rows.push(h + '</div>');
  }
  for (const c of ok) {
    const ps = c.r.peaks || [];
    rows.push(`<div><span class="pl" style="color:${c.color}">${esc(c.label)}</span>${ps.length
      ? ps.map(p => `<span class="pk" data-tt="${p.t}" title="move the cursor here">${p.t.toFixed(2)} ns ${esc(tdrDist(p.t))} <b>${esc(tdrAmp(p.amp, p.sig))}</b></span>`).join('')
      : `<span class="muted">no peaks ≥ ${TDR.thr} dB</span>`}</div>`);
  }
  $('#readout').innerHTML = rows.join('');
}
function tdrPointer(e) {
  const g = TDR.geom;
  if (!g) return;
  TDR.cursor = clamp((e.clientX - tdrCv.getBoundingClientRect().left - g.L) / g.W, 0, 1) * g.end;
  drawTdr(); renderReadout();
}
function bindTdr() {
  tdrCv.addEventListener('pointerdown', e => {
    if (TDR.geom && e.offsetX < TDR.geom.L) { TDR.cursor = null; drawTdr(); renderReadout(); return; }   // tap the y-axis: clear cursor
    TDR.drag = true;
    tdrCv.setPointerCapture(e.pointerId);
    tdrPointer(e);
  });
  tdrCv.addEventListener('pointermove', e => { if (TDR.drag) tdrPointer(e); });
  const end = () => { TDR.drag = false; };
  tdrCv.addEventListener('pointerup', end);
  tdrCv.addEventListener('pointercancel', end);
}

function renderRefs() {
  $('#tdrRefs').innerHTML = TDR.refs.map((r, k) => `
    <div class="rrow" data-r="${k}">
      <button class="rtog${r.show ? '' : ' off'}" data-ra="tog" style="color:${tdrColor(r)}" title="show / hide">●</button>
      <span class="rlab" data-ra="ren" title="${esc(r.note)} (tap to rename)">${esc(r.label)}<small>${esc(r.note)}</small></span>
      <button data-ra="csv" title="download CSV for nanovna_vf.py analyze">CSV</button>
      <button data-ra="del" class="danger" title="delete">×</button>
    </div>`).join('');
  $('#tdrBase').innerHTML = '<option value="">Off (overlay)</option>' +
    TDR.refs.map(r => `<option value="${esc(r.id)}">${esc(r.label)}</option>`).join('');
  $('#tdrBase').value = tdrBaseRef() ? TDR.base : '';
}
function setTdrBase(id) {
  TDR.base = id;
  localStorage.setItem('tdrBase', id);
}
function tdrRefAction(e) {
  const a = e.target.closest('[data-ra]'), row = e.target.closest('[data-r]');
  if (!a || !row) return;
  const k = +row.dataset.r, ref = TDR.refs[k];
  if (a.dataset.ra === 'csv') return download(`${ref.label.replace(/[^\w.-]+/g, '_') || 'trace'}.csv`, captureCsv(ref.freqs, ref.s11), 'text/csv');
  if (a.dataset.ra === 'tog') ref.show = !ref.show;
  else if (a.dataset.ra === 'ren') {
    const v = prompt('Rename stored trace', ref.label);
    if (v == null || !v.trim()) return;
    ref.label = v.trim().slice(0, 60);
  } else if (a.dataset.ra === 'del') {
    if (!confirm(`Delete stored trace "${ref.label}"?`)) return;
    if (ref.id === TDR.base) setTdrBase('');
    TDR.refs.splice(k, 1);
  }
  saveRefs(); renderRefs(); renderAll();
}
function tdrAddRef(label, freqs, s11, note, { cal = null, edelay = null } = {}) {
  const used = new Set(TDR.refs.map(r => r.color));
  let color = 0;
  while (used.has(color)) color++;
  TDR.refs.push({ label, freqs, s11, note, show: true, color, id: newRefId(), cal, edelay });
  saveRefs(); renderRefs(); renderAll();
}
function tdrStore() {
  const r = tdrLiveRes();
  if (r.error) return toast(`cannot store: ${r.error}`, 'err');
  const label = ($('#tdrLabel').value.trim() || `Trace ${TDR.refs.length + 1}`).slice(0, 60), cal = S.cal.includes("cal'ed");
  tdrAddRef(label, TDR.freqs.slice(), r.s11.map(v => v.slice()),
    `${new Date().toLocaleString()} · ${TDR.avgMethod} ${r.k} · ${cal ? 'cal on' : 'no cal'}`, { cal, edelay: S.edelay });
  $('#tdrLabel').value = '';
  toast(`stored "${label}"`, 'ok');
}
async function tdrImport(e) {
  for (const f of [...e.target.files]) {
    try {
      const cap = parseCapture(f.name, await f.text());
      tdrAddRef(f.name.replace(/\.[^.]+$/, '').slice(0, 60), cap.freqs, cap.s11, `${f.name}${cap.sweeps > 1 ? ` · median ${cap.sweeps}` : ''}`);
      toast(`imported ${f.name}`, 'ok');
    } catch (err) { toast(`${f.name}: ${err.message}`, 'err'); }
  }
  e.target.value = '';
}
function renderTdrHost() {
  segSet('tdrAvg', TDR.avg);
  setVal($('#tdrAvgMethod'), TDR.avgMethod);
  segSet('tdrWin', TDR.win);
  $$('[data-tm]').forEach(cb => { cb.checked = TDR.modes.includes(cb.dataset.tm); });
  $('#tdrLabels').checked = TDR.showLabels;
  $('#tdrThrLine').checked = TDR.showThrLine;
  setVal($('#tdrAxis'), TDR.axis);
  setVal($('#tdrRange'), TDR.range);
  setVal($('#tdrFloor'), TDR.floor);
  setVal($('#tdrThr'), TDR.thr);
  $('#tdrLive').checked = TDR.live;
  setVal($('#tdrBase'), tdrBaseRef() ? TDR.base : '');
  const b = $('#tdrShow'), on = S.view === 'tdr';
  b.classList.toggle('accent', on);
  b.textContent = on ? 'Hide TDR chart' : 'Show TDR chart';
}

/* ------------------------------------------------------- readout + bars */
function renderReadout() {
  if (effectiveView() === 'tdr') return tdrReadout();
  const n = S.freqs.length, rows = [];
  S.markers.forEach((m, k) => {
    if (!m.enabled || m.index == null || m.index >= n) return;
    const i = m.index, act = k === S.active;
    let h = `<div class="mrow${act ? ' act' : ''}" data-m="${k}"><span class="v0"><span class="mk">M${k + 1}</span>${esc(xText(i))}</span>`;
    for (const t of S.traces) if (t.enabled) h += `<span class="v" style="color:${COLORS[t.id]}">${esc(valText(t, i))}</span>`;
    h += '</div>';
    if (act && !tdOn()) h += detailRow(i);
    rows.push(h);
  });
  $('#readout').innerHTML = rows.join('');
}
function detailRow(i) {
  const parts = [];
  const a = S.s11 && S.s11[i];
  if (a && a[0] != null) {
    const g = Math.hypot(a[0], a[1]), [R, X] = zOf(a[0], a[1]);
    parts.push(`S11 RL ${(-20 * Math.log10(g)).toFixed(2)}dB SWR ${g < 1 ? ((1 + g) / (1 - g)).toFixed(3) : '∞'} Z ${zText(a[0], a[1])} ${lcText(X, S.freqs[i])} |Z| ${eng(Math.hypot(R, X))}Ω`);
  }
  const b = S.s21 && S.s21[i];
  if (b && b[0] != null) parts.push(`S21 ${(10 * Math.log10(b[0] * b[0] + b[1] * b[1])).toFixed(2)}dB ∠${(Math.atan2(b[1], b[0]) * 180 / Math.PI).toFixed(1)}°`);
  return parts.length ? `<div class="det">${esc(parts.join(' · '))}</div>` : '';
}
function renderFreqbar() {
  const s = S.sweep, el = $('#freqbar');
  if (!s) { el.textContent = ''; return; }
  const n = S.freqs.length;
  let h = s.mode === 'cw'
    ? `<span>CW <b>${fmtFreq(s.center)}</b></span>`
    : `<span>STA <b>${fmtFreq(s.start, 0)}</b></span><span>CEN <b>${fmtFreq(s.center, 0)}</b></span><span>SPN <b>${fmtFreq(s.span, 0)}</b></span><span>STP <b>${fmtFreq(s.stop, 0)}</b></span>`;
  if (tdOn() && n > 1) h += `<span>TD <b>${si(idxTime(n - 1), 's', 3)}</b></span>`;
  if (!S.shadow.running) h += '<span><b style="color:var(--warn)">HOLD</b></span>';
  el.innerHTML = h;
}
function renderConn() {
  const dot = $('#conn');
  dot.className = 'dot' + (S.busy ? ' busy' : S.connected ? ' on' : '');
  dot.title = S.connected ? `connected ${S.port}` : `disconnected ${S.connErr || ''}`;
  $('#devname').textContent = S.connected && S.ident ? `${S.ident.board}` : (S.connErr ? 'offline' : 'NanoVNA');
  $('#devname').title = S.connErr || '';
}
function renderHeader() {
  renderConn();
  $('#bat').textContent = S.vbat ? (S.vbat / 1000).toFixed(2) + 'V' : '';
  const run = $('#btnRun');
  run.textContent = S.shadow.running ? '⏸' : '▶';
  run.title = S.shadow.running ? 'Pause sweep' : 'Resume sweep';
  $('#tdBadge').hidden = !tdOn();
  $('#tdBadge').className = 'badge td';
  const applied = S.cal.includes("cal'ed");
  $('#calBadge').hidden = !S.cal.length;
  $('#calBadge').className = 'badge' + (applied ? ' on' : '');
  $('#calBadge').title = applied ? 'calibration applied' : 'calibration not applied';
  $('#btnView').textContent = S.view === 'tdr' ? 'E-TDR' : S.view.toUpperCase();
  $('#btnPanel').textContent = S.panelOpen ? '▾' : '▴';
}

/* ---------------------------------------------------------------- panels */
function segSet(id, val) { $$(`#${id} button`).forEach(b => b.classList.toggle('on', val != null && b.dataset.v === String(val))); }

function renderSweep() {
  const s = S.sweep;
  if (!s) return;
  setVal($('#fStart'), fmtFreq(s.start, 0));
  setVal($('#fStop'), fmtFreq(s.stop, 0));
  setVal($('#fCenter'), fmtFreq(s.center, 0));
  setVal($('#fSpan'), fmtFreq(s.span, 0));
  setVal($('#fCw'), s.mode === 'cw' ? fmtFreq(s.center, 0) : '');
}

let curTypeList = '';
function syncTraceTypeOptions(dislord) {
  const list = dislord ? DISLORD_TYPES : BASE_TYPES;
  const key = list.join(',');
  if (curTypeList === key) return;
  curTypeList = key;
  const html = list.map(x => `<option value="${x}">${typeLabel(x)}</option>`).join('');
  $$('#traceRows .ttype').forEach(sel => {
    const v = sel.value;
    sel.innerHTML = html;
    if (v) sel.value = v;
  });
}

function applyCaps() {
  const caps = S.ident && S.ident.caps;
  if (!caps) return;
  $$('[data-cap]').forEach(el => { el.hidden = !caps[el.dataset.cap]; });
  const autoBtn = $('#powerSeg button[data-auto]');
  if (autoBtn) autoBtn.dataset.v = String(caps.power_auto ?? -1);
  const ifOfs = $('#ifOffset');
  if (ifOfs) ifOfs.placeholder = caps.dislord ? '12000' : '5000';
  syncTraceTypeOptions(!!caps.dislord);
}

function buildTraceRows() {
  $('#traceRows').innerHTML = S.traces.map((t, i) => `
    <div class="trow" data-t="${i}">
      <button class="tbtn" style="color:${COLORS[i]};border-color:${COLORS[i]}" title="toggle trace">T${i}</button>
      <select class="ttype">${BASE_TYPES.map(x => `<option value="${x}">${typeLabel(x)}</option>`).join('')}</select>
      <select class="tch"><option value="0">S11</option><option value="1">S21</option></select>
      <input class="tscale" inputmode="text" autocomplete="off">
      <input class="tref" inputmode="decimal" autocomplete="off">
    </div>`).join('');
  curTypeList = BASE_TYPES.join(',');
  const box = $('#traceRows');
  box.addEventListener('click', e => {
    const b = e.target.closest('.tbtn');
    if (!b) return;
    const i = +b.closest('.trow').dataset.t, t = S.traces[i];
    t.enabled = !t.enabled;
    send(t.enabled ? `trace ${i} ${t.type} ${t.ch}` : `trace ${i} off`);
  });
  box.addEventListener('change', e => {
    const row = e.target.closest('.trow');
    if (!row) return;
    const i = +row.dataset.t, t = S.traces[i], el = e.target;
    if (el.classList.contains('ttype') || el.classList.contains('tch')) {
      const type = $('.ttype', row).value, ch = +$('.tch', row).value;
      if (type !== t.type) {                     // firmware resets refpos, keeps internal scale
        t.scale = t.scale / (SCALE_UNIT[t.type] || 1) * (SCALE_UNIT[type] || 1);
        t.refpos = DEF_REFPOS[type] ?? 0;
      }
      Object.assign(t, { type, ch, enabled: true });
      send(`trace ${i} ${type} ${ch}`);
    } else if (el.classList.contains('tscale')) {
      const v = parseSI(el.value);
      if (!(v > 0)) { toast('invalid scale', 'err'); return renderTraces(true); }
      t.scale = v;
      send(`trace ${i} scale ${v}`);
    } else if (el.classList.contains('tref')) {
      const v = parseFloat(el.value);
      if (!isFinite(v)) { toast('invalid ref position', 'err'); return renderTraces(true); }
      t.refpos = v;
      send(`trace ${i} refpos ${v}`);
    }
  });
}
function renderTraces(force = false) {
  $$('#traceRows .trow').forEach(row => {
    const t = S.traces[+row.dataset.t];
    $('.tbtn', row).classList.toggle('off', !t.enabled);
    const tsel = $('.ttype', row);
    if (t.type && ![...tsel.options].some(o => o.value === t.type)) {
      const opt = document.createElement('option');
      opt.value = t.type; opt.textContent = typeLabel(t.type);
      tsel.appendChild(opt);
    }
    if (force || document.activeElement !== tsel) tsel.value = t.type;
    if (force || document.activeElement !== $('.tch', row)) $('.tch', row).value = String(t.ch ?? 0);
    const sc = $('.tscale', row), rf = $('.tref', row);
    if (force) { sc.value = fmtScale(t); rf.value = t.refpos; } else { setVal(sc, fmtScale(t)); setVal(rf, t.refpos); }
  });
  const sel = $('#searchTrace'), cur = sel.value;
  const opts = S.traces.filter(t => t.enabled).map(t => `<option value="${t.id}">T${t.id} ${t.ch ? 'S21' : 'S11'} ${typeLabel(t.type)}</option>`).join('');
  if (sel.dataset.opts !== opts) { sel.innerHTML = opts; sel.dataset.opts = opts; if ([...sel.options].some(o => o.value === cur)) sel.value = cur; }
}

function buildMarkerRows() {
  $('#markerRows').innerHTML = S.markers.map((m, k) => `
    <div class="mrowc" data-m="${k}">
      <button class="mbtn" title="make active">M${k + 1}</button>
      <button class="mon" title="on/off">off</button>
      <button class="mstep" data-d="-1">◀</button>
      <input type="range" class="mrange" min="0" max="100" step="1">
      <button class="mstep" data-d="1">▶</button>
      <span class="mf"></span>
    </div>`).join('');
  const box = $('#markerRows');
  box.addEventListener('click', e => {
    const row = e.target.closest('.mrowc');
    if (!row) return;
    const k = +row.dataset.m, m = S.markers[k];
    S.markersDirty = true;
    if (e.target.closest('.mbtn')) {
      S.active = k; m.enabled = true;
      send(`marker ${k + 1} on`, { log: false });
    } else if (e.target.closest('.mon')) {
      m.enabled = !m.enabled;
      if (m.enabled) S.active = k;
      send(`marker ${k + 1} ${m.enabled ? 'on' : 'off'}`, { log: false });
    } else if (e.target.closest('.mstep')) {
      S.active = k;
      moveMarkerLocal(clamp((m.index ?? 0) + +e.target.dataset.d, 0, Math.max(0, S.freqs.length - 1)));
      commitMarker();
    }
  });
  box.addEventListener('input', e => {
    if (!e.target.classList.contains('mrange')) return;
    S.active = +e.target.closest('.mrowc').dataset.m;
    S.drag = true;
    moveMarkerLocal(+e.target.value);
  });
  box.addEventListener('change', e => {
    if (!e.target.classList.contains('mrange')) return;
    S.drag = false;
    commitMarker();
  });
}
function renderMarkers() {
  const n = S.freqs.length;
  $$('#markerRows .mrowc').forEach(row => {
    const k = +row.dataset.m, m = S.markers[k];
    $('.mbtn', row).classList.toggle('act', k === S.active && m.enabled);
    $('.mbtn', row).style.color = m.enabled ? '' : 'var(--muted)';
    const on = $('.mon', row);
    on.textContent = m.enabled ? 'on' : 'off';
    on.classList.toggle('accent', m.enabled);
    const r = $('.mrange', row);
    r.max = Math.max(0, n - 1);
    if (document.activeElement !== r && m.index != null) r.value = m.index;
    $('.mf', row).textContent = m.enabled && m.index != null && m.index < n ? (tdOn() ? si(idxTime(m.index), 's') : fmtFreq(S.freqs[m.index])) : '';
  });
}

function renderCal() {
  $('#calChips').innerHTML = CAL_ITEMS.map(([k, l]) => `<span class="chip${S.cal.includes(k) ? ' on' : ''}${k === "cal'ed" ? ' applied' : ''}">${l}</span>`).join('');
  for (const k of ['open', 'short', 'load', 'isoln', 'thru']) $(`[data-cal="${k}"]`).classList.toggle('got', S.cal.includes(k));
  segSet('calApply', S.cal.includes("cal'ed") ? 'on' : (S.cal.length ? 'off' : null));
}

function renderTdr() {
  segSet('tdOn', S.shadow.transform);
  segSet('tdFunc', S.shadow.tdfunc);
  segSet('tdWin', S.shadow.tdwindow);
  segSet('viewSeg', S.view);
  setVal($('#vf'), S.vf);
  setVal($('#edelay'), +S.edelay.toFixed(3));
  const sec = S.edelay * 1e-12;
  $('#edLen').textContent = `E-delay ${si(sec, 's')} ≈ ${si(sec * C0 * S.vf / 100, 'm')} of line at VF ${S.vf}%`;
  renderTdrHost();
}

function renderSys() {
  const caps = S.ident && S.ident.caps;
  const pw = (S.shadow.power === -1 || S.shadow.power === 255) ? (caps ? caps.power_auto : S.shadow.power) : S.shadow.power;
  segSet('powerSeg', pw);
  segSet('sampleSeg', S.shadow.sample);
  if (S.shadow.bandwidth != null) setVal($('#bwSel'), String(S.shadow.bandwidth));
  if (S.shadow.bandwidth_hz != null) $('#bwCur').textContent = `${S.shadow.bandwidth_hz} Hz`;
  if (S.shadow.smooth != null) setVal($('#smoothSel'), String(S.shadow.smooth));
  if (S.shadow.measure != null) setVal($('#measureSel'), S.shadow.measure);
  const id = S.ident;
  const fwTag = id ? `fw ${id.version}${caps && caps.dislord ? ' (DiSlord)' : ''}` : '';
  $('#sysInfo').textContent = id ? `${id.board} · ${fwTag} · ${S.port || ''} · ${S.vbat ?? '?'} mV` : (S.connErr || 'not connected');
}

function renderControls() {
  renderSweep(); renderTraces(); renderMarkers(); renderCal(); renderTdr(); renderSys();
}
function renderAll() {
  renderHeader(); renderCharts(); renderReadout(); renderFreqbar(); renderControls();
}

/* --------------------------------------------------------------- actions */
const activeMarker = () => { const m = S.markers[S.active]; return m && m.enabled && m.index != null && m.index < S.freqs.length ? m : null; };
const needSweep = () => { if (!S.sweep) { toast('no sweep data yet', 'err'); return false; } return true; };
function setSpan(v) {
  if (!needSweep()) return;
  const span = Math.round(clamp(v, 0, 1.5e9));
  const half = Math.floor(span / 2);
  let start = Math.round(S.sweep.center - half);
  let stop = start + span;
  if (start < 1000) { start = 1000; stop = Math.min(1.5e9, start + span); }
  if (stop > 1.5e9) { stop = 1.5e9; start = Math.max(1000, stop - span); }
  return send(`sweep ${start} ${stop}`);
}
const setCenter = v => needSweep() && send(`sweep center ${Math.round(clamp(v, 1e4, 1.5e9))}`);
function mkrTo(kind) {
  const m = activeMarker();
  if (!m) return toast('no active marker', 'err');
  send(`sweep ${kind} ${S.freqs[m.index]}`);
}
function peak(max) {
  const id = +$('#searchTrace').value, t = S.traces[id];
  const s = t && t.enabled ? S.series[id] : null;
  if (!s) return toast('enable a trace first', 'err');
  let best = -1;
  s.forEach((v, i) => {
    if (v == null || Number.isNaN(v) || !isFinite(v)) return;
    if (best < 0 || (max ? v > s[best] : v < s[best])) best = i;
  });
  if (best < 0) return;
  moveMarkerLocal(best);
  commitMarker();
}
function askFreq(el) {
  const v = parseSI(el.value, true);
  if (!(v > 0)) { toast('invalid frequency', 'err'); return null; }
  return v;
}

function download(name, data, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = data instanceof Blob ? URL.createObjectURL(data) : URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
async function fullData() {
  const seq0 = S.seq;
  const d = await api('GET', '/api/poll?s21=1&markers=0');
  applyPoll(d, seq0);
  if (tdOn() && !confirm('Transform is ON - the data is time-domain. Export anyway?')) return null;
  return d;
}
const num = v => (v == null ? 0 : v);
async function exportTouchstone(two) {
  let d;
  try { d = await fullData(); } catch (e) { return toast(e.message, 'err'); }
  if (!d) return;
  const out = [`! NanoVNA ${S.ident ? S.ident.board + ' fw ' + S.ident.version : ''} - ${new Date().toISOString()}`, '# Hz S RI R 50'];
  d.freqs.forEach((f, i) => {
    const a = d.s11[i] || [], b = (d.s21 && d.s21[i]) || [];
    out.push(two ? `${f} ${num(a[0])} ${num(a[1])} ${num(b[0])} ${num(b[1])} 0 0 0 0` : `${f} ${num(a[0])} ${num(a[1])}`);
  });
  download(`nanovna-${stamp()}.${two ? 's2p' : 's1p'}`, out.join('\n') + '\n');
}
async function exportCsv() {
  let d;
  try { d = await fullData(); } catch (e) { return toast(e.message, 'err'); }
  if (!d) return;
  const out = ['freq_hz,s11_re,s11_im,s11_db,s11_phase_deg,swr,r_ohm,x_ohm,s21_re,s21_im,s21_db,s21_phase_deg'];
  d.freqs.forEach((f, i) => {
    const a = d.s11[i] || [0, 0], b = (d.s21 && d.s21[i]) || [0, 0];
    const g = Math.hypot(num(a[0]), num(a[1])), [R, X] = zOf(num(a[0]), num(a[1]));
    const db = v => (10 * Math.log10(num(v[0]) ** 2 + num(v[1]) ** 2)).toFixed(3);
    const ph = v => (Math.atan2(num(v[1]), num(v[0])) * 180 / Math.PI).toFixed(2);
    out.push([f, num(a[0]), num(a[1]), db(a), ph(a), g < 1 ? ((1 + g) / (1 - g)).toFixed(4) : 'inf', R.toFixed(3), X.toFixed(3), num(b[0]), num(b[1]), db(b), ph(b)].join(','));
  });
  download(`nanovna-${stamp()}.csv`, out.join('\n') + '\n', 'text/csv');
}
function exportPng() {
  const cvs = [rectCv, smithCv, tdrCv].filter(c => c.offsetParent && c.width);
  if (!cvs.length) return toast('no chart visible', 'err');
  const W = cvs.reduce((a, c) => a + c.width, 0), H = Math.max(...cvs.map(c => c.height));
  const o = document.createElement('canvas');
  o.width = W; o.height = H;
  const ctx = o.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  let x = 0;
  for (const c of cvs) { ctx.drawImage(c, x, 0); x += c.width; }
  o.toBlob(b => download(`nanovna-chart-${stamp()}.png`, b));
}

let lcdTimer = null;
async function capture() {
  const t0 = performance.now();
  setBusy(+1);
  try {
    const r = await api('GET', '/api/capture');
    const buf = new Uint8Array(await r.arrayBuffer());
    const ctx = $('#lcd').getContext('2d'), img = ctx.createImageData(320, 240), p = img.data;
    for (let i = 0, j = 0; i < 320 * 240; i++, j += 2) {
      const px = (buf[j] << 8) | buf[j + 1];
      p[i * 4] = ((px >> 11) & 31) * 255 / 31;
      p[i * 4 + 1] = ((px >> 5) & 63) * 255 / 63;
      p[i * 4 + 2] = (px & 31) * 255 / 31;
      p[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    $('#lcdMs').textContent = `${Math.round(performance.now() - t0)} ms`;
  } catch (e) {
    toast(e.message, 'err');
    $('#lcdAuto').checked = false;
  } finally { setBusy(-1); }
}
async function lcdLoop() {
  clearTimeout(lcdTimer);
  if (!$('#lcdAuto').checked || S.tab !== 'lcd' || !S.panelOpen) return;
  await capture();
  lcdTimer = setTimeout(lcdLoop, 1500);
}

async function loadInfo() {
  try {
    const j = await api('GET', '/api/info');
    S.ident = j.ident; S.port = j.port;
    Object.assign(S.shadow, j.shadow);
    applyCaps();
    setVal($('#threshold'), j.threshold != null ? fmtFreq(j.threshold, 0) : '');
    setVal($('#vbatOfs'), j.vbat_offset ?? '');
    if (j.offset != null) setVal($('#ifOffset'), j.offset);
    if (j.s21offset != null) setVal($('#s21Ofs'), +j.s21offset.toFixed(3));
    if (j.tcxo != null) setVal($('#tcxo'), fmtFreq(j.tcxo, 0));
    if (j.bandwidth != null) {
      const sel = $('#bwSel'), val = String(j.bandwidth);
      if (sel && ![...sel.options].some(o => o.value === val)) {
        const opt = document.createElement('option');
        opt.value = val; opt.textContent = j.bandwidth_hz ? `${j.bandwidth_hz} Hz (#${val})` : `#${val}`;
        sel.appendChild(opt);
      }
      setVal(sel, val);
    }
    if (j.vbat) S.vbat = j.vbat;
    renderSys();
  } catch (e) { toast(e.message, 'err'); }
  try {
    const p = await api('GET', '/api/ports');
    $('#portSel').innerHTML = '<option value="">auto-detect</option>' + p.ports.map(x =>
      `<option value="${esc(x.device)}"${x.device === p.current ? ' selected' : ''}>${esc(x.device)}${x.nanovna ? ' ★' : ''} ${esc(x.desc)}</option>`).join('');
  } catch { /* ignore */ }
}

async function calStep(step, slot) {
  const NAMES = { reset: 'RESET', open: 'OPEN', short: 'SHORT', load: 'LOAD', isoln: 'ISOLATION', thru: 'THRU', done: 'DONE', on: 'correction ON', off: 'correction OFF', save: `save slot ${slot}`, recall: `recall slot ${slot}`, in: `interpolate from slot ${slot}` };
  const NEXT = { reset: 'Connect OPEN to CH0, press Open.', open: 'Connect SHORT to CH0, press Short.', short: 'Connect LOAD (50 Ω) to CH0, press Load.', load: 'Connect LOADs to CH0 and CH1 → Isoln (or skip), then THRU cable CH0→CH1.', isoln: 'Connect THRU cable CH0→CH1, press Thru.', thru: 'Press Done to compute the error terms.', done: 'Calibration applied. Now press a Save slot (0 = power-on default).' };
  if (step === 'reset' && !confirm('Reset calibration? (also sets E-delay 0 and transform OFF)')) return;
  if (step === 'save' && !confirm(`Save calibration + current settings to slot ${slot}?`)) return;
  const btn = $(`[data-cal="${step}"]`);
  if (btn) btn.classList.add('busy');
  if (['open', 'short', 'load', 'isoln', 'thru'].includes(step)) toast(`Measuring ${NAMES[step]}… (waiting for fresh sweeps)`);
  S.seq++;
  setBusy(+1);
  try {
    const j = await api('POST', '/api/cal', slot == null ? { step } : { step, slot });
    S.cal = j.cal;
    Object.assign(S.shadow, j.shadow);
    termLog(`[cal ${step}${slot != null ? ' ' + slot : ''}]`, [j.cal.join(' ') || '(no calibration)']);
    toast(`${NAMES[step]} ✓`, 'ok');
    if (NEXT[step]) $('#calHint').textContent = NEXT[step];
    if (step === 'reset') S.edelay = 0;
    if (step === 'recall') S.markersDirty = true;
  } catch (e) {
    toast(e.message, 'err');
  } finally {
    if (btn) btn.classList.remove('busy');
    S.seq++;
    setBusy(-1);
    renderAll();
    kick();
  }
}

const ACTIONS = {
  zoomIn: () => needSweep() && setSpan(S.sweep.span / 2),
  zoomOut: () => needSweep() && setSpan(Math.max(S.sweep.span * 2, 1000)),
  shiftL: () => needSweep() && setCenter(S.sweep.center - S.sweep.span / 4),
  shiftR: () => needSweep() && setCenter(S.sweep.center + S.sweep.span / 4),
  mkrCenter: () => mkrTo('center'),
  mkrStart: () => mkrTo('start'),
  mkrStop: () => mkrTo('stop'),
  tracesOff: () => { S.traces.forEach(t => { t.enabled = false; }); send('trace all off'); },
  tracesDefault: () => send(DEFAULT_TRACES.flatMap(([type, ch], i) => [`trace ${i} ${type} ${ch}`, `trace ${i} scale ${SCALE_UNIT[type]}`, `trace ${i} refpos ${DEF_REFPOS[type]}`])),
  peakMax: () => peak(true),
  peakMin: () => peak(false),
  markersOff: () => { S.markers.forEach(m => { m.enabled = false; }); S.markersDirty = true; send('marker off'); },
  reconnect: async () => {
    setBusy(+1);
    try {
      const j = await api('POST', '/api/connect', { port: $('#portSel').value });
      toast(`connected ${j.port}`, 'ok');
      loadInfo();
    } catch (e) { toast(e.message, 'err'); } finally { setBusy(-1); kick(); }
  },
  cwOut: () => { const f = askFreq($('#cwOut')); if (f) send(`freq ${f}`, { okMsg: `CW ${fmtFreq(f)} - sweep paused` }); },
  resume: () => send('resume'),
  threshold: async () => { const f = askFreq($('#threshold')); if (f && await send(`threshold ${f}`)) loadInfo(); },
  vbatOfs: async () => { const v = parseInt($('#vbatOfs').value, 10); if (isFinite(v) && await send(`vbat_offset ${v}`)) loadInfo(); },
  offset: async () => { const v = parseInt($('#ifOffset').value, 10); if (isFinite(v)) { if (await send(`offset ${v}`)) loadInfo(); } else toast('invalid offset', 'err'); },
  s21Ofs: async () => { const v = parseFloat($('#s21Ofs').value); if (isFinite(v)) { if (await send(`s21offset ${+v.toFixed(3)}`)) loadInfo(); } else toast('invalid S21 offset', 'err'); },
  tcxo: async () => { const f = askFreq($('#tcxo')); if (f && await send(`tcxo ${f}`)) loadInfo(); },
  gain: () => {
    const l = parseInt($('#gainL').value, 10), r = parseInt($('#gainR').value, 10);
    if (!(l >= 0 && l <= 95)) return toast('gain 0-95', 'err');
    send(r >= 0 && r <= 95 ? `gain ${l} ${r}` : `gain ${l}`);
  },
  stat: () => showTerm('stat'),
  threads: () => showTerm('threads'),
  info: () => showTerm('info'),
  s1p: () => exportTouchstone(false),
  s2p: () => exportTouchstone(true),
  csv: exportCsv,
  png: exportPng,
  saveconfig: () => confirm('Save device config to flash?') && send('saveconfig', { okMsg: 'config saved' }),
  touchcal: () => confirm('Touch-panel calibration: tap the DEVICE screen upper-left, then lower-right. Start?') && send('touchcal'),
  reset: () => confirm('Reboot the NanoVNA?') && send('reset', { okMsg: 'rebooting… reconnects automatically' }),
  dfu: () => confirm('Reboot into DFU (firmware update) mode? The device disconnects until power-cycled.') && send('reset dfu'),
  clearconfig: () => confirm('ERASE all config and ALL calibration slots?') && confirm('Really erase everything?') && send('clearconfig 1234'),
  capture,
  lcdPng: () => $('#lcd').toBlob(b => download(`nanovna-lcd-${stamp()}.png`, b)),
  tdrShow: () => setView(S.view === 'tdr' ? TDR.prevView : 'tdr'),
  tdrStore,
  tdrImport: () => $('#tdrFile').click(),
};

/* --------------------------------------------------------------- console */
function termLog(cmd, lines) {
  const el = $('#termOut');
  el.textContent += `ch> ${cmd}\n${(lines || []).join('\n')}${lines && lines.length ? '\n' : ''}`;
  if (el.textContent.length > 60000) el.textContent = el.textContent.slice(-40000);
  el.scrollTop = el.scrollHeight;
}
function showTerm(cmd) { selectTab('term', 'open'); send(cmd); }

/* ------------------------------------------------------------ navigation */
const VIEWS = ['auto', 'rect', 'smith', 'split', 'tdr'];
function setView(v) {
  const prev = S.view;
  S.view = v;
  localStorage.setItem('view', v);
  if (v === 'tdr' && prev !== 'tdr') {
    TDR.prevView = prev;
    // Enhanced TDR transforms frequency-domain S11 itself; the device transform would hand it time-domain data.
    if (S.shadow.transform !== 'off') send('transform off', { okMsg: 'device transform set to Freq for Enhanced TDR' });
  }
  renderAll();
}
/** mode: 'toggle' (tab bar), 'open' or 'close' */
function selectTab(tab, mode = 'toggle') {
  if (mode === 'close' || (mode === 'toggle' && tab === S.tab && S.panelOpen)) S.panelOpen = false;
  else { S.tab = tab; S.panelOpen = true; }
  localStorage.setItem('tab', S.tab);
  localStorage.setItem('panel', S.panelOpen ? '1' : '0');
  $('#app').classList.toggle('panel-open', S.panelOpen);
  $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === S.tab && S.panelOpen));
  $$('.pane').forEach(p => p.classList.toggle('active', p.dataset.pane === S.tab));
  if (S.panelOpen && S.tab === 'sys') loadInfo();
  if (S.panelOpen && S.tab === 'lcd') lcdLoop();
  renderHeader();
  requestAnimationFrame(renderCharts);
}

/* ------------------------------------------------------------------ init */
function init() {
  $('#preset').innerHTML += PRESETS.map(([n, a, b], i) => `<option value="${i}">${n} (${fmtFreq(a, 0)}–${fmtFreq(b, 0)})</option>`).join('');
  $('#saveSlots').innerHTML = $('#recallSlots').innerHTML = $('#interpSlots').innerHTML = [0, 1, 2, 3, 4].map(n => `<button data-v="${n}">${n}</button>`).join('');
  buildTraceRows();
  buildMarkerRows();
  bindChart(rectCv, idxFromRect);
  bindChart(smithCv, idxFromSmith);
  bindTdr();
  saveRefs();          // persists ids given to traces stored by earlier versions
  renderRefs();

  document.addEventListener('click', e => {
    const a = e.target.closest('[data-act]');
    if (a && ACTIONS[a.dataset.act]) { e.preventDefault(); ACTIONS[a.dataset.act](); }
  });
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) selectTab(b.dataset.tab); });
  $('#btnPanel').onclick = () => selectTab(S.tab, S.panelOpen ? 'close' : 'open');
  $('#freqbar').onclick = () => selectTab('sweep', 'open');
  $('#btnRun').onclick = () => send(S.shadow.running ? 'pause' : 'resume');
  $('#btnSingle').onclick = async () => {
    const seq0 = ++S.seq;
    $('#btnSingle').disabled = true;
    setBusy(+1);
    try {
      const d = await api('POST', '/api/single', { s21: needS21(), markers: true });
      applyPoll(d, seq0, true);
    } catch (e) { toast(e.message, 'err'); }
    finally { $('#btnSingle').disabled = false; setBusy(-1); }
  };
  $('#btnView').onclick = () => setView(VIEWS[(VIEWS.indexOf(S.view) + 1) % VIEWS.length]);
  $('#viewSeg').onclick = e => { const b = e.target.closest('button'); if (b) setView(b.dataset.v); };

  $$('[data-sw]').forEach(el => el.addEventListener('change', () => {
    const kind = el.dataset.sw;
    if (kind === 'cw' && !el.value.trim()) return;
    const f = askFreq(el);
    if (f == null) return renderSweep();
    if (kind === 'cw') send(`sweep ${f} ${f}`);
    else if (kind === 'span') setSpan(f);
    else send(`sweep ${kind} ${f}`);
  }));
  $('#preset').onchange = e => {
    const p = PRESETS[+e.target.value];
    e.target.value = '';
    if (p) send(`sweep ${p[1]} ${p[2]}`, { okMsg: p[0] });
  };
  $('#readout').onclick = e => {
    const p = e.target.closest('[data-tt]');
    if (p) { TDR.cursor = +p.dataset.tt; drawTdr(); renderReadout(); return; }
    const r = e.target.closest('[data-m]');
    if (r) { S.active = +r.dataset.m; S.markersDirty = true; send(`marker ${S.active + 1} on`, { log: false }); }
  };

  // calibration
  $$('[data-cal]').forEach(b => { b.onclick = () => calStep(b.dataset.cal); });
  $('#calApply').onclick = e => { const b = e.target.closest('button'); if (b) calStep(b.dataset.v); };
  $('#saveSlots').onclick = e => { const b = e.target.closest('button'); if (b) calStep('save', +b.dataset.v); };
  $('#recallSlots').onclick = e => { const b = e.target.closest('button'); if (b) calStep('recall', +b.dataset.v); };
  $('#interpSlots').onclick = e => { const b = e.target.closest('button'); if (b) calStep('in', +b.dataset.v); };

  // transform / display
  const segCmd = (id, fmt) => { $('#' + id).onclick = e => { const b = e.target.closest('button'); if (b) send(fmt(b.dataset.v)); }; };
  segCmd('tdOn', v => {
    // Device TDR is drawn on the ordinary charts; Enhanced TDR needs Freq, so leave its chart.
    if (v === 'on' && S.view === 'tdr') setView(TDR.prevView || 'auto');
    return `transform ${v}`;
  });
  segCmd('tdFunc', v => `transform ${v}`);
  segCmd('tdWin', v => `transform ${v}`);
  segCmd('powerSeg', v => `power ${v}`);
  segCmd('sampleSeg', v => `sample ${v}`);
  segCmd('portSeg', v => `port ${v}`);
  $('#bwSel').onchange = async e => { if (await send(`bandwidth ${e.target.value}`)) loadInfo(); };
  $('#smoothSel').onchange = async e => { if (await send(`smooth ${e.target.value}`)) loadInfo(); };
  $('#measureSel').onchange = e => send(`measure ${e.target.value}`);
  $('#vf').onchange = e => {
    const v = parseFloat(e.target.value);
    if (!(v > 0 && v <= 100)) { toast('VF 1-100 %', 'err'); return renderTdr(); }
    S.vf = v; localStorage.setItem('vf', v); renderAll();
  };
  $('#edelay').onchange = e => {
    const raw = e.target.value.trim();
    let v = parseSI(raw);
    if (/[a-zµ]/i.test(raw)) v *= 1e12;            // "1.5n" → seconds → ps
    if (!isFinite(v)) { toast('invalid delay', 'err'); return renderTdr(); }
    S.edelay = v;
    send(`edelay ${+v.toFixed(3)}`);
  };
  $$('[data-ed]').forEach(b => {
    b.onclick = () => { const d = +b.dataset.ed; S.edelay = d === 0 ? 0 : S.edelay + d; send(`edelay ${+S.edelay.toFixed(3)}`); };
  });

  // Enhanced TDR
  $('#tdrAvg').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    TDR.avg = +b.dataset.v; localStorage.setItem('tdrAvg', TDR.avg); renderAll();
  };
  $('#tdrAvgMethod').onchange = e => {
    TDR.avgMethod = e.target.value === 'mean' ? 'mean' : 'median';
    localStorage.setItem('tdrAvgMethod', TDR.avgMethod); renderAll();
  };
  $('#tdrWin').onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    TDR.win = b.dataset.v; localStorage.setItem('tdrWin', TDR.win); renderAll();
  };
  for (const [id, key, storage] of [['#tdrLabels', 'showLabels', 'tdrLabels'], ['#tdrThrLine', 'showThrLine', 'tdrThrLine']]) {
    $(id).onchange = e => { TDR[key] = e.target.checked; localStorage.setItem(storage, e.target.checked ? '1' : '0'); renderAll(); };
  }
  $('#tdrAxis').onchange = e => {
    TDR.axis = ['time', 'm', 'ft'].includes(e.target.value) ? e.target.value : 'time';
    localStorage.setItem('tdrAxis', TDR.axis); renderAll();
  };
  $$('[data-tm]').forEach(cb => {
    cb.onchange = () => {
      const m = TDR_MODES.filter(k => (k === cb.dataset.tm ? cb.checked : TDR.modes.includes(k)));
      if (!m.length) { cb.checked = true; return toast('show at least one TDR panel', 'err'); }
      TDR.modes = m; localStorage.setItem('tdrModes', m.join(',')); renderAll();
    };
  });
  for (const [id, key, lo, hi, msg] of [['#tdrRange', 'range', 1, 10000, 'range 1–10000 ns'], ['#tdrFloor', 'floor', -150, -10, 'floor −150 to −10 dB'], ['#tdrThr', 'thr', -150, 0, 'peak threshold −150 to 0 dB']]) {
    $(id).onchange = e => {
      const v = parseFloat(e.target.value);
      if (!(v >= lo && v <= hi)) { toast(msg, 'err'); e.target.value = TDR[key]; return; }
      TDR[key] = v; localStorage.setItem('tdr' + key[0].toUpperCase() + key.slice(1), v); renderAll();
    };
  }
  $('#tdrLive').onchange = e => { TDR.live = e.target.checked; localStorage.setItem('tdrLive', TDR.live ? '1' : '0'); renderAll(); };
  $('#tdrFile').onchange = tdrImport;
  $('#tdrRefs').onclick = tdrRefAction;
  $('#tdrBase').onchange = e => { setTdrBase(e.target.value); renderAll(); };
  $('#lcdAuto').onchange = lcdLoop;

  // console
  $('#termForm').onsubmit = e => {
    e.preventDefault();
    const inp = $('#termIn'), cmd = inp.value.trim();
    if (!cmd) return;
    S.hist.push(cmd); S.histPos = S.hist.length; inp.value = '';
    S.markersDirty = true;
    send(cmd);
  };
  $('#termIn').onkeydown = e => {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    S.histPos = clamp(S.histPos + (e.key === 'ArrowUp' ? -1 : 1), 0, S.hist.length);
    e.target.value = S.hist[S.histPos] || '';
  };

  new ResizeObserver(() => renderCharts()).observe($('#charts'));
  document.addEventListener('visibilitychange', kick);
  selectTab(S.tab, S.panelOpen ? 'open' : 'close');
  renderAll();
  loadInfo();
  pollLoop();
}
init();
