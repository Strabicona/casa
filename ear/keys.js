// Ear - Free play keyboard (his ask, 28 Nov): a full 88-key piano played from the computer keyboard the way
// Ableton Live 12's Computer MIDI Keyboard does it - notes on the upper half of the keyboard
// (A S D F G H J K L ; ' = white keys C..F, W E T Y U O P = black keys), Z / X = octave down / up,
// C / V = velocity down / up (steps of 20, default 100), Ableton note names (middle C = C3), starting at C3.
// Extra: Space = sustain pedal while held. Notes rise from the keys like an upside-down waterfall,
// each in the colour of its key on his circle-of-fifths chart (C red, G orange, D yellow ...).
(function () {
  // colours sampled from his chart (Atlas/Notes/Circle of Fifths, circle-of-fifths-diagram.png), in fifths order
  const FIFTHS = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5];
  const COF = ['#f03331', '#eaa323', '#ffcf1d', '#98bf65', '#648d5e', '#50bac0', '#3fcbf4', '#525e9a', '#2d3192', '#9e5ba0', '#c0699f', '#e93c95'];
  const colourOf = (m) => COF[FIFTHS.indexOf(((m % 12) + 12) % 12)];
  const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const nameOf = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 2); // Ableton: MIDI 60 = C3
  const BLACK = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
  // Ableton's map: key -> semitones above the octave's C
  // two layouts, by physical key (works the same on his Portuguese keyboard):
  //  'two' (default, his ask 28 Nov: two full octaves on two rows, whites on one, blacks on the one above) -
  //        whites on the Q row from Tab: Tab Q W E R T Y U I O P [ ] and the key at its end (Enter on his keyboard,
  //        on his Portuguese keyboard) = C..B, C..B; blacks on the number row between them: 1 2 4 5 6 8 9 - = Backspace.
  //        octave = left / right arrows, velocity = down / up arrows.
  //  'ableton' - Live 12's own: A..' whites, W E T Y U O P blacks, Z/X octave, C/V velocity.
  const LAYOUTS = {
    two: { Tab: 0, Digit1: 1, KeyQ: 2, Digit2: 3, KeyW: 4, KeyE: 5, Digit4: 6, KeyR: 7, Digit5: 8, KeyT: 9, Digit6: 10, KeyY: 11,
      KeyU: 12, Digit8: 13, KeyI: 14, Digit9: 15, KeyO: 16, KeyP: 17, Minus: 18, BracketLeft: 19, Equal: 20, BracketRight: 21, Backspace: 22, Enter: 23 },
    ableton: { KeyA: 0, KeyW: 1, KeyS: 2, KeyE: 3, KeyD: 4, KeyF: 5, KeyT: 6, KeyG: 7, KeyY: 8, KeyH: 9, KeyU: 10, KeyJ: 11, KeyK: 12, KeyO: 13, KeyL: 14, KeyP: 15, Semicolon: 16, Quote: 17 },
  };
  const CTRL = { two: { ArrowLeft: 'o-', ArrowRight: 'o+', ArrowDown: 'v-', ArrowUp: 'v+' }, ableton: { KeyZ: 'o-', KeyX: 'o+', KeyC: 'v-', KeyV: 'v+' } };
  // what is printed on each physical key - US labels, replaced by his real layout when the browser can tell (Chrome can)
  const LABEL = { Tab: '⇥', Enter: '↵', Backspace: '⌫', Minus: '-', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Equal: '=' };
  const label = (code) => (K.layoutMap && K.layoutMap.get(code) ? K.layoutMap.get(code).toUpperCase() : LABEL[code] || code.replace(/^Key|^Digit/, ''));
  const LO = 21, HI = 108; // A0..C8, the full piano

  const K = {
    oct: 3, vel: 100, sustain: false, pedal: false, lay: 'two', layoutMap: null,
    down: new Map(),   // what is held: id (key letter or pointer) -> { m, voice, bar }
    sounding: new Map(), // midi -> count held
    voices: [],        // voices kept by the pedal
    bars: [], sparks: [], cv: null, raf: 0, info: null,

    base() { return 12 * (this.oct + 2); }, // MIDI of the C that A plays
    noteOn(m, id) {
      if (m < 0 || m > 127) return;
      const A = Audio; if (!A.ctx) return;
      const keys = Object.keys(A.buffers).map(Number); let voice = null;
      if (keys.length) {
        let best = keys[0]; for (const k of keys) if (Math.abs(k - m) < Math.abs(best - m)) best = k;
        const t = A.ctx.currentTime + 0.005;
        const s = A.ctx.createBufferSource(); s.buffer = A.buffers[best]; s.playbackRate.value = Math.pow(2, (m - best) / 12);
        const lp = A.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800 + Math.pow(this.vel / 127, 2) * 16000; // softer = darker, like a real piano
        const g = A.ctx.createGain(); g.gain.setValueAtTime(Math.pow(this.vel / 127, 1.5) * 0.9, t);
        s.connect(lp); lp.connect(g); g.connect(A.out); s.start(t);
        voice = { s, g };
      }
      const bar = { m, t0: performance.now(), t1: 0, v: this.vel };
      this.bars.push(bar); this.burst(m);
      this.down.set(id, { m, voice, bar });
      this.sounding.set(m, (this.sounding.get(m) || 0) + 1);
      this.status();
    },
    release(voice) {
      if (!voice) return; const A = Audio; const t = A.ctx.currentTime;
      try { voice.g.gain.cancelScheduledValues(t); voice.g.gain.setTargetAtTime(0, t, 0.08); voice.s.stop(t + 0.6); } catch (e) {}
    },
    noteOff(id) {
      const d = this.down.get(id); if (!d) return; this.down.delete(id);
      d.bar.t1 = performance.now();
      const n = (this.sounding.get(d.m) || 1) - 1; if (n) this.sounding.set(d.m, n); else this.sounding.delete(d.m);
      if (this.sustain || this.pedal) this.voices.push(d.voice); else this.release(d.voice);
      this.status();
    },
    pedalUp() { this.voices.forEach((v) => this.release(v)); this.voices = []; },
    allOff() { [...this.down.keys()].forEach((id) => this.noteOff(id)); this.pedal = false; this.pedalUp(); },
    burst(m) {
      const r = this.keyRect(m); if (!r) return;
      for (let i = 0; i < 14; i++) this.sparks.push({ x: r.x + r.w / 2 + (Math.random() - 0.5) * r.w, y: this.fallH, vx: (Math.random() - 0.5) * 70, vy: -60 - Math.random() * 160, life: 1, c: colourOf(m) });
    },

    // ---------------------------------------------------------------- layout and drawing
    layout() {
      const cv = this.cv; const W = cv.clientWidth; const dpr = window.devicePixelRatio || 1;
      const H = Math.round(Math.max(380, Math.min(560, W * 0.52)));
      cv.style.height = H + 'px'; cv.width = W * dpr; cv.height = H * dpr;
      this.W = W; this.H = H; this.dpr = dpr; this.keyH = Math.round(Math.min(150, H * 0.3)); this.fallH = H - this.keyH;
      const whites = []; for (let m = LO; m <= HI; m++) if (!BLACK[m % 12]) whites.push(m);
      this.ww = W / whites.length; this.whites = whites;
    },
    keyRect(m) {
      if (m < LO || m > HI || !this.ww) return null;
      if (!BLACK[m % 12]) { const i = this.whites.indexOf(m); return { x: i * this.ww, w: this.ww, h: this.keyH, black: false }; }
      const i = this.whites.indexOf(m - 1); const w = this.ww * 0.62; return { x: (i + 1) * this.ww - w / 2, w, h: this.keyH * 0.62, black: true };
    },
    hit(x, y) {
      if (y < this.fallH) return null; const yy = y - this.fallH;
      for (let m = LO; m <= HI; m++) { if (!BLACK[m % 12]) continue; const r = this.keyRect(m); if (x >= r.x && x <= r.x + r.w && yy <= r.h) return m; }
      const i = Math.floor(x / this.ww); return this.whites[Math.max(0, Math.min(this.whites.length - 1, i))];
    },
    letterFor(m) { const d = m - this.base(); return Object.entries(LAYOUTS[this.lay]).filter(([, v]) => v === d).map(([c]) => label(c)).join(' '); },
    span() { return Math.max(...Object.values(LAYOUTS[this.lay])); },
    draw() {
      if (!this.cv || !this.cv.isConnected) { this.raf = 0; return; }
      this.raf = requestAnimationFrame(() => this.draw());
      const c = this.cv.getContext('2d'); const { W, H, dpr, fallH, keyH } = this; const now = performance.now(); const SPEED = fallH / 3400; // a note takes ~3.4 s to reach the top
      const dt = Math.min(0.05, (now - (this.lastT || now)) / 1000); this.lastT = now;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      // background: deep night with faint octave lines
      const bg = c.createLinearGradient(0, 0, 0, fallH); bg.addColorStop(0, '#0b0a12'); bg.addColorStop(1, '#16131d');
      c.fillStyle = bg; c.fillRect(0, 0, W, fallH);
      c.strokeStyle = 'rgba(255,255,255,0.045)'; c.lineWidth = 1;
      for (let m = 24; m <= HI; m += 12) { const r = this.keyRect(m); c.beginPath(); c.moveTo(Math.round(r.x) + 0.5, 0); c.lineTo(Math.round(r.x) + 0.5, fallH); c.stroke(); }
      // the computer keyboard's range, a soft band
      const r0 = this.keyRect(Math.max(LO, this.base())), r1 = this.keyRect(Math.min(HI, this.base() + this.span()));
      if (r0 && r1) { const g = c.createLinearGradient(0, fallH - 60, 0, fallH); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.05)'); c.fillStyle = g; c.fillRect(r0.x, fallH - 60, r1.x + r1.w - r0.x, 60); }
      // the notes, flowing up
      c.save(); c.globalCompositeOperation = 'lighter';
      this.bars = this.bars.filter((b) => {
        const r = this.keyRect(b.m); if (!r) return false;
        const top = fallH - (now - b.t0) * SPEED; const bottom = b.t1 ? fallH - (now - b.t1) * SPEED : fallH;
        if (bottom < -40) return false;
        const col = colourOf(b.m); const a = (0.45 + 0.55 * (b.v / 127)) * Math.max(0.15, Math.min(1, (bottom + 40) / (fallH * 0.9))); // fades as it rises
        const x = r.x + (r.black ? 0 : r.w * 0.12), w = r.black ? r.w : r.w * 0.76;
        const g = c.createLinearGradient(0, top, 0, bottom); g.addColorStop(0, col + '00'); g.addColorStop(Math.min(0.5, 60 / Math.max(60, bottom - top)), col + 'cc'); g.addColorStop(1, col);
        c.globalAlpha = a; c.shadowColor = col; c.shadowBlur = 18; c.fillStyle = g;
        const y0 = Math.max(-40, top), hh = Math.max(4, bottom - y0); const rad = Math.min(w / 2, 6);
        c.beginPath(); if (c.roundRect) c.roundRect(x, y0, w, hh, rad); else c.rect(x, y0, w, hh); c.fill();
        if (!b.t1) { c.shadowBlur = 30; c.globalAlpha = 0.9; c.fillStyle = col; c.fillRect(x - 2, fallH - 3, w + 4, 3); } // glow where it leaves the key
        return true;
      });
      // sparks
      c.shadowBlur = 0;
      this.sparks = this.sparks.filter((p) => { p.life -= dt * 1.4; if (p.life <= 0) return false; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt;
        c.fillStyle = p.c; c.globalAlpha = p.life * 0.25; c.beginPath(); c.arc(p.x, p.y, 4 + p.life * 3, 0, Math.PI * 2); c.fill();
        c.globalAlpha = p.life; c.beginPath(); c.arc(p.x, p.y, 1.2 + p.life * 1.3, 0, Math.PI * 2); c.fill(); return true; });
      c.restore();
      // the keyboard
      c.fillStyle = '#0a090c'; c.fillRect(0, fallH, W, keyH);
      for (const m of this.whites) {
        const r = this.keyRect(m); const on = this.sounding.has(m); const col = colourOf(m);
        const g = c.createLinearGradient(0, fallH, 0, H); g.addColorStop(0, on ? col : '#f3efe6'); g.addColorStop(1, on ? col : '#ddd6c8');
        c.fillStyle = g; c.fillRect(r.x + 0.5, fallH, r.w - 1, keyH - 2);
        c.fillStyle = col; c.globalAlpha = on ? 0 : 0.85; c.fillRect(r.x + 2, H - 7, r.w - 4, 4); c.globalAlpha = 1; // his colour, as a strip
        if (m % 12 === 0) { c.fillStyle = on ? '#111' : '#8a8479'; c.font = '9px ui-sans-serif, system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(nameOf(m), r.x + r.w / 2, H - 13); }
        const L = this.letterFor(m); if (L) { c.fillStyle = on ? '#111' : '#4a453d'; c.font = '700 11px ui-sans-serif, system-ui, sans-serif'; c.textAlign = 'center'; L.split(' ').forEach((t, i) => c.fillText(t, r.x + r.w / 2, H - 28 - i * 13)); }
      }
      for (let m = LO; m <= HI; m++) {
        if (!BLACK[m % 12]) continue; const r = this.keyRect(m); const on = this.sounding.has(m); const col = colourOf(m);
        const g = c.createLinearGradient(0, fallH, 0, fallH + r.h); g.addColorStop(0, on ? col : '#2a2730'); g.addColorStop(1, on ? col : '#121016');
        c.fillStyle = g; c.beginPath(); if (c.roundRect) c.roundRect(r.x, fallH - 1, r.w, r.h, [0, 0, 3, 3]); else c.rect(r.x, fallH - 1, r.w, r.h); c.fill();
        c.fillStyle = col; c.globalAlpha = on ? 0 : 0.9; c.fillRect(r.x + 2, fallH + r.h - 5, r.w - 4, 3); c.globalAlpha = 1;
        const L = this.letterFor(m); if (L) { c.fillStyle = on ? '#111' : '#cfc8bb'; c.font = '700 10px ui-sans-serif, system-ui, sans-serif'; c.textAlign = 'center'; L.split(' ').forEach((t, i) => c.fillText(t, r.x + r.w / 2, fallH + r.h - 10 - i * 12)); }
      }
      // top edge shadow of the keys
      const sh = c.createLinearGradient(0, fallH, 0, fallH + 8); sh.addColorStop(0, 'rgba(0,0,0,0.45)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = sh; c.fillRect(0, fallH, W, 8);
    },

    // ---------------------------------------------------------------- what is held: note names and chord
    chordName() {
      const ms = [...this.sounding.keys()].sort((a, b) => a - b); if (!ms.length) return '';
      const pcs = [...new Set(ms.map((m) => m % 12))];
      const notes = ms.map(nameOf).join(' ');
      if (pcs.length >= 3) for (const root of [ms[0] % 12].concat(pcs)) {
        const rel = pcs.map((p) => (p - root + 12) % 12).sort((a, b) => a - b).join(',');
        const c = CHORDS.find((x) => x.iv.map((v) => v % 12).sort((a, b) => a - b).join(',') === rel);
        if (c) return h('span', {}, h('b', { style: 'color:' + colourOf(root) }, NAMES[root] + ' ' + c.name.toLowerCase()), (root !== ms[0] % 12 ? ' / ' + NAMES[ms[0] % 12] + ' bass' : '') + ' · ' + notes);
      }
      if (pcs.length === 2) { const d = Math.abs(ms[ms.length - 1] - ms[0]); const iv = d >= 1 && d <= 12 ? IV_LONG_K[d - 1] : (d % 12 ? IV_LONG_K[(d % 12) - 1] + ' + octave' : 'octaves'); return h('span', {}, h('b', {}, iv), ' · ' + notes); }
      return notes;
    },
    status() {
      if (!this.info) return;
      const held = this.chordName();
      this.info.oct.textContent = 'C' + this.oct; this.info.vel.textContent = this.vel;
      this.info.ped.classList.toggle('on', this.sustain || this.pedal);
      this.info.held.innerHTML = ''; this.info.held.append(held || h('span', { style: 'color:var(--dim)' }, 'play something'));
    },
    shift(d) { const o = Math.max(-2, Math.min(8, this.oct + d)); if (o === this.oct) return; this.oct = o; this.save(); this.status(); },
    velo(d) { this.vel = Math.max(1, Math.min(127, d > 0 ? (this.vel === 1 ? 20 : this.vel + 20) : this.vel - 20)); this.save(); this.status(); },
    save() { try { localStorage.setItem('ear-keys', JSON.stringify({ oct: this.oct, vel: this.vel, layout: this.lay })); } catch (e) {} },
    load() { try { const s = JSON.parse(localStorage.getItem('ear-keys') || '{}'); if (s.oct != null) this.oct = s.oct; if (s.vel) this.vel = s.vel; if (LAYOUTS[s.layout]) this.lay = s.layout; } catch (e) {} },

    render(m) {
      Audio.start();
      const two = this.lay === 'two';
      if (!this.layoutMap && navigator.keyboard && navigator.keyboard.getLayoutMap) navigator.keyboard.getLayoutMap().then((m) => { this.layoutMap = m; }).catch(() => {});
      const chip = (label, keys, valEl, minus, plus) => h('div', { class: 'kchip' }, h('span', { class: 'kl' }, label), h('button', { on: { click: minus } }, h('kbd', {}, keys[0]), ' −'), valEl, h('button', { on: { click: plus } }, '+ ', h('kbd', {}, keys[1])));
      const oct = h('b', {}), vel = h('b', {}), held = h('div', { class: 'kheld' });
      const ped = h('button', { class: 'kped', title: 'Hold Space for the sustain pedal, or click to keep it on', on: { click: () => { this.sustain = !this.sustain; if (!this.sustain && !this.pedal) this.pedalUp(); this.status(); } } }, 'Sustain ', h('kbd', {}, 'Space'));
      this.info = { oct, vel, held, ped };
      this.cv = h('canvas', { class: 'kcv' });
      m.append(h('h2', {}, 'Free play'),
        h('div', { class: 'sub' }, two ? 'Two full octaves on two rows, like a piano: the white keys run along the Q row from Tab to Enter (Tab = C, Q = D … ], Enter = B), the black keys sit on the number row between them (1 2, 4 5 6, 8 9, - = ⌫). ← → move the octave, ↓ ↑ the velocity. Each note rises in its circle-of-fifths colour.'
          : 'Ableton\'s own layout: A S D F G H J K L are the white keys from C, W E T Y U O P the black ones. Z / X move the octave, C / V the velocity.'),
        h('div', { class: 'card kcard' },
          h('div', { class: 'kbar' }, chip('Octave', two ? ['←', '→'] : ['Z', 'X'], oct, () => this.shift(-1), () => this.shift(1)), chip('Velocity', two ? ['↓', '↑'] : ['C', 'V'], vel, () => this.velo(-1), () => this.velo(1)), ped,
            h('div', { class: 'kchip', style: 'margin-left:auto' }, h('span', { class: 'kl' }, 'Layout'), ...[['two', '2 octaves'], ['ableton', 'Ableton']].map(([k, t]) => h('button', { class: this.lay === k ? 'on' : '', on: { click: () => { this.allOff(); this.lay = k; this.save(); render(); } } }, t)))),
          this.cv, held));
      this.layout(); this.status();
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); // so Enter / Space never press a button
      const pos = (e) => { const b = this.cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
      this.cv.addEventListener('pointerdown', (e) => { e.preventDefault(); Audio.start(); const [x, y] = pos(e); const n = this.hit(x, y); if (n == null) return; this.cv.setPointerCapture(e.pointerId); this.noteOn(n, 'p' + e.pointerId); });
      this.cv.addEventListener('pointermove', (e) => { const id = 'p' + e.pointerId; const d = this.down.get(id); if (!d) return; const [x, y] = pos(e); const n = this.hit(x, Math.max(y, this.fallH + 1)); if (n != null && n !== d.m) { this.noteOff(id); this.noteOn(n, id); } });
      const up = (e) => this.noteOff('p' + e.pointerId);
      this.cv.addEventListener('pointerup', up); this.cv.addEventListener('pointercancel', up);
      if (!this.raf) this.draw();
    },
    key(e, isDown) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (/INPUT|SELECT|TEXTAREA/.test((e.target && e.target.tagName) || '')) return;
      if (e.code === 'Space') { e.preventDefault(); if (e.repeat) return; this.pedal = isDown; if (!isDown && !this.sustain) this.pedalUp(); return this.status(); }
      const map = LAYOUTS[this.lay], ctl = CTRL[this.lay][e.code];
      if (!(e.code in map) && !ctl) return; e.preventDefault();
      const id = 'k' + e.code;
      if (!isDown) { this.noteOff(id); return; }
      if (e.repeat) return;
      Audio.start();
      if (ctl) return ctl[0] === 'o' ? this.shift(ctl[1] === '+' ? 1 : -1) : this.velo(ctl[1] === '+' ? 1 : -1);
      if (this.down.has(id)) return;
      this.noteOn(this.base() + map[e.code], id);
    },
  };
  const IV_LONG_K = ['minor 2nd', 'major 2nd', 'minor 3rd', 'major 3rd', 'perfect 4th', 'tritone', 'perfect 5th', 'minor 6th', 'major 6th', 'minor 7th', 'major 7th', 'octave'];
  K.load();
  document.addEventListener('keydown', (e) => { if (App.tab === 'kb') K.key(e, true); });
  document.addEventListener('keyup', (e) => { if (App.tab === 'kb') K.key(e, false); });
  window.addEventListener('blur', () => K.allOff());
  window.addEventListener('resize', () => { if (App.tab === 'kb' && K.cv) K.layout(); });
  window.KEYS = K;
})();
