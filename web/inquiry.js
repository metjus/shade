(() => {
  'use strict';
  const services = document.getElementById('sluzby');
  const contact = document.getElementById('kontakt');
  if (!services || !contact) return;

  const arrow = '<svg class="iq-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M4 20 20 4M6 4h14v14"/></svg>';
  const mail = 'hello@shade.sk';
  const offers = [
    ['Tvorba webstránok', 'Spolu vyberieme, čo má zákazník vidieť ako prvé. Pripravím texty aj dizajn, naprogramujem dohodnuté funkcie a pred spustením overím rýchlosť aj ovládanie na mobile.', 'Nový web'],
    ['Redizajn webu', 'Zistím, kde sa zákazníci na webe strácajú, a tieto miesta prerobím. Napríklad objednávku tak, aby ju zvládli aj z telefónu. Ak sa zmenia adresy stránok, staré odkazy presmerujem na nové.', 'Redizajn'],
    ['Oprava chýb', 'Formulár hlási „Odoslané“, ale v schránke nič nie je? Nájdem príčinu, opravím ju a skúšobným dopytom overím, že správy naozaj chodia.', 'Opravu chýb'],
    ['SEO a rýchlosť webu', 'Zistím, čo ľudia hľadajú v Googli a či pri tom nájdu vás. Upravím texty a odkazy a odstránim technické chyby, ktoré web spomaľujú alebo ho pred vyhľadávačom skrývajú.', 'SEO'],
    ['Správa webu', 'Pošlete mi nový cenník, fotky alebo zmenu otváracích hodín a ja ich na web doplním. Dohodneme sa aj na tom, čo budem pravidelne kontrolovať.', 'Správu webu']
  ];
  const motifs = [
    Array.from({length:5}, (_,i)=>'<path d="M3 '+(16+i*8)+' 32 '+(3+i*8)+' 61 '+(16+i*8)+' 32 '+(29+i*8)+'Z"/>').join(''),
    Array.from({length:8}, (_,i)=>'<ellipse cx="32" cy="32" rx="29" ry="15" transform="rotate('+i*22.5+' 32 32)"/>').join(''),
    Array.from({length:6}, (_,i)=>'<rect x="12" y="12" width="40" height="40" transform="rotate('+i*9+' 32 32)"/>').join(''),
    Array.from({length:6}, (_,i)=>'<circle cx="'+(23+i*3)+'" cy="'+(41-i*3)+'" r="'+(19-i*1.35)+'"/>').join('')
    ,'<path d="M5 32a27 27 0 1 1 8 19M5 13v19h19M32 13v19l12 8"/><circle cx="32" cy="32" r="22"/>'
  ];
  if (!services.childElementCount) services.innerHTML = `
    <h2 class="iq-title">S čím vám<br> <em>pomôžem<span>?</span></em></h2>
    <div class="iq-entries">${offers.map(([title,desc], i) => `
      <article class="iq-entry">
        <svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.25" aria-hidden="true">${motifs[i]}</svg>
        <div><h3>${title}</h3><p>${desc}</p></div>
      </article>`).join('')}
    </div>`;

  contact.innerHTML = `
    <div class="iq-layout">
      <div class="iq-intro">
        <h2 class="iq-title">Poďme to<br> <em>prebrať<span>.</span></em></h2>
        <p>Napíšte mi, čo potrebujete. Ozvem sa vám s návrhom riešenia a cenovou ponukou.</p>
        <a class="iq-link" href="mailto:${mail}">${mail} ${arrow}</a>
      </div>
      <div class="iq-column">
        <form class="iq-form" novalidate>
          <fieldset>
            <legend>Mám záujem o</legend>
            <div class="iq-choices">${offers.map((offer,i) => `
              <label><input type="radio" name="service" value="${i}" ${i === 0 ? 'checked' : ''}><span>${offer[2]}</span></label>`).join('')}
            </div>
          </fieldset>
          <label class="iq-field">
            <input name="person" autocomplete="name" maxlength="80" placeholder=" " aria-describedby="iq-err-person">
            <span>Meno (nepovinné)</span><small id="iq-err-person"></small>
          </label>
          <label class="iq-field">
            <input name="email" type="email" autocomplete="email" required maxlength="180" placeholder=" " aria-describedby="iq-err-email">
            <span>E-mail</span><small id="iq-err-email"></small>
          </label>
          <label class="iq-field iq-website" hidden>
            <input name="website" type="text" inputmode="url" autocomplete="url" maxlength="300" placeholder=" " aria-describedby="iq-err-website" disabled>
            <span>Adresa webu (nepovinné)</span><small id="iq-err-website"></small>
          </label>
          <label class="iq-field">
            <textarea name="message" rows="4" required maxlength="1500" placeholder=" " aria-describedby="iq-err-message"></textarea>
            <span>Správa</span><small id="iq-err-message"></small>
          </label>
          <p class="notice" id="privacy-info">Vaše údaje použijem len na odpoveď a prípravu ponuky.</p>
          <div class="iq-agree">
            <input type="checkbox" id="iq-agree" name="zasady" value="1" required aria-describedby="iq-err-agree">
            <label for="iq-agree">Prečítal(a) som si <a href="/ochrana-udajov/" target="_blank">informácie o ochrane osobných údajov</a>.</label>
            <small id="iq-err-agree"></small>
          </div>
          <button class="iq-primary" aria-describedby="privacy-info" type="submit">Odoslať správu ${arrow}</button>
          <p class="iq-trap" aria-hidden="true"><label>Toto pole nechajte prázdne <input name="kontrola" tabindex="-1" autocomplete="off"></label></p>
          <p class="iq-state" role="status"></p>
        </form>
        <section class="iq-review" hidden aria-labelledby="iq-review-title">
          <h2 id="iq-review-title" tabindex="-1">Správu sa nepodarilo odoslať</h2>
          <p class="iq-why"></p>
          <pre></pre>
          <div class="iq-actions">
            <a class="iq-primary iq-compose">Otvoriť e-mail ${arrow}</a>
            <button type="button" class="iq-link iq-copy">Skopírovať správu</button>
            <button type="button" class="iq-link iq-edit">Upraviť dopyt</button>
          </div>
          <p role="status"></p>
        </section>
        <section class="iq-done" hidden aria-labelledby="iq-done-title">
          <h2 id="iq-done-title" tabindex="-1">Správa sa úspešne odoslala</h2>
          <p class="iq-reply"></p>
          <button type="button" class="iq-link iq-again">Napísať ďalšiu správu</button>
        </section>
      </div>
    </div>`;

  const form = contact.querySelector('form');
  const { person, email, website, message, service, zasady } = form.elements;
  const review = contact.querySelector('.iq-review');
  const status = review.querySelector('[role=status]');
  const fields = [person, email, website, message, zasady];
  function updateChoice() {
    website.disabled = service.value === '0';
    website.closest('label').hidden = website.disabled;
    review.hidden = true;
    form.hidden = false;
  }
  form.addEventListener('change', event => {
    if (event.target.name === 'service') updateChoice();
  });
  updateChoice();
  function validWebsite(value) {
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
      return !/\s/.test(value) && !url.username && !url.password && url.hostname.includes('.') && !url.hostname.endsWith('.');
    } catch { return false; }
  }
  function validate(field) {
    const value = field.value.trim();
    let error = '';

    if (field === email && (!field.validity.valid || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value))) error = 'Zadajte platnú e-mailovú adresu.';
    if (field === website && !field.disabled && value && !validWebsite(value)) error = 'Zadajte adresu webu, napríklad firma.sk.';
    if (field === message && !value) error = 'Stručne opíšte, čo potrebujete.';
    if (field === zasady && !field.checked) error = 'Pred odoslaním potvrďte, že ste si informácie prečítali.';
    field.setAttribute('aria-invalid', String(Boolean(error)));
    field.closest('.iq-field,.iq-agree').querySelector('small').textContent = error;
    return !error;
  }
  fields.forEach(field => field.addEventListener('input', () => {
    if (field.getAttribute('aria-invalid') === 'true') validate(field);
  }));
  const state = contact.querySelector('.iq-state');
  const done = contact.querySelector('.iq-done');
  const button = form.querySelector('[type=submit]');
  const generic = 'Skúste to znova alebo mi správu pošlite priamo na ' + mail + '.';
  // Ak server správu neprijme, návštevník o napísaný text nepríde.
  function failed(reason, topic) {
    const body = [
      'Dopyt – ' + topic,
      ...(person.value.trim() ? ['Meno: ' + person.value.trim()] : []),
      'E-mail: ' + email.value.trim(),
      ...(!website.disabled && website.value.trim() ? ['Web: ' + website.value.trim()] : []),
      '', message.value.trim()
    ].join('\r\n');
    review.querySelector('.iq-why').textContent = reason || generic;
    review.querySelector('pre').textContent = body;
    review.querySelector('.iq-compose').href = 'mailto:' + mail + '?subject=' + encodeURIComponent('Dopyt – ' + topic) + '&body=' + encodeURIComponent(body);
    status.textContent = '';
    form.hidden = true;
    review.hidden = false;
    review.querySelector('h2').focus();
  }
  function sent(address, note) {
    done.querySelector('.iq-reply').textContent = note || 'Ďakujem. Odpoviem vám na ' + address + '.';
    form.reset();
    updateChoice();
    form.hidden = true;
    done.hidden = false;
    done.querySelector('h2').focus();
  }
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const invalid = fields.filter(f => !validate(f));
    if (invalid.length) return invalid[0].focus();
    const topic = ['Nový web','Redizajn','Oprava chýb','SEO','Správa webu'][service.value];
    const address = email.value.trim();
    if (window.SHADE_MOCKUP) return sent(address, 'Toto je mockup, takže sa nič neodoslalo. Na hotovom webe tu bude potvrdenie, že sa správa úspešne odoslala.');
    button.disabled = true;
    state.textContent = 'Odosielam…';
    let reason = '', ok = false;
    try {
      const reply = await fetch('/kontakt.php', { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
      const data = await reply.json();
      ok = reply.ok && data.ok === true;
      reason = data.error || '';
    } catch {}
    button.disabled = false;
    state.textContent = '';
    if (ok) sent(address); else failed(reason, topic);
  });
  contact.querySelector('.iq-again').addEventListener('click', () => {
    done.hidden = true;
    form.hidden = false;
    message.focus();
  });
  review.querySelector('.iq-edit').addEventListener('click', () => {
    updateChoice();
    person.focus();
  });
  review.querySelector('.iq-copy').addEventListener('click', async () => {
    const preview = review.querySelector('pre');
    try {
      await navigator.clipboard.writeText(preview.textContent);
      status.textContent = 'Správa je skopírovaná.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(preview);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Označený text skopírujte cez ponuku zariadenia.';
    }
  });
})();
