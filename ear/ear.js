// Ear - an ear trainer. Built by Claude 27 Nov 2026 (his design, web-apps log 27 Nov).
//  1 Intervals      one exercise, all 12 intervals, rising / falling / together, % score, a wrong answer stays until right
//  2 Chord tones    a chord, then one of its notes anywhere on the keyboard; 15 levels, one per chord type, then all
//  3 Progressions   4 chords in a major key, name each by degree; 6 levels, one per added degree
//  4 Scale degrees  Sonofield-style, over a drone; 4 families x 6 levels; modes Degrees, Melodies, Free play
//  Levels: 30 questions, a new key every 10 (round the circle of fifths), unlock: 12 clean in a Today set, or 30 with at most 2 fails (3 Dec, his rule).
'use strict';
const VERSION = 'v14 · 4 Dec 2026';

// ---------------------------------------------------------------- music data
const IV_NAMES = ['m2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5', 'm6', 'M6', 'm7', 'M7', 'P8'];
const IV_LONG = ['minor 2nd', 'major 2nd', 'minor 3rd', 'major 3rd', 'perfect 4th', 'tritone', 'perfect 5th',
  'minor 6th', 'major 6th', 'minor 7th', 'major 7th', 'octave'];

// chord types in his order (augmented triad added after sus4 on his yes, 27 Nov)
const CHORDS = [
  { k: 'maj', name: 'Major triad', iv: [0, 4, 7], roles: ['R', '3', '5'] },
  { k: 'min', name: 'Minor triad', iv: [0, 3, 7], roles: ['R', '3', '5'] },
  { k: 'dim', name: 'Diminished triad', iv: [0, 3, 6], roles: ['R', '3', '5'] },
  { k: 'sus2', name: 'Sus2 triad', iv: [0, 2, 7], roles: ['R', '2', '5'] },
  { k: 'sus4', name: 'Sus4 triad', iv: [0, 5, 7], roles: ['R', '4', '5'] },
  { k: 'aug', name: 'Augmented triad', iv: [0, 4, 8], roles: ['R', '3', '5'] },
  { k: 'maj7', name: 'Major 7th', iv: [0, 4, 7, 11], roles: ['R', '3', '5', '7'] },
  { k: 'm7', name: 'Minor 7th', iv: [0, 3, 7, 10], roles: ['R', '3', '5', '7'] },
  { k: '7', name: 'Dominant 7th', iv: [0, 4, 7, 10], roles: ['R', '3', '5', '7'] },
  { k: 'mM7', name: 'Minor-major 7th', iv: [0, 3, 7, 11], roles: ['R', '3', '5', '7'] },
  { k: 'm7b5', name: 'Half-diminished 7th', iv: [0, 3, 6, 10], roles: ['R', '3', '5', '7'] },
  { k: 'dim7', name: 'Diminished 7th', iv: [0, 3, 6, 9], roles: ['R', '3', '5', '7'] },
  { k: 'aug7', name: 'Augmented 7th', iv: [0, 4, 8, 10], roles: ['R', '3', '5', '7'] },
  { k: 'augM7', name: 'Augmented major 7th', iv: [0, 4, 8, 11], roles: ['R', '3', '5', '7'] },
];
const CT_LEVELS = CHORDS.map((c, i) => ({ name: c.name, chords: [i] }))
  .concat([{ name: 'All chords', chords: CHORDS.map((_, i) => i) }]);
const ROLE_LABEL = { R: 'Root', 2: '2nd', 3: '3rd', 4: '4th', 5: '5th', 7: '7th' };

// keys round the circle of fifths
const MAJOR_KEYS = [['C', 0], ['G', 7], ['D', 2], ['A', 9], ['E', 4], ['B', 11], ['F#', 6], ['Db', 1], ['Ab', 8], ['Eb', 3], ['Bb', 10], ['F', 5]];
const MINOR_KEYS = [['Am', 9], ['Em', 4], ['Bm', 11], ['F#m', 6], ['C#m', 1], ['G#m', 8], ['Ebm', 3], ['Bbm', 10], ['Fm', 5], ['Cm', 0], ['Gm', 7], ['Dm', 2]];

// progressions: degrees of a major key; level n adds one (I always there)
const PR_DEG = {
  I: { r: 0, q: [0, 4, 7] }, ii: { r: 2, q: [0, 3, 7] }, iii: { r: 4, q: [0, 3, 7] }, IV: { r: 5, q: [0, 4, 7] },
  V: { r: 7, q: [0, 4, 7] }, vi: { r: 9, q: [0, 3, 7] }, 'vii°': { r: 11, q: [0, 3, 6] },
};
const PR_ORDER = ['V', 'IV', 'vi', 'ii', 'iii', 'vii°'];
const PR_LEVELS = PR_ORDER.map((d, i) => ({ name: 'Adds ' + d, pool: ['I'].concat(PR_ORDER.slice(0, i + 1)) }));

// scale degrees: semitone -> label, and the circle of fifths order the buttons sit in
const DEG_LABEL = { 0: '1', 1: '♭2', 2: '2', 3: '♭3', 4: '3', 5: '4', 6: '♯4', 7: '5', 8: '♭6', 9: '6', 10: '♭7', 11: '7' };
const CIRCLE = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];
const FAMILIES = [
  { k: 'maj', name: 'Major', keys: MAJOR_KEYS, order: [7, 4, 5, 2, 9, 11], cad: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7]] },
  { k: 'nat', name: 'Natural minor', keys: MINOR_KEYS, order: [7, 3, 5, 2, 8, 10], cad: [[0, 3, 7], [5, 8, 12], [7, 10, 14], [0, 3, 7]] },
  { k: 'har', name: 'Harmonic minor', keys: MINOR_KEYS, order: [7, 3, 5, 2, 8, 11], cad: [[0, 3, 7], [5, 8, 12], [7, 11, 14], [0, 3, 7]] },
  { k: 'mel', name: 'Melodic minor', keys: MINOR_KEYS, order: [7, 3, 5, 2, 9, 11], cad: [[0, 3, 7], [5, 9, 12], [7, 11, 14], [0, 3, 7]] },
];
const DG_LEVELS = [];
FAMILIES.forEach((f, fi) => f.order.forEach((s, i) => DG_LEVELS.push({
  fam: fi, n: i, name: f.name + ' · ' + DEG_LABEL[s], pool: [0].concat(f.order.slice(0, i + 1)),
})));

const QUESTIONS = 30, KEY_EVERY = 10;

