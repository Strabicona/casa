// Ear - Engineering half, part 2: dynamics, space, distortion, edit points, the rest of SoundGym's games, workout.
// Built by Claude 28 Nov 2026. Sources: Corey & Benson 3rd ed. - 3.7-3.9 (reverb: exact values per difficulty level;
// mid-side), 4.6 (compression / expansion modules), 5.6 (distortion), 6.2-6.3 (edit points); SoundGym's game list.
// Where the book gives no values (attack, release and ratio steps, distortion amounts) the values are Claude's - marked.
// Every module has its own progress. Levels: 30 questions, 27 right (90%) unlocks the next. 3 Dec: also 12 clean in a Today set, or at most 2 fails in 30.
'use strict';

// ---------------------------------------------------------------- generated sources (made here, nothing to download)
const Gen = {
  made: false,
  make() {
    if (this.made) return; this.made = true;
    const c = EngAudio.ctx, sr = c.sampleRate;
    const buf = (sec) => c.createBuffer(2, Math.floor(sr * sec), sr);
    // sine 440 Hz (Corey 5.6 uses it for distortion)
    const s = buf(4); for (let ch = 0; ch < 2; ch++) { const d = s.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = 0.5 * Math.sin(2 * Math.PI * 440 * i / sr); }
    this.sine = s;
    // drum loop, 2 bars at 96 BPM: kick, snare, closed hats
    const beat = 60 / 96, bars = 2, len = beat * 4 * bars;
    const kit = this.kit(sr);
    const dr = buf(len);
    const put = (smp, t, gL, gR) => { const o = Math.floor(t * sr); const L = dr.getChannelData(0), R = dr.getChannelData(1);
      for (let i = 0; i < smp.length && o + i < L.length; i++) { L[o + i] += smp[i] * gL; R[o + i] += smp[i] * gR; } };
    for (let b = 0; b < 4 * bars; b++) {
      const t = b * beat;
      if (b % 2 === 0) put(kit.kick, t, 0.9, 0.9); if (b % 4 === 2) put(kit.kick, t + beat * 0.5, 0.7, 0.7);
      if (b % 2 === 1) put(kit.snare, t, 0.75, 0.7);
      put(kit.hat, t, 0.22, 0.3); put(kit.hat, t + beat / 2, 0.15, 0.22);
    }
    const norm = (b, db) => { let pk = 0; for (let ch = 0; ch < b.numberOfChannels; ch++) for (const v of b.getChannelData(ch)) pk = Math.max(pk, Math.abs(v)); const g = Math.pow(10, db / 20) / (pk || 1); for (let ch = 0; ch < b.numberOfChannels; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] *= g; } };
    this.norm = norm; norm(dr, -6); // peaks at -6 dBFS so nothing clips (28 Nov fix)
    this.drums = dr;
    // single snare hits, one every 1.5 s (Corey 3.7.1: start reverb training with a single drum hit)
    const sn = buf(3); const L = sn.getChannelData(0), R = sn.getChannelData(1);
    for (const t of [0.05, 1.55]) { const o = Math.floor(t * sr); for (let i = 0; i < kit.snare.length; i++) { L[o + i] += kit.snare[i] * 0.8; R[o + i] += kit.snare[i] * 0.8; } }
    norm(sn, -6); this.snare = sn;
    // four stems for Balance Memory: drums, bass, chords, lead (2 bars, same tempo)
    this.stems = this.makeStems(sr, beat, len, dr);
  },
  kit(sr) {
    const n = (sec) => new Float32Array(Math.floor(sr * sec));
    const kick = n(0.45); let ph = 0;
    for (let i = 0; i < kick.length; i++) { const t = i / sr; const f = 48 + 110 * Math.exp(-t * 28); ph += 2 * Math.PI * f / sr; kick[i] = Math.sin(ph) * Math.exp(-t * 7) * (t < 0.002 ? t / 0.002 : 1); }
    const snare = n(0.35); let prev = 0;
    for (let i = 0; i < snare.length; i++) { const t = i / sr; const w = Math.random() * 2 - 1; const hp = w - prev; prev = w;
      snare[i] = 0.55 * hp * Math.exp(-t * 18) + 0.5 * Math.sin(2 * Math.PI * 185 * t) * Math.exp(-t * 30) + 0.25 * Math.sin(2 * Math.PI * 330 * t) * Math.exp(-t * 40); }
    const hat = n(0.08); prev = 0; let p2 = 0;
    for (let i = 0; i < hat.length; i++) { const t = i / sr; const w = Math.random() * 2 - 1; const hp = w - 2 * prev + p2; p2 = prev; prev = w; hat[i] = 0.5 * hp * Math.exp(-t * 70); }
    return { kick, snare, hat };
  },
  makeStems(sr, beat, len, drums) {
    const c = EngAudio.ctx; const N = Math.floor(sr * len);
    const mono = () => new Float32Array(N);
    const bass = mono(), chords = mono(), lead = mono();
    const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const bassNotes = [36, 36, 43, 41, 36, 36, 39, 41]; // C2...
    bassNotes.forEach((m, k) => { const f = mtof(m); const o = Math.floor(k * beat * sr); let lp = 0;
      for (let i = 0; i < beat * sr * 0.9 && o + i < N; i++) { const t = i / sr; const saw = 2 * ((f * t) % 1) - 1; lp += 0.08 * (saw - lp); bass[o + i] += 0.6 * lp * Math.exp(-t * 2.5); } });
    [[60, 63, 67], [58, 62, 65]].forEach((ch, k) => { const o = Math.floor(k * beat * 4 * sr);
      for (let i = 0; i < beat * 4 * sr && o + i < N; i++) { const t = i / sr; let v = 0; ch.forEach((m) => { const f = mtof(m); v += (2 * Math.abs(2 * ((f * t) % 1) - 1) - 1); });
        chords[o + i] += 0.12 * v * Math.min(1, t / 0.05) * Math.exp(-t * 0.4); } });
    [72, 75, 79, 77, 75, 74, 72, 70].forEach((m, k) => { const f = mtof(m); const o = Math.floor((k * beat + beat * 0.5) * sr);
      for (let i = 0; i < beat * sr * 0.5 && o + i < N; i++) { const t = i / sr; lead[o + i] += 0.35 * Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 6); } });
    const st = (arr, pan) => { const b = c.createBuffer(2, N, sr); const L = b.getChannelData(0), R = b.getChannelData(1); const gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4); for (let i = 0; i < N; i++) { L[i] = arr[i] * gl * 1.41; R[i] = arr[i] * gr * 1.41; } return b; };
    return [{ name: 'Drums', buf: drums }, { name: 'Bass', buf: st(bass, 0) }, { name: 'Chords', buf: st(chords, -0.3) }, { name: 'Lead', buf: st(lead, 0.35) }];
  },
};
EngAudio.genSources = () => (Gen.made ? [['gen:drums', 'Drum loop (made here)', Gen.drums], ['gen:snare', 'Snare hits (made here)', Gen.snare], ['gen:sine', 'Sine 440 Hz', Gen.sine]] : []);

