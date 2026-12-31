(() => {
  const panel = document.getElementById('projekty');
  if (!panel || panel.querySelector('.pj-shell')) return;
  const projects = [
    ['d20.sk', 'D&D po slovensky', 'Návody pre začiatočníkov v Dungeons & Dragons, tvorba postáv a virtuálne kocky na jednom mieste.'],
    ['gridflow.sk', 'Elektroinštalácie a fotovoltika', 'Na jednom mieste si vyberiete službu, pozriete ukážky a požiadate o cenovú ponuku.'],
    ['meowprint.sk', '3D tlač na mieru', 'Prezentácia zákazkovej 3D tlače, od modelovania jednotlivých dielov až po sériovú výrobu.'],
    ['gta6rp.sk', 'Komunitný portál', 'Projekt pre hráčov, ktorí sa zaujímajú o roleplay v GTA VI a chcú sa zorientovať v jeho pravidlách a pojmoch.'],
    ['qrko.net', 'Generátor QR kódov', 'Nástroj na vytváranie QR kódov priamo vo webovom prehliadači.'],
    ['scopeflux.io', 'Sledovanie domén', 'Prehľad domén, ktorým sa končí platnosť alebo ktoré čakajú na uvoľnenie na novú registráciu.'],
    ['gametech.sk', 'Hry a technológie', 'Magazín pre čitateľov, ktorí sledujú novinky zo sveta hier a technológií.'],
    ['stlware.com', 'Nástroj pre 3D tlač', 'Projekt zameraný na farebnú úpravu 3D modelov vo formáte STL a ich export do formátu 3MF.']
  ].map(([domain, type, text], i) => ({
    domain, type, text, cover: '/ukazky/' + (i + 1) + '/index.html', live: i===0 || i===7, url: 'https://' + domain + '/',
    num: String(i + 1).padStart(2, '0')
  }));
  const total = String(projects.length).padStart(2, '0');
  const svg = (path, width = 1.8) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" aria-hidden="true">${path}</svg>`;
  const arrow = svg('<path d="M4 20 20 4M6 4h14v14"/>');
  const plus = svg('<path d="M12 3v18M3 12h18"/>', 2.4);
  const next = svg('<path d="M2 12h19M13 4l8 8-8 8"/>');
  const list = svg('<path d="M1 5h22M1 12h22M1 19h22"/>');
  const grid = svg('<path d="M1 1h9v9H1zM14 1h9v9h-9zM1 14h9v9H1zM14 14h9v9h-9z"/>', 1.6);
  const outbound = 'target="_blank" rel="noopener noreferrer"';
  panel.querySelector('.pj-static')?.remove();
  panel.insertAdjacentHTML('beforeend', `
    <div class="pj-shell">
      <div class="pj-head">
        <h1 class="pj-title">Vybrané <em class="accent">práce<span class="stop">.</span></em></h1>
        <div class="pj-modes" role="group" aria-label="Zobrazenie projektov">
          <button type="button" aria-label="Zoznam" aria-pressed="true">${list}</button>
          <i></i>
          <button type="button" aria-label="Mriežka" aria-pressed="false">${grid}</button>
        </div>
      </div>
      <div class="pj-show">
        <div class="pj-rows" role="group" aria-label="Výber projektu">
          ${projects.map((p,i) => `<button type="button" class="pj-row" aria-pressed="${i===0}">
            <span>${p.num}</span><strong>${p.domain}</strong>${arrow}
          </button>`).join('')}
        </div>
        <div class="pj-active" role="group" aria-label="Prehliadka projektov">
          <div class="pj-cover">
            <div class="pj-stage pj-small"></div><button type="button" class="pj-open"></button>
            <a class="pj-dot" ${outbound}>${arrow}</a>
          </div>
          <div class="pj-pager">
            <span><b>01</b><em>/</em>${total}</span>
            <button type="button" aria-label="Predchádzajúci projekt">${next}</button>
            <button type="button" aria-label="Nasledujúci projekt">${next}</button>
          </div>
          <h2 class="pj-name" aria-live="polite" aria-atomic="true"></h2>
          <div class="pj-links">
            <button type="button" class="pj-detail">Detail projektu ${plus}</button>
            <a class="pj-link" ${outbound}>Otvoriť web ${arrow}</a>
          </div>
        </div>
      </div>
      <div class="pj-grid">
        ${projects.map(p => `<div class="pj-tile">
          <button type="button" aria-label="Detail projektu ${p.domain}"><div class="pj-tile-shot" data-url="${p.cover}"></div>
            <span><small>${p.num}</small> ${p.domain}</span>
          </button>
          <a aria-label="Otvoriť ${p.domain}" href="${p.url}" ${outbound}>${arrow}</a>
        </div>`).join('')}
      </div>
      <dialog class="pj-modal" aria-labelledby="pj-modal-name">
        <div class="pj-inside">

          <div class="pj-toolbar"><button type="button" class="pj-close" aria-label="Zavrieť detail" autofocus>${plus}</button><div class="pj-device" role="group" aria-label="Formát ukážky">
           <button type="button" data-size="desktop" aria-label="Počítač" title="Počítač">${svg('<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M12 17v4M7 21h10"/>')}<span>Počítač</span></button>
           <button type="button" data-size="phone" aria-label="Mobil" title="Mobil">${svg('<rect x="6" y="1.5" width="12" height="21" rx="2"/><path d="M10 19h4"/>')}<span>Mobil</span></button></div>
           <button type="button" class="pj-live">Živý web</button>
           <button type="button" class="pj-wide" aria-label="Zväčšiť" title="Zväčšiť">${svg('<path d="M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"/>')}</button>
          </div>
          <div class="pj-view"><div class="pj-stage pj-large"></div></div>
          <div class="pj-caption"><span></span><div>
           <button type="button" aria-label="Predchádzajúca ukážka">${next}</button>
           <button type="button" aria-label="Nasledujúca ukážka">${next}</button></div>
          </div>
          <div class="pj-description">
            <strong></strong><h2 id="pj-modal-name"></h2><p></p>
            <a class="pj-link" ${outbound}>Otvoriť web ${arrow}</a>
          </div>
        </div>
      </dialog>
    </div>`);

  const get = selector => panel.querySelector(selector);
  const all = selector => [...panel.querySelectorAll(selector)];
  const rows = all('.pj-row');

  const modal = get('.pj-modal');
  const modes = all('.pj-modes button');
  const mobile = window.matchMedia('(max-width: 760px)');
  let active = 0;
  function select(index) {
    active = (index + projects.length) % projects.length;
    const project = projects[active];
    rows.forEach((row,i) => {
      row.setAttribute('aria-pressed', String(i === active));

    });
    get('.pj-name').textContent = project.domain;
    if(!panel.hidden && !get('.pj-shell').classList.contains('pj-tiled')) renderSmall();
    get('.pj-pager b').textContent = project.num;
    get('.pj-open').setAttribute('aria-label', 'Detail projektu ' + project.domain);
    for (const link of all('.pj-active a')) {
      link.href = project.url;
      link.setAttribute('aria-label', 'Otvoriť web ' + project.domain + ' v novej karte');
    }
  }
  function detail() {
    const p = projects[active];
    online=false;
    get('.pj-live').hidden=!p.live;
    get('.pj-description strong').textContent = p.type;
    get('#pj-modal-name').textContent = p.domain;
    get('.pj-description p').textContent = p.text;
    get('.pj-modal a').href = p.url;
    if(!modal.open){device=mobile.matches?'phone':'desktop';modal.showModal()}
    modal.scrollTop=0;
    renderLarge();
  }
  function layout(gridMode) {
    get('.pj-shell').classList.toggle('pj-tiled', gridMode);
    if(!panel.hidden)gridMode?renderGrid():renderSmall();
    modes.forEach((button,i) => button.setAttribute('aria-pressed', String(Boolean(i) === gridMode)));
  }
  modes.forEach((button,i) => button.onclick = () => layout(i === 1));
  mobile.addEventListener('change', () => layout(false));
  rows.forEach((row,i) => {
    let intent;
    row.onpointerleave = () => clearTimeout(intent);
    row.onpointerenter = event => {
      if (event.pointerType === 'mouse' && active !== i && !modal.open) intent=setTimeout(()=>{if(!modal.open)select(i)},220);
    };
    row.onclick = () => {clearTimeout(intent);select(i); detail()};
    row.onkeydown = event => {
      if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
      event.preventDefault();
      select(i + (event.key === 'ArrowDown' ? 1 : -1));
      rows[active].focus();
    };
  });
  all('.pj-tile button').forEach((tile,i) => tile.onclick = () => { select(i); detail(); });
  get('.pj-detail').onclick = detail;
  get('.pj-open').onclick = detail;
  get('.pj-close').onclick = () => modal.close();
  modal.onclick = event => { if (event.target === modal) modal.close(); };
  new MutationObserver(() => {
    if (panel.hidden && modal.open) modal.close();
    if(!panel.hidden)get('.pj-shell').classList.contains('pj-tiled')?renderGrid():renderSmall();
  }).observe(panel, {attributes:true, attributeFilter:['hidden']});
  all('.pj-pager button').forEach((button,i) => button.onclick = () => select(active + (i ? 1 : -1)));
  const cover = get('.pj-cover');
  let start, ignoreUntil = 0;
  cover.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, {passive:true});
  cover.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0];
    const x = end.clientX - start.clientX, y = end.clientY - start.clientY;
    start = null;
    if (Math.abs(x) > 35 && Math.abs(x) > Math.abs(y) * 1.4) {
      ignoreUntil = performance.now() + 350;
      select(active + (x < 0 ? 1 : -1));
    }
  }, {passive:true});
  cover.addEventListener('click', event => {
    if (performance.now() < ignoreUntil) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
  const small=get('.pj-small'),large=get('.pj-large'), caption=get('.pj-caption span');
  let device='desktop', online=false;
  const fits = new ResizeObserver(items=>items.forEach(({target})=>size(target)));
  function size(box){
    if(!box.clientWidth || !box.clientHeight)return;
    const narrow=box.dataset.device==='phone';
    const width=narrow?390:1360;
    const factor=box.clientWidth/width;
    for(const frame of box.children){
      frame.style.width=width+'px';
      frame.style.height=Math.ceil(box.clientHeight/factor)+'px';
      frame.style.transform='scale('+factor+')';
    }
  }
  function show(box,path,mode,name,live=false){
    box.dataset.device=mode;
    if(box.dataset.path===path) {size(box);return}
    const frame=document.createElement('iframe');
    frame.title=(live?'Živý web ':'Ukážka ')+name;
    frame.setAttribute('sandbox',live?'allow-scripts allow-same-origin':'allow-same-origin');
    frame.setAttribute('referrerpolicy','no-referrer');
    if(box!==large){frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');frame.setAttribute('scrolling','no')}
    frame.src=path;
    box.dataset.path=path;
    const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(box===small && box.childElementCount && !calm){
      // Nová ukážka sa pomaly prelne cez starú, až keď je načítaná.
      for(const f of [...box.children])if(f.dataset.wait)f.remove();
      frame.dataset.wait='1';frame.style.opacity='0';
      box.append(frame);size(box);
      const enter=()=>{
        if(!frame.dataset.wait||!frame.isConnected)return;
        delete frame.dataset.wait;
        frame.animate([{opacity:0},{opacity:1}],{duration:850,easing:'cubic-bezier(.45,0,.25,1)'}).finished.then(()=>{
          frame.style.opacity='';
          while(frame.previousSibling)frame.previousSibling.remove();
        }).catch(()=>{});
      };
      frame.onload=enter;setTimeout(enter,1400);
      return;
    }
    box.replaceChildren(frame);fits.observe(box);size(box);
    if(!calm)box.animate([{opacity:.42},{opacity:1}],{duration:280});
  }
  function renderSmall(){
    const p=projects[active];
    show(small,p.cover,mobile.matches?'phone':'desktop',p.domain);
  }
  function renderGrid(){
    all('.pj-tile-shot').forEach((box,i)=>show(box,projects[i].cover,'desktop',projects[i].domain));
  }
  function renderLarge(){
    const p=projects[active];
    const phone=device==='phone';
    get('.pj-view').classList.toggle('mobile-view',phone);
    get('.pj-live').textContent=online?'Späť na ukážku':'Živý web';
    get('.pj-live').setAttribute('aria-pressed',String(online));
    all('.pj-device button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.size===device)));
    caption.textContent=online?'Živý web · Ak sa nezobrazí, otvorte ho v novej karte.':(active===3?'Archívna ukážka':'Ukážka webu')+' · Posúvajte obsah';
    show(large,online?p.url:p.cover,device,p.domain,online);
  }
  all('.pj-device button').forEach(btn=>btn.onclick=()=>{device=btn.dataset.size;renderLarge()});
  get('.pj-live').onclick=()=>{online=!online;renderLarge()};
  function wide(yes){
    modal.classList.toggle('wide',yes);
    const btn=get('.pj-wide');
    btn.title=yes?'Zmenšiť':'Zväčšiť';
    btn.setAttribute('aria-label',btn.title);
    btn.setAttribute('aria-pressed',String(yes));
    modal.scrollTop=0;
  }
  get('.pj-wide').onclick=()=>wide(!modal.classList.contains('wide'));
  all('.pj-caption button').forEach((button,i)=>button.onclick=()=>{select(active+(i?1:-1));detail()});
  modal.onclose=()=>{large.replaceChildren();large.dataset.path='';wide(false)};

  select(0);
})();