// ---------------------------------------------------------------- helpers
const $ = (s, el = document) => el.querySelector(s);
const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const h = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'on') for (const [ev, fn] of Object.entries(v)) e.addEventListener(ev, fn);
    else if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) e.append(kid.nodeType ? kid : String(kid));
  return e;
};
// 28 Nov: the daily workout ticks an exercise when a run of it is finished today
function markDone(id) {
  const d = new Date(); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const days = Store.p.days = Store.p.days || {}; const t = days[k] = days[k] || {}; t[id] = (t[id] || 0) + 1;
}
// 28 Nov (his ask): every exercise can move on by itself after a right answer - one switch for the whole app
const autoNext = () => Store.p.autoNext !== false;
const AUTO_MS = 700;
const ANS_MS = 1300; // music theory: time to see the answer on the piano before auto-next (his ask, 28 Nov)
// 28 Nov (his ask): Today counts as real progress. A level run is saved after every question, so it can be paused
// (end of a Today set, or leaving) and picks up where it was - in Today or straight from the level list.
const Partial = {
  // 4 Dec: one saved run per level (two levels are open at once). An older single saved run is carried over.
  bag(id) { const all = Store.p.partial = Store.p.partial || {}; const p = all[id]; if (p && p.li !== undefined) all[id] = { [p.li]: p }; return all[id] = all[id] || {}; },
  load(id, li) { return this.bag(id)[li] || null; },
  save(id, li, o) { this.bag(id)[li] = Object.assign({ li }, o); },
  clear(id, li) { delete this.bag(id)[li]; },
};
// ---- unlocking (his rule, 3 Dec): 12 with no fail in one Today set (any set), or a 30-run with at most 2 fails
const SET_N = 12, MAX_FAILS = 2;
let CARRY = null; // a Today set that goes on after its 30-run ended: { id, n, bad }
function takeCarry(id) { const c = CARRY && CARRY.id === id ? CARRY : null; CARRY = null; return c; }
function unlockNext(id, li) {
  Store.p[id] = Store.p[id] || { unlocked: 0, levels: {} };
  Store.lv(id, li).passes++;
}
// his rule (4 Dec): levels 1 and 2 start open; passing a level opens the one two ahead.
// `unlocked` is what the old one-after-another rule had already opened - kept, never raised again.
const passedLv = (id, i) => !!(Store.p[id] && Store.p[id].levels[i] && Store.p[id].levels[i].passes);
const isOpen = (id, i) => i < 2 || i <= ((Store.p[id] && Store.p[id].unlocked) || 0) || passedLv(id, i - 2);
// where you are: the lowest open level not passed yet (Today, and the "Next level" buttons)
function curLevel(id, count) { for (let i = 0; i < count; i++) if (isOpen(id, i) && !passedLv(id, i)) return i; return count - 1; }
const opensText = (li, count, word) => (li + 2 < count ? word + ' ' + (li + 3) + ' is open.' : word + ' passed.');
const OPEN_RULE = ' Levels 1 and 2 start open; passing one opens the one two ahead.';
const setClean = (chunk, seen, bad) => chunk === SET_N && seen === SET_N && !bad;
// 4 Dec (his ask): a level opened on its own also passes with its first 12 clean (no card if not clean - it goes on to 30)
const soloClean = (chunk, seen, bad) => !chunk && seen === SET_N && !bad;
// the card after 12 clean on your own: { next, keep, stop } are click handlers; next is null on the last level
function soloPassCard(li, count, word, a) {
  return h('div', {}, h('div', { class: 'big clean' }, 'Passed - ' + SET_MSG), h('div', { class: 'msg' }, opensText(li, count, word) + ' Keep going to finish the 30 as practice, or stop here.'),
    h('div', { class: 'ctl', style: 'justify-content:center' }, a.next ? h('button', { class: 'main', on: { click: a.next } }, 'Next ' + word.toLowerCase() + ' →') : null,
      h('button', { class: 'main', on: { click: a.keep } }, 'Keep going'), h('button', { on: { click: a.stop } }, 'Stop')));
}
const setText = (seen, bad) => 'set ' + Math.min(seen, SET_N) + '/' + SET_N + (bad ? ': closed (' + bad + ' fail' + (bad === 1 ? '' : 's') + ')' : ': clean');
const SET_MSG = '12 in a row with no fails.';
const pct = (r, w) => (r + w ? Math.round((100 * r) / (r + w)) + '%' : '–');

// ---------------------------------------------------------------- audio
const Audio = {
  ctx: null, out: null, buffers: {}, loading: null, drone: null, droneVol: 0.5, token: 0,
  SAMPLES: (() => { const n = []; const names = ['C', 'Ds', 'Fs', 'A'];
    for (let o = 0; o <= 8; o++) names.forEach((nm, i) => {
      const midi = 12 * (o + 1) + [0, 3, 6, 9][i]; if (midi >= 21 && midi <= 108) n.push([nm + o, midi]); });
    return n; })(),
  start() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 3;
      this.out = this.ctx.createGain(); this.out.gain.value = 0.8;
      this.out.connect(comp); comp.connect(this.ctx.destination);
    }
    if (this.ctx.state !== 'running') this.ctx.resume();
    if (!this.loading) this.loading = Promise.all(this.SAMPLES.map(async ([nm, midi]) => {
      try {
        const r = await fetch('sounds/piano/' + nm + '.mp3');
        if (!r.ok) throw new Error(r.status);
        this.buffers[midi] = await this.ctx.decodeAudioData(await r.arrayBuffer());
      } catch (e) { console.warn('sample', nm, e); }
    }));
    return this.loading;
  },
  // stop everything that was scheduled (new question, replay)
  hush() {
    this.token++;
    (this.live || []).forEach((v) => { try { v.g.gain.cancelScheduledValues(0); v.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03); v.s.stop(this.ctx.currentTime + 0.2); } catch (e) {} });
    this.live = [];
  },
  note(midi, when = 0, dur = 1.2, vel = 0.7) {
    if (!this.ctx) return;
    const keys = Object.keys(this.buffers).map(Number);
    if (!keys.length) return;
    let best = keys[0];
    for (const k of keys) if (Math.abs(k - midi) < Math.abs(best - midi)) best = k;
    const t = this.ctx.currentTime + 0.03 + when;
    const s = this.ctx.createBufferSource(); s.buffer = this.buffers[best];
    s.playbackRate.value = Math.pow(2, (midi - best) / 12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vel, t);
    g.gain.setTargetAtTime(0, t + dur, 0.12);
    s.connect(g); g.connect(this.out); s.start(t); s.stop(t + dur + 1.2);
    this.live = (this.live || []).filter((v) => v.end > this.ctx.currentTime); this.live.push({ s, g, end: t + dur + 1.2 });
  },
  chord(midis, when = 0, dur = 1.2, vel = 0.5) { midis.forEach((m) => this.note(m, when, dur, vel)); },
  // the drone: tonic + fifth + octave, soft saw voices through a slow-moving low-pass, made in the browser
  droneOn(pc) {
    if (!this.ctx) return;
    if (this.drone && this.drone.pc === pc) return;
    this.droneOff();
    const t = this.ctx.currentTime;
    const root = 36 + pc; // C2..B2
    const bus = this.ctx.createGain(); bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(0.16 * this.droneVol, t + 1.2);
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.4;
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.07;
    const lfoG = this.ctx.createGain(); lfoG.gain.value = 220; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
    lp.connect(bus); bus.connect(this.out);
    const oscs = [lfo];
    [[root, 1], [root + 7, 0.6], [root + 12, 0.55], [root + 19, 0.2]].forEach(([m, a]) => {
      [-4, 4].forEach((cents) => {
        const o = this.ctx.createOscillator(); o.type = 'sawtooth';
        o.frequency.value = 440 * Math.pow(2, (m - 69) / 12); o.detune.value = cents;
        const g = this.ctx.createGain(); g.gain.value = 0.18 * a; o.connect(g); g.connect(lp); o.start(); oscs.push(o);
      });
    });
    this.drone = { pc, bus, oscs };
  },
  droneOff() {
    if (!this.drone) return;
    const { bus, oscs } = this.drone; const t = this.ctx.currentTime;
    bus.gain.cancelScheduledValues(t); bus.gain.setTargetAtTime(0, t, 0.25);
    oscs.forEach((o) => { try { o.stop(t + 1.5); } catch (e) {} });
    this.drone = null;
  },
  setDroneVol(v) { this.droneVol = v; if (this.drone) this.drone.bus.gain.setTargetAtTime(0.16 * v, this.ctx.currentTime, 0.1); },
};