// ---------------------------------------------------------------- processors
let workletReady = null;
async function ensureWorklet() { if (!workletReady) workletReady = EngAudio.ctx.audioWorklet.addModule('dyn-worklet.js'); return workletReady; }
function dynNode(v, mode) {
  const n = new AudioWorkletNode(EngAudio.ctx, 'ear-dynamics', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2] });
  const set = (k, x) => n.parameters.get(k).setValueAtTime(x, EngAudio.ctx.currentTime);
  n.setVals = (o) => { for (const [k, x] of Object.entries(o)) if (x != null) set(k, x); };
  n.setVals(Object.assign({ mode: mode === 'exp' ? 1 : 0 }, v));
  return n;
}
// Level match (his rule, 28 Nov; rebuilt 4 Dec). The processed sound must be as loud as the original, so only its shape gives
// it away. The old way followed a 2-second running average, so right after a change of setting the level jumped (up to 9 dB).
// Now one fixed make-up gain per setting is worked out in advance - the whole loop is run through the processor offline and
// its perceived (K-weighted) loudness compared with the original - and it is applied together with the setting.
// build(state) makes the processor in EngAudio.ctx: { input, output, nodes, apply(state) }
const MATCH = { live: new Set(), cache: new Map(), ids: new WeakMap(), n: 0 };
function matchKey(buf, st) {
  if (!MATCH.ids.has(buf)) MATCH.ids.set(buf, ++MATCH.n);
  return MATCH.ids.get(buf) + '|' + (EngAudio.loop || '') + '|' + JSON.stringify(st);
}
// what gets measured: the whole loop; of a long song, six 4 s pieces spread through it. A lead-in lets the envelope settle.
function matchExcerpt(buf) {
  const sr = buf.sampleRate, a = EngAudio.loop ? Math.floor(EngAudio.loop[0] * sr) : 0;
  const z = EngAudio.loop ? Math.min(buf.length, Math.floor(EngAudio.loop[1] * sr)) : buf.length;
  const long = z - a > 24 * sr, len = long ? 24 * sr : z - a, lead = Math.min(len, 4 * sr);
  const out = new AudioBuffer({ numberOfChannels: buf.numberOfChannels, length: lead + len, sampleRate: sr });
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch), o = out.getChannelData(ch);
    if (!long) o.set(d.subarray(a, z), lead);
    else for (let k = 0; k < 6; k++) { const from = a + Math.floor((z - a - 4 * sr) * k / 5); o.set(d.subarray(from, from + 4 * sr), lead + k * 4 * sr); }
    o.set(o.subarray(len, lead + len), 0);
  }
  return { buf: out, lead };
}
// K-weighted power (ITU-R BS.1770 filters), averaged over the channels, from sample `from` on
function kPower(buf, from) {
  const sr = buf.sampleRate;
  const shelf = (() => { const K = Math.tan(Math.PI * 1681.974450955533 / sr), Q = 0.7071752369554196, Vh = Math.pow(10, 3.999843853973347 / 20), Vb = Math.pow(Vh, 0.4996667741545416), a0 = 1 + K / Q + K * K;
    return [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]; })();
  const hp = (() => { const K = Math.tan(Math.PI * 38.13547087602444 / sr), Q = 0.5003270373238773, a0 = 1 + K / Q + K * K; return [1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]; })();
  let sum = 0;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch); let x1 = 0, x2 = 0, y1 = 0, y2 = 0, v1 = 0, v2 = 0;
    for (let i = 0; i < d.length; i++) {
      const x = d[i], y = shelf[0] * x + shelf[1] * x1 + shelf[2] * x2 - shelf[3] * y1 - shelf[4] * y2;
      const v = hp[0] * y + hp[1] * y1 + hp[2] * y2 - hp[3] * v1 - hp[4] * v2;
      x2 = x1; x1 = x; y2 = y1; y1 = y; v2 = v1; v1 = v;
      if (i >= from) sum += v * v;
    }
  }
  return sum / buf.numberOfChannels / (buf.length - from);
}
async function makeupFor(build, st, buf, key) {
  if (MATCH.cache.has(key)) return MATCH.cache.get(key);
  const ex = matchExcerpt(buf), off = new OfflineAudioContext(2, ex.buf.length, buf.sampleRate);
  await off.audioWorklet.addModule('dyn-worklet.js');
  const live = EngAudio.ctx; let u; EngAudio.ctx = off; // build() is synchronous: swapped and put straight back
  try { u = build(st); } finally { EngAudio.ctx = live; }
  const src = off.createBufferSource(); src.buffer = ex.buf; src.connect(u.input); u.output.connect(off.destination); src.start();
  const done = await off.startRendering();
  const was = kPower(ex.buf, ex.lead), now = kPower(done, ex.lead);
  const g = now > 1e-12 && was > 1e-12 ? Math.min(20, Math.max(0.05, Math.sqrt(was / now))) : 1;
  MATCH.cache.set(key, g); return g;
}
function matched(build, state) {
  const c = EngAudio.ctx, inner = build(state), out = c.createGain(); out.gain.value = 0; inner.output.connect(out);
  const u = { input: inner.input, output: out, nodes: (inner.nodes || []).concat([out]), want: Object.assign({}, state), key: '', buf: null, busy: false };
  u.set = u.setShared = (o) => { Object.assign(u.want, o); u.refresh(); };
  u.refresh = async () => {
    if (u.busy) return; u.busy = true;
    try {
      for (;;) {
        const w = Object.assign({}, u.want), buf = EngAudio.buf, key = matchKey(buf, w);
        if (key === u.key) break;
        if (u.buf && u.buf !== buf) out.gain.setValueAtTime(0, c.currentTime); // new sound: quiet until measured
        let g = 1; try { g = await makeupFor(build, w, buf, key); } catch (e) { console.error('level match', e); }
        if (buf !== EngAudio.buf) continue;
        inner.apply(w); out.gain.setValueAtTime(g, c.currentTime); u.key = key; u.buf = buf; u.gain = g;
      }
    } finally { u.busy = false; }
  };
  MATCH.live.add(u); u.refresh(); return u;
}
// a new sound (another source, a loaded file) means new make-up gains
(() => {
  const play = EngAudio.play, clear = EngAudio.clearPaths;
  EngAudio.play = function () { play.call(this); MATCH.live.forEach((u) => u.refresh()); };
  EngAudio.clearPaths = function () { MATCH.live.clear(); clear.call(this); };
})();
const dynUnit = (mode, st) => matched((s) => {
  const vals = (o) => ({ threshold: o.threshold, ratio: o.ratio, attack: o.attack, release: o.release });
  const n = dynNode(Object.assign({ makeup: 0 }, vals(s)), mode);
  return { input: n, output: n, nodes: [n], apply: (o) => n.setVals(vals(o)) };
}, st);
const matchedDist = (st) => matched((s) => { const d = distUnit(s); return Object.assign({}, d, { apply: d.set }); }, st);
const irCache = {};
function reverbIR(decay) {
  const k = decay.toFixed(2); if (irCache[k]) return irCache[k];
  const c = EngAudio.ctx, sr = c.sampleRate, n = Math.floor(sr * (decay * 1.25 + 0.05)), b = c.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0;
    for (let i = 0; i < n; i++) { const t = i / sr; const w = Math.random() * 2 - 1; const cut = 0.55 - 0.4 * Math.min(1, t / decay); lp += cut * (w - lp); d[i] = lp * Math.pow(10, -3 * t / decay) * (t < 0.004 ? t / 0.004 : 1); } }
  // normalise energy so the mix control means the same at every decay time
  // 28 Nov fix (it was far too loud): measure the IR's gain at 40 frequencies spread evenly in octaves (63 Hz - 8 kHz,
  // like music and pink noise) and scale it so the wet sound is as loud on average as the dry.
  const d0 = b.getChannelData(0); let pw = 0; const NF = 40;
  for (let k = 0; k < NF; k++) { const f = 63 * Math.pow(8000 / 63, k / (NF - 1)); const w = 2 * Math.PI * f / sr; let re = 0, im = 0;
    for (let i = 0; i < n; i++) { re += d0[i] * Math.cos(w * i); im -= d0[i] * Math.sin(w * i); } pw += re * re + im * im; }
  const g = 1 / Math.sqrt(pw / NF + 1e-12); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] *= g; }
  return (irCache[k] = b);
}
// a reverb unit: in -> dry + (predelay -> convolver) * mix + echo at the delay time
function reverbUnit(v) {
  const c = EngAudio.ctx, inN = c.createGain(), out = c.createGain();
  const dry = c.createGain(), wet = c.createGain(), pre = c.createDelay(1), conv = c.createConvolver(), echo = c.createDelay(1), echoG = c.createGain();
  conv.normalize = false;
  inN.connect(dry); dry.connect(out); inN.connect(pre); pre.connect(conv); conv.connect(wet); wet.connect(out); inN.connect(echo); echo.connect(echoG); echoG.connect(out);
  const set = (o) => { const mix = o.mix / 100; dry.gain.value = Math.sqrt(1 - mix); wet.gain.value = Math.sqrt(mix); // equal-power, so the mix control does not change loudness pre.delayTime.value = o.predelay / 1000;
    conv.buffer = reverbIR(o.decay); echo.delayTime.value = o.delay / 1000; echoG.gain.value = o.delay > 0 ? 0.55 : 0; };
  set(v);
  return { input: inN, output: out, set, nodes: [inN, dry, wet, pre, conv, echo, echoG, out] };
}
// distortion: hard clip, soft clip (tanh), bit crush (staircase curve)
const DIST_AMT = { hard: [6, 12, 18, 24], soft: [6, 12, 18, 24], crush: [8, 6, 4, 3] }; // dB drive / bits - Claude's values
function distCurve(type, amtIdx) {
  const n = 65537, cur = new Float32Array(n);
  if (type === 'crush') { const bits = DIST_AMT.crush[amtIdx]; const q = Math.pow(2, bits - 1); for (let i = 0; i < n; i++) { const x = i * 2 / (n - 1) - 1; cur[i] = Math.round(x * q) / q; } return { cur, pre: 1, post: 1 }; }
  const drive = Math.pow(10, DIST_AMT[type][amtIdx] / 20);
  for (let i = 0; i < n; i++) { const x = (i * 2 / (n - 1) - 1); cur[i] = type === 'hard' ? Math.max(-1, Math.min(1, x)) : Math.tanh(x); }
  // 28 Nov fix: heavy settings came out ~10 dB quieter - now the output is matched in level (a 0.5 sine in = same RMS out),
  // so loudness never gives the answer away
  const pre = drive * 1.4; let ss = 0; const N = 2000; // light (6 dB) already clips a 0.5 sine a little
  for (let i = 0; i < N; i++) { const x = Math.max(-1, Math.min(1, 0.5 * Math.sin(2 * Math.PI * i / N) * pre)); const y = type === 'hard' ? x : Math.tanh(x * 1); ss += y * y; }
  return { cur, pre, post: (0.5 / Math.SQRT2) / Math.sqrt(ss / N) };
}
function distUnit(v) {
  const c = EngAudio.ctx, pre = c.createGain(), ws = c.createWaveShaper(), post = c.createGain();
  ws.oversample = '4x'; pre.connect(ws); ws.connect(post);
  const set = (o) => { if (o.type === 'off') { ws.curve = null; pre.gain.value = 1; post.gain.value = 1; return; } const d = distCurve(o.type, o.amount); ws.curve = d.cur; pre.gain.value = d.pre; post.gain.value = d.post; };
  set(v); return { input: pre, output: post, set, nodes: [pre, ws, post] };
}

// ---------------------------------------------------------------- the generic parameter quiz (Corey's modules)
// mod: { id, title, unit builder, params: {k: {label, fmt, opts: [d1, d2, d3]}}, defaults, levels, shared controls }
const ATT = [[1, 10, 100], [1, 3, 10, 30, 100], [0.5, 1, 2, 5, 10, 20, 50, 100, 200]];      // ms - Claude's values
const REL = [[50, 200, 1000], [25, 50, 100, 200, 500, 1000], [20, 40, 80, 150, 300, 500, 800, 1200, 2000]]; // ms - Claude's
const RAT = [[1, 2, 4, 10], [1, 1.5, 2, 3, 4, 6, 10], [1, 1.25, 1.5, 2, 2.5, 3, 4, 6, 8, 10, 20]]; // 1 = no effect (Corey 4.6)
const dynLevels = () => {
  const L = []; const add = (type, d, test, note) => L.push({ type, d, test, note: note || '' });
  add('match', 0, ['ratio']); add('match', 0, ['attack']); add('match', 0, ['release']); add('match', 0, ['ratio', 'attack']); add('match', 0, ['ratio', 'attack', 'release']);
  add('abs', 0, ['ratio']); add('abs', 0, ['attack']); add('abs', 0, ['release']); add('abs', 0, ['ratio', 'attack', 'release']);
  add('match', 1, ['ratio']); add('match', 1, ['attack']); add('match', 1, ['release']); add('match', 1, ['ratio', 'attack', 'release']); add('abs', 1, ['ratio', 'attack', 'release']);
  add('match', 2, ['ratio', 'attack', 'release']); add('abs', 2, ['ratio', 'attack', 'release']);
  return L;
};
const DYN_PARAMS = {
  ratio: { label: 'Ratio', fmt: (x) => (x === 1 ? '1:1 (none)' : x + ':1'), opts: RAT },
  attack: { label: 'Attack', fmt: (x) => x + ' ms', opts: ATT },
  release: { label: 'Release', fmt: (x) => (x >= 1000 ? x / 1000 + ' s' : x + ' ms'), opts: REL },
};
const REV_PARAMS = { // Corey 3.8.5, exact
  decay: { label: 'Decay', fmt: (x) => x + ' s', opts: [[0.5, 1.5, 2.5], [0.5, 1.0, 1.5, 2.0, 2.5], [0.5, 0.7, 1.0, 1.2, 1.5, 1.7, 2.0, 2.2, 2.5]] },
  predelay: { label: 'Predelay', fmt: (x) => x + ' ms', opts: [[0, 40, 80, 120, 160, 200], Array.from({ length: 11 }, (_, i) => i * 20), Array.from({ length: 21 }, (_, i) => i * 10)] },
  mix: { label: 'Mix', fmt: (x) => x + '%', opts: [[0, 50, 100], [0, 25, 50, 75, 100], [0, 12, 25, 37, 50, 62, 75, 87, 100]] },
  delay: { label: 'Delay', fmt: (x) => x + ' ms', opts: [[0, 40, 80, 120, 160, 200], Array.from({ length: 11 }, (_, i) => i * 20), Array.from({ length: 21 }, (_, i) => i * 10)] },
};
const DIST_PARAMS = {
  type: { label: 'Type', fmt: (x) => ({ hard: 'Hard clip', soft: 'Soft clip', crush: 'Bit crush' })[x], opts: [['hard', 'soft', 'crush'], ['hard', 'soft', 'crush'], ['hard', 'soft', 'crush']] },
  amount: { label: 'Amount', fmt: (x) => ['Light', 'Medium', 'Heavy', 'Extreme'][x], opts: [[2], [0, 2], [0, 1, 2, 3]] },
};
const MODS = {
  dc: { id: 'dc', title: 'Compression', params: DYN_PARAMS, defaults: { ratio: 4, attack: 10, release: 200 }, levels: dynLevels(), src: 'gen:drums',
    sub: 'Match or name the compressor. Threshold is yours and applies to both question and your answer (Corey 4.6). Everything is level-matched to the original, so judge the dynamics, not the volume. Start with the drum loop. A ratio of 1:1 means no compression is a possible answer.',
    shared: { threshold: { label: 'Threshold', min: -60, max: 0, def: -30, unit: 'dB' } },
    unit: (v, sh) => dynUnit('comp', { threshold: sh.threshold, ratio: v.ratio, attack: v.attack, release: v.release }) },
  dx: { id: 'dx', title: 'Expansion', params: DYN_PARAMS, defaults: { ratio: 4, attack: 10, release: 200 }, levels: dynLevels(), src: 'gen:drums',
    sub: 'Match or name the downward expander. Start with a high threshold so the effect is clear (Corey 4.6). 1:1 means no expansion.',
    shared: { threshold: { label: 'Threshold', min: -60, max: 0, def: -20, unit: 'dB' } },
    unit: (v, sh) => dynUnit('exp', { threshold: sh.threshold, ratio: v.ratio, attack: v.attack, release: v.release }) },
  rv: { id: 'rv', title: 'Reverb', params: REV_PARAMS, defaults: { decay: 1.5, predelay: 0, mix: 50, delay: 0 }, src: 'gen:snare',
    sub: "Corey's reverb module: decay, predelay, mix and delay time, each with his three difficulty levels. Start with the snare hits (3.7.1).",
    levels: (() => { const L = []; ['decay', 'predelay', 'mix', 'delay'].forEach((p) => L.push({ type: 'match', d: 0, test: [p] })); ['decay', 'predelay', 'mix', 'delay'].forEach((p) => L.push({ type: 'match', d: 1, test: [p] }));
      ['decay', 'predelay', 'mix', 'delay'].forEach((p) => L.push({ type: 'match', d: 2, test: [p] })); [0, 1, 2].forEach((d) => L.push({ type: 'match', d, test: ['decay', 'predelay', 'mix'] }));
      L.push({ type: 'abs', d: 0, test: ['decay', 'predelay', 'mix'] }); return L; })(),
    unit: (v) => reverbUnit(v) },
  ds: { id: 'ds', title: 'Distortion', params: DIST_PARAMS, defaults: { type: 'hard', amount: 2 }, src: 'gen:sine',
    sub: "Corey's distortion module: hard clipping, soft clipping, bit crushing. Start with the 440 Hz sine, then music. Amount steps are Claude's (clip drive 6/12/18/24 dB, crush 8/6/4/3 bits).",
    levels: [{ type: 'match', d: 0, test: ['type'] }, { type: 'abs', d: 0, test: ['type'] }, { type: 'match', d: 1, test: ['amount'], shown: ['type'] }, { type: 'match', d: 2, test: ['amount'], shown: ['type'] },
      { type: 'abs', d: 2, test: ['amount'], shown: ['type'] }, { type: 'match', d: 2, test: ['type', 'amount'] }, { type: 'abs', d: 2, test: ['type', 'amount'] }],
    unit: (v) => matchedDist({ type: v.type, amount: v.amount }) },
};
const PTYPE = { match: 'Matching', matchMem: 'Matching Memory', abs: 'Absolute ID' };
const lvName = (mod, L) => `${PTYPE[L.type]} · level ${L.d + 1} · ${L.test.map((k) => mod.params[k].label.toLowerCase()).join(' + ')}${L.shown ? ' (' + L.shown.map((k) => mod.params[k].label.toLowerCase()).join(', ') + ' shown)' : ''}`;

