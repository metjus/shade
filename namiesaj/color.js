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
    return hexToRgb(out.toString());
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

  /** Zhoda v percentách. ΔE 0 = 100 %, ΔE ≥ 40 = 0 %. Krivka odmeňuje jemné doladenie. */
  function matchPercent(rgbA, rgbB) {
    const d = deltaE2000(rgbToLab(rgbA), rgbToLab(rgbB));
    return Math.max(0, 100 * (1 - Math.pow(d / 40, 0.8)));
  }

  // Slovenské názvy odtieňov; vyberá sa najbližší podľa ΔE.
  const NAMES = [
    ['Citrónová', '#f4dc3a'], ['Slnečnicová', '#f2b705'], ['Horčicová', '#c9a227'], ['Okrová', '#c88a2e'],
    ['Marhuľová', '#f3a66b'], ['Mandarínková', '#ef7d1f'], ['Tehlová', '#a9472f'], ['Hrdzavá', '#8e3b1f'],
    ['Paradajková', '#e0402e'], ['Karmínová', '#b3172d'], ['Višňová', '#7c1630'], ['Bordová', '#5e1a2a'],
    ['Lososová', '#f08a7a'], ['Koralová', '#ee6a5b'], ['Ružová', '#f4a3bd'], ['Malinová', '#c8235f'],
    ['Purpurová', '#9c2a7d'], ['Slivková', '#5e2a55'], ['Levanduľová', '#a99bd6'], ['Fialková', '#6b4fa3'],
    ['Indigová', '#33307a'], ['Námornícka', '#1f2b55'], ['Kobaltová', '#1f4fa8'], ['Džínsová', '#5678a4'],
    ['Nebeská', '#8cc0e8'], ['Ľadová', '#cde6ee'], ['Azúrová', '#2a8fd0'], ['Petrolejová', '#1b5e6b'],
    ['Tyrkysová', '#2aa79b'], ['Mätová', '#9fdcbf'], ['Smaragdová', '#1d8a5a'], ['Fľašková', '#1f4d34'],
    ['Trávová', '#5aa035'], ['Limetková', '#b6d33a'], ['Olivová', '#6f7032'], ['Šalviová', '#9aae8b'],
    ['Khaki', '#a79c6a'], ['Piesková', '#d8c39a'], ['Krémová', '#f2e8cf'], ['Slonovinová', '#f6f1e3'],
    ['Kakaová', '#6b4532'], ['Gaštanová', '#4a2c22'], ['Karamelová', '#b9773a'], ['Béžová', '#cdb79e'],
    ['Holubia', '#8c8f99'], ['Grafitová', '#3b3d42'], ['Popolavá', '#b5b4b0'], ['Antracitová', '#26272b'],
    ['Pastelovo zelená', '#c7e2b0'], ['Pastelovo modrá', '#b9cde6'], ['Púdrová', '#e8c4c0'], ['Morská', '#2f7f8f']
  ].map(([name, hex]) => ({ name, lab: rgbToLab(hexToRgb(hex)) }));

  function nameOf(rgb) {
    const lab = rgbToLab(rgb);
    let best = NAMES[0], bd = Infinity;
    for (const n of NAMES) {
      const d = deltaE2000(lab, n.lab);
      if (d < bd) { bd = d; best = n; }
    }
    return best.name;
  }

  global.Color = { hexToRgb, rgbToHex, mix, rgbToLab, deltaE2000, matchPercent, nameOf };
})(window);
