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
  uniform sampler2D t3, t4, t5;  // koľko ktorého pigmentu je práve na ploche
  uniform vec4 v0, v1; uniform float v2;   // koľko ho tam má byť
  uniform float hold, keep;      // súdržnosť, dorovnanie objemu
  uniform vec2 dim;              // rozmer plochy, kratšia strana = 1
  uniform vec2 a, b;             // úsek ťahu
  uniform float rad, seed;
  uniform vec3 drop;             // x, y, polomer (0 = žiadna kvapka)
  uniform vec4 d0, d1; uniform float d2;
  uniform vec4 m0, m1; uniform float m2;   // cieľový pomer celej zmesi
  uniform float ridge, knead;    // knead = ako silno ťah mieša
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
      src = x - mv * w * (.7 + .16*bristle(s));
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

    // Miešanie: pod ťahom sa farba spája len s tým, čo je naozaj vedľa nej.
    if (knead > 0. && w > 0. && h > 2e-2) {
      vec4 a0 = c0, a1 = c1; float a2 = c2;
      for (int i=0;i<8;i++) {
        float t = float(i)*2.399 + seed, l = rad*(.18 + .5*float(i)/8.);
        vec2 z = q + vec2(cos(t),sin(t))*l/dim;
        a0 += texture(t0,z); a1 += texture(t1,z); a2 += texture(t2,z).r;
      }
      float ah = dot(a0,vec4(1)) + dot(a1,vec4(1)) + a2;
      a0 /= ah; a1 /= ah; a2 /= ah;
      float f = knead*w;
      vec4 n0 = mix(c0/h,a0,f), n1 = mix(c1/h,a1,f); float n2 = mix(c2/h,a2,f);
      // Takmer premiešaná farba sa dotiahne na presný pomer kvapiek (vyrovná nepresnosť simulácie).
      float off = dot(abs(n0-m0),vec4(1)) + dot(abs(n1-m1),vec4(1)) + abs(n2-m2);
      float pull = min(1., f*1.1)*(1.-smoothstep(.2,.8,off));
      h = mix(h, ah/9., f*.3);
      c0 = mix(n0,m0,pull)*h; c1 = mix(n1,m1,pull)*h; c2 = mix(n2,m2,pull)*h;
    }
    // Tenký film sa stiahne späť k hromade a jeho objem sa vráti tam, kde farba je.
    // Množstvo každého pigmentu tak ostáva podľa kvapiek, nech sa ťahá akokoľvek.
    if (hold > 0.) {
      // povrchové napätie: okraj sa zaoblí a príliš vysoká vrstva sa rozleje do strán
      float e = .85*(1. - smoothstep(.5,.85,h)) + .5*smoothstep(1.,1.3,h);
      if (e > 0.) {
        vec2 z = 1.9/vec2(textureSize(t0,0));
        vec4 b0 = c0*2., b1 = c1*2.; float b2 = c2*2.;
        for (int i=0;i<6;i++) {
          vec2 l = q + vec2(cos(float(i)*1.0472), sin(float(i)*1.0472))*z;
          b0 += texture(t0,l); b1 += texture(t1,l); b2 += texture(t2,l).r;
        }
        // vyrovnáva sa len hrúbka, odtiene sa samy nemiešajú
        float bh = dot(b0,vec4(1)) + dot(b1,vec4(1)) + b2, lh = mix(h, bh/8., e);
        if (h > .08) { c0 *= lh/h; c1 *= lh/h; c2 *= lh/h; }
        else if (bh > 1e-4) { c0 = b0*lh/bh; c1 = b1*lh/bh; c2 = b2*lh/bh; }
        h = lh;
      }
      float k = 1. - hold*(1. - smoothstep(.1,.5,h));
      c0 *= k; c1 *= k; c2 *= k;
    }
    if (keep > 0.) {
      vec4 g0 = clamp(v0/max(texture(t3,vec2(.5)),1e-5), .85, 1.15), g1 = clamp(v1/max(texture(t4,vec2(.5)),1e-5), .85, 1.15);
      float g2 = clamp(v2/max(texture(t5,vec2(.5)).r,1e-5), .85, 1.15);
      c0 *= mix(vec4(1),g0,keep); c1 *= mix(vec4(1),g1,keep); c2 *= mix(1.,g2,keep);
    }
    h = dot(c0,vec4(1)) + dot(c1,vec4(1)) + c2;
    if (h > 1.4) { float k = 1.4/h; c0 *= k; c1 *= k; c2 *= k; }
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
  uniform bool enc;                      // sRGB výstup na odčítanie výsledku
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
    rgb = clamp(rgb,0.,1.);
    if (enc) rgb = mix(12.92*rgb, 1.055*pow(rgb,vec3(1./2.4))-.055, step(.0031308,rgb));
    o = vec4(rgb, h);
  }`;

  // Priemerné množstvo pigmentov na ploche.
  const SUM = `#version 300 es
  precision highp float;
  uniform sampler2D t0, t1, t2;
  layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
  void main(){
    o0 = o1 = o2 = vec4(0);
    for (int y=0;y<72;y++) for (int x=0;x<72;x++) {
      vec2 q = (vec2(x,y)+.5)/72.;
      o0 += texture(t0,q)/5184.; o1 += texture(t1,q)/5184.; o2 += texture(t2,q)/5184.;
    }
  }`;

  // Kópia stavu (krok späť, zmena veľkosti okna).
  const COPY = `#version 300 es
  precision highp float;
  in vec2 uv; uniform sampler2D t0, t1, t2; uniform vec2 to, from;
  layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2;
  void main(){
    vec2 q = (uv-.5)*to/from + .5;
    float k = all(lessThan(abs(q-.5),vec2(.5))) ? 1. : 0.;
    o0 = texture(t0,q)*k; o1 = texture(t1,q)*k; o2 = texture(t2,q)*k;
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
    const sim = program(SIM), tint = program(TINT), light = program(LIGHT), copy = program(COPY), sum = program(SUM);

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

    function texture(w, h, bytes) {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      if (bytes) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    }
    function target(w, h, n, bytes) {
      const tex = Array.from({ length: n }, () => texture(w, h, bytes));
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      const at = tex.map((t, i) => {
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0);
        return gl.COLOR_ATTACHMENT0 + i;
      });
      gl.drawBuffers(at);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      return { tex, fb, w, h };
    }
    function bind(pr, texs) {
      gl.useProgram(pr.pr);
      texs.forEach((t, i) => {
        gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(pr.u(texs.length === 1 ? 'tex' : 't' + i), i);
      });
    }

    const G = target(1, 1, 3);
    let W = 0, H = 0, sw = 0, sh = 0, dim = [1, 1], A, B, C;
    let mixR = new Array(9).fill(0), volume = new Array(9).fill(0);
    const ratio = (pr) => {
      gl.uniform4fv(pr.u('m0'), mixR.slice(0, 4)); gl.uniform4fv(pr.u('m1'), mixR.slice(4, 8)); gl.uniform1f(pr.u('m2'), mixR[8]);
    };

    const drop3 = t => { if (t) { t.tex.forEach(x => gl.deleteTexture(x)); gl.deleteFramebuffer(t.fb); } };
    function copyTo(src, srcDim, dst, dstDim) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); gl.viewport(0, 0, dst.w, dst.h);
      bind(copy, src.tex);
      gl.uniform2fv(copy.u('to'), dstDim); gl.uniform2fv(copy.u('from'), srcDim);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    function allocate(pw, ph, short, keep) {
      const old = A, oldDim = dim;
      drop3(B); drop3(C);
      W = pw; H = ph; canvas.width = W; canvas.height = H;
      const m = Math.min(W, H);
      dim = [W / m, H / m];
      sw = Math.round(dim[0] * short); sh = Math.round(dim[1] * short);
      A = target(sw, sh, 3); B = target(sw, sh, 3); C = target(sw, sh, 1);
      if (old && keep) copyTo(old, oldDim, A, dim);
      drop3(old);
    }
    function wipe() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, A.fb);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    }
    function step(s) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, B.fb); gl.viewport(0, 0, sw, sh);
      if (s.keep) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.viewport(0, 0, 1, 1);
        bind(sum, A.tex);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, B.fb); gl.viewport(0, 0, sw, sh);
      }
      bind(sim, A.tex.concat(G.tex));
      const v = volume.map(n => n / (dim[0] * dim[1]));
      gl.uniform4fv(sim.u('v0'), v.slice(0, 4)); gl.uniform4fv(sim.u('v1'), v.slice(4, 8)); gl.uniform1f(sim.u('v2'), v[8]);
      gl.uniform1f(sim.u('hold'), s.hold || 0); gl.uniform1f(sim.u('keep'), s.keep || 0);
      gl.uniform2fv(sim.u('dim'), dim);
      gl.uniform2fv(sim.u('a'), s.a || [0, 0]); gl.uniform2fv(sim.u('b'), s.b || [0, 0]);
      gl.uniform1f(sim.u('rad'), s.rad || 0.1); gl.uniform1f(sim.u('seed'), s.seed || 0);
      gl.uniform3fv(sim.u('drop'), s.drop || [0, 0, 0]);
      const d = new Array(9).fill(0); if (s.drop) d[s.pigment] = 1;
      gl.uniform4fv(sim.u('d0'), d.slice(0, 4)); gl.uniform4fv(sim.u('d1'), d.slice(4, 8)); gl.uniform1f(sim.u('d2'), d[8]);
      ratio(sim);
