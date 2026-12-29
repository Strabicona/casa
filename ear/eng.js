// Ear - Engineering half, part 1: EQ. Built by Claude 27 Nov 2026 (his peteleco, web-apps log 27 Nov).
//  EQ path   = Corey & Benson, Audio Production and Critical Listening 3rd ed., section 2.8: the 31-step progression
//              (step 1 over the full spectrum since 4 Dec) = 31 levels; 30 questions, 27 right (90%) unlocks the next.
//  Free      = every quiz setting of Corey's module: practice type (Matching, Matching Memory, Return to Flat,
//              Return to Flat Memory, Absolute ID), octave / third-octave, 1-3 bands, gain combination, range, time limit.
//  Games     = SoundGym's EQ games, scored 0-100 per round, 10 rounds.
//  Sound     = pink noise made here, or a WAV/FLAC you pick from your PC (read in the browser, never uploaded),
//              or the library in sounds/lib (index.json) when there is one. Lossless only for EQ (Corey 2.7).
//  This half has its own output, without the music half's gentle master compressor, so nothing colours what you judge.
'use strict';

const OCT = [63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const THIRD = [63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000];
const VOWEL = { 250: 'oo', 500: 'oh', 1000: 'uh', 2000: 'eh', 4000: 'ee' }; // Corey table 2.5
const fName = (f) => (f >= 1000 ? +(f / 1000).toPrecision(3) + 'k' : String(Math.round(f))); // 3 figures: 1.32k, 11.7k
const gName = (g) => (g > 0 ? '+' : '') + g + ' dB';
const TYPES = { match: 'Matching', matchMem: 'Matching Memory', rtf: 'Return to Flat', rtfMem: 'Return to Flat Memory', abs: 'Absolute ID' };

// ---- Corey's progression (2.8.1 - 2.8.5) ----
const EQ_LEVELS = (() => {
  const L = []; let cur = { type: 'match', res: 'oct', bands: 1, gains: [12], range: [63, 16000], src: 'pink' };
  const add = (step, ch, note) => { cur = Object.assign({}, cur, ch); L.push(Object.assign({ step, note: note || '' }, cur)); };
  add('1', {}, 'pink noise'); // 4 Dec (his ask): one full-spectrum step instead of six frequency zones 1a-1f
  add('2', { src: 'music' }, 'music - load a WAV or use the library');
  add('3', { type: 'abs' }); add('4', { gains: [-12] }); add('5', { gains: [12, -12] }); add('6', { gains: [9, -9] }); add('7', { gains: [6, -6] });
  add('8', { type: 'rtf', gains: [12] }); add('9', { gains: [-12] }); add('10', { gains: [12, -12] }); add('11', { gains: [9, -9] }); add('12', { gains: [6, -6] });
  add('13', { type: 'match', bands: 2, gains: [12] }); add('14', { type: 'abs' }); add('15', { gains: [12, -12] }); add('16', { gains: [9, -9] }); add('17', { gains: [6, -6] });
  add('18', { type: 'match', bands: 3, gains: [12] }); add('19', { type: 'abs' }); add('20', { gains: [12, -12] }); add('21', { gains: [9, -9] }); add('22', { gains: [6, -6] });
  add('23', { type: 'match', res: 'third', bands: 1, gains: [12] }); add('24', { gains: [12, -12] }); add('25', { gains: [9, -9] }); add('26', { gains: [6, -6] });
  add('27', { type: 'abs', gains: [12, -12] }); add('28', { type: 'match', bands: 2, gains: [12] }); add('29', { type: 'abs' });
  add('30', { type: 'match', bands: 3 }); add('31', { type: 'abs' });
  return L;
})();
const levelLabel = (L) => `${TYPES[L.type]} · ${L.res === 'oct' ? 'octave' : '1/3 oct'} · ${L.bands} band${L.bands > 1 ? 's' : ''} · ${L.gains.map(gName).join('/')}` +
  (L.range[0] !== 63 || L.range[1] !== 16000 ? ` · ${fName(L.range[0])}-${fName(L.range[1])}` : '');
const PASS = 27;
// shared by the engineering exercises (3 Dec)
function setPassView(head, li, count, solo) { if (solo) return h('div', { class: 'card' }, h('div', { class: 'bar' }, head), soloPassCard(li, count, 'Step', solo));
  return h('div', { class: 'card' }, h('div', { class: 'bar' }, head), h('div', { class: 'big clean' }, 'Passed - ' + SET_MSG), h('div', { class: 'msg' }, opensText(li, count, 'Step')), h('div', { class: 'ctl', style: 'justify-content:center' }, WK.nextButton())); }
// 4 Dec: after 12 clean on your own, the run waits on the pass card (called at the top of next())
function soloWait(r) { if (r.mode !== 'level' || r.chunk || !r.setPass || r.kept || r.done) return false; r.done = true; r.paused = true; return true; }
const soloActs = (r, id, count, start) => { const to = curLevel(id, count);
  return { next: to !== r.li ? () => start(to) : null, keep: () => { r.paused = false; r.done = false; r.kept = true; r.next(); }, stop: () => ENG.home() }; };
// the 30-run ended in the middle of a Today set: carry the set on (a new step starts with no 12-clean chance left)
function finishSet(id, r, to, start) {
  const left = r.chunk ? r.chunk - r.sessionN : 0; if (left <= 0) return null;
  return h('button', { class: 'main', on: { click: () => { CARRY = { id, n: r.sessionN, bad: to !== r.li ? 1 : r.setBad }; start(to); } } }, 'Finish the set: ' + left + ' more →');
}
// 28 Nov (his rule for the graph levels): pass on points, with lives. 30 questions, need 2400 of 3000 points (80 on average)
// and at least one life left. 3 lives; a wrong answer costs one; every 5 right in a row gives one back.
const EQ_TARGET = 2400, EQ_LIVES = 3, EQ_STREAK_LIFE = 5, EQ_MAX_LIVES = 5; // lives cap at 5 (my choice)
// 28 Nov (his ask): a difficulty switch that narrows the "close enough" gap as you get better
// 4 Dec (his ask): [key, name, half your window in octaves (third-octave steps: half of it), Q of the question's filter]
// easy = wide boost, expert = close to a notch/spike
const EQ_DIFF = [['easy', 'Easy', 1.0, 0.9], ['normal', 'Normal', 0.65, 1.5], ['hard', 'Hard', 0.3, 4], ['expert', 'Expert', 0.12, 12]];
const eqDiff = () => EQ_DIFF.find((d) => d[0] === (Store.p.eqDiff || 'normal')) || EQ_DIFF[1];
const gapName = (oct) => { const fr = [[1, '1'], [2 / 3, '2/3'], [1 / 2, '1/2'], [1 / 3, '1/3'], [1 / 4, '1/4'], [1 / 6, '1/6'], [1 / 8, '1/8'], [1 / 12, '1/12'], [1 / 24, '1/24']]; let best = fr[0]; fr.forEach((x) => { if (Math.abs(Math.log(x[0] / oct)) < Math.abs(Math.log(best[0] / oct))) best = x; }); return best[1] + ' octave'; };
// 4 Dec (his ask): level match - the question (and your response) as loud as bypass, so only the colour of the sound tells
function matchSwitch() {
  return h('button', { class: Store.p.eqMatch ? 'on' : '', title: 'Question and your answer play as loud as bypass: judge by tone, not by volume', on: { click: () => { Store.p.eqMatch = !Store.p.eqMatch; Store.save(); EqQuiz.matchChanged(); ENG.rerender(); } } }, 'Level match ' + (Store.p.eqMatch ? 'on' : 'off'));
}
function diffPicker(onChange) {
  return h('div', { class: 'seg', style: 'margin:0' }, h('span', { class: 'kv', style: 'align-self:center;margin-right:4px' }, 'Difficulty'),
    ...EQ_DIFF.map(([k, t]) => h('button', { class: eqDiff()[0] === k ? 'on' : '', title: 'Window ±' + EQ_DIFF.find((d) => d[0] === k)[2] + ' octave, filter Q ' + EQ_DIFF.find((d) => d[0] === k)[3], on: { click: () => { Store.p.eqDiff = k; Store.save(); if (onChange) onChange(); ENG.rerender(); } } }, t)),
    h('span', { style: 'width:10px' }), matchSwitch());
}

// ---------------------------------------------------------------- the engine
const EngAudio = {
  ctx: null, out: null, srcNode: null, buf: null, bufName: '', playing: false, mono: false, level: 0.4,
  paths: {}, sel: 'bypass', pink: null, lib: null, fileBufs: {},
  async start() {
    await Audio.start(); // shares the AudioContext with the music half
    if (!this.out) {
      const c = this.ctx = Audio.ctx;
      this.out = c.createGain(); this.out.gain.value = this.level; this.out.connect(c.destination);
      this.input = c.createGain();
      this.monoNode = c.createGain(); this.monoNode.channelCount = 1; this.monoNode.channelCountMode = 'explicit'; this.monoNode.channelInterpretation = 'speakers';
      this.pre = c.createGain();
      this.input.connect(this.pre);
      this.pink = this.makePink(12);
      try { const r = await fetch('sounds/lib/index.json', { cache: 'no-store' }); if (r.ok) this.lib = await r.json(); } catch (e) {}
    }
    if (!this.buf) { this.buf = this.pink; this.bufName = 'Pink noise'; }
  },
  makePink(sec) {
    // Paul Kellet's refined pink filter on white noise; equal energy per octave (Corey 2.5.1)
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856; b4 = 0.55000 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.0168980;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    }
    const fade = Math.floor(c.sampleRate * 0.02); // short crossfade so the loop point does not click
    for (let i = 0; i < fade; i++) { const a = i / fade; d[i] = d[i] * a + d[n - fade + i] * (1 - a); }
    return b;
  },
  setMono(m) {
    this.mono = m;
    try { this.input.disconnect(); } catch (e) {}
    try { this.monoNode.disconnect(); } catch (e) {}
    if (m) { this.input.connect(this.monoNode); this.monoNode.connect(this.pre); } else this.input.connect(this.pre);
  },
  setLevel(v) { this.level = v; if (this.out) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); },
  play() {
    this.stopSrc();
    const s = this.ctx.createBufferSource(); s.buffer = this.buf; s.loop = true;
    if (this.loop) { s.loopStart = this.loop[0]; s.loopEnd = this.loop[1]; }
    s.connect(this.input); s.start(0, this.loop ? this.loop[0] : 0); this.srcNode = s; this.playing = true;
    this.retrim(); // another sound: another make-up gain
  },
  stopSrc() { if (this.srcNode) { try { this.srcNode.stop(); } catch (e) {} this.srcNode.disconnect(); } this.srcNode = null; this.playing = false; },
  toggle() { if (this.playing) this.stopSrc(); else this.play(); },
  // a path = a chain of nodes from pre to its own gain; paths are switched with short fades
  clearPaths() { this.matchOn = false; Object.values(this.paths).forEach((p) => { try { p.g.disconnect(); if (p.trim) p.trim.disconnect(); } catch (e) {} (p.nodes || []).forEach((n) => { try { n.disconnect(); } catch (e) {} }); }); this.paths = {}; },
  addPath(name, nodes) {
    const g = this.ctx.createGain(); g.gain.value = name === this.sel ? 1 : 0;
    const trim = this.ctx.createGain(); // level match
    let last = this.pre; nodes.forEach((n) => { last.connect(n); last = n; }); last.connect(trim); trim.connect(g); g.connect(this.out);
    this.paths[name] = { g, nodes, trim };
    this.setTrim(this.paths[name]);
  },
  setTrim(p) {
    if (!p.trim) return;
    const v = this.matchOn ? EqMatch.gain(this.buf, this.loop, p.nodes) : 1;
    p.trim.gain.cancelScheduledValues(this.ctx.currentTime); p.trim.gain.setValueAtTime(v, this.ctx.currentTime); p.trim.gain.value = v;
  },
  retrim() { Object.values(this.paths).forEach((p) => this.setTrim(p)); },
  select(name) {
    this.sel = name; const t = this.ctx.currentTime;
    for (const [k, p] of Object.entries(this.paths)) p.g.gain.setTargetAtTime(k === name ? 1 : 0, t, 0.012);
  },
  peq(bands) { // peaking filters, Q 2 (Corey 2.5.8)
    return bands.filter((b) => b.f && b.g).map((b) => { const f = this.ctx.createBiquadFilter(); f.type = 'peaking'; f.frequency.value = b.f; f.Q.value = b.q || 2; f.gain.value = b.g; return f; });
  },
  setBands(name, bands) { // rebuild one path's filters (the response path changes as you click)
    const p = this.paths[name]; if (!p) return;
    const pre = p.pre || [];
    p.nodes.forEach((n) => { try { n.disconnect(); } catch (e) {} });
    try { this.pre.disconnect(p.nodes[0] || p.trim); } catch (e) {}
    const nodes = pre.concat(this.peq(bands)); p.nodes = nodes;
    let last = this.pre; nodes.forEach((n) => { last.connect(n); last = n; }); last.connect(p.trim);
    this.setTrim(p);
  },
  async loadFile(file) {
    const ab = await file.arrayBuffer();
    const b = await this.ctx.decodeAudioData(ab);
    this.fileBufs[file.name] = b; return b;
  },
  async loadLib(item) {
    if (this.fileBufs['lib:' + item.file]) return this.fileBufs['lib:' + item.file];
    const r = await fetch('sounds/lib/' + item.file); const b = await this.ctx.decodeAudioData(await r.arrayBuffer());
    this.fileBufs['lib:' + item.file] = b; return b;
  },
};

