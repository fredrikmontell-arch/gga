/* =========================================================
 * Golf Getaways — Lead-formulär (multi-step, <dialog>-baserat)
 * ---------------------------------------------------------
 * Beteende:
 *   • Alla element med  [data-open-golfform]  öppnar overlayet.
 *   • Klick på ett kort markerar och går vidare automatiskt
 *     (utom på kontaktsteget där användaren submitar manuellt).
 *   • Progressbar och "Steg X av 7" högst upp.
 *   • ESC / klick på backdrop / X-knapp stänger; om man har
 *     börjat fylla i något visas exit-confirmation.
 *   • Submit → POST JSON till golf-form-submit.php och
 *     sammanfattningssteg "Tack [namn] …"
 *
 * Hela texten samlad i TEXTS-objektet nedan, så att den är
 * enkel att redigera/översätta.
 *
 * Frågor & svarsalternativ ligger i QUESTIONS-arrayen.
 * ========================================================= */
(function () {
  'use strict';

  /* ---------------------------------------------------------
   * Konfiguration
   * ------------------------------------------------------- */
  const SUBMIT_URL = 'golf-form-submit.php';

  /* ---------------------------------------------------------
   * All användarvänd text — byt här
   * ------------------------------------------------------- */
  const TEXTS = {
    eyebrow:        'Skräddarsydd offert',
    title:          ['Berätta om ', 'din resa'],     // [vanlig, kursiv-del]
    progress:       (n, total) => `Steg ${n} av ${total}`,
    contactTitle:   'Kontaktuppgifter',
    contactHelp:    'Vi återkommer inom 24 timmar med ett personligt förslag.',
    contactExtra:   'Något mer vi bör veta?',
    btnBack:        'Tillbaka',
    btnNext:        'Nästa',
    btnSubmit:      'Skicka förfrågan',
    btnSubmitting:  'Skickar…',
    closeAria:      'Stäng formuläret',
    /* Exit confirmation */
    confirmTitle:   'Är du säker?',
    confirmBody:    'Dina svar försvinner om du stänger formuläret nu.',
    confirmCancel:  'Fortsätt fylla i',
    confirmLeave:   'Stäng ändå',
    /* Summary */
    summaryHello:   (name) => `Tack ${name}!`,
    summaryHelloFallback: 'Tack för din förfrågan',
    summaryLead:    'Vi har tagit emot din förfrågan och återkommer inom 24 timmar med ett skräddarsytt förslag.',
    summaryFoot:    'Du kan stänga det här fönstret nu — vi hörs!',
    summaryClose:   'Stäng',
    /* Error */
    errorTitle:     'Något gick fel',
    errorBody:      'Vi kunde tyvärr inte skicka din förfrågan just nu. Mejla oss gärna direkt på info@golfgetaways.se så hjälper vi dig.',
    errorRetry:     'Försök igen',
    /* Required marker (visas efter etiketten) */
    required:       '*',
    /* Etiketter för sammanfattningslistan */
    labels: {
      resetyp:    'Reseform',
      antal:      'Antal resenärer',
      tid:        'Tidsperiod',
      flyg:       'Flygresa',
      handicap:   'Handicap',
      budget:     'Budget per person',
      namn:       'Namn',
      email:      'E-post',
      telefon:    'Telefon',
      meddelande: 'Övrig info',
    },
  };

  /* ---------------------------------------------------------
   * Frågor (en per steg)
   * ------------------------------------------------------- */
  const QUESTIONS = [
    {
      id: 'resetyp',
      title: 'Är resan privat eller företag?',
      help:  'Hjälper oss att paketera rätt typ av upplägg.',
      options: [
        { value: 'Privat',                       title: 'Privat',                 desc: 'För dig, familjen eller vänner.' },
        { value: 'Företag · Kickoff',            title: 'Företag · Kickoff',      desc: 'Lagsamling med golf och umgänge.' },
        { value: 'Företag · Kundresa',           title: 'Företag · Kundresa',     desc: 'Bjud med kunder eller partners.' },
        { value: 'Företag · Personalresa',       title: 'Företag · Personalresa', desc: 'Belöna teamet med en resa.' },
      ],
    },
    {
      id: 'antal',
      title: 'Hur många reser ni?',
      help:  '',
      options: [
        { value: '1–2',  title: '1–2 personer',  desc: 'Par eller två vänner.' },
        { value: '3–6',  title: '3–6 personer',  desc: 'Litet sällskap.' },
        { value: '7–12', title: '7–12 personer', desc: 'Större grupp.' },
        { value: '13+',  title: '13+ personer',  desc: 'Företag eller stort gäng.' },
      ],
    },
    {
      id: 'tid',
      title: 'När vill ni åka?',
      help:  '',
      options: [
        { value: 'Inom 1 månad',  title: 'Inom 1 månad', desc: 'Snabb avresa.' },
        { value: '1–3 månader',   title: '1–3 månader',  desc: 'Inom kvartalet.' },
        { value: '3–6 månader',   title: '3–6 månader',  desc: 'I god tid.' },
        { value: 'Flexibelt',     title: 'Flexibelt',    desc: 'Datum spelar mindre roll.' },
      ],
    },
    {
      id: 'flyg',
      title: 'Hur lång flygresa accepterar ni?',
      help:  '',
      options: [
        { value: 'Direktflyg, max 3 h', title: 'Direktflyg · max 3 h', desc: 'Nära och bekvämt.' },
        { value: 'Max 5 h',             title: 'Max 5 timmar',         desc: 'Medellång resa.' },
        { value: 'Max 8 h',             title: 'Max 8 timmar',         desc: 'Längre resa går bra.' },
        { value: 'Spelar ingen roll',   title: 'Spelar ingen roll',    desc: 'Vi flyger dit som är bäst.' },
      ],
    },
    {
      id: 'handicap',
      title: 'Vilket golf-handicap ska resmålet passa?',
      help:  'Vi rekommenderar banor efter sällskapets nivå.',
      options: [
        { value: 'Nybörjare / Grönt kort',  title: 'Nybörjare / Grönt kort', desc: 'Banor som passar dem som är nya på golfen.' },
        { value: 'HCP 15–36',               title: 'HCP 15–36',              desc: 'Etablerade spelare.' },
        { value: 'HCP under 15',            title: 'HCP under 15',           desc: 'Vana och låga handicap.' },
        { value: 'Blandat i gruppen',       title: 'Blandat i gruppen',      desc: 'Sällskap med olika nivåer.' },
      ],
    },
    {
      id: 'budget',
      title: 'Budget per person (cirka)?',
      help:  'Hjälper oss att skräddarsy alternativ inom rätt prisklass.',
      options: [
        { value: 'Under 10 000 kr',    title: 'Under 10 000 kr', desc: 'Pris­värt och funktionellt.' },
        { value: '10 000–20 000 kr',   title: '10–20 000 kr',    desc: 'Standard med god kvalitet.' },
        { value: '20 000–35 000 kr',   title: '20–35 000 kr',    desc: 'Premium-upplevelse.' },
        { value: '35 000 kr eller mer', title: '35 000 kr+',     desc: 'Det allra finaste.' },
        { value: 'Vet inte än',        title: 'Vet inte än',     desc: 'Vi pratar mer om det i nästa steg.' },
      ],
    },
  ];

  /* Kontaktsteg — fält */
  const CONTACT_FIELDS = [
    { id: 'namn',       label: 'Namn',                type: 'text',     required: true,  full: false, autocomplete: 'name' },
    { id: 'email',      label: 'E-post',              type: 'email',    required: true,  full: false, autocomplete: 'email' },
    { id: 'telefon',    label: 'Telefon',             type: 'tel',      required: false, full: false, autocomplete: 'tel' },
    { id: 'meddelande', label: TEXTS.contactExtra,    type: 'textarea', required: false, full: true,  autocomplete: 'off' },
  ];

  /* ---------------------------------------------------------
   * Små hjälpare
   * ------------------------------------------------------- */
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const $   = (sel, root = document) => root.querySelector(sel);
  const $$  = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function svg(kind) {
    if (kind === 'right') return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="13 6 19 12 13 18"/></svg>';
    if (kind === 'left')  return '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="11 6 5 12 11 18"/></svg>';
    if (kind === 'close') return '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
    if (kind === 'check') return '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
    if (kind === 'alert') return '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="13"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>';
    return '';
  }

  /* ---------------------------------------------------------
   * Markup-injektion
   * ------------------------------------------------------- */
  function buildDialog() {
    const totalSteps = QUESTIONS.length + 1; // +1 kontaktsteg

    const questionsHTML = QUESTIONS.map((q, i) => `
      <section class="gf-step" data-step="${i + 1}" aria-labelledby="gf-step-title-${i + 1}" role="group">
        <h3 class="gf-step-title" id="gf-step-title-${i + 1}">${esc(q.title)}</h3>
        ${q.help ? `<p class="gf-step-help">${esc(q.help)}</p>` : ''}
        <fieldset class="gf-options" data-question="${esc(q.id)}">
          <legend>${esc(q.title)}</legend>
          ${q.options.map((o) => `
            <button type="button" class="gf-option" data-value="${esc(o.value)}">
              <span class="gf-option-title">${esc(o.title)}</span>
              ${o.desc ? `<span class="gf-option-desc">${esc(o.desc)}</span>` : ''}
            </button>
          `).join('')}
        </fieldset>
      </section>
    `).join('');

    const contactStep = QUESTIONS.length + 1;
    const fieldsHTML = CONTACT_FIELDS.map((f) => {
      const reqStar = f.required ? ` <em>${esc(TEXTS.required)}</em>` : '';
      const input = f.type === 'textarea'
        ? `<textarea id="gf-${f.id}" name="${f.id}" placeholder=" " autocomplete="${f.autocomplete}" ${f.required ? 'required' : ''}></textarea>`
        : `<input type="${f.type}" id="gf-${f.id}" name="${f.id}" placeholder=" " autocomplete="${f.autocomplete}" ${f.required ? 'required' : ''} />`;
      return `
        <div class="gf-field ${f.full ? 'gf-field--full' : ''}">
          ${input}
          <label for="gf-${f.id}">${esc(f.label)}${reqStar}</label>
        </div>`;
    }).join('');

    const dialog = document.createElement('dialog');
    dialog.className = 'gf-dialog';
    dialog.id = 'gfDialog';
    dialog.setAttribute('aria-labelledby', 'gfTitle');
    dialog.innerHTML = `
      <button type="button" class="gf-close" aria-label="${esc(TEXTS.closeAria)}" data-gf-close>${svg('close')}</button>

      <header class="gf-head">
        <div class="gf-brand">
          <img src="assets/GGGolfer2-1.png" alt="Golf Getaways" class="gf-brand-logo" />
        </div>
        <p class="gf-eyebrow">${esc(TEXTS.eyebrow)}</p>
        <h2 class="gf-title" id="gfTitle">${esc(TEXTS.title[0])}<em>${esc(TEXTS.title[1])}</em></h2>
        <div class="gf-progress" aria-hidden="true">
          <div class="gf-progress-bar" data-progress-bar></div>
          <span class="gf-progress-text" data-progress-text></span>
        </div>
      </header>

      <div class="gf-body">
        <form class="gf-form" id="gfForm" novalidate>
          <input type="text" name="hp_website" class="gf-honeypot" tabindex="-1" autocomplete="off" aria-hidden="true" />
          ${questionsHTML}

          <section class="gf-step" data-step="${contactStep}" aria-labelledby="gf-step-title-${contactStep}" role="group">
            <h3 class="gf-step-title" id="gf-step-title-${contactStep}">${esc(TEXTS.contactTitle)}</h3>
            <p class="gf-step-help">${esc(TEXTS.contactHelp)}</p>
            <div class="gf-fields">${fieldsHTML}</div>
          </section>

          <footer class="gf-foot">
            <button type="button" class="gf-btn-back" data-prev hidden>${svg('left')}<span>${esc(TEXTS.btnBack)}</span></button>
            <button type="button" class="gf-btn-next" data-next><span>${esc(TEXTS.btnNext)}</span>${svg('right')}</button>
            <button type="submit" class="gf-btn-submit" data-submit hidden><span>${esc(TEXTS.btnSubmit)}</span>${svg('right')}</button>
          </footer>
        </form>

        <!-- Sammanfattning efter submit -->
        <section class="gf-summary" data-summary aria-live="polite">
          <div class="gf-summary-icon">${svg('check')}</div>
          <h3 data-summary-greeting></h3>
          <p class="gf-summary-lead">${esc(TEXTS.summaryLead)}</p>
          <dl class="gf-summary-list" data-summary-list></dl>
          <p class="gf-summary-foot">${esc(TEXTS.summaryFoot)}</p>
          <div style="text-align:center;">
            <button type="button" class="gf-btn-next" data-gf-close><span>${esc(TEXTS.summaryClose)}</span></button>
          </div>
        </section>

        <!-- Felläge -->
        <section class="gf-error" data-error aria-live="assertive">
          <div class="gf-error-icon">${svg('alert')}</div>
          <h3>${esc(TEXTS.errorTitle)}</h3>
          <p>${TEXTS.errorBody}</p>
          <button type="button" class="gf-btn-next" data-error-retry><span>${esc(TEXTS.errorRetry)}</span></button>
        </section>
      </div>

      <!-- Exit-confirmation -->
      <div class="gf-confirm" data-confirm role="alertdialog" aria-modal="true" aria-labelledby="gfConfirmTitle">
        <div class="gf-confirm-box">
          <h4 id="gfConfirmTitle">${esc(TEXTS.confirmTitle)}</h4>
          <p>${esc(TEXTS.confirmBody)}</p>
          <div class="gf-confirm-actions">
            <button type="button" class="gf-confirm-cancel" data-confirm-cancel>${esc(TEXTS.confirmCancel)}</button>
            <button type="button" class="gf-confirm-leave"  data-confirm-leave>${esc(TEXTS.confirmLeave)}</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(dialog);
    return dialog;
  }

  /* ---------------------------------------------------------
   * State + element-referenser (init:as i init())
   * ------------------------------------------------------- */
  let dialog, form, steps, totalSteps;
  let progressBar, progressText;
  let btnPrev, btnNext, btnSubmit;
  let summaryEl, errorEl, confirmEl;
  let currentStep = 1;
  let lastFocus = null;
  /* Lagrar valda värden för radio-stegen (knappar = ej native form-state) */
  const answers = Object.create(null);

  /* ---------------------------------------------------------
   * INIT
   * ------------------------------------------------------- */
  function init() {
    dialog = document.getElementById('gfDialog') || buildDialog();
    form = $('#gfForm', dialog);
    steps = $$('.gf-step', form);
    totalSteps = steps.length;
    progressBar = $('[data-progress-bar]', dialog);
    progressText = $('[data-progress-text]', dialog);
    btnPrev = $('[data-prev]', dialog);
    btnNext = $('[data-next]', dialog);
    btnSubmit = $('[data-submit]', dialog);
    summaryEl = $('[data-summary]', dialog);
    errorEl = $('[data-error]', dialog);
    confirmEl = $('[data-confirm]', dialog);

    /* Öppna-triggers */
    $$('[data-open-golfform]').forEach((t) => {
      t.addEventListener('click', (e) => { e.preventDefault(); openDialog(t); });
    });

    /* Stäng-triggers */
    $$('[data-gf-close]', dialog).forEach((el) => el.addEventListener('click', requestClose));

    /* ESC stänger via dialogens cancel-event */
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();          // tillåt egen logik (confirm)
      requestClose();
    });

    /* Klick på backdrop (utanför modal-innehållet) */
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) requestClose();
    });

    /* Navigation */
    btnNext.addEventListener('click', goNext);
    btnPrev.addEventListener('click', goPrev);

    /* Kort-klick = välj + auto-advance */
    $$('.gf-option', form).forEach((card) => {
      card.addEventListener('click', () => {
        const group = card.closest('.gf-options');
        const qid = group.dataset.question;
        const value = card.dataset.value;
        /* Markera */
        $$('.gf-option', group).forEach((c) => c.classList.toggle('is-selected', c === card));
        answers[qid] = value;
        /* Auto-advance efter liten paus så styling syns */
        setTimeout(() => goNext(), 280);
      });
    });

    /* Submit */
    form.addEventListener('submit', onSubmit);

    /* Retry från felläget */
    $('[data-error-retry]', dialog).addEventListener('click', () => {
      errorEl.classList.remove('is-active');
      form.style.display = '';
      showStep(currentStep);
    });

    /* Confirm-dialog actions */
    $('[data-confirm-cancel]', dialog).addEventListener('click', () => confirmEl.classList.remove('is-active'));
    $('[data-confirm-leave]',  dialog).addEventListener('click', () => {
      confirmEl.classList.remove('is-active');
      doClose();
    });

    /* Focus-trap (basic) — fokus stannar inom dialogen */
    dialog.addEventListener('keydown', trapTab);

    showStep(1);
  }

  /* ---------------------------------------------------------
   * Öppna / stäng
   * ------------------------------------------------------- */
  function openDialog(triggerEl) {
    lastFocus = triggerEl || document.activeElement;
    dialog.showModal();
    /* Sätt fokus på första kortet/inputen i nuvarande steg. */
    setTimeout(() => focusFirstIn(steps[currentStep - 1]), 60);
  }
  function requestClose() {
    if (hasStartedFillingIn()) {
      confirmEl.classList.add('is-active');
      const cancelBtn = $('[data-confirm-cancel]', confirmEl);
      setTimeout(() => cancelBtn?.focus(), 30);
    } else {
      doClose();
    }
  }
  function doClose() {
    if (dialog.open) dialog.close();
    /* Återställ fokus till knappen som öppnade overlayet */
    if (lastFocus && typeof lastFocus.focus === 'function') {
      setTimeout(() => lastFocus.focus(), 100);
    }
  }

  function hasStartedFillingIn() {
    /* Om något radio-svar finns eller något textfält är ifyllt → ja */
    if (Object.keys(answers).length > 0) return true;
    return CONTACT_FIELDS.some((f) => {
      const el = $(`#gf-${f.id}`, form);
      return el && el.value && el.value.trim() !== '';
    });
  }

  /* ---------------------------------------------------------
   * Steg-navigation
   * ------------------------------------------------------- */
  function showStep(n) {
    n = Math.max(1, Math.min(totalSteps, n));
    currentStep = n;
    steps.forEach((s, i) => s.classList.toggle('is-active', i === n - 1));

    progressText.innerHTML = `Steg <em>${n}</em> av <em>${totalSteps}</em>`;
    progressBar.style.setProperty('--gf-progress', (n / totalSteps).toFixed(3));

    btnPrev.hidden = (n === 1);
    if (n === totalSteps) {
      btnNext.hidden = true;
      btnSubmit.hidden = false;
    } else {
      btnNext.hidden = false;
      btnSubmit.hidden = true;
    }

    /* Annonsera nytt steg för skärmläsare */
    steps[n - 1].setAttribute('aria-current', 'step');
    steps.forEach((s, i) => { if (i !== n - 1) s.removeAttribute('aria-current'); });

    focusFirstIn(steps[n - 1]);
  }

  function focusFirstIn(stepEl) {
    if (!stepEl) return;
    setTimeout(() => {
      /* Föredra ett ej-ifyllt textfält, annars första valbara kort,
         annars första button/input i steget. */
      const inputs = $$('input:not([type=hidden]):not(.gf-honeypot), textarea', stepEl);
      const empty = inputs.find((i) => !i.value);
      const target = empty || $('.gf-option.is-selected', stepEl) || $('.gf-option', stepEl) || inputs[0];
      if (target && typeof target.focus === 'function') target.focus({ preventScroll: true });
    }, 140);
  }

  function goNext() {
    if (!validateStep(currentStep)) {
      shake(steps[currentStep - 1]);
      return;
    }
    if (currentStep < totalSteps) showStep(currentStep + 1);
  }
  function goPrev() {
    if (currentStep > 1) showStep(currentStep - 1);
  }

  function shake(el) {
    el.classList.remove('gf-step--error');
    void el.offsetWidth;
    el.classList.add('gf-step--error');
  }

  function validateStep(n) {
    const step = steps[n - 1];
    if (!step) return true;

    /* Radio-steg = kort med data-question */
    const group = $('.gf-options', step);
    if (group) {
      return !!answers[group.dataset.question];
    }

    /* Kontaktsteg = textfält */
    let valid = true;
    $$('input[required], textarea[required]', step).forEach((inp) => {
      const wrap = inp.closest('.gf-field');
      const v = inp.value.trim();
      let ok = v.length > 0;
      if (ok && inp.type === 'email') ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
      if (!ok) { valid = false; wrap?.classList.add('gf-field--invalid'); }
      else      { wrap?.classList.remove('gf-field--invalid'); }
    });
    return valid;
  }

  /* ---------------------------------------------------------
   * Focus trap (Tab / Shift+Tab inom dialog)
   * ------------------------------------------------------- */
  function trapTab(e) {
    if (e.key !== 'Tab') return;
    /* Om confirm-overlayet är aktivt: trapa inom det istället */
    const root = confirmEl.classList.contains('is-active') ? confirmEl : dialog;
    const focusables = $$(
      'a[href], button:not([disabled]):not([hidden]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      root
    ).filter((el) => el.offsetParent !== null || el === root);
    if (!focusables.length) return;
    const first = focusables[0];
    const last  = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  }

  /* ---------------------------------------------------------
   * Insamling av svar
   * ------------------------------------------------------- */
  function collect() {
    const out = Object.assign({}, answers);
    CONTACT_FIELDS.forEach((f) => {
      const el = $(`#gf-${f.id}`, form);
      if (el) out[f.id] = el.value.trim();
    });
    out.hp_website = ($('input[name=hp_website]', form) || {}).value || '';
    out._page = location.href;
    out._ts   = new Date().toISOString();
    return out;
  }

  /* ---------------------------------------------------------
   * Submit
   * ------------------------------------------------------- */
  async function onSubmit(e) {
    e.preventDefault();
    if (!validateStep(currentStep)) { shake(steps[currentStep - 1]); return; }

    btnSubmit.disabled = true;
    const submitLabel = btnSubmit.querySelector('span');
    const labelOriginal = submitLabel.textContent;
    submitLabel.textContent = TEXTS.btnSubmitting;

    const payload = collect();

    try {
      const res = await fetch(SUBMIT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) throw new Error(data.error || 'submit_failed');

      showSummary(payload);
    } catch (err) {
      console.error('[GolfForm]', err);
      form.style.display = 'none';
      errorEl.classList.add('is-active');
      setTimeout(() => $('[data-error-retry]', errorEl)?.focus(), 60);
    } finally {
      btnSubmit.disabled = false;
      submitLabel.textContent = labelOriginal;
    }
  }

  /* ---------------------------------------------------------
   * Sammanfattningsläge
   * ------------------------------------------------------- */
  function showSummary(payload) {
    /* Hälsning */
    const greet = $('[data-summary-greeting]', summaryEl);
    const name = (payload.namn || '').trim();
    greet.textContent = '';
    greet.appendChild(document.createTextNode(name ? `Tack ${name}` : TEXTS.summaryHelloFallback));
    const em = document.createElement('em');
    em.textContent = ' — vi hörs!';
    greet.appendChild(em);

    /* Lista över svar (visa endast etiketter som finns) */
    const list = $('[data-summary-list]', summaryEl);
    list.innerHTML = '';
    const order = ['resetyp','antal','tid','flyg','handicap','budget','namn','email','telefon','meddelande'];
    order.forEach((key) => {
      const val = payload[key];
      if (!val) return;
      const li = document.createElement('li');
      const dt = document.createElement('dt');
      dt.textContent = TEXTS.labels[key] || key;
      const dd = document.createElement('dd');
      dd.textContent = val;
      li.appendChild(dt); li.appendChild(dd);
      list.appendChild(li);
    });

    form.style.display = 'none';
    summaryEl.classList.add('is-active');
    setTimeout(() => $('[data-gf-close]', summaryEl)?.focus(), 60);
  }

  /* ---------------------------------------------------------
   * BOOT
   * ------------------------------------------------------- */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
