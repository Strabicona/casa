// Ear - the EQ graph: a live spectrum with draggable EQ nodes. Built by Claude 28 Nov 2026 (his ask: "an actual UI,
// a frequency spectrum, a gap that counts as right if close enough, the closer the more points, visually pleasing").
//  - log frequency axis 20 Hz - 20 kHz, gain axis +-15 dB
//  - the live spectrum of what you are hearing right now (bypass, question or yours) behind everything
//  - your EQ curve with one glowing node per band: drag sideways for frequency, up/down for gain
//  - 4 Dec (his ask), opts.follow: with a mouse the window follows the cursor, no button held; a click parks it,
//    a click again picks it up. Touch screens drag, as before.
//  - after checking: the question's curve and the "close enough" zone around each answer
'use strict';

const EqGraph = (() => {
  const F_LO = 20, F_HI = 20000, G_MAX = 15, NPTS = 240;
  const freqs = new Float32Array(NPTS); for (let i = 0; i < NPTS; i++) freqs[i] = F_LO * Math.pow(F_HI / F_LO, i / (NPTS - 1));
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const G = {
    canvas: null, ctx: null, an: null, spec: null, opts: null, drag: -1, hover: -1, raf: 0, curveKey: '', curve: null, qCurve: null, qKey: '', pop: null,
    ensure() {
      if (this.canvas) return;
      const c = this.canvas = document.createElement('canvas'); c.className = 'eqg'; this.ctx = c.getContext('2d');
      c.addEventListener('pointerdown', (e) => this.down(e)); c.addEventListener('pointermove', (e) => this.move(e));
      c.addEventListener('pointerup', (e) => this.up(e)); c.addEventListener('pointerleave', () => { this.hover = -1; });
      c.addEventListener('dblclick', (e) => { if (this.opts && this.opts.follow) return; const i = this.hit(e); if (i >= 0 && this.opts && !this.opts.locked && !this.opts.gainFixed) this.opts.onChange(i, this.opts.bands[i].f, 0); });
    },
    // opts: { bands:[{f,g,q,type}], range:[lo,hi], gainSnap:[..]|null, gainFixed:bool, freeGain:bool, locked:bool, onChange(i,f,g), reveal:{bands, tol}|null, label }
    mount(container, opts) {
      this.ensure(); this.opts = opts; container.append(this.canvas);
      if (!this.an && EngAudio.ctx) { this.an = EngAudio.ctx.createAnalyser(); this.an.fftSize = 8192; this.an.smoothingTimeConstant = 0.82; this.spec = new Float32Array(this.an.frequencyBinCount); }
      if (this.an && EngAudio.out && !this.anConnected) { EngAudio.out.connect(this.an); this.anConnected = true; }
      // a second analyser on the original sound (before any question, tone or notch) - for screens that must not give the answer away
      if (!this.anPre && EngAudio.ctx && EngAudio.pre) { this.anPre = EngAudio.ctx.createAnalyser(); this.anPre.fftSize = 8192; this.anPre.smoothingTimeConstant = 0.82; EngAudio.pre.connect(this.anPre); }
      cancelAnimationFrame(this.raf); const loop = () => { if (this.canvas.isConnected) this.draw(); this.raf = requestAnimationFrame(loop); }; this.raf = requestAnimationFrame(loop);
    },
    // geometry
    box() { const r = this.canvas.getBoundingClientRect(); return { w: r.width, h: r.height, x0: 38, x1: r.width - 10, y0: 12, y1: r.height - 24 }; },
    fx(f, b) { return b.x0 + (b.x1 - b.x0) * Math.log(f / F_LO) / Math.log(F_HI / F_LO); },
    xf(x, b) { return F_LO * Math.pow(F_HI / F_LO, (x - b.x0) / (b.x1 - b.x0)); },
    gy(g, b) { return b.y0 + (b.y1 - b.y0) * (1 - (g + G_MAX) / (2 * G_MAX)); },
    yg(y, b) { return (1 - (y - b.y0) / (b.y1 - b.y0)) * 2 * G_MAX - G_MAX; },
    pos(e) { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; },
    hit(e) { const p = this.pos(e), b = this.box(); let best = -1, bd = 22; (this.opts.bands || []).forEach((bd0, i) => { const d = Math.hypot(this.fx(bd0.f, b) - p.x, this.gy(bd0.g, b) - p.y); if (d < bd) { bd = d; best = i; } }); return best; },
    // follow mode: where the cursor puts a band (never "off": the nearest real gain on that side)
    at(e, band) {
      const p = this.pos(e), b = this.box(), o = this.opts;
      let f = Math.max(o.range[0], Math.min(o.range[1], this.xf(p.x, b))); f = f >= 1000 ? Math.round(f / 10) * 10 : Math.round(f);
      let g = band.g;
      if (!o.gainFixed && o.gainSnap) { const y = this.yg(p.y, b); g = o.gainSnap.reduce((a, s) => (Math.abs(s - y) < Math.abs(a - y) ? s : a), o.gainSnap[0]); }
      return { f, g };
    },
    follows(e) { return !!(this.opts && this.opts.follow && !this.opts.locked && e.pointerType === 'mouse'); },
    next() { return this.opts.bands.findIndex((x) => !x.parked); }, // the band the cursor is carrying
    down(e) {
      if (this.follows(e)) {
        if (e.button !== 0) return;
        const o = this.opts, p = this.pos(e), b = this.box();
        const near = (list) => list.reduce((a, i) => { const d = Math.abs(this.fx(o.bands[i].f, b) - p.x); return !a || d < a.d ? { i, d } : a; }, null);
        const parked = o.bands.map((x, i) => i).filter((i) => o.bands[i].parked);
        const onDot = near(parked.filter((i) => Math.hypot(this.fx(o.bands[i].f, b) - p.x, this.gy(o.bands[i].g, b) - p.y) < 22));
        let i = onDot ? onDot.i : this.next(); if (i < 0) i = near(parked).i;
        this.drag = i; this.press = { x: p.x, y: p.y, wasParked: !!o.bands[i].parked, moved: false };
        this.canvas.setPointerCapture(e.pointerId);
        if (!this.press.wasParked) { const v = this.at(e, o.bands[i]); o.bands[i].parked = true; o.onChange(i, v.f, v.g); }
        return;
      }
      this.press = null;
      if (!this.opts || this.opts.locked) return; let i = this.hit(e);
      if (i < 0 && this.opts.bands.length === 1) i = 0; // one band: click anywhere moves it there
      if (i < 0) return; this.drag = i; this.canvas.setPointerCapture(e.pointerId); this.move(e);
    },
    move(e) {
      if (!this.opts) return;
      if (this.follows(e)) {
        const o = this.opts, p = this.pos(e);
        if (this.drag >= 0 && this.press) { // button held: dragging it, parked where you let go
          if (!this.press.moved && Math.hypot(p.x - this.press.x, p.y - this.press.y) < 5) return;
          this.press.moved = true; const v = this.at(e, o.bands[this.drag]); o.bands[this.drag].parked = true; o.onChange(this.drag, v.f, v.g); this.canvas.style.cursor = 'grabbing'; return;
        }
        const i = this.next(); this.hover = i >= 0 ? i : this.hit(e); this.canvas.style.cursor = i >= 0 ? 'crosshair' : 'pointer';
        if (i >= 0) { const v = this.at(e, o.bands[i]); o.onHover(i, v.f, v.g); }
        return;
      }
      if (this.drag < 0) { this.hover = this.hit(e); this.canvas.style.cursor = this.opts.locked ? 'default' : this.hover >= 0 || this.opts.bands.length === 1 ? 'grab' : 'default'; return; }
      const p = this.pos(e), b = this.box(), o = this.opts, band = o.bands[this.drag];
      let f = Math.max(o.range[0], Math.min(o.range[1], this.xf(p.x, b)));
      f = f >= 1000 ? Math.round(f / 10) * 10 : Math.round(f);
      let g = band.g;
      if (!o.gainFixed) { g = Math.max(-G_MAX, Math.min(G_MAX, this.yg(p.y, b)));
        if (o.gainSnap) { let best = 0; [0].concat(o.gainSnap).forEach((s) => { if (Math.abs(s - g) < Math.abs(best - g)) best = s; }); g = best; } else g = Math.round(g * 2) / 2; }
      this.canvas.style.cursor = 'grabbing'; o.onChange(this.drag, f, g);
    },
    up(e) {
      // a plain click on a parked window picks it up again
      if (this.press && this.drag >= 0 && this.press.wasParked && !this.press.moved && this.follows(e)) { const band = this.opts.bands[this.drag]; band.parked = false; const i = this.next(); const v = this.at(e, this.opts.bands[i]); this.opts.onHover(i, v.f, v.g); }
      this.press = null; if (this.drag >= 0) { try { this.canvas.releasePointerCapture(e.pointerId); } catch (x) {} } this.drag = -1; },
    // EQ curves from the real filter maths
    curveOf(bands) {
      const c = EngAudio.ctx; if (!c) return null; const out = new Float32Array(NPTS); const mag = new Float32Array(NPTS), ph = new Float32Array(NPTS);
      bands.forEach((bd) => { if (!bd.f || (!bd.g && (bd.type || 'peaking') === 'peaking')) return; const n = c.createBiquadFilter(); n.type = bd.type || 'peaking'; n.frequency.value = bd.f; n.Q.value = bd.q || 2; n.gain.value = bd.g || 0;
        n.getFrequencyResponse(freqs, mag, ph); for (let i = 0; i < NPTS; i++) out[i] += 20 * Math.log10(Math.max(mag[i], 1e-4)); });
      return out;
    },
    popPoints(text, ok) { this.pop = { text, ok, t: performance.now() }; },
    draw() {
      const cv = this.canvas, dpr = window.devicePixelRatio || 1, b = this.box();
      if (cv.width !== Math.round(b.w * dpr) || cv.height !== Math.round(b.h * dpr)) { cv.width = Math.round(b.w * dpr); cv.height = Math.round(b.h * dpr); }
      const x = this.ctx; x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, b.w, b.h);
      const acc = css('--accent') || '#35c4a8', good = css('--good') || '#4caf6a', dim = css('--dim') || '#8f877b', line = css('--line') || '#2c2a27';
      // background
      const bg = x.createLinearGradient(0, b.y0, 0, b.y1); bg.addColorStop(0, '#191816'); bg.addColorStop(1, '#141312'); x.fillStyle = bg; x.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
      // grid
      x.font = '10px ui-sans-serif, system-ui, sans-serif'; x.textAlign = 'center'; x.fillStyle = dim; x.lineWidth = 1;
      [31, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000].forEach((f) => { const px = Math.round(this.fx(f, b)) + 0.5; x.strokeStyle = line; x.beginPath(); x.moveTo(px, b.y0); x.lineTo(px, b.y1); x.stroke(); x.fillText(f >= 1000 ? f / 1000 + 'k' : f, px, b.y1 + 14); });
      x.textAlign = 'right'; [-12, -6, 0, 6, 12].forEach((g) => { const py = Math.round(this.gy(g, b)) + 0.5; x.strokeStyle = g === 0 ? '#3a3732' : line; x.beginPath(); x.moveTo(b.x0, py); x.lineTo(b.x1, py); x.stroke(); x.fillText((g > 0 ? '+' : '') + g, b.x0 - 6, py + 3); });
      const o = this.opts; if (!o) return;
      // games only: outside the range is dimmed. 4 Dec (his ask): no grey zone where you answer with a window
      const rg = o.window ? null : o.range; if (rg) { x.fillStyle = 'rgba(0,0,0,0.35)'; const a = this.fx(rg[0], b), z = this.fx(rg[1], b); if (a > b.x0 + 1) x.fillRect(b.x0, b.y0, a - b.x0 - 6, b.y1 - b.y0); if (z < b.x1 - 1) x.fillRect(z + 6, b.y0, b.x1 - z - 6, b.y1 - b.y0); }
      // live spectrum - 28 Nov (his ask): only while you listen to Bypass, so you judge the question by ear, not by eye
      const specOn = EngAudio.sel === 'bypass' || o.specOriginal || !!o.reveal; // 4 Dec (his ask): after answering, on everything
      const an = o.specOriginal && !o.reveal ? this.anPre : this.an;
      if (EngAudio.playing && !specOn) { x.textAlign = 'right'; x.font = '11px ui-sans-serif, system-ui, sans-serif'; x.fillStyle = dim; x.fillText('spectrum shows on Bypass only - use your ears', b.x1 - 8, b.y1 - 8); }
      if (an && EngAudio.playing && specOn) {
        an.getFloatFrequencyData(this.spec); const sr = EngAudio.ctx.sampleRate, bins = this.spec.length;
        const path = new Path2D(); let started = false;
        for (let px = b.x0; px <= b.x1; px += 2) { const f = this.xf(px, b); const i = Math.min(bins - 1, Math.max(1, Math.round(f / (sr / 2) * bins)));
          let v = 0, k = 0; for (let j = Math.max(1, i - 2); j <= Math.min(bins - 1, i + 2); j++) { v += this.spec[j]; k++; } v /= k;
          const t = Math.max(0, Math.min(1, (v + 100) / 80)); const py = b.y1 - t * (b.y1 - b.y0) * 0.92;
          if (!started) { path.moveTo(px, b.y1); path.lineTo(px, py); started = true; } else path.lineTo(px, py); }
        path.lineTo(b.x1, b.y1); path.closePath();
        const sg = x.createLinearGradient(0, b.y0, 0, b.y1); sg.addColorStop(0, 'rgba(53,196,168,0.30)'); sg.addColorStop(1, 'rgba(53,196,168,0.03)'); x.fillStyle = sg; x.fill(path);
      }
      // reveal: tolerance zones + the question's curve
      if (o.reveal) {
        o.reveal.bands.forEach((rb) => { if (!rb.f) return; const a = this.fx(rb.f / Math.pow(2, o.reveal.tol), b), z = this.fx(rb.f * Math.pow(2, o.reveal.tol), b);
          const zg = x.createLinearGradient(a, 0, z, 0); zg.addColorStop(0, 'rgba(76,175,106,0)'); zg.addColorStop(0.5, 'rgba(76,175,106,0.28)'); zg.addColorStop(1, 'rgba(76,175,106,0)'); x.fillStyle = zg; x.fillRect(a, b.y0, z - a, b.y1 - b.y0); });
        const key = JSON.stringify(o.reveal.bands); if (key !== this.qKey) { this.qKey = key; this.qCurve = this.curveOf(o.reveal.bands); }
        if (this.qCurve) { x.setLineDash([6, 5]); x.strokeStyle = good; x.lineWidth = 2; this.stroke(this.qCurve, b); x.setLineDash([]); }
      }
      // your curve
      const key = JSON.stringify(o.bands); if (key !== this.curveKey) { this.curveKey = key; this.curve = this.curveOf(o.bands); }
      if (this.curve && (!o.window || o.reveal)) { // 4 Dec (his ask): while answering with a window, no curve - it shows after Check
        const fillP = new Path2D(); fillP.moveTo(b.x0, this.gy(0, b)); for (let i = 0; i < NPTS; i++) fillP.lineTo(this.fx(freqs[i], b), this.gy(Math.max(-G_MAX, Math.min(G_MAX, this.curve[i])), b)); fillP.lineTo(b.x1, this.gy(0, b)); fillP.closePath();
        x.fillStyle = 'rgba(232,163,61,0.10)'; x.fill(fillP);
        x.shadowColor = 'rgba(232,163,61,0.6)'; x.shadowBlur = 10; x.strokeStyle = '#e8a33d'; x.lineWidth = 2.5; this.stroke(this.curve, b); x.shadowBlur = 0;
      }
      // your windows (the hunt): a soft band around each dot, as wide as what counts as right
      if (o.window) o.bands.forEach((bd) => { if (!bd.f || !bd.g) return; const a = this.fx(bd.f / Math.pow(2, o.window), b), z = this.fx(bd.f * Math.pow(2, o.window), b), m = this.fx(bd.f, b);
        const wg = x.createLinearGradient(a, 0, z, 0); wg.addColorStop(0, 'rgba(232,163,61,0.04)'); wg.addColorStop(0.5, 'rgba(232,163,61,0.22)'); wg.addColorStop(1, 'rgba(232,163,61,0.04)');
        x.fillStyle = wg; x.fillRect(a, b.y0, z - a, b.y1 - b.y0);
        x.strokeStyle = 'rgba(232,163,61,0.55)'; x.lineWidth = 1; x.setLineDash([3, 4]); [a, z].forEach((px) => { x.beginPath(); x.moveTo(Math.round(px) + 0.5, b.y0); x.lineTo(Math.round(px) + 0.5, b.y1); x.stroke(); }); x.setLineDash([]);
        x.strokeStyle = 'rgba(232,163,61,0.35)'; x.beginPath(); x.moveTo(Math.round(m) + 0.5, b.y0); x.lineTo(Math.round(m) + 0.5, b.y1); x.stroke(); });
      // nodes
      x.textAlign = 'center';
      o.bands.forEach((bd, i) => { if (!bd.f) return; const px = this.fx(bd.f, b), py = this.gy(Math.max(-G_MAX, Math.min(G_MAX, bd.g || 0)), b); const act = i === this.drag || i === this.hover;
        x.beginPath(); x.arc(px, py, act ? 11 : 9, 0, Math.PI * 2); x.fillStyle = bd.g ? '#e8a33d' : '#6b6256'; x.shadowColor = 'rgba(232,163,61,0.8)'; x.shadowBlur = act ? 18 : 8; x.fill(); x.shadowBlur = 0;
        x.lineWidth = 2; x.strokeStyle = '#141210'; x.stroke(); x.fillStyle = '#141210'; x.font = '600 10px ui-sans-serif, system-ui, sans-serif'; x.fillText(String(i + 1), px, py + 3.5);
        const lab = (bd.f >= 1000 ? (bd.f / 1000).toFixed(bd.f >= 10000 ? 1 : 2).replace(/\.?0+$/, '') + ' kHz' : bd.f + ' Hz') + (o.gainFixed ? '' : '  ' + (bd.g > 0 ? '+' : '') + (bd.g || 0) + ' dB');
        x.font = '600 11px ui-sans-serif, system-ui, sans-serif'; const ly = py < b.y0 + 30 ? py + 26 : py - 16; const tw = x.measureText(lab).width + 10;
        x.fillStyle = 'rgba(20,18,16,0.85)'; x.fillRect(px - tw / 2, ly - 11, tw, 15); x.fillStyle = '#ece7df'; x.fillText(lab, px, ly); });
      // points pop
      if (this.pop) { const t = (performance.now() - this.pop.t) / 1000; if (t > 1.6) this.pop = null; else {
        x.globalAlpha = Math.min(1, 2 * (1.6 - t)); x.font = '700 26px ui-sans-serif, system-ui, sans-serif'; x.fillStyle = this.pop.ok ? good : '#e0524a'; x.textAlign = 'right';
        x.fillText(this.pop.text, b.x1 - 12, b.y0 + 34 - t * 12); x.globalAlpha = 1; } }
      if (o.label) { x.textAlign = 'left'; x.font = '11px ui-sans-serif, system-ui, sans-serif'; x.fillStyle = dim; x.fillText(o.label, b.x0 + 8, b.y0 + 14); }
    },
    stroke(curve, b) { const x = this.ctx; x.beginPath(); for (let i = 0; i < NPTS; i++) { const px = this.fx(freqs[i], b), py = this.gy(Math.max(-G_MAX, Math.min(G_MAX, curve[i])), b); i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke(); },
  };
  return G;
})();

