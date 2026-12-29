// Alternate renderer for browsers without WebGL. Each view is a rendering of
// the same 36-fin mesh at a known azimuth. Its rotational period is half a turn.
(()=>{
 const canvas=document.querySelector('#helix'),ctx=canvas.getContext('2d');
 if(!ctx)return;
 const count=96, images=[], less=matchMedia('(prefers-reduced-motion:reduce)');
 let frame=0, angle=0, stopped=less.matches,drag=null, last=0,shown=true, speed=0, prev=-1;
 canvas.width=canvas.height=610;
 const wrap=n=>(n%count+count)%count;
 function load(n){
  const i=wrap(n);
  if(images[i])return;
  const im=images[i]=new Image();
  im.onload=()=>{if(shown)paint()};
  im.src='orbit/'+i+'.webp';
 }
 function paint(){
  const target=wrap(Math.round(angle));
  if(prev===target)return;
  for(let k=0;k<count;k++){
    const i=wrap(target+(k%2?1:-1)*Math.ceil(k/2));
    if(images[i]?.naturalWidth){
      if(prev!==i){
       ctx.clearRect(0,0,610,610);ctx.drawImage(images[i],0,0);prev=i;
       canvas.classList.add('ready');
      }
      break;
    }
  }
 }
 function update(){
  const n=Math.round(angle);
  load(n);
  if(!stopped || drag!==null){for(let j=1;j<=6;j++)load(n+(speed<0?-j:j))}
  paint();
 }
 function tick(t){
   frame=0;
   if(document.hidden||!shown||stopped||drag!==null){last=0;return}
   const d=last?Math.min(.075,(t-last)*.001):0;last=t;
   angle+=(5.8+speed)*d;speed*=Math.exp(-5*d);
   update();wake();
 }
 function wake(){if(!frame&&shown&&!stopped&&!document.hidden&&drag===null)frame=requestAnimationFrame(tick)}
 function pause(v){
   stopped=v;speed=0;last=0;canvas.dataset.paused=String(v);
   canvas.dispatchEvent(new CustomEvent('helix-state',{detail:{paused:v}}));wake();
 }
 new IntersectionObserver(([entry])=>{shown=entry.isIntersecting;last=0;if(shown){update();wake()}}).observe(canvas);
 document.addEventListener('visibilitychange',wake);less.addEventListener('change',()=>pause(less.matches));
 update();pause(stopped);
})();
