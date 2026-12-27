/* Farebná matematika: miešanie pigmentov (spectral.js), CIELAB, CIEDE2000, názvy farieb. */
(function (global) {
  'use strict';

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16));
  }
  function rgbToHex(rgb) {
    return '#' + rgb.map(v => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');
  }
  function toLinear(c) {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  }

  // Spektrálny model pigmentov (Kubelka–Munk) z knižnice spectral.js.
  const cache = new Map();
  function pigment(rgb, strength) {
    const key = rgb.join(',') + '|' + strength;
    let c = cache.get(key);
    if (!c) {
      c = new spectral.Color(rgbToHex(rgb));
      c.tintingStrength = strength;
      cache.set(key, c);
    }
    return c;
  }

  /**
   * Zmieša pigmenty ako skutočné farby. parts = [{ rgb:[r,g,b], amount:n, strength:s }]
   * strength = farbiaca sila (koľko pigment „pretlačí“ ostatné).
   * spectral.js váži koncentráciu druhou mocninou faktora, preto √amount: kvapky sa sčítavajú lineárne.
   */
  function mix(parts) {
    const used = parts.filter(p => p.amount > 0);
    if (!used.length) return null;
    const out = spectral.mix(...used.map(p => [pigment(p.rgb, p.strength || 1), Math.sqrt(p.amount)]));
    return hexToRgb(out.toString({ method: 'clip' }));
  }

  function rgbToLab(rgb) {
    const [r, g, b] = rgb.map(toLinear);
    const x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
    const y = (r * 0.2126729 + g * 0.7151522 + b * 0.0721750);
    const z = (r * 0.0193339 + g * 0.1191920 + b * 0.9503041) / 1.08883;
    const f = t => t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116;
    const fx = f(x), fy = f(y), fz = f(z);
    return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
  }

  function deltaE2000(lab1, lab2) {
    const [L1, a1, b1] = lab1, [L2, a2, b2] = lab2;
    const rad = Math.PI / 180;
    const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2);
    const Cb = (C1 + C2) / 2;
    const G = 0.5 * (1 - Math.sqrt(Math.pow(Cb, 7) / (Math.pow(Cb, 7) + Math.pow(25, 7))));
    const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
    const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
    const hp = (a, b) => {
      if (a === 0 && b === 0) return 0;
      const h = Math.atan2(b, a) / rad;
      return h < 0 ? h + 360 : h;
    };
    const h1p = hp(a1p, b1), h2p = hp(a2p, b2);
    const dLp = L2 - L1;
    const dCp = C2p - C1p;
    let dhp = 0;
    if (C1p * C2p !== 0) {
      dhp = h2p - h1p;
      if (dhp > 180) dhp -= 360;
      else if (dhp < -180) dhp += 360;
    }
    const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(dhp * rad / 2);
    const Lbp = (L1 + L2) / 2;
    const Cbp = (C1p + C2p) / 2;
    let hbp = h1p + h2p;
    if (C1p * C2p !== 0) {
      if (Math.abs(h1p - h2p) > 180) hbp += h1p + h2p < 360 ? 360 : -360;
      hbp /= 2;
    }
    const T = 1 - 0.17 * Math.cos((hbp - 30) * rad) + 0.24 * Math.cos(2 * hbp * rad)
      + 0.32 * Math.cos((3 * hbp + 6) * rad) - 0.20 * Math.cos((4 * hbp - 63) * rad);
    const dTheta = 30 * Math.exp(-Math.pow((hbp - 275) / 25, 2));
    const Rc = 2 * Math.sqrt(Math.pow(Cbp, 7) / (Math.pow(Cbp, 7) + Math.pow(25, 7)));
    const Sl = 1 + (0.015 * Math.pow(Lbp - 50, 2)) / Math.sqrt(20 + Math.pow(Lbp - 50, 2));
    const Sc = 1 + 0.045 * Cbp;
    const Sh = 1 + 0.015 * Cbp * T;
    const Rt = -Math.sin(2 * dTheta * rad) * Rc;
    return Math.sqrt(
      Math.pow(dLp / Sl, 2) + Math.pow(dCp / Sc, 2) + Math.pow(dHp / Sh, 2)
      + Rt * (dCp / Sc) * (dHp / Sh)
    );
  }

  /** Zhoda v percentách: ΔE 0 = 100 %, ΔE 1 (okom ledva vidno) ≈ 96 %, ΔE 5 ≈ 80 %. */
  function matchPercent(rgbA, rgbB) {
    return 100 * Math.exp(-deltaE2000(rgbToLab(rgbA), rgbToLab(rgbB)) / 22);
  }

  // Zaužívané názvy odtieňov (výtvarné potreby, vzorkovníky). Vyberá sa najbližší podľa ΔE.
  const NAMES = [
    ['Citrónová žltá', '#f2e34c'], ['Kanárikovo žltá', '#ffe135'], ['Šafranová', '#f4c430'], ['Kadmiová žltá', '#f7b500'],
    ['Jantárová', '#ffbf00'], ['Horčicová', '#d4a017'], ['Neapolská žltá', '#f5d78e'], ['Medová', '#e0a030'],
    ['Okrová', '#cc7722'], ['Zlatý oker', '#c99a3b'], ['Surová siena', '#d68a59'], ['Pálená siena', '#e97451'],
    ['Pálená umbra', '#8a3324'], ['Surová umbra', '#826644'], ['Terakota', '#e2725b'], ['Tehlová', '#b5523b'],
    ['Hrdzavá', '#b7410e'], ['Medená', '#b87333'], ['Bronzová', '#a9743a'], ['Karamelová', '#c68e4e'],
    ['Tekvicová', '#f07818'], ['Mandarínková', '#f28500'], ['Broskyňová', '#ffcba4'], ['Marhuľová', '#fbb27f'],
    ['Koralová', '#ff7f50'], ['Lososová', '#fa8072'], ['Šarlátová', '#e8321e'], ['Rumelková', '#e34234'],
    ['Kadmiová červená', '#d22b2b'], ['Karmínová', '#b0122f'], ['Rubínová', '#9b111e'], ['Granátová', '#7b2030'],
    ['Bordová', '#6d1a2d'], ['Burgundská', '#800020'], ['Mahagónová', '#7a3020'], ['Púdrovo ružová', '#e8c4c0'],
    ['Staroružová', '#c98f93'], ['Flamingová', '#fc8eac'], ['Lososovo ružová', '#ff9a9a'], ['Fuksiová', '#d6338a'],
    ['Purpurová', '#a3246e'], ['Malinová', '#c72c5b'], ['Cyklaménová', '#e05aa0'], ['Magenta', '#c8237f'],
    ['Marenová', '#a8324a'], ['Slivková', '#6b2c56'], ['Baklažánová', '#4a2545'], ['Ametystová', '#9966cc'],
    ['Orgovánová', '#c8a2c8'], ['Levanduľová', '#b09fd8'], ['Fialková', '#7a4fb0'], ['Vresová', '#9e7bb5'],
    ['Indigo', '#3f2f83'], ['Ultramarín', '#2a3fa5'], ['Kobaltová modrá', '#1f4fb5'], ['Zafírová', '#1c4fa0'],
    ['Pruská modrá', '#15395b'], ['Polnočná modrá', '#1c2450'], ['Azúrová', '#2f8fe0'], ['Nevädzová', '#6495ed'],
    ['Blankytná', '#87bfea'], ['Bledomodrá', '#b9d3ea'], ['Oceľová modrá', '#4f81b0'], ['Denimová', '#5678a4'],
    ['Bridlicová', '#6a7b90'], ['Holubia modrá', '#8fa3bf'], ['Petrolejová', '#175e6c'], ['Tyrkysová', '#30b5a8'],
    ['Akvamarínová', '#7fd8c8'], ['Azúrovo zelená', '#2f9f9f'], ['Mätová', '#a6dfc0'], ['Patinová', '#5f9e85'],
    ['Malachitová', '#1b9b5a'], ['Smaragdová', '#1f9a62'], ['Nefritová', '#2f8f63'], ['Viridiánová', '#40826d'],
    ['Fľaškovo zelená', '#1f4a38'], ['Jedľová', '#2c5540'], ['Machová', '#7b8b45'], ['Olivová', '#7a7a30'],
    ['Šalviová', '#a3b18a'], ['Pistáciová', '#a9ca80'], ['Limetková', '#b5d334'], ['Hrášková', '#7fb54a'],
    ['Trávová', '#4f9a35'], ['Chartreuse', '#c6e020'], ['Khaki', '#b5a677'], ['Piesková', '#d9c08f'],
    ['Béžová', '#dcc8a8'], ['Slonová kosť', '#f4efdc'], ['Vanilková', '#f3e5ab'], ['Krémová', '#f7ecd0'],
    ['Ľanová', '#e6dccb'], ['Taupe', '#857568'], ['Kakaová', '#6f4a36'], ['Gaštanová', '#7a4030'],
    ['Čokoládová', '#4d2f24'], ['Sépiová', '#664a30'], ['Perleťová', '#e6e3dc'], ['Popolavá', '#b4b3ae'],
    ['Holubia sivá', '#92949c'], ['Kamenná sivá', '#86837a'], ['Grafitová', '#484a50'], ['Antracitová', '#30333a'],
    ['Ebenová', '#25211f'],
  ].map(([name, hex]) => ({ name, lab: rgbToLab(hexToRgb(hex)) }));

  /** Najbližší zaužívaný názov a jeho vzdialenosť (ΔE). */
  function nearestName(rgb) {
    const lab = rgbToLab(rgb);
    let best = NAMES[0], bd = Infinity;
    for (const n of NAMES) {
      const d = deltaE2000(lab, n.lab);
      if (d < bd) { bd = d; best = n; }
    }
    return { name: best.name, distance: bd };
  }

  global.Color = { hexToRgb, rgbToHex, mix, rgbToLab, deltaE2000, matchPercent, nearestName };
})(window);