// ---------------------------------------------------------------- progress (this browser + the PC file)
// 4 Dec: EQ steps 1a-1f became one step 1, so saved progress moves down five places. Runs once.
// New step 1 counts as passed if 1f (the old full-spectrum one) or anything after it was passed (his pick).
function eqOneStep(p) {
  const eq = p.eq; if (!eq || eq.steps === 31) return false;
  const old = eq.levels || {}, L = {};
  Object.keys(old).forEach((k) => { const i = +k; if (i >= 6) L[i - 5] = old[k]; });
  const passed = (eq.unlocked || 0) >= 6 || Object.keys(old).some((k) => +k >= 5 && old[k].passes);
  if (old[5]) L[0] = old[5];
  if (passed) { L[0] = L[0] || { runs: 0, passes: 0, right: 0, wrong: 0, best: 0 }; L[0].passes = L[0].passes || 1; }
  const had = Object.keys(old).length || eq.unlocked;
  eq.levels = L; eq.unlocked = Math.max(0, (eq.unlocked || 0) - 5); eq.steps = 31;
  let run = false; const all = p.partial && p.partial.eq;
  if (all) { // saved half-done runs move with their steps; runs on the old zones 1a-1e are dropped
    const bag = all.li !== undefined ? { [all.li]: all } : all, out = {};
    Object.keys(bag).forEach((k) => { const i = +k; if (i >= 5) out[i - 5] = Object.assign({}, bag[k], { li: i - 5 }); run = true; });
    p.partial.eq = out;
  }
  return !!(had || run);
}
const Store = {
  local: 'ear-shared-progress-v1', p: null, timer: null, state: '',
  blank() {
    const lv = () => ({ unlocked: 0, levels: {} });
    return { v: 1, updated: 0, iv: { right: 0, wrong: 0, per: {} }, ct: lv(), pr: lv(), dg: lv(), ml: lv(),
      eq: lv(), eqFree: { right: 0, wrong: 0 }, eqFreq: {}, eqGames: {} };
  },
  async load() {
    let local = null, remote = null;
    try { local = JSON.parse(localStorage.getItem(this.local) || 'null'); } catch (e) {}
    this.show('saved in this browser'); // shared copy: no PC behind it
    const a = local && local.v ? local : null, b = remote && remote.v ? remote : null;
    this.p = Object.assign(this.blank(), (a && b) ? (a.updated >= b.updated ? a : b) : (a || b || {}));
    const moved = eqOneStep(this.p);
    if (moved || (a && b && a.updated > b.updated)) this.save();
  },
  show(t) { this.state = t; const el = $('#save'); if (el) el.textContent = t; },
  save() {
    this.p.updated = Date.now();
    try { localStorage.setItem(this.local, JSON.stringify(this.p)); } catch (e) {}
    this.show('saved in this browser');
  },
  lv(ex, i) { const L = this.p[ex].levels; return (L[i] = L[i] || { runs: 0, passes: 0, right: 0, wrong: 0, best: 0 }); },
};

// ---------------------------------------------------------------- the question runner shared by the levelled exercises
// ex: { id, levels, make(level, qIndex) -> question, render(question, ui), keyOf? }
// A question is "clean" if answered right first time. A wrong answer counts, replays, and waits until right.
class Run {
  constructor(ex, levelIndex) {
    this.ex = ex; this.li = levelIndex; this.level = ex.levels[levelIndex];
    this.q = 0; this.errors = 0; this.right = 0; this.wrong = 0; this.cur = null; this.done = false;
    this.chunk = 0; this.sessionQ = 0; this.paused = false; // a Today set = a chunk of the real level run
    this.setBad = 0; this.setPass = false;
  }
}

const App = { tab: 'iv', dgMode: 'deg', run: null };

const MUSIC = [['iv', 'Intervals'], ['ct', 'Chord tones'], ['pr', 'Progressions'], ['dg', 'Scale degrees']];
function setTab(t) {
  Audio.hush(); Audio.droneOff(); App.run = null;
  if (window.ENG) ENG.stop();
  if (window.KEYS) KEYS.allOff();
  if (t === 'music') t = App.musicSub || 'iv';
  if (MUSIC.some((x) => x[0] === t)) App.musicSub = t;
  App.tab = t;
  const top = MUSIC.some((x) => x[0] === t) ? 'music' : t;
  document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === top));
  try { localStorage.setItem('ear-tab', t); } catch (e) {}
  render();
}

// the Today bar (while a Today pass is running) and the music theory sub-tabs, on top of every screen
function topBits(m, withSeg) {
  if (window.WK && WK.active && App.tab !== 'today') m.append(WK.bar());
  if (withSeg && MUSIC.some((x) => x[0] === App.tab)) m.append(h('div', { class: 'seg' }, ...MUSIC.map(([k, t], i) => h('button', { class: App.tab === k ? 'on' : '', on: { click: () => setTab(k) } }, (i + 1) + ' · ' + t))));
}
function render() {
  const m = $('#main'); m.innerHTML = '';
  if (App.tab === 'today') { if (window.WK) return WK.render(m); return; }
  topBits(m, !App.run);
  if (App.tab === 'en') return ENG.render(m);
  if (App.tab === 'kb') return KEYS.render(m);
  if (App.tab === 'iv') return Intervals.render(m);
  if (App.run) return RunView.render(m);
  if (App.tab === 'ct') return LevelList.render(m, ChordTones);
  if (App.tab === 'pr') return LevelList.render(m, Progressions);
  if (App.tab === 'dg') {
    m.append(h('div', { class: 'seg' }, ...[['deg', 'Degrees'], ['mel', 'Melodies'], ['free', 'Free play']].map(([k, t]) =>
      h('button', { class: App.dgMode === k ? 'on' : '', on: { click: () => { App.dgMode = k; Audio.droneOff(); render(); } } }, t))));
    if (App.dgMode === 'free') return FreePlay.render(m);
    return LevelList.render(m, App.dgMode === 'mel' ? Melodies : Degrees);
  }
}

// ---------------------------------------------------------------- level list
const LevelList = {
  render(m, ex) {
    m.append(h('h2', {}, ex.title), h('div', { class: 'sub' }, ex.sub + OPEN_RULE));
    const st = Store.p[ex.id];
    let lastFam = -1, grid = null;
    ex.levels.forEach((L, i) => {
      if (ex.group && ex.group(i) !== lastFam) {
        lastFam = ex.group(i);
        m.append(h('div', { class: 'fam' }, ex.groupName(i)));
        grid = null;
      }
      if (!grid) { grid = h('div', { class: 'levels' }); m.append(grid); }
      const s = st.levels[i] || {}; const locked = !isOpen(ex.id, i);
      grid.append(h('button', {
        class: 'lv' + (s.passes ? ' done' : '') + (locked ? ' locked' : ''),
        disabled: locked, on: { click: () => { if (!locked) startRun(ex, i); } },
      }, h('span', { class: 't' }, (locked ? '🔒 ' : s.passes ? '✓ ' : '') + (i + 1) + ' · ' + (ex.levelName ? ex.levelName(i) : L.name)),
        h('span', { class: 's' }, Partial.load(ex.id, i) ? 'in progress - question ' + (Partial.load(ex.id, i).q + 1) + '/30' : s.runs ? 'best ' + (s.best || 0) + '/30 · ' + pct(s.right, s.wrong) + ' right' : locked ? 'locked' : 'not tried')));
    });
  },
};

