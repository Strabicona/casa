// Ear - Today: one guided pass through every exercise and every game, about 55 minutes (3 Dec: sets of 12, so a clean set can unlock). Built by Claude 28 Nov 2026
// (his ask: "the Today button on the main page, go through every exercise and game, max ~30 min").
// Each item is the next chunk of your real level run at your current level (28 Nov, his ask): it counts as progress,
// is saved after every question, and carries on where you left off - here or from the level list.
'use strict';
const WK = {
  active: false, cur: null,
  items() {
    const count = { ct: () => EAR.CT_LEVELS, pr: () => EAR.PR_LEVELS, dg: () => EAR.DG_LEVELS, ml: () => EAR.DG_LEVELS, eq: () => EQ.EQ_LEVELS, dc: () => EQ2.MODS.dc.levels, dx: () => EQ2.MODS.dx.levels, rv: () => EQ2.MODS.rv.levels, ds: () => EQ2.MODS.ds.levels, ep: () => ({ length: 6 }) };
    const lvl = (id) => curLevel(id, count[id]().length); // 4 Dec: the lowest open level not passed yet
    const en = (fn) => async () => { setTab('en'); await fn(); };
    const L = [
      { id: 'iv', grp: 'Music theory', label: 'Intervals · 12 right', min: 1.5, start: async () => { setTab('iv'); await Intervals.begin(); } },
      { id: 'ct', grp: 'Music theory', label: 'Chord tones · 12 questions', min: 2, start: () => { setTab('ct'); return startRun(ChordTones, lvl('ct'), 12); } },
      { id: 'pr', grp: 'Music theory', label: 'Progressions · 12 questions', min: 3.8, start: () => { setTab('pr'); return startRun(Progressions, lvl('pr'), 12); } },
      { id: 'dg', grp: 'Music theory', label: 'Scale degrees · 12 questions', min: 1.5, start: () => { App.dgMode = 'deg'; setTab('dg'); return startRun(Degrees, lvl('dg'), 12); } },
      { id: 'ml', grp: 'Music theory', label: 'Melodies · 12 questions', min: 3.8, start: () => { App.dgMode = 'mel'; setTab('dg'); return startRun(Melodies, lvl('ml'), 12); } },
      { id: 'eq', grp: 'Engineering', label: 'EQ · 12 questions', min: 4.5, start: en(() => ENG.startLevel(lvl('eq'), 12)) },
      { id: 'dc', grp: 'Engineering', label: 'Compression · 12 questions', min: 3.8, start: en(() => EQ2.PQ.start(EQ2.MODS.dc, EQ2.MODS.dc.levels[lvl('dc')], 'level', lvl('dc'), 12)) },
      { id: 'dx', grp: 'Engineering', label: 'Expansion · 12 questions', min: 3.8, start: en(() => EQ2.PQ.start(EQ2.MODS.dx, EQ2.MODS.dx.levels[lvl('dx')], 'level', lvl('dx'), 12)) },
      { id: 'rv', grp: 'Engineering', label: 'Reverb · 12 questions', min: 3.8, start: en(() => EQ2.PQ.start(EQ2.MODS.rv, EQ2.MODS.rv.levels[lvl('rv')], 'level', lvl('rv'), 12)) },
      { id: 'ds', grp: 'Engineering', label: 'Distortion · 12 questions', min: 2.3, start: en(() => EQ2.PQ.start(EQ2.MODS.ds, EQ2.MODS.ds.levels[lvl('ds')], 'level', lvl('ds'), 12)) },
      { id: 'ep', grp: 'Engineering', label: 'Edit points · 12 questions', min: 3.8, start: en(() => EQ2.EP.start(lvl('ep'), 'level', 12)) },
    ];
    EQ.GAMES.forEach((g) => L.push({ id: 'g:' + g.k, grp: 'Games', label: g.name + (g.kind === 'cheetah' ? ' · 45 s' : ' · 5 rounds'), min: 1.1, start: en(() => ENG.startGame(g, 'normal', 5)) }));
    EQ2.GAMES2.forEach((g) => L.push({ id: 'g:' + g.k, grp: 'Games', label: g.name + ' · 5 rounds', min: g.k === 'balance' ? 2 : 1.1, start: en(() => EQ2.G2.start(g, 'normal', 5)) }));
    return L;
  },
  day() { const d = new Date(); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); return (Store.p.days || {})[k] || {}; },
  isDone(id) { const d = this.day(); return id === 'iv' ? (d.iv || 0) >= 12 : !!d[id]; },
  // 28 Nov: skipping (a game too hard today) moves on and is remembered for the day - it does not count as done
  skipped(id) { return !!this.day()['skip:' + id]; },
  skip(id) { markDone('skip:' + id); Store.save(); },
  state() { const it = this.items(); const done = it.filter((x) => this.isDone(x.id)); return { it, done: done.length, left: it.filter((x) => !this.isDone(x.id) && !this.skipped(x.id)), skippedN: it.filter((x) => !this.isDone(x.id) && this.skipped(x.id)).length, mins: Math.round(it.reduce((s, x) => s + x.min, 0)), minsLeft: Math.round(it.filter((x) => !this.isDone(x.id) && !this.skipped(x.id)).reduce((s, x) => s + x.min, 0)) }; },
  async go(item) { this.active = true; this.cur = item; await item.start(); },
  next() { const st = this.state(); const n = st.left[0]; if (!n) { this.active = false; this.cur = null; return setTab('today'); } return this.go(n); },
  stop() { this.active = false; this.cur = null; setTab('today'); },
  // end of a Today set (his ask, 28 Nov): move on, or stay and do another set of the same thing
  nextButton() {
    const st = this.state(); const cur = this.cur;
    const keep = cur ? h('button', { on: { click: () => cur.start() } }, '↻ Keep going: another set of ' + cur.label.split(' · ')[0]) : null;
    const nxt = st.left.length ? h('button', { class: 'main', on: { click: () => this.next() } }, 'Next in Today: ' + st.left[0].label.split(' · ')[0] + ' →') : h('button', { class: 'main', on: { click: () => this.stop() } }, 'Today finished ✓');
    return h('span', { style: 'display:flex;gap:8px;flex-wrap:wrap;justify-content:center' }, keep, nxt);
  },
  bar() {
    const st = this.state(); const pc = Math.round(100 * st.done / st.it.length);
    return h('div', { class: 'wkbar' }, h('b', {}, 'Today'), h('span', {}, st.done + '/' + st.it.length + (st.skippedN ? ' · ' + st.skippedN + ' skipped' : '')), h('div', { class: 'track' }, h('i', { style: 'width:' + pc + '%' })), h('span', { class: 'kv' }, '~' + st.minsLeft + ' min left'),
      this.cur && !this.isDone(this.cur.id) ? h('span', { class: 'kv' }, 'now: ' + this.cur.label) : null,
      h('button', { class: 'main', on: { click: () => { if (this.cur && !this.isDone(this.cur.id)) this.skip(this.cur.id); this.next(); } } }, st.left.length ? (this.cur && !this.isDone(this.cur.id) ? 'Skip →' : 'Next →') : 'Finish'), h('button', { on: { click: () => this.stop() } }, 'Stop'));
  },
  render(m) {
    const st = this.state();
    m.append(h('h2', {}, 'Today'), h('div', { class: 'sub' }, 'Every exercise and every game, about ' + st.mins + ' minutes. Each exercise carries on your real level run where you left it (it counts; 12 clean in one set passes the level); games count toward their scores. ' + st.done + ' of ' + st.it.length + ' done' + (st.skippedN ? ', ' + st.skippedN + ' skipped' : '') + ' · streak ' + (window.EQ2 ? EQ2.streak() : 0) + ' day' + ((window.EQ2 ? EQ2.streak() : 0) === 1 ? '' : 's') + '.'));
    m.append(h('div', { class: 'ctl', style: 'margin-bottom:14px' }, st.left.length ? h('button', { class: 'main', on: { click: () => this.next() } }, (st.done ? '▶ Continue' : '▶ Start') + ' · ~' + st.minsLeft + ' min') : h('div', { class: 'big clean' }, st.skippedN ? 'Today finished ✓ (' + st.skippedN + ' skipped - tap one below to do it anyway)' : 'All done for today ✓')));
    ['Music theory', 'Engineering', 'Games'].forEach((g) => {
      m.append(h('div', { class: 'fam' }, g), h('div', { class: 'levels' }, ...st.it.filter((x) => x.grp === g).map((x) => { const d = this.isDone(x.id), sk = !d && this.skipped(x.id);
        return h('button', { class: 'lv' + (d ? ' done' : ''), style: sk ? 'opacity:.55' : '', on: { click: () => this.go(x) } }, h('span', { class: 't' }, (d ? '✓ ' : sk ? '↷ ' : '○ ') + x.label.split(' · ')[0]), h('span', { class: 's' }, x.label.split(' · ')[1] + ' · ~' + x.min + ' min')); })));
    });
  },
};
window.WK = WK;