// How much a set of EQ filters changes the loudness of the sound that is playing: its K-weighted (ITU-R BS.1770) average
// spectrum, measured once per sound, times the filters' response. Instant, so it can follow your window as you move it.
const EqMatch = {
  N: 4096, cache: new WeakMap(), hz: null,
  fft(re, im) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
      for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++) { const p = i + k, q = p + len / 2, vr = re[q] * cr - im[q] * ci, vi = re[q] * ci + im[q] * cr;
        re[q] = re[p] - vr; im[q] = im[p] - vi; re[p] += vr; im[p] += vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
  },
  kWeight(f, sr) { // power response of the two K filters at f
    const mag = (b, a) => { const w = 2 * Math.PI * f / sr, z = (c) => [c[0] + c[1] * Math.cos(w) + c[2] * Math.cos(2 * w), -c[1] * Math.sin(w) - c[2] * Math.sin(2 * w)]; const n = z(b), d = z(a); return (n[0] * n[0] + n[1] * n[1]) / (d[0] * d[0] + d[1] * d[1]); };
    let K = Math.tan(Math.PI * 1681.974450955533 / sr), Q = 0.7071752369554196; const Vh = Math.pow(10, 3.999843853973347 / 20), Vb = Math.pow(Vh, 0.4996667741545416); let a0 = 1 + K / Q + K * K;
    const shelf = mag([(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]);
    K = Math.tan(Math.PI * 38.13547087602444 / sr); Q = 0.5003270373238773; a0 = 1 + K / Q + K * K;
    return shelf * mag([1, -2, 1], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]);
  },
  spectrum(buf, loop) {
    const key = String(loop || ''); let c = this.cache.get(buf); if (c && c.key === key) return c.pow;
    const N = this.N, sr = buf.sampleRate, a = loop ? Math.floor(loop[0] * sr) : 0, z = loop ? Math.min(buf.length, Math.floor(loop[1] * sr)) : buf.length;
    const pow = new Float64Array(N / 2 + 1), re = new Float64Array(N), im = new Float64Array(N);
    const frames = Math.min(400, Math.max(1, Math.floor((z - a) / (N / 2))));
    for (let ch = 0; ch < buf.numberOfChannels; ch++) { const d = buf.getChannelData(ch);
      for (let fr = 0; fr < frames; fr++) { const from = a + (frames > 1 ? Math.floor((z - a - N) * fr / (frames - 1)) : 0);
        for (let i = 0; i < N; i++) { re[i] = (d[from + i] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); im[i] = 0; }
        this.fft(re, im); for (let k = 0; k <= N / 2; k++) pow[k] += re[k] * re[k] + im[k] * im[k]; } }
    for (let k = 0; k <= N / 2; k++) pow[k] *= this.kWeight(k * sr / N, sr) * (k === 0 || k === N / 2 ? 0.5 : 1);
    this.cache.set(buf, { key, pow }); return pow;
  },
  gain(buf, loop, filters) {
    if (!buf || !filters.length) return 1;
    const pow = this.spectrum(buf, loop), n = pow.length, sr = filters[0].context.sampleRate;
    if (!this.hz) { this.hz = new Float32Array(n); for (let k = 0; k < n; k++) this.hz[k] = k * buf.sampleRate / this.N; }
    const h2 = new Float64Array(n).fill(1), mag = new Float32Array(n), ph = new Float32Array(n);
    filters.forEach((f) => { f.getFrequencyResponse(this.hz, mag, ph); for (let k = 0; k < n; k++) { const m = k * buf.sampleRate / this.N < sr / 2 ? mag[k] : 1; h2[k] *= m * m; } });
    let was = 0, now = 0; for (let k = 0; k < n; k++) { was += pow[k]; now += pow[k] * h2[k]; }
    return now > 0 && was > 0 ? Math.sqrt(was / now) : 1;
  },
};