async function startRun(ex, i, chunk) {
  await Audio.start();
  const r = App.run = new Run(ex, i); r.chunk = chunk || 0;
  const pp = Partial.load(ex.id, i); if (pp) Object.assign(r, { q: pp.q, errors: pp.errors, right: pp.right, wrong: pp.wrong });
  const c = takeCarry(ex.id); if (c && r.chunk) { r.sessionQ = c.n; r.setBad = c.bad; }
  nextQuestion();
}

async function nextQuestion() {
  const r = App.run; if (!r) return;
  r.cur = r.ex.make(r.level, r.q, r);
  r.cur.clean = true; r.cur.step = 0;
  RunView.render($('#main'));
  await sleep(150);
  if (App.run === r) r.ex.play(r.cur, r, true);
}

// can this still unlock? both ways, counting a fail on the question still open
function musicStatus(r) {
  const q = r.cur, pending = q && !q.clean && !q.finished && !r.done ? 1 : 0;
  const fails = r.errors + pending, bad = r.setBad + pending;
  const full = fails <= MAX_FAILS, set = !!r.chunk && !bad;
  const t = [full ? '30-run: ' + fails + '/' + MAX_FAILS + ' fails' : '30-run: closed (' + fails + ' fails)'];
  if (r.chunk) t.push(setText(r.sessionQ, bad));
  return h('span', { id: 'mstat', class: full || set ? 'clean' : 'broken' }, t.join(' · '));
}

const RunView = {
  render(m) {
    m.innerHTML = ''; topBits(m, false);
    const r = App.run, q = r.cur;
    const name = r.ex.levelName ? r.ex.levelName(r.li) : r.level.name;
    m.append(h('div', { class: 'card' },
      h('div', { class: 'bar' },
        h('span', {}, h('b', {}, r.ex.title + ' · ' + (r.li + 1) + ' ' + name)),
        h('span', {}, 'Question ', h('b', {}, Math.min(r.q + (r.paused ? 0 : 1), QUESTIONS) + '/' + QUESTIONS), r.chunk ? ' · Today ' + Math.min(r.sessionQ + (r.done ? 0 : 1), r.chunk) + '/' + r.chunk : '',
          q && q.keyName ? ' · key ' : '', q && q.keyName ? h('b', {}, q.keyName) : '',
          ' · ', musicStatus(r))),
      r.done ? this.end(r) : r.ex.ui(q, r),
      h('div', { class: 'ctl', style: 'margin-top:12px' },
        r.done ? null : h('button', { class: 'main', on: { click: () => { r.ex.play(r.cur, r, false); } } }, '↻ Replay'),
        r.done ? null : (r.ex.extraButtons ? r.ex.extraButtons(q, r) : null),
        r.done ? null : h('button', { title: 'Start this level again from question 1', on: { click: () => { Audio.hush(); Partial.clear(r.ex.id, r.li); startRun(r.ex, r.li, r.chunk); } } }, '↺ Restart'),
        h('button', { on: { click: () => { Audio.hush(); Audio.droneOff(); App.run = null; render(); } } }, '← Levels'))));
  },
  end(r) {
    const count = r.ex.levels.length, to = curLevel(r.ex.id, count);
    if (r.paused && r.setPass && r.solo) return soloPassCard(r.li, count, 'Level', { next: to !== r.li ? () => startRun(r.ex, to) : null,
      keep: () => { r.paused = false; r.done = false; r.kept = true; nextQuestion(); }, stop: () => { Audio.hush(); Audio.droneOff(); App.run = null; render(); } });
    if (r.paused && r.setPass) return h('div', {}, h('div', { class: 'big clean' }, 'Passed - ' + SET_MSG), h('div', { class: 'msg' }, opensText(r.li, count, 'Level')), h('div', { class: 'ctl', style: 'justify-content:center' }, WK.nextButton()));
    if (r.paused) return h('div', {}, h('div', { class: 'big clean' }, 'Today set done'), h('div', { class: 'msg' }, 'Saved at question ' + r.q + ' of 30 of this level - ' + r.errors + ' wrong so far' + (r.errors > MAX_FAILS ? ' (this 30-run will not unlock; a clean set of 12 still can).' : ' (at most ' + MAX_FAILS + ' to pass).') + ' It carries on from here next time.'), h('div', { class: 'ctl', style: 'justify-content:center' }, WK.nextButton()));
    const passed = r.setPass || r.errors <= MAX_FAILS;
    const left = r.chunk ? r.chunk - r.sessionQ : 0; // the Today set the run ended in the middle of
    return h('div', {},
      h('div', { class: 'big ' + (passed ? 'clean' : 'broken') }, passed ? 'Passed - ' + (r.errors <= MAX_FAILS && r.q >= QUESTIONS ? (QUESTIONS - r.errors) + ' / 30' : SET_MSG) : 'Not yet - ' + (QUESTIONS - r.errors) + ' / 30 clean'),
      h('div', { class: 'msg' }, passed ? opensText(r.li, count, 'Level') : '28 of 30 right first time, or 12 clean in a Today set, passes the level.'),
      h('div', { class: 'ctl', style: 'justify-content:center' },
        left > 0 ? h('button', { class: 'main', on: { click: () => { const li = passed ? to : r.li; CARRY = { id: r.ex.id, n: r.sessionQ, bad: li === r.li ? r.setBad : 1 }; startRun(r.ex, li, r.chunk); } } }, 'Finish the set: ' + left + ' more →') : null,
        h('button', { class: 'main', on: { click: () => startRun(r.ex, r.li) } }, 'Again'),
        passed && to !== r.li ? h('button', { class: 'main', on: { click: () => startRun(r.ex, to) } }, 'Next level →') : null, window.WK && WK.active ? WK.nextButton() : null));
  },
};

// called by an exercise when the whole question is answered (after any wrong tries)
function questionDone() {
  const r = App.run; const q = r.cur;
  if (!r || q.finished) return; q.finished = true;
  if (q.clean) r.right++; else { r.wrong++; r.errors++; r.setBad++; }
  r.q++; r.sessionQ++;
  if (!r.kept && (setClean(r.chunk, r.sessionQ, r.setBad) || soloClean(r.chunk, r.sessionQ, r.setBad))) { r.setPass = true; r.solo = !r.chunk; }
  if (r.q >= QUESTIONS) return finishRun();
  if (r.setPass && !r.kept) { // 12 clean: unlocked now, the unfinished 30-run of this level is dropped
    r.done = true; r.paused = true; unlockNext(r.ex.id, r.li); Partial.clear(r.ex.id, r.li); markDone(r.ex.id); Store.save();
    return setTimeout(() => { Audio.hush(); Audio.droneOff(); if (App.run === r) RunView.render($('#main')); }, ANS_MS);
  }
  if (!r.kept) { Partial.save(r.ex.id, r.li, { q: r.q, errors: r.errors, right: r.right, wrong: r.wrong }); Store.save(); } // keep going after a pass: practice, not saved
  if (r.chunk && r.sessionQ >= r.chunk) { r.done = true; r.paused = true; markDone(r.ex.id); Store.save(); return setTimeout(() => { Audio.hush(); Audio.droneOff(); RunView.render($('#main')); }, ANS_MS); }
  if (autoNext()) setTimeout(() => { if (App.run === r) nextQuestion(); }, ANS_MS);
  else { const m = $('#main .ctl'); if (m) m.prepend(h('button', { class: 'main', on: { click: () => nextQuestion() } }, 'Next →')); }
}
function wrongTry() { const r = App.run; r.cur.clean = false; }