// ---- lives + points (his rule, 28 Nov), only where closeness means something: compression, expansion, reverb
// (ordered values - one step off still earns half) and edit points (milliseconds off). Distortion's type is a
// category, so it keeps 27 of 30; music theory keeps 30 of 30. Pass = 30 questions, a life left, 2400 points.
const Lives = {
  reset(r) { r.points = 0; r.lives = EQ_LIVES; r.streak = 0; r.out = false; r.lifeGain = 0; },
  hit(r, ok, pts) { r.points += pts; if (ok) { r.streak++; if (r.streak % EQ_STREAK_LIFE === 0 && r.lives < EQ_MAX_LIVES) { r.lives++; r.lifeGain = Date.now(); } } else { r.streak = 0; r.lives--; if (r.lives <= 0) r.out = true; }
  },
  passed(r) { return !r.out && r.n >= QUESTIONS && r.points >= EQ_TARGET; },
  bar(r) { return h('span', {}, 'Question ', h('b', {}, Math.min(r.n + (r.checked ? 0 : 1), QUESTIONS) + '/30'), ' · ', h('span', { class: 'hearts' + (r.lifeGain && Date.now() - r.lifeGain < 1500 ? ' gain' : '') }, '♥'.repeat(Math.max(0, r.lives)) || '–'),
    ' · streak ', h('b', {}, r.streak % EQ_STREAK_LIFE + '/' + EQ_STREAK_LIFE), ' · ', h('b', {}, r.points), ' / ' + EQ_TARGET + ' pts'); },
  endText(r) { const ok = Lives.passed(r); return [(ok ? 'Passed - ' : r.out ? 'Out of lives - ' : 'Not yet - ') + r.points + ' points',
    ok ? '' : r.out ? 'All lives gone after question ' + r.n + '.' : 'You needed ' + EQ_TARGET + ' points - ' + (EQ_TARGET - r.points) + ' short.']; },
};
const LIVES_MODS = ['dc', 'dx', 'rv'];

