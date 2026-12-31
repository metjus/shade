// Pohyb naviazaný na posúvanie stránky.
(()=>{
 const $$=s=>[...document.querySelectorAll(s)], root=document.documentElement;
 if(matchMedia('(prefers-reduced-motion:reduce)').matches||!('IntersectionObserver' in window))return;
 root.classList.add('mv');

 // Nadpisy vychádzajú po riadkoch. <br> zostáva v DOM, lebo z neho main.js skladá titulok.
 const heads=$$('#problemy>h2,#sluzby .iq-title,#postup h2,.compare-head h2,#otazky h2,#kontakt .iq-title,.pj-title,.essay h1,.legal h1');
 for(const h of heads){
  const lines=[[]],breaks=[];
  for(const n of [...h.childNodes]){
   if(n.nodeName==='BR'&&getComputedStyle(n).display!=='none'){breaks.push(n);lines.push([])}else lines.at(-1).push(n);
  }
  lines.forEach((nodes,i)=>{
   const line=document.createElement('x-l'),inner=document.createElement('x-i');
   inner.append(...nodes);line.append(inner);h.insertBefore(line,breaks[i]||null);
  });
  h.addEventListener('transitionend',e=>{if(e.target===h.querySelector('x-l:last-of-type>x-i'))h.classList.add('done')});
 }
 const seen=new IntersectionObserver(items=>items.forEach(({isIntersecting,target})=>{
  if(!isIntersecting)return;
  target.classList.add('in');seen.unobserve(target);
  if(target.id==='compare')target.dispatchEvent(new Event('reveal'));
 }),{rootMargin:'0px 0px -9% 0px'});
 const foot=new IntersectionObserver(items=>items.forEach(({isIntersecting,target})=>{if(isIntersecting){target.classList.add('in');foot.unobserve(target)}}));
 heads.forEach(h=>seen.observe(h));
 function reveal(selector,kind='',gap=0,io=seen){
  $$(selector).forEach((el,i)=>{el.classList.add('rv');if(kind)el.classList.add(kind);if(gap)el.style.setProperty('--d',i*gap+'s');io.observe(el)});
 }
 reveal('.iq-entry');reveal('.steps h3,.steps p');reveal('.flow>.stage','zoom');reveal('.versions');reveal('.comparison','zoom');
 reveal('.qa details','side',.07);reveal('.pb-end');
 reveal('.iq-intro>p,.iq-intro>.iq-link');reveal('.iq-form>fieldset,.iq-field,.iq-form>.notice,.iq-form>.iq-primary');
 reveal('.pj-row','side',.06);reveal('.pj-active','zoom');reveal('.letter>*');reveal('.legal>*:not(h1)');
 reveal('.f-main>*','',.1,foot);reveal('.f-end','',0,foot);

 // Hodnoty 0 až 1 podľa polohy, jemne dobiehajú prst alebo koliesko.
 const clamp=x=>x<0?0:x>1?1:x, seg=(p,a,b)=>{const t=clamp((p-a)/(b-a));return t*t*(3-2*t)};
 const hero=document.querySelector('.hero'),light=document.querySelector('#postup'),icons=$$('.iq-entry');
 const scenes=$$('.pb').map(el=>({el,pin:el.querySelector('.pin'),kind:el.dataset.scene,p:0}));
 if(!hero)return;
 const way=document.querySelector('.w-way'),mail=document.querySelector('.w-mail'),flaps=$$('.fl'),length=way.getTotalLength();
 function paint(s){
  const p=s.p,a=seg(p,.1,.46),b=seg(p,.42,.74),c=seg(p,.72,.92),st=s.el.style;
  st.setProperty('--a',a.toFixed(4));st.setProperty('--b',b.toFixed(4));st.setProperty('--c',c.toFixed(4));
  if(s.kind==='posta'){
   const at=way.getPointAtLength(length*(.4+.6*b)),drop=1-a;
   mail.setAttribute('transform',`translate(${at.x} ${at.y+30*drop}) rotate(${18*drop}) scale(${1-.35*seg(b,.75,1)})`);
  }
  if(s.kind==='vzhlad')flaps.forEach((f,i)=>f.style.setProperty('--f',seg(p,.1+i*.09,.32+i*.09).toFixed(4)));
 }
 let frame=0,last=0;
 function tick(now){
  frame=0;
  const dt=Math.min(64,now-last||16),k=1-Math.exp(-dt/75),vh=innerHeight;last=now;
  let moving=false;
  if(hero.offsetParent){
   const h=hero.getBoundingClientRect();
   if(h.bottom>-vh)hero.style.setProperty('--h',clamp(-h.top/h.height).toFixed(4));
   light.style.setProperty('--e',seg(vh-light.getBoundingClientRect().top,0,vh*.62).toFixed(4));
   for(const el of icons){const r=el.getBoundingClientRect();if(r.bottom>-50&&r.top<vh+50)el.style.setProperty('--y',(r.top/vh-.5).toFixed(3))}
   for(const s of scenes){
    const r=s.el.getBoundingClientRect(),room=r.height-s.pin.offsetHeight;
    const to=clamp((parseFloat(getComputedStyle(s.pin).top)-r.top)/room);
    if(Math.abs(to-s.p)<.0008){if(s.p!==to){s.p=to;paint(s)}continue}
    s.p+=(to-s.p)*k;paint(s);moving=true;
   }
  }
  if(moving)ask();
 }
 function ask(){if(!frame)frame=requestAnimationFrame(tick)}
 scenes.forEach(paint);
 addEventListener('scroll',()=>{if(!frame)last=performance.now()-16;ask()},{passive:true});addEventListener('resize',ask);ask();
})();