function finishRun() {
  const r = App.run; r.done = true;
  Audio.hush(); Audio.droneOff();
  Partial.clear(r.ex.id, r.li);
  const s = Store.lv(r.ex.id, r.li);
  s.runs++; s.right += r.right; s.wrong += r.wrong; s.best = Math.max(s.best, QUESTIONS - r.errors);
  markDone(r.ex.id);
  if (!r.kept && (r.setPass || r.errors <= MAX_FAILS)) unlockNext(r.ex.id, r.li);
  Store.save();
  RunView.render($('#main'));
}

// ---------------------------------------------------------------- the visual piano (his ask, 28 Nov)
// Shows only the reference: the first note of an interval, the chord of a chord-tone question, the I chord of a
// progression, the 1 of a scale-degree question. Click a key to answer - it plays, then counts like the buttons.
const IS_BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
function pianoUI({ lo = 48, hi = 84, marks = [], label = '', allowed = null, onKey, gain = () => 1 }) {
  const box = h('div', { class: 'piano' }); const whites = []; for (let m = lo; m <= hi; m++) if (!IS_BLACK[m % 12]) whites.push(m);
  const W = 100 / whites.length;
  const name = (m) => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][m % 12] + (Math.floor(m / 12) - 1);
  for (let m = lo; m <= hi; m++) {
    const black = IS_BLACK[m % 12]; const wi = whites.indexOf(black ? m - 1 : m);
    const off = allowed && !allowed.includes(((m % 12) + 12) % 12);
    const k = h('div', { class: 'pk ' + (black ? 'pb' : 'pw') + (marks.includes(m) ? ' mark' : '') + (off ? ' off' : ''), title: name(m), 'data-m': m,
      style: black ? `left:calc(${(wi + 1) * W}% - ${W * 0.3}%);width:${W * 0.6}%` : `left:${wi * W}%;width:${W}%` },
      marks.includes(m) && label ? h('span', {}, label) : (!black && m % 12 === 0 ? h('i', {}, name(m)) : null));
    k.addEventListener('pointerdown', (e) => { e.preventDefault(); const r = App.run; if (r && (r.done || (r.cur && r.cur.finished))) return; if (off) return; Audio.note(m, 0, 0.6, 0.6 * gain(m)); if (onKey) onKey(m, k); });
    box.append(k);
  }
  return box;
}

// after a right answer: light up on the piano the notes that were played, each with its label (his ask, 28 Nov).
// notes = [[midi, label], ...]; a note outside the keyboard is shown in the nearest octave that fits.
function showOnPiano(notes, keepMarks) {
  const box = [...document.querySelectorAll('#main .piano')].pop(); if (!box) return;
  const keys = [...box.querySelectorAll('.pk')]; const lo = +keys[0].dataset.m, hi = +keys[keys.length - 1].dataset.m;
  if (!keepMarks) keys.forEach((k) => { k.classList.remove('mark', 'ans'); const sp = k.querySelector('span'); if (sp) sp.remove(); });
  notes.forEach(([m, lab]) => {
    while (m < lo) m += 12; while (m > hi) m -= 12;
    const k = keys.find((x) => +x.dataset.m === m); if (!k) return;
    if (!lab && k.classList.contains('ans')) return; k.classList.add('ans'); const old = k.querySelector('span, i'); if (old) old.remove();
    if (lab) k.append(h('span', {}, lab));
  });
}

// ---- the same keyboard with an octave arrow on each side (4 Dec, his ask): five positions cover A0-C8.
// q.oct = where it is (0 = middle, every new question starts there), q.shown = the answered notes [[midi, label]].
const OCT_LO = 45, OCT_HI = 84, OCT_MIN = -2, OCT_MAX = 2;
const octaveFits = (k, midis) => midis.every((m) => m >= OCT_LO + 12 * k && m <= OCT_HI + 12 * k);
// stay if the notes are already in view, else the position closest to the middle that holds them
function octaveFor(k, midis) { if (octaveFits(k, midis)) return k; const c = [0, -1, 1, -2, 2].find((x) => octaveFits(x, midis)); return c === undefined ? k : c; }
function octavePiano(q, { marks, allowed, onKey }) {
  const el = h('div', { class: 'octp' });
  const noteName = (m) => ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][m % 12] + (Math.floor(m / 12) - 1);
  const paint = () => {
    const k = q.oct || 0, lo = OCT_LO + 12 * k, hi = OCT_HI + 12 * k;
    const box = pianoUI({ lo, hi, marks: [marks + 12 * k], label: '1', allowed, onKey, gain: dgGain });
    (q.shown || []).forEach(([m, lab]) => { // only where the note really was - never folded into another octave
      const key = box.querySelector('[data-m="' + m + '"]'); if (!key) return;
      key.classList.add('ans'); const old = key.querySelector('span, i'); if (old) old.remove(); key.append(h('span', {}, lab)); });
    const arrow = (d, t) => h('button', { class: 'octb', title: d < 0 ? 'One octave down' : 'One octave up', disabled: d < 0 ? k <= OCT_MIN : k >= OCT_MAX, on: { click: () => { q.oct = k + d; paint(); } } }, t);
    el.replaceChildren(h('div', { class: 'octrow' }, arrow(-1, '◀'), box, arrow(1, '▶')), h('div', { class: 'kv octr' }, noteName(lo) + ' – ' + noteName(hi)));
  };
  paint();
  return { el, jump: () => { q.oct = octaveFor(q.oct || 0, (q.shown || []).map((x) => x[0])); paint(); } };
}

// answer buttons with right/wrong flashing; correct(i) -> bool
function answerGrid(labels, enabled, onPick) {
  const g = h('div', { class: 'answers' });
  labels.forEach((lab, i) => {
    const b = h('button', { disabled: !enabled[i] }, lab);
    b.addEventListener('click', () => { const r = App.run; if (r && (r.done || (r.cur && r.cur.finished))) return; onPick(i, b); });
    g.append(b);
  });
  return g;
}
function flash(b, ok) { b.classList.add(ok ? 'ok' : 'no'); setTimeout(() => b.classList.remove('ok', 'no'), ok ? 600 : 700); }

