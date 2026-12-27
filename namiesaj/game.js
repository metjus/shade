/* Namiešaj – herná logika. */
(function () {
  'use strict';
  const C = window.Color;

  const PIGMENTS = [
    { id: 'yellow', name: 'Kadmiová žltá', hex: '#f7d117', strength: 1 },
    { id: 'orange', name: 'Kadmiová oranžová', hex: '#f2851c', strength: 1 },
    { id: 'red', name: 'Kadmiová červená', hex: '#d7261e', strength: 1.2 },
    { id: 'magenta', name: 'Magenta', hex: '#c8237f', strength: 1.2 },
    { id: 'violet', name: 'Kobaltová fialová', hex: '#4f2c8f', strength: 1.6 },
    { id: 'blue', name: 'Ultramarín', hex: '#1f3fa0', strength: 1.6 },
    { id: 'teal', name: 'Tyrkysová', hex: '#169c96', strength: 1.3 },
    { id: 'white', name: 'Titánová beloba', hex: '#f8f6f1', strength: 1 },
    { id: 'black', name: 'Kostná čerň', hex: '#1d1b1f', strength: 2.2 }
  ].map(p => ({ ...p, rgb: C.hexToRgb(p.hex) }));
  const MAX_DROPS = 40;
  const UNDO = 12;

  // ---------- náhoda so semienkom (denná farba je pre všetkých rovnaká) ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return h >>> 0;
  }
  function todayKey() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function mixCounts(counts) {
    return C.mix(PIGMENTS.map(p => ({ rgb: p.rgb, amount: counts[p.id] || 0, strength: p.strength })));
  }

  function randomColor(rand) {
    for (let tries = 0; tries < 600; tries++) {
      const kinds = 2 + Math.floor(rand() * 3); // 2–4 pigmenty
      const pool = PIGMENTS.slice();
      const counts = {};
      let total = 0;
      for (let k = 0; k < kinds; k++) {
        const p = pool.splice(Math.floor(rand() * pool.length), 1)[0];
        const n = 1 + Math.floor(rand() * (p.id === 'white' ? 6 : 4)) - (rand() < 0.35 ? 0.5 : 0);
        counts[p.id] = n;
        total += n;
      }
      const rgb = mixCounts(counts);
      const lab = C.rgbToLab(rgb);
      const chroma = Math.hypot(lab[1], lab[2]);
      // vyhni sa takmer čiernym a mdlým blatovým farbám
      if (lab[0] < 22 || lab[0] > 94) continue;
      if (chroma < 12 && rand() > 0.15) continue;
      if (total > 12) continue;
      // názov má na farbu naozaj sedieť
      if (C.nearestName(rgb).distance > 7) continue;
      return rgb;
    }
    return mixCounts({ blue: 2, white: 3 });
  }

  // ---------- stav ----------
  const state = { target: null, counts: {}, history: [], best: null, dose: 1, stirred: false, done: false };
  const $ = id => document.getElementById(id);
  const total = () => Object.values(state.counts).reduce((a, b) => a + b, 0);
  const vector = () => PIGMENTS.map(p => state.counts[p.id] || 0);

  let paint = null;
  try {
    paint = window.Paint.create($('canvas'), PIGMENTS, { sampleSize: 232, locked: () => state.done, onStroke: () => { state.stirred = true; update(); } });
  } catch (e) { console.warn('WebGL paleta nie je dostupná:', e); }
  if (!paint) {
    // záloha bez WebGL: plochá škvrna v už zmiešanej farbe
    const cv = $('canvas'), ctx = cv.getContext('2d');
    const draw = () => {
      cv.width = cv.clientWidth; cv.height = cv.clientHeight;
      const rgb = mixCounts(state.counts);
      if (!ctx || !rgb) return;
      ctx.fillStyle = C.rgbToHex(rgb);
      ctx.beginPath();
      ctx.arc(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) * Math.min(0.4, 0.17 + 0.055 * Math.sqrt(total())), 0, 7);
      ctx.fill();
    };
    paint = { dabs: null, add: draw, clear: draw, save: () => null, restore: draw, discard() {}, read: () => [mixCounts(state.counts)] };
  }

  function storeGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* súkromný režim */ } }
  const percent = p => (Math.floor(p * 10) / 10).toFixed(1).replace('.', ',') + '\u00a0%';
  const amount = n => (Math.floor(n) || '') + (n % 1 ? '½' : '');

  function setTarget(mode, rgb, key, label) {
    const hex = C.rgbToHex(rgb);
    state.history.forEach(h => paint.discard(h.snap));
    Object.assign(state, {
      target: { rgb: C.hexToRgb(hex), key }, counts: {}, history: [], done: false, stirred: false,
      best: storeGet('namiesaj:4:' + key)
    });
    $('target').style.background = hex;
    $('name').textContent = C.nearestName(rgb).name;
    $('label').textContent = label;
    document.querySelectorAll('.modes [data-mode]').forEach(b => {
      b.classList.toggle('on', b.dataset.mode === mode);
      if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', b.dataset.mode === mode);
    });
    paint.clear();
    update();
  }
  function newDaily() {
    const key = todayKey();
    setTarget('daily', randomColor(rng(hashStr('namiesaj-' + key))), 'daily-' + key, new Date().toLocaleDateString('sk-SK', { day: 'numeric', month: 'long' }));
  }
  function newRandom() {
    const rgb = randomColor(Math.random);
    setTarget('random', rgb, 'rnd-' + C.rgbToHex(rgb), 'Náhodná farba');
  }
  function newOwn(hex) { setTarget('own', C.hexToRgb(hex), 'own-' + hex, 'Vlastná farba'); }

  // ---------- miešanie ----------
  function remember() {
    state.history.push({ counts: { ...state.counts }, snap: paint.save() });
    if (state.history.length > UNDO) paint.discard(state.history.shift().snap);
  }
  function add(i) {
    if (state.done) return;
    if (total() + state.dose > MAX_DROPS) { update('Viac sa sem nezmestí.'); return; }
    remember();
    const id = PIGMENTS[i].id;
    state.counts[id] = (state.counts[id] || 0) + state.dose;
    paint.add(i, vector(), state.dose);
    update();
  }
  function undo() {
    if (state.done) return;
    const h = state.history.pop();
    if (!h) return;
    state.counts = h.counts;
    paint.restore(h.snap, vector());
    update();
  }
  function clear() {
    if (!total() || state.done) return;
    remember();
    state.counts = {};
    paint.clear();
    update();
  }
  function setDose(d) {
    state.dose = d;
    document.querySelectorAll('.dose button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.dose === d));
    $('pigments').classList.toggle('half', d < 1);
  }

  // ---------- vyhodnotenie ----------
  /** Porovná cieľ s farbou, ktorá je naozaj na palete. Nepremiešané miesta skóre znižujú. */
  function finish() {
    if (!total() || state.done) return;
    const exact = mixCounts(state.counts);
    const eLab = C.rgbToLab(exact);
    // čo je okom na nerozoznanie od hotovej zmesi, berie sa ako premiešané
    const near = c => C.deltaE2000(eLab, C.rgbToLab(c)) < 3;
    const seen = new Map();
    let px = paint.read();
    if (!px.length) px = [exact];
    for (const c of px) {
      const k = c.join(), e = seen.get(k);
      if (e) e.n++; else seen.set(k, { v: near(c) ? exact : c, n: 1 });
    }
    const groups = [...seen.values()];
    const mean = [0, 1, 2].map(i => Math.sqrt(groups.reduce((s, g) => s + g.v[i] * g.v[i] * g.n, 0) / px.length));
    const tLab = C.rgbToLab(state.target.rgb), mLab = C.rgbToLab(mean);
    let sum = 0, patchy = 0;
    for (const g of groups) {
      const lab = C.rgbToLab(g.v);
      sum += C.deltaE2000(tLab, lab) * g.n;
      if (C.deltaE2000(mLab, lab) > 4) patchy += g.n;
    }
    const p = C.percentFor(sum / px.length);
    state.done = true;
    state.score = p;
    state.patchy = patchy / px.length > 0.12;
    if (state.best == null || p > state.best) {
      state.best = p;
      storeSet('namiesaj:4:' + state.target.key, p);
    }
    $('mine').style.background = C.rgbToHex(mean);
    update();
  }
  /** Tá istá farba od začiatku, s čistou plochou. */
  function retry() {
    state.history.forEach(h => paint.discard(h.snap));
    Object.assign(state, { counts: {}, history: [], stirred: false, done: false });
    paint.clear();
    update();
  }

  function update(note) {
    const n = total();
    document.body.classList.toggle('done', state.done);
    $('score').textContent = state.done ? percent(state.score) : '';
    $('best').textContent = state.best == null ? '' : 'Najlepšie ' + percent(state.best);
    let text = note || '';
    if (!text && state.done && state.patchy) text = 'Zmes nie je celkom premiešaná, to uberá percentá.';
    if (!text && !n) text = 'Vyber farby a zmiešaj ich ťahaním.';
    if (!text && n && !state.stirred && Object.keys(state.counts).length > 1) text = 'Miešaj ťahaním po farbe.';
    $('note').textContent = text;
    $('note').classList.toggle('low', n > 0);
    PIGMENTS.forEach((p, i) => {
      const c = state.counts[p.id] || 0, el = $('pigments').children[i];
      el.disabled = state.done;
      el.querySelector('.count').textContent = amount(c);
      el.setAttribute('aria-label', p.name + (c ? ', kvapiek: ' + String(c).replace('.', ',') : ''));
    });
    $('undo').disabled = !state.history.length;
    $('clear').disabled = !n;
    $('finish').disabled = !n;
    $('finish').textContent = state.done ? 'Ďalšia farba' : 'Hotovo';
  }

  // ---------- ovládanie ----------
  PIGMENTS.forEach((p, i) => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'pigment';
    el.innerHTML = '<span class="dab"></span><span class="pname"></span><span class="count"></span>';
    const dab = el.firstElementChild;
    if (paint.dabs) dab.append(paint.dabs[i]);
    else { dab.innerHTML = '<i></i>'; dab.style.setProperty('--c', p.hex); }
    el.children[1].textContent = p.name;
    el.addEventListener('click', () => add(i));
    $('pigments').append(el);
  });
  document.querySelectorAll('.modes button').forEach(b => b.addEventListener('click', () => (b.dataset.mode === 'daily' ? newDaily() : newRandom())));
  document.querySelectorAll('.dose button').forEach(b => b.addEventListener('click', () => setDose(+b.dataset.dose)));
  $('pick').addEventListener('input', e => newOwn(e.target.value));
  $('undo').addEventListener('click', undo);
  $('clear').addEventListener('click', clear);
  $('retry').addEventListener('click', retry);
  // Hotovo sa zmení na Ďalšia farba na tom istom mieste; dvojklik nesmie preskočiť výsledok
  let finishedAt = 0;
  $('finish').addEventListener('click', () => {
    if (!state.done) { finish(); finishedAt = performance.now(); }
    else if (performance.now() - finishedAt > 700) newRandom();
  });

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); undo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT') return;
    const m = /^Digit([1-9])$/.exec(e.code);
    if (m) add(m[1] - 1);
  });

  setDose(1);
  newDaily();
})();