const PQ = {
  async start(mod, L, mode, li, chunk) {
    this.chunk = chunk || 0; this.sessionN = 0; this.paused = false; this.setBad = 0; this.setPass = false; this.kept = false;
    await EngAudio.start(); Gen.make(); if (mod.id === 'dc' || mod.id === 'dx') await ensureWorklet();
    this.mod = mod; this.L = L; this.mode = mode; this.li = li; this.n = 0; this.right = 0; this.wrong = 0; this.done = false;
    this.lv = LIVES_MODS.includes(mod.id) && mode === 'level'; Lives.reset(this);
    const pp = mode === 'level' ? Partial.load(mod.id, li) : null; // carry on a saved run
    if (pp) Object.assign(this, { n: pp.n, right: pp.right, wrong: pp.wrong, points: pp.points, lives: pp.lives, streak: pp.streak });
    const cr = takeCarry(mod.id); if (cr && this.chunk) { this.sessionN = cr.n; this.setBad = cr.bad; }
    this.shared = this.shared && this.shared._mod === mod.id ? this.shared : Object.assign({ _mod: mod.id }, ...Object.entries(mod.shared || {}).map(([k, s]) => ({ [k]: s.def })));
    if (!EngAudio.bufKey || EngAudio.bufKey === 'pink') ENG2.useSource(mod.src);
    ENG.screen = 'pq'; this.next();
  },
  opts(k) { return this.mod.params[k].opts[this.L.d]; },
  next() {
    if (this.mode === 'level' && (this.n >= QUESTIONS || this.out)) { if (!this.done) this.finishLevel(); EngAudio.stopSrc(); return ENG.rerender(); }
    if (soloWait(this)) { EngAudio.stopSrc(); return ENG.rerender(); }
    if (this.chunk && (this.setPass || this.sessionN >= this.chunk)) { if (!this.done) { this.done = true; this.paused = true; markDone(this.mod.id); Store.save(); } EngAudio.stopSrc(); return ENG.rerender(); }
    const m = this.mod, L = this.L; this.q = Object.assign({}, m.defaults);
    (L.shown || []).forEach((k) => { this.q[k] = pick(m.params[k].opts[2]); });
    L.test.forEach((k) => { this.q[k] = pick(this.opts(k)); });
    this.resp = Object.assign({}, this.q); L.test.forEach((k) => { this.resp[k] = null; });
    this.checked = false; this.result = null; this.heardQ = false; this.lockQ = false;
    EngAudio.clearPaths(); EngAudio.sel = L.type === 'abs' ? 'question' : 'bypass';
    EngAudio.addPath('bypass', []);
    this.qu = m.unit(this.q, this.shared); this.ru = m.unit(this.respVals(), this.shared);
    this.addUnitPath('question', this.qu); this.addUnitPath('response', this.ru);
    if (!EngAudio.playing) EngAudio.play();
    ENG.rerender();
  },
  addUnitPath(name, u) { // a unit has its own input/output, so wire it by hand
    const g = EngAudio.ctx.createGain(); g.gain.value = name === EngAudio.sel ? 1 : 0;
    EngAudio.pre.connect(u.input); u.output.connect(g); g.connect(EngAudio.out); EngAudio.paths[name] = { g, nodes: u.nodes };
  },
  respVals() { const v = Object.assign({}, this.resp); this.L.test.forEach((k) => { if (v[k] == null) v[k] = this.mod.id === 'ds' && k === 'type' ? 'off' : (this.mod.id === 'dc' || this.mod.id === 'dx') && k === 'ratio' ? 1 : this.mod.defaults[k]; }); return v; },
  setResp(k, x) { if (this.checked) return; this.resp[k] = x; this.ru.set(this.respVals()); if (this.L.type !== 'abs' && EngAudio.sel !== 'response' && this.can('response')) this.listen('response'); else ENG.rerender(); },
  setShared(k, x) { this.shared[k] = x; [this.qu, this.ru].forEach((u) => u.setShared && u.setShared({ [k]: x })); },
  can(name) { if (this.checked) return true; const t = this.L.type; if (t === 'abs') return name !== 'response'; if (t === 'matchMem' && name === 'question') return !this.lockQ; return true; },
  listen(name) { if (!this.can(name)) return; if (this.L.type === 'matchMem') { if (name === 'question') this.heardQ = true; else if (this.heardQ) this.lockQ = true; } EngAudio.select(name); ENG.rerender(); },
  check() {
    if (this.checked) return; this.checked = true;
    const ok = this.L.test.every((k) => this.resp[k] === this.q[k]); this.result = ok;
    // points: exact 100, one step away on the parameter's scale 50, further 0 - averaged over the tested parameters
    const ptsOf = (k) => { const o = this.opts(k), a = o.indexOf(this.resp[k]), b = o.indexOf(this.q[k]); const d = a < 0 || b < 0 ? 9 : Math.abs(a - b); return d === 0 ? 100 : d === 1 ? 50 : 0; };
    this.lastPts = Math.round(this.L.test.reduce((s, k) => s + ptsOf(k), 0) / this.L.test.length);
    if (ok) this.right++; else this.wrong++; this.n++;
    if (this.lv) Lives.hit(this, ok, this.lastPts);
    this.sessionN++; if (!ok) this.setBad++;
    if (this.mode === 'level' && !this.kept && (setClean(this.chunk, this.sessionN, this.setBad) || soloClean(this.chunk, this.sessionN, this.setBad))) { // 12 clean: unlocked now
      this.setPass = true; if (this.n < QUESTIONS) { unlockNext(this.mod.id, this.li); Partial.clear(this.mod.id, this.li); markDone(this.mod.id); }
    }
    if (this.mode === 'level' && !this.setPass && !this.out && this.n < QUESTIONS) Partial.save(this.mod.id, this.li, { n: this.n, right: this.right, wrong: this.wrong, points: this.points, lives: this.lives, streak: this.streak });
    const fk = this.mod.id + 'Free'; if (this.mode === 'free') { const f = Store.p[fk] = Store.p[fk] || { right: 0, wrong: 0 }; if (ok) f.right++; else f.wrong++; markDone(this.mod.id); }
    Store.save(); ENG.rerender();
    if (ok && autoNext()) { const q = this.q; setTimeout(() => { if (this.q === q && this.checked && ENG.screen === 'pq') this.next(); }, AUTO_MS); }
  },
  passed() { return this.setPass || (this.n >= QUESTIONS && this.right >= QUESTIONS - MAX_FAILS) || (this.lv ? Lives.passed(this) : this.right >= PASS); },
  finishLevel() {
    this.done = true; const id = this.mod.id; Store.p[id] = Store.p[id] || { unlocked: 0, levels: {} }; Partial.clear(id, this.li);
    const s = Store.lv(id, this.li); s.runs++; s.right += this.right; s.wrong += this.wrong; s.best = Math.max(s.best, this.right);
    if (this.lv) s.bestPts = Math.max(s.bestPts || 0, this.points);
    if (this.passed() && !this.kept) unlockNext(id, this.li);
    markDone(id); Store.save();
  },
  key(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return; const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); const s = EngAudio.sel; this.listen(this.L.type === 'abs' ? (s === 'question' ? 'bypass' : 'question') : (s === 'question' ? 'response' : 'question')); }
    else if (k === 'w') this.listen('bypass'); else if (k === 'e') this.listen('question'); else if (k === 'r') this.listen('response');
    else if (k === 'enter') { e.preventDefault(); if (this.done) return; if (this.checked) this.next(); else this.check(); }
    else if (k === 'escape') { EngAudio.toggle(); ENG.rerender(); }
  },
  view() {
    const m = this.mod, L = this.L;
    const head = h('span', {}, h('b', {}, m.title + (this.mode === 'level' ? ' · step ' + (this.li + 1) : ' · free practice')), ' · ', lvName(m, L));
    if (this.paused && this.setPass) return setPassView(head, this.li, m.levels.length, this.chunk ? null : soloActs(this, m.id, m.levels.length, (li) => PQ.start(m, m.levels[li], 'level', li)));
    if (this.paused) return h('div', { class: 'card' }, h('div', { class: 'bar' }, head), h('div', { class: 'big clean' }, 'Today set done'), h('div', { class: 'msg' }, 'Saved at question ' + this.n + ' of 30' + (this.lv ? ' · ' + this.points + ' points · ' + '♥'.repeat(Math.max(0, this.lives)) : ' · ' + this.right + ' right') + '. It carries on from here next time.'), h('div', { class: 'ctl', style: 'justify-content:center' }, WK.nextButton()));
    if (this.done) {
      const ok = this.passed(), to = curLevel(m.id, m.levels.length); const et = this.lv ? Lives.endText(this) : null;
      return h('div', { class: 'card' }, h('div', { class: 'bar' }, head), h('div', { class: 'big ' + (ok ? 'clean' : 'broken') }, this.lv && !(ok && !Lives.passed(this)) ? et[0] : (ok ? 'Passed - ' : 'Not yet - ') + this.right + ' / 30'),
        h('div', { class: 'msg' }, ok ? opensText(this.li, m.levels.length, 'Step') : this.lv ? et[1] + ' ' + EQ_TARGET + ' points with a life left passes the step.' : '27 right (90%) passes the step.'),
        h('div', { class: 'ctl', style: 'justify-content:center' }, finishSet(m.id, this, ok ? to : this.li, (li) => PQ.start(m, m.levels[li], 'level', li, this.chunk)), h('button', { class: 'main', on: { click: () => PQ.start(m, L, 'level', this.li) } }, 'Again'),
          ok && to !== this.li ? h('button', { class: 'main', on: { click: () => PQ.start(m, m.levels[to], 'level', to) } }, 'Next step →') : null,
          h('button', { on: { click: () => ENG.home() } }, '← ' + m.title)));
    }
    const score = this.lv ? Lives.bar(this) : this.mode === 'level' ? h('span', {}, 'Question ', h('b', {}, Math.min(this.n + (this.checked ? 0 : 1), QUESTIONS) + '/30'), ' · right ', h('b', {}, this.right), ' (27 to pass)', this.wrong > QUESTIONS - PASS ? h('span', { class: 'broken' }, ' · this run will not pass') : null)
      : h('span', {}, 'right ', h('b', {}, this.right), ' · wrong ', h('b', {}, this.wrong));
    if (this.mode === 'level') { if (this.lv) score.append(' · fails ' + this.wrong); if (this.chunk) score.append(' · ' + setText(this.sessionN, this.setBad)); }
    const abBtn = (name, label, sub) => h('button', { class: EngAudio.sel === name ? 'on' : '', disabled: !this.can(name), on: { click: () => this.listen(name) } }, label, h('small', {}, sub));
    const shared = Object.entries(m.shared || {}).map(([k, s]) => { const lab = h('b', {}, this.shared[k] + ' ' + s.unit);
      const sl = h('input', { type: 'range', class: 'wide', min: s.min, max: s.max, step: 1, value: this.shared[k] }); sl.addEventListener('input', () => { this.setShared(k, +sl.value); lab.textContent = sl.value + ' ' + s.unit; });
      return h('div', {}, h('div', { class: 'row' }, s.label, ' ', lab, h('span', { class: 'kv' }, ' (both question and yours)')), sl); });
    const shownTxt = (L.shown || []).map((k) => m.params[k].label + ': ' + m.params[k].fmt(this.q[k])).join(' · ');
    const groups = L.test.map((k) => { const P = m.params[k];
      return h('div', { class: 'band' }, h('div', { class: 'lab' }, P.label), h('div', { class: 'fq' }, ...this.opts(k).map((x) => h('button', {
        class: (this.resp[k] === x ? 'on' : '') + (this.checked && this.q[k] === x ? ' ans' : ''), disabled: this.checked, on: { click: () => this.setResp(k, x) } }, P.fmt(x))))); });
    const res = this.checked ? h('div', { class: 'res ' + (this.result ? 'clean' : 'broken') }, (this.result ? '✓ right - ' : '✗ it was ') + L.test.map((k) => m.params[k].label + ' ' + m.params[k].fmt(this.q[k])).join(', ') + (this.lv ? ' · ' + this.lastPts + ' points' : ''))
      : h('div', { class: 'msg' }, L.type === 'abs' ? 'Only bypass and question - name the settings.' : L.type === 'matchMem' ? 'Once you leave the question it is gone until the next one.' : 'Set yours until it sounds like the question.');
    return h('div', { class: 'card' }, h('div', { class: 'bar' }, head, score), transportBar(),
      h('div', { class: 'ab' }, abBtn('bypass', 'Bypass', 'W'), abBtn('question', 'Question', 'E'), abBtn('response', 'Yours', 'R')),
      shownTxt ? h('div', { class: 'big', style: 'font-size:16px' }, shownTxt) : null, ...shared, ...groups, res,
      h('div', { class: 'ctl' }, this.checked ? h('button', { class: 'main', on: { click: () => this.next() } }, this.mode === 'level' && this.n >= QUESTIONS ? 'Finish ⏎' : 'Next ⏎') : h('button', { class: 'main', on: { click: () => this.check() } }, 'Check answer ⏎'),
        h('button', { on: { click: () => { if (this.mode === 'level') Partial.clear(m.id, this.li); PQ.start(m, L, this.mode, this.li, this.chunk); } } }, '↺ Restart'),
        h('button', { on: { click: () => ENG.home() } }, '← ' + m.title)),
      h('div', { class: 'kv', style: 'margin-top:8px' }, 'Keys: Space switch · W bypass · E question · R yours · Enter check/next · Esc sound on/off'));
  },
};