// ---------------------------------------------------------------- 1 Intervals
const Intervals = {
  cur: null,
  make() {
    const semis = 1 + rnd(12);
    const form = pick(['up', 'down', 'together']);
    const low = 48 + rnd(25 - semis); // keeps both notes between C3 and C5+
    return { semis, form, low, high: low + semis, clean: true };
  },
  play(q) {
    Audio.hush();
    if (q.form === 'together') Audio.chord([q.low, q.high], 0, 1.8, 0.55);
    else if (q.form === 'up') { Audio.note(q.low, 0, 0.9); Audio.note(q.high, 0.85, 1.4); }
    else { Audio.note(q.high, 0, 0.9); Audio.note(q.low, 0.85, 1.4); }
  },
  async begin() { await Audio.start(); this.cur = this.make(); this.render($('#main')); this.play(this.cur); },
  since() { const st = Store.p.iv, f = st.from || { right: 0, wrong: 0 }; return { right: st.right - f.right, wrong: st.wrong - f.wrong }; },
  // 4 Dec (his ask): the score at the top from zero; the table by interval and Today's count are untouched
  restart() { const st = Store.p.iv; st.from = { right: st.right, wrong: st.wrong }; Store.save(); Audio.hush(); this.cur = this.make(); this.render($('#main')); this.play(this.cur); },
  render(m) {
    m.innerHTML = ''; topBits(m, true);
    const st = Store.p.iv;
    m.append(h('h2', {}, 'Intervals'), h('div', { class: 'sub' }, 'All 12 intervals, played rising, falling or together, from any note. A wrong answer counts and the same interval stays until you get it.'));
    const card = h('div', { class: 'card' });
    m.append(card);
    card.append(h('div', { class: 'bar' }, h('span', { id: 'ivscore' }, 'Score ', h('b', {}, pct(this.since().right, this.since().wrong)), ' · ', this.since().right + ' right, ' + this.since().wrong + ' wrong'),
      h('span', {}, this.cur ? 'played ' + ({ up: 'rising', down: 'falling', together: 'together' })[this.cur.form] : '')));
    if (!this.cur) {
      card.append(h('div', { class: 'ctl', style: 'justify-content:center;margin:18px 0' }, h('button', { class: 'main', on: { click: () => this.begin() } }, '▶ Start')));
    } else {
      const msg = h('div', { class: 'msg' }, 'Which interval? Buttons, or click the second note on the piano.');
      const pick = (i, b) => {
        const q = this.cur; if (q.done) return; const per = st.per[IV_NAMES[q.semis - 1]] = st.per[IV_NAMES[q.semis - 1]] || [0, 0];
        if (i + 1 === q.semis) {
          flash(b, true); q.done = true;
          { const first = q.form === 'down' ? q.high : q.low, second = q.form === 'down' ? q.low : q.high; showOnPiano(q.form === 'together' ? [[q.low, 'low'], [q.high, IV_NAMES[q.semis - 1]]] : [[first, '1st'], [second, IV_NAMES[q.semis - 1]]]); }
          if (q.clean) { st.right++; per[0]++; } markDone('iv');
          Store.save();
          if (WK.active && WK.cur && WK.cur.id === 'iv' && WK.isDone('iv')) { msg.textContent = '✓ ' + IV_LONG[q.semis - 1] + ' - Today set done'; card.append(h('div', { class: 'ctl', style: 'justify-content:center;margin-top:8px' }, WK.nextButton())); return; }
          msg.textContent = '✓ ' + IV_LONG[q.semis - 1];
          if (autoNext()) setTimeout(() => { if (this.cur === q) { this.cur = this.make(); this.render($('#main')); this.play(this.cur); } }, ANS_MS);
          else card.append(h('div', { class: 'ctl', style: 'justify-content:center;margin-top:8px' }, h('button', { class: 'main', on: { click: () => { this.cur = this.make(); this.render($('#main')); this.play(this.cur); } } }, 'Next')));
        } else {
          flash(b, false);
          st.wrong++; per[1]++; q.clean = false; Store.save();
          msg.textContent = '✗ not ' + IV_LONG[i] + ' - listen again';
          this.render2(card);
          setTimeout(() => this.play(q), 900);
        }
      };
      const shown = this.cur.form === 'down' ? this.cur.high : this.cur.low;
      card.append(msg, answerGrid(IV_NAMES, IV_NAMES.map(() => true), pick),
        pianoUI({ lo: 45, hi: 84, marks: [shown], label: this.cur.form === 'together' ? 'low' : '1st', onKey: (m, k) => { if (this.cur.done) return; const d = Math.abs(m - shown); if (d >= 1 && d <= 12) pick(d - 1, k); else flash(k, false); } }));
      card.append(h('div', { class: 'ctl' }, h('button', { class: 'main', on: { click: () => this.play(this.cur) } }, '↻ Replay'),
        h('button', { on: { click: () => { Audio.note(this.cur.form === 'down' ? this.cur.high : this.cur.low, 0, 1.2); } } }, 'First note'),
        h('button', { title: 'Score from zero (the table below keeps everything)', on: { click: () => this.restart() } }, '↺ Restart')));
    }
    const rows = IV_NAMES.map((n, i) => { const p = st.per[n] || [0, 0]; return h('tr', {}, h('td', {}, IV_LONG[i]), h('td', {}, p[0]), h('td', {}, p[1]), h('td', {}, pct(p[0], p[1]))); });
    m.append(h('table', { class: 'stats' }, h('tr', {}, h('th', {}, 'Interval'), h('th', {}, 'Right'), h('th', {}, 'Wrong'), h('th', {}, '%')), rows));
  },
  render2() { const el = $('#ivscore'), s = this.since(); if (el) el.replaceChildren('Score ', h('b', {}, pct(s.right, s.wrong)), ' · ', s.right + ' right, ' + s.wrong + ' wrong'); },
};

// ---------------------------------------------------------------- 2 Chord tones
const ChordTones = {
  id: 'ct', title: 'Chord tones', levels: CT_LEVELS,
  sub: 'A chord plays, then one of its notes somewhere on the keyboard. Say which part of the chord it is. To pass a level: 12 clean in a Today set, or 28 of 30 right first time.',
  make(L) {
    const ci = pick(L.chords); const c = CHORDS[ci];
    const root = 48 + rnd(12);
    const ri = rnd(c.iv.length);
    const pc = (root + c.iv[ri]) % 12;
    const octs = []; for (let m = 24; m <= 96; m++) if (m % 12 === pc) octs.push(m);
    return { ci, root, role: c.roles[ri], tone: pick(octs), chordMidis: c.iv.map((x) => root + x), name: c.name };
  },
  play(q) { Audio.hush(); Audio.chord([q.root - 12].concat(q.chordMidis), 0, 1.5, 0.45); Audio.note(q.tone, 1.9, 1.6, 0.75); },
  extraButtons(q) {
    return [h('button', { on: { click: () => { Audio.hush(); Audio.chord([q.root - 12].concat(q.chordMidis), 0, 1.5, 0.45); } } }, 'Chord'),
      h('button', { on: { click: () => { Audio.hush(); Audio.note(q.tone, 0, 1.6, 0.75); } } }, 'Note')];
  },
  ui(q, r) {
    const all = r.level.chords.length > 1;
    const roles = all ? ['R', '2', '3', '4', '5', '7'] : CHORDS[r.level.chords[0]].roles;
    const msg = h('div', { class: 'msg' }, all ? 'Chord: ' + q.name : 'Which chord note?');
    const pick = (role, b) => {
      if (role === q.role) { flash(b, true); msg.textContent = '✓ ' + ROLE_LABEL[q.role]; showOnPiano([[q.tone, ROLE_LABEL[q.role]]], true); questionDone(); }
      else { flash(b, false); wrongTry(); msg.textContent = (role ? '✗ not the ' + ROLE_LABEL[role] : '✗ that note is not in the chord') + ' - listen again'; refreshBar(); setTimeout(() => this.play(q), 900); }
    };
    const c = CHORDS[q.ci];
    return h('div', {}, msg, answerGrid(roles.map((x) => ROLE_LABEL[x]), roles.map(() => true), (i, b) => pick(roles[i], b)),
      pianoUI({ lo: 45, hi: 84, marks: q.chordMidis, label: '•', onKey: (m, k) => { const rel = ((m - q.root) % 12 + 12) % 12; const i = c.iv.findIndex((x) => x % 12 === rel); pick(i >= 0 ? c.roles[i] : null, k); } }));
  },
};
function refreshBar() { const r = App.run; const el = $('#mstat'); if (r && el) el.replaceWith(musicStatus(r)); }