// the transport bar shared by every engineering screen: source, play/stop, mono, level
function transportBar(onChange) {
  const sel = h('select', {}, h('option', { value: 'pink' }, 'Pink noise'),
    ...(EngAudio.genSources ? EngAudio.genSources() : []).map(([k, t]) => h('option', { value: k }, t)),
    ...Object.keys(EngAudio.fileBufs).filter((k) => !k.startsWith('lib:')).map((k) => h('option', { value: 'file:' + k }, k)),
    ...(() => { const its = (EngAudio.lib && EngAudio.lib.items) || []; const gs = [...new Set(its.map((x) => x.genre || 'Library'))];
      return gs.map((g) => h('optgroup', { label: g }, ...its.filter((x) => (x.genre || 'Library') === g).map((it) => h('option', { value: 'lib:' + it.file }, it.name)))); })());
  sel.value = EngAudio.bufKey || 'pink';
  const file = h('input', { type: 'file', accept: '.wav,.flac,.aif,.aiff,audio/wav,audio/flac', class: 'hide' });
  const play = h('button', { class: EngAudio.playing ? 'on' : '' }, EngAudio.playing ? '■ Stop' : '▶ Play');
  const use = async (key, buf, name) => { if (!buf) return; EngAudio.bufKey = key; EngAudio.buf = buf; EngAudio.bufName = name; EngAudio.loop = null; if (EngAudio.playing) EngAudio.play(); if (onChange) onChange(); };
  sel.addEventListener('change', async () => {
    const v = sel.value;
    if (v === 'pink') return use('pink', EngAudio.pink, 'Pink noise');
    if (v.startsWith('gen:')) { const g = EngAudio.genSources().find((x) => x[0] === v); return use(v, g[2], g[1]); }
    if (v.startsWith('file:')) return use(v, EngAudio.fileBufs[v.slice(5)], v.slice(5));
    const it = EngAudio.lib.items.find((x) => 'lib:' + x.file === v); use(v, await EngAudio.loadLib(it), it.name);
  });
  file.addEventListener('change', async () => {
    const f = file.files[0]; if (!f) return;
    if (/\.(mp3|m4a|aac|ogg|opus)$/i.test(f.name)) { alert('Lossy files (mp3, aac, ogg) are not used for EQ training - pick a WAV or FLAC (Corey 2.7).'); return; }
    try { const b = await EngAudio.loadFile(f); await use('file:' + f.name, b, f.name); ENG.rerender(); } catch (e) { alert('Could not read that file: ' + e.message); }
  });
  play.addEventListener('click', () => { EngAudio.toggle(); play.textContent = EngAudio.playing ? '■ Stop' : '▶ Play'; play.classList.toggle('on', EngAudio.playing); });
  const mono = h('button', { class: EngAudio.mono ? 'on' : '' }, 'Mono');
  mono.addEventListener('click', () => { EngAudio.setMono(!EngAudio.mono); mono.classList.toggle('on', EngAudio.mono); });
  const lvl = h('input', { type: 'range', min: 0, max: 1, step: 0.01, value: EngAudio.level, title: 'Output level', on: { input: (e) => EngAudio.setLevel(+e.target.value) } });
  const rand = (EngAudio.lib && EngAudio.lib.items && EngAudio.lib.items.length) ? h('button', { title: 'A random song from the library', on: { click: async () => {
    const its = EngAudio.lib.items; const it = its[rnd(its.length)]; sel.value = 'lib:' + it.file; await use('lib:' + it.file, await EngAudio.loadLib(it), it.name); ENG.rerender(); } } }, '🎲 Song') : null;
  return h('div', { class: 'tr' }, play, sel, rand, h('button', { on: { click: () => file.click() } }, 'Load WAV…'), file, mono, h('span', { class: 'kv' }, 'level'), lvl);
}

