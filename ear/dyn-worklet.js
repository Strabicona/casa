// Ear - compressor / expander for the dynamics exercises. Built by Claude 28 Nov 2026.
// Feed-forward, stereo-linked peak detector, hard knee, gain smoothed with separate attack and release.
//  compressor: above threshold the output rises 1/ratio dB per dB; attack = how fast reduction comes in.
//  expander (downward): below threshold the output falls ratio dB per dB; attack = how fast it opens again.
class EarDynamics extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'threshold', defaultValue: -30, minValue: -80, maxValue: 0, automationRate: 'k-rate' },
      { name: 'ratio', defaultValue: 1, minValue: 1, maxValue: 50, automationRate: 'k-rate' },
      { name: 'attack', defaultValue: 10, minValue: 0.05, maxValue: 1000, automationRate: 'k-rate' },   // ms
      { name: 'release', defaultValue: 200, minValue: 1, maxValue: 5000, automationRate: 'k-rate' },    // ms
      { name: 'makeup', defaultValue: 0, minValue: -40, maxValue: 40, automationRate: 'k-rate' },       // dB
      { name: 'mode', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },            // 0 comp, 1 exp
    ];
  }
  constructor() { super(); this.g = 0; } // current gain reduction in dB (>= 0)
  process(inputs, outputs, p) {
    const inp = inputs[0], out = outputs[0];
    if (!inp || !inp.length) return true;
    const T = p.threshold[0], R = p.ratio[0], mode = p.mode[0] >= 0.5 ? 1 : 0;
    const aC = Math.exp(-1 / (Math.max(p.attack[0], 0.05) * 0.001 * sampleRate));
    const rC = Math.exp(-1 / (Math.max(p.release[0], 1) * 0.001 * sampleRate));
    const mk = Math.pow(10, p.makeup[0] / 20);
    const L = inp[0], Rch = inp[1] || inp[0], n = L.length;
    for (let i = 0; i < n; i++) {
      const pk = Math.max(Math.abs(L[i]), Math.abs(Rch[i]));
      const x = pk > 1e-9 ? 20 * Math.log10(pk) : -180;
      let target = 0;
      if (R > 1.0001) {
        if (mode === 0) { if (x > T) target = (x - T) * (1 - 1 / R); }
        else if (x < T) target = Math.min(80, (T - x) * (R - 1));
      }
      // compressor: rising reduction = attack; expander: falling reduction (opening) = attack
      const rising = target > this.g;
      const c = mode === 0 ? (rising ? aC : rC) : (rising ? rC : aC);
      this.g = c * this.g + (1 - c) * target;
      const gain = Math.pow(10, -this.g / 20) * mk;
      for (let ch = 0; ch < out.length; ch++) { const src = inp[ch] || inp[0]; out[ch][i] = src[i] * gain; }
    }
    return true;
  }
}
registerProcessor('ear-dynamics', EarDynamics);

// 28 Nov (his rule): level match. Input 0 = the processed sound, input 1 = the original. The processed sound is turned up
// or down so its loudness (RMS over the last ~2 s) equals the original's - so compression, expansion and distortion can
// only be told apart by how they shape the sound, never by how loud they are.
class EarMatch extends AudioWorkletProcessor {
  constructor() { super(); this.a = 1e-4; this.r = 1e-4; this.c = Math.exp(-1 / (2.0 * sampleRate)); }
  process(inputs, outputs) {
    const P = inputs[0], R = inputs[1], out = outputs[0];
    if (!P || !P.length) return true;
    const n = P[0].length, c = this.c;
    for (let i = 0; i < n; i++) {
      let pa = 0, ra = 0;
      for (let ch = 0; ch < P.length; ch++) pa += P[ch][i] * P[ch][i];
      if (R && R.length) for (let ch = 0; ch < R.length; ch++) ra += R[ch][i] * R[ch][i];
      this.a = c * this.a + (1 - c) * pa / P.length; this.r = c * this.r + (1 - c) * (R && R.length ? ra / R.length : pa / P.length);
      const g = Math.min(20, Math.max(0.05, Math.sqrt((this.r + 1e-9) / (this.a + 1e-9))));
      for (let ch = 0; ch < out.length; ch++) { const s = P[ch] || P[0]; out[ch][i] = s[i] * g; }
    }
    return true;
  }
}
registerProcessor('ear-match', EarMatch);
