/* Angular & .NET · Curs 4 — Services & Forms: scrollytelling engine and classroom gadgets.
   Plain JavaScript, no build step. Everything is wired to ids/classes in index.html. */
(() => {
  'use strict';

  /* ---------- helpers ---------- */
  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const pad = n => String(n).padStart(2, '0');
  const rand = (a, b) => a + Math.random() * (b - a);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const flash = el => { if (!el) return; el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); };
  const logTo = (box, html) => {
    if (!box) return;
    const d = document.createElement('div');
    d.innerHTML = html;
    box.appendChild(d);
    while (box.children.length > 60) box.firstChild.remove();
    box.scrollTop = box.scrollHeight;
  };
  const bump = el => { if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); setTimeout(() => el.classList.remove('bump'), 320); };
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  /* Angular error objects read like { required: true }, both in the page and in the logs */
  const fmtErr = e => e ? '{ ' + Object.entries(e).map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ') + ' }' : 'null';
  const sections = $$('section.slide');

  /* ---------- theme (light / dark, remembered) ---------- */
  const themeBtn = $('#themeBtn');
  const paintTheme = () => { themeBtn.innerHTML = root.dataset.theme === 'dark' ? '&#9790;' : '&#9788;'; };
  const savedTheme = localStorage.getItem('curs4-theme');
  if (savedTheme) root.dataset.theme = savedTheme;
  paintTheme();
  themeBtn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('curs4-theme', root.dataset.theme);
    paintTheme();
  });

  /* ---------- rail + course map (TOC) ---------- */
  const rail = $('#rail');
  const tocBody = $('#tocBody');
  const titleOf = sec => (sec.querySelector('.h-title, .bye-title, .chap-box, .hero-title')?.textContent || sec.dataset.label || sec.id).trim();
  let lastChapter = null;
  sections.forEach((sec, i) => {
    const a = document.createElement('a');
    a.href = '#' + sec.id;
    a.dataset.label = sec.dataset.label || titleOf(sec);
    a.setAttribute('aria-label', a.dataset.label);
    rail.appendChild(a);

    if (sec.dataset.chapter !== lastChapter) {
      const h = document.createElement('div');
      h.className = 'toc-chap';
      h.textContent = sec.dataset.chapter;
      tocBody.appendChild(h);
      lastChapter = sec.dataset.chapter;
    }
    const t = document.createElement('a');
    t.href = '#' + sec.id;
    t.dataset.idx = i;
    t.innerHTML = `<small>${pad(i + 1)}</small><span></span>`;
    t.querySelector('span').textContent = titleOf(sec);
    tocBody.appendChild(t);
  });
  $('#tbTotal').textContent = sections.length;
  const railLinks = $$('a', rail);
  const tocLinks = $$('a[data-idx]', tocBody);

  const tocEl = $('#toc');
  const overlay = $('#tocOverlay');
  const openToc = () => { tocEl.classList.add('open'); overlay.classList.add('open'); };
  const closeToc = () => { tocEl.classList.remove('open'); overlay.classList.remove('open'); };
  $('#menuBtn').addEventListener('click', openToc);
  $('#tocClose').addEventListener('click', closeToc);
  overlay.addEventListener('click', closeToc);
  tocBody.addEventListener('click', e => { if (e.target.closest('a')) closeToc(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeToc(); });

  /* ---------- progress, counter, chapter label, parallax ---------- */
  const progress = $('#progress');
  const tbNum = $('#tbNum');
  const tbChap = $('#tbChap');
  let tops = [];
  let current = -1;
  const measure = () => { tops = sections.map(s => s.getBoundingClientRect().top + window.scrollY); };
  const indexAt = () => {
    const y = window.scrollY + window.innerHeight * 0.35;
    let idx = 0;
    for (let i = 0; i < tops.length; i++) { if (tops[i] <= y) idx = i; else break; }
    return idx;
  };
  const pars = $$('[data-par]');
  const parallax = () => {
    if (reduceMotion) return;
    pars.forEach(el => {
      const r = el.parentElement.getBoundingClientRect();
      if (r.bottom < -300 || r.top > window.innerHeight + 300) return;
      const center = r.top + r.height / 2 - window.innerHeight / 2;
      el.style.setProperty('--py', (-center * parseFloat(el.dataset.par)).toFixed(1) + 'px');
    });
  };
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
      const idx = indexAt();
      if (idx !== current) {
        current = idx;
        tbNum.textContent = pad(idx + 1);
        tbChap.innerHTML = `<b>${esc(sections[idx].dataset.chapter || '')}</b>`;
        railLinks.forEach((a, i) => a.classList.toggle('on', i === idx));
        tocLinks.forEach(a => a.classList.toggle('on', Number(a.dataset.idx) === idx));
      }
      parallax();
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => { measure(); onScroll(); });
  window.addEventListener('load', () => { measure(); onScroll(); });

  /* keyboard: arrows / PageUp / PageDown move section by section */
  const goTo = i => {
    i = Math.max(0, Math.min(sections.length - 1, i));
    sections[i].scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  };
  document.addEventListener('keydown', e => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    const cur = current < 0 ? 0 : current;
    if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); goTo(cur + 1); }
    else if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); goTo(cur - 1); }
  });

  /* ---------- reveal on scroll ---------- */
  const revealSel = '.rv, .rv-l, .rv-r, .rv-s, .clip-in, .hero-title';
  const revealIO = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('in'); revealIO.unobserve(en.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  $$(revealSel).forEach(el => revealIO.observe(el));

  /* chapter titles wipe in when their band scrolls into view (observed on the band: the box itself is clipped while hidden) */
  $$('.chap-box').forEach(box => {
    const host = box.closest('.chapter') || box;
    const o = new IntersectionObserver(en => {
      if (en[0].isIntersecting) { box.classList.add('in'); o.disconnect(); }
    }, { threshold: 0.3 });
    o.observe(host);
  });

  /* ---------- tilt + spotlight on cards ---------- */
  $$('.tilt').forEach(el => {
    el.addEventListener('mousemove', e => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      el.style.setProperty('--rx', ((0.5 - y) * 6).toFixed(2) + 'deg');
      el.style.setProperty('--ry', ((x - 0.5) * 8).toFixed(2) + 'deg');
    });
    el.addEventListener('mouseleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
  });
  $$('.spot').forEach(el => {
    el.addEventListener('mousemove', e => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  /* ---------- copy buttons on code blocks ---------- */
  $$('[data-copy]').forEach(btn => btn.addEventListener('click', async () => {
    const txt = btn.parentElement.querySelector('code')?.textContent || '';
    try { await navigator.clipboard.writeText(txt); } catch (_) { /* clipboard may be blocked */ }
    const old = btn.textContent;
    btn.textContent = 'Copied';
    btn.classList.add('done');
    setTimeout(() => { btn.textContent = old; btn.classList.remove('done'); }, 1400);
  }));

  /* ---------- tabs (any .tabs row switches the [data-panel] blocks of its own gadget) ---------- */
  $$('.tabs').forEach(tabs => {
    const g = tabs.closest('.gadget') || document;
    tabs.addEventListener('click', e => {
      const t = e.target.closest('.tab');
      if (!t) return;
      $$('.tab', tabs).forEach(x => x.classList.toggle('on', x === t));
      $$('[data-panel]', g).forEach(p => p.classList.toggle('on', p.dataset.panel === t.dataset.tab));
    });
  });

  /* ---------- confetti ---------- */
  function confettiBurst(n = 60) {
    if (reduceMotion) return;
    const colors = ['#F7B500', '#1D6FC0', '#0C4E8F', '#74B6F7', '#FFC433'];
    for (let i = 0; i < n; i++) {
      const c = document.createElement('i');
      c.className = 'confetti';
      c.style.left = rand(0, 100) + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.setProperty('--dx', rand(-160, 160).toFixed(0) + 'px');
      c.style.setProperty('--rot', rand(-720, 720).toFixed(0) + 'deg');
      c.style.animationDelay = rand(0, 0.4).toFixed(2) + 's';
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 3400);
    }
  }
  const byeSection = $('#s34');
  const byeIO = new IntersectionObserver(en => {
    if (en[0].isIntersecting) { confettiBurst(80); byeIO.disconnect(); }
  }, { threshold: 0.35 });
  byeIO.observe(byeSection);
  $('#byeBtn').addEventListener('click', () => confettiBurst(60));

  /* ---------- scrolly: the sticky stage follows the active step ---------- */
  const CAP = {
    s6:  ['', '<b>Step 1:</b> NgModel creates a control named <code>email</code> for this input.', '<b>Step 2:</b> NgForm tracks the whole form: its value, its validity and its touched state.'],
    s12: ['', '<b>Step 1:</b> the structure lives in TypeScript: FormGroup and FormControl.', '<b>Step 2:</b> the template is linked with <code>[formGroup]</code> and <code>formControlName</code>.', '<b>Step 3:</b> every keystroke updates the FormControl, and you can subscribe to the change.'],
  };
  const CAP_ID = { s6: 'tdCap', s12: 'rfCap' };

  $$('[data-scrolly]').forEach(sc => {
    const sid = sc.closest('section').id;
    const stage = $('.stage', sc);
    const steps = $$('.step', sc);
    const capEl = CAP_ID[sid] ? document.getElementById(CAP_ID[sid]) : null;

    const apply = state => {
      const s = String(state);
      stage.dataset.state = s;
      $$('[data-hl]', stage).forEach(el => el.classList.toggle('on', el.dataset.hl.split(' ').includes(s)));
      $$('[data-st]', stage).forEach(el => el.classList.toggle('on', el.dataset.st === s));
      if (capEl && CAP[sid] && CAP[sid][state]) capEl.innerHTML = CAP[sid][state];
    };

    const stepIO = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        steps.forEach(s => s.classList.toggle('on', s === en.target));
        apply(Number(en.target.dataset.state));
      });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(s => stepIO.observe(s));
    apply(1);
  });

  /* ============================================================
     GADGETS — every card is themed by its data-skin (see gadgets.css)
     ============================================================ */

  /* replay a CSS class animation (remove, reflow, add) */
  const replay = (el, cls) => { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  /* a little burst of sparks from the centre of an element */
  const sparkAt = (el, n = 16) => {
    if (reduceMotion || !el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const colors = ['#F7B500', '#FFFFFF', '#00E5FF', '#FF3CAC', '#2EC4B6'];
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i');
      s.className = 'spark';
      s.style.left = (cx - 4) + 'px';
      s.style.top = (cy - 4) + 'px';
      s.style.background = colors[i % colors.length];
      const a = rand(0, Math.PI * 2), d = rand(40, 90);
      s.style.setProperty('--dx', (Math.cos(a) * d).toFixed(0) + 'px');
      s.style.setProperty('--dy', (Math.sin(a) * d).toFixed(0) + 'px');
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 1000);
    }
  };

  /* a dot that flies from one element to another (packet, injection and move demos) */
  const flyDot = (fromEl, toEl, color, done) => {
    if (!fromEl || !toEl) { done && done(); return; }
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const dot = document.createElement('i');
    dot.className = 'fly';
    dot.style.background = color;
    dot.style.color = color;
    const x0 = a.left + a.width / 2 - 6, y0 = a.top + a.height / 2 - 6;
    const x1 = b.left + b.width / 2 - 6, y1 = b.top + b.height / 2 - 6;
    dot.style.left = x0 + 'px';
    dot.style.top = y0 + 'px';
    document.body.appendChild(dot);
    const dur = reduceMotion ? 1 : 780;
    let fired = false;
    /* finish on the animation's end, or on a timer when the tab does not paint (background tabs) */
    const finish = () => { if (fired) return; fired = true; dot.remove(); done && done(); };
    const anim = dot.animate(
      [{ transform: 'translate(0, 0)', opacity: 1 }, { transform: `translate(${x1 - x0}px, ${y1 - y0}px)`, opacity: 1 }],
      { duration: dur, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }
    );
    anim.onfinish = finish;
    setTimeout(finish, dur + 100);
  };

  /* ---------- s3 · two parchment scrolls: automation or control ---------- */
  const SCROLL = {
    auto: { pct: 22, word: 'little', text: '<b>Template-driven</b> · Angular does most of the work. You write little TypeScript and let <code>ngModel</code> handle the binding.' },
    ctrl: { pct: 92, word: 'lots', text: '<b>Reactive</b> · the structure, validation and rules live in your TypeScript, where you can test them and change them at runtime.' },
  };
  $$('#scrolls .scroll').forEach(btn => btn.addEventListener('click', () => {
    const s = SCROLL[btn.dataset.m];
    $$('#scrolls .scroll').forEach(x => { const on = x === btn; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
    $('#scMeter').style.width = s.pct + '%';
    $('#scWord').textContent = s.word;
    $('#scOut').innerHTML = s.text;
    flash($('#scOut'));
  }));

  /* ---------- s5 · four gears: each one lights up its lines of code ---------- */
  const KC = {
    fm:  '<b>FormsModule</b> · import it in the component (or module) that holds the form, so the template-driven directives are available.',
    ngm: '<b>NgModel</b> · the directive behind <code>[(ngModel)]</code>. It creates a control for this input and keeps the input and <code>user.email</code> in sync, both ways.',
    ngf: '<b>NgForm</b> · Angular wraps every <code>&lt;form&gt;</code> in an NgForm object that keeps track of the controls inside it.',
    tv:  '<b>Template Variables</b> · <code>#email</code> gives an element a name you can use elsewhere in the template. Here it gives you the state of this input.',
  };
  const KEYS = ['fm', 'ngm', 'ngf', 'tv'];
  let kcTimer = null, kcStep = 0;
  const stopKcPlay = () => { clearTimeout(kcTimer); kcTimer = null; $('#kcPlay').textContent = '▶ Walk through all four'; };
  const paintKc = key => {
    $$('#kcGears .gear').forEach(g => g.classList.toggle('on', g.dataset.k === key));
    replay($(`#kcGears .gear[data-k="${key}"]`), 'turn');
    $$('#kcCode .ln').forEach(l => l.classList.toggle('on', l.dataset.k.split(' ').includes(key)));
    $('#kcOut').innerHTML = KC[key];
    flash($('#kcOut'));
  };
  $('#kcGears').addEventListener('click', e => {
    const g = e.target.closest('.gear');
    if (!g) return;
    stopKcPlay();
    paintKc(g.dataset.k);
  });
  $('#kcPlay').addEventListener('click', () => {
    if (kcTimer) { stopKcPlay(); return; }
    $('#kcPlay').textContent = '■ Stop';
    kcStep = 0;
    const tick = () => { paintKc(KEYS[kcStep % KEYS.length]); kcStep++; kcTimer = setTimeout(tick, 2200); };
    tick();
  });
  paintKc('fm');

  /* ---------- s6 · scrolly: the setup and the form object, live ---------- */
  const tdEmail = $('#tdEmail');
  let tdTouched = false;
  const paintTd = () => {
    $('#tdValue').textContent = tdEmail.value;
    const ok = tdEmail.checkValidity();
    const vEl = $('#tdValid');
    vEl.textContent = String(ok);
    vEl.className = ok ? 'tk-ok' : 'tk-bad';
    const tEl = $('#tdTouched');
    tEl.textContent = String(tdTouched);
    tEl.className = tdTouched ? 'tk-ok' : '';
  };
  tdEmail.addEventListener('input', paintTd);
  tdEmail.addEventListener('blur', () => { tdTouched = true; paintTd(); });
  $('#tdForm').addEventListener('submit', e => e.preventDefault());
  paintTd();

  /* ---------- s7 · annotated screenshot: hotspots ---------- */
  const HOT = {
    1: '<b>Binds &amp; tracks the form.</b> The &lt;form&gt; is wrapped in NgForm, which keeps track of every input inside it.',
    2: '<b>Two-Way Binding.</b> <code>[(ngModel)]</code> keeps the input and <code>credentials.email</code> in sync in both directions.',
    3: '<b>Tracks this input.</b> <code>#emailField</code> is a template variable: it reads the state of this one input (invalid, touched and so on).',
  };
  const paintHot = k => {
    $$('[data-hot]').forEach(b => b.classList.toggle('on', b.dataset.hot === k));
    $('#hotOut').innerHTML = HOT[k];
    replay($('#hotOut'), 'flash');
  };
  $$('[data-hot]').forEach(b => {
    b.addEventListener('click', () => paintHot(b.dataset.hot));
    b.addEventListener('mouseenter', () => paintHot(b.dataset.hot));
    b.addEventListener('focus', () => paintHot(b.dataset.hot));
  });
  paintHot('1');

  /* ---------- s8 · a live template-driven form: ngSubmit, errors, the envelope ---------- */
  const suForm = $('#suForm'), suName = $('#suName'), suEmail = $('#suEmail'), suLog = $('#suLog'), suEnv = $('#suEnv');
  const suTouched = { name: false, email: false };
  const suErr = () => {
    const n = suName.value.trim();
    const e = suEmail.value.trim();
    return {
      name: n ? null : { required: true },
      email: !e ? { required: true } : (EMAIL_RE.test(e) ? null : { email: true }),
    };
  };
  const paintSu = () => {
    const err = suErr();
    const field = (key, msgId, varName) => {
      const el = $('#' + msgId);
      const e = err[key];
      if (!suTouched[key]) { el.textContent = ''; el.className = 'fe'; return; }
      el.textContent = `${varName}.errors → ${fmtErr(e)}`;
      el.className = 'fe' + (e ? '' : ' ok');
    };
    field('name', 'suNameErr', 'name');
    field('email', 'suEmailErr', 'email');
    const invalid = !!(err.name || err.email);
    $('#suSubmit').disabled = invalid;
    $('#suState').textContent = `form.invalid → ${invalid}`;
  };
  const flyEnvelope = () => {
    if (reduceMotion || !suEnv.animate) return;
    suEnv.animate([
      { opacity: 0, transform: 'translate(-150px, 6px) rotate(-10deg)' },
      { opacity: 1, transform: 'translate(0, 0) rotate(0deg)', offset: .35 },
      { opacity: 1, transform: 'translate(0, -8px) rotate(0deg)', offset: .55 },
      { opacity: 0, transform: 'translate(170px, -80px) rotate(14deg)' },
    ], { duration: 1500, easing: 'ease-in-out' });
  };
  suName.addEventListener('input', paintSu);
  suEmail.addEventListener('input', paintSu);
  suName.addEventListener('blur', () => { suTouched.name = true; paintSu(); });
  suEmail.addEventListener('blur', () => { suTouched.email = true; paintSu(); });
  suForm.addEventListener('submit', e => {
    e.preventDefault();
    suTouched.name = true;
    suTouched.email = true;
    paintSu();
    const err = suErr();
    if (err.name || err.email) { replay(suForm, 'shake'); logTo(suLog, '<span class="warn">ngSubmit</span> blocked · the form is invalid'); return; }
    const value = { name: suName.value.trim(), email: suEmail.value.trim() };
    logTo(suLog, `<span class="tg">ngSubmit</span> handleSubmit(userForm) → <span class="ok">${esc(JSON.stringify(value))}</span>`);
    flyEnvelope();
  });
  paintSu();

  /* ---------- s9 · sort the cards: which approach fits? ---------- */
  const PICKS = [
    { q: 'A login form with two fields and no extra rules.', a: 'td', why: 'Simple and static: template-driven keeps the TypeScript short.' },
    { q: 'A contact form with a name and an email, both required.', a: 'td', why: 'Straightforward requirements: template-driven is ideal.' },
    { q: 'An order form where the user adds as many items as they want.', a: 'rf', why: 'You do not know how many inputs are needed ahead of time: a FormArray (reactive).' },
    { q: 'Validation rules that change at runtime, depending on earlier answers.', a: 'rf', why: 'Dynamic logic belongs in TypeScript: reactive forms.' },
  ];
  const pickList = $('#pickList');
  let pickRight = 0;
  pickList.innerHTML = PICKS.map((p, i) => `
    <div class="pick-q" data-i="${i}">
      <p>${esc(p.q)}</p>
      <div class="row">
        <button class="btn sm" data-a="td">Template-driven</button>
        <button class="btn sm" data-a="rf">Reactive</button>
      </div>
      <div class="note"></div>
    </div>`).join('');
  pickList.addEventListener('click', e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const card = b.closest('.pick-q');
    if (card.dataset.done) return;
    card.dataset.done = '1';
    card.classList.add('done');
    const p = PICKS[Number(card.dataset.i)];
    const ok = b.dataset.a === p.a;
    if (ok) pickRight++;
    $$('[data-a]', card).forEach(x => { x.disabled = true; });
    b.classList.add('on');
    const note = card.querySelector('.note');
    note.className = 'note ' + (ok ? 'ok' : 'bad');
    note.textContent = (ok ? '✓ Right. ' : '✗ Not quite. ') + p.why;
    if (ok) sparkAt(card, 12); else replay(card, 'shake');
    $('#pickScore').textContent = pickRight;
  });

  /* ---------- s11 · the form model as a tree (build it, or click a node) ---------- */
  const TREE = {
    grp: 'A fixed group of controls. Its status depends on all of its children (see the squad further down).',
    ctl: 'One single field. It holds its value and its validation status.',
    arr: 'A dynamic list of controls. You can add or remove items while the app runs.',
  };
  $('#treeRoot').addEventListener('click', e => {
    const t = e.target.closest('.tn');
    if (!t) return;
    $$('#treeRoot .tn').forEach(x => x.classList.toggle('on', x === t));
    $('#treeOut').innerHTML = `<b>${esc(t.dataset.name)}</b> · ${esc(TREE[t.dataset.kind])}`;
    flash($('#treeOut'));
  });
  $('#treeBuild').addEventListener('click', () => {
    $$('#treeRoot li').forEach((li, i) => {
      li.classList.remove('pop');
      void li.offsetWidth;
      li.style.animationDelay = (i * 0.14).toFixed(2) + 's';
      li.classList.add('pop');
    });
  });

  /* ---------- s12 · scrolly: code to template, with live valueChanges ---------- */
  const rfName = $('#rfName'), rfLog = $('#rfLog');
  rfName.addEventListener('input', () => {
    logTo(rfLog, `<span class="tg">valueChanges</span> → "${esc(rfName.value)}"`);
  });

  /* ---------- s13 · a live FormControl: LEDs, status and flags ---------- */
  const fcIn = $('#fcIn');
  const fc = { dirty: false, touched: false, disabled: false };
  const FLAG = { dirty: () => fc.dirty, pristine: () => !fc.dirty, touched: () => fc.touched, untouched: () => !fc.touched };
  let fcLast = '';
  const paintFc = () => {
    const v = fcIn.value;
    const status = fc.disabled ? 'DISABLED' : (v.length ? 'VALID' : 'INVALID');
    const big = $('#fcBig');
    big.textContent = status;
    big.className = 'status-big ' + status.toLowerCase();
    if (status !== fcLast) { replay(big, 'glitch'); fcLast = status; }
    $('#fcLeds').dataset.s = status;
    $$('#fcLeds i').forEach((led, i) => led.classList.toggle('on', !fc.disabled && i < Math.min(5, v.length)));
    $$('#fcFlags .chip').forEach(c => c.classList.toggle('on', FLAG[c.dataset.f]()));
    $('#fcVal').textContent = v;
    $('#fcStatus').textContent = status;
  };
  fcIn.addEventListener('input', () => { fc.dirty = true; paintFc(); });
  fcIn.addEventListener('blur', () => { fc.touched = true; paintFc(); });
  $('#fcReset').addEventListener('click', () => { fcIn.value = ''; fc.dirty = false; fc.touched = false; paintFc(); });
  $('#fcTouch').addEventListener('click', () => { fc.touched = true; paintFc(); });
  $('#fcToggle').addEventListener('click', e => {
    fc.disabled = !fc.disabled;
    fcIn.disabled = fc.disabled;
    e.currentTarget.textContent = fc.disabled ? 'enable()' : 'disable()';
    paintFc();
  });
  paintFc();

  /* ---------- s14 · the squad: dog tags for a FormGroup of three controls ---------- */
  const sqVals = { firstName: '', lastName: '', email: '' };
  const SQ_ID = { firstName: 'sqFirst', lastName: 'sqLast', email: 'sqEmail' };
  const sqValid = k => (k === 'email' ? EMAIL_RE.test(sqVals[k]) : sqVals[k].length > 0);
  const paintSq = () => {
    const invalid = Object.keys(sqVals).filter(k => !sqValid(k));
    Object.keys(sqVals).forEach(k => {
      const el = $('#' + SQ_ID[k]);
      const ok = sqValid(k);
      if (ok !== el.classList.contains('ok')) {
        el.classList.toggle('ok', ok);
        el.classList.toggle('bad', !ok);
        if (ok) sparkAt(el.querySelector('.lamp'), 8);
      }
    });
    const stamp = $('#sqStamp');
    const allOk = invalid.length === 0;
    const label = allOk ? 'Mission ready' : 'Squad incomplete';
    if (stamp.textContent !== label) { stamp.textContent = label; replay(stamp, 'slam'); }
    stamp.className = 'stamp ' + (allOk ? 'good' : '');
    $('#sqCount').textContent = `${3 - invalid.length} / 3 ready`;
    const banner = $('#sqBanner');
    banner.className = 'note ' + (invalid.length ? 'bad' : 'ok');
    banner.textContent = invalid.length
      ? `group.status → INVALID · ${invalid.join(', ')} ${invalid.length > 1 ? 'are' : 'is'} not valid yet`
      : 'group.status → VALID · the whole squad is ready';
    $('#sqJson').textContent = JSON.stringify(sqVals, null, 2);
  };
  $('#squad').addEventListener('input', e => {
    const k = e.target.dataset.sq;
    if (!k) return;
    sqVals[k] = e.target.value;
    paintSq();
  });
  paintSq();

  /* ---------- s15 · the vault: group-level validator, passwords must match ---------- */
  const pwA = $('#pwA'), pwB = $('#pwB'), pwBanner = $('#pwBanner'), vault = $('#vault');
  let vaultState = 'locked', pwPrevCls = '';
  const paintPw = () => {
    const p = pwA.value, c = pwB.value;
    let next, text, cls;
    if (!p && !c) { next = 'locked'; text = 'group.errors → null · nothing typed yet'; cls = ''; }
    else if (p !== c) { next = 'locked'; text = 'group.errors → { passwordMismatch: true }'; cls = 'bad'; }
    else { next = 'open'; text = 'group.errors → null · the passwords match'; cls = 'ok'; }
    pwBanner.className = 'note ' + cls;
    pwBanner.textContent = text;
    if (cls === 'bad' && pwPrevCls !== 'bad') replay(vault, 'shake');
    pwPrevCls = cls;
    if (next !== vaultState) {
      vaultState = next;
      vault.dataset.state = next;
      if (next === 'open') sparkAt(vault, 22);
    }
  };
  pwA.addEventListener('input', paintPw);
  pwB.addEventListener('input', paintPw);
  paintPw();

  /* ---------- s16 · a FormArray you can grow and shrink: supply crates ---------- */
  const FA = {
    phone: { key: 'phones', items: [''], ph: 'phone number' },
    shop:  { key: 'items', items: ['Keyboard', 'Mouse'], ph: 'item' },
  };
  let faMode = 'phone';
  const faRows = $('#faRows');
  const paintFaJson = () => {
    const m = FA[faMode];
    $('#faJson').textContent = JSON.stringify({ [m.key]: m.items }, null, 2);
    $('#faCount').textContent = `${m.items.length} control${m.items.length === 1 ? '' : 's'} in the FormArray`;
  };
  const renderFa = fresh => {
    const m = FA[faMode];
    faRows.innerHTML = m.items.map((v, i) => `
      <div class="pl-row${fresh && i === m.items.length - 1 ? ' fresh' : ''}">
        <span class="crate" aria-hidden="true"></span>
        <input class="field" data-i="${i}" value="${esc(v)}" placeholder="${m.ph}" autocomplete="off" aria-label="${m.ph} ${i + 1}">
        <button class="btn sm" data-rm="${i}" aria-label="Remove">✕</button>
      </div>`).join('');
    paintFaJson();
  };
  faRows.addEventListener('input', e => {
    const i = e.target.dataset.i;
    if (i === undefined) return;
    FA[faMode].items[Number(i)] = e.target.value;
    paintFaJson();
  });
  faRows.addEventListener('click', e => {
    const b = e.target.closest('[data-rm]');
    if (!b) return;
    FA[faMode].items.splice(Number(b.dataset.rm), 1);
    renderFa(false);
  });
  $('#faAdd').addEventListener('click', () => { FA[faMode].items.push(''); renderFa(true); });
  $('#faMode').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (!c) return;
    faMode = c.dataset.mode;
    $$('#faMode .chip').forEach(x => x.classList.toggle('on', x === c));
    renderFa(false);
  });
  renderFa(false);

  /* ---------- s17 · FormArray API as a stack of controls ---------- */
  const skills = [];
  const SKILL_NAMES = ['Angular', 'TypeScript', 'RxJS', '.NET', 'SQL'];
  let skillN = 0, stackBusy = false;
  const paintSk = freshIdx => {
    $('#faStack').innerHTML = skills.length
      ? skills.map((s, i) => `<div class="stk-box${i === freshIdx ? ' drop' : ''}"><b>${i}</b><span>${esc(s)}</span></div>`).join('')
      : '<span class="stk-empty">no controls yet</span>';
  };
  const faLog = $('#faLog');
  $('#faPush').addEventListener('click', () => {
    if (stackBusy) return;
    const name = SKILL_NAMES[skillN++ % SKILL_NAMES.length];
    skills.push(name);
    paintSk(skills.length - 1);
    logTo(faLog, `<span class="tg">push</span>(new FormControl('${esc(name)}')) → controls.length = ${skills.length}`);
  });
  $('#faRemove').addEventListener('click', () => {
    if (stackBusy) return;
    if (!skills.length) { logTo(faLog, '<span class="warn">removeAt</span>(…) → nothing to remove'); return; }
    const i = skills.length - 1;
    const top = $('#faStack .stk-box:last-child');
    stackBusy = true;
    if (top) top.classList.add('out');
    setTimeout(() => {
      const [gone] = skills.splice(i, 1);
      paintSk(-1);
      logTo(faLog, `<span class="tg">removeAt</span>(${i}) → removed "${esc(gone)}"`);
      stackBusy = false;
    }, reduceMotion ? 0 : 340);
  });
  $('#faAt').addEventListener('click', () => {
    if (!skills.length) { logTo(faLog, '<span class="warn">at(0).value</span> → undefined (the array is empty)'); return; }
    const first = $('#faStack .stk-box:first-child');
    if (first) { first.classList.add('ping'); setTimeout(() => first.classList.remove('ping'), 900); }
    logTo(faLog, `<span class="tg">at(0).value</span> → <span class="ok">"${esc(skills[0])}"</span>`);
  });
  $('#faLen').addEventListener('click', () => {
    replay($('#faStack'), 'bump-soft');
    logTo(faLog, `<span class="tg">controls.length</span> → ${skills.length}`);
  });
  paintSk(-1);

  /* ---------- s19 · the case file: each validator is a clue that gets stamped ---------- */
  const vlInput = $('#vlInput');
  const VL = [
    { k: 'required', label: 'Validators.required', test: v => v.length > 0, err: () => ({ required: true }) },
    { k: 'min', label: 'Validators.minLength(5)', test: v => v.length === 0 || v.length >= 5, err: v => ({ minlength: { requiredLength: 5, actualLength: v.length } }) },
    { k: 'email', label: 'Validators.email', test: v => v.length === 0 || EMAIL_RE.test(v), err: () => ({ email: true }) },
    { k: 'pattern', label: 'Validators.pattern(/^[A-Z]/)', test: v => v.length === 0 || /^[A-Z]/.test(v), err: v => ({ pattern: { requiredPattern: '^[A-Z]', actualValue: v } }) },
  ];
  const vlOn = { required: true, min: false, email: false, pattern: false };
  const vlPrev = {};
  const paintVl = () => {
    const v = vlInput.value;
    const errors = {};
    $('#vlRows').innerHTML = VL.map(x => {
      const pass = x.test(v);
      const active = vlOn[x.k];
      const errKey = Object.keys(x.err(v))[0];
      if (active && !pass) errors[errKey] = x.err(v)[errKey];
      const cls = !active ? 'off' : (pass ? 'pass' : 'fail');
      const detail = !active ? 'off' : (pass ? 'null' : errKey);
      const stampTxt = !active ? 'off' : (pass ? 'Cleared' : 'Rejected');
      const slam = vlPrev[x.k] !== cls ? ' slam' : '';
      vlPrev[x.k] = cls;
      return `<div class="vl-row ${cls}"><span class="ico">${!active ? '–' : (pass ? '✓' : '✗')}</span><span class="vl-name">${x.label}</span><small>${detail}</small><span class="stamp ${pass && active ? 'good' : ''}${slam}">${stampTxt}</span></div>`;
    }).join('');
    const invalid = Object.keys(errors).length > 0;
    const verdict = $('#vlVerdict');
    verdict.textContent = `control.status → ${invalid ? 'INVALID' : 'VALID'}`;
    verdict.className = 'note ' + (invalid ? 'bad' : 'ok');
    $('#vlErrs').textContent = invalid ? JSON.stringify(errors, null, 2) : 'null';
  };
  $('#vlChips').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (!c) return;
    vlOn[c.dataset.k] = !vlOn[c.dataset.k];
    c.classList.toggle('on', vlOn[c.dataset.k]);
    paintVl();
  });
  vlInput.addEventListener('input', paintVl);
  paintVl();

  /* ---------- s20 · the bouncer: a custom forbiddenNameValidator ---------- */
  const fnIn = $('#fnIn'), fnClub = $('#fnClub'), fnNeon = $('#fnNeon'), fnStamp = $('#fnStamp');
  let fnWord = 'admin', fnForbidden = false;
  const paintFn = () => {
    const forbidden = new RegExp(fnWord).test(fnIn.value);
    const errors = forbidden ? { forbiddenName: { value: fnIn.value } } : null;
    $('#fnOut').textContent = errors ? JSON.stringify(errors) : 'null';
    const st = $('#fnStatus');
    st.textContent = forbidden ? 'INVALID' : 'VALID';
    st.className = 'pill ' + (forbidden ? 'red' : 'blue');
    const state = !fnIn.value.trim() ? 'idle' : (forbidden ? 'no' : 'in');
    fnClub.dataset.state = state;
    fnNeon.textContent = state === 'in' ? 'WELCOME' : (state === 'no' ? 'NO ENTRY' : 'WHO GOES THERE?');
    if (forbidden && !fnForbidden) { replay(fnClub, 'shake'); replay(fnStamp, 'slam'); }
    fnForbidden = forbidden;
    fnStamp.hidden = !forbidden;
    $('#fnName').textContent = fnIn.value.trim() || '—';
    $('#fnCode').innerHTML =
      `<span class="tk-kw">export function</span> forbiddenNameValidator(control: AbstractControl) {\n` +
      `  <span class="tk-kw">const</span> isForbidden = <span class="tk-str">/${esc(fnWord)}/</span>.test(control.value);\n` +
      `  <span class="tk-kw">return</span> isForbidden ? { forbiddenName: { value: control.value } } : null;\n}`;
  };
  $('#fnChips').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (!c) return;
    fnWord = c.dataset.word;
    $$('#fnChips .chip').forEach(x => x.classList.toggle('on', x === c));
    paintFn();
  });
  fnIn.addEventListener('input', paintFn);
  paintFn();

  /* ---------- lab 1 · bug hunt: match each broken field with the validator that catches it ---------- */
  const BUGS = {
    name:     { v: 'required', fix: 'Ada' },
    username: { v: 'minlength', fix: 'ada_king' },
    email:    { v: 'email', fix: 'ada@mail.com' },
    code:     { v: 'pattern', fix: 'Hello' },
  };
  const VNAME = { required: 'Validators.required', minlength: 'Validators.minLength(5)', email: 'Validators.email', pattern: 'Validators.pattern(/^[A-Z]/)', maxlength: 'Validators.maxLength(8)' };
  const bhCards = $$('#bhGrid .bh-card');
  bhCards.forEach(c => { c.dataset.orig = c.querySelector('.bh-v').textContent; });
  let bhPick = null, bhCaught = 0, bhWrong = 0;
  const bhMsg = (html, cls) => { const m = $('#bhMsg'); m.className = 'note ' + (cls || ''); m.innerHTML = html; };
  $('#bhTools').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (!c) return;
    bhPick = c.dataset.v;
    $$('#bhTools .chip').forEach(x => x.classList.toggle('on', x === c));
    bhMsg(`Now click the field that <b>${VNAME[bhPick]}</b> should catch.`, 'warn');
  });
  $('#bhGrid').addEventListener('click', e => {
    const card = e.target.closest('.bh-card');
    if (!card || card.classList.contains('caught')) return;
    if (!bhPick) { replay(card, 'shake'); bhMsg('Pick a validator from the toolbox first.', 'warn'); return; }
    const bug = BUGS[card.dataset.id];
    if (bhPick !== bug.v) {
      bhWrong++;
      $('#bhTries').textContent = `wrong guesses: ${bhWrong}`;
      replay(card, 'shake');
      bhMsg(`No: <b>${VNAME[bhPick]}</b> does not catch this bug. Try another validator.`, 'bad');
      return;
    }
    card.classList.add('caught');
    card.querySelector('.bh-v').textContent = `"${bug.fix}"`;
    const st = card.querySelector('.stamp');
    st.hidden = false;
    replay(st, 'slam');
    sparkAt(card, 14);
    bhCaught++;
    $('#bhScore').textContent = `${bhCaught} / ${bhCards.length} caught`;
    bhPick = null;
    $$('#bhTools .chip').forEach(x => x.classList.remove('on'));
    if (bhCaught === bhCards.length) { confettiBurst(70); bhMsg('All bugs caught. Every failing check has its validator.', 'ok'); }
    else bhMsg(`Caught: ${VNAME[bug.v]} fixed it. ${bhCards.length - bhCaught} to go.`, 'ok');
  });
  $('#bhReset').addEventListener('click', () => {
    bhCaught = 0; bhWrong = 0; bhPick = null;
    bhCards.forEach(c => { c.classList.remove('caught'); c.querySelector('.stamp').hidden = true; c.querySelector('.bh-v').textContent = c.dataset.orig; });
    $$('#bhTools .chip').forEach(x => x.classList.remove('on'));
    $('#bhScore').textContent = `0 / ${bhCards.length} caught`;
    $('#bhTries').textContent = 'wrong guesses: 0';
    bhMsg('Pick a validator, then a field.');
  });

  /* ---------- s22 · a blueprint you can stamp again and again ---------- */
  const bpLabel = $('#bpLabel'), bpGrid = $('#bpGrid');
  let bpN = 0;
  const bpPaintLabels = () => $$('.bp-lbl', bpGrid).forEach(el => { el.textContent = bpLabel.value.trim() || 'Name'; });
  $('#bpStamp').addEventListener('click', () => {
    if (bpN >= 9) return;
    bpN++;
    const d = document.createElement('div');
    d.className = 'bp-copy';
    d.innerHTML = `<small>instance #${bpN}</small><b class="bp-lbl">${esc(bpLabel.value.trim() || 'Name')}</b><i></i>`;
    bpGrid.appendChild(d);
    sparkAt(d, 8);
  });
  $('#bpClear').addEventListener('click', () => { bpN = 0; bpGrid.innerHTML = ''; });
  bpLabel.addEventListener('input', bpPaintLabels);

  /* ---------- s23 · singleton: one counter, or one per component ---------- */
  let sgMode = 'root';
  let sgShared = 0, sgA = 0, sgB = 0;
  const sgLog = $('#sgLog');
  const ringStage = $('#ringStage');
  const paintSg = () => {
    const shared = sgMode === 'root';
    ringStage.classList.toggle('split', !shared);
    $('#sgA').textContent = shared ? sgShared : sgA;
    $('#sgB').textContent = shared ? sgShared : sgB;
    $('#sgS').textContent = shared ? sgShared : '2';
    $('#sgNote').textContent = shared ? 'one instance · shared by everyone' : 'one instance per component';
    $('#sgCode').innerHTML = shared
      ? `<span class="tk-com">// counter.service.ts</span>\n<span class="tk-attr">@Injectable</span>({ <span class="tk-kw">providedIn</span>: <span class="tk-str">'root'</span> })\n<span class="tk-kw">export class</span> CounterService { count = 0; }`
      : `<span class="tk-com">// in component A and in component B</span>\n<span class="tk-attr">@Component</span>({\n  <span class="tk-kw">providers</span>: [CounterService]   <span class="tk-com">// a new instance for each one</span>\n})`;
    $$('#sgMode .chip').forEach(c => c.classList.toggle('on', c.dataset.m === sgMode));
  };
  $('#sgMode').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (!c) return;
    sgMode = c.dataset.m;
    logTo(sgLog, sgMode === 'root'
      ? '<span class="tg">providedIn: \'root\'</span> → Angular creates one CounterService for the whole app'
      : '<span class="warn">providers: [CounterService]</span> → each component gets its own copy');
    paintSg();
  });
  $$('[data-who]').forEach(btn => btn.addEventListener('click', () => {
    const who = btn.dataset.who;
    const comp = btn.closest('.sg-comp');
    if (sgMode === 'root') {
      sgShared++;
      flyDot(comp, $('#sgCore'), '#F5C542', () => { bump($('#sgS')); sparkAt($('#sgCore'), 8); });
      bump(who === 'A' ? $('#sgA') : $('#sgB'));
    } else if (who === 'A') { sgA++; flyDot(comp, comp.querySelector('.mini'), '#8A6FFF'); bump($('#sgA')); }
    else { sgB++; flyDot(comp, comp.querySelector('.mini'), '#8A6FFF'); bump($('#sgB')); }
    logTo(sgLog, `<span class="tg">component ${who}</span> +1 → ${sgMode === 'root' ? 'shared count = ' + sgShared : 'its own count = ' + (who === 'A' ? sgA : sgB)}`);
    paintSg();
  }));
  paintSg();

  /* ---------- s24 · the shared service: a packet travels A → service → B ---------- */
  let netVal = 0, netBusy = false;
  const nodeA = $('#pkA'), nodeS = $('#pkS'), nodeB = $('#pkB');
  $('#pkWrite').addEventListener('click', () => {
    if (netBusy) return;
    netBusy = true;
    logTo($('#pkLog'), '<span class="tg">A</span> state.set(' + (netVal + 1) + ') · the service is updated');
    flyDot(nodeA, nodeS, '#F5C542', () => {
      netVal++;
      $('#pkVal').textContent = netVal;
      bump($('#pkVal'));
      sparkAt(nodeS, 8);
      flyDot(nodeS, nodeB, '#8A6FFF', () => {
        $('#pkBVal').textContent = netVal;
        bump($('#pkBVal'));
        replay(nodeB, 'bump-soft');
        logTo($('#pkLog'), '<span class="ok">B</span> observes the change → ' + netVal);
        netBusy = false;
      });
    });
  });

  /* ---------- s25 · who creates the dependency? (the car on the belt) ---------- */
  const diSwitch = $('#diSwitch');
  const diStage = $('#diStage');
  const paintDi = () => {
    const on = diSwitch.checked;
    diStage.dataset.mode = on ? 'inj' : 'manual';
    $('#diSlot').textContent = on ? 'engine = injected' : 'engine = new GasEngine()';
    $('#diCode').innerHTML = on
      ? `<span class="tk-kw">class</span> Car {\n  <span class="tk-kw">constructor</span>(<span class="tk-kw">private</span> engine: Engine) {}   <span class="tk-com">// received from outside</span>\n}`
      : `<span class="tk-kw">class</span> Car {\n  engine = <span class="tk-kw">new</span> GasEngine();   <span class="tk-com">// created by the car itself</span>\n}`;
    $('#diOut').innerHTML = on
      ? '<b>Injected.</b> The Car only asks for an Engine. Someone else creates it and passes it in, so the Car never knows which one it has.'
      : '<b>Manual.</b> The Car creates a GasEngine itself, so it is tied to that exact class.';
    flash($('#diOut'));
  };
  diSwitch.addEventListener('change', paintDi);
  paintDi();

  /* ---------- s26 · the car and the engine: hard-coded or injected ---------- */
  let carMode = 'nodi';
  let carEngine = 'GasEngine';
  const carLog = $('#carLog');
  const paintCar = pop => {
    $('#car').dataset.mode = carMode;
    $('#engSlot').textContent = carEngine;
    if (pop) { replay($('#engSlot'), 'pop'); replay($('#car'), 'vroom'); replay($('#carPuffs'), 'go'); }
    $$('#carMode .chip').forEach(c => c.classList.toggle('on', c.dataset.m === carMode));
    if (carMode === 'nodi') {
      $('#carCode').innerHTML = `<span class="tk-kw">class</span> Car {\n  engine = <span class="tk-kw">new</span> ${carEngine}();   <span class="tk-com">// hard-coded</span>\n}`;
      $('#carNote').textContent = 'The Car builds its own engine. Changing the engine means editing the Car class itself.';
    } else {
      $('#carCode').innerHTML = `<span class="tk-kw">class</span> Car {\n  <span class="tk-kw">constructor</span>(<span class="tk-kw">private</span> engine: Engine) {}\n}`;
      $('#carNote').textContent = 'The Car only knows the Engine type. The assembler decides which engine it gets, and the Car stays the same.';
    }
  };
  const swapEngine = name => {
    carEngine = name;
    if (carMode === 'nodi') logTo(carLog, `<span class="bad">✗</span> the Car had to be rewritten: <b>engine = new ${name}()</b>`);
    else logTo(carLog, `<span class="ok">✓</span> assembler: <b>new Car(new ${name}())</b> · the Car class is untouched`);
    paintCar(true);
  };
  $('#swapGas').addEventListener('click', () => swapEngine('GasEngine'));
  $('#swapElec').addEventListener('click', () => swapEngine('ElectricEngine'));
  $('#carMode').addEventListener('click', e => {
    const c = e.target.closest('.chip');
    if (!c) return;
    carMode = c.dataset.m;
    logTo(carLog, carMode === 'nodi' ? '<span class="warn">mode: no DI</span> · the Car creates its engine' : '<span class="tg">mode: DI</span> · the engine is passed in');
    paintCar(false);
  });
  paintCar(false);

  /* ---------- s28 · the root injector hands the same instance to every consumer ---------- */
  const hubCore = $('#hubCore');
  const hubUses = [0, 0, 0];
  $('#hubSend').addEventListener('click', () => {
    $$('.hub-node').forEach((node, i) => {
      setTimeout(() => flyDot(hubCore, node, '#2EC4B6', () => {
        hubUses[i]++;
        node.querySelector('small').textContent = `uses it ×${hubUses[i]}`;
        replay(node, 'bump-soft');
      }), reduceMotion ? 0 : i * 180);
    });
  });

  /* ---------- s29 · call the service: the call stack lights up, then the message is typed ---------- */
  const TS_MSG = 'Hello from Test Service!';
  const tsFrames = $$('#tsFrames .frame');
  let tsBusy = false;
  $('#tsCall').addEventListener('click', () => {
    if (tsBusy) return;
    tsBusy = true;
    const el = $('#tsMsg');
    el.textContent = '';
    tsFrames.forEach(f => f.classList.remove('on', 'done'));
    logTo($('#tsLog'), '<span class="tg">component</span> testService.getHelloMessage()');
    let f = 0;
    const typeIt = () => {
      el.classList.add('caret');
      let i = 0;
      const step = () => {
        el.textContent = TS_MSG.slice(0, ++i);
        if (i < TS_MSG.length) { setTimeout(step, reduceMotion ? 0 : 35); return; }
        el.classList.remove('caret');
        tsBusy = false;
        logTo($('#tsLog'), `<span class="ok">service</span> return '${esc(TS_MSG)}'`);
      };
      step();
    };
    const lightUp = () => {
      if (f > 0) { tsFrames[f - 1].classList.remove('on'); tsFrames[f - 1].classList.add('done'); }
      if (f < tsFrames.length) { tsFrames[f].classList.add('on'); f++; setTimeout(lightUp, reduceMotion ? 0 : 420); return; }
      typeIt();
    };
    lightUp();
  });

  /* ---------- s30 · refactor: the crane lifts responsibilities into a service ---------- */
  const rfComp = $('#rfComp'), rfSvc = $('#rfSvc'), rfLog2 = $('#rfLog2');
  const countRf = () => {
    const c = $$('.rf-block', rfComp).length, s = $$('.rf-block', rfSvc).length;
    $('#rfCompN').textContent = c;
    $('#rfSvcN').textContent = s;
    $('#rfEmptyC').hidden = c > 0;
    $('#rfEmptyS').hidden = s > 0;
  };
  const moveRf = (block, toSvc) => {
    const from = block.getBoundingClientRect();
    (toSvc ? rfSvc : rfComp).appendChild(block);
    $('.rf-move', block).textContent = toSvc ? '← back' : 'Move to service →';
    const to = block.getBoundingClientRect();
    if (!reduceMotion) {
      const dx = from.left - to.left, dy = from.top - to.top;
      block.animate([
        { transform: `translate(${dx}px, ${dy}px)` },
        { transform: `translate(${dx}px, ${dy - 34}px)`, offset: .3 },
        { transform: 'translate(0px, -34px)', offset: .7 },
        { transform: 'none' },
      ], { duration: 850, easing: 'cubic-bezier(.3,.6,.3,1)' });
      replay($('.crane-bar'), 'bump-soft');
    }
    countRf();
    const label = block.dataset.r;
    logTo(rfLog2, toSvc
      ? `<span class="ok">${esc(label)}</span> moved into the service`
      : `<span class="warn">${esc(label)}</span> back in the component`);
  };
  rfComp.addEventListener('click', e => { const b = e.target.closest('.rf-move'); if (b) moveRf(b.closest('.rf-block'), true); });
  rfSvc.addEventListener('click', e => { const b = e.target.closest('.rf-move'); if (b) moveRf(b.closest('.rf-block'), false); });
  $('#rfReset').addEventListener('click', () => { $$('.rf-block', rfSvc).forEach(b => moveRf(b, false)); });
  countRf();

  /* ---------- s32 · built-in services: the toolbox drawers and the CLI ---------- */
  const BS = {
    http: { t: 'Making HTTP requests to backend APIs.', c: "this.http.get<Product[]>('/api/products');" },
    form: { t: 'Creating complex reactive forms easily.', c: "this.form = this.fb.group({ name: [''], email: [''] });" },
    loc:  { t: "Interacting with the browser's URL.", c: 'this.location.back();' },
    ren:  { t: 'Manipulating DOM elements safely.', c: "this.renderer.addClass(element, 'highlight');" },
    cdr:  { t: "Explicit, manual control over Angular's Change Detection cycle for a specific component.", c: 'this.cdr.detectChanges();' },
  };
  $('#bsChips').addEventListener('click', e => {
    const c = e.target.closest('.drawer');
    if (!c) return;
    $$('#bsChips .drawer').forEach(x => x.classList.toggle('on', x === c));
    const d = BS[c.dataset.s];
    $('#bsOut').innerHTML = `<b>${esc(c.textContent)}</b> · ${esc(d.t)}`;
    $('#bsCode').textContent = d.c;
    flash($('#bsOut'));
  });
  const cliName = $('#cliName'), cliOut = $('#cliOut');
  let cliTimers = [];
  const runCli = () => {
    const n = (cliName.value.trim() || 'user').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'user';
    cliTimers.forEach(clearTimeout);
    cliOut.innerHTML = '';
    const lines = [
      '<span class="tg">Generating service…</span>',
      `<span class="ok">CREATE src/app/${esc(n)}.service.spec.ts</span>`,
      `<span class="ok">CREATE src/app/${esc(n)}.service.ts</span>`,
    ];
    cliTimers = lines.map((html, i) => setTimeout(() => logTo(cliOut, html), reduceMotion ? 0 : i * 380));
  };
  $('#cliRun').addEventListener('click', runCli);
  cliName.addEventListener('keydown', e => { if (e.key === 'Enter') runCli(); });
  runCli();

  /* ---------- s33 · lifespan: the balance scale ---------- */
  const lfNav = $('#lfNav'), scale = $('#scale');
  let lfLocal = 0, lfShared = 0, lfAway = false;
  const paintLf = () => {
    scale.dataset.away = lfAway ? '1' : '0';
    $('#lfLocal').textContent = lfAway ? '—' : lfLocal;
    $('#lfShared').textContent = lfShared;
    lfNav.textContent = lfAway ? 'Navigate back' : 'Navigate away';
    $('#lfInc').disabled = lfAway;
  };
  $('#lfInc').addEventListener('click', () => {
    lfLocal++;
    lfShared++;
    bump($('#lfLocal'));
    bump($('#lfShared'));
    logTo($('#lfLog'), `+1 · component count ${lfLocal}, service count ${lfShared}`);
    paintLf();
  });
  lfNav.addEventListener('click', () => {
    lfAway = !lfAway;
    if (lfAway) logTo($('#lfLog'), '<span class="warn">component destroyed</span> · its local state is gone');
    else { lfLocal = 0; logTo($('#lfLog'), `<span class="ok">component created again</span> · count = 0, but the service still has ${lfShared}`); }
    paintLf();
  });
  paintLf();

  /* ---------- lab 2 · assemble the service, line by line ---------- */
  const AS = [
    "import { Injectable } from '@angular/core';",
    "@Injectable({ providedIn: 'root' })",
    'export class CounterService {',
    '  count = 0;',
    '}',
  ];
  const AS_HINT = [
    'Start with the import.',
    'Next, the decorator that makes the class a service.',
    'Then open the class.',
    'Put the state inside the class.',
    'Close the class last.',
  ];
  const asParts = $('#asParts'), asCode = $('#asCode'), asMsg = $('#asMsg');
  let asNext = 0;
  const asRender = () => {
    const order = AS.map((_, i) => i).sort(() => Math.random() - 0.5);
    asParts.innerHTML = order.map(i => `<button class="as-part" data-i="${i}">${esc(AS[i])}</button>`).join('');
    asCode.innerHTML = '';
    asNext = 0;
    $('#asCount').textContent = `0 / ${AS.length} parts`;
    asMsg.className = 'note';
    asMsg.textContent = 'Click the first line the file needs.';
  };
  asParts.addEventListener('click', e => {
    const b = e.target.closest('.as-part');
    if (!b || b.disabled) return;
    const i = Number(b.dataset.i);
    if (i !== asNext) {
      replay(b, 'shake');
      asMsg.className = 'note bad';
      asMsg.textContent = '✗ Not yet. ' + AS_HINT[asNext];
      return;
    }
    b.disabled = true;
    asNext++;
    const d = document.createElement('div');
    d.className = 'as-line';
    d.textContent = AS[i];
    asCode.appendChild(d);
    $('#asCount').textContent = `${asNext} / ${AS.length} parts`;
    if (asNext === AS.length) {
      asMsg.className = 'note ok';
      asMsg.textContent = '✓ Service assembled. Angular will create one CounterService for the whole app.';
      sparkAt(asCode, 24);
    } else {
      asMsg.className = 'note warn';
      asMsg.textContent = '✓ Good. ' + AS_HINT[asNext];
    }
  });
  $('#asReset').addEventListener('click', asRender);
  asRender();

  /* ---------- quizzes: every [data-quiz] block ---------- */
  $$('[data-quiz]').forEach(quiz => {
    const qs = $$('[data-q]', quiz);
    const scoreEl = $('.qs', quiz);
    const barEl = $('.bar-track i', quiz);
    let score = 0, answered = 0;
    const paint = () => {
      scoreEl.textContent = score;
      barEl.style.width = (answered ? (score / qs.length) * 100 : 0) + '%';
    };
    qs.forEach(q => {
      const opts = $$('.opt', q);
      const fb = $('.qfb', q);
      opts.forEach(o => o.addEventListener('click', () => {
        if (q.dataset.done) return;
        q.dataset.done = '1';
        answered++;
        if (o.hasAttribute('data-ok')) {
          o.classList.add('ok');
          score++;
          fb.className = 'qfb ok';
          fb.textContent = '✓ Correct. ' + (o.dataset.exp || '');
        } else {
          o.classList.add('bad');
          const right = opts.find(x => x.hasAttribute('data-ok'));
          if (right) right.classList.add('ok');
          fb.className = 'qfb bad';
          fb.textContent = '✗ Not quite. ' + (o.dataset.exp || '');
        }
        opts.forEach(x => { x.disabled = true; });
        if (answered === qs.length && score === qs.length) confettiBurst(60);
        paint();
      }));
    });
    $('.reset', quiz).addEventListener('click', () => {
      score = 0; answered = 0;
      qs.forEach(q => {
        delete q.dataset.done;
        $$('.opt', q).forEach(o => { o.classList.remove('ok', 'bad'); o.disabled = false; });
        const fb = $('.qfb', q);
        fb.className = 'qfb';
        fb.textContent = '';
      });
      paint();
    });
    paint();
  });

  /* first layout pass */
  measure();
  onScroll();
})();