// ---------------------------------------------------------------- 3 Progressions
const Progressions = {
  id: 'pr', title: 'Progressions', levels: PR_LEVELS,
  sub: 'Four chords in a major key, always starting on I. Name chords 2, 3 and 4 by degree. A new key every 10 questions, round the circle of fifths.',
  make(L, qi, r) {
    const key = MAJOR_KEYS[(r.li * 3 + Math.floor(qi / KEY_EVERY)) % 12];
    const seq = ['I'];
    // repeats allowed (level 1 has only I and V), but never the same chord four times
    do { seq.length = 1; while (seq.length < 4) seq.push(pick(L.pool)); } while (seq.every((d) => d === 'I'));
    // voice the chords close to each other, with the root in the bass
    const tonic = 48 + key[1] - (key[1] > 6 ? 12 : 0); // keeps the key centre near C3-F#3
    let prev = null; const voicings = seq.map((d) => {
      const c = PR_DEG[d]; const pcs = c.q.map((x) => (tonic + c.r + x) % 12);
      let best = null, bestCost = 1e9;
      for (let inv = 0; inv < 3; inv++) for (let base = 52; base <= 64; base++) {
        if (base % 12 !== pcs[inv]) continue;
        const v = [0, 1, 2].map((k) => { const pc = pcs[(inv + k) % 3]; let m = base; while (m % 12 !== pc) m++; return m; });
        for (let k = 1; k < 3; k++) while (v[k] <= v[k - 1]) v[k] += 12;
        const centre = (v[0] + v[2]) / 2; const cost = prev ? v.reduce((s, m, k) => s + Math.abs(m - prev[k]), 0) : Math.abs(centre - 62);
        if (cost < bestCost) { bestCost = cost; best = v; }
      }
      prev = best; let bass = tonic + c.r - 12; while (bass > 47) bass -= 12; while (bass < 36) bass += 12;
      return [bass].concat(best);
    });
    return { keyName: key[0], seq, voicings, pool: L.pool };
  },
  play(q, r, first) {
    Audio.hush();
    q.voicings.forEach((v, i) => Audio.chord(v, i * 1.05, 1.0, 0.45));
  },
  ui(q) {
    const msg = h('div', { class: 'msg' }, 'Chord ' + (q.step + 2) + '?');
    const slots = h('div', { class: 'slots' }, q.seq.map((d, i) => h('div', { class: 'slot' + (i === 0 || i <= q.step ? ' ok' : '') + (i === q.step + 1 ? ' cur' : '') }, i === 0 || i <= q.step ? d : '?')));
    const order = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
    const pick = (deg, b) => {
      const want = q.seq[q.step + 1]; const i = order.indexOf(deg);
      if (deg === want) {
        flash(b, true); q.step++; const shown = q.voicings[q.step].map((m, j) => [m, j === 0 ? want : '']);
        if (q.step >= 3) { msg.textContent = '✓ ' + q.seq.join(' – '); slots.lastChild.className = 'slot ok'; slots.lastChild.textContent = want; showOnPiano(shown); questionDone(); }
        else { RunView.render($('#main')); showOnPiano(shown, true); }
      } else { flash(b, false); wrongTry(); msg.textContent = '✗ chord ' + (q.step + 2) + ' is not ' + (deg || 'that') + ' - listen again'; refreshBar(); setTimeout(() => this.play(q), 900); }
    };
    const tonicPc = ((q.voicings[0][0]) % 12 + 12) % 12; const byRoot = { 0: 'I', 2: 'ii', 4: 'iii', 5: 'IV', 7: 'V', 9: 'vi', 11: 'vii°' };
    return h('div', {}, slots, msg, answerGrid(order, order.map((d) => q.pool.includes(d)), (i, b) => pick(order[i], b)),
      h('div', { class: 'kv', style: 'text-align:center' }, 'Piano: the I chord is shown - click the ROOT of the chord you hear'),
      pianoUI({ lo: 45, hi: 84, marks: q.voicings[0].filter((m) => m >= 45), label: 'I', onKey: (m, k) => { const d = byRoot[((m - tonicPc) % 12 + 12) % 12]; pick(d && q.pool.includes(d) ? d : (d || null), k); } }));
  },
};

