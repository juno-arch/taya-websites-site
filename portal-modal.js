/* Web Faery portal: ONE pop-up (modal dialog) for every "tap something to see its details" moment (Nov 19 2026).
   Design rule: detail opens as a pop-up over the page (a bottom sheet on a phone), never in a panel below the list.
   What it does: role=dialog + aria-modal, focus moves in and comes back to the tapped row, Tab stays inside,
   Escape, a tap outside, the Close button, and the browser/phone Back button (a history entry) all close it.
   All text is set with textContent; callers build the body with DOM calls (no HTML strings).

   WFModal.open({ title, opener, refocus, build(body, m), onClose() })  ->  m
     title    the heading (a string); also the dialog's accessible name
     opener   the element that was tapped; focus returns to it. If a refresh replaced it, refocus() may return the new one
     build    called once with the empty body element; append your content there
   m = { el, body, setTitle(t), close({ restore: false }) }       WFModal.isOpen()    WFModal.close()  */
(function () {
  'use strict';
  let cur = null, seq = 0, ignorePop = 0;
  const FOC = 'a[href],button,input,select,textarea,summary,[tabindex]';
  const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const seen = (e) => !e.disabled && e.tabIndex >= 0 && !e.closest('[hidden]') && (e.offsetWidth || e.offsetHeight || e.getClientRects().length);
  const focusables = (box) => Array.from(box.querySelectorAll(FOC)).filter(seen);

  function finish(restore) {
    const m = cur; if (!m) return;
    cur = null;
    document.removeEventListener('keydown', m.onKey, true);
    m.inerted.forEach((e) => { e.inert = false; });
    m.overlay.remove();
    document.documentElement.classList.remove('wf-modal-open');
    if (m.opts.onClose) { try { m.opts.onClose(); } catch (e) { /* the page keeps going */ } }
    if (restore) {
      let t = m.opts.opener && document.contains(m.opts.opener) ? m.opts.opener : null;
      if (!t && m.opts.refocus) { try { t = m.opts.refocus(); } catch (e) { t = null; } }
      if (t && t.focus) t.focus({ preventScroll: false });
    }
  }
  function close(o) {
    const m = cur; if (!m) return;
    const restore = !(o && o.restore === false);
    finish(restore);
    // take our history entry away again (the Back button already did it when this was a Back)
    if (m.pushed && history.state && history.state.wfModal === m.id) { ignorePop++; try { history.back(); } catch (e) { ignorePop--; } }
  }
  window.addEventListener('popstate', () => {
    if (ignorePop > 0) { ignorePop--; return; }
    if (cur) { cur.pushed = false; finish(true); }
  });

  function open(opts) {
    if (cur) close({ restore: false });
    const id = ++seq;
    const overlay = make('div', 'wf-modal');
    const box = make('div', 'wf-modal-box');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
    const head = make('div', 'wf-modal-head');
    const h = make('h2', 'wf-modal-h', opts.title || ''); h.id = 'wf-modal-h-' + id; h.tabIndex = -1;
    const x = make('button', 'btn small ghost wf-modal-x', 'Close'); x.type = 'button';
    head.append(h, x);
    const body = make('div', 'wf-modal-body');
    box.setAttribute('aria-labelledby', h.id);
    box.append(head, body);
    overlay.append(box);
    const m = { id, opts, overlay, box, body, pushed: false, inerted: [],
      el: box, setTitle(t) { h.textContent = t; }, close };
    m.onKey = (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); close(); return; }
      if (ev.key !== 'Tab') return;
      const f = focusables(box);
      if (!f.length) { ev.preventDefault(); h.focus(); return; }
      const first = f[0], last = f[f.length - 1], a = document.activeElement;
      if (!box.contains(a) || a === h) { ev.preventDefault(); (ev.shiftKey ? last : first).focus(); }
      else if (ev.shiftKey && a === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && a === last) { ev.preventDefault(); first.focus(); }
    };
    // a tap on the dim area outside the box closes it (but not a drag that merely ended there)
    let downOut = false;
    overlay.addEventListener('pointerdown', (ev) => { downOut = ev.target === overlay; });
    overlay.addEventListener('click', (ev) => { if (ev.target === overlay && downOut) close(); downOut = false; });
    x.addEventListener('click', () => close());
    // everything behind it can't be reached while it's open
    Array.from(document.body.children).forEach((e) => { if (!e.inert && e.tagName !== 'SCRIPT') { e.inert = true; m.inerted.push(e); } });
    document.body.append(overlay);
    document.documentElement.classList.add('wf-modal-open');
    cur = m;
    document.addEventListener('keydown', m.onKey, true);
    try { history.pushState({ wfModal: id }, '', location.href); m.pushed = true; } catch (e) { /* no Back support; the other ways still work */ }
    if (opts.build) opts.build(body, m);
    h.focus({ preventScroll: true });
    return m;
  }
  window.WFModal = { open, close: () => close(), isOpen: () => !!cur };
})();
