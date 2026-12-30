// Postup: vzorový web sa mení podľa kroku, ktorý je práve v strede obrazovky.
(()=>{
 const stage=document.querySelector('.stage'),steps=[...document.querySelectorAll('.steps li')];
 if(!stage)return;
 document.documentElement.classList.add('js');
 let now=-1;
 function pick(){
  const phone=innerWidth<=760, line=innerHeight*(phone?.72:.5);
  let k=0;
  steps.forEach((s,i)=>{if(s.getBoundingClientRect().top<line)k=i});
  if(k===now)return;
  now=k;stage.dataset.step=k;
  steps.forEach((s,i)=>s.classList.toggle('on',i===k));
 }
 addEventListener('scroll',pick,{passive:true});addEventListener('resize',pick);pick();
})();
