(() => {
  const canvas = document.getElementById('helix');
  if (!canvas) return;
  const gl = canvas.getContext('webgl', { antialias:true, alpha:true, powerPreference:'low-power' });
  if (!gl) {const s=document.createElement("script");s.src="orbit.js";document.head.append(s);return;}
  // Prstenec má priehľadnosť priamo v pixeloch. Prelínanie cez CSS by mu počas načítania menilo farbu.
  canvas.parentNode.classList.add('gl');
  // Statický obrázok sa načíta, len keď sa 3D model nedá vykresliť. Inak by pred animáciou preblikol.
  const still = () => {canvas.parentNode.classList.remove('gl');const i=new Image();i.alt='';i.src='glass.webp';canvas.after(i);};
  const vertex = /*glsl*/`
    attribute vec3 a,n,uv;
    uniform vec3 rot;
    uniform vec2 scale;
    varying vec3 pos,N,v;
    mat2 R(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
    vec3 rotate(vec3 p){
      p.xy=R(rot.z)*p.xy;
      p.yz=R(-.64+rot.x)*p.yz;
      p.xz=R(rot.y)*p.xz;
      p.xy=R(.38)*p.xy;
      return p;
    }
    void main(){
      pos=rotate(a);N=rotate(n);v=uv;
      gl_Position=vec4(scale*pos.xy*.628,-.34*pos.z,1.-.088*pos.z);
    }
  `;
  const fragment = /*glsl*/`
    precision highp float;
    varying vec3 pos,N,v;
    float band(float a,float w,float b){return 1.-smoothstep(w,w+b,abs(a));}
    void main(){
      vec3 eye=normalize(vec3(0.,0.,11.36)-pos);
      vec3 norm=normalize(N);
      vec3 dir=reflect(-eye,norm);
      vec3 r=normalize(dir+.18*pos);
      float rim=1.-abs(dot(eye,norm));
      float side=v.x;
      float inner=smoothstep(.03,.38,v.z);
      float dark=smoothstep(.0,.42,-v.z);
      float edge=pow(abs(v.y),4.);
      float stripe=dot(r,vec3(.85,-.37,.13));
      float soft=band(stripe-.25,.034,.037)*smoothstep(-.26,.1,r.y);
      soft+=.8*band(r.y+.57,.034,.023)*smoothstep(-.6,.38,r.x);
      soft+=1.2*band(r.y-.7,.013,.028)*smoothstep(-.2,.25,-pos.x);
      float gloss=band(stripe+.54,.00,.36)+.6*band(r.z-.58,.02,.28);
      float gleam=band(r.y-.15,.003,.029)+band(stripe+.74,.008,.03);
      float red=band(r.x-.6,.08,.36)+.75*band(r.y+.9,.04,.32)+.3*band(r.z-.1,.1,.4);
      vec3 ruby=vec3(1.,.026,.146);
      vec3 c=vec3(.021,.01,.024)+vec3(.024,.023,.022)*gloss;
      c+=ruby*(.09*red+.073*rim+.17*dark)*(.4+.6*gloss);
      c+=vec3(.93,.90,.96)*(.53*soft+.10*gleam+.052*gloss+.07*rim);
      c+=ruby*(.14+.52*red+.57*dark)*edge;
      c*=.75+.24*inner+.2*pos.z;
      c+=ruby*(.04+.125*red)*side+vec3(.14,.12,.12)*side*(gleam+soft);
      c+=vec3(1.,.84,.85)*(.23*pow(rim,5.)+.01*pow(side,4.));
      float fd=abs(v.y);
      float envelope=band((pos.x-.77*pos.y)+.92,.053,.085)*smoothstep(.0,.42,pos.y);
      float light=band((pos.x-.91*pos.y)-.83,.078,.09)*smoothstep(.0,.6,-pos.y);
      c+=vec3(.98,.96,1.)*(envelope+light*.85)*(.18+.64*gloss+.07*red)*(1.-.6*side);
      c+=ruby*(.1+red*.225)*band(v.y-.66,.0,.35)*(.44+.6*gloss);
      c+=vec3(.63,.30,.31)*band(fd-.81,.005,.056)*(.15+.62*soft+.53*gloss)*smoothstep(.0,.59,rim+red);
      c+=ruby*.27*band(fd-.18,.02,.46)*smoothstep(.1,.77,red)*smoothstep(.0,.44,rim)*(.3+dark);
      c+=vec3(.1,.045,.055)*band(fd-.98,.009,.021);
      c=clamp(c,0.,1.);
      gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));
    }
  `;
  function mesh(){
    /*mesh*/
    const arr=[], count=36, pi=Math.PI, da=2*pi/count;
    const {cos,sin}=Math;
    for(let i=0;i<count;i++){
      const a=i*da, twist=a-.16;
      const lines=[];
      function section(offset,edge,shrink=0,tilt=0,cap=false){
        const line=[];
        for(let j=0;j<=4;j++)for(let k=0;k<=(j===4?0:5);k++){
          const ang=j*pi/2, phi=ang+pi*k/10;
          const cx=.314*(cos(ang)-sin(ang)), cy=.288*(sin(ang)+cos(ang));
          const x=cap?0:cx+(.058-shrink)*cos(phi),y=cap?0:cy+(.058-shrink)*sin(phi);
          const t=twist+offset*.1;
          const z=x*sin(t)+y*cos(t), rad=x*cos(t)-y*sin(t);
          const b=a+offset-.89*z-.06*rad;
          const A=cos(b),B=sin(b);
          const side=cos(phi+t)*cos(tilt), dep=sin(phi+t)*cos(tilt);
          const end=sin(tilt);
          line.push([(1+rad)*A,(1+rad)*B,z,A*side-B*end,B*side+A*end,dep+.89*(1+rad)*end,Math.abs(end),edge,rad]);
        }
        lines.push(line);
      }
      const h=da*.483;
      section(-h,-1,0,-pi/2,true);
      section(-h,-1,.008,-pi/2);
      section(-h+.002,-.98,.002,-.7);
      section(-h+.012,-.92);
      section(0,0,-.002);
      section(h-.012,.92);
      section(h-.002,.98,.002,.7);
      section(h,1,.008,pi/2);
      section(h,1,0,pi/2,true);
      for(let j=1;j<lines.length;j++){
        const l=lines[j-1],m=lines[j];
        for(let k=1;k<l.length;k++)arr.push(...l[k-1],...m[k-1],...m[k],...l[k-1],...m[k],...l[k]);
      }
    }
    const verts=new Float32Array(arr);
    /*mesh*/
    return verts;
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let rotation, scale, count, live=false, inView=true, frame=0, last=0;
  let spin=-.06, pitch=0, yaw=0, targetPitch=0, targetYaw=0, speed=0, phase=0;
  let pointer=null, lastX, lastY, lastT, paused=reduced.matches;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function setup() {
    const program=gl.createProgram();
    function attach(type,source) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(program,shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER,vertex);
    attach(gl.FRAGMENT_SHADER,fragment);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) {if(!gl.isContextLost())still();return;}
    gl.useProgram(program);
    rotation=gl.getUniformLocation(program,'rot');
    scale=gl.getUniformLocation(program,'scale');
    const data=mesh();
    count=data.length/9;
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
    ['a','n','uv'].forEach((name,index)=>{
      const loc=gl.getAttribLocation(program,name);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc,3,gl.FLOAT,false,36,index*12);
    });
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0,0,0,0);
    live=true;
    resize();
    if(frame){cancelAnimationFrame(frame);draw(performance.now())}
  }
  function wake(){
    if(!frame && live && inView && !document.hidden && canvas.clientWidth && canvas.clientHeight)
      frame=requestAnimationFrame(draw);
  }
  function suspend(){
    cancelAnimationFrame(frame);
    frame=last=0;
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!live||!w||!h) return;
    const dpr=Math.min(window.devicePixelRatio || 1, 2, 1280/Math.max(w,h));
    const W=Math.round(w*dpr), H=Math.round(h*dpr);
    if(canvas.width!==W||canvas.height!==H){
      canvas.width=W;
      canvas.height=H;
    }
    gl.viewport(0,0,W,H);
    gl.uniform2f(scale,Math.min(1,h/w),Math.min(1,w/h));
    wake();
  }
  function draw(now){
    frame=0;
    if(!live||!inView||document.hidden||gl.isContextLost())return;
    if(last && now-last<14){wake();return}
    const dt=last?Math.min(.046,(now-last)/1000):1/60;
    last=now;
    const smooth=reduced.matches?1:1-Math.exp(-dt*10);
    pitch+=(targetPitch-pitch)*smooth;
    yaw+=(targetYaw-yaw)*smooth;
    if(pointer===null){
      if(!paused){phase+=dt; spin+=dt*.106}
      spin+=speed*dt;
      speed*=Math.exp(-dt*4.1);
    }
    gl.uniform3f(rotation, pitch+.049*Math.sin(.73*phase),yaw+.082*Math.sin(.48*phase),spin);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES,0,count);
    if(!canvas.classList.contains('ready')){
      if(gl.getError()!==gl.NO_ERROR){ live=false;still();return }
      canvas.classList.add('ready');
    }
    if(!paused || Math.abs(speed)>.001 || Math.abs(pitch-targetPitch)+Math.abs(yaw-targetYaw)>.0005) wake();
    else last=0;
  }
  function reset(){
    spin=-.06;
    pitch=yaw=targetPitch=targetYaw=speed=phase=0;
    wake();
  }
  function pause(value){
    paused=value;
    speed=0;
    canvas.dataset.paused=String(paused);
    canvas.dispatchEvent(new CustomEvent('helix-state',{detail:{paused}}));
    wake();
  }
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    live=false;
    canvas.classList.remove('ready');
    suspend();
  });
  canvas.addEventListener('webglcontextrestored',setup);
  document.addEventListener('visibilitychange',()=>document.hidden?suspend():resize());
  if(reduced.addEventListener)reduced.addEventListener('change',()=>pause(reduced.matches));
  if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    inView?resize():suspend();
  }).observe(canvas);
  if('ResizeObserver' in window) new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize',resize);
  setup();
})();