// closeness scoring shared by the EQ path and the games
// tol: octaves that still count as right; points fall from 100 (exact) to 0 at 1 octave away
const EqScore = {
  band(fr, fq, tol) { const e = Math.abs(Math.log2(fr / fq)); return { e, ok: e <= tol, pts: Math.max(0, Math.round(100 * (1 - e / 1))) }; },
  // best pairing of your bands to the question's (n <= 3)
  // the hunt (29 Nov): inside your window 100 at its centre down to 50 at its edge; outside it 49 falling to 0 an octave further
  windowPts(e, half) { return e <= half ? Math.round(100 - 50 * e / half) : Math.max(0, Math.round(49 * (1 - (e - half)))); },
  match(resp, q, tol, gainOk, ptsFn) {
    const perms = (a) => (a.length <= 1 ? [a] : a.flatMap((v, i) => perms(a.filter((_, j) => j !== i)).map((p) => [v].concat(p))));
    let best = null;
    perms(resp.map((_, i) => i)).forEach((p) => { let ok = true, pts = 0; const det = q.map((qb, k) => { const r = resp[p[k]]; if (!r || !r.f || !r.g) { ok = false; return { ok: false, pts: 0 }; }
        const s = this.band(r.f, qb.f, tol); if (ptsFn) s.pts = ptsFn(s.e, tol); const g = gainOk(r.g, qb.g); const bOk = s.ok && g; if (!bOk) ok = false; const bp = g ? s.pts : 0; pts += bp; return { ok: bOk, pts: bp, e: s.e, g }; });
      pts = Math.round(pts / q.length); if (!best || pts > best.pts || (ok && !best.ok)) best = { ok, pts, det }; });
    return best;
  },
};
window.EqGraph = EqGraph; window.EqScore = EqScore;