// ---------------------------------------------------------------- Corey 6.2: audio clip edit points
const EP_STEPS = [100, 50, 25, 15, 10, 5];
const EP = {
  async start(li, mode, chunk) {
    await EngAudio.start(); Gen.make(); EngAudio.stopSrc(); EngAudio.clearPaths();
    this.chunk = chunk || 0; this.sessionN = 0; this.paused = false; this.setBad = 0; this.setPass = false; this.kept = false; this.li = li; this.mode = mode || 'level'; this.step = EP_STEPS[li]; this.n = 0; this.right = 0; this.wrong = 0; this.done = false;
    this.lv = this.mode === 'level'; Lives.reset(this);
    const pp = this.mode === 'level' ? Partial.load('ep', li) : null;
    if (pp) Object.assign(this, { n: pp.n, right: pp.right, wrong: pp.wrong, points: pp.points, lives: pp.lives, streak: pp.streak });
    const cr = takeCarry('ep'); if (cr && this.chunk) { this.sessionN = cr.n; this.setBad = cr.bad; }
    ENG.screen = 'ep'; await this.pickSource(); this.next();
  },
  async pickSource() { // needs at least 30 s: the library, or a loaded file
    if (EngAudio.buf && EngAudio.buf.duration >= 29.5) return;
    const its = (EngAudio.lib && EngAudio.lib.items) || []; if (its.length) { const it = its[rnd(its.length)]; EngAudio.bufKey = 'lib:' + it.file; EngAudio.buf = await EngAudio.loadLib(it); EngAudio.bufName = it.name; }
  },
  next() {
    if (this.mode === 'level' && (this.n >= QUESTIONS || this.out)) { if (!this.done) this.finish(); return ENG.rerender(); }
    if (soloWait(this)) return ENG.rerender();
    if (this.chunk && (this.setPass || this.sessionN >= this.chunk)) { if (!this.done) { this.done = true; this.paused = true; markDone('ep'); Store.save(); } return ENG.rerender(); }
    const b = EngAudio.buf; const k = Math.floor(1500 / this.step);
    this.len = 500 + rnd(k + 1) * this.step; this.start0 = Math.random() * Math.max(0, b.duration - 2.2);
    this.your = 500 + Math.round(rnd(k + 1)) * this.step; this.checked = false; this.result = null; ENG.rerender();
  },
  play(ms) {
    const c = EngAudio.ctx; if (this.src) { try { this.src.stop(); } catch (e) {} }
    const s = c.createBufferSource(); s.buffer = EngAudio.buf; const g = c.createGain(); s.connect(g); g.connect(EngAudio.out);
    const t = c.currentTime + 0.03, end = t + ms / 1000; g.gain.setValueAtTime(1, t); g.gain.setValueAtTime(1, end - 0.003); g.gain.linearRampToValueAtTime(0, end); // fast fade-out (6.3)
    s.start(t, this.start0); s.stop(end + 0.01); this.src = s;
  },
  check() {
    if (this.checked) return; this.checked = true; this.result = this.your === this.len; if (this.result) this.right++; else this.wrong++; this.n++;
    // points by how far off the cut is: exact 100, falling to 0 at 100 ms
    this.lastPts = Math.max(0, Math.round(100 * (1 - Math.abs(this.your - this.len) / 100))); if (this.lv) Lives.hit(this, this.result, this.lastPts);
    this.sessionN++; if (!this.result) this.setBad++;
    if (this.mode === 'level' && !this.kept && (setClean(this.chunk, this.sessionN, this.setBad) || soloClean(this.chunk, this.sessionN, this.setBad))) { // 12 clean: unlocked now
      this.setPass = true; if (this.n < QUESTIONS) { unlockNext('ep', this.li); Partial.clear('ep', this.li); markDone('ep'); }
    }
    if (this.mode === 'level' && !this.setPass && !this.out && this.n < QUESTIONS) Partial.save('ep', this.li, { n: this.n, right: this.right, wrong: this.wrong, points: this.points, lives: this.lives, streak: this.streak });
    if (this.mode === 'free') markDone('ep'); Store.save(); ENG.rerender();
    if (this.result && autoNext()) { const n = this.n; setTimeout(() => { if (this.n === n && this.checked && ENG.screen === 'ep') this.next(); }, AUTO_MS); }
  },
  passed() { return this.setPass || (this.n >= QUESTIONS && this.right >= QUESTIONS - MAX_FAILS) || Lives.passed(this); },
  finish() {
    this.done = true; Store.p.ep = Store.p.ep || { unlocked: 0, levels: {} }; Partial.clear('ep', this.li);
    const s = Store.lv('ep', this.li); s.runs++; s.right += this.right; s.wrong += this.wrong; s.best = Math.max(s.best, this.right);
    s.bestPts = Math.max(s.bestPts || 0, this.points);
    if (this.passed() && !this.kept) unlockNext('ep', this.li);
    markDone('ep'); Store.save();
  },
  view() {
    const head = h('span', {}, h('b', {}, 'Edit points · step ' + (this.li + 1)), ' · nudge ' + this.step + ' ms');
    if (this.paused && this.setPass) return setPassView(head, this.li, EP_STEPS.length, this.chunk ? null : soloActs(this, 'ep', EP_STEPS.length, (li) => this.start(li)));
    if (this.paused) return h('div', { class: 'card' }, h('div', { class: 'bar' }, head), h('div', { class: 'big clean' }, 'Today set done'), h('div', { class: 'msg' }, 'Saved at question ' + this.n + ' of 30 · ' + this.points + ' points · ' + '♥'.repeat(Math.max(0, this.lives)) + '. It carries on from here next time.'), h('div', { class: 'ctl', style: 'justify-content:center' }, WK.nextButton()));
    if (this.done) { const ok = this.passed(), to = curLevel('ep', EP_STEPS.length); const et = Lives.endText(this);
      return h('div', { class: 'card' }, h('div', { class: 'bar' }, head), h('div', { class: 'big ' + (ok ? 'clean' : 'broken') }, et[0]), et[1] ? h('div', { class: 'msg' }, et[1]) : null,
        h('div', { class: 'ctl', style: 'justify-content:center' }, finishSet('ep', this, ok ? to : this.li, (li) => this.start(li, 'level', this.chunk)), h('button', { class: 'main', on: { click: () => this.start(this.li) } }, 'Again'), ok && to !== this.li ? h('button', { class: 'main', on: { click: () => this.start(to) } }, 'Next step →') : null, h('button', { on: { click: () => ENG.home() } }, '← Edit points'))); }
    if (!EngAudio.buf || EngAudio.buf.duration < 29.5) return h('div', { class: 'card' }, h('div', { class: 'msg' }, 'Edit points need a sound of at least 30 seconds - pick a library song or load a WAV.'), transportBar(() => this.next()), h('button', { on: { click: () => ENG.home() } }, '← Edit points'));
    const nudge = (d) => { if (this.checked) return; this.your = Math.max(500, Math.min(2000, this.your + d)); ENG.rerender(); this.play(this.your); };
    return h('div', { class: 'card' }, h('div', { class: 'bar' }, head, Lives.bar(this), this.mode === 'level' ? h('span', {}, 'fails ' + this.wrong + (this.chunk ? ' · ' + setText(this.sessionN, this.setBad) : '')) : null),
      h('div', { class: 'kv' }, 'Sound: ' + EngAudio.bufName + '. Match where clip 2 ends to where clip 1 ends - listen to the very last moment.'),
      h('div', { class: 'ab', style: 'grid-template-columns:1fr 1fr' }, h('button', { on: { click: () => this.play(this.len) } }, 'Clip 1', h('small', {}, 'reference · 1')), h('button', { on: { click: () => this.play(this.your) } }, 'Clip 2', h('small', {}, 'yours · 2'))),
      h('div', { class: 'big' }, this.your + ' ms'),
      h('div', { class: 'ctl', style: 'justify-content:center' }, h('button', { disabled: this.checked, on: { click: () => nudge(-this.step) } }, '− ' + this.step + ' ms'), h('button', { disabled: this.checked, on: { click: () => nudge(this.step) } }, '+ ' + this.step + ' ms')),
      this.checked ? h('div', { class: 'res ' + (this.result ? 'clean' : 'broken') }, (this.result ? '✓ exactly ' + this.len + ' ms' : '✗ clip 1 was ' + this.len + ' ms - yours is ' + (this.your < this.len ? 'short' : 'long') + ' by ' + Math.abs(this.len - this.your) + ' ms') + ' · ' + this.lastPts + ' points') : null,
      h('div', { class: 'ctl', style: 'margin-top:10px' }, this.checked ? h('button', { class: 'main', on: { click: () => this.next() } }, 'Next ⏎') : h('button', { class: 'main', on: { click: () => this.check() } }, 'Check answer ⏎'), h('button', { on: { click: () => { Partial.clear('ep', this.li); this.start(this.li, 'level', this.chunk); } } }, '↺ Restart'), h('button', { on: { click: () => ENG.home() } }, '← Edit points')));
  },
  key(e) { const k = e.key; if (k === '1') this.play(this.len); else if (k === '2') this.play(this.your); else if (k === 'Enter') { e.preventDefault(); if (this.done) return; this.checked ? this.next() : this.check(); } else if (k === 'ArrowLeft' && !this.checked) { this.your = Math.max(500, this.your - this.step); ENG.rerender(); this.play(this.your); } else if (k === 'ArrowRight' && !this.checked) { this.your = Math.min(2000, this.your + this.step); ENG.rerender(); this.play(this.your); } },
};

// ---------------------------------------------------------------- mid-side listening tool (Corey 3.9) - no score
const MS = {
  async open() { await EngAudio.start(); Gen.make(); ENG.screen = 'ms'; EngAudio.clearPaths(); EngAudio.sel = 'ms';
    const c = EngAudio.ctx, sp = c.createChannelSplitter(2), mg = c.createChannelMerger(2);
    const mid = c.createGain(), side = c.createGain(), sideInvR = c.createGain(); mid.gain.value = 0.5; side.gain.value = 0.5;
    // mid = (L+R)/2 to both; side = (L-R)/2 to L and -(L-R)/2 to R
    const L2M = c.createGain(), R2M = c.createGain(), L2S = c.createGain(), R2S = c.createGain(); L2M.gain.value = 1; R2M.gain.value = 1; L2S.gain.value = 1; R2S.gain.value = -1;
    EngAudio.pre.connect(sp); sp.connect(L2M, 0); sp.connect(R2M, 1); sp.connect(L2S, 0); sp.connect(R2S, 1);
    L2M.connect(mid); R2M.connect(mid); L2S.connect(side); R2S.connect(side);
    mid.connect(mg, 0, 0); mid.connect(mg, 0, 1); side.connect(mg, 0, 0); side.connect(sideInvR); sideInvR.gain.value = -1; sideInvR.connect(mg, 0, 1);
    const g = c.createGain(); mg.connect(g); g.connect(EngAudio.out);
    EngAudio.paths.ms = { g, nodes: [sp, mg, mid, side, sideInvR, L2M, R2M, L2S, R2S] }; this.mid = mid; this.side = side; this.w = this.w == null ? 50 : this.w; this.setW(this.w);
    if (!EngAudio.playing) EngAudio.play(); ENG.rerender(); },
  setW(w) { this.w = w; const s = w / 100; this.mid.gain.value = (1 - s) ; this.side.gain.value = s; if (w === 50) { this.mid.gain.value = 0.5; this.side.gain.value = 0.5; } },
  view() {
    const lab = h('b', {}, ''); const sl = h('input', { type: 'range', class: 'wide', min: 0, max: 100, value: this.w });
    const txt = () => { lab.textContent = this.w === 0 ? 'mid only (mono)' : this.w === 100 ? 'side only' : this.w === 50 ? 'normal stereo' : this.w < 50 ? 'more mid' : 'more side'; };
    sl.addEventListener('input', () => { this.setW(+sl.value); txt(); }); txt();
    return h('div', { class: 'card' }, h('div', { class: 'bar' }, h('b', {}, 'Mid-side'), h('span', {}, 'listening tool - no score')), transportBar(),
      h('div', { class: 'msg' }, 'Slide to side only to hear what hides in a mix: stereo reverb, delays, edits, layers, panned parts (Corey 3.9.2.1).'),
      h('div', { class: 'row' }, 'Width ', lab), sl, h('div', { class: 'ctl', style: 'margin-top:10px' }, h('button', { on: { click: () => { this.setW(50); ENG.rerender(); } } }, 'Normal'), h('button', { on: { click: () => ENG.home() } }, '← Space')));
  },
};

