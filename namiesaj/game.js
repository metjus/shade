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
  const RECIPE_AFTER = 15;  // koľko kvapiek treba pridať, kým sa recept odomkne
  const RECIPE_HOLD = 3000; // a ako dlho ho treba držať
  const HIT = 97;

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

  function randomRecipe(rand) {
    for (let tries = 0; tries < 600; tries++) {
      const kinds = 2 + Math.floor(rand() * 3); // 2–4 pigmenty
      const pool = PIGMENTS.slice();
      const counts = {};
      let total = 0;
      for (let k = 0; k < kinds; k++) {
        const p = pool.splice(Math.floor(rand() * pool.length), 1)[0];
        const n = 1 + Math.floor(rand() * (p.id === 'white' ? 6 : 4));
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
      return { counts, rgb };
    }
    return { counts: { blue: 2, white: 3 }, rgb: mixCounts({ blue: 2, white: 3 }) };
  }

  /** Pribl. recept pre ľubovoľnú farbu: lokálne hľadanie (pridaj / uber / vymeň kvapku) z niekoľkých štartov. */
  function solve(targetRgb, maxDrops = 14) {
    const tLab = C.rgbToLab(targetRgb);
    const score = c => {
      const rgb = mixCounts(c);
      return rgb ? C.deltaE2000(tLab, C.rgbToLab(rgb)) : Infinity;
    };
    const sum = c => Object.values(c).reduce((x, y) => x + y, 0);
    function neighbours(c) {
      const out = [];
      const n = sum(c);
      for (const p of PIGMENTS) {
        if (n < maxDrops) out.push({ ...c, [p.id]: (c[p.id] || 0) + 1 });
        if (c[p.id] > 0 && n > 1) out.push({ ...c, [p.id]: c[p.id] - 1 });
        if (c[p.id] > 0) {
          for (const q of PIGMENTS) {
            if (q !== p) out.push({ ...c, [p.id]: c[p.id] - 1, [q.id]: (c[q.id] || 0) + 1 });
          }
        }
      }
      return out;
    }
    function climb(start) {
      let cur = start, d = score(start);
      for (let guard = 0; guard < 200; guard++) {
        let next = null, nd = d;
        for (const c of neighbours(cur)) {
          const cd = score(c);
          if (cd < nd - 1e-6) { nd = cd; next = c; }
        }
        if (!next) break;
        cur = next; d = nd;
      }
      return { c: cur, d };
    }
    let best = null;
    const starts = [];
    PIGMENTS.forEach((p, i) => {
      starts.push({ [p.id]: 1 });
      PIGMENTS.slice(i + 1).forEach(q => starts.push({ [p.id]: 2, [q.id]: 2 }));
    });
    for (const s of starts) {
      const r = climb(s);
      if (!best || r.d < best.d) best = r;
    }
    const counts = {};
    for (const k in best.c) if (best.c[k] > 0) counts[k] = best.c[k];
    return { counts, rgb: mixCounts(counts) };
  }

  // ---------- stav ----------
  const state = { target: null, counts: {}, history: [], best: null, added: 0, revealed: false };
  const $ = id => document.getElementById(id);
  const root = document.documentElement;

  let paint = null;
  try {
    paint = window.Paint.create($('canvas'), PIGMENTS, { sampleSize: 232 });
  } catch (e) { console.warn('WebGL paleta nie je dostupná:', e); }
  if (!paint) {
    // záloha bez WebGL: plochá škvrna v správnej farbe
    const cv = $('canvas'), ctx = cv.getContext('2d');
    const draw = () => {
      cv.width = cv.clientWidth; cv.height = cv.clientHeight;
      const n = total(), rgb = mixCounts(state.counts);
      if (!ctx || !rgb) return;
      ctx.fillStyle = C.rgbToHex(rgb);
      ctx.beginPath();
      ctx.arc(cv.width / 2, cv.height / 2, Math.min(cv.width, cv.height) * Math.min(0.4, 0.17 + 0.055 * Math.sqrt(n)), 0, 7);
      ctx.fill();
    };
    paint = { dabs: null, add: draw, change: draw };
  }

  function storeGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* súkromný režim */ } }
  const total = () => Object.values(state.counts).reduce((a, b) => a + b, 0);
  const vector = () => PIGMENTS.map(p => state.counts[p.id] || 0);
  const percent = p => (Math.floor(p * 10) / 10).toFixed(1).replace('.', ',') + '\u00a0%';

  function inkFor(rgb) {
    const [r, g, b] = rgb.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff';
  }

  function setTarget(mode, rgb, recipe, key, label) {
    const hex = C.rgbToHex(rgb);
    Object.assign(state, {
      target: { rgb: C.hexToRgb(hex), hex, recipe, key }, counts: {}, history: [], added: 0, revealed: false,
      best: storeGet('namiesaj:3:' + key)
    });
    root.style.setProperty('--target', hex);
    root.style.setProperty('--ink', inkFor(state.target.rgb));
    document.querySelector('meta[name=theme-color]').content = hex;
    $('name').textContent = C.nearestName(rgb).name;
    $('label').textContent = label;
    document.querySelectorAll('.modes [data-mode]').forEach(b => {
      b.classList.toggle('on', b.dataset.mode === mode);
      if (b.tagName === 'BUTTON') b.setAttribute('aria-pressed', b.dataset.mode === mode);
    });
    paint.change(vector());
    update();
  }
  function newDaily() {
    const key = todayKey();
    const r = randomRecipe(rng(hashStr('namiesaj-' + key)));
    setTarget('daily', r.rgb, r.counts, 'daily-' + key, new Date().toLocaleDateString('sk-SK', { day: 'numeric', month: 'long' }));
  }
  function newRandom() {
    const r = randomRecipe(Math.random);
    setTarget('random', r.rgb, r.counts, 'rnd-' + C.rgbToHex(r.rgb), 'Náhodná farba');
  }
  function newOwn(hex) { setTarget('own', C.hexToRgb(hex), null, 'own-' + hex, 'Tvoja farba'); }

  function add(i) {
    if (total() >= MAX_DROPS) { update('Viac sa sem nezmestí. Uber alebo zotri.'); return; }
    const id = PIGMENTS[i].id;
    state.history.push({ ...state.counts });
    state.counts[id] = (state.counts[id] || 0) + 1;
    state.added++;
    paint.add(i, vector());
    update();
  }
  function remove(i) {
    const id = PIGMENTS[i].id;
    if (!state.counts[id]) return;
    state.history.push({ ...state.counts });
    state.counts[id]--;
    paint.change(vector());
    update();
  }

  function update(note) {
    const rgb = mixCounts(state.counts);
    let text = note || '';
    if (rgb) {
      const p = C.matchPercent(state.target.rgb, rgb);
      $('score').textContent = percent(p);
      if (!state.revealed && (state.best == null || p > state.best)) {
        state.best = p;
        storeSet('namiesaj:3:' + state.target.key, p);
      }
      if (!text && p >= HIT) text = state.revealed ? 'Sedí. S receptom sa skóre nepočíta.' : 'Trafené.';
    } else {
      $('score').textContent = '';
      text = text || 'Pridaj farbu a namiešaj odtieň pozadia.';
    }
    $('note').textContent = text;
    $('note').classList.toggle('low', !!rgb);
    $('best').textContent = state.best == null ? '' : 'Najlepšie ' + percent(state.best);
    PIGMENTS.forEach((p, i) => {
      const n = state.counts[p.id] || 0, b = $('pigments').children[i].querySelector('.less');
      b.hidden = !n;
      b.textContent = '− ' + n;
      b.setAttribute('aria-label', p.name + ', kvapiek: ' + n + '. Ubrať jednu.');
    });
    const left = RECIPE_AFTER - state.added;
    const open = left <= 0 || state.revealed;
    $('recipe').setAttribute('aria-disabled', !open);
    $('recipe').firstElementChild.textContent = open ? 'Podrž pre recept' : 'Recept o ' + left;
    $('recipe').title = open ? '' : 'Recept sa odomkne po ' + RECIPE_AFTER + ' pridaných kvapkách';
  }

  function reveal() {
    const own = !state.target.recipe;
    const counts = own ? solve(state.target.rgb).counts : state.target.recipe;
    state.revealed = true;
    update(PIGMENTS.filter(p => counts[p.id]).map(p => counts[p.id] + '× ' + p.name.toLowerCase()).join(', ')
      + (own ? ' (' + percent(C.matchPercent(state.target.rgb, mixCounts(counts))) + ')' : ''));
  }

  // ---------- ovládanie ----------
  PIGMENTS.forEach((p, i) => {
    const el = document.createElement('div');
    el.className = 'pigment';
    el.innerHTML = '<button type="button"><span class="dab"></span><span class="pname"></span></button><button type="button" class="less" hidden></button>';
    const [plus, less] = el.children;
    const dab = plus.firstElementChild;
    if (paint.dabs) dab.append(paint.dabs[i]);
    else { dab.innerHTML = '<i></i>'; dab.style.setProperty('--c', p.hex); }
    plus.lastElementChild.textContent = p.name;
    plus.addEventListener('click', () => add(i));
    plus.addEventListener('contextmenu', e => { e.preventDefault(); if (e.pointerType !== 'touch') remove(i); });
    less.addEventListener('click', () => remove(i));
    $('pigments').append(el);
  });

  document.querySelectorAll('.modes button').forEach(b => b.addEventListener('click', () => (b.dataset.mode === 'daily' ? newDaily() : newRandom())));
  $('pick').addEventListener('input', e => newOwn(e.target.value));
  $('undo').addEventListener('click', () => {
    if (!state.history.length) return;
    state.counts = state.history.pop();
    paint.change(vector());
    update();
  });
  $('clear').addEventListener('click', () => {
    if (!total()) return;
    state.history.push({ ...state.counts });
    state.counts = {};
    paint.change(vector());
    update();
  });
  $('next').addEventListener('click', newRandom);

  let hold = null;
  const holdStart = () => {
    if (hold || $('recipe').getAttribute('aria-disabled') === 'true') return;
    $('recipe').classList.add('holding');
    hold = setTimeout(() => { holdEnd(); reveal(); }, RECIPE_HOLD);
  };
  const holdEnd = () => { clearTimeout(hold); hold = null; $('recipe').classList.remove('holding'); };
  $('recipe').addEventListener('pointerdown', holdStart);
  ['pointerup', 'pointerleave', 'pointercancel', 'blur'].forEach(t => $('recipe').addEventListener(t, holdEnd));
  $('recipe').addEventListener('contextmenu', e => e.preventDefault());
  $('recipe').addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); holdStart(); } });
  $('recipe').addEventListener('keyup', holdEnd);

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); $('undo').click(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT') return;
    const m = /^Digit([1-9])$/.exec(e.code);
    if (m) (e.shiftKey ? remove : add)(m[1] - 1);
  });

  newDaily();
})();