// ---------------------------------------------------------------- the Corey EQ quiz (levels and free practice)
const EqQuiz = {
  // cfg: {type,res,bands,gains,range,time}; mode: 'level' (index) or 'free'
  start(cfg, mode, li, chunk) {
    this.cfg = cfg; this.mode = mode; this.li = li; this.n = 0; this.right = 0; this.wrong = 0; this.done = false;
    this.points = 0; this.lives = EQ_LIVES; this.streak = 0; this.out = false;
    this.diffK = eqDiff(); // a level run keeps the difficulty it started with
    this.matchK = !!Store.p.eqMatch; // and its level match
    this.chunk = chunk || 0; this.sessionN = 0; this.paused = false; this.setBad = 0; this.setPass = false; this.kept = false;
    const pp = mode === 'level' ? Partial.load('eq', li) : null; // carry on a saved run (Today or the level list)
    if (pp) { Object.assign(this, { n: pp.n, right: pp.right, wrong: pp.wrong, points: pp.points, lives: pp.lives, streak: pp.streak }); this.diffK = EQ_DIFF.find((d) => d[0] === pp.diff) || this.diffK; this.matchK = !!pp.match; }
    const cr = takeCarry('eq'); if (cr && this.chunk) { this.sessionN = cr.n; this.setBad = cr.bad; }
    this.next();
  },
  freqs() { const all = this.cfg.res === 'oct' ? OCT : THIRD; return all.filter((f) => f >= this.cfg.range[0] && f <= this.cfg.range[1]); },
  next() {
    if (this.mode === 'level' && (this.n >= QUESTIONS || this.out)) { if (!this.done) { this.finishLevel(); Store.save(); } EngAudio.stopSrc(); return ENG.rerender(); }
    if (soloWait(this)) { EngAudio.stopSrc(); return ENG.rerender(); }
    if (this.chunk && (this.setPass || this.sessionN >= this.chunk)) { if (!this.done) { this.done = true; this.paused = true; markDone('eq'); Store.save(); } EngAudio.stopSrc(); return ENG.rerender(); }
    // 29 Nov (his idea): the hunt - the boosted/cut frequency is any frequency in the step's range (not a fixed list),
    // its Q narrows with difficulty, and your answer is a window of the same width that you slide over the whole spectrum.
    const c = this.cfg; const sep = c.res === 'oct' ? 1 : 2 / 3; const [lo, hi] = c.range; const Q = this.qOf();
    const nice = (f) => (f >= 1000 ? Math.round(f / 10) * 10 : Math.round(f));
    let fsel;
    for (let tries = 0; tries < 400; tries++) {
      fsel = []; for (let k = 0; k < c.bands; k++) fsel.push(nice(lo * Math.pow(hi / lo, Math.random())));
      fsel.sort((a, b) => a - b);
      if (fsel.every((v, k) => k === 0 || Math.log2(v / fsel[k - 1]) >= sep)) break;
    }
    this.q = fsel.map((f) => ({ f, g: pick(c.gains), q: Q }));
    // your bands start flat (0 dB = off), spread across the allowed range; drag them on the graph
    this.resp = this.q.map((_, i) => ({ f: Math.round(lo * Math.pow(hi / lo, (i + 1) / (this.q.length + 1))), g: 0, q: Q }));
    this.points = this.points || 0; this.det = null;
    this.checked = false; this.result = null; this.heardQ = false; this.lockQ = false; this.lockB = false;
    this.started = Date.now();
    const rtf = c.type === 'rtf' || c.type === 'rtfMem';
    EngAudio.clearPaths();
    EngAudio.matchOn = this.matched();
    EngAudio.sel = c.type === 'abs' ? 'question' : 'bypass';
    EngAudio.addPath('bypass', []);
    EngAudio.addPath('question', EngAudio.peq(this.q));
    // Return to Flat: your EQ sits after the question's EQ, and the goal is to sound like bypass again
    const qCopy = rtf ? EngAudio.peq(this.q) : [];
    EngAudio.addPath('response', qCopy); EngAudio.paths.response.pre = qCopy;
    this.syncResponse();
    if (!EngAudio.playing) EngAudio.play();
    clearInterval(this.timer);
    if (c.time) this.timer = setInterval(() => { const left = c.time - (Date.now() - this.started) / 1000; const el = $('#eqclock'); if (el) el.textContent = Math.max(0, Math.ceil(left)) + ' s'; if (left <= 0 && !this.checked) this.check(); }, 250);
    ENG.rerender();
  },
  gainChoices() { const rtf = this.cfg.type === 'rtf' || this.cfg.type === 'rtfMem'; return this.cfg.gains.map((g) => (rtf ? -g : g)); },
  syncResponse() {
    const gs = this.gainChoices();
    EngAudio.setBands('response', this.resp.map((b) => ({ f: b.f, g: b.g || 0, q: b.q })));
  },
  can(name) {
    const t = this.cfg.type;
    if (this.checked) return true;
    if (t === 'match') return true;
    if (t === 'matchMem') return name === 'question' ? !this.lockQ : true;
    if (t === 'rtf') return name !== 'question';
    if (t === 'rtfMem') return name === 'bypass' ? !this.lockB : name === 'response';
    if (t === 'abs') return name !== 'response';
    return true;
  },
  listen(name) {
    if (!this.can(name)) return;
    const t = this.cfg.type;
    if (t === 'matchMem') { if (name === 'question') this.heardQ = true; else if (this.heardQ) this.lockQ = true; }
    if (t === 'rtfMem' && name === 'response') this.lockB = true;
    EngAudio.select(name); ENG.rerender();
  },
  spaceToggle() { // Corey 2.5.11
    const t = this.cfg.type, s = EngAudio.sel;
    if (this.checked) return this.listen(s === 'question' ? 'response' : 'question');
    if (t === 'match') return this.listen(s === 'question' ? 'response' : 'question');
    if (t === 'matchMem') { const order = this.lockQ ? ['bypass', 'response'] : ['response', 'question']; return this.listen(s === order[0] ? order[1] : order[0]); }
    if (t === 'rtf' || t === 'rtfMem') return this.listen(s === 'response' ? (this.can('bypass') ? 'bypass' : 'response') : 'response');
    if (t === 'abs') return this.listen(s === 'question' ? 'bypass' : 'question');
  },
  setFreq(bi, f) { // keyboard 1-9 / 0
    if (this.checked) return; const b = this.resp[bi]; const gs = this.gainChoices();
    b.parked = f != null; if (f == null) b.g = 0; else { b.f = f; if (!b.g) b.g = gs.length === 1 ? gs[0] : Math.min(...gs); }
    this.setBand(bi, b.f, b.g);
  },
  // from the graph while dragging: no full redraw, only the sound and the graph change
  setBand(bi, f, g) {
    if (this.checked) return; const b = this.resp[bi]; b.f = f; b.g = g; this.syncResponse();
    if (this.cfg.type !== 'abs' && EngAudio.sel !== 'response' && this.can('response')) this.listen('response');
    const r = document.getElementById('eqread'); if (r) r.textContent = this.readout();
  },
  // the window following the mouse: moves the sound of "Your response" but never switches what you are listening to
  hoverBand(bi, f, g) {
    if (this.checked) return; const b = this.resp[bi]; if (b.f === f && b.g === g) return; b.f = f; b.g = g; this.syncResponse();
    const r = document.getElementById('eqread'); if (r) r.textContent = this.readout();
  },
  readout() { return this.resp.map((b, i) => 'Band ' + (i + 1) + ': ' + (b.g ? fName(b.f) + ' Hz ' + gName(b.g) : 'off')).join('   ·   ') + '   ·   the closer to the window centre, the more points'; },
  dk() { return this.mode === 'level' && this.diffK ? this.diffK : eqDiff(); },
  matched() { return this.mode === 'level' ? !!this.matchK : !!Store.p.eqMatch; },
  matchChanged() { if (this.mode === 'free' && ENG.screen === 'quiz') { EngAudio.matchOn = this.matched(); EngAudio.retrim(); } },
  tol() { return this.dk()[2] * (this.cfg.res === 'oct' ? 1 : 0.5); }, // half the width of your window, in octaves
  qOf() { return this.dk()[3]; },
  setGain(bi, g) { if (this.checked) return; this.resp[bi].g = g; if (!this.resp[bi].f) return ENG.rerender(); this.syncResponse(); ENG.rerender(); },
  check() {
    if (this.checked) return;
    clearInterval(this.timer);
    const rtf = this.cfg.type === 'rtf' || this.cfg.type === 'rtfMem';
    // close enough counts: within 1/3 octave (octave levels) or 1/6 octave (third-octave levels), gain exact
    const m = EqScore.match(this.resp, this.q, this.tol(), (rg, qg) => rg === (rtf ? -qg : qg), EqScore.windowPts);
    const ok = m.ok; this.checked = true; this.result = ok; this.det = m; this.lastPts = m.pts; this.points += m.pts;
    if (this.mode === 'level') {
      if (ok) { this.streak++; if (this.streak % EQ_STREAK_LIFE === 0 && this.lives < EQ_MAX_LIVES) { this.lives++; this.lifeGain = Date.now(); } }
      else { this.streak = 0; this.lives--; if (this.lives <= 0) this.out = true; }
    }
    EqGraph.popPoints((ok ? '✓ +' : '+') + m.pts + (this.mode === 'level' && ok && this.lifeGain && Date.now() - this.lifeGain < 50 ? '  +1 ♥' : ''), ok);
    if (ok) this.right++; else this.wrong++;
    this.n++;
    // per-frequency record (octave frequencies only, single-band questions, to keep it readable)
    if (this.q.length === 1) { const k = OCT.reduce((a, f) => (Math.abs(Math.log2(f / this.q[0].f)) < Math.abs(Math.log2(a / this.q[0].f)) ? f : a)); const r = Store.p.eqFreq[k] = Store.p.eqFreq[k] || [0, 0]; const hit = m.ok; r[hit ? 0 : 1]++; }
    if (this.mode === 'free') { if (ok) Store.p.eqFree.right++; else Store.p.eqFree.wrong++; markDone('eq'); }
    this.sessionN++; if (!ok) this.setBad++;
    if (this.mode === 'level' && !this.kept && (setClean(this.chunk, this.sessionN, this.setBad) || soloClean(this.chunk, this.sessionN, this.setBad))) { // 12 clean: unlocked now
      this.setPass = true; if (this.n < QUESTIONS) { unlockNext('eq', this.li); this.keepDiff(); Partial.clear('eq', this.li); markDone('eq'); }
    }
    if (this.mode === 'level' && !this.setPass && !this.out && this.n < QUESTIONS) Partial.save('eq', this.li, { n: this.n, right: this.right, wrong: this.wrong, points: this.points, lives: this.lives, streak: this.streak, diff: this.dk()[0], match: this.matched() });
    Store.save();
    ENG.rerender();
    if (ok && autoNext()) { const q = this.q; setTimeout(() => { if (this.q === q && this.checked && ENG.screen === 'quiz') this.next(); }, AUTO_MS); }
  },
  passed() { return this.setPass || (this.n >= QUESTIONS && (this.right >= QUESTIONS - MAX_FAILS || (!this.out && this.points >= EQ_TARGET))); },
  keepDiff() { const s = Store.lv('eq', this.li); const r = EQ_DIFF.findIndex((d) => d[0] === this.dk()[0]); s.bestDiff = Math.max(s.bestDiff == null ? -1 : s.bestDiff, r);
    if (this.matched()) s.matchDiff = Math.max(s.matchDiff == null ? -1 : s.matchDiff, r); },
  finishLevel() {
    this.done = true;
    const s = Store.lv('eq', this.li); s.runs++; s.right += this.right; s.wrong += this.wrong; s.best = Math.max(s.best, this.right);
    markDone('eq');
    Partial.clear('eq', this.li);
    s.bestPts = Math.max(s.bestPts || 0, this.points);
    if (this.passed() && !this.kept) { this.keepDiff(); unlockNext('eq', this.li); }
  },
  key(e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    const k = e.key.toLowerCase();
    if (k === ' ') { e.preventDefault(); this.spaceToggle(); }
    else if (k === 'w') this.listen('bypass'); else if (k === 'e') this.listen('question'); else if (k === 'r') this.listen('response');
    else if (k === 'enter') { e.preventDefault(); if (this.done) return; if (this.checked) this.next(); else this.check(); }
    else if (k === 'escape') { EngAudio.toggle(); ENG.rerender(); }
    else if (/^[0-9]$/.test(k)) { const f = k === '0' ? null : OCT[+k - 1]; this.setFreq(0, f); } // jump your window to an octave centre
  },
  view() {
    const c = this.cfg, rtf = c.type === 'rtf' || c.type === 'rtfMem';
    const head = this.mode === 'level'
      ? h('span', {}, h('b', {}, 'EQ step ' + EQ_LEVELS[this.li].step), ' · ', levelLabel(c))
      : h('span', {}, h('b', {}, 'Free practice'), ' · ', levelLabel(c));
    const score = this.mode === 'level'
      ? h('span', {}, 'Question ', h('b', {}, Math.min(this.n + (this.checked ? 0 : 1), QUESTIONS) + '/30'), ' · ', h('span', { class: 'hearts' + (this.lifeGain && Date.now() - this.lifeGain < 1500 ? ' gain' : '') }, '♥'.repeat(Math.max(0, this.lives)) || '–'),
          ' · streak ', h('b', {}, this.streak % EQ_STREAK_LIFE + '/' + EQ_STREAK_LIFE), ' · fails ', h('b', {}, this.wrong), this.wrong > MAX_FAILS ? ' (points rule only)' : '', this.chunk ? ' · ' + setText(this.sessionN, this.setBad) : '')
      : h('span', {}, 'right ', h('b', {}, this.right), ' · wrong ', h('b', {}, this.wrong), ' · ', pct(this.right, this.wrong));
    if (this.paused && this.setPass) return setPassView(head, this.li, EQ_LEVELS.length, this.chunk ? null : soloActs(this, 'eq', EQ_LEVELS.length, (li) => ENG.startLevel(li)));
    if (this.paused) return h('div', { class: 'card' }, h('div', { class: 'bar' }, head), h('div', { class: 'big clean' }, 'Today set done'), h('div', { class: 'msg' }, 'Saved at question ' + this.n + ' of 30 · ' + this.points + ' points · ' + '♥'.repeat(Math.max(0, this.lives)) + '. It carries on from here next time.'), h('div', { class: 'ctl', style: 'justify-content:center' }, WK.nextButton()));
    if (this.done) {
      const ok = this.passed(), to = curLevel('eq', EQ_LEVELS.length);
      return h('div', { class: 'card' }, h('div', { class: 'bar' }, head),
        h('div', { class: 'big ' + (ok ? 'clean' : 'broken') }, (ok ? 'Passed - ' : this.out ? 'Out of lives - ' : 'Not yet - ') + this.points + ' points'),
        h('div', { class: 'msg' }, ok ? opensText(this.li, EQ_LEVELS.length, 'Step') : this.out ? 'All lives gone after question ' + this.n + '. ' + EQ_TARGET + ' points over 30 questions passes the step.' : 'You needed ' + EQ_TARGET + ' points (80 on average) - ' + (EQ_TARGET - this.points) + ' short.'),
        h('div', { class: 'msg' }, this.right + ' right, ' + this.wrong + ' wrong'),
        h('div', { class: 'ctl', style: 'justify-content:center' },
          finishSet('eq', this, ok ? to : this.li, (li) => ENG.startLevel(li, this.chunk)),
          h('button', { class: 'main', on: { click: () => ENG.startLevel(this.li) } }, 'Again'),
          ok && to !== this.li ? h('button', { class: 'main', on: { click: () => ENG.startLevel(to) } }, 'Next step →') : null,
          h('button', { on: { click: () => ENG.home() } }, '← EQ')));
    }
    const abBtn = (name, label, sub) => h('button', { class: EngAudio.sel === name ? 'on' : '', disabled: !this.can(name), on: { click: () => this.listen(name) } }, label, h('small', {}, sub));
    const ab = h('div', { class: 'ab' }, abBtn('bypass', 'Bypass', 'W · flat'), abBtn('question', 'Question', 'E'), abBtn('response', 'Your response', 'R' + (rtf ? ' · after the question' : '')));
    const fs = this.freqs(), gs = this.gainChoices();
    const graphBox = h('div', { class: 'eqbox' });
    EqGraph.mount(graphBox, { bands: this.resp, range: [20, 20000], window: this.tol(), gainSnap: gs, locked: this.checked, onChange: (i, f, g) => this.setBand(i, f, g), follow: true, onHover: (i, f, g) => this.hoverBand(i, f, g),
      reveal: this.checked ? { bands: this.q.map((b) => ({ f: b.f, g: rtf ? -b.g : b.g, q: b.q })), tol: this.tol() } : null,
      label: (rtf ? 'Undo it' : 'Move your window onto it') + (matchMedia('(pointer: fine)').matches ? ' · click parks, click again picks up' : ' · drag') + ' · ' + gs.map(gName).join(' / ') + ' · window ±' + +this.tol().toFixed(2) + ' octave (' + this.dk()[1].toLowerCase() + ')' });
    const bandsOld = this.resp.map((b, bi) => {
      const fq = h('div', { class: 'fq' },
        h('button', { class: b.f == null ? 'on' : '', disabled: this.checked, on: { click: () => this.setFreq(bi, null) } }, 'off'),
        ...fs.map((f) => h('button', {
          class: (b.f === f ? 'on' : '') + (this.checked && this.q.some((x) => x.f === f) ? ' ans' : ''), disabled: this.checked,
          on: { click: () => this.setFreq(bi, f) } }, fName(f), ENG.vowels && VOWEL[f] ? h('small', {}, VOWEL[f]) : null)));
      const gn = gs.length > 1 ? h('div', { class: 'gn' }, ...gs.slice().sort((x, y) => x - y).map((g) => h('button', { class: b.g === g ? 'on' : '', disabled: this.checked, on: { click: () => this.setGain(bi, g) } }, gName(g)))) : null;
      return h('div', { class: 'band' }, h('div', { class: 'lab' }, 'Band ' + (bi + 1) + (gs.length === 1 ? ' · ' + gName(gs[0]) : '')), fq, gn);
    });
    const res = this.checked ? h('div', { class: 'res ' + (this.result ? 'clean' : 'broken') },
      (this.result ? '✓ right - ' : '✗ it was ') + this.q.map((b) => fName(b.f) + ' Hz ' + gName(b.g)).join(', ') + (this.det && this.det.det ? ' · you were ' + this.det.det.map((d) => d.e == null ? '-' : (d.e < 0.05 ? 'spot on' : (Math.round(d.e * 100) / 100) + ' oct off')).join(', ') : '') + (rtf ? ' (undo with the opposite gain)' : '') + ' · ' + this.lastPts + ' points') : h('div', { class: 'msg' }, {
      match: 'Set your response until it sounds like the question.', matchMem: 'Once you leave the question, it is gone until the next one.',
      rtf: 'Undo the question: make your response sound like bypass.', rtfMem: 'Remember bypass - once you go to your response, bypass is gone.', abs: 'Only bypass and question - name the EQ.' }[c.type]);
    return h('div', { class: 'card' },
      h('div', { class: 'bar' }, head, score, c.time ? h('b', { id: 'eqclock' }, c.time + ' s') : null),
      transportBar(), this.mode === 'level' ? h('div', { class: 'kv' }, 'Difficulty: ' + this.dk()[1] + ' · level match ' + (this.matched() ? 'on' : 'off') + ' - change them on the EQ path page before a run') : diffPicker(), ab, graphBox, h('div', { class: 'kv', id: 'eqread', style: 'text-align:center;margin:6px 0' }, this.readout()),
      ENG.vowels ? h('div', { class: 'kv', style: 'text-align:center' }, 'Vowels (Corey 2.5): 250 oo · 500 oh · 1k uh · 2k eh · 4k ee') : null, res,
      h('div', { class: 'ctl' },
        this.checked ? h('button', { class: 'main', on: { click: () => this.next() } }, this.mode === 'level' && this.n >= QUESTIONS ? 'Finish ⏎' : 'Next ⏎') : h('button', { class: 'main', on: { click: () => this.check() } }, 'Check answer ⏎'),
        h('button', { class: ENG.vowels ? 'on' : '', on: { click: () => { ENG.vowels = !ENG.vowels; ENG.rerender(); } } }, 'Vowel hints'),
        h('button', { title: 'Start again from question 1', on: { click: () => { clearInterval(this.timer); if (this.mode === 'level') { Partial.clear('eq', this.li); ENG.startLevel(this.li, this.chunk); } else ENG.startFree(); } } }, '↺ Restart'),
        h('button', { on: { click: () => ENG.home() } }, '← EQ')),
      h('div', { class: 'kv', style: 'margin-top:8px' }, 'Mouse: move, click to park, Enter to answer · Keys: Space switch · W bypass · E question · R response · 1-9 jump to an octave centre, 0 off · Enter check/next · Esc sound on/off'));
  },
};