// ---------------------------------------------------------------- the rest of SoundGym's games
const GAMES2 = [
  { k: 'dbking', cat: 'Dynamics', name: 'DB King', what: 'The level changed. By how many dB?' },
  { k: 'drcomp', cat: 'Dynamics', name: 'Dr. Compressor', what: 'Which of A and B is more compressed?' },
  { k: 'compist', cat: 'Dynamics', name: 'Compressionist', what: 'Match the compressor - threshold and ratio - with your own.' },
  { k: 'balance', cat: 'Dynamics', name: 'Balance Memory', what: 'Remember the balance of 4 stems, then rebuild it with the faders.' },
  { k: 'pangirl', cat: 'Space', name: 'PanGirl', what: 'Where is the sound panned?' },
  { k: 'stereo', cat: 'Space', name: 'Stereohead', what: 'Two sounds panned apart. How wide?' },
  { k: 'delayc', cat: 'Space', name: 'Delay Control', what: 'How long is the delay?' },
  { k: 'revwiz', cat: 'Space', name: 'Reverb Wizard', what: 'Three sounds - which one has a different reverb?' },
  { k: 'revist', cat: 'Space', name: 'Reverbonist', what: 'Match the reverb - decay and mix - with your own.' },
  { k: 'distreal', cat: 'Quality', name: 'Distorted Reality', what: 'Which of A and B has more distortion?' },
];
const DB_OPTS = { easy: [-6, -3, 3, 6], normal: [-6, -3, -2, -1, 1, 2, 3, 6], hard: [-4, -3, -2, -1.5, -1, -0.5, 0.5, 1, 1.5, 2, 3, 4] };
const G2 = {
  async start(g, diff, limit) {
    await EngAudio.start(); Gen.make(); await ensureWorklet(); this.g = g; this.diff = diff || 'normal'; this.round = 0; this.points = []; this.done = false; ENG.screen = 'g2'; this.limit = limit || 0;
    if (['dbking', 'drcomp', 'compist'].includes(g.k) && (!EngAudio.bufKey || EngAudio.bufKey === 'pink')) ENG2.useSource('gen:drums');
    if (['revwiz', 'revist', 'delayc'].includes(g.k) && (!EngAudio.bufKey || EngAudio.bufKey === 'pink')) ENG2.useSource('gen:snare');
    if (g.k === 'pangirl' && EngAudio.bufKey === 'pink') ENG2.useSource('gen:snare');
    this.next();
  },
  next() {
    const c = EngAudio.ctx, g = this.g, d = this.diff; this.answered = false; this.pts = null; this.ans = null; this.ans2 = null;
    this.stopStems(); EngAudio.clearPaths(); EngAudio.sel = 'a';
    const path = (name, nodes) => EngAudio.addPath(name, nodes);
    const gainN = (db) => { const n = c.createGain(); n.gain.value = Math.pow(10, db / 20); return n; };
    const panN = (p) => { const m = c.createGain(); m.channelCount = 1; m.channelCountMode = 'explicit'; const n = c.createStereoPanner(); n.pan.value = p; return [m, n]; };
    if (g.k === 'dbking') { this.opts = DB_OPTS[d]; this.x = pick(this.opts); path('a', []); path('b', [gainN(this.x)]); }
    else if (g.k === 'drcomp') { const r = { easy: [2, 8], normal: [2, 4], hard: [2, 3] }[d]; this.more = pick(['a', 'b']);
      ['a', 'b'].forEach((k) => { const u = dynUnit('comp', { threshold: -30, ratio: this.more === k ? r[1] : r[0], attack: 2, release: 60 });
        const gA = c.createGain(); gA.gain.value = k === 'a' ? 1 : 0; EngAudio.pre.connect(u.input); u.output.connect(gA); gA.connect(EngAudio.out); EngAudio.paths[k] = { g: gA, nodes: u.nodes }; }); }
    else if (g.k === 'compist') { this.x = { th: -10 - rnd(5) * 6, ra: pick([2, 3, 4, 6, 10]) }; this.ans = { th: -20, ra: 2 };
      this.ru = dynUnit('comp', { threshold: -20, ratio: 2, attack: 5, release: 100 }); const qn = dynUnit('comp', { threshold: this.x.th, ratio: this.x.ra, attack: 5, release: 100 });
      path('bypass', []); [['a', qn], ['b', this.ru]].forEach(([k, u]) => { const gA = c.createGain(); gA.gain.value = k === 'a' ? 1 : 0; EngAudio.pre.connect(u.input); u.output.connect(gA); gA.connect(EngAudio.out); EngAudio.paths[k] = { g: gA, nodes: u.nodes }; }); EngAudio.sel = 'a'; }
    else if (g.k === 'balance') { this.x = Gen.stems.map(() => -12 + rnd(13)); this.ans = Gen.stems.map(() => -6); this.phase = 'listen'; this.startStems(this.x); }
    else if (g.k === 'pangirl') { const pos = { easy: [-1, -0.5, 0, 0.5, 1], normal: [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1], hard: [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1] }[d]; this.opts = pos; this.x = pick(pos); path('a', panN(this.x)); }
    else if (g.k === 'stereo') { this.opts = { easy: [0, 50, 100], normal: [0, 25, 50, 75, 100], hard: [0, 20, 40, 60, 80, 100] }[d]; this.x = pick(this.opts);
      // two copies of the sound, decorrelated by a short delay on one side, panned to +-width
      const w = this.x / 100; const a = panN(-w), b = panN(w), dl = c.createDelay(0.1); dl.delayTime.value = 0.013;
      const gA = c.createGain(); EngAudio.pre.connect(a[0]); a[0].connect(a[1]); a[1].connect(gA); EngAudio.pre.connect(dl); dl.connect(b[0]); b[0].connect(b[1]); b[1].connect(gA); gA.gain.value = 0.6; gA.connect(EngAudio.out);
      EngAudio.paths.a = { g: gA, nodes: [a[0], a[1], b[0], b[1], dl] }; }
    else if (g.k === 'delayc') { this.opts = { easy: [50, 100, 200, 400], normal: [25, 50, 100, 150, 200, 300, 400], hard: [20, 40, 60, 80, 100, 125, 150, 200, 250, 300] }[d]; this.x = pick(this.opts);
      const u = reverbUnit({ decay: 0.5, predelay: 0, mix: 0, delay: this.x }); const gA = c.createGain(); EngAudio.pre.connect(u.input); u.output.connect(gA); gA.connect(EngAudio.out); EngAudio.paths.a = { g: gA, nodes: u.nodes };
      EngAudio.addPath('bypass', []); EngAudio.paths.bypass.g.gain.value = 0; }
    else if (g.k === 'revwiz') { const base = { decay: pick([0.8, 1.5, 2.2]), predelay: 20, mix: 35, delay: 0 }; const diffKey = pick(['decay', 'mix']);
      const odd = Object.assign({}, base); const step = { easy: 2, normal: 1.4, hard: 1.2 }[d]; if (diffKey === 'decay') odd.decay = +(base.decay * (Math.random() < 0.5 ? step : 1 / step)).toFixed(2); else odd.mix = Math.min(90, Math.round(base.mix * (Math.random() < 0.5 ? step : 1 / step)));
      this.x = pick(['a', 'b', 'c']); ['a', 'b', 'c'].forEach((k) => { const u = reverbUnit(k === this.x ? odd : base); const gA = c.createGain(); gA.gain.value = k === 'a' ? 1 : 0; EngAudio.pre.connect(u.input); u.output.connect(gA); gA.connect(EngAudio.out); EngAudio.paths[k] = { g: gA, nodes: u.nodes }; }); }
    else if (g.k === 'revist') { this.x = { decay: pick([0.5, 0.8, 1.2, 1.6, 2.0, 2.5]), mix: pick([20, 30, 40, 50, 60, 70]) }; this.ans = { decay: 1.5, mix: 50 };
      const mk = (o) => reverbUnit({ decay: o.decay, predelay: 10, mix: o.mix, delay: 0 }); const qa = mk(this.x); this.ru = mk(this.ans);
      ['a', 'b'].forEach((k, i) => { const u = i ? this.ru : qa; const gA = c.createGain(); gA.gain.value = k === 'a' ? 1 : 0; EngAudio.pre.connect(u.input); u.output.connect(gA); gA.connect(EngAudio.out); EngAudio.paths[k] = { g: gA, nodes: u.nodes }; });
      EngAudio.addPath('bypass', []); EngAudio.paths.bypass.g.gain.value = 0; }
    else if (g.k === 'distreal') { const amt = { easy: [0, 3], normal: [0, 2], hard: [1, 2] }[d]; this.more = pick(['a', 'b']); const type = pick(['hard', 'soft']);
      ['a', 'b'].forEach((k) => { const u = matchedDist({ type, amount: k === this.more ? amt[1] : amt[0] }); const gA = c.createGain(); gA.gain.value = k === 'a' ? 1 : 0; EngAudio.pre.connect(u.input); u.output.connect(gA); gA.connect(EngAudio.out); EngAudio.paths[k] = { g: gA, nodes: u.nodes }; }); }
    // 29 Nov (his ask): hear what you fish for - DB King, PanGirl, Stereohead and Delay Control get a live 'Yours' path:
    // clicking an option puts YOUR answer on the sound (switching to it), Submit (Enter) commits. Space flips question / yours.
    this.mine = null;
    if (g.k === 'dbking') { this.rN = gainN(0); path('r', [this.rN]); }
    else if (g.k === 'pangirl') { const rp = panN(0); this.rN = rp[1]; path('r', rp); }
    else if (g.k === 'stereo') { const a = panN(0), b = panN(0), dl = c.createDelay(0.1); dl.delayTime.value = 0.013; const gR = c.createGain(); gR.gain.value = 0;
      EngAudio.pre.connect(a[0]); a[0].connect(a[1]); a[1].connect(gR); EngAudio.pre.connect(dl); dl.connect(b[0]); b[0].connect(b[1]); b[1].connect(gR); gR.connect(EngAudio.out); // same level as the question path (its 0.6 is overridden by select(), so both play at 1)
      this.rW = [a[1], b[1]]; EngAudio.paths.r = { g: gR, nodes: [a[0], a[1], b[0], b[1], dl] }; }
    else if (g.k === 'delayc') { this.ru = reverbUnit({ decay: 0.5, predelay: 0, mix: 0, delay: this.opts[0] }); const gR = c.createGain(); gR.gain.value = 0; EngAudio.pre.connect(this.ru.input); this.ru.output.connect(gR); gR.connect(EngAudio.out); EngAudio.paths.r = { g: gR, nodes: this.ru.nodes }; }
    EngAudio.select(EngAudio.sel);
    if (g.k !== 'balance' && !EngAudio.playing) EngAudio.play();
    ENG.rerender();
  },
  // Balance Memory plays its own 4 stems
  startStems(db) {
    this.stopStems(); EngAudio.stopSrc(); const c = EngAudio.ctx; const t = c.currentTime + 0.05;
    this.stemNodes = Gen.stems.map((s, i) => { const src = c.createBufferSource(); src.buffer = s.buf; src.loop = true; const g = c.createGain(); g.gain.value = Math.pow(10, db[i] / 20); src.connect(g); g.connect(EngAudio.out); src.start(t); return { src, g }; });
  },
  stopStems() { (this.stemNodes || []).forEach((n) => { try { n.src.stop(); } catch (e) {} }); this.stemNodes = null; },
  setStem(i, db) { this.ans[i] = db; if (this.stemNodes) this.stemNodes[i].g.gain.value = Math.pow(10, db / 20); },
  live() { return ['dbking', 'pangirl', 'stereo', 'delayc'].includes(this.g.k); },
  qName() { return this.g.k === 'dbking' ? 'b' : 'a'; },
  choose(o) { // put your answer on the sound
    if (this.answered) return; this.mine = o; const g = this.g;
    if (g.k === 'dbking') this.rN.gain.value = Math.pow(10, o / 20);
    else if (g.k === 'pangirl') this.rN.pan.value = o;
    else if (g.k === 'stereo') { this.rW[0].pan.value = -o / 100; this.rW[1].pan.value = o / 100; }
    else if (g.k === 'delayc') this.ru.set({ decay: 0.5, predelay: 0, mix: 0, delay: o });
    EngAudio.select('r'); ENG.rerender();
  },
  key(e) {
    if (!this.g || this.done || !this.live() || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); if (this.mine == null) return; EngAudio.select(EngAudio.sel === 'r' ? this.qName() : 'r'); ENG.rerender(); }
    else if (k === 'enter') { e.preventDefault(); if (this.answered) this.after(); else if (this.mine != null) this.submit(this.mine); }
  },
  submit(v) {
    if (this.answered || this.done) return; const g = this.g; let p = 0;
    if (g.k === 'dbking' || g.k === 'pangirl' || g.k === 'stereo' || g.k === 'delayc') { const i = this.opts.indexOf(v), j = this.opts.indexOf(this.x); p = i === j ? 100 : Math.abs(i - j) === 1 ? 50 : 0; this.ans = v; }
    else if (g.k === 'drcomp' || g.k === 'distreal' || g.k === 'revwiz') { p = v === (g.k === 'revwiz' ? this.x : this.more) ? 100 : 0; this.ans = v; }
    else if (g.k === 'compist') { const te = Math.abs(this.ans.th - this.x.th), re = Math.abs(Math.log2(this.ans.ra / this.x.ra)); p = Math.max(0, Math.round(100 - 50 * Math.min(te / 18, 1) - 50 * Math.min(re / 2, 1))); }
    else if (g.k === 'revist') { const de = Math.abs(Math.log2(this.ans.decay / this.x.decay)), me = Math.abs(this.ans.mix - this.x.mix); p = Math.max(0, Math.round(100 - 50 * Math.min(de / 1.5, 1) - 50 * Math.min(me / 40, 1))); }
    else if (g.k === 'balance') { // compare relative balance (drums as reference)
      const rel = (a) => a.map((x) => x - a[0]); const A = rel(this.ans), X = rel(this.x); const err = A.slice(1).reduce((s, x, i) => s + Math.abs(x - X[i + 1]), 0) / 3; p = Math.max(0, Math.round(100 - err * 12)); }
    this.answered = true; this.pts = p; this.points.push(p); this.round++; ENG.rerender();
    if (p === 100 && autoNext()) { const r = this.round; setTimeout(() => { if (this.round === r && this.answered && !this.done && ENG.screen === 'g2') this.after(); }, AUTO_MS); }
  },
  after() { if (this.round >= (this.limit || 10)) this.finish(); else this.next(); },
  finish() { this.done = true; this.stopStems(); const score = Math.round(this.points.reduce((a, b) => a + b, 0) / Math.max(1, this.points.length));
    const s = Store.p.eqGames[this.g.k] = Store.p.eqGames[this.g.k] || { plays: 0, best: 0, last: 0 }; s.plays++; s.best = Math.max(s.best, score); s.last = score; this.score = score; markDone('g:' + this.g.k); Store.save(); EngAudio.stopSrc(); ENG.rerender(); },
  view() {
    const g = this.g; const head = h('div', { class: 'bar' }, h('span', {}, h('b', {}, g.name), ' · ', this.diff), h('span', {}, 'Round ', h('b', {}, Math.min(this.round + (this.answered ? 0 : 1), this.limit || 10) + '/' + (this.limit || 10))));
    if (this.done) return h('div', { class: 'card' }, head, h('div', { class: 'big' }, this.score + ' / 100'), h('div', { class: 'msg' }, 'Best ' + Store.p.eqGames[g.k].best + ' / 100'),
      h('div', { class: 'ctl', style: 'justify-content:center' }, this.limit ? WK.nextButton() : null, h('button', { class: 'main', on: { click: () => this.start(g, this.diff) } }, 'Again'), h('button', { on: { click: () => { ENG2.sub2 = 'games'; ENG.home('games'); } } }, '← Games')));
    const live = this.live();
    const ab0 = (list) => h('div', { class: 'ab', style: `grid-template-columns:repeat(${list.length},1fr)` }, ...list.map(([k, t, dis]) => h('button', { class: EngAudio.sel === k ? 'on' : '', disabled: !!dis, on: { click: () => { EngAudio.select(k); ENG.rerender(); } } }, t)));
    const ab = (list) => ab0(live ? list.concat([['r', this.mine == null ? 'Yours (pick one)' : 'Yours', this.mine == null]]) : list);
    const pickRow = (opts, fmt, cur, right) => { const row = h('div', { class: 'fq' }, ...opts.map((o) => h('button', { class: ((live && !this.answered ? this.mine : cur) === o ? 'on' : '') + (this.answered && o === right ? ' ans' : ''), disabled: this.answered, on: { click: () => (live ? this.choose(o) : this.submit(o)) } }, fmt(o))));
      return live && !this.answered ? h('div', {}, row, h('div', { class: 'ctl', style: 'margin-top:10px' }, h('button', { class: 'main', disabled: this.mine == null, on: { click: () => this.submit(this.mine) } }, 'Submit ⏎'), h('span', { class: 'kv', style: 'align-self:center' }, 'click a value to hear it · Space flips question / yours'))) : row; };
    let body;
    if (g.k === 'dbking') body = h('div', {}, ab([['a', 'Original'], ['b', 'After gain']]), pickRow(this.opts, (x) => (x > 0 ? '+' : '') + x + ' dB', this.ans, this.x));
    else if (g.k === 'drcomp') body = h('div', {}, ab([['a', 'A'], ['b', 'B']]), h('div', { class: 'ctl', style: 'justify-content:center' }, ...['a', 'b'].map((k) => h('button', { class: 'main', disabled: this.answered, on: { click: () => this.submit(k) } }, k.toUpperCase() + ' is more compressed'))));
    else if (g.k === 'distreal') body = h('div', {}, ab([['a', 'A'], ['b', 'B']]), h('div', { class: 'ctl', style: 'justify-content:center' }, ...['a', 'b'].map((k) => h('button', { class: 'main', disabled: this.answered, on: { click: () => this.submit(k) } }, k.toUpperCase() + ' is more distorted'))));
    else if (g.k === 'revwiz') body = h('div', {}, ab([['a', '1'], ['b', '2'], ['c', '3']]), h('div', { class: 'ctl', style: 'justify-content:center' }, ...['a', 'b', 'c'].map((k, i) => h('button', { class: 'main', disabled: this.answered, on: { click: () => this.submit(k) } }, (i + 1) + ' is different'))));
    else if (g.k === 'pangirl') { const lab = (p) => (p === 0 ? 'C' : (p < 0 ? 'L' : 'R') + Math.round(Math.abs(p) * 100)); body = h('div', {}, ab([['a', 'Listen']]), pickRow(this.opts, lab, this.ans, this.x)); }
    else if (g.k === 'stereo') body = h('div', {}, ab([['a', 'Listen']]), pickRow(this.opts, (x) => x + '%', this.ans, this.x));
    else if (g.k === 'delayc') body = h('div', {}, ab([['bypass', 'Original'], ['a', 'With delay']]), pickRow(this.opts, (x) => x + ' ms', this.ans, this.x));
    else if (g.k === 'compist' || g.k === 'revist') {
      const isC = g.k === 'compist'; const f1 = isC ? ['th', 'Threshold', -40, 0, 1, (x) => x + ' dB'] : ['decay', 'Decay', 0.3, 3, 0.1, (x) => x + ' s']; const f2 = isC ? ['ra', 'Ratio', 1, 20, 0.5, (x) => x + ':1'] : ['mix', 'Mix', 0, 100, 1, (x) => x + '%'];
      const slider = ([k, t, mn, mx, st, fmt]) => { const lab = h('b', {}, fmt(this.ans[k])); const s = h('input', { type: 'range', class: 'wide', min: mn, max: mx, step: st, value: this.ans[k], disabled: this.answered });
        s.addEventListener('input', () => { this.ans[k] = +s.value; lab.textContent = fmt(this.ans[k]); if (isC) this.ru.set({ threshold: this.ans.th, ratio: this.ans.ra }); else this.ru.set({ decay: this.ans.decay, predelay: 10, mix: this.ans.mix, delay: 0 }); });
        return h('div', {}, h('div', { class: 'row' }, t + ' ', lab), s); };
      body = h('div', {}, ab([['bypass', 'Bypass'], ['a', 'Target'], ['b', 'Yours']]), slider(f1), slider(f2),
        this.answered ? h('div', { class: 'res' }, 'Target: ' + (isC ? this.x.th + ' dB, ' + this.x.ra + ':1' : this.x.decay + ' s, ' + this.x.mix + '%') + ' → ' + this.pts + ' points') : h('div', { class: 'ctl', style: 'margin-top:10px' }, h('button', { class: 'main', on: { click: () => this.submit() } }, 'Submit')));
    } else if (g.k === 'balance') {
      if (this.phase === 'listen') body = h('div', {}, h('div', { class: 'msg' }, 'Listen to the balance and remember it.'), h('div', { class: 'ctl', style: 'justify-content:center' }, h('button', { class: 'main', on: { click: () => { this.phase = 'build'; this.startStems(this.ans); ENG.rerender(); } } }, 'I have it - rebuild it')));
      else body = h('div', {}, ...Gen.stems.map((s, i) => { const lab = h('b', {}, this.ans[i] + ' dB'); const sl = h('input', { type: 'range', class: 'wide', min: -24, max: 0, step: 1, value: this.ans[i], disabled: this.answered });
          sl.addEventListener('input', () => { this.setStem(i, +sl.value); lab.textContent = sl.value + ' dB'; }); return h('div', {}, h('div', { class: 'row' }, s.name + ' ', lab, this.answered ? h('span', { class: 'kv' }, ' (was ' + (this.x[i] - this.x[0] + this.ans[0]) + ' dB relative)') : null), sl); }),
        h('div', { class: 'ctl', style: 'margin-top:10px' }, this.answered ? null : h('button', { on: { click: () => this.startStems(this.x) } }, 'Hear the original again'), this.answered ? null : h('button', { on: { click: () => this.startStems(this.ans) } }, 'Back to mine'), this.answered ? h('span', { class: 'res' }, this.pts + ' points') : h('button', { class: 'main', on: { click: () => this.submit() } }, 'Submit')));
    }
    if (this.answered && this.pts != null && !['compist', 'revist', 'balance'].includes(g.k)) body.append(h('div', { class: 'res' }, (this.pts === 100 ? '✓ ' : this.pts ? '~ close · ' : '✗ ') + this.pts + ' points'));
    return h('div', { class: 'card' }, head, h('div', { class: 'msg' }, g.what), g.k === 'balance' ? null : transportBar(), body,
      h('div', { class: 'ctl', style: 'margin-top:10px' }, this.answered ? h('button', { class: 'main', on: { click: () => this.after() } }, this.round >= 10 ? 'Finish' : 'Next') : null, h('button', { on: { click: () => { this.stopStems(); this.start(g, this.diff); } } }, '↺ Restart'), h('button', { on: { click: () => { this.stopStems(); ENG.home('games'); } } }, '← Games')));
  },
};