// ---------------------------------------------------------------- 4 Scale degrees (Degrees + Melodies) and Free play
function dgKey(li, qi) { const L = DG_LEVELS[li]; const f = FAMILIES[L.fam]; return f.keys[(L.n * 3 + Math.floor(qi / KEY_EVERY)) % 12]; }
function dgNoteMidi(pc, semis, near) {
  // a note for degree `semis` of key pc: anywhere on the 88 keys A0-C8 (4 Dec, his ask), or close to `near` for melodies
  const c = []; for (let m = 21; m <= 108; m++) if (((m - pc - semis) % 12 + 12) % 12 === 0) c.push(m);
  if (near == null) return pick(c);
  c.sort((a, b) => Math.abs(a - near) - Math.abs(b - near));
  return c[0]; // the closest one: never more than 11 semitones from the note before
}
// the reference "1" stays in the middle: the tonic nearest D4
const dgRefMidi = (pc) => { let m = 57; while (((m - pc) % 12 + 12) % 12) m++; return m; }; // A3..G#4
// the top of the piano is much quieter: lift it to the level of the old G3-G5 range (measured 4 Dec, K-weighted).
// [highest note, dB of lift]
const DG_LIFT = [[79, 0], [82, 3.7], [85, 6], [88, 0], [97, 6], [103, 10.3], [108, 13.3]];
const dgGain = (m) => Math.pow(10, DG_LIFT.find((x) => m <= x[0])[1] / 20);
function playCadence(fam, pc, at = 0) {
  const tonic = 48 + pc - (pc > 6 ? 12 : 0); // F#3..F3 region
  FAMILIES[fam].cad.forEach((ch, i) => {
    let bass = tonic + ch[0] - 12; if (bass > 52) bass -= 12;
    Audio.chord([bass].concat(ch.map((x) => tonic + 12 + x - (x >= 7 ? 12 : 0))), at + i * 0.75, 0.75, 0.42);
  });
  return at + FAMILIES[fam].cad.length * 0.75 + 0.5;
}
function circleUI(q, enabledSemis, onPick, centre) {
  const box = h('div', { class: 'circle' });
  CIRCLE.forEach((s, i) => {
    const a = (i / 12) * 2 * Math.PI - Math.PI / 2;
    const b = h('button', { disabled: !enabledSemis.includes(s), style: `left:${50 + 39 * Math.cos(a)}%;top:${50 + 39 * Math.sin(a)}%;--c:hsl(${i * 30},62%,56%)` }, DEG_LABEL[s]);
    b.addEventListener('click', () => { const r = App.run; if (r && (r.done || (r.cur && r.cur.finished))) return; onPick(s, b); });
    box.append(b);
  });
  box.append(h('div', { class: 'mid' }, centre));
  return box;
}
const degLevelName = (i) => DEG_LABEL[FAMILIES[DG_LEVELS[i].fam].order[DG_LEVELS[i].n]];
const Degrees = {
  id: 'dg', title: 'Scale degrees', levels: DG_LEVELS,
  sub: 'One note over the drone - name its degree by how it feels in the key. Each level adds one degree. A short cadence plays before every new key (every 10 questions).',
  group: (i) => DG_LEVELS[i].fam, groupName: (i) => FAMILIES[DG_LEVELS[i].fam].name, levelName: (i) => 'adds ' + degLevelName(i),
  make(L, qi, r) {
    const key = dgKey(r.li, qi);
    return { keyName: key[0], pc: key[1], fam: L.fam, cadence: qi % KEY_EVERY === 0, notes: [pick(L.pool)].map((s) => ({ s, m: dgNoteMidi(key[1], s) })), pool: L.pool };
  },
  play(q, r, first) {
    Audio.hush(); Audio.droneOn(q.pc);
    let t = 0.6;
    if (q.cadence && (first || q.cadenceAgain)) t = playCadence(q.fam, q.pc, 0.3);
    q.notes.forEach((n, i) => Audio.note(n.m, t + i * 0.7, 0.9, 0.7 * dgGain(n.m)));
  },
  extraButtons(q) { return [h('button', { on: { click: () => { Audio.hush(); Audio.droneOn(q.pc); playCadence(q.fam, q.pc, 0.1); } } }, 'Cadence'),
    h('button', { on: { click: () => { Audio.hush(); Audio.droneOn(q.pc); Audio.note(dgRefMidi(q.pc), 0.05, 1.2, 0.7); } } }, 'Play 1')]; },
  ui(q) {
    const msg = h('div', { class: 'msg' }, q.notes.length > 1 ? 'Note ' + (q.step + 1) + ' of ' + q.notes.length : 'Which degree?');
    const slots = q.notes.length > 1 ? h('div', { class: 'slots' }, q.notes.map((n, i) => h('div', { class: 'slot' + (i < q.step ? ' ok' : '') + (i === q.step ? ' cur' : '') }, i < q.step ? DEG_LABEL[n.s] : '?'))) : null;
    const circ = circleUI(q, q.pool, (s, b) => {
      const want = q.notes[q.step].s;
      if (s === want) {
        flash(b, true); q.step++; const sofar = q.notes.slice(0, q.step).map((n) => [n.m, DEG_LABEL[n.s]]); q.shown = sofar;
        if (q.step >= q.notes.length) { msg.textContent = '✓ ' + q.notes.map((n) => DEG_LABEL[n.s]).join(' '); if (slots) { slots.lastChild.className = 'slot ok'; slots.lastChild.textContent = DEG_LABEL[want]; } keys.jump(); questionDone(); }
        else { q.oct = octaveFor(q.oct || 0, sofar.map((x) => x[0])); RunView.render($('#main')); }
      } else {
        flash(b, false); wrongTry(); refreshBar();
        msg.textContent = '✗ not ' + DEG_LABEL[s] + ' - listen again';
        setTimeout(() => this.play(q, App.run, false), 500);
      }
    }, h('div', {}, h('b', {}, q.keyName), FAMILIES[q.fam].name.toLowerCase()));
    const pickS = [...circ.querySelectorAll('button')]; // circle order = CIRCLE
    const keys = octavePiano(q, { marks: dgRefMidi(q.pc), allowed: q.pool.map((s) => (q.pc + s) % 12), onKey: (m, k) => { const s = ((m - q.pc) % 12 + 12) % 12; const b = pickS[CIRCLE.indexOf(s)]; if (!b || q.step >= q.notes.length) return; const ok = s === q.notes[q.step].s; flash(k, ok); b.click(); } });
    return h('div', {}, circ, slots, msg, keys.el);
  },
};
const Melodies = Object.assign({}, Degrees, {
  id: 'ml', title: 'Melodies',
  sub: 'A short phrase of 3 notes over the drone - name each note in order. Same levels as Degrees, with their own progress.',
  make(L, qi, r) {
    const key = dgKey(r.li, qi);
    const notes = []; let prev = null;
    for (let i = 0; i < 3; i++) { const s = pick(L.pool); const m = dgNoteMidi(key[1], s, prev); notes.push({ s, m }); prev = m; }
    return { keyName: key[0], pc: key[1], fam: L.fam, cadence: qi % KEY_EVERY === 0, notes, pool: L.pool };
  },
});
const FreePlay = {
  fam: 0, key: 0,
  render(m) {
    const f = FAMILIES[this.fam]; if (this.key >= f.keys.length) this.key = 0;
    const key = f.keys[this.key];
    const famSel = h('select', { on: { change: (e) => { this.fam = +e.target.value; this.key = 0; Audio.droneOff(); render(); } } },
      FAMILIES.map((x, i) => h('option', { value: i, selected: i === this.fam }, x.name)));
    const keySel = h('select', { on: { change: (e) => { this.key = +e.target.value; render(); this.drone(); } } },
      f.keys.map((k, i) => h('option', { value: i, selected: i === this.key }, k[0])));
    const vol = h('input', { type: 'range', min: 0, max: 1, step: 0.05, value: Audio.droneVol, on: { input: (e) => Audio.setDroneVol(+e.target.value) } });
    const scale = [0].concat(f.order);
    m.append(h('h2', {}, 'Free play'), h('div', { class: 'sub' }, 'Tap a degree to hear it over the drone. No score.'),
      h('div', { class: 'card' },
        h('div', { class: 'row' }, famSel, keySel, 'drone', vol,
          h('button', { class: 'main', style: 'background:var(--panel2);color:var(--accent);border:1px solid var(--accent);border-radius:10px;padding:6px 12px', on: { click: () => { this.drone(); playCadence(this.fam, key[1], 0.1); } } }, 'Cadence'),
          h('button', { style: 'background:var(--panel2);color:var(--text);border:1px solid var(--line);border-radius:10px;padding:6px 12px', on: { click: () => Audio.droneOff() } }, 'Drone off')),
        circleUI({}, CIRCLE, async (s, b) => { await this.drone(); flash(b, scale.includes(s)); const m = dgNoteMidi(key[1], s); Audio.note(m, 0, 1.2, 0.7 * dgGain(m)); },
          h('div', {}, h('b', {}, key[0]), 'bright = in the scale'))));
    m.querySelectorAll('.circle button').forEach((b, i) => { if (!scale.includes(CIRCLE[i])) b.style.opacity = '.45'; });
  },
  async drone() { await Audio.start(); Audio.droneOn(FAMILIES[this.fam].keys[this.key][1]); },
};

// ---------------------------------------------------------------- start
document.querySelectorAll('#nav button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
$('#ver').textContent = VERSION;
// for the diagnostic and for testing from the console
window.EAR = { VERSION, CHORDS, CT_LEVELS, PR_LEVELS, DG_LEVELS, FAMILIES, MAJOR_KEYS, MINOR_KEYS, ChordTones, Progressions, Degrees, Melodies, Intervals, Store, Audio, App, dgKey };
// start after every script has loaded (today.js comes last)
const boot = () => Store.load().then(() => {
  const sw = h('label', { class: 'kv', style: 'display:flex;gap:6px;align-items:center;cursor:pointer' }, h('input', { type: 'checkbox', checked: autoNext() }), 'auto-next when right');
  sw.firstChild.addEventListener('change', (e) => { Store.p.autoNext = e.target.checked; Store.save(); });
  $('header').insertBefore(sw, $('#save'));
  let t = 'today'; try { t = localStorage.getItem('ear-tab') || 'today'; } catch (e) {}
  setTab(['iv', 'ct', 'pr', 'dg', 'en', 'today'].includes(t) ? t : 'today');
});
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