// ---------------------------------------------------------------- SoundGym-style EQ games (10 rounds, 0-100 each)
const logPos = (f, lo = 20, hi = 20000) => Math.log(f / lo) / Math.log(hi / lo);
const posLog = (p, lo = 20, hi = 20000) => lo * Math.pow(hi / lo, p);
const octErr = (a, b) => Math.abs(Math.log2(a / b));
const SPAN = { easy: 1.5, normal: 1, hard: 0.5 }; // octaves at which points reach 0, by game difficulty
const freqPoints = (a, b, diff) => Math.max(0, Math.round(100 * (1 - octErr(a, b) / (SPAN[diff] || 1))));
const DIFF = { easy: { g: 12, q: 1.4 }, normal: { g: 9, q: 2 }, hard: { g: 6, q: 3 } };
const GAMES = [
  { k: 'peak', name: 'Peak Master', what: 'A boost somewhere. Find its frequency.', kind: 'slider', lo: 60, hi: 12000, sign: 1 },
  { k: 'cut', name: 'Kit Cut', what: 'A cut somewhere. Find its frequency.', kind: 'slider', lo: 60, hi: 12000, sign: -1 },
  { k: 'bass', name: 'Bass Detective', what: 'A boost between 50 and 400 Hz. Find it.', kind: 'slider', lo: 50, hi: 400, sign: 1 },
  { k: 'cheetah', name: 'EQ Cheetah', what: '+12 dB at an octave frequency. As many as you can in 60 seconds.', kind: 'cheetah' },
  { k: 'feedback', name: 'Feedback Eliminator', what: 'A ringing tone sits in the sound. Find its frequency to notch it out.', kind: 'slider', lo: 150, hi: 8000, tone: true },
  { k: 'filter', name: 'Filter Expert', what: 'Which kind of filter was applied?', kind: 'filter' },
  { k: 'knight', name: 'EQ Knight', what: 'Which of A and B has the EQ shown?', kind: 'knight' },
  { k: 'mirror', name: 'EQ Mirror', what: 'Match the boost or cut with your own EQ - frequency and gain.', kind: 'mirror' },
  { k: 'sonar', name: 'Sonar Beast', what: 'A band of noise somewhere in the stereo field. Find where, and which octave.', kind: 'sonar' },
];
const FILTERS = [['lowpass', 'Low-pass'], ['highpass', 'High-pass'], ['lowshelf', 'Low shelf +'], ['highshelf', 'High shelf +'], ['peakUp', 'Bell boost'], ['peakDown', 'Bell cut'], ['notch', 'Notch'], ['bandpass', 'Band-pass']];