// ---------------------------------------------------------------- daily workout: every exercise, ticked when done today
const WORKOUT = [
  ['iv', 'Intervals (any 10 answers)', 'iv'], ['ct', 'Chord tones (a run)', 'ct'], ['pr', 'Progressions (a run)', 'pr'], ['dg', 'Scale degrees (a run)', 'dg'], ['ml', 'Melodies (a run)', 'dg'],
  ['eq', 'EQ path or free practice', 'en:path'], ['dc', 'Compression', 'en:dyn'], ['dx', 'Expansion', 'en:dyn'], ['rv', 'Reverb', 'en:space'], ['ds', 'Distortion', 'en:dist'], ['ep', 'Edit points', 'en:edit'], ['games', 'One game of each kind (EQ, dynamics, space, quality)', 'en:games'],
];
function todayKey() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function workoutState() {
  const day = (Store.p.days || {})[todayKey()] || {};
  const gameCats = new Set(Object.keys(day).filter((k) => k.startsWith('g:')).map((k) => { const g = k.slice(2); return (GAMES2.find((x) => x.k === g) || { cat: 'EQ' }).cat; }));
  return WORKOUT.map(([id, label, go]) => ({ id, label, go, done: id === 'games' ? gameCats.size >= 4 : id === 'iv' ? (day.iv || 0) >= 10 : !!day[id] }));
}
function streak() { const days = Store.p.days || {}; let n = 0; const d = new Date(); for (;;) { const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); const v = days[k]; if (v && Object.keys(v).length) { n++; d.setDate(d.getDate() - 1); } else break; } return n; }

