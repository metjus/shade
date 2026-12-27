/*
 * Paleta: simulácia hustej farby vo WebGL2.
 * Každý bod nesie množstvo všetkých deviatich pigmentov. Ťah ich posúva a vrství,
 * odtieň sa počíta spektrálne z ich pomeru (rovnaký model ako skóre) a povrch sa nasvieti podľa hrúbky.
 */
(function (global) {
  'use strict';

  const VERT = `#version 300 es
  in vec2 p; out vec2 uv;
  void main(){ uv = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;

  // Pohyb, nanášanie a premiešavanie pigmentov.
  const SIM = `#version 300 es
  precision highp float;
  in vec2 uv;
  uniform sampler2D t0, t1, t2;
  uniform vec2 dim;              // rozmer plochy, kratšia strana = 1
  uniform vec2 a, b;             // úsek ťahu
  uniform float rad, seed;
  uniform vec3 drop;             // x, y, polomer (0 = žiadna kvapka)
  uniform vec4 d0, d1; uniform float d2;
  uniform vec4 m0, m1; uniform float m2;   // cieľový pomer celej zmesi
  uniform float blend, settle, pool, ridge;
  layout(location=0) out vec4 o0;
  layout(location=1) out vec4 o1;
  layout(location=2) out vec4 o2;

  float bristle(float s){
    return .45*sin(s*9.+seed) + .32*sin(s*21.+seed*2.3) + .23*sin(s*43.+seed*4.1);
  }
  float wobble(float t, float k){
    return .055*sin(3.*t+k) + .035*sin(5.*t-k*1.7) + .05*sin(2.*t+k*.6);
  }
  void main(){
    vec2 x = (uv - .5) * dim;
    vec2 mv = b - a; float len = length(mv);
    vec2 src = x; float w = 0., s = 0.;
    if (len > 1e-6) {
      float k = clamp(dot(x-a, mv)/(len*len), 0., 1.);
      float d = length(x - a - mv*k);
      w = 1. - smoothstep(.35, 1., d/rad);
      s = dot(x-b, vec2(-mv.y, mv.x)/len)/rad;
      src = x - mv * w * (.86 + .14*bristle(s));
    }
    vec2 q = src/dim + .5;
    vec4 c0 = texture(t0,q), c1 = texture(t1,q); float c2 = texture(t2,q).r;

    if (w > 0.) {
      float g = 1. + min(len/rad, .5) * w * ridge * (.34*bristle(s) + .16*smoothstep(.45,.8,abs(s)) - .05);
      c0 *= g; c1 *= g; c2 *= g;
    }
    float h = dot(c0,vec4(1)) + dot(c1,vec4(1)) + c2;

    if (drop.z > 0.) {
      vec2 e = x - drop.xy; float t = atan(e.y, e.x);
      float r = length(e) / (drop.z * (1. + wobble(t, seed)));
      float m = 1. - smoothstep(.86, 1., r);
      float dome = .55 + .5*sqrt(max(0., 1.-r*r)) + .07*sin(r*15. - t*2. + seed) * (1.-r);
      float nh = max(h*.55 + dome*.62, dome);
      c0 = mix(c0, d0*nh, m); c1 = mix(c1, d1*nh, m); c2 = mix(c2, d2*nh, m);
      h = mix(h, nh, m);
    }

    // Hromada sa drží pokope a má objem podľa počtu kvapiek.
    float t = atan(x.y, x.x);
    float r = length(x) - pool*(1. + wobble(t, 1.3));
    float shape = pool > 0. ? (1.-smoothstep(-.055, .012, r)) * (.82 + .12*smoothstep(-.2,-.05,r)) : 0.;
    float nh = clamp(mix(h, shape, settle), 0., 1.7);

    if (h > 2e-2) { c0 /= h; c1 /= h; c2 /= h; } else {
      // nový okraj preberá farbu od najbližšej farby smerom k stredu
      c0 = m0; c1 = m1; c2 = m2;
      for (int i=1;i<=6;i++) {
        vec2 z = x*(1.-float(i)*.035)/dim + .5;
        vec4 e0 = texture(t0,z), e1 = texture(t1,z); float e2 = texture(t2,z).r;
        float e = dot(e0,vec4(1)) + dot(e1,vec4(1)) + e2;
        if (e > .02) { c0 = e0/e; c1 = e1/e; c2 = e2/e; break; }
      }
    }
    c0 = mix(c0,m0,blend)*nh; c1 = mix(c1,m1,blend)*nh; c2 = mix(c2,m2,blend)*nh;
    o0 = c0; o1 = c1; o2 = vec4(c2,0.,0.,1.);
  }`;

  // Pomer pigmentov -> farba (Kubelka–Munk v 38 pásmach). Alfa nesie hrúbku.
  const TINT = `#version 300 es
  precision highp float;
  in vec2 uv; out vec4 o;
  uniform sampler2D t0, t1, t2;
  uniform vec4 k0[38], k1[38], k2[38];   // K/S pigmentov; k2 = (pigment 9, váhy RGB)
  uniform vec4 w0, w1; uniform float w2;
  uniform vec4 m0, m1; uniform float m2;
  void main(){
    vec4 a = texture(t0,uv), b = texture(t1,uv); float c = texture(t2,uv).r;
    float h = dot(a,vec4(1)) + dot(b,vec4(1)) + c;
    if (h < 1e-3) { a = m0; b = m1; c = m2; }
    a *= w0; b *= w1; c *= w2;
    float sum = max(1e-9, dot(a,vec4(1)) + dot(b,vec4(1)) + c);
    vec3 rgb = vec3(0);
    for (int i=0;i<38;i++){
      float ks = (dot(a,k0[i]) + dot(b,k1[i]) + c*k2[i].x)/sum;
      rgb += (1. + ks - sqrt(ks*ks + 2.*ks)) * k2[i].yzw;
    }
    o = vec4(clamp(rgb,0.,1.), h);
  }`;

  // Svetlo, lesk a tieň. Rovná plocha má presne farbu zmesi.
  const LIGHT = `#version 300 es
  precision highp float;
  in vec2 uv; out vec4 o;
  uniform sampler2D tex; uniform vec2 res, dim;
  vec4 cubic(vec2 p){
    vec2 x = p*res - .5, f = fract(x), i = x - f;
    vec2 f2=f*f, f3=f2*f;
    vec2 w0=(1.-f)*(1.-f)*(1.-f)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., w2=1.-w0-w1-w3;
    vec2 g0=w0+w1, g1=w2+w3;
    vec2 a=(i-.5+w1/g0)/res, b=(i+1.5+w3/g1)/res;
    return g0.y*(g0.x*texture(tex,vec2(a.x,a.y))+g1.x*texture(tex,vec2(b.x,a.y)))
         + g1.y*(g0.x*texture(tex,vec2(a.x,b.y))+g1.x*texture(tex,vec2(b.x,b.y)));
  }
  float body(float h){ return h/(h+.35)*1.35; }
  float H(vec2 p){ return body(cubic(p).a); }
  void main(){
    vec4 c = cubic(uv);
    vec2 px = 1.1/res;
    float hx = H(uv+vec2(px.x,0.)) - H(uv-vec2(px.x,0.));
    float hy = H(uv+vec2(0.,px.y)) - H(uv-vec2(0.,px.y));
    vec2 grad = vec2(hx,hy) * res/dim / 2.2;
    vec3 n = normalize(vec3(-grad*.075, 1.));
    vec3 L = normalize(vec3(-.5,.62,.85));
    float cov = smoothstep(.07,.15,c.a);

    float dif = dot(n,L)/L.z;
    float lit = dif > 1. ? 1. + (dif-1.)*.45 : mix(1., max(dif,0.), .62);
    vec3 col = c.rgb * lit;

    // odraz okna a mäkkého svetla
    vec3 hv = normalize(L + vec3(0,0,1));
    float sp = max(dot(n,hv),0.);
    float flatSp = hv.z;
    float gloss = max(0., pow(sp,110.) - pow(flatSp,110.));
    float sheen = max(0., pow(sp,16.) - pow(flatSp,16.));
    vec3 L2 = normalize(vec3(.75,-.35,.6)); vec3 h2 = normalize(L2+vec3(0,0,1));
    float rim = max(0., pow(max(dot(n,h2),0.),40.) - pow(h2.z,40.));
    col += gloss*.62 + sheen*.07 + rim*.09;

    // tieň na podklade
    float sh = 0., contact = 0.;
    for (int i=0;i<12;i++){
      float t = float(i)*2.399, r = sqrt((float(i)+.5)/12.);
      vec2 d = vec2(cos(t),sin(t))*r;
      sh += smoothstep(.05,.5, texture(tex, uv + (vec2(-.017,.023) + d*.026)/dim).a);
      contact += smoothstep(.05,.4, texture(tex, uv + (vec2(-.004,.006) + d*.009)/dim).a);
    }
    float shadow = 1. - (1.-.26*sh/12.)*(1.-.3*contact/12.);
    vec3 s = mix(12.92*col, 1.055*pow(max(col,vec3(0)),vec3(1./2.4))-.055, step(.0031308,col));
    o = vec4(clamp(s,0.,1.)*cov, cov + (1.-cov)*shadow);
  }`;

  function create(canvas, pigments, opts) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
    if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;

    function program(frag) {
      const pr = gl.createProgram();
      for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        gl.attachShader(pr, s);
      }
      gl.bindAttribLocation(pr, 0, 'p');
      gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      const cache = {};
      return { pr, u: n => (n in cache ? cache[n] : (cache[n] = gl.getUniformLocation(pr, n))) };
    }
    const sim = program(SIM), tint = program(TINT), light = program(LIGHT);

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);

    // Spektrálne konštanty pigmentov, zhodné s Color.mix.
    const spec = pigments.map(p => new spectral.Color(p.hex));
    const wts = pigments.map((p, i) => p.strength * p.strength * spec[i].luminance);
    const k0 = [], k1 = [], k2 = [];
    for (let i = 0; i < 38; i++) {
      const unit = new Array(38).fill(0); unit[i] = 1;
      const rgb = new spectral.Color(unit).lRGB;
      const ks = spec.map(c => c.KS[i]);
      k0.push(...ks.slice(0, 4)); k1.push(...ks.slice(4, 8)); k2.push(ks[8], ...rgb);
    }
    gl.useProgram(tint.pr);
    gl.uniform4fv(tint.u('k0'), k0); gl.uniform4fv(tint.u('k1'), k1); gl.uniform4fv(tint.u('k2'), k2);
    gl.uniform4fv(tint.u('w0'), wts.slice(0, 4)); gl.uniform4fv(tint.u('w1'), wts.slice(4, 8)); gl.uniform1f(tint.u('w2'), wts[8]);

    function texture(w, h) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    }
    function target(w, h, n) {
      const tex = Array.from({ length: n }, () => texture(w, h));
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      const at = tex.map((t, i) => {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
        return gl.COLOR_ATTACHMENT0 + i;
      });
      gl.drawBuffers(at);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      return { tex, fb };
    }
    function bind(pr, texs) {
      gl.useProgram(pr.pr);
      texs.forEach((t, i) => {
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(pr.u(texs.length === 1 ? 'tex' : 't' + i), i);
      });
    }

    let W = 0, H = 0, sw = 0, sh = 0, dim = [1, 1], A, B, C;
    let mixR = new Array(9).fill(0);
    const ratio = (pr) => {
      gl.uniform4fv(pr.u('m0'), mixR.slice(0, 4)); gl.uniform4fv(pr.u('m1'), mixR.slice(4, 8)); gl.uniform1f(pr.u('m2'), mixR[8]);
    };

    function allocate(pw, ph, short) {
      for (const t of [A, B, C]) if (t) { t.tex.forEach(x => gl.deleteTexture(x)); gl.deleteFramebuffer(t.fb); }
      W = pw; H = ph; canvas.width = W; canvas.height = H;
      const m = Math.min(W, H);
      dim = [W / m, H / m];
      sw = Math.round(dim[0] * short); sh = Math.round(dim[1] * short);
      A = target(sw, sh, 3); B = target(sw, sh, 3); C = target(sw, sh, 1);
    }
    function step(s) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, B.fb); gl.viewport(0, 0, sw, sh);
      bind(sim, A.tex);
      gl.uniform2fv(sim.u('dim'), dim);
      gl.uniform2fv(sim.u('a'), s.a || [0, 0]); gl.uniform2fv(sim.u('b'), s.b || [0, 0]);
      gl.uniform1f(sim.u('rad'), s.rad || 0.1); gl.uniform1f(sim.u('seed'), s.seed || 0);
      gl.uniform3fv(sim.u('drop'), s.drop || [0, 0, 0]);
      const d = new Array(9).fill(0); if (s.drop) d[s.pigment] = 1;
      gl.uniform4fv(sim.u('d0'), d.slice(0, 4)); gl.uniform4fv(sim.u('d1'), d.slice(4, 8)); gl.uniform1f(sim.u('d2'), d[8]);
      ratio(sim);
      gl.uniform1f(sim.u('ridge'), s.ridge || 1); gl.uniform1f(sim.u('blend'), s.blend || 0); gl.uniform1f(sim.u('settle'), s.settle || 0); gl.uniform1f(sim.u('pool'), s.pool || 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      [A, B] = [B, A];
    }
    function render() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, C.fb); gl.viewport(0, 0, sw, sh);
      bind(tint, A.tex); ratio(tint);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H);
      bind(light, C.tex);
      gl.uniform2f(light.u('res'), sw, sh); gl.uniform2fv(light.u('dim'), dim);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    /** Vzorky pigmentov: krátky hustý ťah pre každý z nich. */
    function samples(size) {
      allocate(size, size, 200);
      return pigments.map((p, i) => {
        mixR = new Array(9).fill(0); mixR[i] = 1;
        step({ settle: 1, pool: 0 });
        const turn = i * 1.9 + 0.4;
        step({ drop: [0, 0, 0.36], pigment: i, seed: i * 2.1 + 1 });
        let prev = null;
        for (let k = 0; k <= 46; k++) {
          const t = k / 46, th = turn + t * 5.4, r = 0.21 * (1 - t * 0.75);
          const pt = [Math.cos(th) * r, Math.sin(th) * r];
          if (prev) step({ a: prev, b: pt, rad: 0.2, seed: i * 3.7 + 2, ridge: 1.5 });
          prev = pt;
        }
        // odtiahnutá špička
        const e = [prev[0] + Math.cos(turn) * 0.2, prev[1] + Math.sin(turn) * 0.2];
        for (let k = 0; k < 8; k++) {
          const f = u => [prev[0] + (e[0] - prev[0]) * u, prev[1] + (e[1] - prev[1]) * u];
          step({ a: f(k / 8), b: f((k + 1) / 8), rad: 0.09 * (1 - k / 14), seed: i });
        }
        render();
        const c = document.createElement('canvas');
        c.width = c.height = size;
        c.getContext('2d').drawImage(canvas, 0, 0);
        return c;
      });
    }
    const dabs = samples(opts.sampleSize);
    mixR = new Array(9).fill(0);

    // ---------- priebeh ----------
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let total = 0, pool = 0, drops = [], stir = null, stirs = 0, last = 0, running = false, clearing = 0;
    let hand = null, handSeed = 0;

    const poolFor = n => (n ? Math.min(0.4, 0.17 + 0.055 * Math.sqrt(n)) : 0);
    function resize() {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      if (!w || !h || (w === W && h === H)) return;
      allocate(w, h, Math.min(520, Math.round(Math.min(w, h) * 0.8)));
      if (total) step({ settle: 1, pool, blend: 1 });
      render();
    }
    function wake() {
      if (running) return;
      running = true; last = performance.now();
      requestAnimationFrame(frame);
    }
    function frame(now) {
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000)); last = now;
      const moving = drops.length || stir || hand && hand.queue.length || clearing > 0;

      for (const d of drops) {
        d.t += dt / 0.16;
        const g = Math.min(1, d.t);
        step({ drop: [d.x, d.y, d.r * (0.35 + 0.65 * Math.sin(g * Math.PI / 2))], pigment: d.pigment, seed: d.seed });
      }
      drops = drops.filter(d => d.t < 1);

      if (stir && !drops.length) {
        const n = 5;
        for (let i = 0; i < n; i++) {
          stir.t = Math.min(1, stir.t + dt / n / stir.dur);
          const u = stir.t, th = stir.a0 + stir.dir * u * 15;
          const r = pool * (0.52 + 0.26 * Math.sin(u * 9 + stir.a0)) * (1 - 0.45 * u * u);
          const pt = [Math.cos(th) * r, Math.sin(th) * r * 0.96];
          const e = u * u;
          step({
            a: stir.prev || pt, b: pt, rad: pool * (0.5 - 0.16 * u), seed: stir.seed,
            blend: 1 - Math.exp(-dt / n * (0.3 + 13 * e)), settle: 1 - Math.exp(-dt / n * 5 * (1 - u) * (1 - u)), pool, ridge: 1.9
          });
          stir.prev = pt;
        }
        if (stir.t >= 1) { step({ blend: 1 }); stir = null; }
      }
      if (hand && hand.queue.length) {
        for (const pt of hand.queue.splice(0, 12)) {
          step({ a: hand.prev, b: pt, rad: 0.085, seed: handSeed, blend: 0.004 });
          hand.prev = pt;
        }
      }
      if (clearing > 0) {
        clearing -= dt / 0.35;
        step({ settle: clearing <= 0 ? 1 : 1 - Math.exp(-dt * 14), pool: 0 });
      }
      render();
      if (moving) requestAnimationFrame(frame); else running = false;
    }

    function setMix(counts) {
      total = counts.reduce((x, y) => x + y, 0);
      if (total) mixR = counts.map(n => n / total);
      pool = poolFor(total);
    }
    function startStir() {
      if (calm) { step({ settle: 1, pool, blend: 1 }); drops = []; wake(); return; }
      stirs++;
      // ďalšia kvapka počas miešania ťah predĺži, nepreruší
      stir = { t: 0, dur: 1.9, a0: stir ? stir.a0 + stir.dir * stir.t * 15 : stirs * 2.1, seed: stirs * 1.7, dir: stir ? stir.dir : (stirs % 2 ? 1 : -1), prev: null };
      wake();
    }
    function add(index, counts) {
      setMix(counts); clearing = 0;
      const first = total === 1;
      const th = Math.random() * 6.28, r = first ? 0 : pool * (0.25 + Math.random() * 0.35);
      drops.push({ x: Math.cos(th) * r, y: Math.sin(th) * r, r: first ? pool : Math.max(0.07, pool * 0.46), pigment: index, seed: Math.random() * 9, t: 0 });
      startStir();
    }
    function change(counts) {
      setMix(counts); drops = [];
      if (total) { clearing = 0; startStir(); } else { stir = null; clearing = 1; wake(); }
    }

    // Rozťahovanie prstom alebo myšou; farba nesmie odísť z plochy.
    function point(e) {
      const r = canvas.getBoundingClientRect(), m = Math.min(r.width, r.height);
      const x = (e.clientX - r.left - r.width / 2) / m, y = -(e.clientY - r.top - r.height / 2) / m;
      const mx = dim[0] / 2 - 0.13, my = dim[1] / 2 - 0.13;
      return [Math.max(-mx, Math.min(mx, x)), Math.max(-my, Math.min(my, y))];
    }
    canvas.addEventListener('pointerdown', e => {
      if (!total) return;
      canvas.setPointerCapture(e.pointerId);
      handSeed = Math.random() * 9;
      hand = { prev: point(e), last: point(e), queue: [] };
    });
    canvas.addEventListener('pointermove', e => {
      if (!hand) return;
      const to = point(e), from = hand.last;
      const n = Math.min(12, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.02));
      for (let i = 1; i <= n; i++) hand.queue.push([from[0] + (to[0] - from[0]) * i / n, from[1] + (to[1] - from[1]) * i / n]);
      hand.last = to;
      wake();
    });
    const release = () => { hand = null; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    new ResizeObserver(resize).observe(canvas);
    resize();
    return { dabs, add, change };
  }

  global.Paint = { create };
})(window);
