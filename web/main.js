(()=>{
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const top=$('#top'),nav=$('#nav'),menu=$('.burger'),portfolio=$('#projekty'),home=$('#landing');
const mobile=matchMedia('(max-width:760px)'), reduce=matchMedia('(prefers-reduced-motion:reduce)');
const valid=[...$$('.legal').map(el=>el.id),'problemy','postup','otazky','preco-ja','spolupraca','uvod','sluzby','redizajn','projekty','kontakt'];
const current=()=>valid.includes(location.hash.slice(1))?location.hash.slice(1):'uvod';
function drawer(open){
 document.body.classList.toggle('menu-open',open);
 nav.classList.toggle('expanded',open);
 menu.setAttribute('aria-expanded',open);
 menu.setAttribute('aria-label',open?'Zavrieť menu':'Otvoriť menu');
 $('main').inert=open;$('footer').inert=open;
}
menu.onclick=()=>drawer(!nav.classList.contains('expanded'));
document.addEventListener('keydown',e=>{if(e.key==='Escape' && nav.classList.contains('expanded')){drawer(false);menu.focus()}});
function activate(id){
 if(id==='redizajn')id='sluzby';if(id==='postup')id='spolupraca';
 for(let a of $$('#nav a')){
  if(a.hash==='#'+id)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 }
}
const pages=[home,portfolio,...$$('.essay,.legal')];
const siteTitle=document.title;
let version=0;
async function navigate(id,instant=false){
 const target=document.getElementById(id), page=pages.includes(target)?target:home;
 const changed=page.hidden, token=++version;
 drawer(false);
 const main=$('main');
 const fade=!instant&&!reduce.matches;
 if(fade){
   await main.animate([{opacity:1},{opacity:0}],{duration:165,easing:'ease-in'}).finished;
   if(token!==version)return;
 }
 pages.forEach(el=>el.hidden=el!==page);
 const dest=page!==home||id==='uvod'?0:target.getBoundingClientRect().top+scrollY-(mobile.matches?0:top.offsetHeight)-8;
 window.scrollTo({top:Math.max(0,dest),behavior:'instant'});
 activate(id);
 document.title=page===home?siteTitle:[...page.querySelector('h1').childNodes].map(n=>n.textContent||' ').join('').trim()+' | shade.sk';
 if(page.classList.contains('legal')){
  if(!instant)page.querySelector('h1').focus({preventScroll:true});
 }
 if(fade)main.animate([{opacity:0},{opacity:1}],{duration:380,easing:'ease-out'});
}
history.scrollRestoration='manual';
document.addEventListener('click',e=>{
 const a=e.target.closest('a[href^="#"]');
 if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button)return;
 const id=a.hash.slice(1);
 if(!valid.includes(id))return;
 e.preventDefault();
 if(location.hash!==a.hash)history.pushState(null,'',a.hash);
 navigate(id);
});
addEventListener('hashchange',()=>navigate(current()));
addEventListener('scroll',()=>{
 top.classList.toggle('float',scrollY>16);
 if(!home.hidden){
  let selected='uvod';for(const id of ['sluzby','postup','redizajn','otazky','kontakt'])if(document.getElementById(id).getBoundingClientRect().top<innerHeight*.41)selected=id;
  activate(selected);
 }
},{passive:true});
$('footer button').onclick=()=>{
 if(!home.hidden && current()!=='uvod')history.pushState(null,'','#uvod');
 window.scrollTo({top:0,behavior:reduce.matches?'instant':'smooth'});
};
const clock=new Intl.DateTimeFormat('sk-SK',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Bratislava'});
function time(){ $('footer time').textContent=clock.format(new Date()) }
time();setInterval(time,15000);
mobile.addEventListener('change',()=>drawer(false));

const box=$('.comparison'), versions=$$('.versions button');
let position=44, pointer=null;
function compare(value){
 position=Math.max(0,Math.min(100,Math.round(value*100)/100));
 box.style.setProperty('--pos',position+'%');
 box.style.setProperty('--old',position/100);
 box.setAttribute('aria-valuenow',position);
 box.setAttribute('aria-valuetext',Math.round(position)+' % pred redizajnom, '+Math.round(100-position)+' % po redizajne');
 for(const b of versions)b.setAttribute('aria-pressed',String(+b.dataset.position===position));
}
// Plynulý prechod: tlačidlá Pred/Po a kliknutie prejdú na cieľ, ťahanie deliacu čiaru jemne dobieha.
let glide=0;
function slide(to,ms){
 cancelAnimationFrame(glide);
 if(reduce.matches)return compare(to);
 const from=position,start=performance.now();
 const step=now=>{
  const t=Math.min(1,Math.max(0,(now-start)/ms)),e=t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  compare(from+(to-from)*e);
  if(t<1)glide=requestAnimationFrame(step);
 };
 glide=requestAnimationFrame(step);
}
let goal=position;
function follow(){
 cancelAnimationFrame(glide);
 const step=()=>{
  const gap=goal-position;
  if(Math.abs(gap)<.15)return compare(goal);
  compare(position+gap*.24);
  glide=requestAnimationFrame(step);
 };
 glide=requestAnimationFrame(step);
}
versions.forEach(b=>b.onclick=()=>slide(+b.dataset.position,900));
function track(x){
 const r=box.getBoundingClientRect(), to=Math.max(0,Math.min(100,100*(x-r.left)/r.width));
 if(reduce.matches)return compare(to);
 if(pointer?.drag){goal=to;follow()}else slide(to,520);
}
box.addEventListener('pointerdown',e=>{
 if(e.pointerType==='touch' || !e.isPrimary || e.button!==0 || pointer!==null)return;
 pointer={id:e.pointerId,x:e.clientX,y:e.clientY,drag:false,handle:e.target.closest('.split')!==null};
 box.setPointerCapture(e.pointerId);
});
box.addEventListener('pointermove',e=>{
 if(pointer?.id!==e.pointerId)return;
 const dx=Math.abs(e.clientX-pointer.x),dy=Math.abs(e.clientY-pointer.y);
 if(!pointer.drag && (dx<3||dx<dy))return;
 pointer.drag=true;box.classList.add('dragging');
 track(e.clientX);
});
box.addEventListener('pointerup',e=>{
 if(pointer?.id!==e.pointerId)return;
 if(pointer.drag||(!pointer.handle&&Math.abs(pointer.y-e.clientY)<8))track(e.clientX);
 box.classList.remove('dragging');
 pointer=null;
});
for(const event of ['pointercancel','lostpointercapture'])box.addEventListener(event,e=>{
 if(pointer?.id===e.pointerId){pointer=null;box.classList.remove('dragging')}
});
// Dotyk: smer sa určí pri prvom pohybe. Do strany hýbe deliaca čiara a stránka stojí, zvislý pohyb patrí stránke.
let touch=null;
const mine=e=>[...e.changedTouches].find(t=>t.identifier===touch?.id);
box.addEventListener('touchstart',e=>{
 if(e.touches.length>1)return;
 const t=e.changedTouches[0],r=box.getBoundingClientRect(),split=box.querySelector('.split span').getBoundingClientRect();
 const near=Math.hypot(t.clientX-split.left-split.width/2,t.clientY-split.top-split.height/2)<split.width/2+26;
 touch={id:t.identifier,x:t.clientX,y:t.clientY,grip:near?t.clientX-r.left-r.width*position/100:0,mode:near?'drag':''};
 if(near){cancelAnimationFrame(glide);box.classList.add('dragging');if(e.cancelable)e.preventDefault()}
},{passive:false});
box.addEventListener('touchmove',e=>{
 const t=mine(e);if(!t||touch.mode==='scroll')return;
 const dx=Math.abs(t.clientX-touch.x),dy=Math.abs(t.clientY-touch.y);
 if(!touch.mode){
  if(e.touches.length>1||dy>dx*1.6&&dy>3){touch.mode='scroll';return}
  if(dx<3){if(e.cancelable&&dx>=dy)e.preventDefault();return}
  touch.mode='drag';box.classList.add('dragging');
 }
 if(e.cancelable)e.preventDefault();
 pointer={drag:true};track(t.clientX-touch.grip);pointer=null;
},{passive:false});
for(const type of ['touchend','touchcancel'])box.addEventListener(type,e=>{
 const t=mine(e);if(!t)return;
 if(type==='touchend'&&!touch.mode&&Math.hypot(t.clientX-touch.x,t.clientY-touch.y)<8)track(t.clientX);
 box.classList.remove('dragging');touch=null;
});
box.addEventListener('keydown',e=>{
 const step=e.shiftKey?10:1;
 const values={ArrowRight:position+step,ArrowUp:position+step,ArrowLeft:position-step,ArrowDown:position-step,PageUp:position+10,PageDown:position-10,Home:0,End:100};
 if(!Object.hasOwn(values,e.key))return;
 e.preventDefault();cancelAnimationFrame(glide);compare(values[e.key]);
});
compare(position);
// Pri prvom zobrazení ukážka sama prejde od starého webu k novému.
if(document.documentElement.classList.contains('mv')){
 const rest=position;compare(100);
 box.addEventListener('reveal',()=>setTimeout(()=>{if(position===100&&!touch&&!pointer)slide(rest,1700)},450),{once:true});
}
if(!reduce.matches && matchMedia('(pointer:fine)').matches){
 const light=$('.light');
 document.addEventListener('pointermove',e=>{light.style.setProperty('--x',e.clientX+'px');light.style.setProperty('--y',e.clientY+'px')},{passive:true});
}
navigate(current(),true);
document.fonts.ready.then(()=>{if(!home.hidden && current()!=='uvod' && scrollY>0 && Math.abs(document.getElementById(current()).getBoundingClientRect().top-top.offsetHeight)<70)navigate(current(),true)});
})();
