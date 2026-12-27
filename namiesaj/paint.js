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

  // Pohyb farby. Hromada ostáva vcelku; ťah v nej rozvíri farbu ako hustú nestlačiteľnú hmotu,
  // pruhy sa naťahujú, prekladajú a postupne do seba vtierajú.
  const SIM = `#version 300 es
  precision highp float;
  in vec2 uv;
  uniform sampler2D t0, t1, t2;  // pigmenty 1-4, 5-8, (9, stopy po špachtli)
  uniform sampler2D t3, t4, t5;  // koľko ktorého pigmentu je práve na ploche
  uniform vec2 dim;              // rozmer plochy, kratšia strana = 1
  uniform vec2 a, b;             // úsek ťahu
  uniform float rad, seed, rough;
  uniform vec4 drop;             // x, y, polomer na druhú pred a po (kvapka rastie)
  uniform float zoom;            // zmena mierky doterajšej farby pri raste hromady
  uniform vec4 d0, d1; uniform float d2;
  uniform vec4 m0, m1; uniform float m2;   // pomer celej zmesi
  uniform float pool, settle, keep;        // polomer hromady, návrat k jej tvaru, dorovnanie pomeru
  uniform vec2 mid;              // stred hromady
  uniform float edge[48];        // jej obrys: polomer v 48 smeroch, násobok pool
  layout(location=0) out vec4 o0;
  layout(location=1) out vec4 o1;
  layout(location=2) out vec4 o2;

  float blade(float s){
    return .4*sin(s*7.+seed) + .34*sin(s*17.+seed*2.3) + .26*sin(s*33.+seed*4.1);
  }
  float wobble(float t, float k){
    return .055*sin(3.*t+k) + .035*sin(5.*t-k*1.7) + .05*sin(2.*t+k*.6);
  }
  float rim(vec2 x){
    x -= mid;
    float t = (atan(x.y,x.x)/6.2831853 + 1.)*48., f = fract(t); int i = int(t);
    float a = edge[(i+47)%48], b = edge[i%48], c = edge[(i+1)%48], d = edge[(i+2)%48];
    // hladká krivka cez susedné body obrysu
    float e = (a*(1.-f)*(1.-f)*(1.-f) + b*(3.*f*f*f-6.*f*f+4.) + c*(-3.*f*f*f+3.*f*f+3.*f+1.) + d*f*f*f)/6.;
    return length(x) - pool*e;
  }
  float thick(vec2 z){
    return dot(texture(t0,z),vec4(1)) + dot(texture(t1,z),vec4(1)) + texture(t2,z).r;
  }
  // Prúdová funkcia ťahu: rýchlosť z nej je bez zdrojov, farba teda nikde nepribúda ani nemizne.
  // Obrys hromady sa hýbe tým istým prúdením (pozri move), preto sa dá naťahovať, ale neodtrhne sa.
  float stream(vec2 x, vec2 c, vec2 mv){
    vec2 r = x - c;
    float k = dot(r,r)/(rad*rad*.42);
    return (mv.x*r.y - mv.y*r.x)/(1.+k) * mix(1., .8, smoothstep(-.06,.02,rim(x)));
  }
  // Ostré prevzorkovanie (Catmull-Rom), aby sa pruhy nerozmazali samy od seba.
  vec4 sharp(sampler2D t, vec2 z, vec2 n){
    vec2 s = z*n, c = floor(s-.5)+.5, f = s-c;
    vec2 w0 = f*(-.5+f*(1.-.5*f)), w1 = 1.+f*f*(-2.5+1.5*f), w2 = f*(.5+f*(2.-1.5*f)), w3 = f*f*(-.5+.5*f);
    vec2 w12 = w1+w2, p0 = (c-1.)/n, p3 = (c+2.)/n, p12 = (c+w2/w12)/n;
    vec4 r = texture(t,vec2(p12.x,p0.y))*w12.x*w0.y + texture(t,vec2(p0.x,p12.y))*w0.x*w12.y
           + texture(t,p12)*w12.x*w12.y + texture(t,vec2(p3.x,p12.y))*w3.x*w12.y + texture(t,vec2(p12.x,p3.y))*w12.x*w3.y;
    return r/(w12.x*w0.y + w0.x*w12.y + w12.x*w12.y + w3.x*w12.y + w12.x*w3.y);
  }
  void main(){
    vec2 n = vec2(textureSize(t0,0));
    vec2 x = (uv - .5) * dim, mv = b - a, src = x;
    if (length(x-mid) > pool*1.65 + .1) { o0 = o1 = o2 = vec4(0); return; }   // ďaleko od hromady nič nie je
    float len = length(mv), w = 0., s = 0., load = 0., m = 0., dr = 1.;
    if (len > 1e-6) {
      vec2 c = (a+b)*.5, dir = mv/len, side = vec2(-dir.y, dir.x);
      for (int i=0;i<5;i++) load += thick((c + side*rad*(float(i)-2.)*.3)/dim + .5)/5.;
      load = smoothstep(.04,.5,load);    // naprázdno nič neposúva
      const float e = .002;
      vec2 u = vec2(stream(x+vec2(0,e),c,mv) - stream(x-vec2(0,e),c,mv),
                    stream(x-vec2(e,0),c,mv) - stream(x+vec2(e,0),c,mv)) / (2.*e);
      s = dot(x-c, side)/rad;
      w = 1. - smoothstep(.6, 1.1, length(x-c)/rad);
      u += mv * w * .3 * rough * blade(s) * smoothstep(.0,-.06,rim(x));   // nerovná hrana špachtle ťahá pruhy
      src = x - u*load;
    }
    if (drop.w > 0.) {
      // nová kvapka odtlačí doterajšiu farbu do strán
      vec2 e = x - drop.xy; float d = dot(e,e), t = atan(e.y,e.x);
      float k = 1. + wobble(t, seed); k *= k;
      dr = sqrt(d/(drop.w*k));
      float px = 1.2/n.y*dim.y/sqrt(drop.w);
      m = 1. - smoothstep(1.-px, 1.+px, dr);
      src = drop.xy + e*sqrt(max(d - (drop.w-drop.z)*k, 0.)/max(d,1e-9));
      src = mid + (src-mid)/zoom;
    }
    vec2 q = src/dim + .5;
    vec4 c0, c1; vec2 c2;
    if (length((q-uv)*n) > .002) {
      c0 = max(sharp(t0,q,n),0.); c1 = max(sharp(t1,q,n),0.); c2 = sharp(t2,q,n).rg; c2.r = max(c2.r,0.);
    } else { c0 = texture(t0,uv); c1 = texture(t1,uv); c2 = texture(t2,uv).rg; }
    float h = dot(c0,vec4(1)) + dot(c1,vec4(1)) + c2.r;

    if (h > .06) { c0 /= h; c1 /= h; c2.r /= h; }
    else {
      // okraj preberá farbu od najbližšej farby smerom k stredu
      c0 = m0; c1 = m1; c2 = vec2(m2,0.);
      for (int i=1;i<=9;i++) {
        vec2 z = (mid + (x-mid)*(1.-float(i)*.03))/dim + .5;
        float e = thick(z);
        if (e > .3) { c0 = texture(t0,z)/e; c1 = texture(t1,z)/e; c2 = vec2(texture(t2,z).r/e, 0.); break; }
      }
    }

    float amt = min(len/rad, 1.) * w * load;
    if (amt > 0.) {
      // susedné pruhy sa pod špachtľou do seba vtierajú
      vec4 a0 = c0, a1 = c1; float a2 = c2.r;
      for (int i=0;i<6;i++) {
        vec2 z = q + vec2(cos(float(i)*1.0472+seed), sin(float(i)*1.0472+seed))*rad*.15/dim;
        a0 += texture(t0,z); a1 += texture(t1,z); a2 += texture(t2,z).r;
      }
      float ah = dot(a0,vec4(1)) + dot(a1,vec4(1)) + a2, g = 1.-exp(-amt*4.5);
      c0 = mix(c0,a0/ah,g); c1 = mix(c1,a1/ah,g); c2.r = mix(c2.r,a2/ah,g);
      // takmer hotová zmes sa dotiahne na presný pomer kvapiek
      float off = dot(abs(c0-m0),vec4(1)) + dot(abs(c1-m1),vec4(1)) + abs(c2.r-m2);
      float pull = (1.-exp(-amt*2.))*(1.-smoothstep(.15,.6,off));
      c0 = mix(c0,m0,pull); c1 = mix(c1,m1,pull); c2.r = mix(c2.r,m2,pull);
      c2.g = mix(c2.g, blade(s*1.5)*.8 + .8*smoothstep(.5,.75,abs(s)) - .2, 1.-exp(-amt*2.5));
    }
    if (m > 0.) {
      c0 = mix(c0,d0,m); c1 = mix(c1,d1,m);
      c2 = mix(c2, vec2(d2, (.45 + sin(dr*13. - atan(x.y-drop.y,x.x-drop.x)*2. + seed)*.35)*(1.-dr)), m);
      h = mix(h, 1., m);
    }
    if (keep > 0.) {
      vec4 g0 = texture(t3,vec2(.5)), g1 = texture(t4,vec2(.5)); float g2 = texture(t5,vec2(.5)).r;
      float gs = dot(g0,vec4(1)) + dot(g1,vec4(1)) + g2;
      c0 *= mix(vec4(1), clamp(m0*gs/max(g0,1e-6),.85,1.15), keep);
      c1 *= mix(vec4(1), clamp(m1*gs/max(g1,1e-6),.85,1.15), keep);
      c2.r *= mix(1., clamp(m2*gs/max(g2,1e-6),.85,1.15), keep);
      float t = max(dot(c0,vec4(1)) + dot(c1,vec4(1)) + c2.r, 1e-6);
      c0 /= t; c1 /= t; c2.r /= t;
    }
    if (pool > 0.) {
      float r = rim(x);
      h = mix(h, (1.-smoothstep(-.05,.01,r))*(.84+.12*smoothstep(-.2,-.05,r)), settle);
    }
    o0 = c0*h; o1 = c1*h; o2 = vec4(c2.r*h, c2.g, 0., 1.);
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
    vec4 a = texture(t0,uv), b = texture(t1,uv); vec2 cr = texture(t2,uv).rg; float c = cr.r;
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
    o = vec4(rgb, enc ? h : max(0., h + .26*cr.g*smoothstep(.35,.8,h)));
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
      contact += smoothstep(.05,.4, texture(tex, uv + (vec2(-.002,.003) + d*.013)/dim).a);
    }
    float shadow = 1. - (1.-.26*sh/12.)*(1.-.36*contact/12.);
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
    let mixR = new Array(9).fill(0), pool = 0;
    const EDGE = 48, EDGE_REST = Array.from({ length: EDGE }, (_, i) => {
      const t = i / EDGE * Math.PI * 2;
      return 1 + 0.055 * Math.sin(3 * t + 1.3) + 0.035 * Math.sin(5 * t - 2.21) + 0.05 * Math.sin(2 * t + 0.78);
    });
    const EDGE_SIZE = EDGE_REST.reduce((s, v) => s + v * v, 0);
    let mid = [0, 0], edge = EDGE_REST.slice();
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
      gl.uniform2fv(sim.u('mid'), mid); gl.uniform1fv(sim.u('edge'), edge);
      gl.uniform1f(sim.u('rough'), s.rough == null ? 1 : s.rough); gl.uniform1f(sim.u('keep'), s.keep || 0); gl.uniform1f(sim.u('settle'), s.settle || 0);
      gl.uniform1f(sim.u('pool'), s.pool || pool); gl.uniform1f(sim.u('zoom'), s.zoom || 1);
      gl.uniform2fv(sim.u('dim'), dim);
      gl.uniform2fv(sim.u('a'), s.a || [0, 0]); gl.uniform2fv(sim.u('b'), s.b || [0, 0]);
      gl.uniform1f(sim.u('rad'), s.rad || 0.1); gl.uniform1f(sim.u('seed'), s.seed || 0);
      gl.uniform4fv(sim.u('drop'), s.drop || [0, 0, 0, 0]);
      const d = new Array(9).fill(0); if (s.drop) d[s.pigment] = 1;
      gl.uniform4fv(sim.u('d0'), d.slice(0, 4)); gl.uniform4fv(sim.u('d1'), d.slice(4, 8)); gl.uniform1f(sim.u('d2'), d[8]);
      ratio(sim);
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
        step({ drop: [0, 0, 0, 0.13], pigment: i, seed: i * 2.1 + 1, pool: 0.9, rough: 0.12 });
        let prev = null;
        for (let k = 0; k <= 46; k++) {
          const t = k / 46, th = turn + t * 5.4, r = 0.21 * (1 - t * 0.75);
          const pt = [Math.cos(th) * r, Math.sin(th) * r];
          if (prev) step({ a: prev, b: pt, rad: 0.2, seed: i * 3.7 + 2, pool: 0.9, rough: 0.12 });
          prev = pt;
        }
        // odtiahnutá špička
        const e = [prev[0] + Math.cos(turn) * 0.2, prev[1] + Math.sin(turn) * 0.2];
        for (let k = 0; k < 8; k++) {
          const f = u => [prev[0] + (e[0] - prev[0]) * u, prev[1] + (e[1] - prev[1]) * u];
          step({ a: f(k / 8), b: f((k + 1) / 8), rad: 0.09 * (1 - k / 14), seed: i, pool: 0.9, rough: 0.12 });
        }
        render();
        const c = document.createElement('canvas');
        c.width = c.height = size;
        c.getContext('2d').drawImage(canvas, 0, 0);
        return c;
      });
    }
    const BRUSH = 0.115;
    const radius = n => 0.42 * Math.sqrt(n / (n + 6));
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
    // Kvapka rastie od nuly a hromada s ňou; plochy zodpovedajú pomeru kvapiek.
    function land(d, to) {
      const g0 = d.t, g1 = Math.min(1, to), ease = g => g * (2 - g);
      d.t = g1;
      const e0 = ease(g0), e1 = ease(g1);
      if (d.shape) {
        const [o, n] = d.shape;
        mid = o.mid.map((v, i) => v + (n.mid[i] - v) * e1);
        edge = o.edge.map((v, i) => v + (n.edge[i] - v) * e1);
      }
      step({
        drop: [d.x, d.y, d.r2 * e0, d.r2 * e1], pigment: d.pigment, seed: d.seed,
        zoom: Math.pow(d.zoom, e1 - e0), pool: d.from + (pool - d.from) * e1, settle: 0.3
      });
    }
    function frame(now) {
      const dt = Math.min(0.04, Math.max(0.001, (now - last) / 1000)); last = now;
      if (drops.length) {
        const d = drops[0];
        land(d, d.t + dt / 0.22);
        if (d.t >= 1) drops.shift();
      }
      if (hand && !drops.length) for (const pt of hand.queue.splice(0, 10)) stroke(pt);
      if (relax > 0 && !drops.length) { relax--; step({ settle: 0.12, keep: 0.3 }); }
      render();
      if (drops.length || relax > 0 || (hand && hand.queue.length)) requestAnimationFrame(frame); else running = false;
    }
    const rimAt = (x, y) => {
      const dx = x - mid[0], dy = y - mid[1], t = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) * EDGE, i = Math.floor(t), f = t - i;
      return Math.hypot(dx, dy) - pool * (edge[i % EDGE] * (1 - f) + edge[(i + 1) % EDGE] * f);
    };
    const smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    /** Posunie obrys hromady tým istým prúdením, aké v shaderi hýbe farbou. */
    function move(a, b, rad) {
      const mx = b[0] - a[0], my = b[1] - a[1], len = Math.hypot(mx, my);
      if (len < 1e-6 || !pool) return;
      const cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
      let load = 0;
      for (let i = -2; i <= 2; i++) load += (1 - smooth(-0.05, 0.01, rimAt(cx - my / len * rad * i * 0.3, cy + mx / len * rad * i * 0.3))) * 0.9 / 5;
      load = smooth(0.04, 0.5, load);
      if (!load) return;
      const psi = (x, y) => {
        const rx = x - cx, ry = y - cy;
        return (mx * ry - my * rx) / (1 + (rx * rx + ry * ry) / (rad * rad * 0.42)) * (1 - 0.2 * smooth(-0.06, 0.02, rimAt(x, y)));
      };
      const e = 0.002, lx = dim[0] / 2 - 0.03, ly = dim[1] / 2 - 0.03;
      const pts = edge.map((k, i) => {
        const t = i / EDGE * Math.PI * 2, x = mid[0] + Math.cos(t) * k * pool, y = mid[1] + Math.sin(t) * k * pool;
        const u = (psi(x, y + e) - psi(x, y - e)) / (2 * e) * load, v = (psi(x - e, y) - psi(x + e, y)) / (2 * e) * load;
        return [Math.max(-lx, Math.min(lx, x + u)), Math.max(-ly, Math.min(ly, y + v))];
      });
      const o = outline(pts, 0.008);
      if (o) { mid = o.mid; edge = o.edge; }
    }
    /** Z bodov spraví obrys: stred = ťažisko, polomery v pevných smeroch, stály objem. */
    function outline(pts, k) {
      let area = 0, gx = 0, gy = 0;
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % EDGE], c = p[0] * q[1] - q[0] * p[1];
        area += c / 2; gx += (p[0] + q[0]) * c / 6; gy += (p[1] + q[1]) * c / 6;
      });
      if (area < 1e-5) return null;
      const mid = [gx / area, gy / area];
      const polar = pts.map(p => {
        const x = p[0] - mid[0], y = p[1] - mid[1];
        return [(Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2), Math.hypot(x, y) / pool];
      }).sort((p, q) => p[0] - q[0]);
      const next = EDGE_REST.map((_, i) => {
        const t = i / EDGE * Math.PI * 2;
        let j = polar.findIndex(p => p[0] >= t);
        if (j < 0) j = 0;
        const q = polar[j], p = polar[(j + EDGE - 1) % EDGE], full = Math.PI * 2;
        const span = (q[0] - p[0] + full) % full, at = (t - p[0] + full) % full;
        return p[1] + (q[1] - p[1]) * (span > 1e-6 ? Math.min(1, at / span) : 0);
      });
      const soft = next.map((v, i) => Math.min(1.6, Math.max(0.55, v * (1 - 2 * k) + (next[(i + 1) % EDGE] + next[(i + EDGE - 1) % EDGE]) * k)));
      const size = Math.sqrt(EDGE_SIZE / soft.reduce((s, v) => s + v * v, 0));
      return { mid, edge: soft.map(v => v * size) };
    }
    function stroke(pt) {
      const rad = Math.max(BRUSH, pool * 0.42), from = hand.prev;
      step({ a: from, b: pt, rad, seed: handSeed, settle: 0.05, keep: 0.3 });
      move(from, pt, rad);
      relax = 18;
      hand.prev = pt;
    }
    // Dokončí rozpracované kvapky a ťahy naraz (pred uložením alebo vyhodnotením).
    function flush() {
      for (const d of drops) while (d.t < 1) land(d, d.t + 0.1);
      drops = [];
      if (hand) for (const pt of hand.queue.splice(0)) stroke(pt);
    }

    function setMix(amounts) {
      total = amounts.reduce((x, y) => x + y, 0);
      pool = radius(total);
      mixR = amounts.map(n => (total ? n / total : 0));
    }
    /** Kvapne pigment do hromady; amount 1 = celá, 0.5 = polovičná. */
    function add(index, amounts, amount) {
      flush();
      if (!total) { placed = 0; mid = [0, 0]; edge = EDGE_REST.slice(); }
      const before = total, from = pool;
      setMix(amounts);
      const share = amount / total;
      const th = placed * 2.4 + 0.6, r = placed ? pool * edge[Math.floor((th / (Math.PI * 2) % 1) * EDGE)] * (0.36 + 0.2 * ((placed * 0.618) % 1)) : 0;
      placed++;
      const x = mid[0] + Math.cos(th) * r, y = mid[1] + Math.sin(th) * r, r2 = pool * pool * share;
      const zoom = before ? Math.sqrt(1 - share) * pool / from : 1;
      let shape = null;
      if (before) {
        // kvapka odtlačí aj okraj hromady
        const o = outline(edge.map((v, i) => {
          const t = i / EDGE * Math.PI * 2, R = v * from * zoom;
          const ex = mid[0] + Math.cos(t) * R - x, ey = mid[1] + Math.sin(t) * R - y;
          const f = Math.sqrt(1 + r2 / Math.max(1e-6, ex * ex + ey * ey));
          return [x + ex * f, y + ey * f];
        }), 0.02);
        if (o) shape = [{ mid, edge }, o];
      }
      drops.push({ x, y, r2, zoom, shape, pigment: index, seed: Math.random() * 9, t: 0, from: from || pool * 0.3 });
      wake();
    }
    function clear() { flush(); relax = 0; wipe(); setMix(new Array(9).fill(0)); wake(); }
    function save() {
      flush();
      const s = { t: target(sw >> 1, sh >> 1, 3), dim, placed, mid, edge };
      copyTo(A, dim, s.t, dim);
      return s;
    }
    function restore(s, amounts) {
      flush(); relax = 0; setMix(amounts); placed = s.placed; mid = s.mid; edge = s.edge;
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
      const n = Math.min(12, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.028));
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
