'use strict';
/* NanoVNA Web Control - host-side TDR math and capture files (no DOM).
 * Envelope: Hann-windowed inverse transform, |.| / sum(window), 0 dB = full reflection
 *   (onetrace-tdr/nanovna_vf.py envelope()).
 * Signed: one-sided half-cosine low-pass with a Hermitian spectrum, full reflection = 1
 *   (onetrace-tdr/nanovna_tdr.py plot_traces()). Both treat point i as i * step (start ~ DC). */
const TDR_SAMPLES = 1200;

/** Element-wise median of complex sweeps [[re, im], ...], re and im separately like numpy.median. */
function medianTrace(sweeps) {
  const m = sweeps.length, n = sweeps[0].length, mid = m >> 1;
  const med = vals => {
    if (vals.some(v => !Number.isFinite(v))) return NaN;
    vals.sort((a, b) => a - b);
    return m % 2 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
  };
  return Array.from({ length: n }, (_, i) => [0, 1].map(c => med(sweeps.map(s => (s[i] ? s[i][c] : NaN)))));
}

function tdrGrid(freqs) {
  const n = freqs.length;
  if (n < 4) return null;
  const start = freqs[0], step = (freqs[n - 1] - start) / (n - 1);
  if (!(step > 0) || freqs.some((f, i) => !(Math.abs(f - start - i * step) <= step * 1e-3))) return null;
  return { n, start, step, span: step * (n - 1), lowpass: start <= step / 20, maxDelay: 1e9 / step };
}

/** Sum of a_i * e^(j*i*theta) for interleaved re/im coefficients a. */
function dftAt(a, theta) {
  const c1 = Math.cos(theta), s1 = Math.sin(theta);
  let c = 1, s = 0, re = 0, im = 0;
  for (let k = 0; k < a.length; k += 2) {
    re += a[k] * c - a[k + 1] * s;
    im += a[k] * s + a[k + 1] * c;
    const cn = c * c1 - s * s1;
    s = s * c1 + c * s1;
    c = cn;
  }
  return [re, im];
}

/** Envelope (and signed response when start ~ DC) versus round-trip delay in ns, 0..min(range, alias-free). */
function tdrCompute(freqs, s11, rangeNs) {
  const g = tdrGrid(freqs);
  if (!g) return { error: 'needs ≥4 evenly spaced frequency points' };
  if (!s11 || s11.length !== g.n || s11.some(v => !v || !Number.isFinite(v[0]) || !Number.isFinite(v[1]))) {
    return { error: 'incomplete S11 data' };
  }
  const n = g.n, hann = new Float64Array(2 * n), lp = new Float64Array(2 * n);
  let hs = 0, ls = 0;
  for (let i = 0; i < n; i++) {
    const h = Math.sin(Math.PI * i / (n - 1)) ** 2;                      // numpy.hanning(n)
    const l = (i ? 2 : 1) * (1 + Math.cos(Math.PI * i / (n - 1))) / 2;   // half-cosine, doubled for negative frequencies
    hann[2 * i] = h * s11[i][0]; hann[2 * i + 1] = h * s11[i][1]; hs += h;
    lp[2 * i] = l * s11[i][0]; lp[2 * i + 1] = i ? l * s11[i][1] : 0; ls += l;
  }
  const w = 2 * Math.PI * g.step * 1e-9;
  const envAt = t => Math.hypot(...dftAt(hann, w * t)) / hs;
  const sigAt = g.lowpass ? t => dftAt(lp, w * t)[0] / ls : null;
  const end = Math.min(rangeNs, g.maxDelay);
  const t = new Float64Array(TDR_SAMPLES), env = new Float64Array(TDR_SAMPLES);
  const sig = sigAt && new Float64Array(TDR_SAMPLES);
  for (let j = 0; j < TDR_SAMPLES; j++) {
    t[j] = end * j / (TDR_SAMPLES - 1);
    env[j] = envAt(t[j]);
    if (sig) sig[j] = sigAt(t[j]);
  }
  return { ...g, end, t, env, sig, envAt, sigAt };
}

