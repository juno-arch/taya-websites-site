/* Arcata Wellness Center mockup (Web Faery, Dec 9 2026). Shared by every page in this folder. */
(function () {
  'use strict';
  var root = document.documentElement;
  function $(id) { return document.getElementById(id); }
  var reduce = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function icon(id, size) {
    var s = document.createElementNS(SVGNS, 'svg'); s.setAttribute('width', size || 18); s.setAttribute('height', size || 18); s.setAttribute('aria-hidden', 'true'); s.setAttribute('focusable', 'false');
    var u = document.createElementNS(SVGNS, 'use'); u.setAttribute('href', '#' + id); s.appendChild(u); return s;
  }

  /* hero words fade in slowly */
  (function () {
    var h = document.querySelector('.hero'); if (!h) return;
    requestAnimationFrame(function () { requestAnimationFrame(function () { h.classList.add('go'); }); });
  })();

  /* light or dark: follows the phone until a choice is tapped; tap it again to follow the phone */
  (function () {
    var tab = $('theme-tab'); if (!tab) return;
    var KEY = 'wf-pre-theme-v1:' + location.pathname.replace(/[^/]*$/, '');
    var saved = null; try { saved = sessionStorage.getItem(KEY); } catch (e) {}
    function paint() {
      var t = root.getAttribute('data-theme');
      [].forEach.call(tab.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-t') === t ? 'true' : 'false'); });
    }
    if (saved === 'light' || saved === 'dark') root.setAttribute('data-theme', saved);
    tab.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var t = b.getAttribute('data-t');
      if (root.getAttribute('data-theme') === t) { root.removeAttribute('data-theme'); try { sessionStorage.removeItem(KEY); } catch (x) {} }
      else { root.setAttribute('data-theme', t); try { sessionStorage.setItem(KEY, t); } catch (x) {} }
      paint();
    });
    tab.hidden = false; paint();
  })();

  /* sticky nav: Menu button on phones; tucks up while scrolling down, back on scroll up */
  (function () {
    var bar = $('snav'), btn = $('snav-btn'), links = $('snav-links');
    if (!bar || !btn || !links) return;
    var last = window.pageYOffset || 0, open = false, raf = 0;
    function setOpen(o) { open = o; bar.classList.toggle('open', o); btn.setAttribute('aria-expanded', o ? 'true' : 'false'); if (o) bar.classList.remove('tuck'); }
    function update() {
      raf = 0; var y = window.pageYOffset || 0;
      if (!reduce.matches && !open && y > 360 && y > last + 6 && !bar.contains(document.activeElement)) bar.classList.add('tuck');
      else if (y < last - 6 || y <= 360 || open) bar.classList.remove('tuck');
      if (Math.abs(y - last) > 6 || y <= 360) last = y;
    }
    btn.addEventListener('click', function () { setOpen(!open); });
    links.addEventListener('click', function (e) { if (e.target.closest('a')) setOpen(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) { setOpen(false); btn.focus(); } });
    document.addEventListener('click', function (e) { if (open && !bar.contains(e.target)) setOpen(false); });
    bar.addEventListener('focusin', function () { bar.classList.remove('tuck'); });
    window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
  })();

  /* "Who should I see?" Pick what you need; the practitioners who offer it come up, each with their own way to book. */
  var PEOPLE = [
    { id: 'connie-bauman', kind: 'doula', small: true, name: 'Connie Bauman', creds: 'BA, MT, Doula', what: 'Massage and doula support', line: 'Swedish style massage with the principles of deep tissue, plus pregnancy and birth support as a doula.', tel: '+17078455489', telShow: '(707) 845-5489', needs: ['pain', 'relax', 'pregnancy'] },
    { id: 'rex-dippre', kind: 'massage', small: true, name: 'Rex Dippre', creds: 'CMT', what: 'Deep tissue and trigger point', line: 'Over 25 years of Deep Tissue and Neuromuscular (Trigger Point) massage for chronic pain and tension.', tel: '+17078267036', telShow: '(707) 826-7036', needs: ['pain', 'relax'] },
    { id: 'gabriel-holtski', kind: 'naturo', name: 'Dr. Gabriel Holtski', creds: 'ND', what: 'Naturopathic doctor', line: 'Functional medicine, family wellness and integrative mental health, here in person or by telemedicine in California and Oregon.', tel: '+17075725898', telShow: '(707) 572-5898', site: 'https://www.brighterbalance.me/', siteShow: 'BrighterBalance.me', needs: ['naturo'] },
    { id: 'stacey-kett', kind: 'acu', name: 'Stacey Kett', creds: 'LAc', what: 'Acupuncture and herbs', line: 'Acupuncture, cupping, Western herbs and Chinese herbs, treating the body as a whole.', tel: '+17076165283', telShow: '(707) 616-5283', site: 'https://www.staceykett.com/', siteShow: 'staceykett.com', needs: ['acu'] },
    { id: 'nicole-montee', kind: 'massage', small: true, name: 'Nicole Montee', creds: '', what: 'Massage', line: 'Over 20 years of intuitive, integrative massage that meets each person exactly where they are.', tel: '+17077989944', telShow: '(707) 798-9944', needs: ['relax'] },
    { id: 'tera-nansen', kind: 'massage', name: 'Tera Nansen', creds: 'HHP, CMT', what: 'Deep tissue massage', line: 'Deep tissue focused, with craniosacral, myofascial and neuromuscular work, so you can unwind and hit reset.', tel: '+17079320037', telShow: '(707) 932-0037', site: 'https://wildrosemassage.co/', siteShow: 'wildrosemassage.co', needs: ['pain', 'relax', 'cranio'] },
    { id: 'samantha-peters', kind: 'sound', name: 'Samantha Peters', creds: 'Shining Sound Healing', what: 'Sound healing', line: 'Sound and vibration for a deep meditative state. Certified through Sound Healing Academy.', tel: '+17078450438', telShow: '(707) 845-0438', telWord: 'Call or text', site: 'https://shiningsoundhealing.com/', siteShow: 'shiningsoundhealing.com', needs: ['sound', 'relax'] },
    { id: 'desiree-plaisance', kind: 'massage', small: true, name: 'Desiree E. Plaisance', creds: 'MA, LMT, CMT', what: 'BioMechanique', line: 'Integrated myofascial and orthopedic massage, with TMJ release, craniosacral work and myofascial cupping.', site: 'https://biomechanique.com/', siteShow: 'biomechanique.com', siteWord: 'Book at', needs: ['pain', 'cranio'] },
    { id: 'alexandra-seymour', kind: 'reflex', small: true, name: 'Alexandra Seymour', creds: 'BCR, CBEST', what: 'Reflexology and BEST', line: 'Reflexology and Bio Energetic Synchronization Technique, combined in one session.', tel: '+17078225395', telShow: '(707) 822-5395', site: 'https://www.reflexologyinstruction.com/', siteShow: 'reflexologyinstruction.com', needs: ['reflex', 'relax'] }
  ];
  var NEEDS = {
    pain: 'pain, tension or an injury', relax: 'relaxation and a reset', pregnancy: 'pregnancy and birth', acu: 'acupuncture and herbs',
    naturo: 'a naturopathic doctor', cranio: 'craniosacral or jaw (TMJ) work', sound: 'sound healing', reflex: 'reflexology'
  };
  window.AWC_PEOPLE = PEOPLE;

  function personCard(p, i) {
    var li = el('li', 'person k-' + p.kind); if (i != null) li.style.animationDelay = (i * 45) + 'ms';
    var fr = el('div', 'ph-frame' + (p.small ? ' small' : ''));
    var pic = document.createElement('picture');
    var src = document.createElement('source'); src.type = 'image/webp'; src.srcset = 'images/' + p.id + '.webp'; pic.appendChild(src);
    var img = document.createElement('img'); img.src = 'images/' + p.id + '.jpg'; img.alt = p.name + ', smiling'; img.loading = 'lazy'; img.width = p.small ? 270 : 720; img.height = p.small ? 270 : 900;
    pic.appendChild(img); fr.appendChild(pic); li.appendChild(fr);
    var b = el('div', 'body');
    var h = el('h3'); var a = el('a', '', p.name); a.href = p.id + '/'; h.appendChild(a); b.appendChild(h);
    if (p.creds) b.appendChild(el('p', 'creds', p.creds));
    b.appendChild(el('p', 'what', p.what));
    b.appendChild(el('p', '', p.line));
    var w = el('div', 'ways');
    if (p.tel) { var c = el('a', 'way call'); c.href = 'tel:' + p.tel; c.appendChild(icon('i-phone', 16)); c.appendChild(document.createTextNode((p.telWord || 'Call') + ' ' + p.telShow)); w.appendChild(c); }
    if (p.site) { var s = el('a', 'way'); s.href = p.site; s.target = '_blank'; s.rel = 'noopener'; s.appendChild(icon('i-out', 15)); s.appendChild(document.createTextNode((p.siteWord ? p.siteWord + ' ' : '') + p.siteShow)); s.setAttribute('aria-label', (p.siteWord ? p.siteWord + ' ' : '') + p.siteShow + ' (opens in a new tab)'); w.appendChild(s); }
    b.appendChild(w); li.appendChild(b);
    return li;
  }

  (function () {
    var box = $('finder-box'); if (!box) return;
    var pick = $('finder-pick'), res = $('finder-results'), list = $('finder-list'), head = $('finder-head'), count = $('finder-count');
    var s1 = $('step-1'), s2 = $('step-2');
    var chosen = '';
    function stepTo(n) {
      pick.hidden = n !== 1; res.hidden = n !== 2;
      s1.setAttribute('aria-current', n === 1 ? 'step' : 'false'); s2.setAttribute('aria-current', n === 2 ? 'step' : 'false');
      s2.disabled = !chosen;
    }
    function show(need) {
      chosen = need;
      [].forEach.call(pick.querySelectorAll('.need'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-need') === need ? 'true' : 'false'); });
      while (list.firstChild) list.removeChild(list.firstChild);
      var match = PEOPLE.filter(function (p) { return p.needs.indexOf(need) > -1; });
      match.forEach(function (p, i) { list.appendChild(personCard(p, i)); });
      head.textContent = 'For ' + NEEDS[need];
      count.textContent = match.length === 1 ? 'One person here offers this. Book directly with them.' : match.length + ' people here offer this. Each one books directly, by phone or their own site.';
      stepTo(2);
      head.setAttribute('tabindex', '-1'); head.focus({ preventScroll: true });
      if (res.getBoundingClientRect().top < 60) res.scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
    }
    pick.addEventListener('click', function (e) { var b = e.target.closest('.need'); if (b) show(b.getAttribute('data-need')); });
    function back() { stepTo(1); var on = pick.querySelector('.need[aria-pressed="true"]') || pick.querySelector('.need'); if (on) on.focus(); }
    $('finder-change').addEventListener('click', back);
    $('finder-again').addEventListener('click', function () { chosen = ''; [].forEach.call(pick.querySelectorAll('.need'), function (b) { b.setAttribute('aria-pressed', 'false'); }); back(); });
    s1.addEventListener('click', back);
    s2.addEventListener('click', function () { if (chosen) show(chosen); });
    box.hidden = false; var nojs = $('finder-nojs'); if (nojs) nojs.hidden = true;
    stepTo(1);
  })();

  /* contact form demo: shows what happens on send, with Change something and Send another */
  (function () {
    var f = $('note-form'); if (!f) return;
    var done = $('note-sent'), err = $('note-err');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = f.elements.name.value.trim(), mail = f.elements.email.value.trim(), msg = f.elements.message.value.trim();
      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) || !msg) { err.textContent = 'Please add your name, an email address like name@example.com, and a short note.'; err.hidden = false; return; }
      err.hidden = true;
      $('note-who').textContent = name.split(' ')[0];
      f.hidden = true; done.hidden = false; done.focus();
    });
    $('note-change').addEventListener('click', function () { done.hidden = true; f.hidden = false; f.elements.message.focus(); });
    $('note-again').addEventListener('click', function () { f.reset(); done.hidden = true; f.hidden = false; f.elements.name.focus(); });
  })();

  /* the secret: type "maple", or tap the footer leaf three times. The maple out front lets go of a few leaves. */
  (function () {
    var leafBtn = $('foot-leaf'), taps = 0, tapT = 0, typed = '', busy = false;
    function fall() {
      if (busy) return; busy = true;
      var card = el('div', 'maple-card'); card.setAttribute('role', 'status');
      card.appendChild(el('p', '', 'You found the maple. Dr. Jim still tends the garden here, maple and all.'));
      var close = el('button', '', 'Back to the page'); close.type = 'button'; card.appendChild(close);
      var layer = null;
      function end() { busy = false; card.remove(); if (layer) layer.remove(); }
      close.addEventListener('click', end);
      if (!reduce.matches) {
        layer = el('div', 'maple-fall'); layer.setAttribute('aria-hidden', 'true');
        for (var i = 0; i < 16; i++) {
          var s = icon('i-maple', 34); s.style.left = (Math.random() * 96) + 'vw';
          s.style.animationDuration = (5 + Math.random() * 4) + 's'; s.style.animationDelay = (Math.random() * 2.5) + 's';
          s.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px'); s.style.setProperty('--r', (Math.random() * 520 - 260) + 'deg');
          layer.appendChild(s);
        }
        document.body.appendChild(layer);
        setTimeout(function () { if (layer) { layer.remove(); layer = null; } }, 10500);
      }
      document.body.appendChild(card); close.focus();
    }
    if (leafBtn) leafBtn.addEventListener('click', function () { var n = Date.now(); taps = n - tapT < 900 ? taps + 1 : 1; tapT = n; if (taps >= 3) { taps = 0; fall(); } });
    document.addEventListener('keydown', function (e) {
      var t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (!e.key || e.key.length !== 1) return;
      typed = (typed + e.key.toLowerCase()).slice(-5); if (typed === 'maple') fall();
    });
  })();

  /* see your site as Pocket, Color or Everything (keys: maiden, mother, all) */
  (function () {
    var body = document.body;
    var bar = $('views'), vp = $('vp'), pill = $('vp-pill'), panel = $('vp-panel'), live = $('views-live');
    if (!bar || !vp || !pill || !panel || !live || !('IntersectionObserver' in window)) return;
    var V = {
      maiden: { name: 'Pocket', price: '$400', what: 'one page, planted and kept healthy: every practitioner with their own way to book, where the house is, and how to reach everyone.', next: 'mother' },
      mother: { name: 'Color', price: '$1,200', what: 'the full site, tended as people come and go: a page for each practitioner, the Who should I see? finder, services at a glance, the About page, FAQ and a contact form. That’s every piece on this mockup.' },
      all: { name: 'Everything' }
    };
    var view = 'all';
    var shows = [].slice.call(document.querySelectorAll('[data-show]'));
    function has(n, v) { return (' ' + n.getAttribute('data-show') + ' ').indexOf(' ' + v + ' ') > -1; }
    function note(v) {
      if (v === 'all') return { lead: 'everything', text: ', each piece tagged with the build that includes it. Tap a build, or any tag on the page, to see just what it includes.' };
      return { lead: V[v].name, text: ': ' + V[v].what };
    }
    [].forEach.call(document.querySelectorAll('span.tag[data-go]'), function (t) {
      var go = t.getAttribute('data-go'); if (!V[go]) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = t.className; b.setAttribute('data-go', go);
      while (t.firstChild) b.appendChild(t.firstChild);
      var s = el('span', 'vh', ': see your site as ' + V[go].name); b.appendChild(s);
      b.title = 'See your site as ' + V[go].name;
      t.parentNode.replaceChild(b, t);
    });
    var segBtns = [].slice.call(document.querySelectorAll('.vseg [data-view]'));
    var notes = [$('views-note'), $('vp-note')];
    function paintNote(p) {
      var n = note(view), x = V[view];
      p.textContent = 'Showing ';
      p.appendChild(el('b', '', n.lead));
      p.appendChild(document.createTextNode(n.text));
      if (x.next) {
        p.appendChild(document.createTextNode(' '));
        var btn = el('button', 'views-next', 'See ' + V[x.next].name + ' · ' + V[x.next].price); btn.type = 'button'; btn.setAttribute('data-view', x.next);
        p.appendChild(btn);
      }
    }
    function paint() {
      segBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-view') === view ? 'true' : 'false'); });
      notes.forEach(function (p) { if (p) paintNote(p); });
      $('vp-v').textContent = view === 'all' ? 'Everything' : V[view].name + ' · ' + V[view].price;
    }
    function setView(v, src) {
      if (!V[v]) return;
      var keep = src && src.getClientRects().length ? src : null, top = keep ? keep.getBoundingClientRect().top : 0;
      view = v; root.setAttribute('data-view', v);
      shows.forEach(function (n) { n.hidden = !has(n, v); });
      paint();
      if (keep && keep.getClientRects().length) { var d = keep.getBoundingClientRect().top - top; if (Math.abs(d) > 1) window.scrollTo(window.pageXOffset, window.pageYOffset + d); }
      var n = note(v); live.textContent = 'Showing ' + n.lead + (V[v].price ? ', ' + V[v].price : '') + n.text;
      try { document.dispatchEvent(new CustomEvent('ex:view', { detail: { view: v } })); } catch (e) {}
    }
    var past = false, open = false;
    function paintPill() { vp.classList.toggle('off', !(past || open || vp.contains(document.activeElement))); }
    new IntersectionObserver(function (es) { var e = es[es.length - 1]; past = !e.isIntersecting && e.boundingClientRect.top < 0; paintPill(); }).observe(bar);
    function setOpen(o, backTo) { open = o; panel.hidden = !o; pill.setAttribute('aria-expanded', o ? 'true' : 'false'); paintPill(); if (!o && backTo) pill.focus(); }
    pill.addEventListener('click', function () { setOpen(!open); });
    vp.addEventListener('keydown', function (e) { if ((e.key === 'Escape' || e.key === 'Esc') && open) { e.preventDefault(); setOpen(false, true); } });
    vp.addEventListener('focusout', function (e) { if (open && e.relatedTarget && !vp.contains(e.relatedTarget)) setOpen(false); setTimeout(paintPill, 0); });
    document.addEventListener('click', function (e) { if (open && !vp.contains(e.target)) setOpen(false); });
    [bar, panel].forEach(function (c) {
      c.addEventListener('click', function (e) { var b = e.target.closest('[data-view]'); if (!b || !c.contains(b)) return; setView(b.getAttribute('data-view'), c === bar ? bar.querySelector('.vseg') : null); if (c === panel) setOpen(false, true); });
    });
    document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('button.tag[data-go]'); if (t) setView(t.getAttribute('data-go'), t); });
    root.setAttribute('data-view', view);
    [].forEach.call(document.querySelectorAll('[data-js]'), function (n) { n.hidden = false; });
    bar.hidden = false; vp.hidden = false;
    paint();
  })();
})();