gl.uniform1f(sim.u('ridge'), s.ridge || 1); gl.uniform1f(sim.u('knead'), s.knead || 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      [A, B] = [B, A];
    }
    function render() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, C.fb); gl.viewport(0, 0, sw, sh);
      bind(tint, A.tex); ratio(tint); gl.uniform1i(tint.u('enc'), 0);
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
        wipe();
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
    const BRUSH = 0.115, DROP_R = 0.118, DROP_VOLUME = Math.PI * DROP_R * DROP_R * 0.82;
    const dabs = samples(opts.sampleSize);
    mixR = new Array(9).fill(0);

    // ---------- priebeh ----------
    let total = 0, drops = [], last = 0, running = false, placed = 0, relax = 0;
    let hand = null, handSeed = 0;

    function resize() {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr);
      if (!w || !h || (w === W && h === H)) return;
      allocate(w, h, Math.min(520, Math.round(Math.min(w, h) * 0.8)), true);
      render();
    }
    function wake() {
      if (running) return;
      running = true; last = performance.now();
      requestAnimationFrame(frame);
    }
    function land(d, g) {
      step({ drop: [d.x, d.y, d.r * (0.35 + 0.65 * Math.sin(g * Math.PI / 2))], pigment: d.pigment, seed: d.seed });
    }
    function frame(now) {
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000)); last = now;
      for (const d of drops) { d.t = Math.min(1, d.t + dt / 0.16); land(d, d.t); }
      drops = drops.filter(d => d.t < 1);
      if (hand) for (const pt of hand.queue.splice(0, 14)) stroke(pt);
      if (relax > 0 && !(hand && hand.queue.length)) { relax--; step({ hold: 0.1, keep: 0.6 }); }
      render();
      if (drops.length || relax > 0 || (hand && hand.queue.length)) requestAnimationFrame(frame); else running = false;
    }
    function stroke(pt) {
      const len = Math.hypot(pt[0] - hand.prev[0], pt[1] - hand.prev[1]);
      step({ a: hand.prev, b: pt, rad: BRUSH, seed: handSeed, ridge: 1.7, knead: 1 - Math.exp(-len / BRUSH * 0.55), hold: Math.min(0.14, len * 5), keep: 0.6 });
      relax = 40;
      hand.prev = pt;
    }
    // Dokončí rozpracované kvapky a ťahy naraz (pred uložením alebo vyhodnotením).
    function flush() {
      for (const d of drops) land(d, 1);
      drops = [];
      if (hand) for (const pt of hand.queue.splice(0)) stroke(pt);
    }

    function setMix(amounts) {
      total = amounts.reduce((x, y) => x + y, 0);
      volume = amounts.map(n => n * DROP_VOLUME);
      mixR = amounts.map(n => (total ? n / total : 0));
    }
    /** Kvapne pigment vedľa predošlých; amount 1 = celá, 0.5 = polovičná. */
    function add(index, amounts, amount) {
      flush();
      if (!total) placed = 0;
      setMix(amounts);
      const th = placed * 2.4 + 0.6, r = placed ? 0.15 + 0.07 * ((placed * 0.618) % 1) : 0;
      placed++;
      drops.push({ x: Math.cos(th) * r, y: Math.sin(th) * r, r: DROP_R * Math.sqrt(amount), pigment: index, seed: Math.random() * 9, t: 0 });
      wake();
    }
    function clear() { flush(); relax = 0; wipe(); setMix(new Array(9).fill(0)); wake(); }
    function save() {
      flush();
      const s = { t: target(sw >> 1, sh >> 1, 3), dim, placed };
      copyTo(A, dim, s.t, dim);
      return s;
    }
    function restore(s, amounts) {
      flush(); relax = 0; setMix(amounts); placed = s.placed;
      copyTo(s.t, s.dim, A, dim); drop3(s.t);
      wake();
    }
    /** Farby, ktoré sú naozaj na palete: pole [r, g, b]. */
    function read() {
      flush();
      const w = Math.round(dim[0] * 110), h = Math.round(dim[1] * 110);
      const t = target(w, h, 1, true);
      gl.viewport(0, 0, w, h);
      bind(tint, A.tex); ratio(tint); gl.uniform1i(tint.u('enc'), 1);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      const px = new Uint8Array(w * h * 4), out = [];
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      drop3(t); wake();
      for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 45) out.push([px[i], px[i + 1], px[i + 2]]);
      return out;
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
      if (opts.onStroke) opts.onStroke();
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
    const release = () => { if (hand) flush(); hand = null; };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);

    new ResizeObserver(resize).observe(canvas);
    resize();
    return { dabs, add, clear, save, restore, discard: s => drop3(s.t), read };
  }

  global.Paint = { create };
})(window);