// ---------------------------------------------------------------- screens
const ENG2 = {
  useSource(key) { const s = EngAudio.genSources().find((x) => x[0] === key); if (!s) return; EngAudio.bufKey = key; EngAudio.buf = s[2]; EngAudio.bufName = s[1]; EngAudio.loop = null; if (EngAudio.playing) EngAudio.play(); },
  pathList(m, mod) {
    const id = mod.id; Store.p[id] = Store.p[id] || { unlocked: 0, levels: {} }; const st = Store.p[id];
    const grid = h('div', { class: 'levels' });
    mod.levels.forEach((L, i) => { const s = st.levels[i] || {}; const locked = !isOpen(id, i);
      grid.append(h('button', { class: 'lv' + (s.passes ? ' done' : '') + (locked ? ' locked' : ''), disabled: locked, on: { click: () => { if (!locked) PQ.start(mod, L, 'level', i); } } },
        h('span', { class: 't' }, (locked ? '🔒 ' : s.passes ? '✓ ' : '') + 'Step ' + (i + 1)), h('span', { class: 's' }, lvName(mod, L)), h('span', { class: 's' }, Partial.load(id, i) ? 'in progress - question ' + (Partial.load(id, i).n + 1) + '/30' : s.runs ? (LIVES_MODS.includes(id) ? 'best ' + (s.bestPts || 0) + ' pts' : 'best ' + s.best + '/30 · ' + pct(s.right, s.wrong)) : locked ? 'locked' : 'not tried'))); });
    m.append(h('h2', {}, mod.title + ' path'), h('div', { class: 'sub' }, mod.sub + (LIVES_MODS.includes(id) ? ' To pass: 12 clean in a Today set, or at most 2 fails in 30, or 2400 points over 30 questions with a life left (exact 100, one step off 50; 3 lives, 5 in a row gives one back).' : ' To pass: 12 clean in a Today set, or 27 of 30.') + OPEN_RULE.replace('Levels', 'Steps')), grid);
  },
  freeForm(m, mod) {
    const f = this.free[mod.id] = this.free[mod.id] || { type: 'match', d: 0, test: Object.keys(mod.params).slice(0, 1) };
    const sel = (label, opts, val, set) => { const s = h('select', {}, ...opts.map(([v, t]) => h('option', { value: v, selected: String(v) === String(val) }, t))); s.addEventListener('change', () => set(s.value)); return h('label', {}, label, s); };
    const checks = h('label', {}, 'Parameters', h('div', { class: 'row' }, ...Object.entries(mod.params).map(([k, P]) => { const cb = h('input', { type: 'checkbox', checked: f.test.includes(k) }); cb.addEventListener('change', () => { f.test = Object.keys(mod.params).filter((x) => (x === k ? cb.checked : f.test.includes(x))); }); return h('span', {}, cb, ' ' + P.label); })));
    const fr = Store.p[mod.id + 'Free'] || { right: 0, wrong: 0 };
    m.append(h('h2', {}, mod.title + ' free practice'), h('div', { class: 'sub' }, 'Any combination. All time: ' + fr.right + ' right, ' + fr.wrong + ' wrong (' + pct(fr.right, fr.wrong) + ').'),
      h('div', { class: 'card' }, h('div', { class: 'grid2' }, sel('Practice type', Object.entries(PTYPE), f.type, (v) => { f.type = v; }), sel('Difficulty', [[0, 'Level 1'], [1, 'Level 2'], [2, 'Level 3']], f.d, (v) => { f.d = +v; }), checks),
        h('div', { class: 'ctl', style: 'margin-top:12px' }, h('button', { class: 'main', on: { click: () => { if (!f.test.length) return; PQ.start(mod, { type: f.type, d: f.d, test: f.test.slice() }, 'free'); } } }, '▶ Start'))));
  },
  free: {},
  seg(m, list, cur, set) { m.append(h('div', { class: 'seg' }, ...list.map(([k, t]) => h('button', { class: cur === k ? 'on' : '', on: { click: () => set(k) } }, t)))); },
  inner: { dyn: 'dc', space: 'rv', dist: 'ds' },
  render(m, sub) {
    const I = this.inner;
    if (sub === 'dyn') { this.seg(m, [['dc', 'Compression path'], ['dx', 'Expansion path'], ['dcf', 'Compression free'], ['dxf', 'Expansion free']], I.dyn, (k) => { I.dyn = k; ENG.rerender(); });
      if (I.dyn === 'dc' || I.dyn === 'dx') this.pathList(m, MODS[I.dyn]); else this.freeForm(m, MODS[I.dyn.slice(0, 2)]); }
    else if (sub === 'space') { this.seg(m, [['rv', 'Reverb path'], ['rvf', 'Reverb free'], ['ms', 'Mid-side']], I.space, (k) => { I.space = k; if (k === 'ms') MS.open(); else ENG.rerender(); });
      if (I.space === 'rv') this.pathList(m, MODS.rv); else if (I.space === 'rvf') this.freeForm(m, MODS.rv); else m.append(h('div', { class: 'sub' }, 'Mid-side listening tool'), h('button', { class: 'main', on: { click: () => MS.open() } }, 'Open'));
    }
    else if (sub === 'dist') { this.seg(m, [['ds', 'Distortion path'], ['dsf', 'Distortion free']], I.dist, (k) => { I.dist = k; ENG.rerender(); }); if (I.dist === 'ds') this.pathList(m, MODS.ds); else this.freeForm(m, MODS.ds); }
    else if (sub === 'edit') {
      Store.p.ep = Store.p.ep || { unlocked: 0, levels: {} }; const st = Store.p.ep; const grid = h('div', { class: 'levels' });
      EP_STEPS.forEach((step, i) => { const s = st.levels[i] || {}; const locked = !isOpen('ep', i);
        grid.append(h('button', { class: 'lv' + (s.passes ? ' done' : '') + (locked ? ' locked' : ''), disabled: locked, on: { click: () => { if (!locked) EP.start(i); } } }, h('span', { class: 't' }, (locked ? '🔒 ' : s.passes ? '✓ ' : '') + 'Step ' + (i + 1)), h('span', { class: 's' }, 'nudge ' + step + ' ms · clips 0.5-2 s'), h('span', { class: 's' }, Partial.load('ep', i) ? 'in progress - question ' + (Partial.load('ep', i).n + 1) + '/30' : s.runs ? 'best ' + (s.bestPts || 0) + ' pts' : locked ? 'locked' : 'not tried'))); });
      m.append(h('h2', {}, 'Edit points'), h('div', { class: 'sub' }, "Corey 6.2: clip 1 is a random 0.5-2 s excerpt; move the end of clip 2 until it cuts at exactly the same moment. From 100 ms steps down to 5 ms. Points by how close the cut is (0 at 100 ms off); pass with 2400 points and a life left. Uses a library song (any sound of 30 s or more). Keys: 1 / 2 play, ← → nudge, Enter check." + OPEN_RULE.replace('Levels', 'Steps')), grid);
    }
    else if (sub === 'games') {
      m.append(h('h2', {}, 'Games'), h('div', { class: 'sub' }, "SoundGym's games. 10 rounds, points for how close you get. No locks."));
      const card = (g, start, kindCheetah) => { const s = Store.p.eqGames[g.k]; const d = h('select', {}, ...['easy', 'normal', 'hard'].map((k) => h('option', { value: k, selected: k === 'normal' }, k)));
        return h('div', { class: 'lv' }, h('span', { class: 't' }, g.name), h('span', { class: 's' }, g.what), h('span', { class: 's' }, s ? 'best ' + s.best + (kindCheetah ? ' found' : '/100') + ' · ' + s.plays + ' plays' : 'not played'),
          h('div', { class: 'row' }, kindCheetah || g.k === 'balance' || g.k === 'compist' || g.k === 'revist' ? null : d, h('button', { class: 'main', style: 'background:var(--panel2);color:var(--accent);border:1px solid var(--accent);border-radius:8px;padding:6px 12px', on: { click: () => start(d.value) } }, 'Play'))); };
      m.append(h('div', { class: 'fam' }, 'EQ'), h('div', { class: 'levels' }, ...GAMES.map((g) => card(g, (dv) => { Game.diff = dv; ENG.startGame(g, dv); }, g.kind === 'cheetah'))));
      ['Dynamics', 'Space', 'Quality'].forEach((cat) => m.append(h('div', { class: 'fam' }, cat), h('div', { class: 'levels' }, ...GAMES2.filter((g) => g.cat === cat).map((g) => card(g, (dv) => G2.start(g, dv))))));
    }
    else if (sub === 'workout') {
      const ws = workoutState(), done = ws.filter((x) => x.done).length;
      m.append(h('h2', {}, 'Today'), h('div', { class: 'sub' }, done + ' of ' + ws.length + ' done today · streak ' + streak() + ' day' + (streak() === 1 ? '' : 's') + '. Each line ticks itself when you finish a run (or a game) of it today.'));
      m.append(h('div', { class: 'levels' }, ...ws.map((w) => h('button', { class: 'lv' + (w.done ? ' done' : ''), on: { click: () => { const [tab, s] = w.go.split(':'); if (tab === 'en') { ENG.sub = s; setTab('en'); } else setTab(tab === 'dg' ? 'dg' : tab); if (w.id === 'ml') { App.dgMode = 'mel'; render(); } } } },
        h('span', { class: 't' }, (w.done ? '✓ ' : '○ ') + w.label)))));
    }
  },
};

// ---------------------------------------------------------------- wire into the EQ screens of eng.js
(function wire() {
  const baseStart = EngAudio.start.bind(EngAudio);
  EngAudio.start = async function () { await baseStart(); Gen.make(); };
  const baseRender = ENG.render.bind(ENG);
  ENG.render = function (m) {
    if (this.screen === 'pq') return m.append(PQ.view());
    if (this.screen === 'ep') return m.append(EP.view());
    if (this.screen === 'ms') return m.append(MS.view());
    if (this.screen === 'g2') return m.append(G2.view());
    if (this.screen === 'quiz' || this.screen === 'game') return baseRender(m);
    m.append(h('div', { class: 'seg' }, ...[['path', 'EQ path'], ['free', 'EQ free'], ['dyn', 'Dynamics'], ['space', 'Space'], ['dist', 'Distortion'], ['edit', 'Edit points'], ['games', 'Games']].map(([k, t]) =>
      h('button', { class: this.sub === k ? 'on' : '', on: { click: () => { this.sub = k; this.rerender(); } } }, t))));
    if (['path', 'free'].includes(this.sub)) { const tmp = h('div'); baseRender(tmp); tmp.firstChild.remove(); [...tmp.childNodes].forEach((n) => m.append(n)); return; }
    if (this.sub === 'soon') this.sub = 'dyn';
    if (this.sub === 'workout') this.sub = 'path';
    return ENG2.render(m, this.sub);
  };
  const baseStop = ENG.stop.bind(ENG);
  ENG.stop = function () { G2.stopStems && G2.stopStems(); if (EP.src) { try { EP.src.stop(); } catch (e) {} } baseStop(); };
  document.addEventListener('keydown', (e) => { if (App.tab !== 'en') return; if (ENG.screen === 'pq' && !PQ.done) PQ.key(e); else if (ENG.screen === 'ep' && !EP.done) EP.key(e); else if (ENG.screen === 'g2') G2.key(e); });
  // the EQ games list now lives in the shared Games tab
  const baseHome = ENG.home.bind(ENG); ENG.home = function (sub) { baseHome(sub === 'games' ? 'games' : sub); };
})();
window.ENG2 = ENG2; window.EQ2 = { MODS, PQ, EP, MS, G2, GAMES2, Gen, workoutState, streak, ensureWorklet, reverbUnit, distUnit, dynNode };