const Game = {
  start(g, diff, limit) {
    this.g = g; this.diff = diff || this.diff || 'normal'; this.round = 0; this.points = []; this.done = false; this.limit = limit || 0;
    if (g.kind === 'cheetah') { this.count = 0; this.ends = Date.now() + (this.limit ? 45000 : 60000); clearInterval(this.timer);
      this.timer = setInterval(() => { const el = $('#gclock'); const left = Math.ceil((this.ends - Date.now()) / 1000); if (el) el.textContent = Math.max(0, left) + ' s'; if (left <= 0) this.finish(); }, 250); }
    this.next();
  },
  next() {
    if (this.osc) { try { this.osc.stop(); } catch (e) {} this.osc = null; this.oscG = null; }
    this.gband = null;
    const g = this.g, d = DIFF[this.diff]; this.answered = false; this.ans = null; this.ans2 = null; this.pts = null;
    EngAudio.clearPaths(); EngAudio.sel = 'question';
    const mk = (type, f, gain, q) => { const n = EngAudio.ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; if (gain != null) n.gain.value = gain; return n; };
    if (g.kind === 'slider') {
      this.f = Math.round(posLog(Math.random(), g.lo, g.hi));
      EngAudio.addPath('bypass', []);
      if (g.tone) {
        // 28 Nov (his ask): your notch is live - the sound + the ringing tone go through a cut at the frequency you are
        // dragging, so you HEAR the tone vanish when you land on it
        const sum = EngAudio.ctx.createGain(); this.cut = mk('peaking', 1000, 0, 4);
        EngAudio.addPath('question', [sum, this.cut]);
        this.osc = EngAudio.ctx.createOscillator(); this.osc.frequency.value = this.f; const og = EngAudio.ctx.createGain(); og.gain.value = { easy: 0.08, normal: 0.05, hard: 0.03 }[this.diff];
        this.osc.connect(og); og.connect(sum); this.osc.start(); this.oscG = og; EngAudio.paths.question.nodes.push(og);
      } else {
        EngAudio.addPath('question', [mk('peaking', this.f, g.sign * d.g, d.q)]);
        // 29 Nov (his idea): your EQ is live too - the same boost/cut at the frequency you are dragging, so you can
        // A/B it against the question and match it by ear
        this.ans = Math.round(posLog(0.5, g.lo, g.hi));
        EngAudio.addPath('response', [mk('peaking', this.ans, g.sign * d.g, d.q)]);
      }
    } else if (g.kind === 'cheetah') {
      this.f = pick(OCT); EngAudio.addPath('bypass', []); EngAudio.addPath('question', [mk('peaking', this.f, 12, 2)]);
    } else if (g.kind === 'filter') {
      this.t = pick(FILTERS)[0]; this.f = pick([250, 500, 1000, 2000, 4000]);
      const n = { lowpass: () => mk('lowpass', this.f * 2, null, 0.7), highpass: () => mk('highpass', this.f / 2, null, 0.7), lowshelf: () => mk('lowshelf', this.f, d.g, 0.7), highshelf: () => mk('highshelf', this.f, d.g, 0.7),
        peakUp: () => mk('peaking', this.f, d.g, 1.4), peakDown: () => mk('peaking', this.f, -d.g, 1.4), notch: () => mk('notch', this.f, null, 2), bandpass: () => mk('bandpass', this.f, null, 0.8) }[this.t]();
      EngAudio.addPath('bypass', []); EngAudio.addPath('question', [n]);
      // 29 Nov: on Easy you may try each filter type on the same sound before answering (his ask, easy only)
      this.mkFilter = (t) => ({ lowpass: () => mk('lowpass', this.f * 2, null, 0.7), highpass: () => mk('highpass', this.f / 2, null, 0.7), lowshelf: () => mk('lowshelf', this.f, d.g, 0.7), highshelf: () => mk('highshelf', this.f, d.g, 0.7),
        peakUp: () => mk('peaking', this.f, d.g, 1.4), peakDown: () => mk('peaking', this.f, -d.g, 1.4), notch: () => mk('notch', this.f, null, 2), bandpass: () => mk('bandpass', this.f, null, 0.8) }[t]());
      this.tried = null;
    } else if (g.kind === 'knight') {
      this.f = pick(OCT.slice(1, 8)); this.gain = pick([d.g, -d.g]);
      const off = this.diff === 'hard' ? pick([0.5, 2]) : pick([0.5, 2]); const other = Math.random() < 0.5 ? { f: this.f * off, g: this.gain } : { f: this.f, g: -this.gain };
      this.correct = pick(['a', 'b']);
      const A = this.correct === 'a' ? { f: this.f, g: this.gain } : other, B = this.correct === 'b' ? { f: this.f, g: this.gain } : other;
      EngAudio.addPath('bypass', []); EngAudio.addPath('a', [mk('peaking', A.f, A.g, 2)]); EngAudio.addPath('b', [mk('peaking', B.f, B.g, 2)]); EngAudio.sel = 'a'; EngAudio.select('a');
    } else if (g.kind === 'mirror') {
      this.f = Math.round(posLog(Math.random(), 80, 10000)); this.gain = pick([1, -1]) * (3 + rnd(4) * 3);
      this.ans = 1000; this.ans2 = 0;
      EngAudio.addPath('bypass', []); EngAudio.addPath('question', [mk('peaking', this.f, this.gain, 2)]); EngAudio.addPath('response', [mk('peaking', 1000, 0, 2)]);
    } else if (g.kind === 'sonar') {
      this.f = pick(OCT.slice(1, 8)); this.pan = pick([-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1]);
      const p = EngAudio.ctx.createStereoPanner(); p.pan.value = this.pan;
      const mono = EngAudio.ctx.createGain(); mono.channelCount = 1; mono.channelCountMode = 'explicit';
      EngAudio.addPath('question', [mono, mk('bandpass', this.f, null, { easy: 2, normal: 3, hard: 4 }[this.diff]), p]);
    }
    EngAudio.select(EngAudio.sel);
    if (!EngAudio.playing) EngAudio.play();
    ENG.rerender();
  },
  submit(v) {
    const g = this.g; if (this.answered || this.done) return;
    let p = 0;
    if (g.kind === 'slider') { p = freqPoints(v, this.f, this.diff); EqGraph.popPoints('+' + p, p >= 67); if (g.tone && p > 0 && this.oscG) this.oscG.gain.setTargetAtTime(0, EngAudio.ctx.currentTime, 0.05); }
    else if (g.kind === 'cheetah') { if (v === this.f) { this.count++; return this.next(); } this.wrongFlash = v; return ENG.rerender(); }
    else if (g.kind === 'filter') p = v === this.t ? 100 : 0;
    else if (g.kind === 'knight') p = v === this.correct ? 100 : 0;
    else if (g.kind === 'mirror') { const sp = SPAN[this.diff] || 1; p = Math.max(0, Math.round(100 - 60 * Math.min(octErr(this.ans, this.f) / sp, 1) - 40 * Math.min(Math.abs(this.ans2 - this.gain) / (12 * sp), 1))); EqGraph.popPoints('+' + p, p >= 67); }
    else if (g.kind === 'sonar') { const pp = Math.abs(v.pan - this.pan) < 0.01 ? 50 : Math.abs(v.pan - this.pan) < 0.34 ? 25 : 0; const fp = v.f === this.f ? 50 : octErr(v.f, this.f) <= 1 ? 20 : 0; p = pp + fp; }
    this.answered = true; this.pts = p; this.points.push(p); this.round++;
    ENG.rerender();
    if (p === 100 && autoNext()) { const r = this.round; setTimeout(() => { if (this.round === r && this.answered && !this.done && ENG.screen === 'game') this.after(); }, AUTO_MS); }
  },
  after() { if (this.round >= (this.limit || 10)) this.finish(); else this.next(); },
  finish() {
    if (this.done) return; this.done = true; clearInterval(this.timer);
    const score = this.g.kind === 'cheetah' ? this.count : Math.round(this.points.reduce((a, b) => a + b, 0) / Math.max(1, this.points.length));
    const s = Store.p.eqGames[this.g.k] = Store.p.eqGames[this.g.k] || { plays: 0, best: 0, last: 0 };
    s.plays++; s.best = Math.max(s.best, score); s.last = score; this.score = score; markDone('g:' + this.g.k); Store.save();
    EngAudio.stopSrc(); ENG.rerender();
  },
  view() {
    const g = this.g;
    const head = h('div', { class: 'bar' }, h('span', {}, h('b', {}, g.name), ' · ', this.diff),
      g.kind === 'cheetah' ? h('span', {}, h('b', { id: 'gclock' }, (this.limit ? 45 : 60) + ' s'), ' · found ', h('b', {}, this.count)) : h('span', {}, 'Round ', h('b', {}, Math.min(this.round + (this.answered ? 0 : 1), this.limit || 10) + '/' + (this.limit || 10))));
    if (this.done) {
      const s = Store.p.eqGames[g.k];
      return h('div', { class: 'card' }, head, h('div', { class: 'big' }, g.kind === 'cheetah' ? this.score + ' found' : this.score + ' / 100'),
        h('div', { class: 'msg' }, 'Best ' + s.best + (g.kind === 'cheetah' ? '' : ' / 100')),
        h('div', { class: 'ctl', style: 'justify-content:center' }, this.limit ? WK.nextButton() : null, h('button', { class: 'main', on: { click: () => this.start(g) } }, 'Again'), h('button', { on: { click: () => ENG.home('games') } }, '← Games')));
    }
    const ab = (list) => h('div', { class: 'ab', style: `grid-template-columns:repeat(${list.length},1fr)` }, ...list.map(([k, t, s]) => h('button', { class: EngAudio.sel === k ? 'on' : '', 'data-k': k, on: { click: () => { EngAudio.select(k); ENG.rerender(); } } }, t, s ? h('small', {}, s) : null)));
    let body;
    if (g.kind === 'slider' || g.kind === 'mirror') {
      const lo = g.kind === 'mirror' ? 20 : g.lo, hi = g.kind === 'mirror' ? 20000 : g.hi;
      if (this.ans == null) this.ans = Math.round(posLog(0.5, lo, hi));
      const mirror = g.kind === 'mirror', d = DIFF[this.diff];
      if (!this.gband) this.gband = { f: this.ans, g: mirror ? this.ans2 : g.tone ? 0 : g.sign * d.g, q: mirror ? 2 : d.q, type: g.tone ? 'notch' : 'peaking' };
      const box = h('div', { class: 'eqbox' });
      EqGraph.mount(box, { bands: [this.gband], range: [lo, hi], gainFixed: !mirror, gainSnap: null, locked: this.answered,
        onChange: (i, f, gg) => { this.gband.f = f; this.ans = f; if (g.tone && this.cut) { this.cut.frequency.value = f; this.cut.gain.value = -36; }
          if (!g.tone && !mirror && EngAudio.paths.response) { EngAudio.paths.response.nodes[0].frequency.value = f; if (EngAudio.sel !== 'response') { EngAudio.select('response'); document.querySelectorAll('.ab button').forEach((b) => b.classList.toggle('on', b.dataset.k === 'response')); } } if (mirror) { this.gband.g = gg; this.ans2 = gg; const n = EngAudio.paths.response.nodes[0]; n.frequency.value = f; n.gain.value = gg; } },
        reveal: this.answered ? { bands: [{ f: this.f, g: mirror ? this.gain : g.tone ? 0 : g.sign * d.g, q: mirror ? 2 : d.q, type: g.tone ? 'notch' : 'peaking' }], tol: (SPAN[this.diff] || 1) / 3 } : null,
        specOriginal: !!g.tone, // Feedback Eliminator (his ask, 28 Nov): the spectrum shows the original sound only - no tone, no notch
        label: mirror ? 'Drag the dot: sideways = frequency, up/down = gain' : g.tone ? 'Sweep the notch until the ring disappears - the spectrum shows the original only' : 'Drag your EQ until it sounds like the question - Space flips Question / Your EQ' });
      const parts = [ab(mirror ? [['bypass', 'Bypass'], ['question', 'Question'], ['response', 'Your EQ']] : g.tone ? [['bypass', 'Bypass', 'off'], ['question', 'With the tone']] : [['bypass', 'Bypass', 'off · W'], ['question', 'Question', 'E'], ['response', 'Your EQ', 'R · moves with the dot']]), box];
      body = h('div', {}, ...parts);
      if (this.answered) body.append(h('div', { class: 'res' }, 'It was ' + this.f + ' Hz' + (g.kind === 'mirror' ? ' ' + gName(this.gain) : '') + ' · you: ' + this.ans + ' Hz' + (g.kind === 'mirror' ? ' ' + gName(this.ans2) : '') + ' → ' + this.pts + ' points'));
      else body.append(h('div', { class: 'ctl', style: 'margin-top:10px' }, h('button', { class: 'main', on: { click: () => this.submit(this.ans) } }, 'Submit')));
    } else if (g.kind === 'cheetah') {
      body = h('div', {}, ab([['bypass', 'Bypass'], ['question', 'EQ on']]), h('div', { class: 'fq' }, ...OCT.map((f) => h('button', { class: this.wrongFlash === f ? 'no' : '', on: { click: () => this.submit(f) } }, fName(f)))));
      this.wrongFlash = null;
    } else if (g.kind === 'filter') {
      const tryIt = (k) => { if (EngAudio.paths.tryit) { const p = EngAudio.paths.tryit; try { p.g.disconnect(); } catch (e) {} p.nodes.forEach((n) => { try { n.disconnect(); } catch (e) {} }); delete EngAudio.paths.tryit; }
        EngAudio.addPath('tryit', [this.mkFilter(k)]); this.tried = k; EngAudio.select('tryit'); ENG.rerender(); };
      body = h('div', {}, ab([['bypass', 'Bypass'], ['question', 'Filtered']].concat(this.tried ? [['tryit', 'Try: ' + FILTERS.find((x) => x[0] === this.tried)[1]]] : [])),
        this.diff === 'easy' && !this.answered ? h('div', {}, h('div', { class: 'kv', style: 'margin:8px 0 4px' }, 'Easy: hear a filter type on this sound before you answer'), h('div', { class: 'fq' }, ...FILTERS.map(([k, t]) => h('button', { class: this.tried === k ? 'on' : '', on: { click: () => tryIt(k) } }, t)))) : null,
        h('div', { class: 'answers' }, ...FILTERS.map(([k, t]) => h('button', { class: this.answered && k === this.t ? 'ok' : '', disabled: this.answered, on: { click: () => this.submit(k) } }, t))));
      if (this.answered) body.append(h('div', { class: 'res' }, (this.pts ? '✓ ' : '✗ it was ') + FILTERS.find((x) => x[0] === this.t)[1] + ' around ' + fName(this.f) + ' Hz'));
    } else if (g.kind === 'knight') {
      // 28 Nov (his ask): the EQ to find is drawn on the graph, not written as numbers
      const kb = h('div', { class: 'eqbox' }); EqGraph.mount(kb, { bands: [{ f: this.f, g: this.gain, q: 2 }], range: [20, 20000], locked: true, gainFixed: false, label: 'The EQ to find - which of A and B has it?' });
      body = h('div', {}, kb, ab([['bypass', 'Bypass'], ['a', 'A'], ['b', 'B']]),
        this.answered ? h('div', { class: 'res' }, (this.pts ? '✓ ' : '✗ ') + 'it was ' + this.correct.toUpperCase()) :
          h('div', { class: 'ctl', style: 'justify-content:center' }, h('button', { class: 'main', on: { click: () => this.submit('a') } }, 'A has it'), h('button', { class: 'main', on: { click: () => this.submit('b') } }, 'B has it')));
    } else if (g.kind === 'sonar') {
      this.sp = this.sp == null ? null : this.sp; this.sf = this.sf == null ? null : this.sf;
      const pans = [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1], pl = ['L', 'L⅔', 'L⅓', 'C', 'R⅓', 'R⅔', 'R'];
      // 29 Nov (his ask): your answer is live - the same noise band at your position and octave, to A/B with the question
      const mine = () => { if (this.sp == null || this.sf == null) return ENG.rerender(); const P = EngAudio.paths.response;
        if (!P) { const c = EngAudio.ctx; const mono = c.createGain(); mono.channelCount = 1; mono.channelCountMode = 'explicit'; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = { easy: 2, normal: 3, hard: 4 }[this.diff]; const pn = c.createStereoPanner();
          EngAudio.addPath('response', [mono, bp, pn]); this.sonarR = { bp, pn }; }
        this.sonarR.bp.frequency.value = this.sf; this.sonarR.pn.pan.value = this.sp; EngAudio.select('response'); ENG.rerender(); };
      body = h('div', {}, ab([['question', 'Listen'], ['response', this.sp == null || this.sf == null ? 'Yours (pick both)' : 'Yours']]),
        h('div', { class: 'lab kv' }, 'Where'), h('div', { class: 'fq' }, ...pans.map((p, i) => h('button', { class: (this.sp === p ? 'on' : '') + (this.answered && Math.abs(p - this.pan) < 0.01 ? ' ans' : ''), disabled: this.answered, on: { click: () => { this.sp = p; mine(); } } }, pl[i]))),
        h('div', { class: 'lab kv', style: 'margin-top:8px' }, 'Which octave'), h('div', { class: 'fq' }, ...OCT.slice(1, 8).map((f) => h('button', { class: (this.sf === f ? 'on' : '') + (this.answered && f === this.f ? ' ans' : ''), disabled: this.answered, on: { click: () => { this.sf = f; mine(); } } }, fName(f)))));
      if (this.answered) body.append(h('div', { class: 'res' }, this.pts + ' points'));
      else body.append(h('div', { class: 'ctl', style: 'margin-top:10px' }, h('button', { class: 'main', disabled: this.sp == null || this.sf == null, on: { click: () => { this.submit({ pan: this.sp, f: this.sf }); this.sp = null; this.sf = null; } } }, 'Submit')));
    }
    return h('div', { class: 'card' }, head, h('div', { class: 'msg' }, g.what), transportBar(), body,
      h('div', { class: 'ctl', style: 'margin-top:10px' }, this.answered ? h('button', { class: 'main', on: { click: () => this.after() } }, this.round >= 10 ? 'Finish' : 'Next') : null,
        h('button', { on: { click: () => { clearInterval(this.timer); ENG.startGame(g, this.diff); } } }, '↺ Restart'),
        h('button', { on: { click: () => { clearInterval(this.timer); ENG.home('games'); } } }, '← Games')));
  },
};