/** Interior envelope maxima in delay order, refined by golden-section search. */
function tdrPeaks(r, thrDb) {
  const { t, env } = r, M = t.length, thr = 10 ** (thrDb / 20), G = (Math.sqrt(5) - 1) / 2, found = [];
  for (let j = 1; j < M - 1; j++) {
    const v = env[j];
    if (env[j + 1] > v || env[j - 1] >= v) continue;
    let a = t[j - 1], b = t[j + 1];
    let x1 = b - G * (b - a), x2 = a + G * (b - a), f1 = r.envAt(x1), f2 = r.envAt(x2);
    for (let k = 0; k < 30; k++) {
      if (f1 < f2) { a = x1; x1 = x2; f1 = f2; x2 = a + G * (b - a); f2 = r.envAt(x2); }
      else { b = x2; x2 = x1; f2 = f1; x1 = b - G * (b - a); f1 = r.envAt(x1); }
    }
    const tp = (a + b) / 2, amp = r.envAt(tp);
    if (amp >= thr) found.push({ t: tp, amp, sig: r.sigAt ? r.sigAt(tp) : null });
  }
  return found;
}

/** Read S11 from a nanovna_vf.py / nanovna_tdr.py CSV (median of re0,im0,re1,im1,...), a CSV with
 *  s11_re,s11_im columns, or a 1- or 2-port Touchstone file. Returns {freqs, s11, sweeps}. */
function parseCapture(name, text) {
  const lines = String(text).split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) throw new Error('empty file');
  const ports = (name.match(/\.s(\d+)p$/i) || [])[1];
  if (ports && +ports > 2) throw new Error('only .s1p and .s2p Touchstone files are supported');
  const cap = ports || lines.some(l => l.startsWith('#')) ? parseTouchstone(lines) : parseCsv(lines);
  if (!tdrGrid(cap.freqs)) throw new Error('needs ≥4 evenly spaced frequency points');
  if (cap.s11.some(v => !Number.isFinite(v[0]) || !Number.isFinite(v[1]))) throw new Error('non-numeric S11 values');
  return cap;
}

function parseCsv(lines) {
  const head = lines[0].split(',').map(s => s.trim().toLowerCase());
  const col = suffix => head.findIndex(h => h.endsWith(suffix));
  const pairs = [];
  if (col('s11_re') >= 0 && col('s11_im') >= 0) pairs.push([col('s11_re'), col('s11_im')]);
  else for (let k = 0; head.includes(`re${k}`) && head.includes(`im${k}`); k++) pairs.push([head.indexOf(`re${k}`), head.indexOf(`im${k}`)]);
  if (!pairs.length) throw new Error('expected re0,im0,… (nanovna_vf.py / nanovna_tdr.py) or s11_re,s11_im columns');
  const fi = Math.max(0, head.indexOf('freq_hz')), freqs = [], sweeps = pairs.map(() => []);
  for (const ln of lines.slice(1)) {
    const p = ln.split(',').map(s => parseFloat(s));
    freqs.push(p[fi]);
    pairs.forEach(([a, b], k) => sweeps[k].push([p[a], p[b]]));
  }
  return { freqs, s11: medianTrace(sweeps), sweeps: pairs.length };
}

function parseTouchstone(lines) {
  const UNITS = { hz: 1, khz: 1e3, mhz: 1e6, ghz: 1e9 };
  let unit = 1e9, fmt = 'ma';                       // Touchstone defaults: GHz, magnitude/angle
  const freqs = [], s11 = [];
  for (const raw of lines) {
    const ln = raw.split('!')[0].trim();
    if (!ln) continue;
    if (ln.startsWith('[')) throw new Error('Touchstone 2.0 keywords are not supported');
    if (ln.startsWith('#')) {
      for (const tok of ln.slice(1).trim().toLowerCase().split(/\s+/)) {
        if (tok in UNITS) unit = UNITS[tok];
        else if (tok === 'ri' || tok === 'ma' || tok === 'db') fmt = tok;
      }
      continue;
    }
    const [f, a, b] = ln.split(/\s+/).map(s => parseFloat(s));
    const mag = fmt === 'db' ? 10 ** (a / 20) : a, ang = b * Math.PI / 180;
    freqs.push(Math.round(f * unit));
    s11.push(fmt === 'ri' ? [a, b] : [mag * Math.cos(ang), mag * Math.sin(ang)]);
  }
  return { freqs, s11, sweeps: 1 };
}

/** One-sweep capture CSV readable by `nanovna_vf.py analyze` and parseCapture(). */
function captureCsv(freqs, s11) {
  return ['freq_hz,re0,im0', ...freqs.map((f, i) => `${Math.round(f)},${s11[i][0]},${s11[i][1]}`)].join('\n') + '\n';
}
