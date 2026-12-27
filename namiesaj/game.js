/* Namiešaj – herná logika a vykresľovanie palety. */
(function () {
  'use strict';
  const C = window.Color;

  const PIGMENTS = [
    { id: 'yellow', name: 'Citrónová žltá', hex: '#f7d117', strength: 1 },
    { id: 'orange', name: 'Oranžová', hex: '#f2851c', strength: 1 },
    { id: 'red', name: 'Kadmiová červená', hex: '#d7261e', strength: 1.2 },
    { id: 'magenta', name: 'Magenta', hex: '#c8237f', strength: 1.2 },
    { id: 'violet', name: 'Fialová', hex: '#4f2c8f', strength: 1.6 },
    { id: 'blue', name: 'Ultramarín', hex: '#1f3fa0', strength: 1.6 },
    { id: 'teal', name: 'Tyrkysová', hex: '#169c96', strength: 1.3 },
    { id: 'white', name: 'Titánová biela', hex: '#f8f6f1', strength: 1 },
    { id: 'black', name: 'Čierna', hex: '#1d1b1f', strength: 2.2 }
  ].map(p => ({ ...p, rgb: C.hexToRgb(p.hex) }));
  const byId = Object.fromEntries(PIGMENTS.map(p => [p.id, p]));
  const MAX_DROPS = 40;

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
    for (let tries = 0; tries < 200; tries++) {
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
  const state = {
    mode: 'daily',
    target: null, // { rgb, hex, name, recipe, key }
    counts: {},
    history: [],
    best: null
  };

  const $ = id => document.getElementById(id);
  const els = {
    swTarget: $('swatchTarget'), swMix: $('swatchMix'), name: $('targetName'), hex: $('targetHex'),
    score: $('score'), verdict: $('verdict'), best: $('best'), bar: $('scoreBar'), modeLabel: $('modeLabel'),
    tubes: $('tubes'), recipe: $('recipe'), canvas: $('canvas'), pick: $('pick')
  };

  function storeGet(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* súkromný režim */ } }

  function setTarget(rgb, recipe, key, label) {
    const hex = C.rgbToHex(rgb);
    state.target = { rgb: C.hexToRgb(hex), hex, name: C.nameOf(rgb), recipe, key };
    state.counts = {};
    state.history = [];
    state.best = storeGet('namiesaj:best:' + key);
    els.modeLabel.textContent = label;
    els.name.textContent = state.target.name;
    els.hex.textContent = hex.toUpperCase();
    els.swTarget.style.background = hex;
    els.recipe.hidden = true;
    document.documentElement.style.setProperty('--target', hex);
    paint.reset();
    update();
  }

  function newDaily() {
    const key = todayKey();
    const r = randomRecipe(rng(hashStr('namiesaj-' + key)));
    setTarget(r.rgb, r.counts, 'daily-' + key, 'Denná farba · ' + key.split('-').reverse().join('. '));
  }
  function newRandom() {
    const r = randomRecipe(Math.random);
    setTarget(r.rgb, r.counts, 'rnd-' + C.rgbToHex(r.rgb), 'Náhodná farba');
  }
  function newCustom(hex) {
    const rgb = C.hexToRgb(hex);
    setTarget(rgb, null, 'own-' + hex, 'Tvoja farba');
  }

  function totalDrops() { return Object.values(state.counts).reduce((a, b) => a + b, 0); }

  function add(id, delta) {
    const cur = state.counts[id] || 0;
    if (delta > 0 && totalDrops() >= MAX_DROPS) { flash('Paleta je plná – zotri alebo uber.'); return; }
    if (delta < 0 && !cur) return;
    state.history.push({ ...state.counts });
    state.counts[id] = cur + delta;
    if (!state.counts[id]) delete state.counts[id];
    if (delta > 0) paint.drop(byId[id]);
    update(true);
  }

  let flashTimer;
  function flash(text) {
    els.verdict.textContent = text;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => update(), 1600);
  }

  function verdictFor(p) {
    if (p >= 98.5) return 'Presne! Trafené.';
    if (p >= 95) return 'Takmer presne';
    if (p >= 88) return 'Veľmi blízko';
    if (p >= 75) return 'Blížiš sa';
    if (p >= 55) return 'Smer je dobrý';
    return 'Ešte ďaleko';
  }

  function update(changed) {
    const mixRgb = mixCounts(state.counts);
    renderTubes();
    paint.setColor(mixRgb);
    if (!mixRgb) {
      els.swMix.style.background = 'transparent';
      els.swMix.classList.add('is-empty');
      els.score.textContent = '–';
      els.verdict.textContent = 'Pridaj prvú kvapku';
      els.bar.style.width = '0%';
    } else {
      els.swMix.classList.remove('is-empty');
      els.swMix.style.background = C.rgbToHex(mixRgb);
      const p = C.matchPercent(state.target.rgb, mixRgb);
      els.score.textContent = p.toFixed(1).replace('.', ',') + ' %';
      els.verdict.textContent = verdictFor(p);
      els.bar.style.width = p.toFixed(1) + '%';
      if (changed && (state.best == null || p > state.best)) {
        state.best = p;
        storeSet('namiesaj:best:' + state.target.key, p);
        if (p >= 98.5) celebrate();
      }
    }
    els.best.textContent = state.best == null ? '–' : state.best.toFixed(1).replace('.', ',') + ' %';
  }

  function celebrate() {
    document.body.classList.remove('is-win');
    void document.body.offsetWidth;
    document.body.classList.add('is-win');
    paint.burst();
  }

  function renderTubes() {
    if (!els.tubes.childElementCount) {
      for (const p of PIGMENTS) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tube';
        b.style.setProperty('--c', p.hex);
        b.dataset.id = p.id;
        b.title = p.name;
        b.setAttribute('aria-label', p.name + ': pridať kvapku');
        b.innerHTML = '<span class="dab"></span><span class="count"></span><span class="label">' + p.name + '</span>';
        b.addEventListener('click', () => add(p.id, 1));
        b.addEventListener('contextmenu', e => { e.preventDefault(); add(p.id, -1); });
        let hold;
        b.addEventListener('touchstart', () => {
          hold = setTimeout(() => { hold = 'done'; add(p.id, -1); }, 450);
        }, { passive: true });
        b.addEventListener('touchend', e => {
          if (hold === 'done') e.preventDefault();
          clearTimeout(hold);
          hold = null;
        });
        b.addEventListener('touchmove', () => { clearTimeout(hold); hold = null; }, { passive: true });
        els.tubes.appendChild(b);
      }
    }
    for (const b of els.tubes.children) {
      const n = state.counts[b.dataset.id] || 0;
      b.querySelector('.count').textContent = n ? '×' + n : '';
      b.classList.toggle('has', n > 0);
    }
  }

  function showRecipe() {
    let counts = state.target.recipe;
    if (!counts) counts = solve(state.target.rgb).counts;
    const parts = PIGMENTS.filter(p => counts[p.id]).map(p => counts[p.id] + '× ' + p.name.toLowerCase());
    const r = mixCounts(counts);
    const pct = C.matchPercent(state.target.rgb, r).toFixed(1).replace('.', ',');
    els.recipe.textContent = 'Recept: ' + parts.join(', ') + (state.target.recipe ? '' : ' (najbližšie, čo sa dá: ' + pct + ' %)');
    els.recipe.hidden = false;
  }

  // ---------- vykresľovanie palety ----------
  const paint = (function () {
    const cv = els.canvas;
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1;
    let shown = null, from = null, to = null, mixT = 1, mixStart = 0;
    const MIX_MS = 1300;
    let streaks = [], sparks = [], size = 0, sizeTarget = 0;
    const phase = [Math.random() * 6, Math.random() * 6, Math.random() * 6];
    let knifeAngle = -0.6, swirl = 0;
    let drag = null;

    function resize() {
      const r = cv.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    }
    window.addEventListener('resize', resize);

    function lerp(a, b, t) { return a + (b - a) * t; }
    function lerpRgb(a, b, t) { return [0, 1, 2].map(i => lerp(a[i], b[i], t)); }
    function css(rgb, a = 1) { return 'rgba(' + rgb.map(Math.round).join(',') + ',' + a + ')'; }
    function shade(rgb, k) { return rgb.map(v => k > 0 ? v + (255 - v) * k : v * (1 + k)); }
    function ease(t) { return 1 - Math.pow(1 - t, 3); }

    function reset() { shown = null; from = null; to = null; streaks = []; sizeTarget = 0; }
    function setColor(rgb) {
      const total = totalDrops();
      sizeTarget = total ? 0.42 + 0.58 * Math.min(1, Math.sqrt(total / 18)) : 0;
      if (!rgb) { to = null; return; }
      from = shown || rgb;
      to = rgb;
      mixStart = performance.now();
      mixT = 0;
    }
    function drop(p) {
      const a = Math.random() * Math.PI * 2;
      streaks.push({ rgb: p.rgb, a, r: 0.25 + Math.random() * 0.45, born: performance.now(), w: 0.18 + Math.random() * 0.12 });
      if (streaks.length > 14) streaks.shift();
    }
    function burst() {
      const now = performance.now();
      for (let i = 0; i < 46; i++) {
        const a = Math.random() * Math.PI * 2, v = 0.25 + Math.random() * 0.6;
        sparks.push({ a, v, born: now, rgb: Math.random() < 0.5 ? (to || [255, 255, 255]) : [255, 255, 255], s: 2 + Math.random() * 4 });
      }
    }

    function blobPath(cx, cy, R, t) {
      ctx.beginPath();
      const N = 72;
      for (let i = 0; i <= N; i++) {
        const th = (i / N) * Math.PI * 2;
        const k = 1 + 0.07 * Math.sin(3 * th + phase[0] + t * 0.0004 + swirl * 0.4)
          + 0.045 * Math.sin(5 * th + phase[1] - swirl * 0.3)
          + 0.03 * Math.sin(2 * th + phase[2]);
        const x = cx + Math.cos(th) * R * k * 1.12, y = cy + Math.sin(th) * R * k * 0.92;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.closePath();
    }

    function drawKnife(cx, cy, R, ang, lift) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      const L = R * 1.15;
      // tieň
      ctx.save();
      ctx.translate(6 + lift * 10, 10 + lift * 14);
      ctx.fillStyle = 'rgba(30,20,35,0.18)';
      ctx.filter = 'blur(6px)';
      ctx.beginPath(); ctx.ellipse(L * 0.55, 0, L * 0.75, R * 0.09, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.filter = 'none';
      // čepeľ
      const g = ctx.createLinearGradient(0, -R * 0.14, 0, R * 0.14);
      g.addColorStop(0, '#f6f6f8'); g.addColorStop(0.45, '#bfc2ca'); g.addColorStop(1, '#6f727c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-L * 0.1, 0);
      ctx.bezierCurveTo(-L * 0.02, -R * 0.2, L * 0.3, -R * 0.17, L * 0.5, -R * 0.05);
      ctx.lineTo(L * 0.56, -R * 0.02);
      ctx.lineTo(L * 0.56, R * 0.02);
      ctx.lineTo(L * 0.5, R * 0.05);
      ctx.bezierCurveTo(L * 0.3, R * 0.17, -L * 0.02, R * 0.2, -L * 0.1, 0);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(-L * 0.05, -R * 0.03); ctx.quadraticCurveTo(L * 0.2, -R * 0.13, L * 0.48, -R * 0.04); ctx.stroke();
      // farba na hrote
      if (shown) {
        ctx.fillStyle = css(shown, 0.92);
        ctx.beginPath();
        ctx.moveTo(-L * 0.08, 0);
        ctx.bezierCurveTo(-L * 0.02, -R * 0.15, L * 0.12, -R * 0.15, L * 0.2, -R * 0.1);
        ctx.quadraticCurveTo(L * 0.12, 0, L * 0.2, R * 0.1);
        ctx.bezierCurveTo(L * 0.12, R * 0.15, -L * 0.02, R * 0.15, -L * 0.08, 0);
        ctx.fill();
      }
      // krk (zalomený)
      ctx.strokeStyle = '#a3a6af'; ctx.lineWidth = Math.max(2.5, R * 0.035); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(L * 0.54, 0); ctx.quadraticCurveTo(L * 0.64, -R * 0.02, L * 0.72, -R * 0.07); ctx.stroke();
      // objímka + rukoväť
      ctx.fillStyle = '#cfd2d8';
      ctx.beginPath(); ctx.roundRect(L * 0.7, -R * 0.115, L * 0.07, R * 0.1, 3); ctx.fill();
      const hg = ctx.createLinearGradient(0, -R * 0.12, 0, 0);
      hg.addColorStop(0, '#d9745a'); hg.addColorStop(0.5, '#a4432e'); hg.addColorStop(1, '#6c2618');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.roundRect(L * 0.765, -R * 0.12, L * 0.6, R * 0.11, R * 0.055);
      ctx.fill();
      ctx.restore();
    }

    function frame(now) {
      if (!W) resize();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // papierová paleta
      const bg = ctx.createRadialGradient(W * 0.4, H * 0.3, 10, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
      bg.addColorStop(0, '#f6f3ee'); bg.addColorStop(1, '#e4ddd4');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      const cx = W / 2, cy = H / 2;
      const Rmax = Math.min(W, H) * 0.34;
      size = lerp(size, sizeTarget, 0.12);

      if (to) {
        mixT = Math.min(1, (now - mixStart) / MIX_MS);
        shown = lerpRgb(from, to, ease(mixT));
      }
      const mixing = mixT < 1 || drag;
      swirl += mixing ? 0.06 : 0.004;

      if (size > 0.02 && shown) {
        const R = Rmax * size;
        // tieň
        ctx.save();
        ctx.filter = 'blur(14px)';
        ctx.fillStyle = 'rgba(70,50,40,0.22)';
        blobPath(cx + 8, cy + 14, R, now);
        ctx.fill();
        ctx.restore();

        ctx.save();
        blobPath(cx, cy, R, now);
        ctx.clip();
        // telo farby
        const body = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R * 1.25);
        body.addColorStop(0, css(shade(shown, 0.12)));
        body.addColorStop(0.6, css(shown));
        body.addColorStop(1, css(shade(shown, -0.35)));
        ctx.fillStyle = body;
        ctx.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);

        // nezmiešané pásy pigmentu
        ctx.lineCap = 'round';
        streaks = streaks.filter(s => now - s.born < MIX_MS * 1.4);
        for (const s of streaks) {
          const life = (now - s.born) / (MIX_MS * 1.4);
          const alpha = Math.pow(1 - life, 1.4);
          const turn = 0.6 + life * 4.2; // ako ďaleko sa pás rozotrel
          const a0 = s.a + swirl * 0.9;
          const segs = 22;
          for (let k = 0; k < segs; k++) {
            const u0 = k / segs, u1 = (k + 1) / segs;
            const rr0 = R * s.r * (1.15 - 0.55 * u0 + life * 0.35), rr1 = R * s.r * (1.15 - 0.55 * u1 + life * 0.35);
            const t0 = a0 + turn * u0, t1 = a0 + turn * u1;
            ctx.strokeStyle = css(s.rgb, alpha * (1 - u0 * 0.6));
            ctx.lineWidth = Math.max(1, R * s.w * (1 - u0 * 0.85) * (1 - life * 0.6));
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(t0) * rr0, cy + Math.sin(t0) * rr0 * 0.85);
            ctx.lineTo(cx + Math.cos(t1) * rr1, cy + Math.sin(t1) * rr1 * 0.85);
            ctx.stroke();
          }
        }

        // stopy po špachtli
        ctx.globalCompositeOperation = 'soft-light';
        for (let i = 0; i < 5; i++) {
          ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,0.35)' : 'rgba(0,0,0,0.25)';
          ctx.lineWidth = R * 0.05;
          ctx.beginPath();
          const a0 = swirl * 0.5 + i * 1.3 + phase[i % 3];
          ctx.arc(cx, cy, R * (0.3 + i * 0.13), a0, a0 + 1.4);
          ctx.stroke();
        }
        ctx.globalCompositeOperation = 'source-over';

        // lesk
        const hl = ctx.createRadialGradient(cx - R * 0.45, cy - R * 0.5, 0, cx - R * 0.45, cy - R * 0.5, R * 0.7);
        hl.addColorStop(0, 'rgba(255,255,255,0.55)');
        hl.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = hl;
        ctx.fillRect(cx - R * 1.4, cy - R * 1.4, R * 2.8, R * 2.8);
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = R * 0.035;
        ctx.beginPath();
        ctx.arc(cx - R * 0.05, cy - R * 0.02, R * 0.72, Math.PI * 1.05, Math.PI * 1.35);
        ctx.stroke();
        ctx.restore();

        // obrys
        ctx.strokeStyle = css(shade(shown, -0.45), 0.5);
        ctx.lineWidth = 1.5;
        blobPath(cx, cy, R, now);
        ctx.stroke();

        // špachtľa
        if (drag) {
          knifeAngle = Math.atan2(drag.y - cy, drag.x - cx);
        } else if (mixing) {
          knifeAngle += 0.11;
        } else {
          knifeAngle = lerp(knifeAngle, -0.6 + Math.sin(now * 0.0008) * 0.04, 0.06);
        }
        const lift = mixing ? 0 : 1;
        drawKnife(cx, cy, Math.max(R, Rmax * 0.6), knifeAngle, lift);
      } else {
        ctx.strokeStyle = 'rgba(80,60,60,0.25)';
        ctx.setLineDash([6, 8]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, Rmax * 0.55, Rmax * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(60,40,45,0.55)';
        ctx.font = '600 15px "Bricolage Grotesque", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Sem kvapni prvú farbu', cx, cy + 5);
      }

      // iskry pri trafení
      sparks = sparks.filter(s => now - s.born < 1100);
      for (const s of sparks) {
        const t = (now - s.born) / 1100;
        const d = Rmax * (0.5 + s.v * 1.4 * ease(t));
        ctx.fillStyle = css(s.rgb, 1 - t);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(s.a) * d, cy + Math.sin(s.a) * d + t * t * 40, s.s * (1 - t * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      requestAnimationFrame(frame);
    }

    cv.addEventListener('pointerdown', e => {
      const r = cv.getBoundingClientRect();
      drag = { x: e.clientX - r.left, y: e.clientY - r.top };
      cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', e => {
      if (!drag) return;
      const r = cv.getBoundingClientRect();
      drag = { x: e.clientX - r.left, y: e.clientY - r.top };
    });
    const end = () => { drag = null; };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);

    requestAnimationFrame(frame);
    return { reset, setColor, drop, burst, resize };
  })();

  // ---------- ovládanie ----------
  function setMode(mode) {
    state.mode = mode;
    document.querySelectorAll('.mode[data-mode]').forEach(b => b.classList.toggle('is-on', b.dataset.mode === mode));
    document.querySelector('.mode-pick').classList.toggle('is-on', mode === 'own');
  }
  document.querySelectorAll('.mode[data-mode]').forEach(b => b.addEventListener('click', () => {
    setMode(b.dataset.mode);
    b.dataset.mode === 'daily' ? newDaily() : newRandom();
  }));
  els.pick.addEventListener('input', () => { setMode('own'); newCustom(els.pick.value); });
  $('undo').addEventListener('click', () => {
    if (!state.history.length) return;
    state.counts = state.history.pop();
    update();
  });
  $('clear').addEventListener('click', () => {
    if (!totalDrops()) return;
    state.history.push({ ...state.counts });
    state.counts = {};
    paint.reset();
    update();
  });
  $('reveal').addEventListener('click', showRecipe);
  $('next').addEventListener('click', () => { setMode('random'); newRandom(); });

  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    const i = parseInt(e.key, 10);
    if (i >= 1 && i <= PIGMENTS.length) add(PIGMENTS[i - 1].id, e.shiftKey ? -1 : 1);
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); $('undo').click(); }
  });

  // testovací háčik (konzola / automatické testy)
  window.Namiesaj = { PIGMENTS, mixCounts, solve, randomRecipe, state };

  renderTubes();
  newDaily();
})();