// ---------------------------------------------------------------- screens
const ENG = {
  sub: 'path', screen: 'home', vowels: false,
  free: { type: 'match', res: 'oct', bands: 1, gains: [12], range: [63, 16000], time: 0 },
  stop() { clearInterval(EqQuiz.timer); clearInterval(Game.timer); if (Game.osc) { try { Game.osc.stop(); } catch (e) {} Game.osc = null; } if (EngAudio.out) { EngAudio.stopSrc(); EngAudio.clearPaths(); } this.screen = 'home'; },
  rerender() { if (App.tab === 'en') render(); },
  home(sub) { this.stop(); if (sub) this.sub = sub; this.rerender(); },
  async startLevel(i, chunk) { await EngAudio.start(); this.screen = 'quiz'; EqQuiz.start(Object.assign({}, EQ_LEVELS[i]), 'level', i, chunk); },
  async startFree() { await EngAudio.start(); this.screen = 'quiz'; EqQuiz.start(Object.assign({}, this.free), 'free'); },
  async startGame(g, d, limit) { await EngAudio.start(); if (Game.osc) { try { Game.osc.stop(); } catch (e) {} Game.osc = null; } this.screen = 'game'; Game.start(g, d, limit); },
  render(m) {
    if (this.screen === 'quiz') return m.append(EqQuiz.view());
    if (this.screen === 'game') return m.append(Game.view());
    m.append(h('div', { class: 'seg' }, ...[['path', 'EQ path'], ['free', 'EQ free practice'], ['games', 'EQ games'], ['soon', 'Dynamics · Space · Distortion · Edits']].map(([k, t]) =>
      h('button', { class: this.sub === k ? 'on' : '', on: { click: () => { this.sub = k; this.rerender(); } } }, t))));
    if (this.sub === 'path') {
      m.append(h('h2', {}, 'EQ path'), diffPicker(), h('div', { class: 'sub' }, "Corey's 31 steps in order (step 1 over the full spectrum). Easy to Expert sets how precise: a narrower window and a sharper filter. Level match plays the question as loud as bypass, so only the tone gives it away. 30 questions per step. To pass a step: 12 clean in a Today set, or at most 2 fails in the 30, or 2400 points (80 on average) with lives left. Steps 1 and 2 start open; passing one opens the one two ahead. 3 lives, a miss costs one, 5 right in a row gives one back. Start each new step on pink noise if it feels hard; from step 2 use music (WAV or FLAC only)."));
      const st = Store.p.eq; const grid = h('div', { class: 'levels' });
      EQ_LEVELS.forEach((L, i) => { const s = st.levels[i] || {}; const locked = !isOpen('eq', i);
        grid.append(h('button', { class: 'lv' + (s.passes ? ' done' : '') + (locked ? ' locked' : ''), disabled: locked, on: { click: () => { if (!locked) this.startLevel(i); } } },
          h('span', { class: 't' }, (locked ? '🔒 ' : s.passes ? '✓ ' : '') + 'Step ' + L.step), h('span', { class: 's' }, levelLabel(L) + (L.note ? ' · ' + L.note : '')),
          h('span', { class: 's' }, Partial.load('eq', i) ? 'in progress - question ' + (Partial.load('eq', i).n + 1) + '/30' : s.runs ? 'best ' + (s.bestPts || 0) + ' pts' + (s.bestDiff != null && s.bestDiff >= 0 ? ' · passed on ' + EQ_DIFF[s.bestDiff][1].toLowerCase() + (s.matchDiff != null ? ' · matched on ' + EQ_DIFF[s.matchDiff][1].toLowerCase() : '') : '') : locked ? 'locked' : 'not tried'))); });
      m.append(grid);
      const rows = OCT.map((f) => { const r = Store.p.eqFreq[f] || [0, 0]; return h('tr', {}, h('td', {}, fName(f) + ' Hz'), h('td', {}, r[0]), h('td', {}, r[1]), h('td', {}, pct(r[0], r[1]))); });
      m.append(h('h2', {}, 'Octave frequencies, one-band questions'), h('table', { class: 'stats' }, h('tr', {}, h('th', {}, 'Frequency'), h('th', {}, 'Found'), h('th', {}, 'Missed'), h('th', {}, '%')), rows));
    } else if (this.sub === 'free') {
      const f = this.free;
      const sel = (label, opts, val, set) => { const s = h('select', {}, ...opts.map(([v, t]) => h('option', { value: v, selected: String(v) === String(val) }, t))); s.addEventListener('change', () => set(s.value)); return h('label', {}, label, s); };
      const fs = f.res === 'oct' ? OCT : THIRD;
      m.append(h('h2', {}, 'EQ free practice'), h('div', { class: 'sub' }, "Every setting of Corey's module. Doesn't touch the path. All time: " + Store.p.eqFree.right + ' right, ' + Store.p.eqFree.wrong + ' wrong (' + pct(Store.p.eqFree.right, Store.p.eqFree.wrong) + ').'),
        h('div', { class: 'card' }, h('div', { class: 'grid2' },
          sel('Practice type', Object.entries(TYPES), f.type, (v) => { f.type = v; }),
          sel('Frequency resolution', [['oct', '1 octave (9)'], ['third', '1/3 octave (25)']], f.res, (v) => { f.res = v; this.rerender(); }),
          sel('Bands', [[1, '1'], [2, '2'], [3, '3']], f.bands, (v) => { f.bands = +v; }),
          sel('Gain combination', [['12', '+12'], ['-12', '-12'], ['12,-12', '+12/-12'], ['9,-9', '+9/-9'], ['6,-6', '+6/-6'], ['3,-3', '+3/-3'], ['12,-12,6,-6', '+12/-12/+6/-6'], ['12,-12,9,-9,6,-6,3,-3', 'all']], f.gains.join(','), (v) => { f.gains = v.split(',').map(Number); }),
          sel('From', fs.map((x) => [x, fName(x) + ' Hz']), fs.includes(f.range[0]) ? f.range[0] : fs[0], (v) => { f.range[0] = +v; }),
          sel('To', fs.map((x) => [x, fName(x) + ' Hz']), fs.includes(f.range[1]) ? f.range[1] : fs[fs.length - 1], (v) => { f.range[1] = +v; }),
          sel('Time limit', [[0, '∞'], [30, '30 s'], [20, '20 s'], [10, '10 s'], [5, '5 s']], f.time, (v) => { f.time = +v; })),
          h('div', { class: 'ctl', style: 'margin-top:12px' }, h('button', { class: 'main', on: { click: () => { if (f.range[0] > f.range[1]) f.range.reverse(); this.startFree(); } } }, '▶ Start'))));
    } else if (this.sub === 'games') {
      m.append(h('h2', {}, 'EQ games'), h('div', { class: 'sub' }, "SoundGym's EQ games. 10 rounds, points for how close you get. Free play - no locks."));
      const grid = h('div', { class: 'levels' });
      GAMES.forEach((g) => { const s = Store.p.eqGames[g.k];
        const d = h('select', { on: { click: (e) => e.stopPropagation() } }, ...Object.keys(DIFF).map((k) => h('option', { value: k, selected: k === (Game.diff || 'normal') }, k)));
        grid.append(h('div', { class: 'lv' }, h('span', { class: 't' }, g.name), h('span', { class: 's' }, g.what), h('span', { class: 's' }, s ? 'best ' + s.best + (g.kind === 'cheetah' ? ' found' : '/100') + ' · ' + s.plays + ' plays' : 'not played'),
          h('div', { class: 'row' }, g.kind === 'cheetah' ? null : d, h('button', { class: 'main', style: 'background:var(--panel2);color:var(--accent);border:1px solid var(--accent);border-radius:8px;padding:6px 12px', on: { click: () => { Game.diff = d.value; this.startGame(g, d.value); } } }, 'Play')))); });
      m.append(grid);
    } else {
      m.append(h('h2', {}, 'Coming next'), h('div', { class: 'sub' }, 'Dynamics (compression, expansion, DB King, Dr. Compressor, Compressionist, Balance Memory), then reverb/delay/mid-side/panning, distortion and edit points - each with its own progress. Then the daily workout.'));
    }
  },
};
document.addEventListener('keydown', (e) => { if (App.tab === 'en' && ENG.screen === 'quiz' && !EqQuiz.done) EqQuiz.key(e); });
// Peak Master / Kit Cut / Bass Detective (29 Nov): W bypass, E question, R your EQ, Space flips question / your EQ, Enter submits
document.addEventListener('keydown', (e) => {
  if (App.tab !== 'en' || ENG.screen !== 'game' || Game.done || !Game.g || Game.g.kind !== 'slider' || Game.g.tone) return;
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase(); const go = (n) => { if (!EngAudio.paths[n]) return; EngAudio.select(n); document.querySelectorAll('.ab button').forEach((b) => b.classList.toggle('on', b.dataset.k === n)); };
  if (k === ' ') { e.preventDefault(); go(EngAudio.sel === 'question' ? 'response' : 'question'); }
  else if (k === 'w') go('bypass'); else if (k === 'e') go('question'); else if (k === 'r') go('response');
  else if (k === 'enter') { e.preventDefault(); if (Game.answered) Game.after(); else Game.submit(Game.ans); }
});
window.ENG = ENG; window.EQ = { EQ_LEVELS, EqQuiz, Game, GAMES, EngAudio, OCT, THIRD };
