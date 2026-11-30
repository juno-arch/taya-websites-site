/* =====================================================================================================
   Your project (portal.html): everything that happens on a client's own page. No libraries, no outside
   scripts, no trackers. Only this site's own files run here (the page's security line says so).

   ---- CONFIG: the only things to change ----
     DEMO        true while it's a preview: the sample client (portal-demo.js), nothing sent anywhere.
                 false once the server side is switched on (the last step of the deploy notes, which live
                 in garden-faery-hub/pocketbase/webfaery-portal-docs/ on Pollen's Mac, not in this public repo).
     SERVER      the PocketBase the portal talks to (Garden Faery's server, its own /api/webfaery/ routes)
     SMS_SIGNIN  true shows "Text me a code instead" (only once texts are switched on on the server)
     START_PAGE  the getting-started page the list links into

   ---- WHAT IT KEEPS ----
   In this browser's storage: {token}, the random key that says "signed in". The server keeps just a
   scrambled copy of it, and forgets it after 8 quiet hours (or a week at most), when Taya switches the
   portal off for someone, or at "Sign out". Never the project itself. Three small conveniences too:
     - "I tapped Pay" notes, so a pay button someone already used says "Paid? Thank you!"
       instead of glowing again (a day per key, under a short tag of their email; gone once Taya marks it,
       after 3 weeks, or at "Sign out")
     - while a code is on its way, the email it went to, for 10 minutes and this tab only, so a reload
       goes back to the code step instead of asking again (which would send another email)
     - words typed into an answer or a change request and not sent yet, this tab only, so a sign-in
       after a quiet while doesn't lose them (cleared once sent, and at "Sign out")
   Without storage (a private window) it still works: they just sign in each visit.
   A Studio preview (Oct 19 2026, portal.html#preview=<key>, Taya's "See exactly what they see") keeps its own short
   lived read only key in this tab only (sessionStorage), never next to a real sign-in; see "read only view".

   ---- HOW IT TALKS TO THE SERVER ----
   All in the api block below (the demo has the same eight calls with the same shapes):
     requestCode, verifyCode, me, logout, file, upload, todo, change
   plus three for a shop's orders (Oct 8 2026; never called in the preview): shopOrders, shopPacked, shopExport,
   and six more for a shop (Oct 10 2026, also never in the preview): shopCodes, shopCodeSave, shopCodeActive,
   shopSettings, shopShipped, shopSlip
   and three for gift certificates (Oct 10 2026, never in the preview): giftOwner, giftLookup, giftRedeem
   and the Products card's own door, prodDoor (Oct 10 2026, never in the preview): /products, /product-save,
   /product-photo, /product-photos
   and the Newsletter card's own door, newsCall (Oct 12 2026, never in the preview): /overview, /issue, /save, /remove,
   /preview, /test, /send, /stop, /people, /export, /settings (hub API.md section 18)
   and one for the "Your visitors" card (Oct 15 2026; the preview has it too): visits, /api/webfaery/v/mine
   (hub DEPLOY.md section 72, API.md section 22)
   and the Receipts card's own door, rcCall and rcBlob (Oct 15 2026, never in the preview): /mine, /photo, /save, /edit,
   /remove, /file, /export under /api/webfaery/receipts (hub DEPLOY.md section 74, API.md section 24)
   and one for the "Your business papers" card (Oct 15 2026; the preview has it too): papers, /api/webfaery/papers/mine
   (hub DEPLOY.md section 73, API.md section 23); each file comes as a 30 minute link from the server
   and one for "Update your card or subscription" (Oct 16 2026, never in the preview): careManage, /care-manage, a fresh
   Stripe billing portal link each tap (hub DEPLOY.md section 80, API.md section 26)
   and two for Messages (Oct 20 2026): messages, /messages (their thread; the preview reads it too, marking nothing
   read) and message, /message (one more from them; never in the preview) (hub DEPLOY.md section 94, API.md section 39)
   and one for Resources (Oct 21 2026; the preview reads it too): resources, /resources, the how-to videos and guides
   Taya approved, the same for every client (hub DEPLOY.md section 101, API.md section 45)
   Every call after sign-in sends the key in an X-WF-Session header, never in a web address.
   The full list of routes and answers: webfaery-portal-docs/API.md in the hub (next to DEPLOY.md).

   ---- WORDS ----
   Warm but plain, few words, curly quotes, no dashes, the monthly part is a "subscription" (Oct 6 2026), nothing about trades.
   _tests/portal-text.test.mjs checks every string in this file.
   ===================================================================================================== */
(() => {
  'use strict';

  /* ================= CONFIG ================= */
  // (Nov 16 2026) the real portal as a made-up client: portal.html?demo=1 (or #demo) runs every tool on sample data (portal-sample.js), nothing is sent anywhere.
  const DEMO = /[?&]demo(=1)?(&|$)/.test(location.search) || location.hash === '#demo'; // otherwise LIVE since Oct 1 2026
  const SERVER = 'https://bookings.gardenfaery.love'; // PocketBase (the page's security line allows only this)
  const SMS_SIGNIN = false;                           // true once WF_SMS_ENABLED=1 on the server
  const START_PAGE = 'start.html';
  const TAYA = 'taya@webfaery.love';

  const BASE = SERVER + '/api/webfaery/portal';
  const SHOP = SERVER + '/api/webfaery/shop';         // a shop's orders (Oct 8 2026): only clients with a shop get any
  const GIFT = SERVER + '/api/webfaery/gift';         // gift certificates (Oct 10 2026): only clients whose site sells them
  const BOOKINGS = SERVER + '/api/webfaery/bookings'; // a client's own bookings (Oct 10 2026): only clients with booking get any
  const NEWS = SERVER + '/api/webfaery/news/owner';    // a client's own newsletter (Oct 12 2026): only clients with a list get any
  const GOOGLE = SERVER + '/api/webfaery/google';    // how they show up on Google (Nov 4 2026): only clients whose site is tracked get any
  const VISITS = SERVER + '/api/webfaery/v';          // a client's own visitor counts (Oct 15 2026): only clients whose site is counted get any
  const RECEIPTS = SERVER + '/api/webfaery/receipts'; // a client's own receipts box (Oct 15 2026): only clients Taya switched it on for get any
  const CRITIQUE = SERVER + '/api/webfaery/critique'; // their critique of Web Faery (Oct 23 2026): only clients on a trade or free deal get the card
  const PAPERS = SERVER + '/api/webfaery/papers';     // a client's own business papers (Oct 15 2026): only clients Taya added papers for get any
  const TOKEN_RE = /^[A-Za-z0-9]{40,64}$/;
  // A Studio preview (Oct 19 2026): Taya's "See exactly what they see" opens portal.html#preview=<key>, a short lived
  // read only key for one client. It rides in the #fragment (a browser never sends that to a server, so it isn't
  // logged), is kept for this tab only (sessionStorage), and leaves the address at once. The page then shows what that
  // client sees, the same tabs and data, with everything that would change something switched off (section "read only
  // view" below). Her own sign-in on this browser, if any, is left alone (a separate key, in this tab only).
  const PREVIEW_STORE = 'wf-portal-preview-v1';
  const PREVIEW = (() => {
    if (DEMO) return false;
    try {
      const h = location.hash || '';
      if (h.indexOf('#preview=') === 0) {
        history.replaceState(null, '', location.pathname + location.search);
        const t = h.slice(9);
        if (!TOKEN_RE.test(t)) return false;
        window.sessionStorage.setItem(PREVIEW_STORE, JSON.stringify({ token: t }));
        return true;
      }
      const o = JSON.parse(window.sessionStorage.getItem(PREVIEW_STORE) || 'null');
      return !!(o && typeof o.token === 'string' && TOKEN_RE.test(o.token));
    } catch (e) { return false; }
  })();
  const STORE_KEY = DEMO ? 'wf-portal-demo-v1' : PREVIEW ? PREVIEW_STORE : 'wf-portal-v1';
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const RESEND_WAIT = 60;              // seconds before "Send a new code" wakes up (the server sends one a minute at most)
  const PENDING_MS = 10 * 60 * 1000;   // a code works for 10 minutes: a reload within that goes back to the code step
  const TAP_DAYS = 21;                 // an "I tapped Pay" note fades after 3 weeks
  const REFRESH_AFTER = 5 * 60 * 1000; // coming back to the tab after 5 minutes fetches the project again
  const MB = 1024 * 1024;
  const UPLOAD_MAX = 15 * MB, UPLOAD_PER_SEND = 10, UPLOAD_SEND_BYTES = 25 * MB, UPLOAD_PER_ITEM = 40; // the server takes about 32 MB a send
  const CHANGE_MAX = 10 * MB, CHANGE_FILES = 3, WHAT_MAX = 2000, ANSWER_MAX = 1000;
  const SAFE_TYPES = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];

  const BUILDS = { maiden: 'Pocket', mother: 'Color', crone: 'Advance' }; // keys stay; only the words changed (Oct 5 2026)
  // each build's little sign, the same three as the price cards and answers on webfaery.love (a bud, a fern, a bloom)
  const BUILD_SIGN = { maiden: '🌱', mother: '🌿', crone: '🌸' };
  // what care does for each build, in the garden words of its name (the care row under Payments); one short line
  // each, from "What care includes" in pricing-oct2026.md (the full lists are on webfaery.love's price cards)
  const CARE_SAY = {
    maiden: 'Keeps your site healthy: hosting, your web address, backups, your changes as I follow your socials or whenever you email me, and a monthly check-in.',
    mother: 'Tending as the seasons change: everything in the Pocket subscription, plus your posts showing up everywhere, email from your domain address and a seasonal refresh.',
    crone: 'Keeps you in full bloom: everything in the Color subscription, plus your booking, payments or shop kept running, a flyer for one event a month, made and posted for you, and a yearly refresh.'
  };
  const STAGES = [
    ['getting_started', 'Getting started'], ['call', 'Setup'], ['draft', 'Build and review'],
    ['changes', 'Build and review'], ['launch', 'Launch'], ['settling_in', 'Settling in']
  ];
  const STAGE_SAY = {
    getting_started: 'Your answers, photos and a few little setup bits.',
    call: 'I set up your accounts, in your name, and get everything ready to build.',
    draft: 'I turn your mockup into your real site, and you can ask for changes any time. Two days before launch I send you a preview, and you tell me go, or not yet.',
    changes: 'I turn your mockup into your real site, and you can ask for changes any time. Two days before launch I send you a preview, and you tell me go, or not yet.',
    launch: 'Your site goes live at your own web address, and I hand you your logins.',
    settling_in: '30 days of tweaks, on me, and I’ll check in to see how it’s all feeling.'
  };
  // start.html's steps (#s-<step>); a few older names point to the step that holds them now.
  // Only the whole page (a new client) and signing link there now: on a new device start.html opens at its
  // quick check, so every other step's few lines live right in the list item (HOWTO below).
  const START_STEPS = {
    build: 's-build', sign: 's-sign', call: 's-work', work: 's-work', look: 's-look', accounts: 's-accounts',
    you: 's-sign', agree: 's-sign', deposit: 's-sign', photos: 's-look'
  };
  const HOWTO = {
    // (pricing-oct2026.md, "Account setup flow": the owner adds Taya as a manager; no profile yet, Taya builds it.
    // Newsletter and booking accounts Taya sets up herself, in the client's name, and hands over at launch.
    // Those come with Color and Advance only, so `after` is picked by their build: maiden (Pocket) promises no
    // newsletter or Cal.com, only the Book now button to a booking app they already use (the booking ladder, Oct 6
    // 2026 afternoon), mother covers Color and Advance both, and other is for a build not picked yet.)
    accounts: {
      steps: [
        'Go to business.google.com and sign in with the Google account that owns your profile.',
        'Open your profile’s menu and choose Business Profile settings, then People and access, then Add. Type taya@webfaery.love, choose Manager, and send it. You stay the owner. (Google moves its buttons around now and then; if it looks different, stop there and we’ll do it together.)',
        'No profile yet? Nothing to do now. Just email me, and I’ll build it for you. Google will later ask for one quick check that it’s your business (a short video, or a code).'
      ],
      after: {
        maiden: 'Anything I set up is in your name, with your email. If a confirm-your-email message comes, just click it. Already use a booking app? Send me the link, and your Book now button opens it.',
        mother: 'I set up your newsletter, and your booking if you’d like it, in your name, and hand you the logins at launch. Already happy with a booking app? Keep it. Just click any confirm-your-email message that comes.',
        other: 'If your build has a newsletter or booking, I set those up in your name and hand you the logins at launch. Just click any confirm-your-email message that comes.'
      }
    },
    work: { steps: ['A few lines is plenty: what you offer, when and where, and any words you love. Just reply to any email from me.'] },
    look: { steps: ['Colors you love (or don’t), and a site or two you like the feel of. Just reply to any email from me.'] },
    build: { steps: ['Pocket (one page), Color (a full site) or Advance (booking, payments or a small shop). Not sure yet? We’ll pick together over email.'] },
    call: { steps: ['Nothing to book. I’ll email you a few easy questions, and you answer whenever suits you.'] }
  };
  const ASK_STATUS = { new: 'New', seen: 'Seen', quoted: 'Priced', doing: 'Working on it', done: 'Done', declined: 'Not this time' };
  // what each upload spot takes (the server checks again, and so does the field itself)
  const UPLOAD_TYPES = {
    photos: { ext: ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif', 'pdf'], accept: 'image/*,.heic,.heif,application/pdf', say: 'photos' },
    logo: { ext: ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif', 'pdf', 'svg', 'eps', 'ai', 'ps'], accept: 'image/*,.svg,.eps,.ai,.pdf,application/pdf', say: 'files' },
    files: { ext: ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif', 'pdf', 'svg', 'eps', 'ai', 'ps', 'zip'], accept: 'image/*,.svg,.eps,.ai,.pdf,.zip,application/pdf,application/zip', say: 'files' }
  };
  const CHANGE_EXT = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'pdf'];

  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ================= 0. inside someone else's page? =================
     GitHub Pages can't send the header that forbids framing, so a real portal simply won't show
     inside another site's frame (the preview has no real data, so it may). */
  let framed = false;
  try { framed = window.top !== window.self; } catch (e) { framed = true; }
  if (framed && !DEMO) document.documentElement.classList.add('framed');

  /* ================= little helpers ================= */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  };
  const icon = (id, cls) => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    if (cls) svg.setAttribute('class', cls);
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#' + id);
    svg.append(use);
    return svg;
  };
  const str = (v, max) => (typeof v === 'string' ? v : (typeof v === 'number' ? String(v) : '')).slice(0, max || 4000);
  const arr = (v) => (Array.isArray(v) ? v : []);
  const money = (n) => '$' + Math.round(+n || 0).toLocaleString('en-US');
  const digits = (s) => String(s || '').replace(/\D/g, '');
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  // only https links from the server ever become links on the page
  const safeUrl = (u) => {
    const s = str(u, 2000).trim();
    if (!/^https:\/\/[^\s"'<>\\]+$/i.test(s)) return '';
    try { return new URL(s).protocol === 'https:' ? s : ''; } catch (e) { return ''; }
  };
  const hostOf = (u) => { try { return new URL(u).host.replace(/^www\./, ''); } catch (e) { return ''; } };
  const extOf = (name) => { const m = /\.([A-Za-z0-9]{1,8})$/.exec(String(name || '')); return m ? m[1].toLowerCase() : ''; };
  // what someone types: newlines kept, other control characters dropped, long gaps shortened
  const cleanText = (s, max) => String(s || '').replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/\n{4,}/g, '\n\n\n').trim().slice(0, max);
  const cleanLine = (s, max) => String(s || '').replace(/[\u0000-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/g, ' ')
    .replace(/\s+/g, ' ').trim().slice(0, max);
  const maskPhone = (d) => (d.length >= 4 ? '(•••) •••-' + d.slice(-4) : 'your phone');
  const newNonce = () => {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  };

  /* ---- dates: every date is a plain calendar day ("2026-10-13"), read from its parts, so a time zone
     can never move it back a day ---- */
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const pad = (n) => String(n).padStart(2, '0');
  const dayParts = (s) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str(s));
    return m ? { y: +m[1], m: +m[2], d: +m[3], key: m[1] + m[2] + m[3] } : null;
  };
  const now = new Date();
  const todayKey = '' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate());
  const todayISO = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate());
  const shortDate = (s) => {
    const p = dayParts(s);
    if (!p || p.m < 1 || p.m > 12) return '';
    return MON[p.m - 1] + ' ' + p.d + (p.y !== now.getFullYear() ? ', ' + p.y : '');
  };
  const longDay = (s) => {
    const p = dayParts(s);
    if (!p) return '';
    return DAYS[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()] + ', ' + shortDate(s);
  };
  const isPast = (s) => { const p = dayParts(s); return !!p && p.key <= todayKey; };
  // the 2nd business day from today (the care promise), only if the server didn't say
  const replyByLocal = () => {
    const t = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate(), 12));
    let left = 2;
    while (left > 0) { t.setUTCDate(t.getUTCDate() + 1); const w = t.getUTCDay(); if (w !== 0 && w !== 6) left--; }
    return t.toISOString().slice(0, 10);
  };

  /* ================= keeping the sign-in key ================= */
  // (the preview keeps its pretend key for this tab only, so it never lingers)
  let token = '';
  const box = () => (DEMO || PREVIEW ? window.sessionStorage : window.localStorage);
  const store = {
    get() {
      try {
        const o = JSON.parse(box().getItem(STORE_KEY) || 'null');
        return o && typeof o.token === 'string' && TOKEN_RE.test(o.token) ? o.token : '';
      } catch (e) { return ''; }
    },
    set(t) { try { box().setItem(STORE_KEY, JSON.stringify({ token: t })); } catch (e) { /* no storage: signed in for this visit only */ } },
    clear() { try { box().removeItem(STORE_KEY); } catch (e) { /* nothing kept anyway */ } }
  };
  // a saved sign-in: the project is on its way, so the page holds its room (the tabs' row, and the footer below
  // the first screen) until it arrives, and nothing jumps when it does (portal.css html.wf-arriving)
  if (!framed && store.get()) document.documentElement.classList.add('wf-arriving');
  const readJSON = (bx, key) => { try { const o = JSON.parse(bx.getItem(key) || 'null'); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } };
  const writeJSON = (bx, key, o) => { try { if (o) bx.setItem(key, JSON.stringify(o)); else bx.removeItem(key); } catch (e) { /* fine: a convenience only */ } };
  const tab = () => window.sessionStorage;

  // while a code is on its way: where it went (this tab, 10 minutes), so a reload goes back to the code step
  const PENDING_KEY = STORE_KEY + '-pending';
  const pending = {
    get() {
      const o = readJSON(tab(), PENDING_KEY);
      if (!o || !(Date.now() - (+o.at || 0) < PENDING_MS)) return null;
      if (typeof o.email === 'string' && EMAIL_RE.test(o.email)) return { who: { email: o.email.slice(0, 200) }, at: +o.at };
      if (typeof o.phone === 'string' && /^\d{10}$/.test(o.phone)) return { who: { phone: o.phone }, at: +o.at };
      return null;
    },
    set(w) { writeJSON(tab(), PENDING_KEY, Object.assign({ at: Date.now() }, w)); },
    clear() { writeJSON(tab(), PENDING_KEY, null); }
  };

  // "I tapped Pay": so a pay button someone already used doesn't glow at them again
  // while Taya waits to see the money land. Kept per client (a short tag of their email, not the email).
  const TAPS_KEY = STORE_KEY + '-taps';
  const tagOf = (s) => { let h = 2166136261; for (const ch of String(s || '')) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return 't' + h.toString(36); };
  const taps = {
    mine() {
      const all = readJSON(box(), TAPS_KEY) || {};
      const o = me ? all[tagOf(me.client.email)] : null;
      const out = {};
      if (o && typeof o === 'object') {
        for (const k of ['deposit', 'balance', 'care']) {
          if (typeof o[k] === 'number' && Date.now() - o[k] < TAP_DAYS * 86400000) out[k] = o[k];
        }
      }
      return out;
    },
    save(o) {
      if (!me) return;
      const all = readJSON(box(), TAPS_KEY) || {};
      const tag = tagOf(me.client.email);
      if (Object.keys(o).length) all[tag] = o; else delete all[tag];
      writeJSON(box(), TAPS_KEY, Object.keys(all).length ? all : null);
    },
    set(k) { const o = this.mine(); o[k] = Date.now(); this.save(o); },
    drop(k) { const o = this.mine(); if (k in o) { delete o[k]; this.save(o); } },
    clearAll() { writeJSON(box(), TAPS_KEY, null); }
  };

  // words typed but not sent yet (this tab only): a sign-in after a quiet while doesn't lose them
  const DRAFTS_KEY = STORE_KEY + '-drafts';
  const drafts = {
    get(id) { const o = readJSON(tab(), DRAFTS_KEY) || {}; return typeof o[id] === 'string' ? o[id].slice(0, 4000) : ''; },
    set(id, text) {
      const o = readJSON(tab(), DRAFTS_KEY) || {};
      if (text && text.trim()) o[id] = String(text).slice(0, 4000); else delete o[id];
      writeJSON(tab(), DRAFTS_KEY, Object.keys(o).length ? o : null);
    },
    any() { return Object.keys(readJSON(tab(), DRAFTS_KEY) || {}).length > 0; },
    clearAll() { writeJSON(tab(), DRAFTS_KEY, null); }
  };

  /* ================= the server (the only place that talks to it) ================= */
  // (Nov 20 2026) once a client is launched nothing asks them to get started; they can still sign the agreement from their Web Faery page
  const LAUNCHED = ['launch', 'settling_in', 'care', 'resting'];
  const KNOWN = ['signin', 'weak', 'current', 'same', 'input', 'code', 'signed_out', 'origin', 'no_care', 'not_found', 'slow_down', 'server', 'not_ready', 'too_big',
    'over_balance', 'not_paid', 'refunded', 'expired', 'agreement_changed'];
  const fail = (code, status, retry) => { const e = new Error(code); e.code = code; e.status = status || 0; if (retry) e.retry = retry; return e; };
  const errorFrom = (status, data) => {
    let code = data && typeof data.error === 'string' && KNOWN.includes(data.error) ? data.error : '';
    if (!code) {
      code = status === 400 ? 'input' : status === 401 ? 'signed_out' : status === 403 ? 'origin' : status === 404 ? 'not_found'
        : status === 413 ? 'too_big' : status === 429 ? 'slow_down' : status === 503 ? 'not_ready' : 'server';
    }
    const r = data && Number.isFinite(+data.retry_minutes) ? Math.max(1, Math.min(10080, Math.round(+data.retry_minutes))) : 0;
    const e = fail(code, status, r);
    // for files the server also says which rule they bumped into: size, type, count or too_many
    if (data && typeof data.reason === 'string') e.reason = data.reason.slice(0, 20);
    // (field and at: kept for older server answers; the editors were retired Oct 5 2026)
    if (data && typeof data.field === 'string') e.field = data.field.slice(0, 20);
    if (data && Number.isInteger(data.at) && data.at >= 0 && data.at < 100) e.at = data.at;
    // the shop's server (Oct 10 2026) says what to fix in its own words, and 409 "taken" for a code name in use
    if (data && typeof data.message === 'string') e.msg = cleanLine(data.message, 200);
    // a client's bookings (Oct 10 2026) say why too (no_payments, not_set_up)
    if (data && typeof data.why === 'string') e.why = data.why.slice(0, 20);
    if (status === 409 && data && data.error === 'taken') e.code = 'input';
    return e;
  };
  // A Studio preview only reads: these calls go out, anything else stays here and quietly never answers (the server
  // refuses it too, 403 read_only). The same list as the hub's PREVIEW_READS (webfaery-portal-lib.js).
  const PREVIEW_READS = [
    '/api/webfaery/portal/me', '/api/webfaery/portal/file', '/api/webfaery/portal/content-load',
    '/api/webfaery/shop/orders', '/api/webfaery/shop/export', '/api/webfaery/shop/codes', '/api/webfaery/shop/slip',
    '/api/webfaery/shop/products', '/api/webfaery/shop/post-kit',
    '/api/webfaery/gift/owner', '/api/webfaery/gift/lookup',
    '/api/webfaery/bookings/overview', '/api/webfaery/bookings/slots', '/api/webfaery/bookings/month',
    '/api/webfaery/bookings/noshow-quote', '/api/webfaery/bookings/week', '/api/webfaery/bookings/clients', '/api/webfaery/bookings/client',
    '/api/webfaery/bookings/clients-csv',
    '/api/webfaery/news/owner/overview', '/api/webfaery/news/owner/issue', '/api/webfaery/news/owner/people',
    '/api/webfaery/news/owner/export', '/api/webfaery/news/owner/images',
    '/api/webfaery/v/mine',
    '/api/webfaery/google/mine',
    '/api/webfaery/receipts/mine', '/api/webfaery/receipts/file', '/api/webfaery/receipts/export',
    '/api/webfaery/papers/mine',
    '/api/webfaery/critique/mine', // their critique card, a read (hub DEPLOY.md section 128); save and send stay refused
    '/api/webfaery/portal/messages',
    '/api/webfaery/portal/message-file', // [rich b23] opening an attachment is a read (hub DEPLOY.md section 95)
    '/api/webfaery/portal/resources' // the approved how-to videos and guides, a read (hub DEPLOY.md section 101)
  ];
  const previewReads = (url) => PREVIEW_READS.includes(String(url).slice(SERVER.length).split('?')[0]);
  // Try-it mode (Nov 2 2026): in a Studio preview every button and field works, but a save or send goes nowhere: it says so and fails like
  // a refused save, so the page's own busy states clear. Nothing leaves the page, and the server refuses a preview's changes anyway.
  const stayQuiet = () => {
    try { toast('Preview only: nothing was saved or sent.'); } catch (e) { /* the toast is a nicety */ }
    return Promise.reject(fail('preview'));
  };
  const post = async (path, body, key, base) => {
    const url = (base || BASE) + path;
    if (PREVIEW && !previewReads(url)) return stayQuiet();
    const headers = { 'Content-Type': 'application/json' };
    if (key) headers['X-WF-Session'] = key;
    let res;
    try {
      res = await fetch(url, {
        method: 'POST', headers, body: JSON.stringify(body || {}),
        mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer'
      });
    } catch (e) { throw fail('network'); }
    if (PREVIEW && res.status === 403) return stayQuiet(); // read_only (or anything else refused): no words about it
    return res;
  };
  const postJSON = async (path, body, key, base) => {
    const res = await post(path, body, key, base);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw errorFrom(res.status, data);
    return data;
  };
  // a plain read (GET) with their sign-in: the care agreement words (Nov 18 2026); a Studio preview asks for nothing here
  const getJSON = async (path, key) => {
    if (PREVIEW) return stayQuiet();
    let res;
    try {
      res = await fetch(BASE + path, { method: 'GET', headers: { 'X-WF-Session': key }, mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
    } catch (e) { throw fail('network'); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw errorFrom(res.status, data);
    return data;
  };
  // pictures and files go as a form, with a progress report while they travel
  // [papers b24] base: another route family (the business papers' /add); BASE when not given, as before
  const sendForm = (path, fields, files, key, onProgress, base) => new Promise((resolve, reject) => {
    if (PREVIEW) { stayQuiet().catch(reject); return; } // a Studio preview sends no files: it says so
    const fd = new FormData();
    fields.forEach(([k, v]) => fd.append(k, v));
    files.forEach((f) => fd.append('files', f, f.name));
    const x = new XMLHttpRequest();
    x.open('POST', (base || BASE) + path);
    x.setRequestHeader('X-WF-Session', key);
    x.timeout = 5 * 60 * 1000;
    if (onProgress && x.upload) x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    x.onload = () => {
      let data = {};
      try { data = JSON.parse(x.responseText || '{}'); } catch (e) { /* not JSON */ }
      if (x.status >= 200 && x.status < 300) resolve(data); else reject(errorFrom(x.status, data));
    };
    x.onerror = x.ontimeout = x.onabort = () => reject(fail('network'));
    x.send(fd);
  });

  const realApi = {
    requestCode: (who) => postJSON('/request-code', who),
    verifyCode: (who, code) => postJSON('/verify-code', Object.assign({}, who, { code })),
    passwordSignIn: (email, password) => postJSON('/password-signin', { email, password }), // (Oct 25 2026) the same session the code gives
    passwordState: () => postJSON('/password-state', {}, token),
    passwordSet: (password, current) => postJSON('/password-set', current ? { password, current } : { password }, token),
    me: () => postJSON('/me', {}, token),
    logout: (key) => postJSON('/logout', {}, key),
    signAgreement: (name, cur) => postJSON('/agreement-sign', { name: name, agreed: true, version: cur.version, sha256: cur.sha256 }, token),
    todo: (id, action, text) => postJSON('/todo', text == null ? { todo: id, action } : { todo: id, action, text }, token),
    approveSite: () => postJSON('/approve-site', {}, token), // (Oct 21 2026) Stage 5 final site review
    async file(thing, name) {
      const res = await post('/file', name ? { thing, name } : { thing }, token);
      if (!res.ok) throw errorFrom(res.status, await res.json().catch(() => ({})));
      const blob = await res.blob();
      return { blob, type: (res.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase() };
    },
    upload: (id, files, onProgress) => sendForm('/upload', [['todo', id]], files, token, onProgress),
    change: (req, onProgress) => (req.files.length
      ? sendForm('/change', [['what', req.what], ['where_on_site', req.where], ['nonce', req.nonce]], req.files, token, onProgress)
      : postJSON('/change', { what: req.what, where_on_site: req.where, nonce: req.nonce }, token)),
    // a shop's orders (Oct 8 2026)
    shopOrders: () => postJSON('/orders', {}, token, SHOP),
    shopPacked: (id, packed) => postJSON('/packed', { order: id, packed }, token, SHOP),
    async shopExport(what) {
      const res = await post('/export', { what }, token, SHOP);
      if (!res.ok) throw errorFrom(res.status, await res.json().catch(() => ({})));
      return res.blob();
    },
    // a shop's codes, free shipping, shipped and packing slips (Oct 10 2026)
    shopCodes: () => postJSON('/codes', {}, token, SHOP),
    shopCodeSave: (c) => postJSON('/code-save', c, token, SHOP),
    shopCodeActive: (id, active) => postJSON('/code-active', { id, active }, token, SHOP),
    shopSettings: (s) => postJSON('/settings', s, token, SHOP),
    shopShipped: (b) => postJSON('/shipped', b, token, SHOP),
    async shopSlip(id) {
      const res = await post('/slip', { order: id }, token, SHOP);
      if (!res.ok) throw errorFrom(res.status, await res.json().catch(() => ({})));
      return res.text();
    },
    // gift certificates (Oct 10 2026)
    giftOwner: () => postJSON('/owner', {}, token, GIFT),
    giftLookup: (code) => postJSON('/lookup', { code }, token, GIFT),
    giftRedeem: (b) => postJSON('/redeem', b, token, GIFT),
    // their own site's visitor counts (Oct 15 2026): { visits: null } unless their site is counted
    visits: () => postJSON('/mine', {}, token, VISITS),
    // how they show up on Google (Nov 4 2026): { google: null } unless tracked and the switch is on; privacy changes only what is tracked
    google: () => postJSON('/mine', {}, token, GOOGLE),
    googlePrivacy: (b) => postJSON('/privacy', b, token, GOOGLE),
    // their own business papers (Oct 15 2026): { papers: [] } unless Taya added some
    papers: () => postJSON('/mine', {}, token, PAPERS),
    // (Oct 20 2026, hub section 98) they add their own: one file with an optional name, kind and "good until" day; a
    // new name or Remove for one of THEIR OWN papers only (the server checks; Taya's have no id here)
    papersAdd: (fields, file, onProgress) => sendForm('/add', fields, [file], token, onProgress, PAPERS),
    papersRename: (id, title) => postJSON('/rename', { id, title }, token, PAPERS),
    papersRemove: (id) => postJSON('/remove', { id }, token, PAPERS),
    // their critique of Web Faery (Oct 23 2026): { eligible: false } unless they are on a trade or free deal
    critique: () => postJSON('/mine', {}, token, CRITIQUE),
    critiqueSave: (b) => postJSON('/save', b, token, CRITIQUE),
    critiqueSend: () => postJSON('/send', {}, token, CRITIQUE),
    // the how-to videos and guides Taya approved (Oct 21 2026): { resources: [] } until she approves one
    resources: () => postJSON('/resources', {}, token),
    // a fresh Stripe billing portal link for their own subscription (Oct 16 2026): { url } on billing.stripe.com
    careManage: () => postJSON('/care-manage', {}, token),
    // stop their own Web Faery subscription, right away (Nov 18 2026, PROPOSED route: the server half is not built, so the
    // button stays hidden until the server sends care_cancel_live). Agreed with the Studio builder (Nov 18, the server answers /care-cancel and /care-stop alike; this uses /care-cancel):
    // { ok: true, stopped: true, stopped_on: 'YYYY-MM-DD' [, already: true] }; 404 not_found / 503 not_ready mean "no button for them"; 502 stripe: safe to retry
    careCancel: () => postJSON('/care-cancel', {}, token),
    // care auto-start for a NEW client (Nov 18 2026, server not deployed): GET /care-agreement -> { ok, tier, amount, start_on, text } (the words, filled in
    // by the server, never written here); POST /care-deposit -> { ok, url } (a Stripe Checkout page for the deposit that keeps their bank account)
    careAgreement: () => getJSON('/care-agreement', token),
    careDeposit: () => postJSON('/care-deposit', {}, token),
    // their messages with Taya (Oct 20 2026): their own thread only (the server finds it from the sign-in), and one
    // more message from them; plain text both ways
    messages: () => postJSON('/messages', {}, token),
    // (Oct 20 2026, hub section 95) one long message whole (the thread sends long ones folded)
    messageFull: (id) => postJSON('/messages', { full: id }, token),
    message: (body, files) => postJSON('/message', files && files.length ? { body, files } : { body }, token),
    // [rich b23] (hub DEPLOY.md section 97): attachments, two steps (upload, then the message names their ids)
    messageUpload: (files, onProgress) => sendForm('/message-upload', [], files, token, onProgress),
    messageUnattach: (id) => postJSON('/message-unattach', { id }, token),
    async messageFile(id, inline) {
      const res = await post('/message-file', inline ? { id, inline: true } : { id }, token);
      if (!res.ok) throw errorFrom(res.status, await res.json().catch(() => ({})));
      return res.blob();
    }
  };
  let api = realApi;
  // a client's own bookings (Oct 10 2026): THE one place that part signs in. Today it is the portal's sign-in key;
  // if the sign-in changes (the private links door), only this line changes.
  const bookCall = (path, body) => postJSON(path, body || {}, token, BOOKINGS);
  // the same sign-in, for the one booking answer that is a file (Your clients as a CSV, Oct 15 2026)
  const bookFile = async (path, body) => {
    const res = await post(path, body || {}, token, BOOKINGS);
    if (!res.ok) throw errorFrom(res.status, await res.json().catch(() => ({})));
    return res.blob();
  };
  // an answer's draft sent as the page closes (Oct 19 2026): keepalive, so the browser still sends it while leaving.
  // Fire and forget; a preview (read only) and the demo send nothing. The debounce and blur saves use api.todo instead.
  const draftBeacon = (id, text) => {
    if (PREVIEW || DEMO || !token) return;
    try {
      fetch(BASE + '/todo', {
        method: 'POST', keepalive: true,
        headers: { 'Content-Type': 'application/json', 'X-WF-Session': token },
        body: JSON.stringify({ todo: id, action: 'draft', text }),
        mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer'
      });
    } catch (e) { /* leaving the page: nothing to show */ }
  };
  // a client's own newsletter (Oct 12 2026): the one place that part signs in, the same way
  const newsCall = (path, body) => postJSON(path, body || {}, token, NEWS);
  // a client's own receipts (Oct 15 2026): the one place that part signs in. A refusal keeps the server's own reason
  // (maybe_same, full) and the receipts it looks like, so the card can say so in words.
  const rcCall = async (path, body) => {
    const res = await post(path, body || {}, token, RECEIPTS);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const e = errorFrom(res.status, data);
      e.rc = data && typeof data.error === 'string' ? data.error.slice(0, 20) : '';
      e.same = data && Array.isArray(data.same) ? data.same.slice(0, 3) : [];
      throw e;
    }
    return data;
  };
  // the same door for a file (a photo, the month's CSV): the bytes as a blob
  const rcBlob = async (path, body) => {
    const res = await post(path, body || {}, token, RECEIPTS);
    if (!res.ok) throw errorFrom(res.status, await res.json().catch(() => ({})));
    return res.blob();
  };

  // what people read when something goes sideways
  const words = (err, where) => {
    const c = err && err.code;
    if (c === 'preview') return 'Preview only: nothing was saved or sent.';
    if (c === 'code') return 'That code didn’t work. Check the numbers, and use the code in the newest email.';
    if (c === 'slow_down' && (err.retry || 0) >= 2880) return 'Sign-in is paused for this email, to keep it safe. Email me at ' + TAYA + ' and I’ll open it back up.';
    if (c === 'slow_down') {
      const m = err.retry || 15;
      const when = m >= 90 ? plural(Math.round(m / 60), 'hour', 'hours') : m >= 60 ? 'an hour' : plural(m, 'minute', 'minutes');
      return 'Let’s take a little breather. Try again in ' + when + '.';
    }
    if (c === 'not_found') return 'That’s not here anymore. Try refreshing the page.';
    if (c === 'no_care') return 'Asks open once your subscription begins. Until then, just email me.';
    if (c === 'too_big') return 'That’s a bit big to send in one go. Try fewer at a time.';
    if (c === 'input' && err.reason === 'size') return 'One of those is too big to send. Photos up to 15 MB work, and pictures for a change up to 10 MB.';
    if (c === 'input' && err.reason === 'full') return 'Your project’s file space is full. Email me and I’ll make room.';
    if (c === 'input' && err.reason === 'type') return 'One of those is a kind of file I can’t take here. Photos and PDFs work best.';
    if (c === 'input' && (err.reason === 'too_many' || err.reason === 'count')) return 'That’s more than this spot can hold. Email me the rest, or share an album link.';
    if (c === 'input') return where === 'email' ? 'That email doesn’t look quite right. Check for a little typo?' : 'Something in there didn’t fit. Could you check it and try again?';
    return 'I can’t reach the portal right now. Try again soon, or email me at ' + TAYA + '.';
  };

  /* ================= what's on screen ================= */
  let me = null;           // the project, as the server last sent it (cleaned)
  let lastLoad = 0;
  let who = null;          // {email} or {phone} while signing in (memory only)
  let usePhone = false;
  let verifying = false;
  let busy = 0;            // uploads or sends under way: never refresh the page under them
  let firstShow = true;    // the project rises in gently the first time only
  let paidReturn = '';     // back from Stripe: '1', or which payment ('deposit', 'balance', 'care')
  let backToPay = false;   // back from Stripe without paying (?canceled=): open Payments, nothing more to say
  let nonce = newNonce();
  let pics = [];           // pictures chosen for a change request
  const openAnswers = new Set(); // "Change my answer" boxes someone opened
  let draftPagehideWired = false; // the answer autosave's one pagehide listener (Oct 19 2026), added once

  const VIEWS = ['v-email', 'v-pass', 'v-code', 'v-loading', 'v-offline', 'v-project', 'v-ended'];
  const show = (id) => {
    VIEWS.forEach((v) => { $('#' + v).hidden = v !== id; });
    if (id !== 'v-loading') document.documentElement.classList.remove('wf-arriving');
    const inside = id === 'v-project';
    $('#foot-out').hidden = !inside;
    $('#b-signout-top').hidden = !inside;
    $('#nav-home').hidden = inside;        // signed in, "Home" is their own Home tab (their name in the bar goes there too)
    if (!inside) {
      $('#nav-start').hidden = true;       // only signed in, and only once Taya opens it
      setBrand('');
      hideTabs();
    }
    $('#hello').hidden = inside && page !== 'project';
  };
  const announce = (text) => {
    const l = $('#live');
    l.textContent = '';
    requestAnimationFrame(() => { l.textContent = text; });
  };
  let toastTimer = 0;
  const toast = (text, ms) => {
    const t = $('#toast');
    t.textContent = text;
    t.hidden = true;
    void t.offsetWidth; // start its little rise again
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, ms || 5600);
    announce(text);
  };
  const focusEl = (el, stay) => { if (!el) return; if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1'); el.focus(stay ? { preventScroll: true } : undefined); };
  const setBusy = (btn, on, label) => {
    const span = btn.querySelector('span') || btn;
    if (on) { btn.dataset.label = span.textContent; span.textContent = label; btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
    else { if (btn.dataset.label) span.textContent = btn.dataset.label; btn.disabled = false; btn.removeAttribute('aria-busy'); }
  };
  const showErr = (id, text) => {
    const p = $('#' + id + '-err');
    p.textContent = text;
    p.hidden = !text;
    const input = { email: '#in-email', code: '#in-code', what: '#in-what' }[id];
    if (input) { if (text) $(input).setAttribute('aria-invalid', 'true'); else $(input).removeAttribute('aria-invalid'); }
  };

  /* ================= the greeting at the top (on the sign-in steps and Home) ================= */
  const hero = (eyebrow, before, em, lede, moon, nowLine) => {
    $('#hero-eyebrow').textContent = eyebrow;
    const h = $('#hero-title');
    h.textContent = before;
    if (em) h.append(make('em', null, em));
    const l = $('#hero-lede');
    l.textContent = '';
    // their build's little sign (a bud for Pocket, a fern for Color, a bloom for Advance) sits just before its name
    const parts = lede.split('\u0001');
    l.append(parts[0]);
    if (parts.length > 1) {
      if (moon) { const sign = make('span', 'build-sign', moon); sign.setAttribute('aria-hidden', 'true'); l.append(sign); }
      l.append(parts[1]);
    }
    // and where we are, in one line, so the first screen answers "where are we?"
    if (nowLine) l.append(make('span', 'now-line', nowLine));
  };
  // the bar: signed in with a business name, their name leads ("your site, from Web Faery" beside it, on wider
  // screens) and goes to their Home; signed out, or no name yet, the Web Faery wordmark, going to webfaery.love
  function setBrand(biz, brand) {
    const b = $('#top-brand');
    $('#top-biz').textContent = biz;
    $('#top-biz').hidden = !biz;
    $('#top-wm').hidden = !!biz;
    b.classList.toggle('is-biz', !!biz);
    b.setAttribute('href', biz ? '#home' : 'index.html');
    $('#top-via').textContent = biz ? 'your site, from Web Faery' : '';
    brand = biz && brand ? brand : null;
    applyAccent(brand && brand.accent || ''); // signed out (setBrand('')): back to Web Faery's own look
    applyHeadingFont(brand && brand.heading || '');
    applyHeaderLogo(brand, biz);
    applySurfaces(brand);
  }
  /* (Nov 19 2026) Brand surfaces: the client's whole palette (me.brand.colors) as the portal's ground, cards, ink, header band,
     buttons and quiet status colors, with their body font. Only when the palette has what it takes (portal-brand.js surfaces());
     otherwise nothing is set and the page is Web Faery's own look, exactly. Every pair is contrast-checked there and nudged
     inside the palette. The tokens go on <html> as --s-*; portal-brandlook.css reads them (only under data-wf-surf).
     There is no dark look in this portal (color-scheme light), so there is no dark pair to derive. */
  const SURF_KEYS = ['ground', 'card', 'well', 'ink', 'soft', 'band', 'onband', 'hair', 'field', 'btn', 'btnInk', 'hover', 'done', 'wait', 'need', 'waitFill', 'needFill', 'waitTint', 'needTint', 'doneTint'];
  function applySurfaces(brand) {
    const html = document.documentElement;
    SURF_KEYS.forEach((k) => html.style.removeProperty('--s-' + k));
    html.style.removeProperty('--s-bfont');
    html.removeAttribute('data-wf-surf');
    html.removeAttribute('data-wf-trail');
    const B = window.WFBrand;
    const s = brand && B && B.surfaces ? B.surfaces(brand.colors, brand.accent) : null;
    if (!s) return;
    SURF_KEYS.forEach((k) => html.style.setProperty('--s-' + k, s[k]));
    html.style.setProperty('--s-bfont', BRAND_FONTS[brand.body] ? fontStack(brand.body) : 'system-ui, sans-serif');
    if (!BRAND_FONTS[brand.heading]) html.style.setProperty('--wf-b-hfont', fontStack(brand.body) || 'serif');
    html.setAttribute('data-wf-surf', '');
    // (Nov 30 2026) their own cursor tracer (brand/wf-trail.js): Wild Rose is the palette that names Yarrow and Dusk
    const named = (brand.colors || []).map((c) => String((c && c.name) || ''));
    if (named.includes('Yarrow') && named.includes('Dusk')) html.setAttribute('data-wf-trail', 'wild-rose');
    const foot = $('#rb-foot');
    if (foot && !$('#wf-credit')) { const c = make('p', 'wf-credit', 'Your site, from Web Faery'); c.id = 'wf-credit'; foot.append(c); }
  }
  /* (Nov 4 2026, ADD 56) Their brand, beyond the accent. Each part shows ONLY when Taya has set it (me.brand), so a client with
     none gets exactly Web Faery's look. Fonts are the free Google Fonts in BRAND_FONTS, served from this site (fonts/brand/),
     keyed by name: the server sends only a key from this list, never a URL or CSS. Headings only (h1 to h3); body text, buttons,
     layout, paper and ground colors stay Web Faery's. */
  const BRAND_FONTS = {
    'fraunces': ['Fraunces', 'serif'], 'petrona': ['Petrona', 'serif'], 'righteous': ['Righteous', 'sans-serif'],
    'cormorant-garamond': ['Cormorant Garamond', 'serif'], 'young-serif': ['Young Serif', 'serif'], 'archivo': ['Archivo', 'sans-serif'],
    'playfair-display': ['Playfair Display', 'serif'], 'figtree': ['Figtree', 'sans-serif'], 'karla': ['Karla', 'sans-serif'],
    'public-sans': ['Public Sans', 'sans-serif'], 'source-sans-3': ['Source Sans 3', 'sans-serif']
  };
  const fontStack = (key) => (BRAND_FONTS[key] ? '"WFB ' + BRAND_FONTS[key][0] + '", ' + BRAND_FONTS[key][1] : '');
  function applyHeadingFont(key) {
    const html = document.documentElement;
    html.style.removeProperty('--wf-b-hfont');
    html.removeAttribute('data-wf-hfont');
    if (!BRAND_FONTS[key]) return;
    html.style.setProperty('--wf-b-hfont', fontStack(key));
    html.setAttribute('data-wf-hfont', '');
  }
  // a logo as an image address: only a plain svg (drawn, never run) or a png, webp or jpeg picture
  function logoSrc(l) {
    if (!l || typeof l !== 'object') return '';
    if (l.kind === 'svg') return typeof l.text === 'string' && l.text.length < 110000 && !/<\s*(script|foreignObject|iframe)|\son[a-z]+\s*=|javascript:/i.test(l.text) ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(l.text) : '';
    if (l.kind === 'png' || l.kind === 'webp' || l.kind === 'jpeg') return typeof l.b64 === 'string' && /^[A-Za-z0-9+/]+={0,2}$/.test(l.b64) && l.b64.length < 150000 ? 'data:image/' + l.kind + ';base64,' + l.b64 : '';
    return '';
  }
  // (Nov 19 2026) calls with Taya, from her private sessions (book.html). The server half is PROPOSED, not built: { book_url, types: [{ kind, minutes }],
  // upcoming: [{ kind, type_name, minutes, starts_at, when, meet_url }] }. Only exact address shapes are kept.
  // the approved video, if any (wf-videos.js is empty until Pollen approves one): only a webfaery.love/how address counts
  const VID_OK = /^https:\/\/webfaery\.love\/how\/[a-z0-9-]{1,60}\.mp4$/, VTT_OK = /^https:\/\/webfaery\.love\/how\/[a-z0-9-]{1,60}\.vtt$/;
  const startVideo = () => { const v = window.WF_VIDEOS && window.WF_VIDEOS.start; return v && VID_OK.test(v.src || '') ? { src: v.src, minutes: Math.max(0, Math.min(30, Math.round(+v.minutes || 0))) } : null; };
  // (Nov 19 2026) "How it all works": Taya's guide to THIS client's build, as data from the server (me.guide):
  // { intro, video: { url, vtt, approved }, cards: [{ icon, color, title, lines: [], steps: [] }] }. Icons and colors come from fixed lists;
  // everything is plain text. A video shows only when it is approved and on webfaery.love/how.
  const GD_ICONS = ['i-gift', 'i-cal', 'i-receipt', 'i-tray', 'i-mail', 'i-talk', 'i-key', 'i-doc', 'i-globe', 'i-tag', 'i-box', 'i-star', 'i-leaf', 'i-palette', 'i-eye', 'i-check', 'i-home', 'i-path', 'i-ask', 'i-bars'];
  const GD_COLORS = ['mint', 'pink', 'yellow', 'lilac', 'blue'];
  function cleanGuide(g) {
    if (!g || typeof g !== 'object') return null;
    const cards = arr(g.cards).slice(0, 16).map((c) => {
      if (!c || typeof c !== 'object' || !str(c.title, 60)) return null;
      return { icon: GD_ICONS.includes(c.icon) ? c.icon : 'i-star', color: GD_COLORS.includes(c.color) ? c.color : 'mint', title: str(c.title, 60),
        lines: arr(c.lines).slice(0, 6).map((x) => str(x, 140)).filter(Boolean), steps: arr(c.steps).slice(0, 6).map((x) => str(x, 40)).filter(Boolean) };
    }).filter(Boolean);
    const v = g.video && typeof g.video === 'object' && g.video.approved === true && VID_OK.test(str(g.video.url, 120)) ? { url: str(g.video.url, 120), vtt: VTT_OK.test(str(g.video.vtt, 120)) ? str(g.video.vtt, 120) : '' } : null;
    return cards.length ? { intro: str(g.intro, 240), video: v, cards } : null;
  }
  function renderGuide() {
    const sec = $('#sec-guide');
    if (!sec) return;
    const g = me && me.guide;
    if (g) {
      $('#gd-lede').textContent = g.intro;
      $('#gd-lede').hidden = !g.intro;
      const vb = $('#gd-video');
      if (g.video) {
        const v = document.createElement('video');
        v.controls = true; v.preload = 'metadata'; v.setAttribute('playsinline', ''); v.src = g.video.url;
        v.setAttribute('aria-label', 'A walkthrough of your site and portal, from Taya');
        if (g.video.vtt) { const t = document.createElement('track'); t.kind = 'captions'; t.srclang = 'en'; t.label = 'English'; t.src = g.video.vtt; t.default = true; v.append(t); }
        const alt = make('a', 'open-btn', null); alt.href = g.video.url; alt.target = '_blank'; alt.rel = 'noopener noreferrer';
        alt.append(make('span', null, 'Open the video in a new tab'), icon('i-out'));
        vb.replaceChildren(v, alt);
      } else vb.replaceChildren();
      vb.hidden = !g.video;
      $('#gd-cards').replaceChildren(...g.cards.map((c) => {
        const card = make('article', 'gd-card gd-' + c.color);
        const head = make('div', 'gd-head');
        head.append(icon(c.icon, 'gd-ico'), make('h3', null, c.title));
        card.append(head);
        if (c.lines.length) { const ul = make('ul', 'gd-lines'); c.lines.forEach((x) => ul.append(make('li', null, x))); card.append(ul); }
        if (c.steps.length) { const ol = make('ol', 'gd-steps'); c.steps.forEach((x) => ol.append(make('li', null, x))); card.append(ol); }
        return card;
      }));
    }
    setHidden(sec, !g);
  }
  const CALL_BOOK = /^https:\/\/webfaery\.love\/book\.html#k=[A-Za-z0-9]{24,64}$/;
  const CALL_MEET = /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/;
  function cleanCalls(c) {
    if (!c || typeof c !== 'object' || !CALL_BOOK.test(str(c.book_url, 120))) return null;
    const kind = (k) => (k === 'start' || k === 'launch' ? k : '');
    const types = arr(c.types).slice(0, 4).map((t) => (t && kind(t.kind) ? { kind: t.kind, minutes: Math.max(5, Math.min(180, Math.round(+t.minutes || 0))) } : null)).filter(Boolean);
    const upcoming = arr(c.upcoming).slice(0, 6).map((u) => (u && kind(u.kind) && str(u.when, 60) ? { kind: u.kind, name: str(u.type_name, 60), minutes: Math.max(5, Math.min(180, Math.round(+u.minutes || 0))),
      when: str(u.when, 60), meet: CALL_MEET.test(str(u.meet_url, 60)) ? str(u.meet_url, 60) : '' } : null)).filter(Boolean);
    return { book_url: str(c.book_url, 120), types, upcoming };
  }
  function cleanBrand(b) {
    if (!b || typeof b !== 'object') return null;
    const out = {};
    if (/^#[0-9a-f]{6}$/i.test(str(b.accent, 7))) out.accent = str(b.accent, 7).toLowerCase();
    if (BRAND_FONTS[str(b.heading, 30)]) out.heading = str(b.heading, 30);
    if (BRAND_FONTS[str(b.body, 30)]) out.body = str(b.body, 30);
    const colors = arr(b.colors).slice(0, 16).map((c) => (c && /^#[0-9a-f]{6}$/i.test(str(c.hex, 7)) ? { name: str(c.name, 30), hex: str(c.hex, 7).toLowerCase() } : null)).filter(Boolean);
    if (colors.length) out.colors = colors;
    const logos = {};
    ['light', 'dark'].forEach((k) => { const l = b.logos && b.logos[k]; if (logoSrc(l)) logos[k] = l.kind === 'svg' ? { kind: 'svg', text: l.text } : { kind: l.kind, b64: l.b64 }; });
    if (Object.keys(logos).length) out.logos = logos;
    // Nov 13 2026: icons, links and designs (names + whitelisted file names only; the server cleaned them already, this keeps the page strict too)
    const FILE = /^[a-z0-9-]{1,40}\/[a-z0-9._@-]{1,60}\.(png|jpg|jpeg|svg|webp|pdf)$/;
    const ex = {}, bx = b.extras && typeof b.extras === 'object' ? b.extras : {};
    const xl = (list, kind) => arr(list).slice(0, 12).map((x) => {
      if (!x || typeof x !== 'object') return null;
      const name = str(x.name || x.label, 60), file = FILE.test(str(x.file, 100)) ? str(x.file, 100) : '', url = /^https:\/\/[a-z0-9.-]+(\/[^\s<>"']{0,160})?$/i.test(str(x.url, 200)) ? str(x.url, 200) : '';
      if (!name) return null;
      if (kind === 'links') return url ? (file ? { label: name, url: url, file: file } : { label: name, url: url }) : null;
      return file ? { name: name, file: file } : null;
    }).filter(Boolean);
    ['icons', 'designs', 'links'].forEach((k) => { const l = xl(bx[k], k); if (l.length) ex[k] = l; });
    if (Object.keys(ex).length) out.extras = ex;
    if (b.sheet === true) out.sheet = true;
    // (Nov 18 2026, Tera's new brand sheet) the sheet as a page on Web Faery's own server, only when the address is exactly that shape
    if (/^https:\/\/bookings\.gardenfaery\.love\/brand-sheet\/[a-z0-9]{16,40}\/$/.test(str(b.sheet_url, 120))) out.sheet_url = str(b.sheet_url, 120);
    return Object.keys(out).length ? out : null;
  }
  /* ---- Your accounts (Nov 4 2026, ADD 58) ---- */
  const ACCT_KINDS = {
    domain: ['Domain', 'Your website address.'], hosting: ['Hosting', 'Where your site lives.'], google: ['Google Business Profile', 'How you show up on Google and Maps.'],
    stripe: ['Stripe', 'Where your payments arrive.'], booking: ['Booking tool', 'Where your bookings are kept.'], newsletter: ['Newsletter', 'Where your newsletter is written and sent.'],
    instagram: ['Instagram', 'Yours to post on.'], facebook: ['Facebook', 'Yours to post on.'], email: ['Email', 'Your mailbox.'], other: ['Another account', '']
  };
  const ACCT_HOLDERS = { you: 'You hold the login.', taya: 'Taya manages the login for you.', both: 'You and Taya can both sign in.' };
  const ACCT_ICONS = { domain: 'i-globe', stripe: 'i-receipt', booking: 'i-cal', newsletter: 'i-mail' };
  function cleanAccounts(list) {
    const out = arr(list).slice(0, 12).map((r) => {
      if (!r || typeof r !== 'object' || !ACCT_KINDS[str(r.kind, 20)] || !ACCT_HOLDERS[str(r.holder, 10)]) return null;
      const o = { kind: str(r.kind, 20), holder: str(r.holder, 10), where: str(r.where, 40), url: safeUrl(r.url), howto: safeUrl(r.howto), note: str(r.note, 140), renews_on: '', login_user: str(r.login_user, 80) };
      if (/^\d{4}-\d{2}-\d{2}$/.test(str(r.renews_on, 10))) o.renews_on = str(r.renews_on, 10);
      return o;
    }).filter(Boolean);
    return out.length ? out : null;
  }
  // (Nov 4 2026, ADD 71) their Google review link: https on a Google host only, else nothing (no link, no row)
  function cleanReviewLink(u) {
    const s = safeUrl(u);
    if (!s) return '';
    try { const h = new URL(s).hostname.toLowerCase(); return h === 'g.page' || h === 'maps.app.goo.gl' || h === 'google.com' || h.endsWith('.google.com') ? s : ''; } catch (e) { return ''; }
  }
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const acctDate = (iso) => { const p = iso.split('-'); return MONTHS[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0]; };
  // "renews on <date>, in your <registrar> account": it says where the renewal happens, not that we do it
  const acctRenews = (a) => 'Renews on ' + acctDate(a.renews_on) + (a.where ? ', in your ' + a.where + ' account' : ', in your account') + '.';
  /* ---- Coming up (Nov 4 2026, ADD 61) ---- */
  function cleanComing(c) {
    if (!c || typeof c !== 'object') return null;
    const day = (s) => /^\d{4}-\d{2}-\d{2}$/.test(str(s, 10));
    const launch = c.launch && day(c.launch.on) && str(c.launch.text, 120) ? { on: str(c.launch.on, 10), text: str(c.launch.text, 120) } : null;
    const p = c.payment;
    const payment = p && ['balance', 'care', 'care_start'].includes(p.kind) && str(p.text, 160) ? { kind: p.kind, text: str(p.text, 160) } : null;
    return launch || payment ? { launch: launch, payment: payment } : null;
  }
  function renderComing() {
    const sec = $('#sec-coming');
    const body = $('#coming-body');
    const c = me && me.coming_up;
    if (!c) { setHidden(sec, true); body.replaceChildren(); return; }
    const rows = [];
    if (c.launch) rows.push(['i-cal', c.launch.text, 'project', 'Take me to your project']);
    if (c.payment) rows.push(['i-receipt', c.payment.text, 'payments', 'Take me to payments']);
    body.replaceChildren(...rows.map((r) => {
      const li = make('li', 'coming-row');
      const i = make('span', 'ico'); i.setAttribute('aria-hidden', 'true'); i.append(icon(r[0]));
      li.append(i, make('p', 'coming-line', r[1]));
      // (Nov 6 2026) every line in Coming up has a "Take me there" button to the page where it lives
      if (r[2] && PAGES.some((pg) => pg.id === r[2])) {
        const acts = make('div', 'acct-acts');
        const b = make('button', 'open-btn', null);
        b.type = 'button'; b.dataset.read = '1';
        b.setAttribute('aria-label', r[3]);
        b.append(make('span', null, 'Take me there'));
        b.addEventListener('click', () => goPage(r[2]));
        acts.append(b); li.append(acts);
      }
      return li;
    }));
    setHidden(sec, false);
  }
  function renderAccounts() {
    const sec = $('#sec-accounts');
    const body = $('#acct-body');
    const list = me && me.accounts;
    const review = me && me.review_link;
    if (!list && !review) { setHidden(sec, true); body.replaceChildren(); return; }
    const rows = (list || []).map((a) => {
      const li = make('li', 'acct-row');
      const i = make('span', 'ico'); i.setAttribute('aria-hidden', 'true'); i.append(icon(ACCT_ICONS[a.kind] || 'i-key'));
      const k = ACCT_KINDS[a.kind];
      const title = k[0] + (a.where && k[0].toLowerCase().indexOf(a.where.toLowerCase()) < 0 ? ', ' + a.where : '');
      const nm = make('p', 'acct-name');
      if (a.url) {
        // (Nov 4 2026, ADD 62) the title is the link to that service's sign-in page
        const l = make('a', 'acct-link', title);
        l.href = a.url; l.target = '_blank'; l.rel = 'noopener noreferrer';
        l.dataset.read = '1'; // opens another site: stays on in a Studio preview
        l.setAttribute('aria-label', 'Sign in to your ' + k[0].toLowerCase() + ' (opens in a new tab)');
        nm.append(l);
      } else nm.textContent = title;
      li.append(i, nm);
      if (k[1]) li.append(make('p', 'acct-line', k[1]));
      li.append(make('p', 'acct-holder', ACCT_HOLDERS[a.holder]));
      if (a.login_user) { // the user name or email only, hidden until the little eye is tapped
        const row = make('p', 'acct-user'), val = make('span', 'acct-user-val', '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022');
        const eye = make('button', 'acct-eye'), NS = 'http://www.w3.org/2000/svg';
        eye.type = 'button'; eye.dataset.read = '1'; eye.setAttribute('aria-pressed', 'false'); eye.setAttribute('aria-label', 'Show the sign-in name');
        const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
        const pa = document.createElementNS(NS, 'path'); pa.setAttribute('d', 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z'); pa.setAttribute('class', 'eye-lid');
        const ci = document.createElementNS(NS, 'circle'); ci.setAttribute('cx', '12'); ci.setAttribute('cy', '12'); ci.setAttribute('r', '3');
        const sl = document.createElementNS(NS, 'path'); sl.setAttribute('d', 'M4 20L20 4'); sl.setAttribute('class', 'eye-slash');
        svg.append(pa, ci, sl); eye.append(svg);
        eye.addEventListener('click', () => {
          const on = eye.getAttribute('aria-pressed') !== 'true';
          eye.setAttribute('aria-pressed', on ? 'true' : 'false');
          eye.setAttribute('aria-label', on ? 'Hide the sign-in name' : 'Show the sign-in name');
          val.textContent = on ? a.login_user : '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022';
        });
        row.append('Sign in as: ', val, eye); li.append(row);
      }
      if (a.renews_on) li.append(make('p', 'acct-renew', acctRenews(a)));
      if (a.note) li.append(make('p', 'acct-note', a.note));
      if (a.howto) {
        const acts = make('div', 'acct-acts');
        [[a.howto, 'How to', 'how to use your ' + k[0].toLowerCase()]].forEach(([u, label, aria]) => {
          if (!u) return;
          const l = make('a', 'open-btn', null);
          l.href = u; l.target = '_blank'; l.rel = 'noopener noreferrer';
          l.dataset.read = '1'; // opens another site: stays on in a Studio preview
          l.setAttribute('aria-label', label + ': ' + aria + ' (opens in a new tab)');
          l.append(make('span', null, label), icon('i-out'));
          acts.append(l);
        });
        li.append(acts);
      }
      return li;
    });
    if (review) { // (ADD 71) shown first: the thing they hand to customers
      const li = make('li', 'acct-row');
      const i = make('span', 'ico'); i.setAttribute('aria-hidden', 'true'); i.append(icon('i-leaf'));
      li.append(i, make('p', 'acct-name', 'Your Google review link'));
      li.append(make('p', 'acct-line', 'Share this link with your customers, and they can leave you a Google review in a few taps.'));
      const acts = make('div', 'acct-acts');
      const b = make('button', 'open-btn', null);
      b.type = 'button'; b.dataset.read = '1';
      b.setAttribute('aria-label', 'Copy your Google review link');
      b.append(make('span', null, 'Copy link'));
      b.addEventListener('click', () => bkitCopy(review, 'your review link'));
      acts.append(b); li.append(acts);
      rows.unshift(li);
    }
    body.replaceChildren(...rows);
    setHidden(sec, false);
  }
  // the bar is dark: a logo made for dark ground sits on it as it is; one made for light paper sits on a small paper plate.
  // No picture, a failed picture, or no name yet: the business name, as before.
  function applyHeaderLogo(brand, biz) {
    const host = $('#top-brand');
    let img = $('#top-logo');
    const l = brand && brand.logos && (brand.logos.dark || brand.logos.light);
    const src = l ? logoSrc(l) : '';
    if (!src || !biz) { if (img) img.remove(); host.classList.remove('has-logo'); return; }
    if (!img) {
      img = make('img', 'logo biz-logo');
      img.id = 'top-logo';
      img.decoding = 'async';
      img.addEventListener('error', () => { img.remove(); host.classList.remove('has-logo'); });
      host.insertBefore(img, $('#top-wm'));
    }
    img.alt = biz;
    img.classList.toggle('on-plate', !(brand.logos && brand.logos.dark));
    if (img.getAttribute('src') !== src) img.src = src;
    host.classList.add('has-logo');
  }
  // Oct 16 2026: their own accent color, only when Taya has set one (me.brand.accent, a strict #rrggbb). It touches only
  // the small accents (italic heading words, link underlines, the Heads up edge, small icons, the focus ring, and the
  // current tab's line when it shows on the bar). portal-brand.js works out a shade that reads at 4.5:1 on the paper;
  // white, greys, or a color with no readable shade keep Web Faery's own look. Gold, teal and red (needs you, done,
  // trouble), text colors, fonts and layout stay as they are (portal.css, "brand accent").
  function applyAccent(accent) {
    const html = document.documentElement;
    ['--wf-b-brand', '--wf-b-brand-bar'].forEach((v) => html.style.removeProperty(v));
    html.removeAttribute('data-wf-brand');
    html.removeAttribute('data-wf-brand-bar');
    const B = window.WFBrand;
    if (!accent || !B || typeof accent !== 'string') return;
    const css = getComputedStyle(html);
    const papers = ['--wf-b-sheet', '--wf-b-bg'].map((v) => css.getPropertyValue(v).trim().toLowerCase()).filter((x) => B.parse(x));
    const bar = css.getPropertyValue('--wf-night').trim().toLowerCase();
    const p = B.pick(accent, { papers: papers.length === 2 ? papers : B.PAPERS, bar: B.parse(bar) ? bar : B.BAR });
    if (!p) return;
    html.style.setProperty('--wf-b-brand', p.text);
    html.setAttribute('data-wf-brand', p.darkened ? 'darker' : 'own');
    if (p.bar) { html.style.setProperty('--wf-b-brand-bar', p.bar); html.setAttribute('data-wf-brand-bar', ''); }
  }
  const heroSignedOut = () => hero('Your project', 'Come on ', 'in.', 'I’ll send a little code to your email, so there is no password to remember. If you like, you can choose a password once you are in.');

  /* ================= the pages (Oct 14 2026): one short page per area, with tabs =================
     Every section in #v-project says which page it belongs to (data-page). A page shows in the tabs when any of its
     sections is there for this client (hidden on a section still means "they don't have it"); the page that's open
     shows its sections and the others step aside (.off-page). The address names the page (#orders, #payments), and
     Bookings and Newsletter keep their own sub-tab addresses (#bookings-hours, #newsletter-sent), so a link or a
     reload opens the same place. On a phone the tabs sit in a dock at the bottom: up to five, or the first four
     and More. Ask Taya (asking for a change) is the bar's own button. */
  const PAGES = [
    { id: 'project', label: 'Web Faery', short: 'Web Faery', icon: 'i-star' }, // (Nov 16 2026, Pollen) the page about their build and me is called Web Faery
    { id: 'orders', label: 'Orders', icon: 'i-box' },
    { id: 'products', label: 'Products', icon: 'i-leaf' },
    { id: 'codes', label: 'Codes', icon: 'i-tag' },
    { id: 'bookings', label: 'Bookings', icon: 'i-cal' },
    { id: 'gifts', label: 'Gift certificates', short: 'Gifts', icon: 'i-gift' },
    { id: 'newsletter', label: 'Newsletter', icon: 'i-mail' },
    { id: 'visitors', label: 'Visitors', icon: 'i-bars' },
    { id: 'receipts', label: 'Receipts', icon: 'i-tray' },
    { id: 'guide', label: 'How it all works', short: 'How it works', icon: 'i-path' },
    { id: 'papers', label: 'Business papers', short: 'Papers', icon: 'i-doc' },
    { id: 'messages', label: 'Messages', icon: 'i-talk' },
    { id: 'resources', label: 'Resources', icon: 'i-play' },
    { id: 'brand', label: 'Brand kit', short: 'Brand', icon: 'i-palette' },
    { id: 'accounts', label: 'Your accounts', short: 'Accounts', icon: 'i-key' },
    { id: 'payments', label: 'Payments', icon: 'i-receipt' },
    { id: 'webfaery', label: 'Web Faery', icon: 'i-star' },
    { id: 'ask', label: 'Ask Taya', icon: 'i-ask' }
  ];
  const SHOP_PAGES = ['orders', 'products', 'codes', 'bookings', 'gifts', 'newsletter'];
  let page = 'project';
  let landed = false;
  let autoUntil = 0;
  let autoPage = ''; // (Nov 19 2026) the page the portal opened on by itself; cleared once they choose a page or it lands on a tool
  // (Nov 11 2026) no Home page: the portal opens on Your project while we build, and on their first tool once live
  // (their project is then in the Web Faery tab). The gold count on that tab says what's waiting.
  // Still being built: Your project. Launched (settling in, or in care): their shop if they have one, else their bookings,
  // else their first tool; with no tools at all, Your project.
  const landing = () => {
    const launched = !!me && stageIndex(me.timeline.current) >= 5;
    if (!launched) return 'project';
    // (Nov 19 2026) a client who has booking on opens on Bookings; a per-client landing tab (me.landing_tab) wins if one is set
    if (me && me.landing_tab && pageHas(me.landing_tab)) return me.landing_tab;
    const tool = ['bookings', 'orders'].find(pageHas) || barIds().find((id) => TOOL_RANK.includes(id));
    return tool || 'project';
  };
  let pagesSig = '';
  // (Nov 16 2026) the project page is now called Web Faery; while it sits on the bar itself, the catch-all tab beside it says More
  const pageInfo = (id) => {
    const p = PAGES.find((x) => x.id === id) || PAGES[0];
    return id === 'webfaery' && barIds().includes('project') ? Object.assign({}, p, { label: 'More', short: 'More', icon: 'i-more' }) : p;
  };
  const pageHas = (id) => id === 'project' ? true : $$('#v-project > [data-page="' + id + '"]').some((el) => !el.hidden);
  // the order: while we build, their project comes right after Home; once the site is live, their own shop,
  // booking or newsletter comes first (that's what they'll open most)
  // (Nov 11 2026) The bottom bar is their tools: the four they use most (orders, bookings, products, newsletter,
  // visitors, gifts, codes, in that order, for what they have). A fifth tab, Web Faery, holds everything about their
  // project with me (to-dos, payments, papers, brand, accounts, how-tos) and any tool that didn't fit. While we build
  // and they have no tools yet, the bar is filled from their project pages instead. Messages has no tab: the
  // Ask Taya button opens it. There is no Home page: the portal opens on Your project.
  const TOOL_RANK = ['orders', 'bookings', 'products', 'newsletter', 'visitors', 'gifts', 'codes'];
  function wfOrder() {
    const live = !!me && (me.timeline.current === 'care' || me.timeline.current === 'resting');
    return (live ? ['payments', 'guide', 'papers', 'receipts', 'brand', 'accounts', 'resources', 'project'] : ['project', 'guide', 'payments', 'papers', 'brand', 'accounts', 'resources', 'receipts']).filter(pageHas);
  }
  function barIds() {
    const tools = TOOL_RANK.filter(pageHas);
    const bar = tools.slice(0, 4);
    if (bar.length < 4) wfOrder().forEach((id) => { if (bar.length < 4) bar.push(id); });
    return bar;
  }
  function hubGroups() {
    const bar = barIds();
    return { tools: TOOL_RANK.filter((id) => pageHas(id) && !bar.includes(id)), wf: wfOrder().filter((id) => !bar.includes(id)) };
  }
  function pageList() {
    const bar = barIds(), g = hubGroups();
    const hub = g.tools.length || g.wf.length || bloomList().length || noteRows().length || !!(me && me.care_autostart_on && !me.care_stopped_on) || !!(me && me.calls && me.calls.upcoming.length) ? ['webfaery'] : [];
    const order = bar.concat(hub, g.tools, g.wf, ['messages']);
    return order.filter((id, k) => (id === 'webfaery' || pageHas(id) || (id === 'messages' && pageHas('ask'))) && order.indexOf(id) === k).map(pageInfo);
  }
  // which page the address names: #orders, #bookings-hours, #newsletter-sent, or a section's own id
  function hashPage() {
    const h = (location.hash || '').slice(1);
    if (h === 'ask') return 'messages'; // the old Ask Taya address
    if (/^bookings(?:-[a-z]+)?$/.test(h)) return 'bookings';
    if (/^newsletter(?:-[a-z]+)?$/.test(h)) return 'newsletter';
    if (/^receipts(?:-[a-z]+)?$/.test(h)) return 'receipts';
    if (/^sec-[a-z]+$/.test(h)) { const el = document.getElementById(h); return el && el.dataset.page ? el.dataset.page : ''; }
    return PAGES.some((x) => x.id === h) ? h : '';
  }
  // a little gold count on a tab: how many things there need them
  function pageCounts() {
    const n = {};
    if (!me) return n;
    const t = taps.mine();
    n.project = me.list.open.filter((x) => x.status !== 'sent' && !(x.kind === 'pay' && t[x.pay_key])).length;
    n.payments = me.pay.filter((x) => x.state === 'due' && x.url && !t[x.key]).length;
    if (shop) n.orders = countedOrders().filter((o) => !o.packed_on).length;
    return n;
  }
  // the orders that count on Home and the tab: once a shop is live, its old practice orders (Stripe test mode) stay
  // in the list but aren't real money or real parcels; while the shop is still in test mode, every order is practice
  function countedOrders() {
    if (!shop) return [];
    return shop.shop.test ? shop.orders : shop.orders.filter((o) => !o.test);
  }
  // a booking still waiting for its deposit (held 30 minutes) isn't a booking yet
  const realBooking = (b) => b.status !== 'canceled' && b.status !== 'pending';
  // set hidden only when it changes: the page watches hidden on its sections, and a same-value set still counts
  const setHidden = (el, v) => { if (el.hidden !== v) el.hidden = v; };
  function tabLink(p, n, inDock) {
    const a = make('a');
    a.href = '#' + p.id;
    a.dataset.page = p.id;
    a.append(icon(p.icon));
    if (inDock) a.append(make('span', 'lbl', p.short || p.label)); else a.append(p.label);
    if (n) {
      const c = make('span', 'cnt', String(n));
      c.append(make('span', 'sr-only', ' to do'));
      if (!inDock) a.append(' ');
      a.append(c);
    }
    // (Oct 20 2026) a quiet dot on Messages while a message from Taya waits unread
    if (p.id === 'messages' && msgUnread() > 0) a.append(msgDot());
    return a;
  }
  const msgUnread = () => (me && Number.isInteger(me.messages_unread) ? me.messages_unread : 0);
  function msgDot() {
    const n = msgUnread();
    const d = make('span', 'msg-dot');
    d.append(make('span', 'sr-only', n === 1 ? ', 1 new message' : ', ' + n + ' new messages'));
    return d;
  }
  function hideTabs() {
    pagesSig = '';
    landed = false;
    autoPage = '';
    $('#tabs').hidden = true;
    $('#dock').hidden = true;
    $('#more').hidden = true;
    $('#top').classList.remove('has-tabs');
    document.documentElement.classList.remove('wf-tabs');
    document.body.classList.remove('wf-tabs');
    const ask = $('#top-ask');
    if (ask) ask.remove();
    $$('#v-project > [data-page]').forEach((el) => el.classList.remove('off-page'));
  }
  // draw the tabs again when what this client has changes (their orders, bookings or newsletter come in a moment
  // after the project), then open the page the address asks for once it's there
  function syncPages() {
    if (!me || $('#v-project').hidden) return;
    const list = pageList();
    const barSet = barIds().concat(list.some((x) => x.id === 'webfaery') ? ['webfaery'] : []);
    const tabs = barSet.map(pageInfo);
    const counts = pageCounts();
    const grp = hubGroups();
    counts.webfaery = grp.tools.concat(grp.wf).reduce((s, id) => s + (counts[id] || 0), 0);
    const canAsk = pageHas('messages') || pageHas('ask');
    const sig = tabs.map((x) => x.id + ':' + (counts[x.id] || 0)).join(',') + (canAsk ? '|ask' : '') + '|m' + msgUnread() + '|bl' + bloomList().map((b) => b.id).join('');
    if (sig !== pagesSig) {
      pagesSig = sig;
      $('#tabs').replaceChildren(...tabs.map((x) => tabLink(x, counts[x.id] || 0, false)));
      const dockN = tabs.length <= 5 ? tabs.length : 4;
      renderHub(grp, counts);
      const inDock = tabs.slice(0, dockN), inMore = tabs.slice(dockN);
      const dockKids = inDock.map((x) => tabLink(x, counts[x.id] || 0, true));
      if (inMore.length) {
        const more = make('button');
        more.type = 'button';
        more.id = 'more-btn';
        more.setAttribute('aria-haspopup', 'dialog');
        more.setAttribute('aria-controls', 'more');
        more.dataset.pages = inMore.map((x) => x.id).join(' ');
        more.append(icon('i-more'), make('span', 'lbl', 'More'));
        const waiting = inMore.reduce((sum, x) => sum + (counts[x.id] || 0), 0);
        if (waiting) { const c = make('span', 'cnt', String(waiting)); c.append(make('span', 'sr-only', ' to do')); more.append(c); }
        else if (msgUnread() > 0 && inMore.some((x) => x.id === 'messages')) more.append(msgDot());
        more.addEventListener('click', openMore);
        dockKids.push(more);
      }
      $('#dock').replaceChildren(...dockKids);
      $('#more-list').replaceChildren(...inMore.map((x) => { const li = make('li'); li.append(tabLink(x, counts[x.id] || 0, false)); return li; }));
      // Ask Taya (Messages): the bar's button
      let ask = $('#top-ask');
      if (canAsk) {
        if (!ask) {
          ask = make('a', 'ask');
          ask.id = 'top-ask';
          ask.href = '#messages';
          ask.dataset.page = 'messages';
          $('#top-nav').prepend(ask);
        }
        ask.replaceChildren(icon('i-ask'), make('span', null, 'Ask Taya'));
        if (msgUnread() > 0) ask.append(msgDot());
      } else if (ask) ask.remove();
    }
    $('#tabs').hidden = false;
    $('#dock').hidden = false;
    $('#top').classList.add('has-tabs');
    document.documentElement.classList.add('wf-tabs');
    document.body.classList.add('wf-tabs');
    const want = hashPage();
    if (!landed) { landed = true; if (!want) { const lp = landing(); autoPage = lp; autoUntil = Date.now() + 15000; openPage(lp, { scroll: false }); return; } } // the first draw after signing in
    // their tools (bookings, orders) arrive a moment after the first draw: for the first 15 seconds, if they have not picked a page yet (no address, still on the page we opened), open the landing page again as it changes
    if (autoPage && !want && page === autoPage && Date.now() < autoUntil) { const lp = landing(); if (lp !== autoPage) { autoPage = lp; openPage(lp, { scroll: false }); return; } } else autoPage = '';
    if (want && want !== page && list.some((x) => x.id === want)) openPage(want, { scroll: true });
    else if (!list.some((x) => x.id === page)) openPage(landing(), { scroll: true });
    else openPage(page, { scroll: false });
  }
  // the Web Faery tab: a short list of everything about their project with me, and any tool that didn't fit the bar
  const HUB_SAY = {
    project: 'Your to-dos and where we are', payments: 'What’s paid and what’s coming', papers: 'Your agreement and business papers', guide: 'Your site, step by step',
    receipts: 'Receipts and records', brand: 'Your colors, fonts and logo', accounts: 'Your logins and where things live',
    resources: 'Short how-to videos', orders: 'Your orders', bookings: 'Your bookings', products: 'Your products',
    newsletter: 'Your newsletter', visitors: 'Who’s visiting your site', gifts: 'Gift certificates', codes: 'Discount codes'
  };
  // "See what else Web Faery can do" (Nov 11 2026): in the Web Faery tab, the tools this client doesn't have, as greyed
  // previews with made-up examples. Nothing in a preview works; the only thing to tap is "Ask Taya about this", which
  // opens Messages with one soft line typed in (never over words they already wrote). Shown the whole time, build included.
  // WORDING IS A PLACEHOLDER until the voice check and Pollen's OK.
  const BLOOM = [
    { id: 'shop', has: ['orders', 'products'], title: 'A small shop',
      say: 'Your products, your orders and what to pack, together in your portal.',
      mock: ['Speckled mug', '$28', '2 orders to pack'], ask: 'Hi Taya! I’d love a shop on my site. How would that work?' },
    { id: 'bookings', has: ['bookings'], title: 'Online booking',
      say: 'People can book a time with you online, and each booking comes with an Add to calendar button.',
      mock: ['Tuesday 10:30', '', 'A first visit'], ask: 'Hi Taya! Can people book appointments with me through my site? How does that work?' },
    { id: 'newsletter', has: ['newsletter'], title: 'A newsletter',
      say: 'You can write an update and send it to your list.',
      mock: ['Draft: Spring classes are open', '', ''], ask: 'Hi Taya! Can you help me start a newsletter? How would that work?' },
    { id: 'gifts', has: ['gifts'], title: 'Gift certificates',
      say: 'People can buy one on your site, and you can check any code’s balance in your portal.',
      mock: ['$50 certificate', '', 'For Sam'], ask: 'Hi Taya! Could I sell gift certificates on my site? How does that work?' }
  ];
  const bloomList = () => BLOOM.filter((b) => !b.has.some(pageHas));
  function askAbout(line) {
    goPage('messages');
    let tries = 0;
    const fill = () => {
      tries++;
      const rich = typeof msgRc !== 'undefined' && msgRc && msgRc.el ? msgRc.el.querySelector('[contenteditable]') : null;
      const plain = $('#in-msg');
      if (rich && !rich.closest('[hidden]')) {
        if (!rich.textContent.trim()) { rich.textContent = line; rich.dispatchEvent(new Event('input', { bubbles: true })); }
        return;
      }
      if (plain && !plain.hidden && !plain.disabled) {
        if (!plain.value.trim()) { plain.value = line; plain.dispatchEvent(new Event('input', { bubbles: true })); }
        return;
      }
      if (tries < 12) setTimeout(fill, 250);
    };
    setTimeout(fill, 150);
  }
  function renderBloom() {
    const box = $('#wf-bloom');
    if (!box) return;
    // Nov 13 2026 (Pollen): "hide see what else Web Faery can do right now for everyone". Switch back on by making this true.
    const BLOOM_SHOWN = false;
    if (!BLOOM_SHOWN) { box.hidden = true; box.replaceChildren(); return; }
    const list = bloomList();
    box.hidden = !list.length;
    if (!list.length) { box.replaceChildren(); return; }
    const head = make('h3', 'small-h', 'See what else Web Faery can do');
    const lede = make('p', 'bloom-lede', 'These are other things a Web Faery site can do. They are previews with made-up examples, so nothing here works yet.');
    const ul = make('ul', 'bloom-list');
    list.forEach((b) => {
      const li = make('li', 'bloom-card');
      const top = make('div', 'bloom-top');
      top.append(make('h4', 'bloom-title', b.title), make('span', 'bloom-tag', 'Preview'));
      const mock = make('div', 'bloom-mock');
      mock.setAttribute('aria-hidden', 'true');
      mock.setAttribute('inert', '');
      const row = make('div', 'bloom-row');
      row.append(make('b', null, b.mock[0]), make('span', null, b.mock[1]));
      mock.append(row);
      if (b.mock[2]) mock.append(make('small', null, b.mock[2]));
      const ask = make('button', 'later bloom-ask', 'Ask Taya about this');
      ask.type = 'button';
      ask.setAttribute('aria-label', 'Ask Taya about ' + b.title.toLowerCase());
      ask.addEventListener('click', () => askAbout(b.ask));
      li.append(top, make('p', 'bloom-say', b.say), mock);
      if (pageHas('messages') || pageHas('ask')) li.append(ask); // Messages isn't there for every client yet
      ul.append(li);
    });
    box.replaceChildren(head, lede, ul);
  }
  function renderHub(grp, counts) {
    const box = $('#wf-hub');
    if (!box) return;
    const group = (title, ids) => {
      if (!ids.length) return null;
      const wrap = make('div', 'wf-group');
      if (title) wrap.append(make('h3', 'small-h', title));
      const ul = make('ul', 'ledger');
      ids.forEach((id) => {
        const li = make('li');
        const a = make('a', 'row-link');
        a.href = '#' + id;
        const what = make('span', 'what');
        what.append(make('b', null, pageInfo(id).label));
        if (HUB_SAY[id]) what.append(make('small', null, HUB_SAY[id]));
        a.append(what);
        if (counts[id]) { const c = make('span', 'cnt', String(counts[id])); c.append(make('span', 'sr-only', ' to do')); a.append(c); }
        a.append(make('span', 'go', ''));
        li.append(a);
        ul.append(li);
      });
      wrap.append(ul);
      return wrap;
    };
    box.replaceChildren(...[group(grp.tools.length ? 'More of your tools' : '', grp.tools), group(grp.tools.length ? 'Web Faery' : '', grp.wf)].filter(Boolean));
    const hh = $('#h-wf');
    if (hh) hh.hidden = !box.children.length;
    renderBloom();
  }
  function openPage(id, how) {
    how = how || {};
    if (!pageList().some((x) => x.id === id)) id = landing();
    page = id;
    $$('#v-project > [data-page]').forEach((el) => el.classList.toggle('off-page', el.dataset.page !== id));
    $('#hello').hidden = !$('#v-project').hidden && id !== 'project';
    // a page that lives in the Web Faery tab (or a tool that didn't fit the bar) lights that tab, and shows a way back
    const grp = hubGroups(), inHub = grp.tools.includes(id) || grp.wf.includes(id);
    const lit = inHub ? 'webfaery' : id;
    $$('#tabs a, #dock a, #more-list a, #top-ask').forEach((a) => {
      if (a.dataset.page === lit) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    const back = $('#wf-back');
    if (back) back.hidden = !inHub;
    const more = $('#more-btn');
    if (more) { if (more.dataset.pages.split(' ').includes(id)) more.setAttribute('aria-current', 'page'); else more.removeAttribute('aria-current'); }
    document.title = pageInfo(id).label + ' · Web Faery';
    if (how.scroll) window.scrollTo(0, 0);
    // a narrow screen with many tabs: the open one slides into view, and a soft fade shows there are more
    const bar = $('#tabs'), cur = $('#tabs a[aria-current]');
    if (cur && bar.scrollWidth > bar.clientWidth + 1) bar.scrollLeft = Math.max(0, cur.offsetLeft - (bar.clientWidth - cur.offsetWidth) / 2);
    tabsEdges();
    if (id === 'messages') msgOpened(); // (Oct 20 2026) their thread loads when they open it (that's when Taya's are read)
  }
  function tabsEdges() {
    const bar = $('#tabs');
    bar.classList.toggle('more-left', bar.scrollLeft > 2);
    bar.classList.toggle('more-right', bar.scrollLeft + bar.clientWidth < bar.scrollWidth - 2);
  }
  // from a button inside the page (See payments, a Needs you row): the address follows, like a tab
  function goPage(id) {
    if (hashPage() !== id) { try { history.pushState(null, '', location.pathname + location.search + '#' + id); } catch (e) { /* fine */ } }
    openPage(id, { scroll: true });
  }
  function openMore() {
    $('#more').hidden = false;
    const first = $('#more-list a');
    if (first) first.focus();
  }
  function closeMore(back) {
    if ($('#more').hidden) return;
    $('#more').hidden = true;
    if (back) focusEl($('#more-btn'));
  }
  // a section shown or hidden (their orders, bookings and the rest arrive a moment after the project, and a quiet
  // refresh can change what they have): draw Needs you and the tabs again, once per frame at most
  let pagesQueued = false;
  function pagesSoon() {
    if (pagesQueued) return;
    pagesQueued = true;
    requestAnimationFrame(() => { pagesQueued = false; if (me) { renderNeeds(); syncPages(); } });
  }
  function wirePages() {
    // only a real change counts (setting hidden to what it already was still makes a record)
    new MutationObserver((recs) => {
      if (recs.some((r) => r.target.parentElement === $('#v-project') && (r.oldValue !== null) !== r.target.hasAttribute('hidden'))) pagesSoon();
    }).observe($('#v-project'), { attributes: true, attributeFilter: ['hidden'], attributeOldValue: true, subtree: true });
    // the address changed (a tab, Back or Forward): open the page it names; no # at all is Home
    const followAddress = () => {
      closeMore(false);
      if (!me || $('#v-project').hidden) return;
      const want = hashPage() || ((location.hash || '').length <= 1 ? landing() : '');
      if (!want || want === page) return;
      openPage(want, { scroll: true });
      focusEl($('#main'), true);
      announce(pageInfo(page).label);
    };
    window.addEventListener('hashchange', followAddress);
    window.addEventListener('popstate', followAddress);
    $('#tabs').addEventListener('scroll', tabsEdges, { passive: true });
    window.addEventListener('resize', tabsEdges);
    $('#more-close').addEventListener('click', () => closeMore(true));
    $('#more').addEventListener('click', (e) => { if (e.target === $('#more') || e.target.closest('a')) closeMore(false); });
    $('#more').addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMore(true); });
  }

  /* ---- Needs you (Home): the few things waiting on them right now, each a row that opens its page ---- */
  // "Notifications from me" (Nov 18 2026): first on the Web Faery page, what Taya needs them to do. Rows come from three places:
  // their payments that are due now with a pay link (the subscription first, even after its start date has passed), then any
  // open to-do Taya flagged as a notice (the flag is a PROPOSED server field). The Payments card keeps the money detail; this is the nudge.
  // A flagged to-do whose link is the subscription's own pay link stands in for that row, so the same thing isn't shown twice.
  function noteRows() {
    if (!me || !me.pay) return [];
    const t = taps.mine();
    const rows = [];
    const notices = me.list.open.filter((x) => x.notice && x.status !== 'sent' && !(x.kind === 'pay' && t[x.pay_key]));
    const care = me.pay.find((p) => p.key === 'care');
    const careDue = !!care && care.state === 'due' && !me.care_stopped_on && !!care.url;
    const careFed = careDue && notices.some((x) => x.url && x.url === care.url);
    if (careDue && !careFed) {
      const d = care.starts_on ? shortDate(care.starts_on) : '';
      rows.push({ key: 'care', title: 'Start your Web Faery subscription', date: d ? (isPast(care.starts_on) ? 'Was set to start ' : 'Starts ') + d : '', url: care.url, label: 'Start my subscription', pay: 'care' });
    }
    // (Nov 19 2026) the getting-started video from Pollen stands in for the getting-started call (a call is still possible on request): a row only once an approved video is set in wf-videos.js
    const sv = startVideo();
    if (sv && stageIndex(me.timeline.current) <= 3) rows.push({ key: 'video-start', title: 'Watch my getting-started video', date: sv.minutes ? sv.minutes + ' minutes. How it all works, and picking your build.' : 'How it all works, and picking your build.', url: START_PAGE + '#video', label: 'Watch' });
    // (Nov 19 2026) book a call with Taya: the launch call (60 minutes, required for Color and Advance, optional for Pocket) as the build nears launch. The getting-started call is on request only.
    const cl = me.calls;
    if (cl) {
      const idx = stageIndex(me.timeline.current), build = me.client.build, kept = !!(me.care_stopped_on);
      const has = (k) => cl.types.find((t) => t.kind === k), booked = (k) => cl.upcoming.some((u) => u.kind === k);
      if (has('launch') && !booked('launch') && idx >= 3 && idx <= 5 && !kept) rows.push({ key: 'call-launch', call: true, title: 'Book your launch call', date: has('launch').minutes + ' minutes. ' + (build === 'maiden' ? 'Optional.' : 'Part of your build, and launch doesn’t wait for it.'), url: cl.book_url, label: 'Book a time' });
    }
    me.pay.forEach((p) => {
      const agree = p.key === 'deposit' && p.state === 'due' && me.care_deposit_live; // the agreement words come first, on the Payments page
      if ((p.key === 'deposit' || p.key === 'balance') && p.state === 'due' && (p.url || agree) && !t[p.key]) {
        rows.push({ key: p.key, title: p.key === 'deposit' ? 'Pay the deposit' : 'Pay the second half', date: p.key === 'balance' ? 'Due at launch' : '', url: agree ? '' : p.url, page: agree ? 'payments' : '', label: p.key === 'deposit' ? 'Pay the deposit' : 'Pay the second half', pay: p.key });
      }
    });
    notices.forEach((x) => {
      const d = x.due_on ? shortDate(x.due_on) : '';
      const paying = x.kind === 'pay' || (care && x.url && x.url === care.url);
      rows.push({ key: 'n' + x.id, title: x.title, date: d ? (isPast(x.due_on) ? 'Was due ' : 'Due ') + d : '', url: x.url || '', label: paying ? 'Start my subscription' : x.url ? 'Open' : 'See my list', pay: paying && x.url ? 'care' : '' });
    });
    return rows;
  }
  let notesSig = null;
  function renderNotes() {
    const sec = $('#sec-notes');
    if (!sec) return;
    const rows = noteRows();
    const sig = JSON.stringify(rows.map((r) => [r.key, r.title, r.date, r.url, r.label, r.page || '']));
    if (sig !== notesSig) {
      notesSig = sig;
      $('#wf-notes').replaceChildren(...rows.map((r) => {
        const li = make('li', 'wf-note');
        const what = make('span', 'what');
        what.append(make('b', null, r.title));
        if (r.date) what.append(make('small', null, r.date));
        li.append(what);
        if (r.call && DEMO) {
          const b = make('button', 'btn small', r.label); b.type = 'button';
          b.addEventListener('click', () => {
            const k = 'launch', t = me.calls.types.find((x) => x.kind === k);
            me.calls.upcoming.push({ kind: k, name: k === 'start' ? 'Getting started call' : 'Launch call', minutes: t ? t.minutes : 30, when: (() => { const d = new Date(); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); return 'Mon, ' + MON[d.getMonth()] + ' ' + d.getDate() + ', 11:00 AM'; })(), meet: 'https://meet.google.com/abc-defg-hij' });
            toast('Preview: this is where the booking page opens.'); renderNotes(); renderNeeds();
          });
          li.append(b);
        } else if (r.url) li.append(outLink(r.url, r.label, r.call ? 'btn small' : 'btn small', r.pay ? 'Stripe so you can pay' : r.call ? 'your booking page' : 'a link from me', r.pay));
        else { const b = make('button', 'btn small secondary', r.label); b.type = 'button'; b.dataset.read = '1'; b.addEventListener('click', () => goPage(r.page || 'project')); li.append(b); }
        return li;
      }));
      pagesSig = null; // the Web Faery page may now exist, or not
    }
    setHidden(sec, !rows.length);
    // your calls (Nov 19 2026): the calls they have booked, with the time and the Meet link
    const cc = $('#sec-calls');
    if (cc) {
      const list = (me && me.calls && me.calls.upcoming) || [];
      if (list.length) {
        $('#calls-list').replaceChildren(...list.map((u) => {
          const li = make('li', 'wf-call');
          const what = make('span', 'what'); what.append(make('b', null, (u.name || (u.kind === 'start' ? 'Getting started call' : 'Launch call'))), make('small', null, u.when + ' Pacific time, ' + u.minutes + ' minutes'));
          li.append(what);
          if (u.meet) li.append(outLink(u.meet, 'Join on Google Meet', 'btn small', 'Google Meet', ''));
          else li.append(make('small', 'wf-call-note', 'I’ll email you the link to join.'));
          return li;
        }));
        const ch = $('#calls-change'); ch.href = me.calls.book_url;
      }
      setHidden(cc, !list.length);
    }
    // care auto-start (Nov 18 2026): once they have paid the deposit by bank, a calm line says when care starts
    const cs = $('#sec-carestart');
    if (cs) {
      const on = !!(me && me.care_autostart_on && !me.care_stopped_on);
      if (on) $('#carestart-line').textContent = careStartsLine();
      setHidden(cs, !on);
    }
  }
  function needRow(pageId, due, title, sub) {
    const li = make('li');
    const a = make('a', 'row-link');
    a.href = '#' + pageId;
    const mk = make('span', 'mark' + (due ? ' due' : ''));
    mk.setAttribute('aria-hidden', 'true');
    const what = make('span', 'what');
    what.append(make('b', null, title));
    if (sub) what.append(make('small', null, sub));
    a.append(mk, what, make('span', 'go', pageInfo(pageId).label));
    li.append(a);
    return li;
  }
  // numbers at a glance: their bookings this coming week, their orders this month, what's still on gift certificates
  let glanceSig = null;
  function renderGlance() {
    const sec = $('#sec-glance');
    const cells = [];
    if (bk) {
      const week = Date.now() + 7 * 24 * 3600 * 1000;
      const n = bk.upcoming.filter((b) => realBooking(b) && Date.parse(b.starts_at) < week).length;
      cells.push(['Bookings', String(n), 'the next 7 days']);
    }
    if (shop) {
      const month = todayISO.slice(0, 7);
      const these = countedOrders().filter((o) => o.day.slice(0, 7) === month);
      const cents = these.reduce((sum, o) => sum + (toCents(o.total) || 0), 0);
      // a shop still in test mode: say so, it's practice money
      cells.push([shop.shop.test ? 'Practice orders this month' : 'Orders this month', '$' + Math.round(cents / 100).toLocaleString('en-US'), plural(these.length, 'order', 'orders')]);
    }
    // what's still on their gift certificates (the server sends it as money, "$0.00" when nothing is left)
    if (gifts && (toCents(gifts.outstanding) || 0) > 0) cells.push(['Gift certificates', gifts.outstanding, 'still to be used']);
    // their site's visitors (Oct 15 2026), when it's counted
    if (visits) cells.push(['Visitors', vsNum(visits.visitors), visits.since && visits.since > visits.from ? 'since ' + shortDate(visits.since) : 'the last 30 days']);
    // draw only when something changed (Needs you and the tabs call this often)
    const sig = JSON.stringify(cells);
    if (sig !== glanceSig) {
      glanceSig = sig;
      $('#glance').replaceChildren(...cells.map(([label, big, small]) => {
        const d = make('div');
        d.append(make('dt', null, label), make('dd', null, big));
        if (small) d.append(make('dd', 'd', small));
        return d;
      }));
    }
    setHidden(sec, !cells.length);
  }
  let needsSig = null;
  function renderNeeds() {
    const sec = $('#sec-needs');
    if (!me) { setHidden(sec, true); return; }
    const t = taps.mine();
    const rows = []; // [page, due, title, small words]
    // (Oct 20 2026) a message from Taya they haven't opened yet: "1 new message", first
    const unreadMsgs = msgUnread();
    if (unreadMsgs > 0 && pageHas('messages')) rows.push(['messages', true, plural(unreadMsgs, 'new message', 'new messages'), 'From Taya']);
    const open = me.list.open.filter((x) => x.status !== 'sent' && !(x.kind === 'pay' && t[x.pay_key]));
    open.slice(0, 4).forEach((x) => rows.push([x.kind === 'pay' ? 'payments' : 'project', true, x.title, x.detail]));
    if (open.length > 4) rows.push(['project', false, plural(open.length - 4, 'more thing', 'more things') + ' on your list', '']);
    if (shop) {
      const toPack = countedOrders().filter((o) => !o.packed_on);
      if (toPack.length) {
        const o = toPack[0];
        const first = o.items[0] ? o.items[0].title + (o.items.length > 1 ? ' and more' : '') : '';
        const where = [o.city, o.state].filter(Boolean).join(', ');
        rows.push(['orders', true, plural(toPack.length, 'order', 'orders') + ' to pack',
          [first, where ? 'to ' + where : '', shortDate(o.day)].filter(Boolean).join(' · ')]);
      }
    }
    if (bk) {
      const next = bk.upcoming.find(realBooking);
      if (next) {
        const at = Date.parse(next.starts_at);
        const soon = !isNaN(at) && at - Date.now() < 36 * 3600 * 1000;
        rows.push(['bookings', soon, 'Next: ' + next.when, [next.service_name, next.name].filter(Boolean).join(' · ')]);
      }
    }
    renderGlance();
    renderNotes();
    renderGuide();
    // draw the rows only when they changed, so a row being pressed or focused stays put under the finger
    const sig = JSON.stringify(rows);
    if (sig !== needsSig) {
      needsSig = sig;
      $('#needs').replaceChildren(...rows.map((r) => needRow(r[0], r[1], r[2], r[3])));
    }
    setHidden($('#needs'), !rows.length);
    // nothing waiting: a calm line, unless their turn on the mockup is right above it
    setHidden($('#needs-calm'), rows.length > 0);
    setHidden(sec, true); // (Nov 11 2026) no Needs you card: the count on the tab and the to-do list say it
  }

  /* ================= signing in ================= */
  function toEmailStep(notice, moveFocus) {
    me = null;
    shop = null;
    codes = null;
    gifts = null;
    giftNow = null;
    $('#sec-orders').hidden = true;
    $('#sec-codes').hidden = true;
    $('#sec-gifts').hidden = true;
    $('#gift-card').hidden = true;
    $('#in-gift-code').value = '';
    bk = null;
    $('#sec-bookings').hidden = true;
    visits = null;
    visitsSoon = false;
    $('#sec-visits').hidden = true;
    $('#sec-brand').hidden = true;
    $('#bkit-body').replaceChildren();
    $('#sec-accounts').hidden = true;
    $('#acct-body').replaceChildren();
    $('#sec-coming').hidden = true;
    $('#coming-body').replaceChildren();
    google = null;
    $('#sec-google').hidden = true;
    rcReset();
    cqReset();
    papers = null;
    papersAt = 0;
    ppUpload = null;
    ppAsk = '';
    ppEditing = '';
    $('#pp-list').replaceChildren();
    ppOpenForm(false);
    $('#pp-add').hidden = true;
    $('#sec-papers').hidden = true;
    resources = null;
    $('#rs-groups').replaceChildren();
    $('#sec-resources').hidden = true;
    msgReset();
    nl = null;
    nlEdit = null;
    nlPeopleShown = false;
    $('#sec-news').hidden = true;
    $('#f-nl').hidden = true;
    $('#nl-list-view').hidden = false;
    $('#in-nl-subject').value = ''; $('#in-nl-pre').value = ''; $('#in-nl-body').value = '';
    $('#nl-people').replaceChildren();
    heroSignedOut();
    page = 'project';
    const n = $('#email-notice');
    n.textContent = notice || '';
    n.hidden = !notice;
    showErr('email', '');
    stopResend();
    pwState = null;
    $('#in-ppass').value = ''; $('#in-pnew').value = ''; $('#in-pcur').value = '';
    $('#pw-link').hidden = usePhone || PREVIEW;
    show('v-email');
    if (moveFocus) focusEl($('#h-email'));
  }

  function setPhoneMode(on) {
    usePhone = on;
    const input = $('#in-email');
    input.value = '';
    input.type = on ? 'tel' : 'email';
    input.autocomplete = on ? 'tel' : 'email';
    input.inputMode = on ? 'tel' : 'email';
    $('#l-email').textContent = on ? 'Your phone number' : 'Your email';
    $('#email-hint').textContent = on ? 'Use the number you gave me when we started.' : 'Use the email you gave me when we started.';
    $('#b-phone').textContent = on ? 'Use my email instead' : 'Text me a code instead';
    $('#pw-link').hidden = on;
    showErr('email', '');
    input.focus();
  }

  async function onEmail(e) {
    e.preventDefault();
    const raw = $('#in-email').value.trim();
    let body;
    if (usePhone) {
      let d = digits(raw);
      if (d.length === 11 && d[0] === '1') d = d.slice(1);
      if (d.length !== 10) { showErr('email', 'That number looks a little short. Try all 10 digits.'); $('#in-email').focus(); return; }
      body = { phone: d };
    } else {
      const em = raw.toLowerCase();
      if (em.length < 3 || em.length > 200 || !EMAIL_RE.test(em)) { showErr('email', 'That email doesn’t look quite right. Check for a little typo?'); $('#in-email').focus(); return; }
      body = { email: em };
    }
    showErr('email', '');
    const btn = $('#b-send');
    setBusy(btn, true, 'Sending…');
    try {
      await api.requestCode(body);
      who = body;
      pending.set(body);
      toCodeStep();
    } catch (err) {
      showErr('email', words(err, 'email'));
    } finally { setBusy(btn, false); }
  }

  function toCodeStep(sentAt) {
    const byPhone = !!who.phone;
    $('#h-code').textContent = byPhone ? 'Check your phone' : 'Check your email';
    const lead = $('#code-lead');
    lead.textContent = byPhone ? 'If it’s the number I have for your project, a ' : 'If it’s the email I have for your project, a ';
    lead.append(make('span', 'nowrap', '6-digit'), ' code is on its way to ', make('b', null, byPhone ? maskPhone(who.phone) : who.email));
    lead.append(byPhone ? '. It works for 10 minutes.' : ', from “Taya · Web Faery”. It works for 10 minutes. Peek in spam if it’s shy.');
    $('#in-code').value = '';
    showErr('code', '');
    startResend(sentAt);
    show('v-code');
    announce(byPhone ? 'Code sent. Check your phone.' : 'Code sent. Check your email.');
    $('#in-code').focus();
  }

  let resendAt = 0, resendTick = 0;
  function tickResend() {
    const left = Math.ceil((resendAt - Date.now()) / 1000);
    const b = $('#b-resend');
    if (left > 0) {
      b.disabled = true;
      $('#resend-note').textContent = 'You can ask for a new one in ' + plural(left, 'second', 'seconds') + '.';
    } else { b.disabled = false; $('#resend-note').textContent = ''; stopResend(); }
  }
  function startResend(from) { resendAt = (from || Date.now()) + RESEND_WAIT * 1000; clearInterval(resendTick); resendTick = setInterval(tickResend, 1000); tickResend(); }
  function stopResend() { clearInterval(resendTick); resendTick = 0; }

  async function onResend() {
    if (!who) { toEmailStep('', true); return; }
    const b = $('#b-resend');
    b.disabled = true;
    showErr('code', '');
    try {
      await api.requestCode(who);
      pending.set(who);
      $('#in-code').value = '';
      startResend();
      toast('A fresh code is on its way. Use whichever email arrives, the newest is best.', 9000);
      $('#in-code').focus();
    } catch (err) { showErr('code', words(err)); b.disabled = false; }
  }

  function onCodeInput() {
    const input = $('#in-code');
    const d = digits(input.value).slice(0, 6);
    if (input.value !== d) input.value = d;
    if (d.length === 6 && !verifying) onCode();
  }

  async function onCode(e) {
    if (e) e.preventDefault();
    if (verifying) return;
    const code = digits($('#in-code').value).slice(0, 6);
    if (code.length !== 6) { showErr('code', 'The code is 6 numbers. Check the message and try again.'); $('#in-code').focus(); return; }
    if (!who) { toEmailStep('', true); return; }
    verifying = true;
    showErr('code', '');
    const btn = $('#b-verify');
    setBusy(btn, true, 'Signing in…');
    try {
      const r = await api.verifyCode(who, code);
      if (!r || !TOKEN_RE.test(str(r.token, 100))) throw fail('server', 500);
      token = r.token;
      store.set(token);
      stopResend();
      pending.clear();
      who = null;
      announce('You’re in.');
      await loadProject(true);
    } catch (err) {
      showErr('code', words(err.code === 'signed_out' ? fail('code', 401) : err));
      const input = $('#in-code');
      input.focus();
      input.select();
    } finally { verifying = false; setBusy(btn, false); }
  }

  function quietSignOut(moveFocus) {
    token = '';
    store.clear();
    if (PREVIEW) { previewEnded(); return; } // a Studio preview has no sign-in door: it just ends
    toEmailStep('You were signed out after a quiet while. Here’s a fresh start.' +
      (drafts.any() ? ' Your words are kept: sign in again to send them.' : ''), moveFocus !== false);
  }

  async function signOut() {
    const key = token;
    token = '';
    store.clear();
    taps.clearAll();   // a shared computer: nothing of theirs stays behind
    drafts.clearAll();
    pending.clear();
    if (key) api.logout(key).catch(() => { /* the key is gone from here either way; the server forgets it soon */ });
    toEmailStep('You’re signed out. See you soon!', false);
    focusEl($('#h-email'), true);
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    announce('You’re signed out.');
  }

  /* ================= the project ================= */
  async function loadProject(fromSignIn) {
    show('v-loading');
    try {
      const data = await api.me();
      me = clean(data);
      lastLoad = Date.now();
      show('v-project');   // (shown and drawn in the same moment, so nothing paints half done)
      if (PREVIEW) previewStart(data);
      render();
      loadOrders();
      loadGifts();
      loadBookings();
      loadNews();
      loadVisits();
      loadGoogle();
      loadReceipts();
      loadPapers();
      loadCritique();
      loadResources();
      msgSync();
      if (fromSignIn) focusEl($('#hero-title'));
      if (paidReturn) { const k = paidReturn; paidReturn = ''; backFromPaying(k); }
      else if (backToPay) { backToPay = false; goPage('payments'); }
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(fromSignIn !== null); return; }
      show('v-offline');
      if (fromSignIn !== null) focusEl($('#h-offline'));
    }
  }

  // coming back to the tab after a while: fetch it again, quietly, unless they're in the middle of something
  async function quietRefresh() {
    if (!token || !me || busy || isTyping()) return;
    try {
      const data = await api.me();
      if (busy || isTyping()) return;
      me = clean(data);
      lastLoad = Date.now();
      render();
      loadOrders();
      loadGifts();
      loadBookings();
      loadNews();
      loadVisits();
      loadGoogle();
      loadReceipts();
      loadPapers();
      loadCritique();
      loadResources();
      msgSync();
    } catch (err) { if (err.code === 'signed_out') quietSignOut(false); }
  }
  const isTyping = () => pics.length > 0 ||
    $$('#v-project textarea, #v-project input[type="text"]:not(.keeps)').some((t) => t.value.trim()) ||
    !!document.querySelector('#v-project .ship-form') || !$('#f-dc').hidden || !!document.querySelector('#sec-bookings .bk-form') ||
    !$('#f-nl').hidden || $('#f-nl-set').contains(document.activeElement) || !$('#f-rc').hidden;

  // Back from Stripe (its "after payment" link can be portal.html?paid=deposit, or ?paid=1): note it, so the
  // pay button turns into a thank-you instead of asking again while Taya waits to see it land.
  function backFromPaying(k) {
    let key = ['deposit', 'balance', 'care'].includes(k) ? k : '';
    if (!key) {
      const t = taps.mine();
      const tapped = ['deposit', 'balance', 'care'].filter((x) => t[x]).sort((a, b) => t[b] - t[a]);
      const due = me.pay.find((p) => p.state === 'due');
      key = tapped[0] || (due ? due.key : '');
    }
    const row = me.pay.find((p) => p.key === key);
    if (row && row.state !== 'paid' && row.state !== 'active') { taps.set(key); renderList(); renderPay(); }
    goPage('payments');
    toast('Thank you! It shows here once I see it land, usually within a day. No need to pay again.', 9000);
  }

  /* ---- clean what the server sends: only the fields this page knows, only https links ---- */
  function clean(d) {
    d = d && typeof d === 'object' ? d : {};
    const c = d.client || {};
    const list = d.list || {};
    const tl = d.timeline || {};
    const th = d.things || {};
    const care = d.care || {};
    const item = (x) => {
      if (!x || typeof x !== 'object') return null;
      const title = str(x.title, 120);
      if (!title) return null;
      return {
        id: str(x.id, 40), title, detail: str(x.detail, 300), kind: str(x.kind, 12) || 'note',
        start_step: str(x.start_step, 20), url: safeUrl(x.url), accept: str(x.accept, 10),
        status: x.status === 'sent' ? 'sent' : 'open', answer: str(x.answer, 1000),
        files_count: Math.max(0, Math.min(999, Math.round(+x.files_count || 0))), sent_on: str(x.sent_on, 30),
        derived: !!x.derived || /^d:/.test(str(x.id)), pay_key: str(x.pay_key, 12),
        video: /^[a-z0-9-]{1,40}$/.test(str(x.video, 40)) ? str(x.video, 40) : '', // (Oct 21 2026) the hard step this to-do has a video for
        choices: Array.isArray(x.choices) ? x.choices.map((c) => str(c, 90)).filter(Boolean).slice(0, 6) : [], // (Oct 22 2026) tap choices; the page adds Other (Oct 30: up to six, 90 characters)
        media: /^https:\/\/webfaery\.love\/how\/[a-z0-9-]{1,60}\.mp4$/.test(str(x.media, 120)) ? str(x.media, 120) : '', // (Oct 30 2026) a how-to video, shown as a player under the words
        group: str(x.group, 60),
        notice: x.notice === true, // (Nov 18 2026) Taya flagged it for "Notifications from me"; the server field is PROPOSED, older servers send none
        due_on: /^\d{4}-\d{2}-\d{2}/.test(str(x.due_on, 30)) ? str(x.due_on, 30).slice(0, 10) : ''
      };
    };
    const agreement = th.agreement && typeof th.agreement === 'object' ? {
      file: !!th.agreement.file, signed_name: str(th.agreement.signed_name, 120),
      signed_on: str(th.agreement.signed_on, 30), version: str(th.agreement.version, 40)
    } : null;
    return {
      client: {
        first_name: str(c.first_name, 60), business: str(c.business, 160), build: str(c.build, 12),
        build_label: str(c.build_label, 20), founding: !!c.founding, no_charge: !!c.no_charge, care: str(c.care, 12), care_active: !!c.care_active,
        site_url: safeUrl(c.site_url), email: str(c.email, 200)
      },
      note: d.note && str(d.note.text).trim() ? { text: str(d.note.text, 600).trim(), date: str(d.note.date, 30) } : null,
      list: {
        // email only since Oct 5 2026: a booking link for a call is never shown, even if an old one comes through
        open: arr(list.open).map(item).filter((x) => x && x.id !== 'd:call' && !(LAUNCHED.includes(str(tl.current, 20)) && x.kind === 'start')).slice(0, 60), // (Nov 20 2026) a launched client is never asked to get started
        done: arr(list.done).map((x) => ({ id: str(x && x.id, 40), title: str(x && x.title, 120) })).filter((x) => x.title).slice(0, 60)
      },
      timeline: {
        current: str(tl.current, 20) || 'getting_started',
        stages: arr(tl.stages).map((s) => ({ key: str(s && s.key, 20), label: str(s && s.label, 40), date: str(s && s.date, 30), state: str(s && s.state, 8) })),
        // the five steps (add 22 / 25): same source as the Studio's timeline; an older server sends none, and the six stages above are drawn
        steps: arr(tl.steps).slice(0, 7).map((s) => ({ key: str(s && s.key, 20), label: str(s && s.label, 40), say: str(s && s.say, 200), date: str(s && s.date, 30), est: str(s && s.est, 10), until: str(s && s.until, 30),
          usual: s && Number.isFinite(+s.usual_days) && +s.usual_days >= 1 && +s.usual_days <= 120 ? Math.round(+s.usual_days) : 0,
          turn: s && (s.turn === 'you' || s.turn === 'me') ? s.turn : '', state: s && (s.state === 'done' || s.state === 'now') ? s.state : 'next' })),
        care_since: str(tl.care_since, 30),
        // (Nov 2 2026, ADD 40) "Last update: <day>, <one line>" under the current step; the server sends it only when Pollen's switch is on
        last_update: tl.last_update && typeof tl.last_update === 'object' && str(tl.last_update.text, 200) ? { date: str(tl.last_update.date, 30), text: str(tl.last_update.text, 200) } : null
      },
      things: {
        draft: th.draft && safeUrl(th.draft.url) ? { url: safeUrl(th.draft.url), note: str(th.draft.note, 200) } : null,
        agreement: agreement && (agreement.file || agreement.signed_name) ? agreement : null,
        agreement_current: th.agreement_current && /^\d{4}-\d{2}-\d{2}$/.test(str(th.agreement_current.version, 10)) && /^[a-f0-9]{64}$/.test(str(th.agreement_current.sha256, 64))
          ? { version: str(th.agreement_current.version, 10), sha256: str(th.agreement_current.sha256, 64), url: 'https://webfaery.love/agreement/' + str(th.agreement_current.version, 10) + '.html' } : null,
        brand_sheet: !!th.brand_sheet, handoff_sheet: !!th.handoff_sheet,
        receipts: arr(th.receipts).map((r) => ({ name: str(r && r.name, 200), label: str(r && r.label, 120) || 'Receipt' })).filter((r) => r.name).slice(0, 20)
      },
      // (Oct 30 2026) launch date lines: new clients only, and only when the server sends them
      launch: d.launch && typeof d.launch === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(str(d.launch.estimate_on, 10)) ? {
        estimate_on: str(d.launch.estimate_on, 10), estimate_text: str(d.launch.estimate_text, 80), moves_text: str(d.launch.moves_text, 80),
        overdue_text: str(d.launch.overdue_text, 160), can_request: d.launch.can_request === true,
        requested: d.launch.requested && /^\d{4}-\d{2}-\d{2}$/.test(str(d.launch.requested.date, 10)) ? { date: str(d.launch.requested.date, 10) } : null
      } : null,
      start_open: d.start_open !== false,   // Taya's getting-started switch (older servers: always open)
      sms: d.sms && typeof d.sms === 'object' ? { available: d.sms.available === true, on: d.sms.on === true, last4: /^\d{4}$/.test(str(d.sms.last4)) ? d.sms.last4 : '' } : null,
      // their magic mockup while getting started is closed, and whether they've finished it
      mockup: d.mockup && /^https:\/\/webfaery\.love\/peek\/[a-z0-9-]{1,40}\/\?mark=1$/.test(str(d.mockup.url)) ? { url: str(d.mockup.url), done_on: str(d.mockup.done_on, 30) } : null,
      pay: arr(d.pay).filter((p) => p && ['deposit', 'balance', 'care'].includes(p.key)).map((p) => ({
        key: p.key, amount: Math.max(0, Math.round(+p.amount || 0)), period: p.period === 'year' ? 'year' : 'month',
        state: ['paid', 'due', 'later', 'active'].includes(p.state) ? p.state : 'later', paid_on: str(p.paid_on, 30), starts_on: str(p.starts_on, 30),
        next_on: /^\d{4}-\d{2}-\d{2}$/.test(str(p.next_on, 10)) ? str(p.next_on, 10) : '', next_amount: Math.max(0, Math.round(+p.next_amount || 0)),
        url: /^https:\/\/(buy|checkout)\.stripe\.com\//.test(str(p.url)) ? safeUrl(p.url) : ''
      })),
      care_manage_url: /^https:\/\/billing\.stripe\.com\//.test(str(d.care_manage_url)) ? safeUrl(d.care_manage_url) : '',
      coming_up: cleanComing(d.coming_up), // (Nov 4 2026, ADD 61) launch date + next payment; null unless the server sends it
      review_link: cleanReviewLink(d.review_link), // (Nov 4 2026, ADD 71) their Google review link; '' until the server sends one
      accounts: cleanAccounts(d.accounts), // (Nov 4 2026, ADD 58) their ledger of accounts; null until Taya sets a row
      brand: cleanBrand(d.brand), // their accent color (Oct 16 2026, a strict #rrggbb) and, since Nov 4 2026, their heading font, colors and logos
      // Web Faery billing (Oct 16 2026): Stripe said the last subscription payment didn't go through, and whether the
      // server can make a fresh "Update your card" link (POST /care-manage). Older servers send neither: both false.
      care_trouble: d.care_trouble === true,
      care_manage_live: d.care_manage_live === true,
      care_deposit_live: d.care_deposit_live === true, // a NEW client may pay the deposit through the care auto-start; false until the server turns it on
      guide: cleanGuide(d.guide), // (Nov 19 2026) Taya's 'How it all works' guide for this client: null until the server sends one
      calls: cleanCalls(d.calls), // (Nov 19 2026) private sessions as calls with Taya: null until the server sends it
      care_autostart_on: /^\d{4}-\d{2}-\d{2}$/.test(str(d.care_autostart_on, 10)) ? str(d.care_autostart_on, 10) : '', // the day their care starts by itself
      care_bank_last4: /^\d{4}$/.test(str(d.care_bank_last4, 4)) ? str(d.care_bank_last4, 4) : '', // PROPOSED field: the last four of the saved bank account
      care_cancel_live: d.care_cancel_live === true, // the server can stop the subscription (POST /care-cancel); false until deployed
      care_stopped_on: /^\d{4}-\d{2}-\d{2}/.test(str(d.care_stopped_at || d.care_stopped_on, 30)) ? str(d.care_stopped_at || d.care_stopped_on, 30).slice(0, 10) : '', // the day they stopped it (the server saves care_stopped_at; a bare day works too)
      manage_sub: d.manage_sub === true,
      // portal messages (Oct 20 2026): how many of Taya's they haven't opened; null on a server without messages (no tab)
      messages_unread: Number.isInteger(d.messages_unread) && d.messages_unread >= 0 ? Math.min(d.messages_unread, 999) : null,
      care: {
        can_ask: !!care.can_ask,
        requests: arr(care.requests).map((r) => ({
          id: str(r && r.id, 40), what: str(r && r.what, 200), where_on_site: str(r && r.where_on_site, 200),
          status: ASK_STATUS[r && r.status] ? r.status : 'new', taya_reply: str(r && r.taya_reply, 1000), created: str(r && r.created, 30)
        })).filter((r) => r.what).slice(0, 10)
      }
    };
  }

  const stageIndex = (key) => {
    const i = STAGES.findIndex((s) => s[0] === key);
    return i >= 0 ? i : (key === 'care' || key === 'resting' ? STAGES.length : 0);
  };
  const stageDate = (key) => { const s = me.timeline.stages.find((x) => x.key === key); return s ? s.date : ''; };
  const startHref = (step) => {
    const c = me.client;
    const q = new URLSearchParams();
    if (BUILDS[c.build]) q.set('build', c.build);
    if (c.founding) q.set('founding', '1');
    if (['monthly', 'yearly', 'none'].includes(c.care)) q.set('care', c.care);
    if (c.first_name) q.set('name', c.first_name);
    // their draft is a Web Faery mockup (webfaery.love/peek/KEY/): the page checks it instead of asking them to retype it
    const peek = [me.things && me.things.draft && me.things.draft.url, c.site_url]
      .map((u) => String(u || '').match(/^https:\/\/(?:www\.)?webfaery\.love\/peek\/([a-z0-9-]{1,40})\/?/)).find(Boolean);
    if (peek) q.set('mockup', peek[1]);
    if (PREVIEW) q.set('wfpreview', '1'); // a Studio preview opens it read only: nothing it does is saved or sent
    const qs = q.toString();
    return START_PAGE + (qs ? '?' + qs : '') + (START_STEPS[step] ? '#' + START_STEPS[step] : '');
  };
  // the getting-started page, in its own tab (the portal stays put), and it says so
  const startLink = (step, label, cls) => {
    const a = make('a', cls || 'btn small');
    a.href = startHref(step);
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.append(make('span', null, label), icon('i-out'));
    a.setAttribute('aria-label', label + ' (opens your getting-started page in a new tab)');
    return a;
  };
  // a link out of the portal (a draft, Stripe, their site): a new tab that can't reach back here.
  // tapKey: remember the tap ("Paid? Thank you!") so the same button doesn't glow at them again
  // a Studio preview opens their pages read only (?wfpreview=1: the page's own switch, mark.js and start.html)
  const previewHref = (href) => {
    try { const u = new URL(href, location.href); if (/(^|\.)webfaery\.love$/.test(u.hostname)) { u.searchParams.set('wfpreview', '1'); return u.toString(); } } catch (e) { /* leave it */ }
    return href;
  };
  const outLink = (href, label, cls, what, tapKey) => {
    const a = make('a', cls || 'open-btn');
    a.href = PREVIEW ? previewHref(href) : href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.append(make('span', null, label), icon('i-out'));
    if (what) a.dataset.what = what;
    if (tapKey) a.dataset.pay = '1'; // a pay link: off in a Studio preview
    if (tapKey) a.addEventListener('click', () => { taps.set(tapKey); setTimeout(() => { if (me) { renderList(); renderPay(); } }, 400); });
    return a;
  };
  // the open "Fill in your getting-started page" item, if there is one
  const startItem = () => me.list.open.find((x) => x.kind === 'start' && (x.start_step === 'top' || !x.start_step));
  const PAY_THANKS = 'Paid? Thank you! It shows here once I see it land, usually within a day. No need to pay again.';

  // "Now: your draft, about Oct 13": the first screen answers "where are we?"
  function nowLine() {
    const cur = me.timeline.current;
    const d = stageDate(cur);
    const soon = d && !isPast(d) ? shortDate(d) : '';
    if (cur === 'care') return 'Live, and in my care';
    if (cur === 'resting') return 'Live, and all yours';
    // the five steps (same names as the timeline and the Studio)
    const now5 = arr(me.timeline.steps).find((x) => x.state === 'now');
    if (now5 && now5.key !== 'getting_started') {
      const u = now5.key === 'settling_in' && now5.until ? ', until ' + shortDate(now5.until) : '';
      return 'Now: ' + now5.label.toLowerCase() + u;
    }
    if (cur === 'getting_started') return !me.start_open && me.mockup ? 'Now: your mockup' : 'Now: getting started';
    if (cur === 'call') return 'Now: gathering your story' + (d ? (isPast(d) ? '' : ', ' + shortDate(d)) : '');
    if (cur === 'draft') return 'Now: your draft' + (soon ? ', about ' + soon : '');
    if (cur === 'changes') return 'Now: your changes' + (soon ? ', about ' + soon : '');
    if (cur === 'launch') return 'Now: launch' + (soon ? ', about ' + soon : '');
    if (cur === 'settling_in') return 'Now: settling in' + (d ? ', until ' + shortDate(d) : '');
    return '';
  }

  // came from their magic mockup (mark.js sends them here to sign in): a way straight back once they're in
  const BACK = (() => {
    const ok = (v) => typeof v === 'string' && (/^\/peek\/[a-z0-9-]{1,40}\/\?mark=1(#[A-Za-z0-9_-]{0,40})?$/.test(v) || /^\/start\.html(\?[A-Za-z0-9=&_.%+-]{0,300})?$/.test(v));
    try {
      const v = new URLSearchParams(location.search).get('back') || '';
      if (ok(v)) { sessionStorage.setItem('wf-back', v); return v; }
      const kept = sessionStorage.getItem('wf-back') || '';
      return ok(kept) ? kept : '';
    } catch (e) { return ''; }
  })();
  function renderBack() {
    if (!BACK) return;
    let box = document.getElementById('back-mock');
    if (!box) {
      box = document.createElement('section'); box.className = 'p-card back-mock'; box.id = 'back-mock';
      const toStart = BACK.indexOf('/start.html') === 0;
      const p = document.createElement('p'); p.textContent = toStart ? 'You’re signed in, so your getting-started page now saves to your portal and follows you to any device.' : 'You’re signed in. Head back to your mockup and tap anything you’d like changed.';
      const a = document.createElement('a'); a.className = 'btn'; a.href = BACK; a.textContent = toStart ? 'Back to my getting-started page' : 'Back to my mockup';
      a.addEventListener('click', () => { try { sessionStorage.removeItem('wf-back'); } catch (e) { /* fine */ } });
      box.append(p, a);
      const proj = document.getElementById('v-project'); proj.insertBefore(box, proj.firstElementChild);
    }
  }
  function render() {
    const c = me.client;
    const build = BUILDS[c.build] || c.build_label;
    hero('Your project', 'Hi, ', (c.first_name || 'friend') + '.',
      (c.business ? c.business + (build ? ' · ' : '') : '') + (build ? '\u0001' + build + ' build' : ''), BUILD_SIGN[c.build], nowLine());
    $('#me-email').textContent = c.email || 'you';
    setBrand(c.business || '', me.brand);
    // forget "I tapped Pay" once Taya has marked it
    me.pay.forEach((p) => { if (p.state === 'paid' || p.state === 'active') taps.drop(p.key); });
    // the header's "Getting started" only while that page is still theirs to fill in
    $('#nav-start').hidden = !startItem();
    renderBack();
    renderTurn();
    renderNote();
    renderList();
    renderTimeline();
    renderThings();
    renderBrandKit();
    renderAccounts();
    renderComing();
    renderTexts();
    renderPassword();
    renderPay();
    renderChange();
    renderNeeds();
    syncPages();
    if (firstShow) {
      firstShow = false;
      if (!reduceMotion) {
        $$('#v-project > .p-card:not([hidden]):not(.off-page)').forEach((el, i) => {
          el.style.setProperty('--i', String(i));
          el.classList.add('rise');
          el.addEventListener('animationend', () => el.classList.remove('rise'), { once: true });
        });
      }
    }
  }

  /* ---- texts: sign in with a text (Oct 2 2026). The words match the server's SMS_CONSENT exactly. ---- */
  const SMS_CONSENT = 'Yes, text me my Web Faery sign-in codes and updates about my website at this number. ' +
    'A few texts a month at most. Message and data rates may apply. Reply STOP to stop, HELP for help. ' +
    'Saying yes is never required to work with me.';
  function renderTexts() {
    const sec = $('#sec-texts');
    const s = me.sms;
    if (!s || !s.available) { sec.hidden = true; return; }
    wireTexts();
    sec.hidden = false;
    $('#texts-on').hidden = !s.on;
    $('#f-texts').hidden = s.on;
    $('#h-texts').textContent = s.on ? 'Texts are on' : 'Sign in with a text';
    $('#texts-now').textContent = 'Your sign-in codes can come by text to the number ending in ' + s.last4 + '. Reply STOP anytime to stop.';
    $('#texts-consent').textContent = SMS_CONSENT;
  }
  let textsWired = false;
  function wireTexts() {
    if (textsWired) return; textsWired = true;
    const err = (m) => { const p = $('#texts-err'); p.hidden = !m; p.textContent = m || ''; };
    $('#f-texts').addEventListener('submit', async (ev) => {
      ev.preventDefault(); err('');
      const digits = $('#in-cell').value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
      if (digits.length !== 10) { err('That doesn’t look like a 10-digit number.'); $('#in-cell').focus(); return; }
      if (!$('#in-agree').checked) { err('Tick the box to say yes to texts.'); $('#in-agree').focus(); return; }
      if (DEMO) { toast('Demo: nothing was saved.'); return; }
      const b = $('#b-texts'); b.disabled = true;
      try {
        const d = await postJSON('/sms', { on: true, phone: digits, agree: true }, token);
        me.sms = Object.assign({}, me.sms, d.sms || {}); renderTexts(); toast('Texts are on. Thank you!');
      } catch (e) {
        err(e.reason === 'taken' ? 'That number is already on another account. Email me and I’ll sort it out.'
          : e.code === 'slow_down' ? 'That’s a lot of changes for now. Try again in a bit.'
          : 'That didn’t go through. Try again?');
      } finally { b.disabled = false; }
    });
    $('#b-texts-off').addEventListener('click', async () => {
      if (DEMO) { toast('Demo: nothing was saved.'); return; }
      try { const d = await postJSON('/sms', { on: false }, token); me.sms = Object.assign({}, me.sms, d.sms || {}); renderTexts(); toast('Texts are off.'); }
      catch (e) { toast('That didn’t go through. Try again?'); }
    });
  }


  /* ================= a password to sign in with (Oct 25 2026) =================
     Another way to the same portal; the emailed code stays (and is the way back when a password is forgotten).
     It is set from inside a signed in portal, here. The page only ever holds what was just typed: nothing is kept in
     storage, and the fields are emptied after every try. The server checks it (bcrypt) and answers the same to any miss. */
  const PW_WEAK = {
    short: 'Please use at least 12 characters. A few ordinary words in a row, like a little sentence, works well.',
    long: 'That is longer than I can keep. Please use 200 characters or fewer.',
    common: 'That one is on the lists of passwords people guess first. Try a few unrelated words in a row instead.',
    pattern: 'That has a pattern that is easy to guess. Try a few unrelated words in a row instead.',
    personal: 'That one is built from your name or email, which is easy to guess. Try a few unrelated words instead.'
  };
  let pwState = null;      // { set, set_on } from the server, or null while unknown
  let pwWired = false;
  const pwDay = (d) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d); if (!m) return ''; const n = ['January','February','March','April','May','June','July','August','September','October','November','December'][+m[2] - 1]; return n ? 'on ' + n + ' ' + (+m[3]) : ''; };
  const pwErr = (id, text) => { const p = $('#' + id); p.textContent = text || ''; p.hidden = !text; };
  const showPw = (inputs, on) => inputs.forEach((i) => { i.type = on ? 'text' : 'password'; });

  function toPassStep() {
    $('#in-pemail').value = $('#in-email').value.trim();
    $('#in-ppass').value = '';
    $('#in-pshow').checked = false;
    showPw([$('#in-ppass')], false);
    pwErr('pass-err', '');
    show('v-pass');
    focusEl($('#h-pass'));
    ($('#in-pemail').value ? $('#in-ppass') : $('#in-pemail')).focus();
  }

  async function onPass(e) {
    e.preventDefault();
    if (verifying) return;
    const em = $('#in-pemail').value.trim().toLowerCase();
    const pw = $('#in-ppass').value;
    if (em.length < 3 || em.length > 200 || !EMAIL_RE.test(em)) { pwErr('pass-err', 'That email doesn’t look quite right. Check for a little typo?'); $('#in-pemail').focus(); return; }
    if (!pw) { pwErr('pass-err', 'Type your password, or ask for a code instead.'); $('#in-ppass').focus(); return; }
    verifying = true;
    pwErr('pass-err', '');
    const btn = $('#b-pass');
    setBusy(btn, true, 'Signing in…');
    try {
      const r = await api.passwordSignIn(em, pw);
      if (!r || !TOKEN_RE.test(str(r.token, 100))) throw fail('server', 500);
      $('#in-ppass').value = '';
      token = r.token;
      store.set(token);
      stopResend();
      pending.clear();
      who = null;
      announce('You’re in.');
      await loadProject(true);
    } catch (err) {
      $('#in-ppass').value = '';
      pwErr('pass-err', err.code === 'signed_out' || err.code === 'signin'
        ? 'That email and password don’t match. Check them and try again, or email yourself a code instead.'
        : words(err) + (err.code === 'slow_down' ? ' The emailed code works in the meantime.' : ''));
      $('#in-ppass').focus();
    } finally { verifying = false; setBusy(btn, false); }
  }

  async function renderPassword() {
    const sec = $('#sec-password');
    if (PREVIEW || DEMO || !me) { sec.hidden = true; return; } // a Studio preview only reads; the demo has no server
    wirePassword();
    if (!pwState) {
      try { const d = await api.passwordState(); pwState = { set: !!d.set, set_on: str(d.set_on, 10) }; }
      catch (err) { sec.hidden = true; return; }
      if (!me) return;
    }
    sec.hidden = false;
    $('#h-password').textContent = pwState.set ? 'Your password' : 'Sign in with a password';
    $('#pw-now').textContent = pwState.set
      ? 'You have a password set' + (pwDay(pwState.set_on) ? ' (' + pwDay(pwState.set_on) + ')' : '') + '. You can use it with your email to sign in, or change it here.'
      : 'Rather not wait for an emailed code? Choose a password and use it with your email to sign in.';
    $('#pw-cur-wrap').hidden = !pwState.set;
    $('#l-pnew').textContent = pwState.set ? 'Choose a new password' : 'Choose a password';
    const bl = pwState.set ? 'Change my password' : 'Save my password';
    $('#b-pw').querySelector('span').textContent = bl;
    $('#b-pw').dataset.label = bl; // (setBusy puts this back after a save)
    syncPages();
  }

  function wirePassword() {
    if (pwWired) return; pwWired = true;
    $('#in-pwshow').addEventListener('change', () => showPw([$('#in-pnew'), $('#in-pcur')], $('#in-pwshow').checked));
    $('#f-password').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      pwErr('pw-err', '');
      const pw = $('#in-pnew').value;
      const cur = pwState && pwState.set ? $('#in-pcur').value : '';
      if (!pw) { pwErr('pw-err', 'Type the password you would like to use.'); $('#in-pnew').focus(); return; }
      if (Array.from(pw).length < 12) { pwErr('pw-err', PW_WEAK.short); $('#in-pnew').focus(); return; }
      const b = $('#b-pw');
      setBusy(b, true, 'Saving…');
      try {
        await api.passwordSet(pw, cur);
        $('#in-pnew').value = ''; $('#in-pcur').value = '';
        pwState = null;
        setBusy(b, false);
        toast('Your password is saved. Any other places you were signed in were signed out.', 9000);
        await renderPassword();
      } catch (err) {
        if (err.code === 'weak') pwErr('pw-err', PW_WEAK[err.reason] || PW_WEAK.pattern);
        else if (err.code === 'current') { pwErr('pw-err', 'I need your current password to change it. If you forgot it, sign out, sign in with an emailed code, and come back here.'); $('#in-pcur').focus(); }
        else if (err.code === 'same') pwErr('pw-err', 'That is the password you have now. Pick a different one to change it.');
        else if (err.code === 'signed_out') { quietSignOut(); return; }
        else pwErr('pw-err', words(err));
      } finally { setBusy(b, false); }
    });
  }

  /* ---- whose turn it is (the magic mockup step, Oct 2 2026) ---- */
  function renderTurn() {
    const sec = $('#sec-turn');
    const m = me.mockup;
    if (me.start_open || !m) { sec.hidden = true; return; }
    const done = !!m.done_on;
    $('#turn-kicker').textContent = done ? 'My turn' : 'Your turn';
    $('#h-turn').textContent = done ? 'That’s it for you for now' : 'Look over your mockup';
    $('#turn-text').textContent = done
      ? 'Thank you! I’m looking over everything you sent, and I’ll email you with the next round. Nothing to sign or pay yet.'
      : 'Pick the build that feels like you, then tap anything on it to leave me a note. When you’re finished, tap Done.';
    $('#turn-btn').href = m.url;
    $('#turn-btn').className = done ? 'btn secondary' : 'btn';
    $('#turn-btn-text').textContent = done ? 'Add more to my mockup' : 'Open my mockup';
    sec.hidden = false;
  }

  /* ---- a note from Taya ---- */
  function renderNote() {
    const sec = $('#sec-note');
    if (!me.note) { sec.hidden = true; return; }
    $('#note-text').textContent = me.note.text;
    $('#note-date').textContent = shortDate(me.note.date);
    sec.hidden = false;
  }

  /* ---- your list ---- */
  function renderList() {
    const open = me.list.open;
    const done = me.list.done;
    const cur = me.timeline.current;
    $('#h-list').textContent = !open.length ? 'All caught up' : open.length === 1 ? 'Just one thing' : 'Just these few things';
    // (Oct 30 2026) a plain heading above each run of rows that share a group
    const rowsOut = [];
    let lastGroup = '';
    open.forEach((x) => {
      if (x.group && x.group !== lastGroup) { const g = make('li', 'todo-group'); g.append(make('h3', null, x.group)); rowsOut.push(g); }
      lastGroup = x.group || '';
      rowsOut.push(todoRow(x));
    });
    $('#todos').replaceChildren(...rowsOut);
    $('#todos').hidden = !open.length;
    $('#list-empty').hidden = open.length > 0;
    // their turn on the mockup: an empty list mustn't sit under "Your turn" saying "rest easy"
    $('#sec-list').hidden = !open.length && !me.start_open && !!me.mockup && !me.mockup.done_on;
    $('#list-empty-text').textContent = cur === 'care' || cur === 'resting'
      ? 'Nothing on your list. Your site is in good hands.'
      : 'Nothing on your list right now. Rest easy, I’ve got the next bit.';
    // once the list is empty, say what is happening now and what comes after, so nobody wonders
    const nx = $('#list-next');
    nx.replaceChildren();
    if (!open.length) {
      const ci = stageIndex(cur);
      const here = STAGES[ci];
      const after = STAGES[ci + 1];
      const lines = [];
      if (cur === 'care') {
        lines.push(['Next', 'I check in by email about once a month. Anything you want changed, just email me.']);
      } else if (here) {
        if (cur !== 'getting_started' && STAGE_SAY[here[0]]) lines.push(['Right now', STAGE_SAY[here[0]]]);
        if (after && STAGE_SAY[after[0]]) {
          const st = me.timeline.stages.find((x) => x.key === after[0]) || {};
          const d = shortDate(st.date);
          lines.push(['Next', (st.label || after[1]) + '. ' + STAGE_SAY[after[0]] + (d && !isPast(st.date) ? ' About ' + d + '.' : '')]);
        }
      }
      nx.append(...lines.map(([k, t]) => {
        const row = make('span');
        row.append(make('b', null, k + ': '), document.createTextNode(t));
        return row;
      }));
    }
    const fold = $('#done-fold');
    fold.hidden = !done.length;
    $('#done-sum').textContent = 'Done (' + done.length + ')';
    $('#done-list').replaceChildren(...done.map((d) => {
      const li = make('li');
      const m = make('span', 'm');
      m.append(icon('i-check'));
      li.append(m, make('span', null, d.title));
      return li;
    }));
  }

  function todoRow(item) {
    const t = taps.mine();
    const tapped = item.kind === 'pay' && t[item.pay_key];
    const li = make('li', 'todo' + (item.status === 'sent' || tapped ? ' sent' : '') + (item.kind === 'pay' ? ' pay' : ''));
    li.dataset.id = item.id;
    const mk = make('span', 'mk');
    mk.setAttribute('aria-hidden', 'true');
    const body = make('div');
    body.append(make('h3', null, item.title));
    if (item.detail) body.append(make('p', 'detail', item.detail));
    // (Oct 30 2026) a how-to video right under the words, with a plain link for anyone whose phone will not play it
    if (item.media && item.status !== 'sent') {
      const wrap = make('div', 'todo-video');
      const v = document.createElement('video');
      v.controls = true;
      v.preload = 'metadata';
      v.setAttribute('playsinline', '');
      v.src = item.media;
      v.setAttribute('aria-label', 'Short video: ' + item.title);
      const alt = make('a', 'open-btn', null);
      alt.href = item.media;
      alt.target = '_blank';
      alt.rel = 'noopener noreferrer';
      alt.append(make('span', null, 'Open the video in a new tab'), icon('i-out'));
      wrap.append(v, alt);
      body.append(wrap);
    }
    const sentLine = (text) => {
      const p = make('p', 'thanks-line');
      p.append(icon('i-check'), make('span', null, text));
      return p;
    };
    const act = make('div', 'act');
    const kind = item.kind;

    if (kind === 'start' && (item.start_step === 'top' || !item.start_step)) {
      // a new client: the whole getting-started page, with what's on it in order
      if (item.status === 'sent') {
        body.append(sentLine('Sent, thank you! I’ll check it soon.'));
        act.append(startLink('top', 'Open it again', 'open-btn'));
      } else {
        const steps = [];
        if (!me.things.agreement) steps.push('Sign our agreement');
        const dep = me.pay.find((p) => p.key === 'deposit');
        if (dep && dep.state !== 'paid' && !t.deposit) steps.push('Pay your deposit');
        // email only since Oct 5 2026: there is never a call to book, so it's never a to-do
        if (steps.length > 1) {
          const ol = make('ol', 'substeps');
          steps.forEach((x) => ol.append(make('li', null, x)));
          body.append(make('p', 'detail', 'On that one page, in order:'), ol);
        }
        act.append(startLink('top', 'Open your getting-started page'));
        if (!item.derived) act.append(doneButton(item));
      }
    } else if (kind === 'start' && item.start_step === 'sign') {
      // signing lives on the getting-started page, so this one still goes there
      if (item.status === 'sent') body.append(sentLine('Sent, thank you! I’ll check it soon.'));
      else body.append(make('p', 'hint', 'It opens your getting-started page in a new tab.'));
      act.append(startLink('sign', item.status === 'sent' ? 'Open it again' : 'Sign it', item.status === 'sent' ? 'open-btn' : 'btn small'));
      if (item.status !== 'sent' && !item.derived) act.append(doneButton(item));
    } else if (kind === 'start') {
      // any other step: its few lines right here, no trip back to the getting-started page
      if (item.status === 'sent') body.append(sentLine('Sent, thank you! I’ll check it soon.'));
      const how = HOWTO[item.start_step];
      if (how) {
        const d = make('details', 'howto');
        if (item.status !== 'sent') d.open = how.steps.length === 1;
        d.append(make('summary', null, how.steps.length > 1 ? 'How to do it' : 'What I need'));
        const ol = make(how.steps.length > 1 ? 'ol' : 'ul');
        how.steps.forEach((x) => ol.append(make('li', null, x)));
        d.append(ol);
        // a line picked by their build (Color and Advance share one), or the same line for everyone
        const b = me.client.build;
        const after = how.after && typeof how.after === 'object'
          ? how.after[b === 'maiden' ? 'maiden' : BUILDS[b] ? 'mother' : 'other']
          : how.after;
        if (after) d.append(make('p', 'hint', after));
        body.append(d);
      }
      if (item.status !== 'sent' && !item.derived) act.append(doneButton(item));
    } else if (kind === 'approve' && item.url) {
      // (Oct 21 2026) Stage 5 final site review: look over the whole site, then approve it. Nothing goes live before this.
      act.append(outLink(item.url, 'Open my site', 'open-btn', 'your whole site', ''));
      const ask = make('button', 'btn small', 'Approve my site');
      ask.type = 'button';
      ask.addEventListener('click', () => {
        const box = make('div', 'approve-ask');
        box.append(make('p', 'hint', 'Once you approve, I can publish it. You can still send me small changes after it is live.'));
        const yes = make('button', 'btn small', 'Yes, approve it');
        yes.type = 'button';
        const no = make('button', 'later', 'Not yet');
        no.type = 'button';
        no.addEventListener('click', () => { box.remove(); ask.hidden = false; ask.focus(); });
        yes.addEventListener('click', async () => {
          yes.disabled = true;
          busy++;
          try {
            await api.approveSite();
            me.list.open = me.list.open.filter((x) => x !== item);
            me.list.done.push({ id: item.id, title: item.title });
            renderList();
            announce('Thank you! Your site is approved. I will let you know when it is live.');
          } catch (err) {
            yes.disabled = false;
            if (err.code === 'signed_out') { quietSignOut(true); return; }
            toast(words(err));
          } finally { busy = Math.max(0, busy - 1); }
        });
        box.append(yes, no);
        ask.hidden = true;
        act.append(box);
        yes.focus();
      });
      act.append(ask);
    } else if (kind === 'link' && item.url) {
      if (item.status === 'sent') body.append(sentLine('Sent, thank you! I’ll check it soon.'));
      const what = item.id === 'd:draft' ? 'your private draft' : 'that page';
      act.append(outLink(item.url, 'Open', item.status === 'sent' ? 'open-btn' : 'btn small', what, ''));
      if (item.status !== 'sent' && !item.derived) act.append(doneButton(item));
      if (item.id === 'd:draft') {
        // a round of changes: one email with everything in it
        const m = make('a', 'later', 'Send me your changes');
        m.href = 'mailto:' + TAYA + '?subject=' + encodeURIComponent('Changes for my draft');
        act.append(m);
        body.append(make('p', 'hint', 'One email with everything in it is easiest.'));
      }
    } else if (kind === 'upload') {
      uploadBlock(item, body, act, sentLine);
    } else if (kind === 'answer') {
      answerBlock(item, body, act);
    } else if (kind === 'pay') {
      if (tapped) body.append(sentLine(PAY_THANKS));
      const b = make('button', tapped ? 'later' : 'btn small secondary', 'See payments');
      b.type = 'button';
      b.dataset.read = '1'; // only moves to Payments
      b.addEventListener('click', () => {
        const sec = $('#sec-pay');
        goPage('payments');
        const target = item.pay_key && $('#pay-' + item.pay_key + ' .btn, #pay-' + item.pay_key + ' a');
        focusEl(target || sec);
      });
      act.append(b);
    }
    // (Oct 21 2026) a hard step with a video Taya approved for their build: a plain Watch link straight to it
    const vid = item.video && resources ? resources.find((r) => r.step === item.video && r.kind === 'video') : null;
    if (vid && item.status !== 'sent') {
      const w = make('a', 'open-btn');
      w.href = vid.url;
      w.target = '_blank';
      w.rel = 'noopener noreferrer';
      w.append(make('span', null, 'Watch how'), icon('i-out'));
      w.setAttribute('aria-label', 'Watch the video for ' + item.title + ' (opens in a new tab)');
      act.append(w);
    }
    if (act.childNodes.length) body.append(act);
    li.append(mk, body);
    return li;
  }

  // "I’ve done it": for a step on the getting-started page or a link, so Taya knows to look
  function doneButton(item) {
    const b = make('button', 'later', 'I’ve done it');
    b.type = 'button';
    b.addEventListener('click', async () => {
      b.disabled = true;
      busy++;
      try {
        const r = await api.todo(item.id, 'sent');
        item.status = r && r.status === 'done' ? 'done' : 'sent';
        item.sent_on = todayISO;
        if (item.status === 'done') { me.list.open = me.list.open.filter((x) => x !== item); me.list.done.push({ id: item.id, title: item.title }); renderList(); }
        else { replaceRow(item); if (item === startItem()) renderThings(); }
        announce('Thank you! I’ll check it soon.');
      } catch (err) {
        b.disabled = false;
        if (err.code === 'signed_out') { quietSignOut(true); return; }
        toast(words(err));
      } finally { busy = Math.max(0, busy - 1); }
    });
    return b;
  }

  const replaceRow = (item) => {
    const old = $('#todos > li[data-id="' + CSS.escape(item.id) + '"]');
    if (old) old.replaceWith(todoRow(item));
  };

  /* ---- an answer, typed right here ---- */
  // (Oct 22 2026, Pollen) a question with choices: tap one, or tap Other to write it. Every question has Other. The answer goes
  // back as the chosen words, or "Other: <their words>"; Send waits until one is picked (and Other has words).
  function choiceBlock(item, body, act) {
    const sentBefore = item.status === 'sent' && item.answer;
    if (sentBefore && !openAnswers.has(item.id)) {
      const said = make('p', 'said');
      said.append(make('span', 'sr-only', 'You said: '), item.answer);
      body.append(said);
      const p = make('p', 'thanks-line');
      p.append(icon('i-check'), make('span', null, 'Sent, thank you! I’ll check it soon.'));
      body.append(p);
      const b = make('button', 'later', 'Change my answer');
      b.type = 'button';
      b.addEventListener('click', () => { openAnswers.add(item.id); replaceRow(item); });
      act.append(b);
      return;
    }
    const OTHER = 'Other';
    const box = make('div', 'answer-box choice-box');
    const gid = 'ch-' + item.id.replace(/[^A-Za-z0-9]/g, '');
    const group = make('div', 'choices');
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', 'Your answer to: ' + item.title);
    let picked = '';
    const buttons = [];
    const otherWrap = make('div', 'other-wrap');
    otherWrap.hidden = true;
    const ta = make('textarea', 'short');
    ta.id = gid + '-other';
    ta.maxLength = ANSWER_MAX - 10;
    ta.rows = 3;
    ta.placeholder = 'Type your answer here';
    const tl = make('label', 'sr-only', 'Your own answer to: ' + item.title);
    tl.htmlFor = ta.id;
    otherWrap.append(tl, ta);
    const err = make('p', 'err');
    err.hidden = true;
    const send = make('button', 'btn small', null);
    send.type = 'button';
    send.append(make('span', null, 'Send'));
    send.disabled = true;
    const refresh = () => {
      buttons.forEach((b) => { const on = b.dataset.value === picked; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.classList.toggle('on', on); });
      otherWrap.hidden = picked !== OTHER;
      send.disabled = !picked || (picked === OTHER && !ta.value.trim());
    };
    item.choices.concat([OTHER]).forEach((label) => {
      const b = make('button', 'choice-btn', label);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', 'false');
      b.dataset.value = label;
      b.addEventListener('click', () => { picked = label; refresh(); if (label === OTHER) ta.focus(); });
      buttons.push(b);
      group.append(b);
    });
    ta.addEventListener('input', refresh);
    const row = make('div', 'row');
    row.append(send);
    if (sentBefore) {
      const cancel = make('button', 'later', 'Keep what I sent');
      cancel.type = 'button';
      cancel.addEventListener('click', () => { openAnswers.delete(item.id); replaceRow(item); });
      row.append(cancel);
    }
    send.addEventListener('click', async () => {
      let text = picked;
      if (picked === OTHER) {
        const w = cleanText(ta.value, ANSWER_MAX);
        if (!w) { err.textContent = 'A word or two is plenty.'; err.hidden = false; ta.focus(); return; }
        text = 'Other: ' + w;
        if (text.length > ANSWER_MAX) { err.textContent = 'That’s a lot! Could you keep it shorter? Email me the rest.'; err.hidden = false; return; }
      }
      err.hidden = true;
      setBusy(send, true, 'Sending…');
      busy++;
      try {
        await api.todo(item.id, 'answer', text);
        item.status = 'sent';
        item.answer = text;
        item.sent_on = todayISO;
        openAnswers.delete(item.id);
        busy--;
        replaceRow(item);
        announce('Sent, thank you!');
      } catch (e2) {
        busy--;
        setBusy(send, false);
        refresh();
        if (e2.code === 'signed_out') { quietSignOut(true); return; }
        err.textContent = words(e2);
        err.hidden = false;
      }
    });
    box.append(group, otherWrap, err, row);
    body.append(box);
  }

  function answerBlock(item, body, act) {
    if (item.choices && item.choices.length >= 2) { choiceBlock(item, body, act); return; }
    const kept = drafts.get('ans:' + item.id);
    if (kept && item.status === 'sent' && kept !== item.answer) openAnswers.add(item.id);
    const editing = openAnswers.has(item.id);
    if (item.status === 'sent' && item.answer && !editing) {
      const said = make('p', 'said');
      said.append(make('span', 'sr-only', 'You said: '), item.answer);
      body.append(said);
      const p = make('p', 'thanks-line');
      p.append(icon('i-check'), make('span', null, 'Sent, thank you! I’ll check it soon.'));
      body.append(p);
      const b = make('button', 'later', 'Change my answer');
      b.type = 'button';
      b.addEventListener('click', () => { openAnswers.add(item.id); replaceRow(item); const t = $('#todos > li[data-id="' + CSS.escape(item.id) + '"] textarea'); if (t) t.focus(); });
      act.append(b);
      return;
    }
    const box = make('div', 'answer-box');
    const id = 'ans-' + item.id.replace(/[^A-Za-z0-9]/g, '');
    const label = make('label', 'sr-only', 'Your answer to: ' + item.title);
    label.htmlFor = id;
    const ta = make('textarea', 'short');
    ta.id = id;
    ta.maxLength = ANSWER_MAX;
    ta.rows = 3;
    ta.placeholder = 'Type it here';
    // restore a saved draft (the server returns it as item.answer for an open item too), or the sent words while editing
    ta.value = kept || item.answer || '';
    const err = make('p', 'err');
    err.hidden = true;
    err.id = id + '-err';
    ta.setAttribute('aria-describedby', err.id);
    // autosave as they type (Oct 19 2026): a small quiet line for their own benefit. Send stays their "I am finished" signal.
    const saveNote = make('p', 'save-note');
    saveNote.hidden = true;
    saveNote.setAttribute('aria-live', 'polite');
    let lastSaved = ta.value;
    let saveTimer = 0;
    const setNote = (t) => { saveNote.textContent = t || ''; saveNote.hidden = !t; };
    const saveDraft = async () => {
      if (PREVIEW) return;
      const v = cleanText(ta.value, ANSWER_MAX + 1);
      if (v === null) return;                       // too long: Send says so; skip the autosave
      if (v === lastSaved) return;                  // nothing new to save
      if (v === '' && lastSaved === '') return;     // an empty box that held nothing saved: leave it be
      setNote('Saving…');
      try {
        await api.todo(item.id, 'draft', v);
        lastSaved = v;
        ta.dataset.saved = v;
        setNote('Draft saved');
      } catch (e2) {
        if (e2 && e2.code === 'signed_out') { setNote(''); return; }
        setNote('Couldn’t save, still here');       // the next keystroke tries again
      }
    };
    if (PREVIEW) {
      /* try-it mode: the box takes typing; nothing is saved or sent */
    } else if (editing) {
      // changing an answer already sent: keep it in this tab until Send, so the sent words stand until they commit
      ta.addEventListener('input', () => drafts.set('ans:' + item.id, ta.value));
    } else {
      // an open answer: autosave their words as they type, on blur, and as the page closes
      ta.dataset.draft = item.id;
      ta.dataset.saved = lastSaved;
      ta.addEventListener('input', () => { drafts.set('ans:' + item.id, ta.value); clearTimeout(saveTimer); saveTimer = setTimeout(saveDraft, 1500); });
      ta.addEventListener('blur', () => { clearTimeout(saveTimer); saveDraft(); });
      if (!draftPagehideWired) {
        draftPagehideWired = true;
        window.addEventListener('pagehide', () => {
          if (PREVIEW || DEMO || !token) return;
          $$('#todos textarea[data-draft]').forEach((t) => {
            const v = cleanText(t.value, ANSWER_MAX + 1);
            if (v === null) return;
            const saved = t.dataset.saved || '';
            if (v === saved || (v === '' && saved === '')) return;
            draftBeacon(t.dataset.draft, v);
          });
        });
      }
    }
    const row = make('div', 'row');
    const send = make('button', 'btn small', null);
    send.type = 'button';
    send.append(make('span', null, 'Send'));
    row.append(send);
    if (editing) {
      const cancel = make('button', 'later', 'Keep what I sent');
      cancel.type = 'button';
      cancel.addEventListener('click', () => { openAnswers.delete(item.id); drafts.set('ans:' + item.id, ''); replaceRow(item); });
      row.append(cancel);
    }
    send.addEventListener('click', async () => {
      const text = cleanText(ta.value, ANSWER_MAX + 1);
      if (!text) { err.textContent = 'Just a word or two is plenty.'; err.hidden = false; ta.focus(); return; }
      if (text.length > ANSWER_MAX) { err.textContent = 'That’s a lot! Could you keep it under 1,000 characters? Email me the rest.'; err.hidden = false; return; }
      err.hidden = true;
      setBusy(send, true, 'Sending…');
      busy++;
      try {
        const r = await api.todo(item.id, 'answer', text);
        item.status = 'sent';
        item.answer = text;
        item.sent_on = todayISO;
        drafts.set('ans:' + item.id, '');
        openAnswers.delete(item.id);
        busy--;
        replaceRow(item);
        announce('Sent, thank you!');
      } catch (e2) {
        busy--;
        setBusy(send, false);
        if (e2.code === 'signed_out') { quietSignOut(true); return; }
        err.textContent = words(e2);
        err.hidden = false;
      }
    });
    box.append(label, ta, err, saveNote, row);
    body.append(box);
  }

  /* ---- photos and files, sent right here ---- */
  function uploadBlock(item, body, act, sentLine) {
    const kind = UPLOAD_TYPES[item.accept] || UPLOAD_TYPES.photos;
    const noun = kind.say; // photos or files
    if (item.files_count > 0) body.append(sentLine(plural(item.files_count, noun === 'photos' ? 'photo' : 'file', noun) + ' sent. Thank you!'));
    const room = UPLOAD_PER_ITEM - item.files_count;
    if (room <= 0) { body.append(make('p', 'detail', 'That’s all this spot can hold. Email me any more, or share an album link.')); return; }
    const id = 'up-' + item.id.replace(/[^A-Za-z0-9]/g, '');
    const input = make('input', 'up-input');
    input.type = 'file';
    input.id = id;
    input.multiple = true;
    input.accept = kind.accept;
    const pick = make('label', 'pick pick-btn');
    pick.htmlFor = id;
    pick.append(icon('i-up'), make('span', null, item.files_count ? 'Add more' : noun === 'photos' ? 'Add photos' : 'Add files'));
    const progress = make('p', 'progress');
    progress.setAttribute('role', 'status');
    input.addEventListener('change', () => sendFiles(item, input, pick, progress, kind));
    act.append(input, pick);
    body.append(progress);
  }

  async function sendFiles(item, input, pick, progress, kind) {
    const chosen = Array.from(input.files || []);
    input.value = '';
    if (!chosen.length || pick.getAttribute('aria-disabled') === 'true') return;
    const skipped = [];
    let files = chosen.filter((f) => { const ok = kind.ext.includes(extOf(f.name)); if (!ok) skipped.push(f.name); return ok; });
    const room = UPLOAD_PER_ITEM - item.files_count;
    if (files.length > room) { skipped.push(plural(files.length - room, 'extra file', 'extra files')); files = files.slice(0, room); }
    if (!files.length) { progress.className = 'progress err'; progress.textContent = 'Those didn’t fit here. Photos, PDFs or logo files work best.'; return; }
    busy++;
    pick.setAttribute('aria-disabled', 'true');
    input.disabled = true;
    progress.className = 'progress';
    progress.textContent = 'Getting them ready…';
    let sent = 0;
    try {
      const ready = [];
      for (const f of files) {
        const s = item.accept === 'photos' || !item.accept ? await shrink(f) : f;
        if (s.size > UPLOAD_MAX) skipped.push(f.name + ' (over 15 MB)'); else ready.push(s);
      }
      if (!ready.length) throw Object.assign(fail('input', 400), { reason: 'size' });
      const total = ready.length;
      let count = item.files_count;
      // sends of up to 10 files and about 25 MB each
      const batches = [];
      for (const f of ready) {
        const last = batches[batches.length - 1];
        if (last && last.length < UPLOAD_PER_SEND && last.bytes + f.size <= UPLOAD_SEND_BYTES) { last.push(f); last.bytes += f.size; }
        else { const b = [f]; b.bytes = f.size; batches.push(b); }
      }
      for (const batch of batches) {
        const r = await api.upload(item.id, batch.slice(), (p) => {
          const pct = Math.round(((sent + p * batch.length) / total) * 100);
          progress.textContent = 'Sending… ' + Math.min(99, pct) + '%';
        });
        sent += batch.length;
        count = r && Number.isFinite(+r.files_count) ? +r.files_count : count + batch.length;
        item.files_count = count;
        item.status = 'sent';
      }
      item.files_count = count;
      item.status = 'sent';
      item.sent_on = todayISO;
      busy--;
      replaceRow(item);
      const msg = plural(total, kind.say === 'photos' ? 'photo' : 'file', kind.say) + ' sent. Thank you!' +
        (skipped.length ? ' (I left out ' + skipped.slice(0, 3).join(', ') + (skipped.length > 3 ? ' and more' : '') + '.)' : '');
      toast(msg);
    } catch (err) {
      busy--;
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      if (sent > 0) { replaceRow(item); toast('Some arrived, but not all. ' + words(err), 9000); return; }
      pick.removeAttribute('aria-disabled');
      input.disabled = false;
      progress.className = 'progress err';
      progress.textContent = words(err);
    }
  }

  // Big phone photos are shrunk in the browser first (longest side 2400 px, JPEG), like the getting-started
  // page does, so they send quickly and stay under the server's limit. Anything else goes as is.
  async function shrink(f) {
    if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 1.5 * MB || !window.createImageBitmap) return f;
    try {
      const bmp = await createImageBitmap(f);
      const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(bmp.width * k); cv.height = Math.round(bmp.height * k);
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const blob = await new Promise((res) => cv.toBlob(res, 'image/jpeg', 0.86));
      if (!blob || blob.size >= f.size) return f;
      return new File([blob], f.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg', lastModified: f.lastModified });
    } catch (e) { return f; }
  }

  /* ---- where we are ---- */
  function renderTimeline() {
    const cur = me.timeline.current;
    const ci = stageIndex(cur);
    const live = cur === 'care' || cur === 'resting';
    // the steps come from the server (the same source as the Studio's timeline). Mockup sent and Choosing are always behind a client
    // who is in their portal, so they show as done when the server does not send them. An older server sends only the stages, and the
    // steps are worked out from the stage they are in.
    const sent = arr(me.timeline.steps);
    const FALLBACK = [['getting_started', 'Getting started'], ['setup', 'Setup'], ['build', 'Build and review'], ['launch', 'Launch'], ['settling_in', 'Settling in']];
    const at = { getting_started: 0, call: 1, draft: 2, changes: 2, launch: 3, settling_in: 4 }[cur];
    const own = sent.length ? sent.map((s) => ({ key: s.key, label: s.label, date: s.date || '', est: str(s.est, 10), until: s.until || '', turn: s.turn || '', say: s.say || '', usual: s.usual || 0, state: s.state }))
      : FALLBACK.map(([key, label], i) => {
        const st = me.timeline.stages.find((x) => x.key === (key === 'setup' ? 'call' : key === 'build' ? 'draft' : key)) || {};
        return { key, label, date: st.date || '', est: '', until: '', turn: '', say: '', usual: 0, state: at === undefined || i < at ? 'done' : i === at ? 'now' : 'next' };
      });
    const lead = own.some((x) => x.key === 'mockup') ? [] : [{ key: 'mockup', label: 'Mockup sent', state: 'done' }, { key: 'choosing', label: 'Choosing', state: 'done' }];
    // after settling in comes care (the same closing row as the site's timeline); a server that sends its own care row wins
    const tail = own.some((x) => x.key === 'care') ? [] : [{ key: 'care', label: 'Care', say: '', state: live ? 'done' : 'next', until: '', est: '', date: '', turn: '', usual: 0 }];
    const list = lead.concat(own, tail);
    $('#tl').replaceChildren(...list.map((s) => {
      const li = make('li', s.state);
      if (s.state === 'now') li.setAttribute('aria-current', 'step');
      const dot = make('span', 'dot');
      dot.setAttribute('aria-hidden', 'true');
      if (s.state === 'done') dot.append(icon('i-check'));
      const body = make('div');
      const name = make('span', 'name');
      name.append(make('span', null, s.label));
      if (s.state === 'now') name.append(make('span', 'now-pill', 'Now'));
      else if (s.state === 'done') name.append(make('span', 'sr-only', '(done)'));
      body.append(name);
      const d = shortDate(s.key === 'settling_in' && s.until ? s.until : s.date);
      // the draft link is already here: its date is when it's finished, not when it arrives
      const draftHere = (s.key === 'draft' || s.key === 'build') && s.state === 'now' && !!me.things.draft;
      let when = '';
      const estD = s.state !== 'done' ? shortDate(s.est) : '';
      if (estD) when = 'Est. ' + estD; // ADD 64: a projection, same day as the Coming up box
      else if (d) {
        if (s.state === 'done') when = d;
        else if (s.key === 'settling_in') when = (s.state === 'now' ? 'Until ' : 'Until about ') + d;
        else if (s.key === 'call' || s.key === 'setup') when = isPast(s.date) ? d : 'About ' + d;
        else if (draftHere) when = isPast(s.date) ? '' : 'Finished about ' + d;
        else if (s.state === 'now') when = isPast(s.date) ? 'Since ' + d : 'About ' + d;
        else when = 'About ' + d;
      }
      if (s.key === 'care' && !when) when = 'After settling in';
      body.append(make('span', estD ? 'when est' : 'when', when));
      if (s.usual && s.state !== 'done') body.append(make('span', 'usual', 'Usually ' + s.usual + (s.usual === 1 ? ' day' : ' days')));
      const say = draftHere ? 'Your draft is growing. Peek anytime with your private link.' : (s.say || STAGE_SAY[s.key]);
      if (s.state === 'now' && say) body.append(make('p', 'say', say));
      if (s.state === 'now' && s.turn) body.append(make('p', 'turn', s.turn === 'you' ? 'Your turn' : 'My turn'));
      if (s.state === 'now' && me.timeline.last_update) body.append(make('p', 'say last-update', 'Last update' + (shortDate(me.timeline.last_update.date) ? ' ' + shortDate(me.timeline.last_update.date) : '') + ': ' + me.timeline.last_update.text));
      li.append(dot, body);
      return li;
    }));
    // once the site is live, the finished steps fold away into one line
    $('#h-where').textContent = cur === 'care' ? 'Live, and in good hands' : cur === 'resting' ? 'All done, and all yours' : 'Your site, step by step';
    $('#tl').hidden = live;
    const more = $('#b-tl-more');
    more.hidden = !live;
    more.textContent = 'See every step';
    more.setAttribute('aria-expanded', 'false');
    const after = $('#tl-after');
    after.replaceChildren();
    if (cur === 'care') {
      const since = shortDate(me.timeline.care_since || (me.pay.find((p) => p.key === 'care') || {}).paid_on || stageDate('settling_in'));
      after.append(icon('i-full'), make('span', null, 'Live and in my care' + (since ? ' since ' + since : '') + '.'));
      after.hidden = false;
    } else if (cur === 'resting') {
      const span = make('span', null, 'Your site is all yours. If you ever need me, just email ');
      const a = make('a', null, TAYA);
      a.href = 'mailto:' + TAYA;
      span.append(a, '.');
      after.append(icon('i-full'), span);
      after.hidden = false;
    } else after.hidden = true;
    renderLaunch();
  }

  /* ---- launch date (new clients only; the server sends `launch` only when it is on for them) ---- */
  function renderLaunch() {
    const box = $('#tl-launch');
    if (!box) return;
    box.replaceChildren();
    const L = me.launch;
    const live = me.timeline.current === 'care' || me.timeline.current === 'resting';
    if (!L || live) { box.hidden = true; return; }
    if (L.moves_text) box.append(make('p', 'tl-moves', L.moves_text));
    box.append(make('p', 'tl-est', L.estimate_text));
    if (L.overdue_text) box.append(make('p', 'tl-late', L.overdue_text));
    if (L.requested) {
      box.append(make('p', 'tl-asked', 'You asked for ' + (shortDate(L.requested.date) || L.requested.date) + '. I’ll write you back about it.'));
    } else if (L.can_request) {
      const open = make('button', 'later', 'Need a different launch date?');
      open.type = 'button';
      const form = make('form', 'tl-form');
      form.hidden = true;
      const l1 = make('label', null, 'The date you would like');
      const d = make('input'); d.type = 'date'; d.required = true; d.id = 'in-launch-date';
      l1.append(d);
      const l2 = make('label', null, 'Anything I should know? (optional)');
      const n = make('textarea'); n.maxLength = 300; n.rows = 2; n.id = 'in-launch-note';
      l2.append(n);
      const go = make('button', 'btn', 'Send my request'); go.type = 'submit';
      form.append(l1, l2, go);
      open.addEventListener('click', () => { form.hidden = !form.hidden; open.setAttribute('aria-expanded', String(!form.hidden)); if (!form.hidden) d.focus(); });
      form.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (!d.value) { d.focus(); return; }
        if (DEMO) { toast('Demo: nothing was saved.'); return; }
        go.disabled = true;
        try {
          const res = await postJSON('/launch-request', { date: d.value, note: n.value.trim() }, token);
          me.launch.requested = { date: str(res && res.requested && res.requested.date, 10) || d.value };
          renderLaunch();
          toast('Thanks, I got your request. I’ll write you back about it.');
        } catch (e) {
          toast(e.code === 'slow_down' ? 'That’s a lot of tries for now. Try again in a bit.' : e.code === 'input' ? 'Pick a day after today, within the next year.' : 'That didn’t go through. Try again?');
        } finally { go.disabled = false; }
      });
      box.append(open, form);
    }
    box.hidden = false;
  }

  /* ---- your things ---- */
  /* ---- Brand kit (Nov 4 2026, ADD 57) ----
     Read only for them, set from the Studio. Shows only the parts that are set (colors, fonts, logo, brand sheet); the tab is hidden
     until at least one is. Fonts are the same self-hosted faces as the headings (BRAND_FONTS). Tap a color to copy its code. */
  async function bkitCopy(text, what) {
    try { await navigator.clipboard.writeText(text); toast('Copied ' + what + '.', 2600); } catch (e) { toast(what.charAt(0).toUpperCase() + what.slice(1) + ': ' + text, 6000); }
  }
  function bkitDownload(l, name, label) {
    const b = make('button', 'open-btn', null);
    b.type = 'button';
    b.dataset.read = '1'; // saves a file they already have: stays on in a Studio preview
    b.append(make('span', null, label), icon('i-doc'));
    b.setAttribute('aria-label', label + ' of your logo');
    b.addEventListener('click', () => {
      try {
        let blob;
        if (l.kind === 'svg') blob = new Blob([l.text], { type: 'image/svg+xml' });
        else { const bin = atob(l.b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); blob = new Blob([u], { type: 'image/' + l.kind }); }
        const a = make('a'); a.href = URL.createObjectURL(blob); a.download = name + '.' + (l.kind === 'jpeg' ? 'jpg' : l.kind); a.rel = 'noopener';
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      } catch (e) { toast('That didn’t download. Ask me and I’ll email it.'); }
    });
    return b;
  }
  function renderBrandKit() {
    const sec = $('#sec-brand');
    const body = $('#bkit-body');
    const br = me && me.brand;
    const colors = br && br.colors ? br.colors.slice() : [];
    if (br && br.accent && !colors.some((c) => c.hex === br.accent)) colors.unshift({ name: 'Accent', hex: br.accent });
    const hasFonts = !!(br && (br.heading || br.body));
    const hasLogo = !!(br && br.logos && (br.logos.light || br.logos.dark));
    const hasSheet = !!(br && (br.sheet || br.sheet_url)) || !!(me && me.things && me.things.brand_sheet);
    const hasExtras = !!(br && br.extras && Object.keys(br.extras).length);
    if (!me || (!colors.length && !hasFonts && !hasLogo && !hasSheet && !hasExtras)) { setHidden(sec, true); body.replaceChildren(); return; }
    const parts = [];
    if (colors.length) {
      const h = make('h3', 'small-h', 'Colors');
      const ul = make('ul', 'bkit-swatches');
      colors.forEach((c) => {
        const li = make('li');
        const b = make('button', 'bkit-sw');
        b.type = 'button';
        b.dataset.read = '1'; // copying a code changes nothing
        const chip = make('span', 'bkit-chip'); chip.style.background = c.hex; chip.setAttribute('aria-hidden', 'true');
        b.append(chip, make('span', 'bkit-name', c.name || c.hex.toUpperCase()), make('span', 'bkit-hex', c.hex.toUpperCase()));
        b.setAttribute('aria-label', (c.name || 'Color') + ' ' + c.hex.toUpperCase() + ', tap to copy');
        const hexEl = b.querySelector('.bkit-hex'), hexWas = hexEl ? hexEl.textContent : '';
        b.addEventListener('click', () => {
          bkitCopy(c.hex.toUpperCase(), (c.name || 'color') + ' code');
          // Nov 13 2026 (Pollen): say it on the swatch itself, so a click always visibly does something
          if (hexEl) { hexEl.textContent = 'Copied!'; b.classList.add('copied'); setTimeout(() => { hexEl.textContent = hexWas; b.classList.remove('copied'); }, 1600); }
        });
        li.append(b); ul.append(li);
      });
      parts.push(h, ul, make('p', 'bkit-hint', 'Click or tap a color to copy its code.'));
    }
    if (hasFonts) {
      parts.push(make('h3', 'small-h', 'Fonts'));
      const wrap = make('div', 'bkit-fonts');
      [['Headings', br.heading], ['Body text', br.body]].forEach(([label, key]) => {
        if (!key || !BRAND_FONTS[key]) return;
        const name = BRAND_FONTS[key][0];
        const card = make('div', 'bkit-font');
        card.append(make('span', 'bkit-flabel', label));
        const nm = make('p', 'bkit-fname', name);
        const sample = make('p', 'bkit-sample', 'Everything grows from here.');
        sample.style.fontFamily = fontStack(key);
        card.append(nm, sample);
        const a = make('a', 'bkit-flink', 'Free to use. Get it from Google Fonts');
        a.href = 'https://fonts.google.com/specimen/' + encodeURIComponent(name).replace(/%20/g, '+');
        a.target = '_blank'; a.rel = 'noopener noreferrer';
        card.append(a);
        wrap.append(card);
      });
      parts.push(wrap);
    }
    if (hasLogo) {
      parts.push(make('h3', 'small-h', 'Logo'));
      const wrap = make('div', 'bkit-logos');
      [['light', 'On light backgrounds', 'logo'], ['dark', 'On dark backgrounds', 'logo-dark']].forEach(([k, label, file]) => {
        const l = br.logos[k];
        if (!l || !logoSrc(l)) return;
        const card = make('div', 'bkit-logo');
        const plate = make('div', 'bkit-plate ' + k);
        const img = make('img'); img.src = logoSrc(l); img.alt = (me.client.business || 'Your') + ' logo, ' + label.toLowerCase(); img.decoding = 'async';
        img.addEventListener('error', () => { card.remove(); });
        plate.append(img);
        const fmt = l.kind === 'svg' ? 'SVG' : l.kind.toUpperCase().replace('JPEG', 'JPG');
        card.append(plate, make('span', 'bkit-flabel', label), bkitDownload(l, ((me.client.business || 'logo').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'logo') + '-' + file, 'Download ' + fmt));
        wrap.append(card);
      });
      parts.push(wrap);
    }
    // Nov 13 2026 (Pollen, Tera's kit): icons, your site address with its QR code and link picture, and your card and merch designs.
    // Files are static assets of this site (brand/clients/<folder>/<file>); the server only ever sends names from its own whitelist.
    const ex = (br && br.extras) || {};
    const exUrl = (f) => 'brand/clients/' + String(f).replace(/[^a-z0-9._@\/-]/gi, '');
    const exCard = (name, f, kind) => {
      const card = make('div', 'bkit-xcard');
      const plate = make('div', 'bkit-xplate');
      const im = make('img'); im.src = exUrl(f); im.alt = name; im.loading = 'lazy'; im.decoding = 'async';
      im.addEventListener('error', () => { card.remove(); });
      plate.append(im);
      const a = make('a', 'open-btn', null);
      a.href = exUrl(f); a.download = String(f).split('/').pop(); a.rel = 'noopener';
      a.dataset.read = '1';
      a.append(make('span', null, 'Download'), icon('i-doc'));
      a.setAttribute('aria-label', 'Download ' + name);
      card.append(plate, make('span', 'bkit-flabel', name), a);
      return card;
    };
    if (ex.icons && ex.icons.length) {
      parts.push(make('h3', 'small-h', 'Icons'));
      const wrap = make('div', 'bkit-xgrid');
      ex.icons.forEach((x) => wrap.append(exCard(x.name, x.file)));
      parts.push(wrap);
    }
    if (ex.links && ex.links.length) {
      parts.push(make('h3', 'small-h', 'Your site address'));
      ex.links.forEach((x) => {
        const row = make('div', 'bkit-link');
        const top = make('div', 'bkit-linktop');
        const cp = make('button', 'bkit-sw bkit-urlcopy'); cp.type = 'button'; cp.dataset.read = '1';
        const u = make('span', 'bkit-hex', x.url.replace(/^https:\/\//, ''));
        cp.append(make('span', 'bkit-name', x.label), u);
        const was = u.textContent;
        cp.addEventListener('click', () => { bkitCopy(x.url, x.label); u.textContent = 'Copied!'; cp.classList.add('copied'); setTimeout(() => { u.textContent = was; cp.classList.remove('copied'); }, 1600); });
        top.append(cp);
        row.append(top);
        if (x.file) row.append(exCard(/\.svg$/.test(x.file) ? 'QR code for ' + x.label : x.label + ' picture', x.file));
        parts.push(row);
      });
    }
    if (ex.designs && ex.designs.length) {
      parts.push(make('h3', 'small-h', 'Your cards and merch'));
      const wrap = make('div', 'bkit-xgrid wide');
      ex.designs.forEach((x) => wrap.append(exCard(x.name, x.file)));
      parts.push(wrap);
    }
    if (hasSheet) {
      parts.push(make('h3', 'small-h', 'Brand sheet'));
      const row = make('div', 'bkit-sheet');
      row.append(make('p', null, 'Your colors, fonts and logo files, all on one sheet.'), br && br.sheet_url ? sheetLink(br.sheet_url) : fileButton('brand_sheet', null, 'Open', 'brand sheet'));
      parts.push(row);
    }
    const missing = [];
    if (!colors.length) missing.push('colors');
    if (!hasFonts) missing.push('fonts');
    if (!hasLogo) missing.push('logo');
    if (!hasSheet) missing.push('brand sheet');
    const isLive = stageIndex(me.timeline.current) >= 5;
    // Nov 13 2026 (Pollen, Tera is live): after launch it is not "still to come at launch"
    if (missing.length) parts.push(make('p', 'bkit-soon', isLive ? 'Taya is still putting together: ' + missing.join(', ') + '.' : 'Still to come at launch: ' + missing.join(', ') + '.'));
    body.replaceChildren(...parts);
    setHidden(sec, false);
  }

  // (Nov 20 2026) the agreement, signed in a pop-up: a link to the words, a name, "I have read and agree", Sign.
  function signDialog(opener) {
    const cur = me.things.agreement_current || { version: '2026-11-13', sha256: '', url: 'https://webfaery.love/agreement/2026-11-13.html' };
    const back = make('div', 'agr-back');
    const box = make('div', 'agr-box');
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'agr-h');
    const h = make('h2', null, 'Our agreement'); h.id = 'agr-h';
    const a = make('a', null, 'Read the agreement (opens in a new tab)');
    a.href = cur.url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    const linkP = make('p'); linkP.append(a);
    const lbl = make('label', null, 'Your full name');
    const nm = make('input'); nm.type = 'text'; nm.maxLength = 120; nm.autocomplete = 'name'; nm.id = 'agr-name'; nm.required = true;
    lbl.append(nm);
    const cl = make('label', 'agr-check');
    const cb = make('input'); cb.type = 'checkbox'; cb.id = 'agr-ok';
    cl.append(cb, make('span', null, ' I have read and agree'));
    const msg = make('p', 'hint'); msg.setAttribute('role', 'alert');
    const go = make('button', 'btn small', 'Sign'); go.type = 'button';
    const no = make('button', 'later', 'Close'); no.type = 'button';
    const acts = make('div', 'agr-acts'); acts.append(go, no);
    box.append(h, make('p', null, 'It is one short page. Read it, then type your name to sign.'), linkP, lbl, cl, msg, acts);
    back.append(box);
    document.body.append(back);
    const close = () => { document.removeEventListener('keydown', onKey, true); back.remove(); if (opener && document.contains(opener)) opener.focus({ preventScroll: true }); };
    const onKey = (ev) => {
      if (ev.key === 'Escape') { ev.preventDefault(); close(); return; }
      if (ev.key === 'Tab') {
        const f = Array.from(box.querySelectorAll('a, button, input')).filter((x) => !x.disabled);
        if (!f.length) return;
        const i = f.indexOf(document.activeElement);
        if (ev.shiftKey && i <= 0) { ev.preventDefault(); f[f.length - 1].focus(); }
        else if (!ev.shiftKey && i === f.length - 1) { ev.preventDefault(); f[0].focus(); }
      }
    };
    document.addEventListener('keydown', onKey, true);
    back.addEventListener('pointerdown', (ev) => { if (ev.target === back) close(); });
    no.addEventListener('click', close);
    go.addEventListener('click', async () => {
      const name = nm.value.trim().replace(/\s+/g, ' ');
      if (!name) { msg.textContent = 'Please type your full name.'; nm.focus(); return; }
      if (!cb.checked) { msg.textContent = 'Please tick “I have read and agree”.'; cb.focus(); return; }
      msg.textContent = '';
      go.disabled = true;
      try {
        let res;
        if (DEMO) res = { signed_name: name, signed_on: new Date().toISOString().slice(0, 10), version: cur.version };
        else res = await api.signAgreement(name, cur);
        me.things.agreement = { file: false, signed_name: str(res && res.signed_name, 120) || name, signed_on: str(res && res.signed_on, 30), version: str(res && res.version, 40) || cur.version };
        me.list.open = me.list.open.filter((x) => !(x.kind === 'start' && (x.start_step === 'sign' || x.derived)));
        close();
        renderList();
        renderThings();
        toast('Thank you, it is signed.');
      } catch (e) {
        go.disabled = false;
        msg.textContent = e.code === 'agreement_changed' ? 'The agreement was updated. Please reload and read the new one.'
          : e.code === 'input' ? 'Please check your name and the tick box, then try again.'
          : e.code === 'signed_out' ? 'You were signed out. Please sign in again.'
          : e.code === 'slow_down' ? 'That is a lot of tries for now. Try again in a bit.' : 'That didn’t go through. Try again?';
      }
    });
    nm.focus();
  }

  function renderThings() {
    const c = me.client;
    const th = me.things;
    const ci = stageIndex(me.timeline.current);
    const rows = [];
    const row = (ico, name, sub, actions, waiting) => {
      const li = make('li', 'thing' + (waiting ? ' waiting' : ''));
      const i = make('span', 'ico');
      i.append(icon(ico));
      li.append(i, make('span', 't-name', name));
      if (sub) li.append(make('span', 't-sub', sub));
      if (actions && actions.length) { const a = make('span', 't-act'); a.append(...actions); li.append(a); }
      rows.push(li);
      return li;
    };

    // their live site once it's out, otherwise the draft
    if (c.site_url && ci >= 4) row('i-globe', 'Your site', hostOf(c.site_url), [outLink(c.site_url, 'Visit', null, 'your live site')]);
    else if (me.mockup) row('i-eye', 'Your mockup', 'Pick a build and tap anything to leave me a note.', [outLink(me.mockup.url, 'Open', null, 'your mockup')]);
    else if (th.draft) row('i-eye', 'Your draft', th.draft.note || 'A private link, just for you.', [outLink(th.draft.url, 'Open', null, 'your private draft')]);
    else {
      const d = shortDate(stageDate('draft'));
      row('i-eye', 'Your draft', d && ci <= 2 ? 'Comes about ' + d + '. I’ll email you the link.' : 'Your private link comes with your draft.', null, true);
    }

    // the agreement
    if (th.agreement) {
      const a = th.agreement;
      const signed = a.signed_name ? 'Signed' + (a.signed_on ? ' ' + shortDate(a.signed_on) : '') + ' as ' + a.signed_name : 'Signed, thank you';
      if (LAUNCHED.includes(me.timeline.current) && !a.signed_name) {
        row('i-sign', 'Our agreement', 'On file with Taya. Want a copy? Just ask.', a.file ? [fileButton('agreement', null, 'Open', 'agreement')] : null);
      } else if (a.file) row('i-sign', 'Our agreement', signed, [fileButton('agreement', null, 'Open', 'agreement')]);
      else row('i-sign', 'Our agreement', signed + '. Want a copy? Just ask.', null);
    } else if (LAUNCHED.includes(me.timeline.current)) {
      // (Nov 20 2026, Tera) launched: signing works right here, with no getting-started page and no questions
      const sb = make('button', 'later', 'Sign it');
      sb.type = 'button';
      sb.addEventListener('click', () => signDialog(sb));
      row('i-sign', 'Our agreement', 'Not signed yet. It takes a minute, right here.', me.things.agreement_current || DEMO ? [sb] : null, true);
    } else if (!me.start_open) {
      // nothing to sign until Taya has written back after their mockup
      row('i-sign', 'Our agreement', 'Nothing to sign yet. It comes later, once we’ve talked over email.', null, true);
    } else {
      const st = startItem();
      if (st && st.status === 'sent') {
        row('i-sign', 'Our agreement', 'Signed on your getting-started page? I’ll add it here once I’ve had a look.', null, true);
      } else {
        row('i-sign', 'Our agreement', 'Not signed yet. It’s one short page, on your getting-started page.', [startLink('sign', 'Sign it', 'later')], true);
      }
    }

    const sheetUrl = me.brand && me.brand.sheet_url;
    row('i-palette', 'Your brand sheet', th.brand_sheet || sheetUrl ? 'Your colors, fonts and logo files' : 'Comes at launch',
      sheetUrl ? [sheetLink(sheetUrl)] : th.brand_sheet ? [fileButton('brand_sheet', null, 'Open', 'brand sheet')] : null, !th.brand_sheet && !sheetUrl);
    row('i-key', 'The “Your site” sheet', th.handoff_sheet ? 'What lives where, and which logins are yours' : 'Comes at launch',
      th.handoff_sheet ? [fileButton('handoff_sheet', null, 'Open', 'site sheet')] : null, !th.handoff_sheet);

    // receipts
    if (th.receipts.length) {
      const li = row('i-receipt', th.receipts.length === 1 ? 'Your receipt' : 'Your receipts', 'Stripe also emails a receipt each time.');
      const ul = make('ul', 'receipts');
      th.receipts.forEach((r) => {
        const item = make('li');
        item.append(make('span', null, r.label), fileButton('receipt', r.name, 'Open', r.label, 'later'));
        ul.append(item);
      });
      li.append(ul);
    } else row('i-receipt', 'Your receipts', 'None yet. Stripe also emails a receipt each time.', null, true);

    $('#things').replaceChildren(...rows);
  }

  // (Nov 18 2026) the brand sheet as a web page of its own: a plain link in a new tab, no file to fetch
  function sheetLink(href) {
    const a = make('a', 'open-btn');
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener';
    a.dataset.read = '1';
    a.append(make('span', null, 'Open'), icon('i-doc'));
    a.setAttribute('aria-label', 'Open your brand sheet');
    return a;
  }
  function fileButton(thing, name, label, what, cls) {
    const b = make('button', cls || 'open-btn', null);
    b.type = 'button';
    b.dataset.read = '1'; // opens a file: stays on in a Studio preview
    b.append(make('span', null, label));
    if (!cls) b.append(icon('i-doc'));
    b.setAttribute('aria-label', label + ' your ' + what.replace(/^your /i, ''));
    b.addEventListener('click', () => openFile(b, thing, name, what));
    return b;
  }

  // Files come through the server only for the signed-in client, then open here as a private blob.
  // A tab is opened during the tap (so phones allow it) and filled once the file arrives.
  async function openFile(btn, thing, name, what) {
    if (btn.getAttribute('aria-busy') === 'true') return;
    let win = null;
    try { win = window.open('', '_blank'); } catch (e) { win = null; }
    if (win) { try { win.opener = null; win.document.title = 'Opening…'; win.document.body.textContent = 'Opening your file…'; } catch (e) { /* fine */ } }
    btn.setAttribute('aria-busy', 'true');
    try {
      const r = await api.file(thing, name || undefined);
      const type = SAFE_TYPES.includes(r.type) ? r.type : 'application/octet-stream';
      const url = URL.createObjectURL(new Blob([r.blob], { type }));
      if (win && !win.closed && type !== 'application/octet-stream') win.location.href = url;
      else {
        if (win) win.close();
        const a = make('a');
        a.href = url;
        a.download = (what || 'file').replace(/[^\w ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + ({ 'application/pdf': '.pdf', 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp' }[type] || '');
        document.body.append(a);
        a.click();
        a.remove();
      }
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch (err) {
      if (win) win.close();
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      toast(err.code === 'not_found' ? 'That file isn’t here anymore. Email me and I’ll send it again.' : words(err));
    } finally { btn.removeAttribute('aria-busy'); }
  }

  /* ---- your shop's orders (Oct 8 2026) ----
     Only for a client whose shop runs on Web Faery's server (the server answers shop: null for everyone else, and
     the section stays hidden). Newest first: what, size, total, the full shipping address, a Packed tick (the one
     thing saved from here) and a link to the order in their own Stripe. Addresses leave the server 30 days after
     Packed; then the row says where it went, and Stripe keeps the whole order. */
  let shop = null;           // { shop: { name, test }, orders: [...] } as the server last sent it (cleaned)
  let ordersBusy = false;
  async function loadOrders() {
    if (ordersBusy) return;
    ordersBusy = true;
    try {
      const d = await api.shopOrders();
      shop = cleanShop(d);
      renderOrders();
      if (shop) loadCodes(); else { codes = null; $('#sec-codes').hidden = true; }
      if (shop) loadProducts(); else hideProducts(); // the Products card (Oct 10 2026)
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      // a shop that can't load right now keeps what it showed; a client without one sees nothing new
      if (!shop) $('#sec-orders').hidden = true;
    } finally { ordersBusy = false; }
  }
  function cleanShop(d) {
    d = d && typeof d === 'object' ? d : {};
    if (!d.shop || typeof d.shop !== 'object') return null;
    const stripeUrl = (u) => { const s = safeUrl(u); return /^https:\/\/dashboard\.stripe\.com\//.test(s) ? s : ''; };
    const order = (o) => {
      if (!o || typeof o !== 'object' || !str(o.id)) return null;
      const a = o.address && typeof o.address === 'object' ? o.address : null;
      return {
        id: str(o.id, 20), day: str(o.day, 10), total: str(o.total, 20), ship_option: str(o.ship_option, 120),
        city: str(o.city, 120), state: str(o.state, 60), packed_on: str(o.packed_on, 10), cleared_on: str(o.address_cleared_on, 10),
        test: !!o.test, oversold: !!o.oversold, stripe_url: stripeUrl(o.stripe_url),
        code: str(o.code, 30), discount: str(o.discount, 20), note: str(o.note, 600),
        shipped_on: str(o.shipped_on, 10), carrier: str(o.carrier, 40), tracking: str(o.tracking, 60),
        tracking_url: safeUrl(o.tracking_url), emailed_on: str(o.emailed_on, 10), can_email: !!o.can_email,
        items: arr(o.items).slice(0, 50).map((it) => ({ title: str(it && it.title, 250), size: str(it && it.size, 30), qty: Math.max(1, Math.min(999, Math.round(+(it && it.qty) || 1))), total: str(it && it.total, 20) })).filter((it) => it.title),
        address: a ? { name: str(a.name, 200), line1: str(a.line1, 200), line2: str(a.line2, 200), city: str(a.city, 120), state: str(a.state, 60), postal_code: str(a.postal_code, 20), country: str(a.country, 8) } : null
      };
    };
    return { shop: { name: str(d.shop.name, 120), test: !!d.shop.test }, orders: arr(d.orders).slice(0, 200).map(order).filter(Boolean) };
  }
  function renderOrders() {
    const sec = $('#sec-orders');
    if (!shop) { sec.hidden = true; return; }
    sec.hidden = false;
    $('#orders-test').hidden = !shop.shop.test;
    $('#orders-empty').hidden = shop.orders.length > 0;
    $('#orders').replaceChildren(...shop.orders.map(orderRow));
  }
  function orderRow(o) {
    const li = make('li', 'order' + (o.packed_on ? ' packed' : ''));
    li.dataset.order = o.id;
    const head = make('div', 'o-head');
    head.append(make('span', 'o-date', shortDate(o.day) || 'New'), make('span', 'o-total', o.total));
    li.append(head);
    const items = make('ul', 'o-items');
    o.items.forEach((it) => {
      const row = make('li');
      row.append(make('span', 'o-what', it.title + (it.size ? ', size ' + it.size : '')), make('span', 'o-cost', (it.qty > 1 ? it.qty + ' for ' : '') + it.total));
      items.append(row);
    });
    li.append(items);
    if (o.code) li.append(make('p', 'o-code', 'Code ' + o.code + (o.discount ? ', ' + o.discount + ' off' : '')));
    const ship = make('div', 'o-ship');
    const where = [o.city, o.state].filter(Boolean).join(', ');
    if (o.address) {
      const a = o.address;
      ship.append(make('span', 'o-label', 'Ship to'));
      const lines = make('p', 'o-addr');
      [a.name, a.line1, a.line2, [[a.city, a.state].filter(Boolean).join(', '), a.postal_code].filter(Boolean).join(' '), a.country && a.country !== 'US' ? a.country : '']
        .filter(Boolean).forEach((t) => lines.append(make('span', null, t)));
      ship.append(lines);
    } else if (o.cleared_on) {
      ship.append(make('span', 'o-label', 'Shipped to'), make('p', 'o-gone', (where ? where + '. ' : '') + 'The full address is in your Stripe now.'));
    } else {
      ship.append(make('span', 'o-label', 'Ship to'), make('p', 'o-gone', (where ? where + '. ' : '') + 'The full address is in your Stripe.'));
    }
    if (o.ship_option) ship.append(make('p', 'o-opt', o.ship_option));
    li.append(ship);
    if (o.note) {
      const n = make('div', 'o-note');
      n.append(make('span', 'o-label', 'Their note'), make('p', null, o.note));
      li.append(n);
    }
    if (o.shipped_on) li.append(shippedLine(o));
    if (o.oversold) li.append(make('p', 'o-warn', 'This was the last one, and it sold twice. Refund one of the two in your Stripe, and email me if you’d like a hand.'));
    const act = make('div', 'o-act');
    const lab = make('label', 'o-packed');
    const cb = make('input');
    cb.type = 'checkbox';
    cb.checked = !!o.packed_on;
    const word = make('span', null, o.packed_on ? 'Packed ' + shortDate(o.packed_on) : 'Packed');
    lab.append(cb, word);
    cb.addEventListener('change', () => setPacked(o, cb, word, li));
    act.append(lab);
    if (o.stripe_url) act.append(outLink(o.stripe_url, 'Open in Stripe', null, 'this order in Stripe'));
    li.append(act);
    const act2 = make('div', 'o-act o-act2');
    const shipBtn = make('button', 'open-btn o-ship-btn', o.shipped_on ? 'Change tracking' : 'Shipped');
    shipBtn.type = 'button';
    shipBtn.setAttribute('aria-expanded', 'false');
    shipBtn.addEventListener('click', () => openShipForm(o, li, shipBtn));
    const slipBtn = make('button', 'open-btn o-slip-btn', 'Packing slip');
    slipBtn.type = 'button';
    slipBtn.addEventListener('click', () => openSlip(slipBtn, o));
    act2.append(shipBtn, slipBtn);
    li.append(act2);
    return li;
  }
  // "Shipped Oct 10 by USPS, 9400... Track it" and whether the buyer has their email
  function shippedLine(o) {
    const p = make('p', 'o-shipped');
    p.append(make('span', null, 'Shipped ' + shortDate(o.shipped_on) + (o.carrier ? ' by ' + o.carrier : '') + (o.tracking ? ', ' + o.tracking : '') + '.'));
    if (o.tracking_url) {
      p.append(' ');
      const a = make('a', 'later', 'Track it');
      a.href = o.tracking_url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      p.append(a);
    }
    p.append(make('span', 'o-mailed', o.emailed_on ? 'The buyer has their shipped email.' : (o.can_email ? '' : 'No buyer email here, so no email went out.')));
    return p;
  }
  const CARRIER_KEYS = { USPS: 'usps', UPS: 'ups', FedEx: 'fedex', DHL: 'dhl' };
  // the Shipped form, right on the order: carrier, tracking number, and for another carrier its name and link
  function openShipForm(o, li, btn) {
    const open = li.querySelector('.ship-form');
    if (open) { focusEl(open.querySelector('select')); return; }
    const id = o.id;
    const f = make('form', 'ship-form');
    f.noValidate = true;
    const field = (label, input, opt) => {
      const l = make('label', 'field-label', label);
      l.htmlFor = input.id;
      if (opt) { l.append(' '); l.append(make('span', 'opt-tag', opt)); }
      return l;
    };
    const sel = make('select');
    sel.id = 'car-' + id;
    [['usps', 'USPS'], ['ups', 'UPS'], ['fedex', 'FedEx'], ['dhl', 'DHL'], ['other', 'Another carrier'], ['', 'No tracking (a plain stamp)']]
      .forEach(([v, t]) => { const op = make('option', null, t); op.value = v; sel.append(op); });
    if (o.shipped_on) sel.value = o.carrier ? (CARRIER_KEYS[o.carrier] || 'other') : '';
    const trk = make('input');
    trk.type = 'text'; trk.id = 'trk-' + id; trk.maxLength = 60; trk.autocomplete = 'off'; trk.spellcheck = false;
    trk.value = o.tracking || '';
    const trkWrap = make('div');
    trkWrap.append(field('Tracking number', trk), trk);
    const cname = make('input');
    cname.type = 'text'; cname.id = 'cname-' + id; cname.maxLength = 40; cname.autocomplete = 'off';
    const curl = make('input');
    curl.type = 'url'; curl.id = 'curl-' + id; curl.maxLength = 500; curl.autocomplete = 'off'; curl.placeholder = 'https://';
    if (o.shipped_on && sel.value === 'other') { cname.value = o.carrier; curl.value = o.tracking_url || ''; }
    const otherWrap = make('div');
    otherWrap.append(field('Carrier name', cname), cname, field('Tracking link', curl, '(optional)'), curl);
    const sync = () => { otherWrap.hidden = sel.value !== 'other'; trkWrap.hidden = sel.value === ''; };
    sel.addEventListener('change', sync);
    sync();
    const hint = make('p', 'o-hint', o.can_email
      ? (o.emailed_on ? 'The buyer already has their email. A new tracking number sends them the new one.' : 'Saving emails the buyer their tracking, signed with your shop’s name.')
      : 'There’s no buyer email on this order here, so no email goes out.');
    const err = make('p', 'err');
    err.hidden = true;
    err.setAttribute('role', 'alert');
    const save = make('button', 'btn small');
    save.type = 'submit';
    save.append(make('span', null, o.shipped_on ? 'Save tracking' : 'Mark shipped'));
    const cancel = make('button', 'later', 'Cancel');
    cancel.type = 'button';
    const btns = make('div', 'dc-btns');
    btns.append(save, cancel);
    if (o.shipped_on) {
      const undo = make('button', 'later', 'Not shipped after all');
      undo.type = 'button';
      undo.addEventListener('click', () => sendShipped(o, li, { order: o.id, shipped: false }, save, err));
      btns.append(undo);
    }
    f.append(field('Carrier', sel), sel, trkWrap, otherWrap, hint, err, btns);
    const close = () => { f.remove(); btn.setAttribute('aria-expanded', 'false'); focusEl(btn); };
    cancel.addEventListener('click', close);
    f.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const b = { order: o.id, shipped: true, carrier: sel.value, tracking: cleanLine(trk.value, 60) };
      if (sel.value === '') b.tracking = '';
      if (sel.value === 'other') { b.carrier_name = cleanLine(cname.value, 40); b.tracking_url = cleanLine(curl.value, 500); }
      sendShipped(o, li, b, save, err);
    });
    li.querySelector('.o-act2').after(f);
    btn.setAttribute('aria-expanded', 'true');
    focusEl(sel);
  }
  async function sendShipped(o, li, b, save, err) {
    if (save.disabled) return;
    setBusy(save, true, 'Saving…');
    err.hidden = true;
    busy++;
    try {
      const r = await api.shopShipped(b);
      const fresh = cleanShop({ shop: { name: shop.shop.name, test: shop.shop.test }, orders: [r && r.order] });
      const now = fresh && fresh.orders[0] ? fresh.orders[0] : null;
      if (now) {
        const i = shop.orders.findIndex((x) => x.id === o.id);
        if (i >= 0) shop.orders[i] = now;
        const row = orderRow(now);
        li.replaceWith(row);
        focusEl(row.querySelector('.o-ship-btn'));
      }
      const m = r && r.mail;
      toast(!b.shipped ? 'Taken off. It shows as not shipped.'
        : m === 'sent' ? 'Marked shipped. The buyer’s email is on its way.'
          : m === 'no_email' ? 'Marked shipped. There’s no buyer email on this order, so none went out.'
            : m === 'not_sent' ? 'Marked shipped, but the email didn’t go out. Try saving again in a little while.'
              : 'Saved.');
    } catch (e) {
      setBusy(save, false);
      if (e.code === 'signed_out') { quietSignOut(true); return; }
      err.textContent = e.code === 'input' && e.msg ? e.msg : words(e);
      err.hidden = false;
    } finally { busy = Math.max(0, busy - 1); }
  }
  // The packing slip: a page from the server for the signed-in owner only, opened in a new tab as a private
  // page (a tab is opened during the tap, so phones allow it). It prints on plain paper.
  async function openSlip(btn, o) {
    if (btn.getAttribute('aria-busy') === 'true') return;
    let win = null;
    try { win = window.open('', '_blank'); } catch (e) { win = null; }
    if (win) { try { win.opener = null; win.document.title = 'Opening…'; win.document.body.textContent = 'Opening your packing slip…'; } catch (e) { /* fine */ } }
    btn.setAttribute('aria-busy', 'true');
    try {
      const html = await api.shopSlip(o.id);
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
      if (win && !win.closed) win.location.href = url;
      else toast('Your browser kept the new tab from opening. Allow pop ups for this page, then tap Packing slip again.');
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch (err) {
      if (win) win.close();
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      toast(words(err));
    } finally { btn.removeAttribute('aria-busy'); }
  }

  /* ---- your shop's discount codes, free shipping and the packing slip line (Oct 10 2026) ----
     Codes live on Web Faery's server, in the owner's own portal: % or $ off, a smallest order, first and last
     days, a limit, once per buyer, on or off. Checkout checks them and puts them on the Stripe receipt; a use
     counts once the order is paid. */
  let codes = null;          // { settings, codes: [...] } as the server last sent it (cleaned)
  let codeEditing = '';      // the id of the code in the form ('' for a new one)
  async function loadCodes() {
    try {
      const d = await api.shopCodes();
      codes = cleanCodes(d);
      renderCodes();
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      if (!codes) $('#sec-codes').hidden = true;
    }
  }
  function cleanCode(c) {
    if (!c || typeof c !== 'object' || !str(c.id)) return null;
    const int = (v) => (Number.isInteger(+v) && +v >= 0 ? +v : 0);
    return {
      id: str(c.id, 20), code: str(c.code, 30), kind: c.kind === 'amount' ? 'amount' : 'percent',
      percent: int(c.percent), amount_cents: int(c.amount_cents), min_cents: int(c.min_cents),
      label: str(c.label, 30), min: str(c.min, 20), starts_on: str(c.starts_on, 10), ends_on: str(c.ends_on, 10),
      max_uses: int(c.max_uses), uses: int(c.uses), one_per_email: !!c.one_per_email, active: !!c.active,
      state: ['on', 'off', 'scheduled', 'ended', 'used_up'].includes(c.state) ? c.state : 'off'
    };
  }
  function cleanCodes(d) {
    d = d && typeof d === 'object' ? d : {};
    if (!d.shop) return null;
    const st = d.settings && typeof d.settings === 'object' ? d.settings : {};
    return {
      settings: { free_ship_cents: Number.isInteger(+st.free_ship_cents) ? +st.free_ship_cents : 0, slip_note: str(st.slip_note, 300) },
      codes: arr(d.codes).slice(0, 200).map(cleanCode).filter(Boolean)
    };
  }
  const dollars = (cents) => (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));
  // "40", "$40", "40.5", "40.50" -> 4050; '' -> 0; anything else -> null
  const toCents = (v) => {
    const s = String(v || '').trim().replace(/^\$\s*/, '').replace(/,/g, '');
    if (!s) return 0;
    const m = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(s);
    return m ? +m[1] * 100 + (m[2] ? +((m[2] + '0').slice(0, 2)) : 0) : null;
  };
  function renderCodes() {
    const sec = $('#sec-codes');
    if (!codes) { sec.hidden = true; return; }
    sec.hidden = false;
    $('#dcs-empty').hidden = codes.codes.length > 0;
    $('#dcs').replaceChildren(...codes.codes.map(codeRow));
    const setForm = $('#f-shop-set');
    if (!setForm.contains(document.activeElement)) {
      $('#in-free').value = codes.settings.free_ship_cents ? dollars(codes.settings.free_ship_cents) : '';
      $('#in-slip-note').value = codes.settings.slip_note;
    }
  }
  const STATE_WORDS = { on: 'On', off: 'Off', ended: 'Ended', used_up: 'Used up' };
  function codeRow(c) {
    const li = make('li', 'dc st-' + c.state);
    li.dataset.code = c.id;
    const head = make('div', 'dc-head');
    head.append(make('span', 'dc-name', c.code), make('span', 'dc-off', c.label));
    li.append(head);
    const when = c.starts_on && c.ends_on ? (c.starts_on === c.ends_on ? 'Only ' + shortDate(c.starts_on) : shortDate(c.starts_on) + ' to ' + shortDate(c.ends_on))
      : c.starts_on ? 'From ' + shortDate(c.starts_on) : c.ends_on ? 'Until ' + shortDate(c.ends_on) : '';
    const bits = [c.min ? 'Orders of ' + c.min + ' or more' : 'Any order', when,
      c.max_uses ? c.uses + ' of ' + c.max_uses + ' used' : plural(c.uses, 'use', 'uses') + ' so far',
      c.one_per_email ? 'Once per buyer' : ''].filter(Boolean);
    li.append(make('p', 'dc-meta', bits.join(' · ')));
    const act = make('div', 'o-act');
    const lab = make('label', 'o-packed dc-on');
    const cb = make('input');
    cb.type = 'checkbox';
    cb.checked = c.active;
    const word = make('span', null, c.state === 'scheduled' ? 'On, starts ' + shortDate(c.starts_on) : (c.active ? (STATE_WORDS[c.state] || 'On') : 'Off'));
    lab.append(cb, word);
    cb.addEventListener('change', () => setCodeActive(c, cb));
    const edit = make('button', 'open-btn', 'Change');
    edit.type = 'button';
    edit.setAttribute('aria-label', 'Change the code ' + c.code);
    edit.addEventListener('click', () => openCodeForm(c));
    act.append(lab, edit);
    li.append(act);
    return li;
  }
  async function setCodeActive(c, cb) {
    const want = cb.checked;
    cb.disabled = true;
    busy++;
    try {
      const r = await api.shopCodeActive(c.id, want);
      const now = cleanCode(r && r.code);
      if (now) {
        const i = codes.codes.findIndex((x) => x.id === c.id);
        if (i >= 0) codes.codes[i] = now;
        const row = codeRow(now);
        $('#dcs').querySelector('[data-code="' + c.id + '"]').replaceWith(row);
        focusEl(row.querySelector('input'), true);
      }
      announce(want ? 'Code ' + c.code + ' is on.' : 'Code ' + c.code + ' is off.');
    } catch (err) {
      cb.checked = !want;
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      toast(words(err));
    } finally { cb.disabled = false; busy = Math.max(0, busy - 1); }
  }
  const DC_ERRS = { code: 'dc-code', percent: 'dc-value', amount_cents: 'dc-value', kind: 'dc-value', min_cents: 'dc-min', starts_on: 'dc-start', ends_on: 'dc-end', max_uses: 'dc-max' };
  const DC_INPUTS = { 'dc-code': '#in-dc-code', 'dc-value': '#in-dc-value', 'dc-min': '#in-dc-min', 'dc-start': '#in-dc-start', 'dc-end': '#in-dc-end', 'dc-max': '#in-dc-max' };
  function dcErr(id, text) {
    const p = $('#' + id + '-err');
    p.textContent = text || '';
    p.hidden = !text;
    const input = DC_INPUTS[id] && $(DC_INPUTS[id]);
    if (input) { if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
  }
  function clearDcErrs() { ['dc-code', 'dc-value', 'dc-min', 'dc-start', 'dc-end', 'dc-max', 'dc'].forEach((id) => dcErr(id, '')); }
  function dcKind() { const r = document.querySelector('input[name="dc-kind"]:checked'); return r ? r.value : 'percent'; }
  function syncDcKind() {
    const pct = dcKind() === 'percent';
    $('#dc-amt-pre').hidden = pct;
    $('#dc-amt-post').textContent = pct ? '% off' : 'off';
    $('#in-dc-value').placeholder = pct ? 'Like: 10' : 'Like: 5';
  }
  function openCodeForm(c) {
    const f = $('#f-dc');
    codeEditing = c ? c.id : '';
    clearDcErrs();
    $('#dc-form-h').textContent = c ? 'Change ' + c.code : 'A new code';
    $('#in-dc-code').value = c ? c.code : '';
    document.querySelector('input[name="dc-kind"][value="' + (c ? c.kind : 'percent') + '"]').checked = true;
    $('#in-dc-value').value = c ? (c.kind === 'percent' ? String(c.percent) : dollars(c.amount_cents)) : '';
    $('#in-dc-min').value = c && c.min_cents ? dollars(c.min_cents) : '';
    $('#in-dc-start').value = c ? c.starts_on : '';
    $('#in-dc-end').value = c ? c.ends_on : '';
    $('#in-dc-max').value = c && c.max_uses ? String(c.max_uses) : '';
    $('#in-dc-once').checked = c ? c.one_per_email : false;
    $('#in-dc-on').checked = c ? c.active : true;
    syncDcKind();
    f.hidden = false;
    $('#b-dc-new').setAttribute('aria-expanded', 'true');
    f.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
    focusEl($('#in-dc-code'), true);
  }
  function closeCodeForm() {
    $('#f-dc').hidden = true;
    codeEditing = '';
    $('#b-dc-new').setAttribute('aria-expanded', 'false');
  }
  async function onCodeSave(ev) {
    ev.preventDefault();
    const btn = $('#b-dc-save');
    if (btn.disabled) return;
    clearDcErrs();
    const kind = dcKind();
    const b = { code: cleanLine($('#in-dc-code').value, 40).toUpperCase().replace(/\s+/g, ''), kind,
      starts_on: $('#in-dc-start').value || '', ends_on: $('#in-dc-end').value || '',
      one_per_email: $('#in-dc-once').checked, active: $('#in-dc-on').checked };
    if (codeEditing) b.id = codeEditing;
    const v = $('#in-dc-value').value.trim().replace(/%$/, '');
    if (kind === 'percent') {
      if (!/^\d{1,3}$/.test(v) || +v < 1 || +v > 100) { dcErr('dc-value', 'A percent from 1 to 100.'); focusEl($('#in-dc-value')); return; }
      b.percent = +v;
    } else {
      const c = toCents(v);
      if (!c) { dcErr('dc-value', 'How many dollars off, like 5.'); focusEl($('#in-dc-value')); return; }
      b.amount_cents = c;
    }
    const min = toCents($('#in-dc-min').value);
    if (min === null) { dcErr('dc-min', 'The smallest order in dollars, like 40, or leave it empty.'); focusEl($('#in-dc-min')); return; }
    b.min_cents = min;
    const max = $('#in-dc-max').value.trim();
    if (max && !/^\d{1,7}$/.test(max)) { dcErr('dc-max', 'A number, like 20, or leave it empty.'); focusEl($('#in-dc-max')); return; }
    b.max_uses = max ? +max : 0;
    setBusy(btn, true, 'Saving…');
    busy++;
    try {
      const r = await api.shopCodeSave(b);
      const now = cleanCode(r && r.code);
      if (now) {
        const i = codes.codes.findIndex((x) => x.id === now.id);
        if (i >= 0) codes.codes[i] = now; else codes.codes.unshift(now);
      }
      closeCodeForm();
      renderCodes();
      const row = now && $('#dcs').querySelector('[data-code="' + now.id + '"]');
      if (row) focusEl(row, true);
      toast(now ? 'Saved. ' + now.code + (now.active ? ' is ready for buyers.' : ' is off for now.') : 'Saved.');
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      if (err.code === 'input' && err.msg) {
        const id = DC_ERRS[err.field] || 'dc';
        dcErr(id, err.msg);
        if (DC_INPUTS[id]) focusEl($(DC_INPUTS[id]));
      } else dcErr('dc', words(err));
    } finally { setBusy(btn, false); busy = Math.max(0, busy - 1); }
  }
  async function onShopSettings(ev) {
    ev.preventDefault();
    const btn = $('#b-set-save');
    if (btn.disabled) return;
    ['free', 'slip'].forEach((id) => { $('#' + id + '-err').hidden = true; });
    const free = toCents($('#in-free').value);
    if (free === null || (free > 0 && free < 100)) { $('#free-err').textContent = 'An amount in dollars, like 75, or leave it empty for none.'; $('#free-err').hidden = false; focusEl($('#in-free')); return; }
    setBusy(btn, true, 'Saving…');
    busy++;
    try {
      const r = await api.shopSettings({ free_ship_cents: free || null, slip_note: cleanLine($('#in-slip-note').value, 300) });
      const st = r && r.settings && typeof r.settings === 'object' ? r.settings : {};
      codes.settings = { free_ship_cents: Number.isInteger(+st.free_ship_cents) ? +st.free_ship_cents : 0, slip_note: str(st.slip_note, 300) };
      $('#in-free').value = codes.settings.free_ship_cents ? dollars(codes.settings.free_ship_cents) : '';
      $('#in-slip-note').value = codes.settings.slip_note;
      toast(codes.settings.free_ship_cents ? 'Saved. Orders of $' + dollars(codes.settings.free_ship_cents) + ' or more get free shipping.' : 'Saved. No free shipping for now.');
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      const p = err.field === 'slip_note' ? $('#slip-err') : $('#free-err');
      p.textContent = err.code === 'input' && err.msg ? err.msg : words(err);
      p.hidden = false;
    } finally { setBusy(btn, false); busy = Math.max(0, busy - 1); }
  }
  async function setPacked(o, cb, word, li) {
    const want = cb.checked;
    cb.disabled = true;
    busy++;
    try {
      const r = await api.shopPacked(o.id, want);
      const fresh = cleanShop({ shop: { name: shop.shop.name, test: shop.shop.test }, orders: [r && r.order] });
      const now = fresh && fresh.orders[0] ? fresh.orders[0] : null;
      if (now) {
        const i = shop.orders.findIndex((x) => x.id === o.id);
        if (i >= 0) shop.orders[i] = now;
        o.packed_on = now.packed_on;
      }
      cb.checked = !!o.packed_on;
      word.textContent = o.packed_on ? 'Packed ' + shortDate(o.packed_on) : 'Packed';
      li.classList.toggle('packed', !!o.packed_on);
      pagesSoon();
      announce(o.packed_on ? 'Marked packed.' : 'Packed tick taken off.');
    } catch (err) {
      cb.checked = !want;
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      toast(words(err));
    } finally { cb.disabled = false; busy = Math.max(0, busy - 1); }
  }
  async function downloadCsv(btn, what) {
    if (DEMO || btn.getAttribute('aria-busy') === 'true') return;
    btn.setAttribute('aria-busy', 'true');
    try {
      const blob = await api.shopExport(what);
      const url = URL.createObjectURL(new Blob([blob], { type: 'text/csv' }));
      const a = make('a');
      a.href = url;
      a.download = what + '-' + todayISO + '.csv';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      toast(words(err));
    } finally { btn.removeAttribute('aria-busy'); }
  }

  /* ---- your bookings (Oct 10 2026; part 2 Oct 12 2026) ----
     Only for a client whose booking runs on Web Faery's server (the server answers booking: null for everyone else,
     and the section stays hidden). Seven tabs, each with its own address (#bookings-upcoming, -calendar, -hours,
     -services, -calendars, -settings, -clients): coming up (move or cancel, which emails the person), a month view (tap
     a day to see it), hours (Nov 30 2026: ONE "Change my schedule" pop-up and ONE list of changes: time off or different
     hours, once or repeating; then the weekly hours), services and the booking form's questions, their own calendars (busy times only) and the private calendar
     link, settings, and their clients (read only, Oct 15 2026). Every call goes through bookCall (or bookFile for the
     CSV), the one place this part signs in.
     New client intake (Oct 15 2026, NOT DEPLOYED, hub DEPLOY.md section 74): only when the server sends
     settings.intake_on, the questions editor gets "New clients only", "Tell me first" (and a short word for the line),
     a line under the question, up to 16 questions, the "Add a new client intake" button, and Settings gets how long
     answers are kept. A booking's "Heads up" line shows first in its row. Nothing changes for anyone else.
     Extras you can switch on (Oct 16 2026, NOT DEPLOYED, hub DEPLOY.md section 83): a block under Settings with the
     thank-you, the book again note, paid add-ons and the new client intake, each row only when the server sends it. */
  let bk = null;             // the overview as the server last sent it (cleaned)
  let bkBusy = false;
  let bkTab = 'upcoming';
  let bkTabsReady = false;
  let bkMonth = '';          // the month on show, 'YYYY-MM'
  let bkMonthDays = [];
  let bkDay = '';            // the day open under the month
  const BK_TABS = ['upcoming', 'schedule', 'hours', 'services', 'settings', 'clients'];
  /* (Nov 30 2026) Two tabs, per client: only when the overview says booking.two_tabs. Bookings (key 'upcoming': Coming up,
     Past and Canceled as a list or the calendar, a filter, Book for a client, one compact row a booking with a menu, and
     Insights, counted in portal-insights.js) and
     Availability (key 'availability': a list that leads into key 'hours', the editor: weekly hours with a switch a day and copy
     to other days, then date changes). Services, Settings and Your clients stay as quieter tabs. Everyone else keeps the
     layout above, unchanged. */
  const BK_VIEWS = ['upcoming', 'past', 'canceled', 'insights', 'schedule'];
  // the key a tap on a tab opens: with two tabs, Availability opens its list first
  const tabPick = (k) => (bkTwo && k === 'hours' ? 'availability' : k);
  const BK_TWO_TABS = ['upcoming', 'hours', 'services', 'settings', 'clients'];
  let bkTwo = false;
  let bkWeekDirty = false;   // weekly hours changed on screen and not saved yet (two tabs only)
  const BK_DAYS = [['mon', 'Monday'], ['tue', 'Tuesday'], ['wed', 'Wednesday'], ['thu', 'Thursday'], ['fri', 'Friday'], ['sat', 'Saturday'], ['sun', 'Sunday']];
  const BK_WHERE = { studio: 'At your studio', home: 'Home visits', video: 'By video' };
  const BK_QTYPE = { text: 'Short answer', long: 'Longer answer', yesno: 'Yes or no', choice: 'Pick one' };
  const BK_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  async function loadBookings() {
    if (bkBusy) return;
    bkBusy = true;
    try {
      bk = cleanBk(await bookCall('/overview'));
      renderBk();
      // phone alerts (Nov 14 2026, portal-alerts.js): a booking owner gets the card, and her phone is registered again on every open
      if (bk && window.wfAlerts) window.wfAlerts.sync({ call: (path, body) => postJSON(path, body, token), server: SERVER, name: (me && me.client && me.client.business) || '', toast: toast });
      try { document.dispatchEvent(new CustomEvent('wf-bk-updated')); } catch (e) { /* the Schedule tab just doesn't refresh by itself */ }
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      if (!bk) $('#sec-bookings').hidden = true;
    } finally { bkBusy = false; }
  }
  function cleanBkRow(b) {
    if (!b || typeof b !== 'object' || !str(b.id)) return null;
    return {
      id: str(b.id, 20), day: str(b.day, 10), when: str(b.when, 60), starts_at: str(b.starts_at, 30), service_name: str(b.service_name, 80), minutes: +b.minutes || 0,
      location: str(b.location, 10), where: str(b.where, 400), address: str(b.address, 400), name: str(b.name, 120), email: str(b.email, 200),
      phone: str(b.phone, 40), note: str(b.note, 1000), status: str(b.status, 12), group_index: +b.group_index || 1, group_size: +b.group_size || 1,
      deposit: str(b.deposit, 20), paid: !!b.paid, canceled_by: str(b.canceled_by, 12),
      answers: arr(b.answers).slice(0, 16).map((a) => (a ? { label: str(a.label, 200), answer: str(a.answer, 1000) } : null)).filter((a) => a && a.label),
      client_reason: str(b.client_reason, 600),
      heads: str(b.heads, 600), answers_cleared: !!b.answers_cleared,
      card: !!b.card, can_noshow: !!b.can_noshow,
      addons: str(b.addons, 900), addons_total: str(b.addons_total, 80),
      noshow: b.noshow && typeof b.noshow === 'object' ? { state: str(b.noshow.state, 12), words: str(b.noshow.words, 400) } : null
    };
  }
  const cleanWins = (v) => arr(v).filter((w) => Array.isArray(w) && w.length === 2).map((w) => [str(w[0], 5), str(w[1], 5)]).slice(0, 4);
  const cleanWeek = (h) => { const out = {}; BK_DAYS.forEach(([k]) => { out[k] = cleanWins(h && h[k]); }); return out; };
  function cleanBk(d) {
    d = d && typeof d === 'object' ? d : {};
    if (!d.booking || typeof d.booking !== 'object') return null;
    const o = d.booking;
    const svc = (s) => (s && str(s.id) ? {
      id: str(s.id, 20), name: str(s.name, 80), minutes: +s.minutes || 60, price_cents: +s.price_cents || 0, deposit_cents: +s.deposit_cents || 0,
      description: str(s.description, 600), location: str(s.location, 10), package_count: Math.max(1, +s.package_count || 1), active: !!s.active,
      hours: s.hours && typeof s.hours === 'object' ? cleanWeek(s.hours) : null, max_per_day: +s.max_per_day || 0, max_per_week: +s.max_per_week || 0
    } : null);
    const st = o.settings && typeof o.settings === 'object' ? o.settings : {};
    return {
      owner: { name: str(o.name, 80), two_tabs: o.two_tabs === true, active: !!o.active, zone: str(o.zone, 20), hours: cleanWeek(o.hours), locations: arr(o.locations).map((x) => str(x, 10)).filter((x) => BK_WHERE[x]),
        payments: !!o.payments, payments_test: !!o.payments_test, sample: o.sample === true, feed_url: safeUrl(o.feed_url),
        today: /^\d{4}-\d{2}-\d{2}$/.test(str(o.today)) ? str(o.today) : todayISO, now: str(o.now, 30),
        settings: { notice_hours: +st.notice_hours || 0, horizon_days: +st.horizon_days || 60, buffer_min: +st.buffer_min || 0, cancel_window_hours: +st.cancel_window_hours || 0,
          max_per_day: +st.max_per_day || 0, max_per_week: +st.max_per_week || 0, reminder_hours: +st.reminder_hours || 0, slot_step: +st.slot_step || 0,
          card: typeof st.card_on === 'boolean' ? { on: st.card_on, can: !!st.card_can, first: +st.noshow_first_pct || 50, repeat: +st.noshow_repeat_pct || 100,
            policy: str(st.card_policy, 600), policy_default: str(st.card_policy_default, 600) } : null,
          intake: st.intake_on === true ? { keep_days: +st.intake_keep_days || 365, choices: arr(st.intake_keep_choices).map((n) => +n).filter((n) => n >= 30 && n <= 1825) } : null,
          // extras she switches on herself (Oct 16 2026, hub section 83): each null when the server doesn't send it
          thanks: typeof st.thanks_on === 'boolean' ? { on: st.thanks_on, hours: Math.min(72, Math.max(1, +st.thanks_hours || 3)), url: str(st.thanks_review_url, 500),
            note: str(st.thanks_note, 300), preview: str(st.thanks_preview, 3000) } : null,
          nudge: typeof st.nudge_on === 'boolean' ? { on: st.nudge_on, weeks: Math.min(52, Math.max(2, +st.nudge_weeks || 6)), note: str(st.nudge_note, 300),
            page: st.nudge_page !== false, preview: str(st.nudge_preview, 3000) } : null,
          sw_addons: st.switches && typeof st.switches.addons_on === 'boolean' ? st.switches.addons_on : null,
          sw_intake: st.switches && typeof st.switches.intake_on === 'boolean' ? st.switches.intake_on : null },
        questions: arr(o.questions).slice(0, 16).map((q) => (q && str(q.id) ? { id: str(q.id, 10), label: str(q.label, 200), type: BK_QTYPE[q.type] ? q.type : 'text',
          choices: arr(q.choices).map((c) => str(c, 60)).filter(Boolean).slice(0, 12), required: !!q.required, services: arr(q.services).map((x) => str(x, 20)).filter(Boolean),
          new_only: q.new_only === true, heads: q.heads === true, heads_word: str(q.heads_word, 40), hint: str(q.hint, 400) } : null)).filter(Boolean) },
      services: arr(d.services).slice(0, 40).map(svc).filter(Boolean),
      // paid add-ons (Oct 15 2026): only when the server says they’re on for this owner; null = no Add-ons block
      addons: o.addons_on === true ? { max: Math.max(1, Math.min(12, +o.addons_max || 12)), list: arr(d.addons).slice(0, 12).map((a) => (a && str(a.id) ? {
        id: str(a.id, 20), name: str(a.name, 60), description: str(a.description, 160), price_cents: Math.max(0, +a.price_cents || 0), active: !!a.active,
        services: arr(a.services).map((x) => str(x, 20)).filter(Boolean) } : null)).filter(Boolean) } : null,
      upcoming: arr(d.upcoming).slice(0, 500).map(cleanBkRow).filter(Boolean),
      past: arr(d.past).slice(0, 300).map(cleanBkRow).filter(Boolean),
      time_off: arr(d.time_off).slice(0, 300).map((t) => (t && str(t.id) ? { id: str(t.id, 20), label: str(t.label, 80), note: str(t.note, 200),
        from: str(t.from, 10), to: str(t.to, 10), all_day: t.all_day === true, start: str(t.start, 5), end: str(t.end, 5) } : null)).filter(Boolean),
      overrides: arr(d.overrides).slice(0, 400).map((v) => (v && str(v.date) ? { id: str(v.id, 20), date: str(v.date, 10), label: str(v.label, 40), closed: !!v.closed, windows: cleanWins(v.windows), note: str(v.note, 200) } : null)).filter(Boolean),
      repeats: arr(d.repeats).slice(0, 500).map((r) => (r && str(r.id) ? { id: str(r.id, 20), label: str(r.label, 200), note: str(r.note, 200), days: arr(r.days).map((x) => str(x, 3)),
        start: str(r.start, 5), end: str(r.end, 5), every_weeks: +r.every_weeks || 1, starts_on: str(r.starts_on, 10), ends_on: str(r.ends_on, 10),
        next: typeof r.next === 'string' ? str(r.next, 10) : null, month: r.month === true, span: Math.max(1, Math.min(27, +r.span || 1)), open: r.kind === 'open', windows: cleanWins(r.windows) } : null)).filter(Boolean),
      calendars: arr(d.calendars).slice(0, 5).map((c) => (c && str(c.id) ? { id: str(c.id, 20), label: str(c.label, 60), hint: str(c.hint, 120), active: !!c.active,
        checked_at: str(c.checked_at, 30), ok_at: str(c.ok_at, 30), error: str(c.error, 40), busy_count: +c.busy_count || 0 } : null)).filter(Boolean)
    };
  }
  // (Oct 21 2026) one tap to put the bookings in their phone's calendar: webcal:// opens the subscribe prompt on an iPhone, iPad
  // or Mac, and Google Calendar's own add-by-link page serves Android and the web. Off in a Studio preview (it would hand out their link).
  function calLinks() {
    const sub = $('#a-bk-subscribe'), g = $('#a-bk-gcal');
    const url = bk && bk.owner && bk.owner.feed_url;
    const on = !!url && !PREVIEW;
    sub.hidden = g.hidden = !on;
    if (!on) { sub.removeAttribute('href'); g.removeAttribute('href'); return; }
    const web = 'webcal://' + url.replace(/^https:\/\//, '');
    sub.href = web;
    g.href = 'https://calendar.google.com/calendar/r?cid=' + encodeURIComponent(web);
  }
  function renderBk() {
    const sec = $('#sec-bookings');
    if (!bk) { sec.hidden = true; bkWeekDirty = false; return; }
    sec.hidden = false;
    const relaid = applyBkLayout(bk.owner.two_tabs);
    $('#bk-off').hidden = bk.owner.active;
    $('#bk-test').hidden = !bk.owner.payments_test;
    $('#bk-sample').hidden = !bk.owner.sample; // (Nov 2 2026, ADD 39) practice bookings: the replay button
    $('#bk-zone').textContent = 'Times here are ' + (bk.owner.zone || 'Pacific') + ' time.';
    calLinks();
    if (relaid || !sec.querySelector('#bk-up .bk-form')) {
      $('#bk-up-empty').hidden = bk.upcoming.length > 0;
      $('#bk-up').replaceChildren(...bk.upcoming.map((b) => bkTwo ? bkCompact(b, false) : bkRow(b, false)));
    }
    $('#bk-past-wrap').hidden = bkTwo || !bk.past.length;
    $('#bk-past').replaceChildren(...(bkTwo ? [] : bk.past.map((b) => bkRow(b, true))));
    // two tabs: the same 60 days, split into visits and canceled
    const done = bkTwo ? bk.past.filter((b) => b.status !== 'canceled') : [];
    const gone = bkTwo ? bk.past.filter((b) => b.status === 'canceled') : [];
    $('#bk-done').replaceChildren(...done.map((b) => bkCompact(b, true)));
    $('#bk-gone').replaceChildren(...gone.map((b) => bkCompact(b, true)));
    $('#bk-done-empty').hidden = done.length > 0;
    $('#bk-gone-empty').hidden = gone.length > 0;
    $('#bk-av-zone').textContent = 'Time zone: ' + (bk.owner.zone || 'Pacific') + ' time.';
    renderChanges();
    if (relaid || (!bkWeekDirty && !$('#f-bk-hours').contains(document.activeElement))) { buildWeek($('#bk-week'), bk.owner.hours, '', null, bkTwo); weekDirty(false); }
    if (!sec.querySelector('#bk-svcs .bk-form')) $('#bk-svcs').replaceChildren(...bk.services.map(svcRow));
    $('#bk-addons-wrap').hidden = !bk.addons;
    if (bk.addons && !sec.querySelector('#bk-addons-wrap .bk-form')) $('#bk-addons').replaceChildren(...bk.addons.list.map(addonRow));
    if (!sec.querySelector('#bk-qs .bk-form, #bk-p-services > .bk-form')) $('#bk-qs').replaceChildren(...bk.owner.questions.map(qRow));
    $('#bk-intake-wrap').hidden = !bk.owner.settings.intake; // new client intake: only when the server says it's on
    $('#bk-cals').replaceChildren(...bk.calendars.map(calRow));
    if (!$('#f-bk-set').contains(document.activeElement)) fillSettings();
    if (!$('#f-bk-x').contains(document.activeElement)) fillExtras();
    if (bkTwo) { renderAvList(); filterBk(); }
    if (!bkTabsReady) {
      bkTabsReady = true;
      const h = hashTab();
      if (h) selectTab(h, false, true);
      else if (relaid) selectTab(bkTab, false, true);
    } else if (relaid) selectTab(bkTab, false, true);
  }

  // switch the section between the usual tabs and the two-tab layout; true when it changed
  function applyBkLayout(two) {
    if (two === bkTwo) return false;
    bkTwo = two;
    bkWeekDirty = false;
    const sec = $('#sec-bookings');
    sec.classList.toggle('bk-two', two);
    $('#bk-tab-upcoming').textContent = two ? 'Bookings' : 'Coming up';
    $('#bk-tab-hours').textContent = two ? 'Availability' : 'Hours';
    $('#bk-tab-schedule').hidden = two;
    $('#bk-p-schedule').setAttribute('aria-labelledby', two ? 'bk-tab-upcoming' : 'bk-tab-schedule');
    $('#h-bk-changes').textContent = two ? 'Date changes' : 'Changes to your schedule';
    // Availability reads weekly hours first, then the date changes
    const week = $('#bk-av-week'), changes = $('#bk-av-changes');
    $('#bk-av-editor').append(...(two ? [week, changes] : [changes, week]));
    $('#bk-av-zone').hidden = !two;
    $('#b-bk-av-back').hidden = !two;
    if (!two) { $('#bk-av-list').hidden = true; $('#bk-av-editor').hidden = false; $('#b-bk-hours').disabled = false; $$('#bk-up .bk, #bk-past .bk').forEach((x) => x.classList.remove('bk-filtered')); }
    return true;
  }
  function weekDirty(on) {
    bkWeekDirty = on;
    $('#bk-week-say').textContent = on ? 'Not saved yet. Tap Save your hours to keep your changes.' : '';
    $('#b-bk-hours').disabled = bkTwo && !on; // two tabs: Save wakes up once something changed
    const note = $('#bk-av-unsaved');
    if (note) note.hidden = !on;
  }

  // ---- two tabs: the Availability list
  const avTime = (t) => { const h = +t.slice(0, 2), m = t.slice(3, 5); return (h % 12 || 12) + ':' + m + ' ' + (h % 24 < 12 ? 'AM' : 'PM'); };
  // days with the same times share a line: 'Tue to Thu, 10:00 AM to 4:00 PM'
  function avLines(hours) {
    const groups = [];
    BK_DAYS.forEach(([k], i) => {
      const words = (hours[k] || []).map((w) => avTime(w[0]) + ' to ' + avTime(w[1])).join(' and ');
      if (!words) return;
      let g = groups.find((x) => x.words === words);
      if (!g) { g = { words: words, days: [] }; groups.push(g); }
      g.days.push(i);
    });
    const short = (i) => BK_DAYS[i][1].slice(0, 3);
    return groups.map((g) => {
      const runs = [];
      g.days.forEach((i) => { const r = runs[runs.length - 1]; if (r && r[r.length - 1] === i - 1) r.push(i); else runs.push([i]); });
      return runs.map((r) => (r.length > 2 ? short(r[0]) + ' to ' + short(r[r.length - 1]) : r.map(short).join(', '))).join(', ') + ', ' + g.words;
    });
  }
  function avRow(name, tag, lines, foot, onTap) {
    const li = make('li', 'bk-av');
    const b = make('button', 'bk-av-open'); b.type = 'button';
    const head = make('span', 'bk-av-name', name);
    if (tag) head.append(' ', make('span', 'bk-av-tag', tag));
    b.append(head);
    (lines.length ? lines : ['Closed all week']).forEach((t) => b.append(make('span', 'bk-av-line', t)));
    const f = make('span', 'bk-av-line bk-av-foot-line');
    f.append(icon(foot.icon, 'bk-av-i'), make('span', null, foot.words));
    b.append(f);
    b.addEventListener('click', onTap);
    li.append(b);
    return li;
  }
  function renderAvList() {
    const n = bk.time_off.length + bk.overrides.length + bk.repeats.filter((r) => r.next !== null).length;
    const main = avRow('Weekly hours', 'Default', avLines(bk.owner.hours), { icon: 'i-globe', words: (bk.owner.zone || 'Pacific') + ' time' + (n ? ' · ' + n + (n === 1 ? ' date change' : ' date changes') + ' coming up' : '') },
      () => { selectTab('hours', false, false); focusEl($('#bk-av-week .small-h'), true); });
    main.firstChild.dataset.av = 'week';
    const un = make('span', 'bk-av-line bk-av-unsaved', 'You have changes that aren’t saved yet.'); un.id = 'bk-av-unsaved'; un.hidden = !bkWeekDirty;
    main.firstChild.append(un);
    // a service that keeps its own times: the row opens that service's editor, where those times live
    const own = bk.services.filter((s) => s.hours).map((s) => avRow(s.name, '', avLines(s.hours), { icon: 'i-cal', words: 'Only for this service' + (s.active ? '' : ' (off, not shown)') }, () => {
      selectTab('services', false, false);
      const li = $$('#bk-svcs > li')[bk.services.indexOf(s)];
      if (li) openSvc(s, li);
    }));
    $('#bk-avs').replaceChildren(main, ...own);
  }

  // ---- two tabs: one compact row a booking (tap for the details, a menu for what you can do), and the filter
  function bkCompact(b, past) {
    const li = bkRow(b, past);
    li.classList.add('bk-c');
    li.dataset.find = [b.name, b.email, b.service_name, b.when].join(' ').toLowerCase();
    const rest = make('div', 'bk-more'); rest.id = 'bk-more-' + b.id; rest.hidden = true;
    const head = li.querySelector('.o-head');
    const heads = li.querySelector('.bk-heads');
    rest.append(...Array.from(li.children).filter((x) => x !== head && x !== heads));
    const open = make('button', 'bk-open'); open.type = 'button';
    open.setAttribute('aria-expanded', 'false'); open.setAttribute('aria-controls', rest.id);
    const parts = b.when.split(' at ');
    const when = make('span', 'bk-c-when'); when.append(make('span', 'o-date', parts[0]), make('span', 'bk-c-time', parts.slice(1).join(' at ')));
    const what = make('span', 'bk-c-what');
    what.append(make('span', 'bk-svc', b.service_name + (b.group_size > 1 ? ' (' + b.group_index + ' of ' + b.group_size + ')' : '')), make('span', 'bk-c-who', 'with ' + b.name));
    const flag = b.status === 'canceled' ? (b.canceled_by === 'owner' ? 'You canceled it' : 'They canceled') : b.status === 'pending' ? 'Not confirmed yet' : '';
    if (flag) what.append(make('span', 'bk-c-flag', flag));
    open.append(when, what);
    const details = (on) => { rest.hidden = !on; open.setAttribute('aria-expanded', on ? 'true' : 'false'); };
    open.addEventListener('click', () => details(rest.hidden));
    const dots = make('button', 'bk-dots', '⋯'); dots.type = 'button';
    dots.setAttribute('aria-label', 'Options for ' + b.name + '’s booking on ' + b.when);
    dots.setAttribute('aria-expanded', 'false');
    const menu = make('ul', 'bk-menu'); menu.hidden = true; menu.id = 'bk-menu-' + b.id; dots.setAttribute('aria-controls', menu.id);
    const item = (label, el) => { const x = make('li'); x.append(el); menu.append(x); el.classList.add('bk-mi'); el.textContent = label; return el; };
    const act = (label, fn) => { const m = make('button'); m.type = 'button'; item(label, m).addEventListener('click', () => { closeMenus(); fn(); }); };
    act('See the details', () => { details(true); focusEl(open); });
    // the row's own buttons do the work, so Move, Cancel and No-show behave exactly as before
    Array.from(rest.querySelectorAll('.o-act .open-btn')).forEach((btn) => act(btn.textContent === 'No-show' ? 'Mark as a no-show' : btn.textContent, () => { details(true); btn.click(); }));
    const mail = make('a'); mail.href = 'mailto:' + b.email; item('Email them', mail);
    if (b.phone) { const tel = make('a'); tel.href = 'tel:' + digits(b.phone); item('Call them', tel); }
    dots.addEventListener('click', () => { const was = menu.hidden; closeMenus(); menu.hidden = !was; dots.setAttribute('aria-expanded', was ? 'true' : 'false'); if (was) menu.querySelector('.bk-mi').focus(); });
    menu.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); closeMenus(); dots.focus(); } });
    const row = make('div', 'bk-c-row'); row.append(open, dots, menu);
    head.replaceWith(row);
    li.append(rest);
    return li;
  }
  function closeMenus() {
    $$('#sec-bookings .bk-menu').forEach((m) => { m.hidden = true; });
    $$('#sec-bookings .bk-dots').forEach((d) => d.setAttribute('aria-expanded', 'false'));
  }
  function filterBk() {
    const q = $('#in-bk-find').value.trim().toLowerCase();
    let shown = 0, all = 0;
    $$('#sec-bookings .bk-c').forEach((li) => {
      const hit = !q || li.dataset.find.includes(q);
      li.classList.toggle('bk-filtered', !hit);
      if (li.closest('#bk-p-' + bkTab)) { all++; if (hit) shown++; }
    });
    $('#bk-find-say').textContent = q && ['upcoming', 'past', 'canceled'].includes(bkTab) ? (shown ? shown + ' of ' + all + ' shown.' : 'No bookings here match that.') : '';
  }

  // ---- the tabs
  const hashTab = () => { const m = /^#bookings-([a-z]+)$/.exec(location.hash || ''); const k = m && m[1] === 'calendars' ? 'settings' : m && m[1] === 'calendar' ? 'schedule' : m && m[1]; return k && (k === 'availability' || BK_TABS.includes(k) || BK_VIEWS.includes(k)) ? k : ''; }; // #bookings-calendars (the old tab) opens Settings, #bookings-calendar (the old Calendar tab, Nov 18 2026) opens Schedule
  function selectTab(key, focus, fromHash) {
    if (!bkTwo && key === 'availability') key = 'hours';
    if (!BK_TABS.includes(key) && !(bkTwo && (BK_VIEWS.includes(key) || key === 'availability'))) key = 'upcoming';
    bkTab = key;
    const tab = bkTwo && BK_VIEWS.includes(key) ? 'upcoming' : key === 'availability' ? 'hours' : key; // the tab that shows as chosen
    const panel = key === 'availability' ? 'hours' : key;
    $('#bk-av-list').hidden = key !== 'availability';
    $('#bk-av-editor').hidden = key === 'availability';
    closeMenus();
    $$('#sec-bookings .bk-tab').forEach((t) => {
      const on = t.dataset.tab === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    $$('#sec-bookings .bk-panel').forEach((p) => { p.hidden = p.id !== 'bk-p-' + panel; });
    $('#bk-views').hidden = !(bkTwo && tab === 'upcoming');
    $$('#bk-views [data-view]').forEach((v) => v.setAttribute('aria-pressed', v.dataset.view === key ? 'true' : 'false'));
    $$('#bk-views [data-shape]').forEach((v) => v.setAttribute('aria-pressed', (v.dataset.shape === 'schedule') === (key === 'schedule') ? 'true' : 'false'));
    $('#bk-find').hidden = key === 'schedule' || key === 'insights';
    $$('#bk-views .bk-shape, #b-bk-book').forEach((x) => { x.hidden = key === 'insights'; });
    if (key === 'insights' && bk && window.WFInsights) window.WFInsights.show();
    if (bkTwo && bk) filterBk();
    if (bkTwo) $('#bk-tab-upcoming').setAttribute('aria-controls', 'bk-p-' + (tab === 'upcoming' ? key : 'upcoming'));
    else $('#bk-tab-upcoming').setAttribute('aria-controls', 'bk-p-upcoming');
    $('#bk-zone').hidden = bkTwo && tab === 'hours'; // Availability shows its own time zone
    if (!fromHash) { try { history.replaceState(null, '', location.pathname + location.search + '#bookings-' + key); } catch (e) { /* fine */ } }
    if (focus) focusEl($('#bk-tab-' + tab));
    if (key === 'schedule' && bk && window.WFSchedule) window.WFSchedule.show(); // (Oct 22 2026) the Day and Week grid, portal-schedule.js
    if (key === 'clients' && bk) loadClients(false);
  }
  // (Oct 22 2026) a small bridge for portal-schedule.js (the Schedule tab): the owner's own calls, switching tabs, the overview, a toast
  // (Nov 2 2026, ADD 39) replay the practice bookings (the button shows only for a look-around portal)
  if ($('#b-bk-sample')) $('#b-bk-sample').addEventListener('click', async () => {
    const btn = $('#b-bk-sample'), say = $('#bk-sample-say');
    btn.disabled = true; say.textContent = '';
    try { await bookCall('/sample-reset', {}); weekDirty(false); say.textContent = 'Back to the practice set.'; await loadBookings(); } catch (_) { say.textContent = 'That did not work. Try once more.'; }
    btn.disabled = false;
  });
  // (Nov 18 2026) the month grid and a day's hours / days off now sit inside the Schedule tab: it asks for them through here
  window.WFBk = { month: (m) => loadMonth(m), monthOn: () => bkMonth, dayInfo: async (date) => { bkDay = date; await loadMonth(date.slice(0, 7)); if (bkDay === date && bkMonth === date.slice(0, 7)) renderDayInfo(false); else $('#bk-dayinfo').hidden = true; },
    dayInfoOff: () => { bkDay = ''; $('#bk-dayinfo').hidden = true; }, call: bookCall, select: (k) => selectTab(k, true, false), data: () => bk, toast: (t) => toast(t), reload: () => loadBookings(), change: (opener, date) => openChange(opener, { date: date }), signedOut: () => quietSignOut(false) };
  function onTabKey(ev) {
    const tabs = bkTwo ? BK_TWO_TABS : BK_TABS;
    const i = tabs.indexOf(ev.currentTarget.dataset.tab);
    let n = -1;
    if (ev.key === 'ArrowRight') n = (i + 1) % tabs.length;
    else if (ev.key === 'ArrowLeft') n = (i + tabs.length - 1) % tabs.length;
    else if (ev.key === 'Home') n = 0;
    else if (ev.key === 'End') n = tabs.length - 1;
    if (n < 0) return;
    ev.preventDefault();
    selectTab(tabPick(tabs[n]), true, false);
  }

  // ---- coming up
  function bkRow(b, past) {
    const li = make('li', 'order bk' + (b.status === 'canceled' ? ' bk-gone' : ''));
    li.dataset.booking = b.id;
    const head = make('div', 'o-head');
    head.append(make('span', 'o-date', b.when), make('span', 'o-total bk-svc', b.service_name + (b.group_size > 1 ? ' (' + b.group_index + ' of ' + b.group_size + ')' : '')));
    li.append(head);
    // new client intake: the "Tell me first" answers, before anything else
    if (b.heads) { const hd = make('p', 'bk-heads'); hd.append(make('strong', null, 'Heads up: '), b.heads); li.append(hd); }
    const who = make('p', 'bk-who');
    who.append(make('span', 'bk-name', b.name));
    const mail = make('a', 'later', b.email);
    mail.href = 'mailto:' + b.email;
    who.append(' ', mail);
    if (b.phone) { const tel = make('a', 'later', b.phone); tel.href = 'tel:' + digits(b.phone); who.append(' ', tel); }
    li.append(who);
    const ship = make('div', 'o-ship');
    ship.append(make('span', 'o-label', b.location === 'home' ? 'Their place' : 'Where'));
    ship.append(make('p', 'o-addr', b.location === 'home' ? (b.address || 'Address not given') : b.where));
    li.append(ship);
    if (b.note) { const n = make('div', 'o-note'); n.append(make('span', 'o-label', 'Their note'), make('p', null, b.note)); li.append(n); }
    b.answers.forEach((a) => { const n = make('div', 'o-note bk-ans'); n.append(make('span', 'o-label', a.label), make('p', null, a.answer)); li.append(n); });
    if (b.client_reason) { const n = make('div', 'o-note'); n.append(make('span', 'o-label', b.status === 'canceled' ? 'Their note when they canceled' : 'Their note when they moved it'), make('p', null, b.client_reason)); li.append(n); }
    // paid add-ons (Oct 15 2026): what they picked when they booked, and what’s paid at the session
    if (b.addons) { li.append(make('p', 'dc-meta bk-addons', b.addons)); if (b.addons_total) li.append(make('p', 'dc-meta bk-addons-total', b.addons_total)); }
    const bits = [];
    if (b.status === 'pending') bits.push(b.deposit ? 'Waiting for the deposit (held 30 minutes)' : b.card === false && bk.owner.settings.card && bk.owner.settings.card.on ? 'Waiting for their card (held 30 minutes)' : 'Waiting for the deposit (held 30 minutes)');
    if (b.card && b.status === 'confirmed') bits.push('Card saved');
    if (b.deposit) bits.push(b.paid ? 'Deposit paid: ' + b.deposit : 'Deposit ' + b.deposit);
    if (b.status === 'canceled') bits.push(b.canceled_by === 'owner' ? 'You canceled it' : 'They canceled');
    if (b.answers_cleared) bits.push('Their answers were cleared, as set in Settings');
    if (bits.length) li.append(make('p', 'dc-meta', bits.join(' · ')));
    if (b.noshow && b.noshow.words) li.append(make('p', 'dc-meta bk-noshow', b.noshow.words));
    if (b.can_noshow) {
      const act = make('div', 'o-act o-act2');
      const ns = make('button', 'open-btn', 'No-show');
      ns.type = 'button';
      ns.setAttribute('aria-label', 'Mark ' + b.name + '’s booking on ' + b.when + ' as a no-show');
      ns.addEventListener('click', () => openNoshow(b, li));
      act.append(ns);
      li.append(act);
    }
    if (!past && b.status === 'confirmed') {
      const act = make('div', 'o-act o-act2');
      const mv = make('button', 'open-btn', 'Move');
      mv.type = 'button';
      mv.setAttribute('aria-label', 'Move ' + b.name + '’s booking on ' + b.when);
      mv.addEventListener('click', () => openMove(b, li));
      const cx = make('button', 'open-btn', 'Cancel');
      cx.type = 'button';
      cx.setAttribute('aria-label', 'Cancel ' + b.name + '’s booking on ' + b.when);
      cx.addEventListener('click', () => openCancel(b, li));
      act.append(mv, cx);
      li.append(act);
    }
    return li;
  }
  function closeBkForms(li) { $$('.bk-form', li || document).forEach((f) => f.remove()); }
  function msgBox(id, label) {
    const wrap = make('div');
    const lab = make('label', 'field-label');
    lab.htmlFor = id;
    lab.append(label + ' ', make('span', 'opt-tag', '(optional)'));
    const ta = make('textarea', 'short');
    ta.id = id;
    ta.maxLength = 600;
    wrap.append(lab, ta);
    return { wrap, ta };
  }
  async function openNoshow(b, li) {
    closeBkForms();
    const f = make('form', 'ship-form bk-form');
    f.noValidate = true;
    f.append(make('p', 'o-hint', 'Checking what a no-show costs…'));
    li.append(f);
    let q;
    try { q = await bookCall('/noshow-quote', { id: b.id }); } catch (e1) {
      if (e1.code === 'signed_out') { quietSignOut(false); return; }
      f.replaceChildren(make('p', 'err', noshowWords(e1)));
      return;
    }
    f.replaceChildren();
    if (q && q.already) { f.append(make('p', 'o-hint', 'This one is already marked. Refresh to see it.')); return; }
    const opts = arr(q && q.options).filter((o) => o && o.can && (o.choice === 'first' || o.choice === 'repeat'));
    const none = q && q.none && q.none.choice === 'none' ? q.none : { label: 'Mark no-show, no charge', confirm: 'Mark ' + b.name + ' as a no-show without charging?' };
    f.append(make('p', 'o-hint', str(q && q.note, 400) || (opts.length ? b.name + ' missed ' + b.service_name + ' on ' + b.when + '. Pick what to charge their saved card.' : b.name + ' missed ' + b.service_name + ' on ' + b.when + '.')));
    const err = make('p', 'err'); err.hidden = true;
    const confirmLine = make('p', 'o-hint'); confirmLine.hidden = true;
    const btns = make('div', 'dc-btns');
    const send = async (choice, btn, label) => {
      setBusy(btn, true, 'Working…');
      $$('button', btns).forEach((x) => { if (x !== btn) x.disabled = true; });
      try {
        const r = await bookCall('/noshow', { id: b.id, choice });
        f.remove();
        toast(str(r && r.message, 300) || 'Marked as a no-show.');
        await loadBookings();
        focusEl($('#h-bookings'), true);
      } catch (e2) {
        setBusy(btn, false, label);
        $$('button', btns).forEach((x) => { x.disabled = false; });
        if (e2.code === 'signed_out') { quietSignOut(false); return; }
        err.textContent = noshowWords(e2); err.hidden = false;
      }
    };
    // one tap shows the exact line ("Charge Sam $45 for ...?"), a second tap on the same button does it
    const armed = { key: '' };
    const mk = (choice, label, line, primary) => {
      const bt = make('button', primary ? 'btn small' : 'later');
      bt.type = 'button';
      bt.append(make('span', null, label));
      bt.addEventListener('click', () => {
        if (armed.key !== choice) {
          armed.key = choice; confirmLine.textContent = line; confirmLine.hidden = false;
          $$('button[data-label]', btns).forEach((x) => { x.querySelector('span').textContent = x.dataset.label; });
          bt.dataset.label = label; bt.querySelector('span').textContent = 'Yes, ' + label.charAt(0).toLowerCase() + label.slice(1);
          return;
        }
        send(choice, bt, 'Yes, ' + label.charAt(0).toLowerCase() + label.slice(1));
      });
      return bt;
    };
    opts.forEach((o, i) => btns.append(mk(o.choice, str(o.label, 60), str(o.confirm, 300), i === 0)));
    btns.append(mk('none', str(none.label, 60), str(none.confirm, 300), !opts.length));
    const keep = make('button', 'later', 'Not now'); keep.type = 'button';
    keep.addEventListener('click', () => { f.remove(); focusEl($$('.open-btn', li)[0]); });
    btns.append(keep);
    f.append(confirmLine, err, btns);
  }
  function noshowWords(e) {
    if (e.status === 409) return 'This booking can’t be marked right now. It may not have started, it already changed, or your Stripe isn’t connected here. Nothing was charged. Refresh, or email me.';
    if (e.status === 502) return 'Stripe didn’t answer, so nothing was charged. Try again in a minute.';
    return bkWords(e);
  }
  function openCancel(b, li) {
    closeBkForms();
    const f = make('form', 'ship-form bk-form');
    f.noValidate = true;
    f.append(make('p', 'o-hint', 'Cancel ' + b.service_name + ' with ' + b.name + ' on ' + b.when + '? They get an email saying so.'));
    const m = msgBox('in-bk-cmsg-' + b.id, 'A few words for them');
    f.append(m.wrap);
    const err = make('p', 'err'); err.hidden = true; f.append(err);
    const btns = make('div', 'dc-btns');
    const go = make('button', 'btn small'); go.type = 'submit'; go.append(make('span', null, 'Cancel it and email them'));
    const keep = make('button', 'later', 'Keep it'); keep.type = 'button';
    keep.addEventListener('click', () => { f.remove(); focusEl($$('.open-btn', li)[1]); });
    btns.append(go, keep); f.append(btns);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      setBusy(go, true, 'Canceling…');
      try {
        await bookCall('/cancel', { id: b.id, message: cleanText(m.ta.value, 600), tell: true });
        f.remove();
        toast(bk && bk.owner.sample ? 'Canceled. This one was practice, so no email went out.' : 'Canceled. ' + b.name + ' has an email saying so.');
        await loadBookings();
        focusEl($('#h-bookings'), true);
      } catch (e2) {
        setBusy(go, false, 'Cancel it and email them');
        if (e2.code === 'signed_out') { quietSignOut(false); return; }
        err.textContent = bkWords(e2); err.hidden = false;
      }
    });
    li.append(f);
    focusEl(m.ta);
  }
  async function openMove(b, li) {
    closeBkForms();
    const f = make('form', 'ship-form bk-form');
    f.noValidate = true;
    f.append(make('p', 'o-hint', 'Finding open times…'));
    li.append(f);
    let days = [];
    try { days = arr((await bookCall('/slots', { id: b.id })).days); } catch (e1) {
      if (e1.code === 'signed_out') { quietSignOut(false); return; }
      f.replaceChildren(make('p', 'err', bkWords(e1)));
      return;
    }
    f.replaceChildren();
    if (!days.length) { f.append(make('p', 'o-hint', 'No open times to move it to right now. Add hours, or email them to sort it out.')); return; }
    f.append(make('p', 'o-hint', 'Move ' + b.service_name + ' with ' + b.name + ' (now ' + b.when + '). They get an email with the new time.'));
    const dl = make('label', 'field-label', 'New day'); dl.htmlFor = 'in-bk-day-' + b.id;
    const ds = make('select'); ds.id = 'in-bk-day-' + b.id;
    days.forEach((d) => { const o = make('option', null, longDay(str(d.date, 10))); o.value = str(d.date, 10); ds.append(o); });
    const tl = make('label', 'field-label', 'New time'); tl.htmlFor = 'in-bk-time-' + b.id;
    const ts = make('select'); ts.id = 'in-bk-time-' + b.id;
    const fillTimes = () => {
      const d = days.find((x) => str(x.date) === ds.value);
      ts.replaceChildren(...arr(d && d.times).map((t) => { const o = make('option', null, str(t.label, 20)); o.value = str(t.at, 30); return o; }));
    };
    ds.addEventListener('change', fillTimes);
    fillTimes();
    const m = msgBox('in-bk-mmsg-' + b.id, 'A few words for them');
    const err = make('p', 'err'); err.hidden = true;
    const btns = make('div', 'dc-btns');
    const go = make('button', 'btn small'); go.type = 'submit'; go.append(make('span', null, 'Move it and email them'));
    const keep = make('button', 'later', 'Keep the time'); keep.type = 'button';
    keep.addEventListener('click', () => { f.remove(); focusEl($$('.open-btn', li)[0]); });
    btns.append(go, keep);
    f.append(dl, ds, tl, ts, m.wrap, err, btns);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!ts.value) return;
      setBusy(go, true, 'Moving…');
      try {
        await bookCall('/move', { id: b.id, at: ts.value, message: cleanText(m.ta.value, 600) });
        f.remove();
        toast('Moved. ' + b.name + ' has an email with the new time.');
        await loadBookings();
        focusEl($('#h-bookings'), true);
      } catch (e2) {
        setBusy(go, false, 'Move it and email them');
        if (e2.code === 'signed_out') { quietSignOut(false); return; }
        err.textContent = bkWords(e2); err.hidden = false;
      }
    });
    focusEl(ds);
  }
  function bkWords(e) {
    if (e.code === 'slow_down') return 'Lots of changes just now. Try again in a few minutes.';
    if (e.code === 'not_found') return 'That’s not here anymore. Try refreshing the page.';
    if (e.status === 409) return 'That time isn’t open anymore, or the booking already changed. Refresh and try again.';
    if (e.code === 'input') {
      if (e.why === 'no_payments') return 'Deposits and saved cards need your Stripe connected first. Email Taya and she’ll set it up.';
      if (e.why === 'too_many') return 'That’s the most this can hold for now. Remove one first, or email Taya.';
      return 'Something in there didn’t fit. Could you check it and try again?';
    }
    return 'I can’t reach your bookings right now. Try again soon, or email me at ' + TAYA + '.';
  }
  const overlapNote = (hits, done) => {
    const n = arr(hits).length;
    return n ? done + ' ' + plural(n, 'booking is', 'bookings are') + ' already in that time: move or cancel ' + (n === 1 ? 'it' : 'them') + ' under Coming up.' : done;
  };

  // ---- the month
  const monthKeyAdd = (m, n) => { const y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1 + n; const d = new Date(Date.UTC(y, mo, 1)); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1); };
  const monthName = (m) => BK_MONTHS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4);
  async function loadMonth(month) {
    if (!bk) return;
    const first = bk.owner.today.slice(0, 7), last = monthKeyAdd(first, 12);
    let m = month && /^\d{4}-\d{2}$/.test(month) ? month : first;
    if (m < first) m = first;
    if (m > last) m = last;
    bkMonth = m;
    $('#bk-month').textContent = monthName(m);
    $('#b-bk-prev').disabled = m <= first;
    $('#b-bk-next').disabled = m >= last;
    try {
      const d = await bookCall('/month', { month: m });
      if (bkMonth !== m) return;
      bkMonthDays = arr(d && d.days).map(cleanDay).filter(Boolean);
      renderMonth();
    } catch (e) {
      if (e.code === 'signed_out') { quietSignOut(false); return; }
      $('#bk-cal').replaceChildren(make('p', 'err', bkWords(e)));
    }
  }
  function cleanDay(x) {
    if (!x || !/^\d{4}-\d{2}-\d{2}$/.test(str(x.date))) return null;
    const list = (v) => arr(v).map((t) => str(t, 80)).filter(Boolean).slice(0, 20);
    return { date: str(x.date, 10), label: str(x.label, 40), state: str(x.state, 16), override: !!x.override, hours_label: str(x.hours_label, 120), usual_label: str(x.usual_label, 120),
      windows: cleanWins(x.windows), time_off: list(x.time_off), blocks: list(x.blocks), busy: list(x.busy), full: !!x.full,
      bookings: arr(x.bookings).slice(0, 40).map((b) => (b ? { time: str(b.time, 20), name: str(b.name, 120), service_name: str(b.service_name, 80) } : null)).filter(Boolean) };
  }
  const shortTime = (t) => str(t, 20).replace(/\s*([ap])\.?m\.?/i, (m, x) => x.toLowerCase()).replace(/:00(?=[ap]|$)/, '');
  // Payment days on the booking calendar (Nov 11 2026): a little mushroom on the day their subscription begins,
  // or on the day Stripe will charge it next. Read from their own payments; nothing is saved or sent.
  function payDays() {
    const out = {};
    const c = me && arr(me.pay).find((x) => x.key === 'care');
    if (!c) return out;
    const d = c.state === 'active' ? c.next_on : (c.starts_on || '').slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(d) && !isPast(d)) out[d] = c.state === 'active' ? 'Your subscription payment' : 'Your subscription begins';
    return out;
  }
  const dayWord = (d) => (d.state === 'closed' ? 'Off' : d.full ? 'Full' : '');
  function dayAria(d) {
    const bits = [d.label];
    if (d.state === 'past') bits.push('past');
    else if (d.state === 'closed') bits.push('off');
    else if (d.state === 'usual_closed') bits.push('outside your usual hours');
    else bits.push('open ' + d.hours_label + (d.override ? ' (just this day)' : ''));
    if (d.full) bits.push('full');
    if (d.bookings.length) bits.push(plural(d.bookings.length, 'booking', 'bookings'));
    if (d.busy.length && d.state !== 'past') bits.push('busy in your calendar');
    if (payDays()[d.date]) bits.push(payDays()[d.date].toLowerCase());
    return bits.join(', ');
  }
  function renderMonth() {
    const cal = $('#bk-cal');
    const kids = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => { const s = make('span', 'bk-dow', w); s.setAttribute('aria-hidden', 'true'); return s; });
    if (bkMonthDays.length) {
      const p = dayParts(bkMonthDays[0].date);
      const lead = (new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay() + 6) % 7;
      for (let i = 0; i < lead; i++) kids.push(make('span', 'bk-cd-blank'));
    }
    const pays = payDays();
    bkMonthDays.forEach((d) => {
      const b = make('button', 'bk-cd bk-cd-' + d.state + (d.override ? ' bk-cd-own' : ''));
      b.type = 'button';
      b.dataset.date = d.date;
      b.setAttribute('aria-pressed', d.date === bkDay ? 'true' : 'false');
      b.setAttribute('aria-label', dayAria(d));
      b.append(make('span', 'bk-cd-n', String(+d.date.slice(8, 10))));
      const w = dayWord(d);
      const live = d.bookings.length && d.state !== 'past';
      const line = make('span', 'bk-cd-w', w);
      if (!w && live) line.textContent = shortTime(d.bookings[0].time);
      b.append(line);
      if (!w && live && d.bookings.length > 1) b.append(make('span', 'bk-cd-w bk-cd-more', '+' + (d.bookings.length - 1)));
      if (pays[d.date]) b.append(icon('i-mushroom', 'bk-cd-pay'));
      if (d.busy.length && d.state !== 'past' && d.state !== 'closed') { const dot = make('span', 'bk-cd-busy'); dot.setAttribute('aria-hidden', 'true'); b.append(dot); }
      // (Nov 18 2026) a day in the month opens that day in the Schedule's Day view, where its hours and days off now live
      b.addEventListener('click', () => { if (window.WFSchedule) window.WFSchedule.openDay(d.date); });
      kids.push(b);
    });
    cal.replaceChildren(...kids);
    if (bkDay && bkDay.slice(0, 7) === bkMonth && window.WFSchedule && window.WFSchedule.view() === 'day') renderDayInfo(false); else $('#bk-dayinfo').hidden = true;
  }
  function renderDayInfo(focus) {
    const d = bkMonthDays.find((x) => x.date === bkDay);
    const box = $('#bk-dayinfo');
    if (!d) { box.hidden = true; return; }
    box.hidden = false;
    const h = make('h4', 'small-h bk-day-h', d.label);
    h.tabIndex = -1;
    const kids = [h];
    const line = (label, text) => { const p = make('p', 'bk-day-line'); p.append(make('span', 'o-label', label), make('span', null, text)); return p; };
    if (d.state === 'closed') kids.push(line('Hours', d.override ? 'Off all day (just this date)' : 'Off all day'));
    else if (d.state === 'usual_closed') kids.push(line('Hours', 'Closed on ' + DAYS[new Date(d.date + 'T12:00:00Z').getUTCDay()] + 's'));
    else kids.push(line('Hours', d.hours_label + (d.override ? ' (' + (d.repeating_hours ? 'a repeating change' : 'just this date') + '; usually ' + d.usual_label + ')' : '')));
    if (d.time_off.length) kids.push(line('Time off', d.time_off.join(', ')));
    if (d.blocks.length) kids.push(line('Blocked, repeating', d.blocks.join(', ')));
    if (d.busy.length) kids.push(line('Busy in your calendar', d.busy.join(', ')));
    if (payDays()[d.date]) kids.push(line('Payment', payDays()[d.date] + ' (the little mushroom).'));
    if (d.full) kids.push(line('Full', 'This day has as many bookings as your limit allows.'));
    if (d.bookings.length) {
      const ul = make('ul', 'bk-day-books');
      d.bookings.forEach((b) => ul.append(make('li', null, b.time + ', ' + b.service_name + ' with ' + b.name)));
      kids.push(make('span', 'o-label', 'Booked'), ul);
    }
    if (d.state !== 'past') {
      const act = make('div', 'dc-btns bk-day-act');
      const go = make('button', 'btn small'); go.type = 'button'; go.setAttribute('aria-haspopup', 'dialog'); go.append(make('span', null, 'Change my schedule'));
      go.setAttribute('aria-label', 'Change my schedule, starting with ' + d.label);
      go.addEventListener('click', () => openChange(go, { date: d.date, what: d.state === 'usual_closed' ? 'open' : 'off' }));
      act.append(go);
      if (d.override || d.time_off.length || d.blocks.length) {
        const see = make('button', 'later', 'See or remove your changes'); see.type = 'button';
        see.addEventListener('click', () => { selectTab('hours', false, false); focusEl($('#h-bk-changes')); });
        act.append(see);
      }
      kids.push(act);
      if (d.bookings.length) kids.push(make('p', 'orders-fine', 'Blocking time keeps the bookings already there. Move or cancel them under Coming up.'));
    }
    box.replaceChildren(...kids);
    if (focus) focusEl(h, true);
  }
  // ---- the one schedule change (Nov 30 2026): ONE pop-up and ONE list for time off and different hours, once or repeating.
  // What the server keeps (time off, one-date changes, repeating rows) is turned into one shape here:
  // { type, id, what: 'off' | 'open', from, to, all_day, start, end, windows, repeat: '' | 'week' | '2weeks' | '3weeks' | '4weeks' | 'month',
  //   days, ends_on, next, note }. Dates are plain YYYY-MM-DD days in the owner's zone: no time zone math here.
  const CH_WEEKS = { week: 1, '2weeks': 2, '3weeks': 3, '4weeks': 4 };
  const CH_SPAN = { week: 6, '2weeks': 13, '3weeks': 20, '4weeks': 27, month: 27 };
  const CH_NTH = ['first', 'second', 'third', 'fourth'];
  const chOk = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !isNaN(Date.parse(d + 'T12:00:00Z')) && new Date(d + 'T12:00:00Z').toISOString().slice(0, 10) === d;
  const chMs = (d) => Date.parse(d + 'T12:00:00Z');
  const chPlus = (d, n) => new Date(chMs(d) + n * 86400000).toISOString().slice(0, 10);
  const chBetween = (a, b) => Math.round((chMs(b) - chMs(a)) / 86400000);
  const chDow = (d) => (new Date(chMs(d)).getUTCDay() + 6) % 7; // Monday = 0
  const chDayName = (d) => BK_DAYS[chDow(d)][1];
  const chNth = (d) => { const n = Math.ceil(+d.slice(8, 10) / 7); return n > 4 ? 'last' : CH_NTH[n - 1]; };
  function chDate(d, weekday) {
    if (!chOk(d)) return '';
    const y = bk && d.slice(0, 4) !== bk.owner.today.slice(0, 4) ? ', ' + d.slice(0, 4) : '';
    return (weekday === false ? '' : chDayName(d) + ', ') + BK_MONTHS[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10)) + y;
  }
  const chClock = (t) => { const m = /^(\d\d):(\d\d)$/.exec(t || ''); if (!m) return ''; const h = +m[1]; if (h >= 24) return 'midnight'; return ((h % 12) || 12) + ':' + m[2] + (h < 12 ? ' AM' : ' PM'); };
  const chList = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1] : l[0] || '');
  const chSpan = (c) => (chOk(c.from) && chOk(c.to) ? chBetween(c.from, c.to) + 1 : 1);
  const chHours = (c) => (c.what === 'open' ? c.windows.map((w) => chClock(w[0]) + ' to ' + chClock(w[1])).join(' and ') : c.all_day ? 'all day' : 'from ' + chClock(c.start) + ' to ' + chClock(c.end));
  // the weekly blocks that name their days (one day, or a few weekdays)
  const chClassic = (c) => c.what === 'off' && c.repeat !== 'month' && chSpan(c) === 1;
  // does a repeating change cover this date? (the same rule as the server's repeatDates)
  function chCovers(c, d) {
    if (!c.repeat || !chOk(c.from) || d < c.from || (c.ends_on && d > c.ends_on)) return false;
    const every = CH_WEEKS[c.repeat] || 1;
    if (chClassic(c)) {
      const monday = (x) => chPlus(x, -chDow(x));
      return c.days.includes(BK_DAYS[chDow(d)][0]) && Math.round(chBetween(monday(c.from), monday(d)) / 7) % every === 0;
    }
    const span = chSpan(c);
    if (c.repeat !== 'month') return chBetween(c.from, d) % (7 * every) < span;
    const nth = Math.ceil(+c.from.slice(8, 10) / 7), dow = chDow(c.from);
    const inMonth = (y, m) => { // the nth (a fifth means the last) of that weekday
      if (nth > 4) { const end = new Date(Date.UTC(y, m + 1, 0, 12)).toISOString().slice(0, 10); return chPlus(end, -((chDow(end) - dow + 7) % 7)); }
      const first = new Date(Date.UTC(y, m, 1, 12)).toISOString().slice(0, 10); return chPlus(first, ((dow - chDow(first) + 7) % 7) + 7 * (nth - 1));
    };
    const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1;
    return [inMonth(y, m), inMonth(y, m - 1)].some((s) => s >= c.from && d >= s && chBetween(s, d) < span);
  }
  // the first date still to come that a repeating change covers
  const chFirst = (c) => { let d = bk && bk.owner.today > c.from ? bk.owner.today : c.from; for (let i = 0; i < 70 && chOk(d); i++, d = chPlus(d, 1)) if (chCovers(c, d)) return d; return ''; };
  // "every Monday", "every other week on Tuesday and Thursday", "on the second Monday of every month"
  function chOften(c) {
    const every = CH_WEEKS[c.repeat] || 1, span = chSpan(c);
    if (span > 1) { // several days in a row: how often the stretch comes round (its length is said beside it)
      return c.repeat === 'month' ? 'every month from the ' + chNth(c.from) + ' ' + chDayName(c.from) : every === 1 ? 'every week' : every === 2 ? 'every other week' : 'every ' + every + ' weeks';
    }
    if (c.repeat === 'month') return 'on the ' + chNth(c.from) + ' ' + chDayName(c.from) + ' of every month';
    const names = chClassic(c) ? BK_DAYS.filter(([k]) => c.days.includes(k)).map((x) => x[1]) : [chDayName(c.from)];
    if (every === 1) return 'every ' + chList(names);
    if (every === 2) return names.length > 1 ? 'every other week on ' + chList(names) : 'every other ' + names[0];
    return 'every ' + every + ' weeks on ' + chList(names);
  }
  const chUntil = (c) => (c.ends_on ? 'until ' + chDate(c.ends_on, false) : 'until you remove it');
  // the one sentence under the form: exactly what saving will do
  function chSentence(c) {
    const open = c.what === 'open';
    if (!c.repeat) {
      const when = chSpan(c) > 1 ? 'all day from ' + chDate(c.from) + ' through ' + chDate(c.to) : chHours(c) + ' on ' + chDate(c.from);
      return 'Booking will be ' + (open ? 'open ' : 'closed ') + when + (open ? ' instead of your usual hours' : '') + ', one time only (it will not repeat).';
    }
    return 'Booking will be ' + (open ? 'open ' : 'closed ') + chHours(c) + (chSpan(c) > 1 ? ' for ' + chSpan(c) + ' days in a row' : '') + (open ? ' instead of your usual hours' : '') +
      ', repeating ' + chOften(c) + ', starting ' + chDate(chFirst(c) || c.from) + ', ' + chUntil(c) + '.';
  }
  // everything coming up, in one list, soonest first
  function changesOf() {
    const today = bk.owner.today, out = [];
    bk.time_off.forEach((t) => out.push({ type: 'off', id: t.id, what: 'off', from: t.from, to: t.to || t.from, all_day: t.all_day, start: t.start, end: t.end, windows: [], repeat: '', days: [], ends_on: '', note: t.note, label: t.label, sort: t.from > today ? t.from : today }));
    bk.overrides.forEach((v) => out.push({ type: 'day', id: v.id, what: v.closed ? 'off' : 'open', from: v.date, to: v.date, all_day: v.closed, start: '', end: '', windows: v.windows, repeat: '', days: [], ends_on: '', note: v.note, label: v.label, sort: v.date }));
    bk.repeats.forEach((r) => {
      if (r.next === '') return; // it has ended: nothing more is coming
      const c = { type: 'repeat', id: r.id, what: r.open ? 'open' : 'off', from: r.starts_on, to: chOk(r.starts_on) ? chPlus(r.starts_on, r.span - 1) : r.starts_on, all_day: r.start === '00:00' && r.end === '24:00', start: r.start, end: r.end, windows: r.windows,
        repeat: r.month ? 'month' : r.every_weeks === 1 ? 'week' : r.every_weeks + 'weeks', days: r.days, ends_on: r.ends_on, note: r.note, label: r.label };
      c.next = r.next || '';
      c.sort = c.next || (r.starts_on > today ? r.starts_on : today);
      out.push(c);
    });
    return out.sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0));
  }
  const chUp = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  function chWords(c) {
    if (!chOk(c.from)) return { head: c.label || 'A change', what: '', rep: c.repeat ? 'Repeats.' : 'One time only.' };
    const what = (c.what === 'open' ? 'Open ' : 'Closed ') + chHours(c);
    if (!c.repeat) return { head: chSpan(c) > 1 ? chDate(c.from) + ' through ' + chDate(c.to) : chDate(c.from), what: what, rep: 'One time only. Does not repeat.' };
    return { head: chUp(chOften(c)) + (chSpan(c) > 1 ? ', ' + chSpan(c) + ' days in a row' : ''), what: what, rep: 'Repeats ' + chUntil(c) + '.' + (c.next ? ' Next: ' + chDate(c.next) + '.' : '') };
  }
  function changeRow(c) {
    const li = make('li', 'dc'), w = chWords(c);
    li.dataset.change = c.id;
    const head = make('div', 'dc-head');
    head.append(make('span', 'bk-off-label', w.head));
    li.append(head);
    [w.what, w.rep, c.note].filter(Boolean).forEach((t) => li.append(make('p', 'dc-meta bk-ch-line', t)));
    const act = make('div', 'o-act o-act2');
    const say = w.head + ', ' + w.what.toLowerCase();
    // a stretch of hours across more than one day can't be said in the form: it can only be removed and added again
    const canChange = chOk(c.from) && (c.type !== 'off' || c.all_day || c.from === c.to);
    if (canChange) {
      const ed = make('button', 'open-btn', 'Change'); ed.type = 'button'; ed.setAttribute('aria-haspopup', 'dialog');
      ed.setAttribute('aria-label', 'Change: ' + say);
      ed.addEventListener('click', () => openChange(ed, { item: c }));
      act.append(ed);
    }
    const rm = make('button', 'open-btn', 'Remove'); rm.type = 'button'; rm.setAttribute('aria-haspopup', 'dialog');
    rm.setAttribute('aria-label', 'Remove: ' + say);
    rm.addEventListener('click', () => openRemove(rm, c));
    act.append(rm);
    li.append(act);
    return li;
  }
  function renderChanges() {
    const all = changesOf();
    $('#bk-changes').replaceChildren(...all.map(changeRow));
    $('#bk-changes-empty').hidden = all.length > 0;
  }
  // after a pop-up closes on a save: back to the button that opened it, or the main one
  function chFocus(opener) {
    const seen = (e) => e && document.contains(e) && e.getClientRects().length;
    const t = seen(opener) ? opener : $('#b-bk-change');
    if (seen(t)) focusEl(t, true);
  }
  function openRemove(opener, c) {
    if (!window.WFModal) return;
    const w = chWords(c);
    window.WFModal.open({
      title: c.repeat ? 'Remove this repeating change?' : 'Remove this change?', opener: opener, refocus: () => $('#b-bk-change'),
      build: (body, m) => {
        const box = make('div', 'bk-ch');
        const say = make('p', 'bk-ch-also', w.head + '. ' + w.what + '.');
        const then = make('p', 'bk-ch-sum', c.repeat ? 'This removes all future ones, not just the next one. Your weekly hours and any other changes apply again.'
          : 'This removes this one change. Your weekly hours and any other changes apply again.');
        const err = make('p', 'err'); err.hidden = true; err.setAttribute('role', 'alert');
        const go = make('button', 'btn small'); go.type = 'button'; const label = c.repeat ? 'Remove all future ones' : 'Remove it'; go.append(make('span', null, label));
        const no = make('button', 'later', 'Keep it'); no.type = 'button'; no.addEventListener('click', () => m.close());
        const btns = make('div', 'dc-btns'); btns.append(go, no);
        go.addEventListener('click', async () => {
          err.hidden = true;
          setBusy(go, true, 'Removing…');
          try {
            await bookCall('/change-remove', { type: c.type, id: c.id });
            m.close({ restore: false });
            toast('Removed.');
            await loadBookings();
            chFocus(null);
          } catch (e) {
            setBusy(go, false, label);
            if (e.code === 'signed_out') { m.close({ restore: false }); quietSignOut(false); return; }
            err.textContent = bkWords(e); err.hidden = false;
          }
        });
        box.append(say, then, err, btns);
        body.append(box);
      }
    });
  }
  // opts: { date, what } for a new one, or { item } (a row of the list) to change it
  function openChange(opener, opts) {
    if (!bk || !window.WFModal) return;
    const item = opts.item || null, today = bk.owner.today;
    const date0 = item ? item.from : chOk(opts.date) && opts.date >= today ? opts.date : today;
    const what0 = item ? item.what : opts.what === 'open' ? 'open' : 'off';
    window.WFModal.open({
      title: !item ? 'Change my schedule' : item.repeat ? 'Change this repeating time' : 'Change this', opener: opener, refocus: () => $('#b-bk-change'),
      build: (body, m) => {
        const f = make('form', 'bk-ch'); f.noValidate = true;
        const inp = (id, type, val) => { const i = make('input'); i.id = id; i.type = type; i.value = val || ''; i.className = 'keeps'; if (type === 'time') i.step = 900; return i; };
        const field = (el, label, opt) => { const l = make('label', 'field-label'); l.htmlFor = el.id; const t = make('span', null, label); l.append(t); if (opt) l.append(' ', make('span', 'opt-tag', opt)); const w = make('div'); w.append(l, el); w.say = t; return w; };
        const tick = (type, name, value, text, on) => { const l = make('label', type === 'radio' ? 'dc-radio' : 'dc-check'); const i = make('input'); i.type = type; if (name) i.name = name; i.value = value; i.checked = on; const s = make('span', null, text); l.append(i, s); return { l: l, i: i, s: s }; };
        // a plain group with its question (not a fieldset: the site's look draws a boxed card around those)
        const group = (cls, ask) => { const g = make('div', cls); const h = make('p', 'field-label', ask); h.id = cls + '-ask'; g.setAttribute('role', cls === 'bk-ch-days' ? 'group' : 'radiogroup'); g.setAttribute('aria-labelledby', h.id); g.append(h); return g; };
        // what
        const kinds = group('bk-ch-what', 'What would you like to do?');
        const kOff = tick('radio', 'ch-what', 'off', 'Block time off', what0 === 'off'), kOpen = tick('radio', 'ch-what', 'open', 'Open different hours', what0 === 'open');
        kinds.append(kOff.l, kOpen.l);
        // dates and times
        const from = inp('in-ch-from', 'date', date0); if (!item) from.min = today;
        const to = inp('in-ch-to', 'date', item && item.to > item.from ? item.to : '');
        const fromW = field(from, 'Date'), toW = field(to, 'Last day', '(for several days)');
        const dates = make('div', 'dc-dates'); dates.append(fromW, toW);
        const all = tick('checkbox', '', '', 'All day', item && item.what === 'off' ? item.all_day : true); all.i.id = 'in-ch-all';
        const timed = item && item.what === 'off' && !item.all_day;
        const t0 = inp('in-ch-start', 'time', timed ? item.start : '12:00'), t1 = inp('in-ch-end', 'time', timed ? (item.end === '24:00' ? '23:45' : item.end) : '13:00');
        const times = make('div', 'dc-dates'); times.append(field(t0, 'From'), field(t1, 'Until'));
        const usual = bk.owner.hours[BK_DAYS[chDow(chOk(date0) ? date0 : today)][0]];
        const wins0 = item && item.what === 'open' ? item.windows : usual && usual.length ? usual : [['10:00', '16:00']];
        const hoursW = make('div', 'bk-week'); buildWeek(hoursW, { mon: wins0 }, 'day', [['mon', 'Open hours']]);
        // repeat: off unless it is ticked
        const rep = tick('checkbox', '', '', 'Repeat this', !!(item && item.repeat)); rep.i.id = 'in-ch-rep';
        const repBox = make('div', 'bk-ch-rep');
        const often = group('bk-ch-often', 'How often');
        const choices = [['week', 'Every week'], ['2weeks', 'Every other week']];
        if (item && (item.repeat === '3weeks' || item.repeat === '4weeks')) choices.push([item.repeat, 'Every ' + CH_WEEKS[item.repeat] + ' weeks']);
        choices.push(['month', 'Every month']);
        const radios = choices.map(([v, t]) => { const r = tick('radio', 'ch-often', v, t, v === (item && item.repeat ? item.repeat : 'week')); often.append(r.l); return r; });
        const dayBox = group('bk-ch-days', 'On these days');
        let daysTouched = !!(item && item.repeat && chClassic(item));
        const dayChecks = BK_DAYS.map(([k, name]) => { const c = tick('checkbox', '', k, name, daysTouched ? item.days.includes(k) : false); c.i.addEventListener('input', () => { daysTouched = true; }); dayBox.append(c.l); return c.i; });
        const ends = inp('in-ch-ends', 'date', item ? item.ends_on : '');
        repBox.append(often, dayBox, field(ends, 'Stop repeating after', '(optional)'));
        const note = inp('in-ch-note', 'text', item ? item.note : ''); note.maxLength = 200; note.autocomplete = 'off'; note.placeholder = 'Like: Dentist';
        const sum = make('p', 'bk-ch-sum'); sum.id = 'ch-sum'; sum.setAttribute('aria-live', 'polite');
        const also = make('div'); also.id = 'ch-also'; also.setAttribute('aria-live', 'polite');
        const err = make('p', 'err'); err.hidden = true; err.id = 'ch-err'; err.setAttribute('role', 'alert');
        const go = make('button', 'btn small'); go.type = 'submit'; go.append(make('span', null, 'Save'));
        const no = make('button', 'later', 'Cancel'); no.type = 'button'; no.addEventListener('click', () => m.close());
        const btns = make('div', 'dc-btns'); btns.append(go, no);
        f.append(kinds);
        if (item && item.repeat) f.append(make('p', 'bk-ch-also', 'This changes every time still to come.'));
        f.append(dates, all.l, times, hoursW, rep.l, repBox, field(note, 'A note for you', '(optional, only you see it)'), sum, also, err, btns);

        let shown = '';
        function read() {
          const what = kOpen.i.checked ? 'open' : 'off';
          const last = what === 'off' && chOk(to.value) && to.value > from.value ? to.value : from.value;
          const c = { what: what, from: from.value, to: last, all_day: what === 'off' && (last !== from.value || all.i.checked), start: t0.value,
            end: item && item.end === '24:00' && t1.value === '23:45' ? '24:00' : t1.value,
            windows: what === 'open' ? (collectWeek(hoursW).mon || []) : [], repeat: rep.i.checked ? (radios.find((r) => r.i.checked) || radios[0]).i.value : '', days: [], ends_on: rep.i.checked ? ends.value : '' };
          c.days = dayChecks.filter((x) => x.checked).map((x) => x.value);
          return c;
        }
        // what is wrong with it, if anything: [words, the field to go to]
        function wrong(c) {
          if (!chOk(c.from)) return ['Pick the date.', from];
          if (c.what === 'off' && to.value && (!chOk(to.value) || to.value < c.from)) return ['The last day comes on or after the first day.', to];
          if (!c.repeat && !item && c.to < today) return ['That date has passed. Pick today or later.', from];
          if (c.what === 'off' && !c.all_day && (!c.start || !c.end || c.end <= c.start)) return ['Check the times: the end comes after the start.', t0];
          if (c.what === 'open' && !c.windows.length) return ['Add the hours you are open that day.', hoursW.querySelector('input') || hoursW.querySelector('button')];
          if (c.what === 'open' && c.windows.some((w, i) => w[1] <= w[0] || (i && w[0] < c.windows[i - 1][1]))) return ['Check the hours: each start comes before its end, without overlapping.', hoursW.querySelector('input')];
          if (c.repeat && chClassic(c) && !c.days.length) return ['Tick at least one day.', dayChecks[0]];
          if (c.ends_on && (c.ends_on < c.from || c.ends_on < today || !chFirst(c))) return ['With that last date it would not happen. Pick a later one, or leave it empty.', ends];
          return null;
        }
        function refresh() {
          const open = kOpen.i.checked;
          const several = !open && chOk(to.value) && to.value > from.value;
          fromW.say.textContent = rep.i.checked ? 'Starting' : several ? 'First day' : 'Date';
          toW.hidden = open;
          all.l.hidden = open || several;
          times.hidden = open || several || all.i.checked;
          hoursW.hidden = !open;
          repBox.hidden = !rep.i.checked;
          if (from.value) to.min = ends.min = from.value;
          const span = several ? chBetween(from.value, to.value) + 1 : 1;
          radios.forEach((r) => { r.i.disabled = span > CH_SPAN[r.i.value]; r.l.hidden = r.i.disabled; });
          if (!radios.some((r) => r.i.checked && !r.i.disabled)) { const next = radios.find((r) => !r.i.disabled); radios.forEach((r) => { r.i.checked = r === next; }); }
          const month = radios[radios.length - 1];
          month.s.textContent = chOk(from.value) ? 'Every month, on the ' + chNth(from.value) + ' ' + chDayName(from.value) : 'Every month';
          if (!daysTouched && chOk(from.value)) dayChecks.forEach((x, i) => { x.checked = i === chDow(from.value); });
          const c = read();
          dayBox.hidden = open || several || c.repeat === 'month';
          const bad = wrong(c);
          let text = '';
          if (span > CH_SPAN.month && rep.i.checked) text = 'That is too many days in a row to repeat. Untick Repeat, or pick fewer days.';
          else text = bad ? bad[0] : chSentence(c);
          if (text !== shown) { shown = text; sum.textContent = text; }
          // other saved changes that meet this one
          const more = [];
          if (item && item.repeat && !c.repeat) more.push('Saving replaces the repeating one: its other future dates are removed.');
          else if (item && item.what !== c.what) more.push('Saving takes the place of what you opened (' + chWords(item).what.toLowerCase().replace(/ (am|pm)\b/g, (x) => x.toUpperCase()) + ').');
          if (!bad && c.repeat && c.what === 'open' && changesOf().some((o) => !(item && item.id === o.id) && (o.what === 'off' || o.type === 'day'))) more.push('Time off, blocked times and changes saved for single dates still apply on those dates.');
          if (!bad && !c.repeat) {
            const same = bk.overrides.find((v) => v.date === c.from && !(item && item.type === 'day' && item.id === v.id));
            if (same && c.what === 'open') more.push('This replaces the ' + (same.closed ? 'day off' : 'different hours') + ' already saved for that date.');
            if (c.what === 'open' && bk.time_off.some((t) => t.from <= c.from && t.to >= c.from && !(item && item.type === 'off' && item.id === t.id))) more.push('You also have time off on that date. It stays, so that time remains closed until you remove it from your list.');
            if (c.what === 'open' && changesOf().some((o) => o.type === 'repeat' && o.what === 'off' && !(item && item.id === o.id) && chCovers(o, c.from))) more.push('A repeating block also falls on that date and still closes its hours.');
          }
          also.replaceChildren(...more.map((t) => make('p', 'bk-ch-also', t)));
          if (go.getAttribute('aria-busy') !== 'true') go.firstChild.textContent = rep.i.checked ? 'Save and repeat it' : 'Save this one time';
        }
        // unticking Repeat on one that began a while ago: the one-time date is the next one, not the first
        rep.i.addEventListener('change', () => {
          if (!item || !item.repeat || !item.next) return;
          if (!rep.i.checked && from.value === item.from) from.value = item.next;
          else if (rep.i.checked && from.value === item.next) from.value = item.from;
          if (to.value && to.value <= from.value) to.value = '';
        });
        f.addEventListener('input', refresh);
        f.addEventListener('change', refresh);
        hoursW.addEventListener('click', refresh); // Add hours and Remove
        f.addEventListener('submit', async (ev) => {
          ev.preventDefault(); err.hidden = true;
          const c = read(), bad = wrong(c);
          if (bad) { err.textContent = bad[0]; err.hidden = false; focusEl(bad[1]); return; }
          const send = { what: c.what, from: c.from, to: c.to, repeat: c.repeat, note: cleanLine(note.value, 200) };
          if (c.what === 'open') send.windows = c.windows;
          else if (!c.all_day) { send.start = c.start; send.end = c.end; }
          if (c.repeat) { send.ends_on = c.ends_on; if (chClassic(c)) send.days = c.days; }
          if (item) send.replace = { type: item.type, id: item.id };
          const label = go.firstChild.textContent;
          setBusy(go, true, 'Saving…');
          try {
            const res = await bookCall('/change-save', send);
            m.close({ restore: false });
            const n = arr(res && res.overlaps).length;
            toast(overlapNote(res && res.overlaps, c.repeat ? 'Saved. It repeats.' : 'Saved, one time only.'), n ? 9000 : 0);
            await loadBookings();
            chFocus(opener);
          } catch (e) {
            setBusy(go, false, label);
            if (e.code === 'signed_out') { m.close({ restore: false }); quietSignOut(false); return; }
            err.textContent = e.code === 'not_found' ? 'That change is already gone. Close this and look at your list again.'
              : e.code !== 'input' || e.why === 'too_many' ? bkWords(e)
              : e.why === 'past' ? 'That time has already passed.'
              : e.why === 'nothing' ? 'With that last date it would not happen. Pick a later one, or leave it empty.'
              : e.why === 'too_long_to_repeat' ? 'That is too many days in a row to repeat that often.'
              : 'Check the date and times: times are in quarter hours, and the end comes after the start.';
            err.hidden = false;
          }
        });
        body.append(f);
        refresh();
      }
    });
  }

  // ---- weekly hours (the same editor for the week, a service's own times, and one day in the month view)
  function hoursRow(win) {
    const row = make('div', 'bk-win');
    const a = make('input'); a.type = 'time'; a.step = 900; a.value = win[0]; a.className = 'keeps'; a.setAttribute('aria-label', 'From');
    const b = make('input'); b.type = 'time'; b.step = 900; b.value = win[1] === '24:00' ? '23:45' : win[1]; b.className = 'keeps'; b.setAttribute('aria-label', 'Until');
    const rm = make('button', 'later', 'Remove'); rm.type = 'button';
    rm.addEventListener('click', () => {
      const day = row.parentElement, box = day.closest('.bk-day'); row.remove(); syncDay(day);
      const sw = box.querySelector('.bk-switch');
      if (sw) { weekDirty(true); focusEl(day.children.length ? box.querySelector('.bk-add') : sw); }
    });
    row.append(a, make('span', 'bk-to', 'to'), b, rm);
    return row;
  }
  function syncDay(list) {
    const box = list.closest('.bk-day');
    const sw = box.querySelector('.bk-switch');
    box.querySelector('.bk-closed').hidden = list.children.length > 0;
    box.querySelector('.bk-add').hidden = list.children.length >= 4;
    if (sw) { // two tabs: the switch says whether the day is open; a closed day offers only the switch
      sw.checked = list.children.length > 0;
      if (!sw.checked) box.querySelector('.bk-add').hidden = true;
      box.querySelector('.bk-copy').hidden = !sw.checked;
      if (!sw.checked) closeCopy(box);
    }
    $$('.bk-win', list).forEach((r) => {
      const name = box.dataset.name;
      const [a, b] = $$('input', r);
      a.setAttribute('aria-label', name + ', from');
      b.setAttribute('aria-label', name + ', until');
      const rm = r.querySelector('button');
      rm.setAttribute('aria-label', 'Remove these ' + name + ' hours');
      if (sw) { rm.textContent = '×'; rm.classList.add('bk-ic'); rm.title = 'Remove'; }
    });
  }
  function buildWeek(container, hours, closedWord, days, rich) {
    container.classList.toggle('bk-rich', !!rich);
    container.replaceChildren(...(days || BK_DAYS).map(([k, name]) => {
      const box = make('div', 'bk-day');
      box.dataset.day = k;
      box.dataset.name = name;
      box.append(make('span', 'bk-dayname', name));
      const list = make('div', 'bk-wins');
      (hours[k] || []).forEach((w) => list.append(hoursRow(w)));
      box.append(list, make('span', 'bk-closed', closedWord === 'svc' ? 'Not offered' : 'Closed'));
      const add = make('button', 'later bk-add', 'Add hours'); add.type = 'button';
      add.setAttribute('aria-label', 'Add hours on ' + name);
      add.addEventListener('click', () => { const r = hoursRow(['10:00', '16:00']); list.append(r); syncDay(list); focusEl(r.querySelector('input')); });
      box.append(add);
      if (rich) richDay(container, box, list, add, name);
      syncDay(list);
      return box;
    }));
  }
  // two tabs: a switch for the day (off keeps its times in case it goes back on) and Copy to other days. Nothing saves until Save.
  function richDay(container, box, list, add, name) {
    const lab = make('label', 'bk-swrow');
    const sw = make('input', 'bk-switch'); sw.type = 'checkbox'; sw.setAttribute('role', 'switch');
    sw.setAttribute('aria-label', 'Open on ' + name);
    lab.append(sw, box.querySelector('.bk-dayname'));
    box.prepend(lab);
    let kept = [];
    sw.addEventListener('change', () => {
      if (sw.checked) (kept.length ? kept : [['10:00', '16:00']]).forEach((w) => list.append(hoursRow(w)));
      else { kept = rowsOf(list); list.replaceChildren(); }
      syncDay(list);
      weekDirty(true);
    });
    add.addEventListener('click', () => weekDirty(true));
    add.textContent = '+';
    add.classList.add('bk-ic'); add.title = 'Add hours';
    const copy = make('button', 'later bk-copy bk-ic'); copy.type = 'button'; copy.title = 'Copy to other days';
    copy.append(icon('i-copy', 'bk-copy-i'));
    copy.setAttribute('aria-label', 'Copy ' + name + ' hours to other days');
    copy.setAttribute('aria-expanded', 'false');
    copy.addEventListener('click', () => {
      if (box.querySelector('.bk-copybox')) { closeCopy(box); return; }
      $$('.bk-day', container).forEach(closeCopy);
      openCopy(container, box, copy, name);
    });
    const acts = make('div', 'bk-dayacts');
    acts.append(add, copy);
    box.append(acts);
  }
  const rowsOf = (list) => $$('.bk-win', list).map((r) => $$('input', r).map((i) => i.value));
  function closeCopy(box) {
    const f = box.querySelector('.bk-copybox');
    if (f) f.remove();
    const b = box.querySelector('.bk-copy');
    if (b) b.setAttribute('aria-expanded', 'false');
  }
  function openCopy(container, box, opener, name) {
    const set = make('fieldset', 'bk-copybox');
    set.append(make('legend', null, 'Copy ' + name + '’s hours to'));
    const check = (label) => { const l = make('label', 'dc-check'); const c = make('input'); c.type = 'checkbox'; l.append(c, make('span', null, label)); set.append(l); return c; };
    const all = check('Every other day');
    const picks = BK_DAYS.filter(([k]) => k !== box.dataset.day).map(([k, n]) => { const c = check(n); c.value = k; return c; });
    all.addEventListener('change', () => picks.forEach((c) => { c.checked = all.checked; }));
    picks.forEach((c) => c.addEventListener('change', () => { all.checked = picks.every((x) => x.checked); }));
    const btns = make('div', 'dc-btns');
    const yes = make('button', 'btn small', 'Copy'); yes.type = 'button';
    const no = make('button', 'later', 'Close'); no.type = 'button';
    const shut = () => { closeCopy(box); focusEl(opener); };
    yes.addEventListener('click', () => {
      const chosen = picks.filter((c) => c.checked).map((c) => c.value);
      if (!chosen.length) { focusEl(all); return; }
      const wins = rowsOf(box.querySelector('.bk-wins'));
      const names = [];
      chosen.forEach((k) => {
        const other = container.querySelector('.bk-day[data-day="' + k + '"]');
        const list = other.querySelector('.bk-wins');
        list.replaceChildren(...wins.map((w) => hoursRow(w)));
        syncDay(list);
        names.push(other.dataset.name);
      });
      shut();
      weekDirty(true);
      $('#bk-week-say').textContent = 'Copied to ' + names.join(', ') + '. Tap Save your hours to keep it.';
    });
    no.addEventListener('click', shut);
    set.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); shut(); } });
    btns.append(yes, no);
    set.append(btns);
    box.append(set);
    opener.setAttribute('aria-expanded', 'true');
    focusEl(all);
  }
  function collectWeek(container) {
    const hours = {};
    $$('.bk-day', container).forEach((box) => {
      hours[box.dataset.day] = $$('.bk-win', box).map((r) => $$('input', r).map((i) => i.value))
        .filter((w) => w[0] && w[1]).sort((x, y) => (x[0] < y[0] ? -1 : 1));
    });
    return hours;
  }
  async function onBkHours(ev) {
    ev.preventDefault();
    const err = $('#bk-hours-err');
    err.hidden = true;
    const hours = collectWeek($('#bk-week'));
    const btn = $('#b-bk-hours');
    setBusy(btn, true, 'Saving…');
    try {
      await bookCall('/hours', { hours });
      weekDirty(false);
      toast('Saved. New bookings fit inside these hours.');
      await loadBookings();
    } catch (e) {
      if (e.code === 'signed_out') { quietSignOut(false); return; }
      const day = BK_DAYS.find(([k]) => k === e.field);
      err.textContent = day ? 'Check ' + day[1] + ': each start comes before its end, in quarter hours, without overlapping.' : bkWords(e);
      err.hidden = false;
    } finally { setBusy(btn, false, 'Save your hours'); btn.disabled = bkTwo && !bkWeekDirty; }
  }

  // ---- services
  function svcRow(s) {
    const li = make('li', 'dc' + (s.active ? '' : ' st-off'));
    const head = make('div', 'dc-head');
    head.append(make('span', 'dc-name bk-svc-name', s.name), make('span', 'dc-off', s.price_cents ? '$' + dollars(s.price_cents) : ''));
    li.append(head);
    const bits = [s.minutes + ' minutes', BK_WHERE[s.location] || '', s.package_count > 1 ? s.package_count + ' sessions, booked together' : '',
      s.deposit_cents ? '$' + dollars(s.deposit_cents) + ' deposit' : '', s.active ? 'On' : 'Off, not shown'].filter(Boolean);
    li.append(make('p', 'dc-meta', bits.join(' · ')));
    const more = [s.hours ? 'Only at its own times' : '', s.max_per_day ? 'At most ' + s.max_per_day + ' a day' : '', s.max_per_week ? 'at most ' + s.max_per_week + ' a week' : ''].filter(Boolean);
    if (more.length) li.append(make('p', 'dc-meta', more.join(', ')));
    if (s.description) li.append(make('p', 'dc-meta', s.description));
    const act = make('div', 'o-act');
    const ed = make('button', 'open-btn', 'Change'); ed.type = 'button';
    ed.setAttribute('aria-label', 'Change ' + s.name);
    ed.addEventListener('click', () => openSvc(s, li));
    act.append(ed);
    li.append(act);
    return li;
  }
  function openSvc(s, li) {
    closeBkForms($('#bk-p-services'));
    const key = s ? s.id : 'new';
    const f = make('form', 'dc-form bk-form');
    f.noValidate = true;
    const field = (label, el, opt) => { const l = make('label', 'field-label', label + ' '); l.htmlFor = el.id; if (opt) l.append(make('span', 'opt-tag', opt)); return [l, el]; };
    const inp = (id, type, val, max) => { const i = make('input'); i.id = id + '-' + key; i.type = type; i.value = val; if (max) i.maxLength = max; i.autocomplete = 'off'; return i; };
    const name = inp('in-bks-name', 'text', s ? s.name : '', 80);
    const mins = inp('in-bks-min', 'text', s ? String(s.minutes) : '60', 3); mins.inputMode = 'numeric';
    const price = inp('in-bks-price', 'text', s && s.price_cents ? dollars(s.price_cents) : '', 9); price.inputMode = 'decimal';
    const where = make('select'); where.id = 'in-bks-where-' + key;
    bk.owner.locations.forEach((l) => { const o = make('option', null, BK_WHERE[l]); o.value = l; where.append(o); });
    if (s && bk.owner.locations.includes(s.location)) where.value = s.location;
    const pk = inp('in-bks-pk', 'text', s ? String(s.package_count) : '1', 2); pk.inputMode = 'numeric';
    const desc = make('textarea', 'short'); desc.id = 'in-bks-desc-' + key; desc.maxLength = 600; desc.value = s ? s.description : '';
    const depWrap = make('label', 'dc-check');
    const dep = make('input'); dep.type = 'checkbox'; dep.checked = !!(s && s.deposit_cents); dep.disabled = !bk.owner.payments && !dep.checked;
    depWrap.append(dep, make('span', null, bk.owner.payments ? 'Ask for a deposit to hold the time' : 'Ask for a deposit (needs your Stripe connected; email Taya)'));
    const depAmt = inp('in-bks-dep', 'text', s && s.deposit_cents ? dollars(s.deposit_cents) : '', 9); depAmt.inputMode = 'decimal';
    const depRow = make('div'); depRow.append(...field('Deposit, in dollars', depAmt)); depRow.hidden = !dep.checked;
    dep.addEventListener('change', () => { depRow.hidden = !dep.checked; });
    // its own times (only offer it then), and its own limits
    const ownWrap = make('label', 'dc-check');
    const own = make('input'); own.type = 'checkbox'; own.checked = !!(s && s.hours);
    ownWrap.append(own, make('span', null, 'Only offer it at certain times'));
    const ownWeek = make('div', 'bk-week');
    buildWeek(ownWeek, s && s.hours ? s.hours : bk.owner.hours, 'svc');
    const ownRow = make('div'); ownRow.append(make('p', 'orders-fine', 'People can book it only inside these times, and only when you’re open.'), ownWeek); ownRow.hidden = !own.checked;
    own.addEventListener('change', () => { ownRow.hidden = !own.checked; });
    const mDay = inp('in-bks-mday', 'text', s && s.max_per_day ? String(s.max_per_day) : '', 2); mDay.inputMode = 'numeric'; mDay.placeholder = 'No limit';
    const mWeek = inp('in-bks-mweek', 'text', s && s.max_per_week ? String(s.max_per_week) : '', 3); mWeek.inputMode = 'numeric'; mWeek.placeholder = 'No limit';
    const lims = make('div', 'dc-dates'); const la = make('div'); la.append(...field('Most a day', mDay, '(optional)')); const lb = make('div'); lb.append(...field('Most a week', mWeek, '(optional)')); lims.append(la, lb);
    const onWrap = make('label', 'dc-check');
    const on = make('input'); on.type = 'checkbox'; on.checked = s ? s.active : true;
    onWrap.append(on, make('span', null, 'On, people can book it'));
    const err = make('p', 'err'); err.hidden = true;
    const btns = make('div', 'dc-btns');
    const go = make('button', 'btn small'); go.type = 'submit'; go.append(make('span', null, 'Save the service'));
    const no = make('button', 'later', 'Cancel'); no.type = 'button';
    no.addEventListener('click', () => { f.remove(); focusEl(s ? li.querySelector('.open-btn') : $('#b-bk-svc-new')); });
    btns.append(go, no);
    f.append(make('h4', 'small-h', s ? 'Change ' + s.name : 'A new service'), ...field('Name', name), ...field('Length, in minutes', mins), ...field('Price shown', price, '(optional, in dollars)'),
      ...field('Where', where), ...field('Sessions in a package', pk, '(1 for a single session)'), ...field('A short description', desc, '(optional)'), depWrap, depRow, ownWrap, ownRow, lims, onWrap, err, btns);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      err.hidden = true;
      const pc = toCents(price.value), dc = dep.checked ? toCents(depAmt.value) : 0;
      const m = Math.round(+mins.value), n = Math.round(+pk.value || 1);
      const md = mDay.value.trim() ? +mDay.value.trim() : 0, mw = mWeek.value.trim() ? +mWeek.value.trim() : 0;
      const bad = (msg, el) => { err.textContent = msg; err.hidden = false; focusEl(el); };
      if (!cleanLine(name.value, 80)) return bad('Give it a name.', name);
      if (!(m >= 15 && m <= 480 && m % 5 === 0)) return bad('The length is in minutes, from 15 to 480 (in steps of 5).', mins);
      if (pc === null) return bad('The price is a dollar amount, like 90 or 92.50.', price);
      if (dep.checked && (!dc || dc < 100)) return bad('The deposit is a dollar amount, at least $1.', depAmt);
      if (!(n >= 1 && n <= 12)) return bad('Sessions in a package is 1 to 12.', pk);
      if (!(Number.isInteger(md) && md >= 0 && md <= 50)) return bad('Most a day is a number from 1 to 50, or leave it empty.', mDay);
      if (!(Number.isInteger(mw) && mw >= 0 && mw <= 200)) return bad('Most a week is a number from 1 to 200, or leave it empty.', mWeek);
      const hours = own.checked ? collectWeek(ownWeek) : null;
      if (hours && !BK_DAYS.some(([k]) => hours[k].length)) return bad('Add the times it’s offered, or untick Only offer it at certain times.', own);
      setBusy(go, true, 'Saving…');
      try {
        await bookCall('/service-save', { id: s ? s.id : '', name: cleanLine(name.value, 80), minutes: m, price_cents: pc, deposit_cents: dc, description: cleanText(desc.value, 600),
          location: where.value, package_count: n, active: on.checked, hours, max_per_day: md, max_per_week: mw });
        f.remove();
        toast('Saved.');
        await loadBookings();
        focusEl($('#b-bk-svc-new'), true);
      } catch (e) {
        setBusy(go, false, 'Save the service');
        if (e.code === 'signed_out') { quietSignOut(false); return; }
        err.textContent = e.code === 'input' && e.field === 'hours' ? 'Check its times: each start comes before its end, in quarter hours, without overlapping.' : bkWords(e);
        err.hidden = false;
      }
    });
    if (s) li.append(f); else $('#bk-svcs').append(f);
    focusEl(name);
  }

  // ---- paid add-ons (Oct 15 2026): extras people tick when they book, paid at the session (only when the server says so)
  function addonRow(a, i) {
    const list = bk.addons.list;
    const li = make('li', 'dc' + (a.active ? '' : ' st-off'));
    li.dataset.addon = a.id;
    const head = make('div', 'dc-head');
    head.append(make('span', 'dc-name', a.name), make('span', 'dc-off', a.price_cents ? '$' + dollars(a.price_cents) : 'No charge'));
    li.append(head);
    const names = a.services.map((id) => (bk.services.find((s) => s.id === id) || {}).name).filter(Boolean);
    li.append(make('p', 'dc-meta', [names.length ? 'With ' + names.join(', ') : 'With every service', a.active ? 'On' : 'Off, not shown'].join(' · ')));
    if (a.description) li.append(make('p', 'dc-meta', a.description));
    const act = make('div', 'o-act bk-addon-act');
    const btn = (label, aria, fn, off) => {
      const x = make('button', 'open-btn', label); x.type = 'button'; x.dataset.act = label;
      x.setAttribute('aria-label', aria); x.disabled = !!off;
      x.addEventListener('click', () => fn(x));
      return x;
    };
    act.append(btn('Change', 'Change ' + a.name, () => openAddon(a, li)),
      btn('Up', 'Move ' + a.name + ' up', (x) => moveAddon(a, 'up', x), i === 0),
      btn('Down', 'Move ' + a.name + ' down', (x) => moveAddon(a, 'down', x), i === list.length - 1),
      btn('Remove', 'Remove ' + a.name, (x) => removeAddon(a, x)));
    li.append(act);
    return li;
  }
  async function moveAddon(a, dir, x) {
    setBusy(x, true, 'Moving…');
    try {
      await bookCall('/addon-move', { id: a.id, dir });
      await loadBookings();
      const row = $$('#bk-addons li').find((r) => r.dataset.addon === a.id);
      const same = row && row.querySelector('[data-act="' + (dir === 'up' ? 'Up' : 'Down') + '"]');
      focusEl(same && !same.disabled ? same : row && row.querySelector('[data-act="Change"]'), true);
    } catch (e) {
      setBusy(x, false);
      if (e.code === 'signed_out') { quietSignOut(false); return; }
      toast(bkWords(e));
    }
  }
  async function removeAddon(a, x) {
    // two taps: the first asks, the second removes (bookings already made keep what they picked)
    if (x.dataset.sure !== '1') {
      x.dataset.sure = '1';
      x.classList.add('bk-sure');
      const span = x.querySelector('span') || x;
      span.textContent = 'Yes, remove it';
      x.setAttribute('aria-label', 'Yes, remove ' + a.name);
      return;
    }
    setBusy(x, true, 'Removing…');
    try {
      await bookCall('/addon-remove', { id: a.id });
      toast('Removed. It’s off the booking form. Bookings already made keep it.');
      await loadBookings();
      focusEl($('#b-bk-addon-new'), true);
    } catch (e) {
      setBusy(x, false);
      if (e.code === 'signed_out') { quietSignOut(false); return; }
      toast(bkWords(e));
    }
  }
  function openAddon(a, li) {
    if (!a && bk.addons.list.length >= bk.addons.max) { toast('Twelve add-ons is the most for now. Remove one first.'); return; }
    closeBkForms($('#bk-p-services'));
    const key = a ? a.id : 'new';
    const f = make('form', 'dc-form bk-form');
    f.noValidate = true;
    const field = (label, el, opt) => { const l = make('label', 'field-label', label + ' '); l.htmlFor = el.id; if (opt) l.append(make('span', 'opt-tag', opt)); return [l, el]; };
    const inp = (id, val, max) => { const i = make('input'); i.id = id + '-' + key; i.type = 'text'; i.value = val; i.maxLength = max; i.autocomplete = 'off'; return i; };
    const name = inp('in-bka-name', a ? a.name : '', 60); name.placeholder = 'Like: Hot stones';
    const desc = inp('in-bka-desc', a ? a.description : '', 160); desc.placeholder = 'Like: Warm basalt stones for deeper ease';
    const price = inp('in-bka-price', a && a.price_cents ? dollars(a.price_cents) : '', 7); price.inputMode = 'decimal';
    const fs = make('fieldset', 'bk-daypick');
    fs.append(make('legend', 'field-label', 'Offer it with'));
    const svcBoxes = bk.services.map((s) => {
      const l = make('label', 'dc-check');
      const c = make('input'); c.type = 'checkbox'; c.value = s.id; c.checked = !!(a && a.services.includes(s.id));
      l.append(c, make('span', null, s.name));
      fs.append(l);
      return c;
    });
    fs.append(make('p', 'orders-fine', 'Tick none to offer it with every service.'));
    const onWrap = make('label', 'dc-check');
    const on = make('input'); on.type = 'checkbox'; on.checked = a ? a.active : true;
    onWrap.append(on, make('span', null, 'On, people can add it when they book'));
    const err = make('p', 'err'); err.hidden = true;
    const btns = make('div', 'dc-btns');
    const go = make('button', 'btn small'); go.type = 'submit'; go.append(make('span', null, 'Save the add-on'));
    const no = make('button', 'later', 'Cancel'); no.type = 'button';
    no.addEventListener('click', () => { f.remove(); focusEl(a ? li.querySelector('.open-btn') : $('#b-bk-addon-new')); });
    btns.append(go, no);
    f.append(make('h4', 'small-h', a ? 'Change ' + a.name : 'A new add-on'), ...field('Name', name), ...field('A short description', desc, '(optional)'),
      ...field('Price, in dollars', price, '(paid at the session)'), fs, onWrap, err, btns);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      err.hidden = true;
      const pc = toCents(price.value);
      const bad = (msg, el) => { err.textContent = msg; err.hidden = false; focusEl(el); };
      if (!cleanLine(name.value, 60)) return bad('Give it a name.', name);
      if (pc === null || pc > 50000) return bad('The price is a dollar amount up to $500, like 15 or 12.50.', price);
      setBusy(go, true, 'Saving…');
      try {
        await bookCall('/addon-save', { id: a ? a.id : '', name: cleanLine(name.value, 60), description: cleanLine(desc.value, 160), price_cents: pc, active: on.checked,
          services: svcBoxes.filter((c) => c.checked).map((c) => c.value) });
        f.remove();
        toast(on.checked ? 'Saved. People can add it when they book.' : 'Saved. It’s off, so it isn’t shown.');
        await loadBookings();
        focusEl($('#b-bk-addon-new'), true);
      } catch (e) {
        setBusy(go, false, 'Save the add-on');
        if (e.code === 'signed_out') { quietSignOut(false); return; }
        err.textContent = bkWords(e);
        err.hidden = false;
      }
    });
    if (a) li.append(f); else $('#bk-addons').after(f);
    focusEl(name);
  }

  // ---- questions on the booking form
  function qRow(q, i) {
    const li = make('li', 'dc');
    const head = make('div', 'dc-head');
    head.append(make('span', 'dc-name', q.label), make('span', 'dc-off', q.required ? 'Required' : 'Optional'));
    li.append(head);
    const names = q.services.map((id) => (bk.services.find((s) => s.id === id) || {}).name).filter(Boolean);
    li.append(make('p', 'dc-meta', BK_QTYPE[q.type] + (q.type === 'choice' ? ': ' + q.choices.join(', ') : '') + ' · ' + (names.length ? 'For ' + names.join(', ') : 'Every service')));
    // new client intake: its two switches, in words
    const tags = [q.new_only ? 'New clients only' : '', q.heads ? 'Tell me first' + (q.heads_word ? ' (“' + q.heads_word + '”)' : '') : ''].filter(Boolean);
    if (tags.length) li.append(make('p', 'dc-meta bk-qtags', tags.join(' · ')));
    const act = make('div', 'o-act o-act2');
    const ed = make('button', 'open-btn', 'Change'); ed.type = 'button';
    ed.setAttribute('aria-label', 'Change the question: ' + q.label);
    ed.addEventListener('click', () => openQ(q, i, li));
    const rm = make('button', 'open-btn', 'Remove'); rm.type = 'button';
    rm.setAttribute('aria-label', 'Remove the question: ' + q.label);
    rm.addEventListener('click', () => saveQs(bk.owner.questions.filter((_, k) => k !== i), rm, 'Removed. It’s off the booking form.'));
    act.append(ed, rm);
    li.append(act);
    return li;
  }
  async function saveQs(list, btn, done, errEl) {
    setBusy(btn, true, 'Saving…');
    try {
      const intake = !!(bk && bk.owner.settings.intake);
      await bookCall('/questions-save', { questions: list.map((q) => Object.assign({ id: q.id || '', label: q.label, type: q.type, choices: q.type === 'choice' ? q.choices : [], required: !!q.required, services: q.services },
        intake ? { new_only: !!q.new_only, heads: !!q.heads, heads_word: q.heads ? q.heads_word || '' : '', hint: q.hint || '' } : {})) });
      toast(done);
      closeBkForms($('#bk-p-services'));
      await loadBookings();
      focusEl($('#b-bk-q-new'), true);
      return true;
    } catch (e) {
      setBusy(btn, false);
      if (e.code === 'signed_out') { quietSignOut(false); return false; }
      const msg = e.code === 'input' && e.field === 'choices' ? 'A pick one question needs at least two different choices, one on each line.'
        : e.code === 'input' && e.field === 'label' ? 'Each question needs words, and fits in ' + qLabelMax() + ' letters.' : bkWords(e);
      if (errEl) { errEl.textContent = msg; errEl.hidden = false; } else toast(msg);
      return false;
    }
  }
  // new client intake (only when the server says it's on): 16 questions of up to 200 letters, else 10 of 120
  const qIntake = () => !!(bk && bk.owner.settings.intake);
  const qMax = () => (qIntake() ? 16 : 10);
  const qLabelMax = () => (qIntake() ? 200 : 120);
  // new client intake: the starter questions, added on the server only where they're missing (nothing is overwritten)
  async function addIntake() {
    const btn = $('#b-bk-intake');
    if (!bk || !qIntake()) return;
    setBusy(btn, true, 'Adding…');
    try {
      const r = await bookCall('/intake-starter', {});
      const added = arr(r && r.added).length, skipped = arr(r && r.skipped).length;
      toast(!added ? (skipped ? 'There’s no room for more questions. Remove one first, then try again.' : 'They’re all on your form already.')
        : 'Added ' + plural(added, 'question', 'questions') + '. Your own questions stayed as they were.' + (skipped ? ' ' + plural(skipped, 'question', 'questions') + ' didn’t fit (16 is the most).' : ''), 9000);
      await loadBookings();
      focusEl($('#b-bk-q-new'), true);
    } catch (e) {
      if (e.code === 'signed_out') { quietSignOut(false); return; }
      toast(bkWords(e));
    } finally { setBusy(btn, false, 'Add a new client intake'); }
  }
  function openQ(q, i, li) {
    if (!q && bk.owner.questions.length >= qMax()) { toast(qIntake() ? 'Sixteen questions is the most for now.' : 'Ten questions is the most for now.'); return; }
    closeBkForms($('#bk-p-services'));
    const key = q ? q.id : 'new';
    const f = make('form', 'dc-form bk-form');
    f.noValidate = true;
    const field = (label, el, opt) => { const l = make('label', 'field-label', label + ' '); l.htmlFor = el.id; if (opt) l.append(make('span', 'opt-tag', opt)); return [l, el]; };
    const label = make('input'); label.id = 'in-bkq-label-' + key; label.type = 'text'; label.maxLength = qLabelMax(); label.autocomplete = 'off'; label.value = q ? q.label : '';
    label.placeholder = 'Like: Any injuries or areas to avoid?';
    const type = make('select'); type.id = 'in-bkq-type-' + key;
    Object.keys(BK_QTYPE).forEach((k) => { const o = make('option', null, BK_QTYPE[k]); o.value = k; type.append(o); });
    type.value = q ? q.type : 'text';
    const choices = make('textarea', 'short'); choices.id = 'in-bkq-choices-' + key; choices.value = q ? q.choices.join('\n') : '';
    const chRow = make('div'); chRow.append(...field('The choices', choices, '(one on each line)')); chRow.hidden = type.value !== 'choice';
    type.addEventListener('change', () => { chRow.hidden = type.value !== 'choice'; });
    const reqWrap = make('label', 'dc-check');
    const req = make('input'); req.type = 'checkbox'; req.checked = q ? q.required : false;
    reqWrap.append(req, make('span', null, 'They need to answer it'));
    const fs = make('fieldset', 'bk-daypick');
    fs.append(make('legend', 'field-label', 'Ask it for'));
    const svcBoxes = bk.services.map((s) => {
      const l = make('label', 'dc-check');
      const c = make('input'); c.type = 'checkbox'; c.value = s.id; c.checked = !!(q && q.services.includes(s.id));
      l.append(c, make('span', null, s.name));
      fs.append(l);
      return c;
    });
    fs.append(make('p', 'orders-fine', 'Tick none to ask it for every service.'));
    // new client intake: a line under the question, and the two switches (only when the server says it's on)
    const intake = qIntake();
    const extra = make('div', 'bk-qintake');
    const hint = make('textarea', 'short'); hint.id = 'in-bkq-hint-' + key; hint.maxLength = 400; hint.value = q ? q.hint : '';
    const newWrap = make('label', 'dc-check');
    const newOnly = make('input'); newOnly.type = 'checkbox'; newOnly.id = 'in-bkq-new-' + key; newOnly.checked = !!(q && q.new_only);
    newWrap.append(newOnly, make('span', null, 'New clients only'));
    const newHelp = make('p', 'orders-fine', 'The questions are asked the first time someone books with you, and again if their answers are cleared.');
    const headsWrap = make('label', 'dc-check');
    const heads = make('input'); heads.type = 'checkbox'; heads.id = 'in-bkq-heads-' + key; heads.checked = !!(q && q.heads);
    headsWrap.append(heads, make('span', null, 'Tell me first'));
    const headsHelp = make('p', 'orders-fine', 'A Yes, or anything they write (other than “none”), shows as a Heads up line at the top of the booking and of your email.');
    const word = make('input'); word.id = 'in-bkq-word-' + key; word.type = 'text'; word.maxLength = 40; word.autocomplete = 'off'; word.value = q ? q.heads_word : '';
    word.placeholder = 'Like: pregnant';
    const wordRow = make('div'); wordRow.append(...field('A short word for that line', word, '(optional)')); wordRow.hidden = !heads.checked;
    heads.addEventListener('change', () => { wordRow.hidden = !heads.checked; });
    extra.append(...field('A line under the question', hint, '(optional)'), newWrap, newHelp, headsWrap, headsHelp, wordRow);
    extra.hidden = !intake;
    const err = make('p', 'err'); err.hidden = true;
    const btns = make('div', 'dc-btns');
    const go = make('button', 'btn small'); go.type = 'submit'; go.append(make('span', null, 'Save the question'));
    const no = make('button', 'later', 'Cancel'); no.type = 'button';
    no.addEventListener('click', () => { f.remove(); focusEl(q ? li.querySelector('.open-btn') : $('#b-bk-q-new')); });
    btns.append(go, no);
    f.append(make('h4', 'small-h', q ? 'Change the question' : 'A new question'), ...field('The question', label), ...field('How they answer', type), chRow, reqWrap, fs, extra, err, btns);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      err.hidden = true;
      const text = cleanLine(label.value, qLabelMax());
      if (!text) { err.textContent = 'Write the question.'; err.hidden = false; focusEl(label); return; }
      const ch = choices.value.split('\n').map((c) => cleanLine(c, 60)).filter(Boolean);
      if (type.value === 'choice' && ch.length < 2) { err.textContent = 'Add at least two choices, one on each line.'; err.hidden = false; focusEl(choices); return; }
      const item = { id: q ? q.id : '', label: text, type: type.value, choices: type.value === 'choice' ? ch : [], required: req.checked, services: svcBoxes.filter((c) => c.checked).map((c) => c.value) };
      if (intake) Object.assign(item, { hint: cleanText(hint.value, 400), new_only: newOnly.checked, heads: heads.checked, heads_word: heads.checked ? cleanLine(word.value, 40) : '' });
      const list = bk.owner.questions.slice();
      if (q) list[i] = item; else list.push(item);
      await saveQs(list, go, 'Saved. It’s on the booking form.', err);
    });
    if (q) li.append(f); else $('#bk-qs').after(f);
    focusEl(label);
  }

  // ---- their own calendars
  const CAL_WORDS = {
    gone: 'That address doesn’t answer anymore. It may have been reset: copy the new one from your calendar and connect it again.',
    private: 'That calendar is private at that address. Use the secret iCal address (Google) or a public link (iCloud).',
    timeout: 'Your calendar was slow to answer. It tries again by itself every 15 minutes.',
    unreachable: 'I couldn’t reach your calendar just now. It tries again by itself every 15 minutes.',
    http: 'Your calendar didn’t answer properly just now. It tries again by itself every 15 minutes.',
    too_big: 'That calendar is very big (over 5 MB). A calendar kept just for busy times works best.',
    not_calendar: 'That address didn’t give back a calendar. Check that it’s the iCal (.ics) address.'
  };
  function ago(isoText) {
    const t = Date.parse(isoText), n = Date.parse(bk && bk.owner.now) || Date.now();
    if (!t) return '';
    const m = Math.max(0, Math.round((n - t) / 60000));
    if (m < 1) return 'just now';
    if (m < 60) return plural(m, 'minute', 'minutes') + ' ago';
    const h = Math.round(m / 60);
    if (h < 48) return plural(h, 'hour', 'hours') + ' ago';
    return plural(Math.round(h / 24), 'day', 'days') + ' ago';
  }
  function calRow(c) {
    const li = make('li', 'dc');
    const head = make('div', 'dc-head');
    head.append(make('span', 'dc-name', c.label || c.hint || 'Your calendar'));
    li.append(head);
    if (c.label && c.hint) li.append(make('p', 'dc-meta', c.hint));
    const state = c.error ? CAL_WORDS[c.error] || CAL_WORDS.http : '';
    if (state) li.append(make('p', 'dc-meta bk-cal-err', state + (c.ok_at ? ' The busy times it read ' + ago(c.ok_at) + ' still count.' : '')));
    li.append(make('p', 'dc-meta', c.checked_at ? 'Checked ' + ago(c.checked_at) + (c.error ? '' : ' · ' + plural(c.busy_count, 'busy time', 'busy times') + ' ahead') : 'Not checked yet'));
    const act = make('div', 'o-act o-act2');
    const ck = make('button', 'open-btn', 'Check now'); ck.type = 'button';
    ck.setAttribute('aria-label', 'Check ' + (c.label || c.hint || 'your calendar') + ' now');
    ck.addEventListener('click', async () => {
      setBusy(ck, true, 'Checking…');
      try {
        const r = await bookCall('/calendar-check', { id: c.id });
        const e = r && r.calendar && r.calendar.error;
        toast(e ? CAL_WORDS[e] || CAL_WORDS.http : 'Checked. Busy times are up to date.');
        await loadBookings();
      } catch (e) { setBusy(ck, false); if (e.code === 'signed_out') { quietSignOut(false); return; } toast(bkWords(e)); }
    });
    const rm = make('button', 'open-btn', 'Remove'); rm.type = 'button';
    rm.setAttribute('aria-label', 'Remove ' + (c.label || c.hint || 'this calendar'));
    rm.addEventListener('click', async () => {
      setBusy(rm, true, 'Removing…');
      try { await bookCall('/calendar-remove', { id: c.id }); toast('Removed. Its busy times no longer close anything.'); await loadBookings(); focusEl($('#in-bk-cal-url'), true); } catch (e) {
        setBusy(rm, false); if (e.code === 'signed_out') { quietSignOut(false); return; } toast(bkWords(e));
      }
    });
    act.append(ck, rm);
    li.append(act);
    return li;
  }
  async function onBkCal(ev) {
    ev.preventDefault();
    const err = $('#bk-cal-err');
    err.hidden = true;
    const url = $('#in-bk-cal-url').value.trim();
    if (!url) { err.textContent = 'Paste your calendar’s private address first.'; err.hidden = false; focusEl($('#in-bk-cal-url')); return; }
    const btn = $('#b-bk-cal');
    setBusy(btn, true, 'Connecting…');
    try {
      const r = await bookCall('/calendar-add', { url, label: cleanLine($('#in-bk-cal-label').value, 60) });
      $('#in-bk-cal-url').value = ''; $('#in-bk-cal-label').value = '';
      const c = r && r.calendar;
      toast(c && c.error ? 'Saved. ' + (CAL_WORDS[c.error] || CAL_WORDS.http) : 'Connected. ' + plural(+(c && c.busy_count) || 0, 'busy time', 'busy times') + ' ahead now close for booking.', 9000);
      await loadBookings();
    } catch (e) {
      if (e.code === 'signed_out') { quietSignOut(false); return; }
      const w = { format: 'That doesn’t look like a calendar address. It starts with https:// or webcal://.',
        host: 'That address isn’t from a calendar I know yet (Google, iCloud, Outlook, Proton, Fastmail, Yahoo). Email me and I can add yours.',
        too_many: 'Five calendars is the most for now.', already: 'That calendar is already connected.' };
      err.textContent = e.code === 'input' && w[e.why] ? w[e.why] : bkWords(e);
      err.hidden = false;
      focusEl($('#in-bk-cal-url'));
    } finally { setBusy(btn, false, 'Connect it'); }
  }

  // ---- settings
  const hoursWords = (h, zero) => (!h ? zero : h % 168 === 0 ? plural(h / 168, 'week', 'weeks') : h % 24 === 0 ? plural(h / 24, 'day', 'days') : plural(h, 'hour', 'hours'));
  const SET_OPTS = {
    'in-bk-notice': { key: 'notice_hours', list: [0, 1, 2, 3, 4, 6, 8, 12, 24, 48, 72, 168], word: (v) => (v ? hoursWords(v) + ' ahead' : 'Right up to the start') },
    'in-bk-horizon': { key: 'horizon_days', list: [7, 14, 30, 45, 60, 90, 120, 180], word: (v) => (v % 7 === 0 && v <= 14 ? plural(v / 7, 'week', 'weeks') : v + ' days') + ' ahead' },
    'in-bk-buffer': { key: 'buffer_min', list: [0, 5, 10, 15, 20, 30, 45, 60, 90, 120], word: (v) => (v ? plural(v, 'minute', 'minutes') : 'No break') },
    'in-bk-window': { key: 'cancel_window_hours', list: [0, 1, 2, 4, 12, 24, 48, 72, 168], word: (v) => (v ? hoursWords(v) + ' before' : 'Right up to the start') },
    'in-bk-remind': { key: 'reminder_hours', list: [0, 1, 2, 4, 12, 24, 48], word: (v) => (v ? hoursWords(v) + ' before' : 'No reminder') },
    'in-bk-step': { key: 'slot_step', list: [0, 15, 30, 60], word: (v) => (v ? 'Every ' + plural(v, 'minute', 'minutes') : 'Every 30 minutes (15 for short services)') }
  };
  function fillSettings() {
    const st = bk.owner.settings;
    Object.keys(SET_OPTS).forEach((id) => {
      const o = SET_OPTS[id], sel = $('#' + id), cur = st[o.key] || 0;
      const list = o.list.includes(cur) ? o.list : o.list.concat([cur]).sort((a, b) => a - b);
      sel.replaceChildren(...list.map((v) => { const op = make('option', null, o.word(v)); op.value = String(v); return op; }));
      sel.value = String(cur);
    });
    $('#in-bk-maxday').value = st.max_per_day ? String(st.max_per_day) : '';
    $('#in-bk-maxweek').value = st.max_per_week ? String(st.max_per_week) : '';
    const c = st.card, wrap = $('#bk-card-wrap');
    wrap.hidden = !c;
    if (c) {
      $('#in-bk-card-on').checked = c.on;
      $('#in-bk-card-on').disabled = !c.can && !c.on;
      $('#bk-card-hint').textContent = !c.can && !c.on ? 'Saving a card needs your own Stripe connected first. Email Taya and she’ll set it up with you.' : 'Their card is saved with your Stripe and charged nothing when they book. If they miss it, charge the no-show fee with one tap under Coming up.';
      $('#in-bk-card-first').value = String(c.first);
      $('#in-bk-card-repeat').value = String(c.repeat);
      $('#in-bk-card-policy').value = c.policy;
      $('#in-bk-card-policy').placeholder = c.policy_default;
    }
    // new client intake: how long answers are kept (only when the server says it's on)
    const ik = st.intake;
    $('#bk-intake-set').hidden = !ik;
    if (ik) {
      const sel = $('#in-bk-keep');
      const list = (ik.choices.length ? ik.choices : [30, 60, 90, 180, 365, 730, 1095, 1825]).slice();
      if (!list.includes(ik.keep_days)) list.push(ik.keep_days);
      list.sort((a, b) => a - b);
      sel.replaceChildren(...list.map((v) => { const op = make('option', null, keepWords(v)); op.value = String(v); return op; }));
      sel.value = String(ik.keep_days);
    }
  }
  const keepWords = (d) => (d % 365 === 0 ? plural(d / 365, 'year', 'years') : plural(d, 'day', 'days'));
  async function onBkSet(ev) {
    ev.preventDefault();
    const err = $('#bk-set-err');
    err.hidden = true;
    const body = {};
    Object.keys(SET_OPTS).forEach((id) => { body[SET_OPTS[id].key] = +$('#' + id).value; });
    const md = $('#in-bk-maxday').value.trim(), mw = $('#in-bk-maxweek').value.trim();
    body.max_per_day = md ? +md : 0; body.max_per_week = mw ? +mw : 0;
    if (!(Number.isInteger(body.max_per_day) && body.max_per_day >= 0 && body.max_per_day <= 50)) { err.textContent = 'Most bookings in a day is a number from 1 to 50, or leave it empty.'; err.hidden = false; focusEl($('#in-bk-maxday')); return; }
    if (!(Number.isInteger(body.max_per_week) && body.max_per_week >= 0 && body.max_per_week <= 200)) { err.textContent = 'Most bookings in a week is a number from 1 to 200, or leave it empty.'; err.hidden = false; focusEl($('#in-bk-maxweek')); return; }
    if (!$('#bk-card-wrap').hidden) {
      const pf = $('#in-bk-card-first').value.trim(), pr = $('#in-bk-card-repeat').value.trim();
      const okPct = (v) => /^\d{1,3}$/.test(v) && +v >= 1 && +v <= 100;
      if (!okPct(pf)) { err.textContent = 'The first no-show fee is a percent from 1 to 100.'; err.hidden = false; focusEl($('#in-bk-card-first')); return; }
      if (!okPct(pr)) { err.textContent = 'The fee after that is a percent from 1 to 100.'; err.hidden = false; focusEl($('#in-bk-card-repeat')); return; }
      body.card_on = $('#in-bk-card-on').checked;
      body.noshow_first_pct = +pf; body.noshow_repeat_pct = +pr;
      body.card_policy = cleanText($('#in-bk-card-policy').value, 600);
    }
    if (!$('#bk-intake-set').hidden) body.intake_keep_days = +$('#in-bk-keep').value;
    const btn = $('#b-bk-set');
    setBusy(btn, true, 'Saving…');
    try {
      await bookCall('/settings', body);
      toast('Saved. New bookings follow these settings.');
      await loadBookings();
    } catch (e) {
      if (e.code === 'signed_out') { quietSignOut(false); return; }
      err.textContent = bkWords(e); err.hidden = false;
    } finally { setBusy(btn, false, 'Save settings'); }
  }

  // ---- extras she switches on herself (Oct 16 2026, hub DEPLOY.md section 83)
  // Four rows, each shown only when the server sends its setting: the thank-you and the rebook note (their own
  // settings keys), paid add-ons and the new client intake (settings.switches, only once their migrations are in).
  // One Save for the block. Not here on purpose: the no-show card, receipts, business papers, the brand color.
  const X_KEYS = ['thanks', 'nudge', 'addons', 'intake'];
  const X_NAMES = { thanks: 'the thank-you', nudge: 'the book again note', addons: 'paid add-ons', intake: 'the new client intake' };
  const X_HOURS = [1, 2, 3, 4, 6, 8, 12, 24, 48, 72];
  const X_WEEKS = [2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 26, 52];
  const X_FIELD = { thanks_on: 'in-bk-x-thanks-url', thanks_review_url: 'in-bk-x-thanks-url', thanks_hours: 'in-bk-x-thanks-hours', thanks_note: 'in-bk-x-thanks-note',
    nudge_on: 'in-bk-x-nudge', nudge_weeks: 'in-bk-x-nudge-weeks', nudge_note: 'in-bk-x-nudge-note', addons_on: 'in-bk-x-addons', intake_on: 'in-bk-x-intake' };
  const fillPick = (sel, list, cur, word) => {
    const l = list.includes(cur) ? list : list.concat([cur]).sort((a, b) => a - b);
    sel.replaceChildren(...l.map((v) => { const op = make('option', null, word(v)); op.value = String(v); return op; }));
    sel.value = String(cur);
  };
  function xShown() {
    const st = bk.owner.settings;
    return { thanks: !!st.thanks, nudge: !!st.nudge, addons: st.sw_addons !== null, intake: st.sw_intake !== null };
  }
  function fillExtras() {
    const st = bk.owner.settings, shown = xShown();
    X_KEYS.forEach((k) => { $('#bk-x-' + k).hidden = !shown[k]; });
    $('#f-bk-x').hidden = !X_KEYS.some((k) => shown[k]);
    const t = st.thanks;
    if (t) {
      $('#in-bk-x-thanks').checked = t.on;
      fillPick($('#in-bk-x-thanks-hours'), X_HOURS, t.hours, (v) => plural(v, 'hour', 'hours') + ' after');
      $('#in-bk-x-thanks-url').value = t.url;
      $('#in-bk-x-thanks-note').value = t.note;
      $('#bk-x-thanks-preview').textContent = t.preview;
      $('#bk-x-thanks-more').hidden = !t.on;
    }
    const n = st.nudge;
    if (n) {
      $('#in-bk-x-nudge').checked = n.on;
      // without her booking page address saved the server can't switch it on: say so, and how it gets fixed
      $('#in-bk-x-nudge').disabled = !n.page && !n.on;
      $('#bk-x-nudge-page').hidden = n.page;
      fillPick($('#in-bk-x-nudge-weeks'), X_WEEKS, n.weeks, (v) => plural(v, 'week', 'weeks') + ' after');
      $('#in-bk-x-nudge-note').value = n.note;
      $('#bk-x-nudge-preview').textContent = n.preview;
      $('#bk-x-nudge-more').hidden = !n.on;
    }
    if (shown.addons) $('#in-bk-x-addons').checked = st.sw_addons;
    if (shown.intake) $('#in-bk-x-intake').checked = st.sw_intake;
  }
  async function onBkX(ev) {
    ev.preventDefault();
    if (!bk) return;
    const err = $('#bk-x-err'), done = $('#bk-x-done');
    err.hidden = true; done.textContent = '';
    const shown = xShown(), body = {};
    if (shown.thanks) {
      body.thanks_on = $('#in-bk-x-thanks').checked;
      body.thanks_hours = +$('#in-bk-x-thanks-hours').value;
      body.thanks_review_url = $('#in-bk-x-thanks-url').value.trim().slice(0, 500);
      body.thanks_note = cleanText($('#in-bk-x-thanks-note').value, 300);
      if (body.thanks_on && !body.thanks_review_url) { err.textContent = 'Please add your Google review link first, so the note can include it.'; err.hidden = false; focusEl($('#in-bk-x-thanks-url')); return; }
    }
    if (shown.nudge) {
      body.nudge_on = $('#in-bk-x-nudge').checked;
      body.nudge_weeks = +$('#in-bk-x-nudge-weeks').value;
      body.nudge_note = cleanText($('#in-bk-x-nudge-note').value, 300);
    }
    if (shown.addons) body.addons_on = $('#in-bk-x-addons').checked;
    if (shown.intake) body.intake_on = $('#in-bk-x-intake').checked;
    const btn = $('#b-bk-x');
    setBusy(btn, true, 'Saving…');
    try {
      await bookCall('/settings', body);
      const on = X_KEYS.filter((k) => shown[k] && $('#in-bk-x-' + k).checked).map((k) => X_NAMES[k]);
      const words = on.length ? 'Saved. On now: ' + (on.length > 1 ? on.slice(0, -1).join(', ') + ' and ' + on[on.length - 1] : on[0]) + '.' : 'Saved. All of these are off.';
      await loadBookings();
      if (bk) fillExtras();
      done.textContent = words;
      toast(words);
    } catch (e) {
      if (e.code === 'signed_out') { quietSignOut(false); return; }
      if (e.code === 'input' && e.why === 'no_page_url') {
        // the server's own reason is the line under the switch, with how it gets fixed
        $('#bk-x-nudge-page').hidden = false;
        $('#in-bk-x-nudge').checked = false;
        $('#in-bk-x-nudge').disabled = true;
        $('#bk-x-nudge-more').hidden = true;
        focusEl($('#bk-x-nudge-page'));
        return;
      }
      err.textContent = e.code === 'input' && e.msg ? e.msg : bkWords(e);
      err.hidden = false;
      const f = e.code === 'input' && X_FIELD[e.field] ? $('#' + X_FIELD[e.field]) : null;
      if (f) {
        if (f.closest('.bk-x-more')) f.closest('.bk-x-more').hidden = false;
        focusEl(f);
      }
    } finally { setBusy(btn, false, 'Save extras'); }
  }
  function wireBookings() {
    $('#f-bk-hours').addEventListener('submit', onBkHours);
    // two tabs: typing a time marks the week as not saved, so a reload of the overview leaves it on screen
    $('#bk-week').addEventListener('input', (ev) => { if (bkTwo && ev.target.type === 'time') weekDirty(true); });
    $$('#bk-views .bk-view').forEach((v) => v.addEventListener('click', () => { if (bk) selectTab(v.dataset.view || (v.dataset.shape === 'schedule' ? 'schedule' : 'upcoming'), false, false); }));
    $('#in-bk-find').addEventListener('input', filterBk);
    $('#b-bk-av-back').addEventListener('click', () => { selectTab('availability', false, false); focusEl($('#bk-avs .bk-av-open')); });
    $('#b-bk-av-change').addEventListener('click', (ev) => { if (bk) openChange(ev.currentTarget, {}); });
    document.addEventListener('click', (ev) => { if (!ev.target.closest('.bk-dots, .bk-menu')) closeMenus(); });
    $('#b-bk-book').addEventListener('click', () => { if (!bk || !window.WFSchedule) return; selectTab('schedule', false, false); window.WFSchedule.book(); });
    $('#b-bk-svc-new').addEventListener('click', () => { if (bk) openSvc(null, null); });
    $('#b-bk-addon-new').addEventListener('click', () => { if (bk && bk.addons) openAddon(null, null); });
    $('#b-bk-feed').addEventListener('click', () => copyFeed(false));
    $('#b-bk-feed-new').addEventListener('click', () => copyFeed(true));
    $$('#sec-bookings .bk-tab').forEach((t) => {
      t.addEventListener('click', () => selectTab(tabPick(t.dataset.tab), false, false));
      t.addEventListener('keydown', onTabKey);
    });
    window.addEventListener('hashchange', () => { const h = hashTab(); if (h && bk) selectTab(h, false, true); });
    $('#b-bk-prev').addEventListener('click', () => loadMonth(monthKeyAdd(bkMonth, -1)));
    $('#b-bk-next').addEventListener('click', () => loadMonth(monthKeyAdd(bkMonth, 1)));
    $('#b-bk-change').addEventListener('click', (ev) => { if (bk) openChange(ev.currentTarget, {}); });
    $('#b-bk-q-new').addEventListener('click', () => { if (bk) openQ(null, -1, null); });
    $('#b-bk-intake').addEventListener('click', addIntake);
    $('#f-bk-cal').addEventListener('submit', onBkCal);
    $('#f-bk-set').addEventListener('submit', onBkSet);
    $('#f-bk-x').addEventListener('submit', onBkX);
    ['thanks', 'nudge'].forEach((k) => $('#in-bk-x-' + k).addEventListener('change', () => { $('#bk-x-' + k + '-more').hidden = !$('#in-bk-x-' + k).checked; }));
    X_KEYS.forEach((k) => $('#in-bk-x-' + k).addEventListener('change', () => { $('#bk-x-done').textContent = ''; }));
    $('#in-bk-cl-q').addEventListener('input', onClSearch);
    $('#b-bk-cl-more').addEventListener('click', () => loadClients(true));
    $('#b-bk-cl-csv').addEventListener('click', downloadClients);
    $('#b-bk-cl-add').addEventListener('click', () => openClForm(null, null));
    $('#b-bk-cl-back').addEventListener('click', clBack);
  }

  /* ---- your clients (Oct 15 2026, hub DEPLOY.md section 74) ----
     READ ONLY: no editing, deleting or messaging here. The server groups this owner's bookings by email (any case)
     and sends 50 people a page, the latest visit first. The search box filters what's on screen right away; when
     there are more people on the server than on screen, it also asks the server (a moment after typing stops), so
     nobody is missed. Tap a person to see their bookings under their line.
     Add by hand (Oct 16 2026, hub DEPLOY.md section 80): "Add a client" opens a short form under its button (name,
     email, phone, a note only she sees). People she added carry `added` from the server and get Edit and Remove in
     their detail (Remove asks once more); someone whose email matches a booking stays one line ("Added by you
     too"). The bookings themselves are still read only here.
     Nov 19 2026: two panes. The list on the left, the person you tapped on the right (history, facts, intake notes);
     on a phone the list opens the person as a page of their own, with a Back link. */
  const CL_STALE = 60000;
  let cl = null;             // { people, page, more, total, at } with no search
  let clFound = null;        // the same, for the server's answer to a search { q, ... }
  let clBusy = false;
  let clTimer = 0;
  let clSeq = 0;
  const clOpen = {};        // email -> their bookings, once fetched
  function cleanCl(p) {
    if (!p || typeof p !== 'object' || !str(p.key)) return null;
    const c = { key: str(p.key, 200), name: str(p.name, 120), email: str(p.email, 200), phone: str(p.phone, 40), visits: Math.max(0, +p.visits || 0),
      noshows: Math.max(0, +p.noshows || 0), regular: !!p.regular, first: str(p.first, 20), last: str(p.last, 20), next: str(p.next, 60) };
    // someone she added by hand: what she typed, for Edit, and her note
    if (p.added === true && typeof p.added_id === 'string' && /^[a-z0-9]{15}$/.test(p.added_id)) {
      Object.assign(c, { added: true, both: p.source === 'both', id: p.added_id, aName: str(p.added_name, 120), aEmail: str(p.added_email, 200),
        aPhone: str(p.added_phone, 40), note: str(p.added_note, 500) });
    }
    return c;
  }
  const clQuery = () => cleanLine($('#in-bk-cl-q').value, 80).toLowerCase();
  async function loadClients(more) {
    if (clBusy) return;
    const q = clQuery();
    const searching = !!q && !!cl && cl.more;
    let cur = searching ? clFound : cl;
    if (searching && cur && cur.q !== q) cur = null;
    if (!more && cur && Date.now() - cur.at < CL_STALE) { renderClients(); return; }
    clBusy = true;
    $('#b-bk-cl-more').setAttribute('aria-busy', 'true');
    try {
      const page = more && cur ? cur.page + 1 : 0;
      const d = await bookCall('/clients', searching ? { page, q } : { page });
      const had = new Set(more && cur ? cur.people.map((x) => x.key) : []);
      const people = arr(d.people).slice(0, 50).map(cleanCl).filter((x) => x && !had.has(x.key));
      const next = { q: searching ? q : '', people: (more && cur ? cur.people : []).concat(people), page: +d.page || 0, more: !!d.more, total: +d.total || 0, at: Date.now() };
      if (searching) clFound = next; else cl = next;
      $('#bk-cl-err').hidden = true;
      renderClients();
      // typed before the list came, and there are more on the server: search there too
      if (!searching && q && cl.more) { clearTimeout(clTimer); clTimer = setTimeout(() => loadClients(false), 0); }
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      const e = $('#bk-cl-err');
      e.textContent = words(err);
      e.hidden = false;
    } finally { clBusy = false; $('#b-bk-cl-more').removeAttribute('aria-busy'); }
  }
  function onClSearch() {
    clearTimeout(clTimer);
    renderClients();
    // more people on the server than on screen: ask the server too, once typing stops
    if (clQuery() && cl && cl.more) clTimer = setTimeout(() => loadClients(false), 350);
  }
  function renderClients() {
    if (!cl) return;
    const q = clQuery();
    const server = !!q && cl.more && clFound && clFound.q === q;
    const src = server ? clFound : cl;
    const hit = (p) => !q || p.name.toLowerCase().includes(q) || p.email.includes(q) || (!!p.aName && p.aName.toLowerCase().includes(q));
    const list = src.people.filter(hit);
    $('#bk-cl-list').replaceChildren(...list.map(clRow));
    if (!clSel) clShowDetail(false);
    const none = !list.length;
    $('#bk-cl-empty').hidden = !none;
    $('#bk-cl-empty-text').textContent = cl.total === 0
      ? 'No clients yet. People gather here once they book. Booked by phone or in person? Tap Add a client.'
      : 'No one by that name or email. Check the spelling, or try part of it.';
    $('#bk-cl-count').textContent = q
      ? (none ? '' : plural(list.length, 'person', 'people') + ' found')
      : (cl.total ? plural(cl.total, 'person', 'people') + (cl.people.length < cl.total ? ', ' + cl.people.length + ' shown' : '') : '');
    $('#b-bk-cl-more').hidden = q ? !server || !clFound.more : !cl.more;
    $('#b-bk-cl-csv').hidden = cl.total === 0;
  }
  const visitsWord = (n) => (n ? plural(n, 'visit', 'visits') : 'No visits yet');
  // (Nov 19 2026) two panes: the list, and the person you tapped. On a phone the person opens as a page of their own with a Back link.
  let clSel = '';
  function clRow(p) {
    const li = make('li', 'bk-cl');
    li.dataset.key = p.key;
    const btn = make('button', 'bk-cl-btn');
    btn.type = 'button';
    btn.setAttribute('aria-current', clSel === p.key ? 'true' : 'false');
    const top = make('span', 'bk-cl-top');
    const nm = make('span', 'bk-cl-name', p.name || p.email);
    if (p.regular) nm.append(' ', make('span', 'bk-cl-reg', 'Regular'));
    top.append(nm, make('span', 'bk-cl-n', visitsWord(p.visits)));
    btn.append(top, make('span', 'bk-cl-contact', [p.email, p.phone].filter(Boolean).join(' · ')));
    const bits = [];
    if (p.last) bits.push('Last visit ' + p.last);
    if (p.first && p.first !== p.last) bits.push('First ' + p.first);
    if (p.next) bits.push('Next ' + p.next);
    if (p.noshows) bits.push(plural(p.noshows, 'no-show', 'no-shows'));
    if (p.added) bits.push(p.both ? 'Added by you too' : 'Added by you');
    if (bits.length) btn.append(make('span', 'bk-cl-dates', bits.join(' · ')));
    btn.addEventListener('click', () => selectCl(p, true));
    li.append(btn);
    return li;
  }
  const clPerson = (key) => ((cl && cl.people) || []).concat((clFound && clFound.people) || []).find((x) => x.key === key) || null;
  function clMarkRows() { $$('#bk-cl-list .bk-cl-btn').forEach((b) => { b.setAttribute('aria-current', b.closest('.bk-cl').dataset.key === clSel ? 'true' : 'false'); }); }
  function clShowDetail(on) {
    $('#bk-cl-wrap').classList.toggle('has-detail', on);
    $('#bk-cl-dempty').hidden = on;
    $('#bk-cl-dbody').hidden = !on;
    $('#b-bk-cl-back').hidden = !on;
  }
  function clBack() {
    clSel = '';
    clMarkRows();
    clShowDetail(false);
    $('#bk-cl-dbody').replaceChildren();
    const row = $$('#bk-cl-list .bk-cl-btn')[0];
    focusEl(row || $('#in-bk-cl-q'));
  }
  async function selectCl(p, focus) {
    clSel = p.key;
    clMarkRows();
    clShowDetail(true);
    const box = $('#bk-cl-dbody');
    const st = clOpen[p.key] || (clOpen[p.key] = { shown: true, list: null, more: false });
    if (st.list) { fillClDetail(box, st, p); if (focus) focusEl(box, true); return; }
    // added by hand, no booking with her: nothing to look up
    if (p.added && !p.both) { st.list = []; fillClDetail(box, st, p); if (focus) focusEl(box, true); return; }
    box.replaceChildren(make('p', 'orders-fine', 'Looking up their bookings…'));
    try {
      const d = await bookCall('/client', { email: p.key });
      st.list = arr(d.bookings).slice(0, 200).map((b) => (b && typeof b === 'object' ? { when: str(b.when, 60), service: str(b.service, 100), status: str(b.status, 12), word: str(b.status_word, 30) } : null)).filter(Boolean);
      st.more = !!d.more;
      if (clSel === p.key) { fillClDetail(box, st, p); if (focus) focusEl(box, true); }
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      st.list = null;
      if (clSel === p.key) { box.replaceChildren(make('p', 'err', words(err))); if (p.added) box.append(clActs(p, box)); }
    }
  }
  // what they wrote on the intake questions, from the bookings the portal already holds (upcoming and the last 60 days). For the owner only:
  // it is health-adjacent, so it is never drawn in a Studio view. The server's /client answer carries no answers, so nothing more is fetched.
  function clIntake(p) {
    if (PREVIEW || !bk) return null;
    const rows = bk.upcoming.concat(bk.past).filter((b) => b.email.trim().toLowerCase() === p.key && (b.answers.length || b.client_reason || b.heads || b.answers_cleared));
    rows.sort((x, y) => (x.starts_at < y.starts_at ? 1 : -1));
    return rows;
  }
  function fillClDetail(box, st, p) {
    const kids = [];
    const h = make('h4', 'small-h bk-cl-dh', p.name || p.email);
    if (p.regular) h.append(' ', make('span', 'bk-cl-reg', 'Regular'));
    kids.push(h);
    const facts = make('dl', 'bk-cl-facts');
    const fact = (k, v) => { if (!v) return; const d = make('div'); d.append(make('dt', null, k), make('dd', null, v)); facts.append(d); };
    fact('Email', p.email);
    fact('Phone', p.phone);
    fact('Visits', String(p.visits));
    fact('First visit', p.first);
    fact('Last visit', p.last);
    fact('Next', p.next);
    fact('No-shows', p.noshows ? String(p.noshows) : '');
    fact('Where they came from', p.added ? (p.both ? 'Booked with you, and you added them too' : 'You added them') : 'Booked with you');
    kids.push(facts);
    if (p.added && p.note) kids.push(make('p', 'bk-cl-lbl', 'Your note, only you see it'), make('p', 'bk-cl-note', p.note));
    kids.push(make('h5', 'small-h', 'All their visits'));
    if (!st.list || !st.list.length) kids.push(make('p', 'orders-fine', p.added && !p.both ? 'No bookings with you yet.' : 'No bookings to show.'));
    else {
      const ul = make('ul', 'bk-cl-bks');
      st.list.forEach((b) => {
        const li = make('li', 'bk-cl-bk is-' + (b.status || 'visit'));
        li.append(make('span', 'bk-cl-when', b.when), make('span', 'bk-cl-svc', b.service), make('span', 'bk-cl-st', b.word));
        ul.append(li);
      });
      kids.push(ul);
      if (st.more) kids.push(make('p', 'orders-fine', 'Showing their latest 200 bookings.'));
    }
    const intake = clIntake(p);
    if (intake) {
      kids.push(make('h5', 'small-h', 'Intake notes'), make('p', 'orders-fine', 'Only you see these. They come from their upcoming bookings and the last 60 days.'));
      if (!intake.length) kids.push(make('p', 'orders-fine', 'No intake notes saved for them.'));
      intake.forEach((b) => {
        const sec = make('div', 'bk-cl-intake');
        sec.append(make('p', 'bk-cl-lbl', [b.when, b.service_name].filter(Boolean).join(' · ')));
        if (b.client_reason) sec.append(make('p', 'bk-cl-note', 'Their note: ' + b.client_reason));
        if (b.heads) sec.append(make('p', 'bk-cl-note', 'A heads-up: ' + b.heads));
        if (b.answers.length) {
          const dl = make('dl', 'bk-cl-qa');
          b.answers.forEach((a) => { const d = make('div'); d.append(make('dt', null, a.label), make('dd', null, a.answer || 'No answer')); dl.append(d); });
          sec.append(dl);
        } else if (b.answers_cleared) sec.append(make('p', 'orders-fine', 'Their answers were cleared.'));
        kids.push(sec);
      });
    }
    if (p.added) kids.push(clActs(p, box));
    box.replaceChildren(...kids);
  }

  // ---- add by hand (Oct 16 2026, hub DEPLOY.md section 80)
  const CL_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  // the server says what to fix in its own words (message); otherwise the usual booking words
  const clWords = (e) => e.msg || bkWords(e);
  const clRowEl = (key) => $$('#bk-cl-list .bk-cl').find((x) => x.dataset.key === key);
  // Edit and Remove, in the open line of someone she added
  function clActs(p, box) {
    const act = make('div', 'bk-cl-act');
    const who = p.aName || p.name;
    const ed = make('button', 'open-btn', 'Edit'); ed.type = 'button';
    ed.setAttribute('aria-label', 'Edit ' + who);
    ed.addEventListener('click', () => openClForm(p, box));
    const rm = make('button', 'open-btn', 'Remove'); rm.type = 'button';
    rm.setAttribute('aria-label', 'Remove ' + who);
    rm.addEventListener('click', () => removeCl(p, rm));
    act.append(ed, rm);
    return act;
  }
  // a fresh list after a change (the line that changed shows even if it sits on a later page)
  async function clRefresh(saved) {
    for (let i = 0; clBusy && i < 50; i++) await new Promise((r) => setTimeout(r, 100));
    cl = null; clFound = null;
    Object.keys(clOpen).forEach((k) => { delete clOpen[k]; });
    await loadClients(false);
    if (saved && cl && !cl.people.some((x) => x.key === saved.key)) { cl.people.unshift(saved); renderClients(); }
    const again = clSel && clPerson(clSel);
    if (again) selectCl(again, false); else if (clSel) { clSel = ''; clShowDetail(false); $('#bk-cl-dbody').replaceChildren(); }
  }
  async function removeCl(p, x) {
    // two taps: the first asks, the second removes (their bookings, if any, stay as they are)
    if (x.dataset.sure !== '1') {
      x.dataset.sure = '1';
      x.classList.add('bk-sure');
      x.textContent = 'Yes, remove them';
      x.setAttribute('aria-label', 'Yes, remove ' + (p.aName || p.name));
      return;
    }
    setBusy(x, true, 'Removing…');
    try {
      await bookCall('/people-remove', { id: p.id });
      toast(p.both ? 'Removed your note and details. They stay on the list from their bookings.' : 'Removed from your list.');
      clSel = '';
      clShowDetail(false);
      $('#bk-cl-dbody').replaceChildren();
      await clRefresh(null);
      focusEl($('#b-bk-cl-add'), true);
    } catch (e) {
      setBusy(x, false);
      if (e.code === 'signed_out') { quietSignOut(false); return; }
      toast(clWords(e));
    }
  }
  // the short form: under "Add a client" for someone new, or inside their open line for Edit. One at a time.
  function openClForm(p, box) {
    if (!bk) return;
    const addBtn = $('#b-bk-cl-add');
    const wasAdd = !!$('#bk-cl-add-box .bk-cl-form');
    $$('.bk-cl-form').forEach((f) => f.remove());
    addBtn.setAttribute('aria-expanded', 'false');
    if (!p && wasAdd) return; // a second tap on Add a client closes it
    const key = p ? p.id : 'new';
    const f = make('form', 'dc-form bk-form bk-cl-form');
    f.noValidate = true;
    const field = (label, el, opt) => { const l = make('label', 'field-label', label + ' '); l.htmlFor = el.id; if (opt) l.append(make('span', 'opt-tag', opt)); return [l, el]; };
    const inp = (id, val, max, type) => { const i = make('input'); i.id = id + '-' + key; i.type = type || 'text'; i.value = val; i.maxLength = max; i.autocomplete = 'off'; return i; };
    const name = inp('in-bk-cl-name', p ? p.aName : '', 120);
    const email = inp('in-bk-cl-email', p ? p.aEmail : '', 200, 'email'); email.spellcheck = false; email.setAttribute('autocapitalize', 'off');
    const phone = inp('in-bk-cl-phone', p ? p.aPhone : '', 40, 'tel');
    const note = make('textarea'); note.id = 'in-bk-cl-note-' + key; note.maxLength = 500; note.rows = 3; note.value = p ? p.note : '';
    const err = make('p', 'err'); err.hidden = true; err.setAttribute('aria-live', 'polite');
    const btns = make('div', 'dc-btns');
    const go = make('button', 'btn small'); go.type = 'submit'; go.append(make('span', null, 'Save'));
    const no = make('button', 'later', 'Cancel'); no.type = 'button';
    const back = () => (p ? $('#bk-cl-dbody') : addBtn);
    no.addEventListener('click', () => { f.remove(); addBtn.setAttribute('aria-expanded', 'false'); focusEl(back()); });
    btns.append(go, no);
    f.append(make('h4', 'small-h', p ? 'Edit ' + (p.aName || p.name) : 'Add a client'),
      ...field('Name', name), ...field('Email', email, '(optional)'), ...field('Phone', phone, '(optional)'),
      ...field('A note only you see', note, '(optional)'),
      make('p', 'orders-fine', 'An email or a phone is enough. If the email matches someone who booked, they stay one line, with your note on it.'),
      err, btns);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      [name, email, phone, note].forEach((x) => x.removeAttribute('aria-invalid'));
      err.hidden = true;
      const bad = (msg, el) => { err.textContent = msg; err.hidden = false; if (el) { el.setAttribute('aria-invalid', 'true'); focusEl(el); } };
      const nm = cleanLine(name.value, 200), em = cleanLine(email.value, 300).toLowerCase(), ph = cleanLine(phone.value, 60);
      const digits = ph.replace(/\D/g, '').length;
      if (!nm) return bad('Add their name.', name);
      if (nm.length > 120) return bad('A name can be up to 120 letters.', name);
      if (em && (em.length > 200 || !CL_EMAIL.test(em))) return bad('That email doesn’t look quite right. Check for a little typo?', email);
      if (ph && (ph.length > 40 || !/^[0-9+().\- ]+$/.test(ph) || digits < 7 || digits > 20)) return bad('A phone number needs its digits, like 707 555 0100.', phone);
      if (!em && !ph) return bad('Add an email or a phone, so you can reach them.', email);
      setBusy(go, true, 'Saving…');
      try {
        const body = { name: nm, email: em, phone: ph, note: note.value.slice(0, 500) };
        if (p) body.id = p.id;
        const d = await bookCall(p ? '/people-edit' : '/people-add', body);
        f.remove();
        addBtn.setAttribute('aria-expanded', 'false');
        if (!p) $('#in-bk-cl-q').value = '';
        const saved = cleanCl(d && d.person);
        await clRefresh(saved);
        toast(p ? 'Saved.' : saved && saved.both ? 'Added. Their email matches someone who booked, so your note is on their line.' : 'Added. They’re on your list now.');
        const row = saved && clRowEl(saved.key);
        focusEl(row ? row.querySelector('.bk-cl-btn') : addBtn, true);
      } catch (e) {
        setBusy(go, false);
        if (e.code === 'signed_out') { quietSignOut(false); return; }
        bad(clWords(e), e.field === 'name' ? name : e.field === 'phone' ? phone : e.field === 'note' ? note : e.field === 'email' || e.field === 'contact' ? email : null);
      }
    });
    if (p) box.append(f); else { $('#bk-cl-add-box').append(f); addBtn.setAttribute('aria-expanded', 'true'); }
    focusEl(name);
  }
  async function downloadClients() {
    const btn = $('#b-bk-cl-csv');
    if (DEMO || btn.getAttribute('aria-busy') === 'true') return;
    btn.setAttribute('aria-busy', 'true');
    try {
      const blob = await bookFile('/clients-csv');
      const url = URL.createObjectURL(new Blob([blob], { type: 'text/csv' }));
      const a = make('a');
      a.href = url;
      a.download = 'clients-' + todayISO + '.csv';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      toast(words(err));
    } finally { btn.removeAttribute('aria-busy'); }
  }

  // ---- the calendar link
  async function copyFeed(fresh) {
    const note = $('#bk-feed-note');
    let url = bk && bk.owner.feed_url;
    const btn = fresh ? $('#b-bk-feed-new') : $('#b-bk-feed');
    try {
      if (fresh) { url = safeUrl((await bookCall('/feed-new')).feed_url); if (bk) { bk.owner.feed_url = url; calLinks(); } }
      if (!url) throw fail('server');
      await navigator.clipboard.writeText(url);
      note.textContent = fresh ? 'A new link is copied. The old one stops working, so update it on your phone.' : 'Copied. Paste it into your phone’s calendar as a subscribed calendar.';
    } catch (e) {
      if (e && e.code === 'signed_out') { quietSignOut(false); return; }
      note.textContent = url ? 'Copying didn’t work here. Your link: ' + url : bkWords(e || {});
    }
    focusEl(btn, true);
  }

  /* ---- your shop's products: the Products card (Oct 10 2026) ----
     The owner adds and keeps their own products: photos (shrunk right here to 2000 px before they send, which also
     leaves the camera details behind), name, description, price, sizes or options each with their own count, how
     many they have (every change is a move in the server's stock ledger), one of a kind, made to order, and draft,
     live, or a Pacific day and time it goes live by itself. Only for a client with a shop; never in the preview.
     Everything here talks to the server through prodDoor (below), the card's one way in. */
  const PR_MAX_PHOTOS = 6, PR_SIDE = 2000, PR_MIN_SIDE = 200, PR_MAX_FILE = 40 * MB;
  const PR_FILE_RE = /^\/api\/files\/[a-z0-9_]{1,40}\/[a-z0-9]{15}\/[A-Za-z0-9_.-]{1,120}(\?thumb=\d{1,4}x\d{1,4})?$/;
  // the card's one door to the server: the signed-in key goes in a header (never a web address), JSON or a photo form
  async function prodDoor(path, body) {
    const form = body instanceof FormData;
    if (PREVIEW && (form || !previewReads(SHOP + path))) return stayQuiet(); // a Studio preview only reads
    const headers = { 'X-WF-Session': token };
    if (!form) headers['Content-Type'] = 'application/json';
    let res;
    try {
      res = await fetch(SHOP + path, { method: 'POST', headers, body: form ? body : JSON.stringify(body || {}),
        mode: 'cors', credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
    } catch (e) { throw fail('network'); }
    if (PREVIEW && res.status === 403) return stayQuiet();
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw errorFrom(res.status, data);
    return data;
  }
  const prodApi = {
    list: () => prodDoor('/products', {}),
    save: (b) => prodDoor('/product-save', b),
    photo: (id, blob, name) => { const fd = new FormData(); fd.append('product', id); fd.append('photo', blob, name); return prodDoor('/product-photo', fd); },
    photos: (id, names) => prodDoor('/product-photos', { product: id, photos: names })
  };

  let prods = null;          // { products: [...] } as the server last sent it (cleaned)
  let prEditing = null;      // the product in the editor (null: a new one)
  let prPics = [];           // the editor's photos, in order: { name, src } kept, or { blob, src, ext } new
  let prBusy = false;
  const prFileUrl = (u) => { const s = str(u, 300); if (DEMO && /^(blob:https?:\/\/[^\s"'<>]+|data:image\/[a-z+]+;[^\s"'<>]+)$/.test(s)) return s; return PR_FILE_RE.test(s) ? SERVER + s : ''; };
  const prInt = (v) => (Number.isInteger(v) ? v : null);
  function cleanProduct(p) {
    if (!p || typeof p !== 'object' || !/^[a-z0-9]{15}$/.test(str(p.id))) return null;
    const kind = ['limited', 'one_of_a_kind', 'made_to_order'].includes(p.kind) ? p.kind : 'limited';
    return {
      id: p.id, title: str(p.title, 120), blurb: str(p.blurb, 1000), price_cents: prInt(p.price_cents) || 0, price: str(p.price, 20),
      kind, state: ['draft', 'scheduled', 'live', 'sold_out'].includes(p.state) ? p.state : 'draft',
      drop_at: /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(str(p.drop_at)) ? p.drop_at : '', drop_label: str(p.drop_label, 40),
      option_stock: !!p.option_stock,
      options: arr(p.options).slice(0, 20).map((o) => ({ name: str(o && o.name, 30), stock: prInt(o && o.stock) })).filter((o) => o.name),
      stock: prInt(p.stock), held: prInt(p.held) || 0,
      photos: arr(p.photos).slice(0, 8).map((x) => ({ name: str(x && x.name, 120), src: prFileUrl(x && x.thumb) || prFileUrl(x && x.url) })).filter((x) => x.name && x.src),
      linked: prInt(p.linked_photos) || 0
    };
  }
  async function loadProducts() {
    try {
      const d = await prodApi.list();
      prods = d && d.shop ? { products: arr(d.products).slice(0, 300).map(cleanProduct).filter(Boolean) } : null;
      renderProducts();
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      if (!prods) $('#sec-products').hidden = true;
    }
  }
  function hideProducts() { prods = null; $('#sec-products').hidden = true; }
  const PR_STATE = { draft: 'Draft', live: 'Live', sold_out: 'Sold out' };
  function prStockLine(p) {
    if (p.kind === 'one_of_a_kind') return 'One of a kind';
    if (p.kind === 'made_to_order') return 'Made to order';
    if (p.option_stock && p.options.length) return p.options.map((o) => o.name + ' ' + (o.stock || 0)).join(' · ');
    const n = p.stock || 0;
    return n + ' left' + (p.held ? ', ' + p.held + ' in a checkout' : '');
  }
  function renderProducts() {
    const sec = $('#sec-products');
    if (!prods) { sec.hidden = true; return; }
    sec.hidden = false;
    const editing = !$('#f-pr').hidden;
    $('#prs').hidden = editing;
    $('#prs-empty').hidden = editing || prods.products.length > 0;
    $('#prs').replaceChildren(...prods.products.map(productRow));
  }
  function productRow(p) {
    const li = make('li', 'pr st-' + p.state);
    li.dataset.product = p.id;
    const pic = make('div', 'pr-pic');
    if (p.photos[0]) {
      const img = make('img');
      img.src = p.photos[0].src;
      img.alt = '';
      img.decoding = 'async';
      pic.append(img);
    } else pic.append(icon('i-leaf'));
    const main = make('div', 'pr-main');
    main.append(make('p', 'pr-title', p.title));
    const line = make('p', 'pr-line');
    line.append(make('span', 'pr-price', p.price), make('span', 'pr-stock', prStockLine(p)));
    main.append(line);
    const act = make('div', 'pr-act');
    act.append(make('span', 'pr-status', p.state === 'scheduled' ? 'Goes live ' + p.drop_label : PR_STATE[p.state]));
    const edit = make('button', 'open-btn pr-edit', 'Change');
    edit.type = 'button';
    edit.setAttribute('aria-label', 'Change ' + p.title);
    edit.addEventListener('click', () => openProductForm(p));
    act.append(edit);
    li.append(pic, main, act);
    return li;
  }

  // ---- the editor
  const PR_ERRS = { title: 'pr-title', blurb: 'pr-blurb', price_cents: 'pr-price', options: 'pr-opts', stock: 'pr-stock', drop_at: 'pr-drop', status: 'pr', kind: 'pr', photo: 'pr-photo', photos: 'pr-photo' };
  const PR_INPUTS = { 'pr-title': '#in-pr-title', 'pr-blurb': '#in-pr-blurb', 'pr-price': '#in-pr-price', 'pr-stock': '#in-pr-stock', 'pr-drop': '#in-pr-drop' };
  function prErr(id, text) {
    const p = $('#' + id + '-err');
    p.textContent = text || '';
    p.hidden = !text;
    const input = PR_INPUTS[id] && $(PR_INPUTS[id]);
    if (input) { if (text) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
  }
  const prClearErrs = () => ['pr-title', 'pr-blurb', 'pr-price', 'pr-opts', 'pr-stock', 'pr-drop', 'pr-photo', 'pr'].forEach((id) => prErr(id, ''));
  const prStatus = () => { const r = document.querySelector('input[name="pr-status"]:checked'); return r ? r.value : 'draft'; };
  function prSync() {
    const one = $('#in-pr-one').checked, mto = $('#in-pr-mto').checked;
    const rows = $$('#pr-opts > li');
    $('#pr-opt-block').hidden = one;
    const own = !one && !mto && rows.length > 0;
    $('#pr-own-wrap').hidden = !own;
    const perOpt = own && $('#in-pr-own').checked;
    rows.forEach((li) => { li.querySelector('.pr-opt-count').hidden = !perOpt; li.classList.toggle('no-count', !perOpt); });
    $('#pr-count-block').hidden = one || mto || perOpt;
    $('#pr-drop-block').hidden = prStatus() !== 'scheduled';
  }
  function optionRow(o) {
    const li = make('li', 'pr-opt');
    const n = $$('#pr-opts > li').length + 1;
    const name = make('input', 'pr-opt-name');
    name.type = 'text';
    name.maxLength = 30;
    name.autocomplete = 'off';
    name.placeholder = 'Like: M';
    name.setAttribute('aria-label', 'Size or option ' + n);
    name.value = o ? o.name : '';
    const count = make('input', 'pr-opt-count pr-num');
    count.type = 'text';
    count.inputMode = 'numeric';
    count.maxLength = 5;
    count.autocomplete = 'off';
    count.placeholder = 'How many';
    count.setAttribute('aria-label', 'How many of option ' + n);
    if (o && Number.isInteger(o.stock)) { count.value = String(o.stock); count.dataset.was = String(o.stock); li.dataset.was = o.name; }
    const del = make('button', 'pr-opt-del');
    del.type = 'button';
    del.setAttribute('aria-label', 'Take off option ' + n);
    del.append(icon('i-x'));
    del.addEventListener('click', () => { li.remove(); prSync(); focusEl($('#b-pr-opt-add'), true); });
    li.append(name, count, del);
    return li;
  }
  function renderPrPhotos() {
    const ul = $('#pr-photos');
    ul.replaceChildren(...prPics.map((ph, i) => {
      const li = make('li', 'ph' + (i === 0 ? ' lead' : ''));
      const img = make('img');
      img.src = ph.src;
      img.alt = 'Photo ' + (i + 1) + (i === 0 ? ', the one that leads' : '');
      li.append(img);
      const row = make('div', 'ph-btns');
      const btn = (cls, label, ico, fn, off) => {
        const b = make('button', cls);
        b.type = 'button';
        b.setAttribute('aria-label', label);
        b.append(icon(ico));
        b.disabled = !!off;
        b.addEventListener('click', fn);
        return b;
      };
      row.append(
        btn('ph-left', 'Move photo ' + (i + 1) + ' earlier', 'i-down', () => movePic(i, -1), i === 0),
        btn('ph-right', 'Move photo ' + (i + 1) + ' later', 'i-down', () => movePic(i, 1), i === prPics.length - 1),
        btn('ph-del', 'Take photo ' + (i + 1) + ' off', 'i-x', () => { const gone = prPics.splice(i, 1)[0]; if (gone && gone.blob) URL.revokeObjectURL(gone.src); renderPrPhotos(); focusEl($('#pr-add-photo'), true); })
      );
      li.append(row);
      return li;
    }));
    $('#pr-add-photo').hidden = prPics.length >= PR_MAX_PHOTOS;
  }
  function movePic(i, d) {
    const j = i + d;
    if (j < 0 || j >= prPics.length) return;
    const t = prPics[i]; prPics[i] = prPics[j]; prPics[j] = t;
    renderPrPhotos();
    const b = $$('#pr-photos > li')[j];
    if (b) focusEl(b.querySelector(d < 0 ? (j === 0 ? '.ph-right' : '.ph-left') : (j === prPics.length - 1 ? '.ph-left' : '.ph-right')), true);
    announce('Photo moved to place ' + (j + 1) + '.');
  }
  // a photo from the phone, drawn again at 2000 px at most: WebP where the browser can make it, else JPEG
  const toBlob = (canvas, type, q) => new Promise((res) => { try { canvas.toBlob((b) => res(b), type, q); } catch (e) { res(null); } });
  async function shrinkPhoto(file) {
    let src = null, w = 0, h = 0, url = '';
    try {
      src = await createImageBitmap(file, { imageOrientation: 'from-image' });
      w = src.width; h = src.height;
    } catch (e) {
      url = URL.createObjectURL(file);
      src = await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
      if (src) { w = src.naturalWidth; h = src.naturalHeight; }
    }
    if (!src || !w || !h) { if (url) URL.revokeObjectURL(url); return { error: 'open' }; }
    if (Math.min(w, h) < PR_MIN_SIDE) { if (url) URL.revokeObjectURL(url); return { error: 'small' }; }
    const k = Math.min(1, PR_SIDE / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
    const canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d');
    const draw = (fill) => { ctx.clearRect(0, 0, cw, ch); if (fill) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch); } ctx.imageSmoothingQuality = 'high'; ctx.drawImage(src, 0, 0, cw, ch); };
    draw(false);
    let blob = await toBlob(canvas, 'image/webp', 0.86);
    let ext = 'webp';
    if (!blob || blob.type !== 'image/webp') { draw(true); blob = await toBlob(canvas, 'image/jpeg', 0.86); ext = 'jpg'; }
    if (url) URL.revokeObjectURL(url);
    if (src.close) src.close();
    if (!blob) return { error: 'open' };
    return { blob, ext, src: URL.createObjectURL(blob) };
  }
  async function onPrPhotos() {
    const input = $('#in-pr-photos');
    const files = Array.from(input.files || []);
    input.value = '';
    prErr('pr-photo', '');
    if (!files.length) return;
    const room = PR_MAX_PHOTOS - prPics.length;
    const notes = [];
    if (files.length > room) notes.push('That’s more than 6 in all, so I kept the first ' + plural(Math.max(0, room), 'one', 'ones') + '.');
    $('#pr-progress').hidden = false;
    $('#pr-progress').textContent = 'Getting your photos ready…';
    for (const f of files.slice(0, Math.max(0, room))) {
      if (f.size > PR_MAX_FILE) { notes.push('One of those is too big to open here. Try a smaller copy of it.'); continue; }
      const r = await shrinkPhoto(f);
      if (r.error === 'small') { notes.push('One of those is very small. A photo at least 200 pixels across looks best.'); continue; }
      if (r.error) { notes.push('One of those won’t open here. A JPEG or PNG photo works.'); continue; }
      prPics.push({ blob: r.blob, ext: r.ext, src: r.src });
    }
    $('#pr-progress').hidden = true;
    renderPrPhotos();
    if (notes.length) prErr('pr-photo', notes.join(' '));
  }
  function openProductForm(p) {
    const f = $('#f-pr');
    prEditing = p || null;
    prClearErrs();
    prPics.forEach((x) => { if (x.blob) URL.revokeObjectURL(x.src); });
    prPics = p ? p.photos.map((x) => ({ name: x.name, src: x.src })) : [];
    $('#pr-form-h').textContent = p ? 'Change ' + p.title : 'A new product';
    $('#in-pr-title').value = p ? p.title : '';
    $('#in-pr-blurb').value = p ? p.blurb : '';
    $('#in-pr-price').value = p ? dollars(p.price_cents) : '';
    $('#in-pr-one').checked = !!p && p.kind === 'one_of_a_kind';
    $('#in-pr-mto').checked = !!p && p.kind === 'made_to_order';
    $('#in-pr-own').checked = !p || p.option_stock || !p.options.length;
    $('#pr-opts').replaceChildren();
    if (p) p.options.forEach((o) => $('#pr-opts').append(optionRow(p.option_stock ? o : { name: o.name, stock: null })));
    const st = $('#in-pr-stock');
    st.value = p && p.kind === 'limited' && !p.option_stock && Number.isInteger(p.stock) ? String(p.stock) : '';
    if (st.value) st.dataset.was = st.value; else delete st.dataset.was;
    const status = !p ? 'draft' : p.state === 'scheduled' ? 'scheduled' : p.state === 'draft' ? 'draft' : 'live';
    document.querySelector('input[name="pr-status"][value="' + status + '"]').checked = true;
    $('#in-pr-drop').value = p ? p.drop_at : '';
    $('#pr-progress').hidden = true;
    renderPrPhotos();
    prSync();
    f.hidden = false;
    $('#b-pr-new').hidden = true;
    $('#b-pr-new').setAttribute('aria-expanded', 'true');
    renderProducts();
    $('#sec-products').scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
    focusEl($('#in-pr-title'), true);
  }
  function closeProductForm() {
    $('#f-pr').hidden = true;
    prPics.forEach((x) => { if (x.blob) URL.revokeObjectURL(x.src); });
    prPics = [];
    $('#b-pr-new').hidden = false;
    $('#b-pr-new').setAttribute('aria-expanded', 'false');
    renderProducts();
  }
  function keepProduct(p) {
    const i = prods.products.findIndex((x) => x.id === p.id);
    if (i >= 0) prods.products[i] = p; else prods.products.push(p);
  }
  async function onProductSave(ev) {
    ev.preventDefault();
    const btn = $('#b-pr-save');
    if (btn.disabled || prBusy) return;
    prClearErrs();
    const one = $('#in-pr-one').checked, mto = $('#in-pr-mto').checked;
    const kind = one ? 'one_of_a_kind' : mto ? 'made_to_order' : 'limited';
    const title = cleanLine($('#in-pr-title').value, 200);
    if (!title) { prErr('pr-title', 'A name for it, like Owl sticker.'); focusEl($('#in-pr-title')); return; }
    const price = toCents($('#in-pr-price').value);
    if (!price || price < 50) { prErr('pr-price', 'A price in dollars, like 28 or 6.50.'); focusEl($('#in-pr-price')); return; }
    const b = { title, blurb: cleanText($('#in-pr-blurb').value, 1200), price_cents: price, kind, status: prStatus() };
    if (prEditing) b.id = prEditing.id;
    const rows = one ? [] : $$('#pr-opts > li');
    const perOpt = kind === 'limited' && rows.length > 0 && $('#in-pr-own').checked;
    const count = (v) => { const s = String(v || '').trim(); return /^\d{1,5}$/.test(s) ? +s : null; };
    b.options = [];
    for (const li of rows) {
      const name = cleanLine(li.querySelector('.pr-opt-name').value, 40);
      if (!name) continue;
      const o = { name };
      if (perOpt) {
        const c = count(li.querySelector('.pr-opt-count').value);
        if (c === null) { prErr('pr-opts', 'How many of ' + name + ' you have, as a number (0 is fine).'); focusEl(li.querySelector('.pr-opt-count')); return; }
        o.stock = c;
        const was = li.querySelector('.pr-opt-count').dataset.was;
        if (was !== undefined && li.dataset.was === name) o.was = +was;
      }
      b.options.push(o);
    }
    if (kind === 'limited' && b.options.length) b.option_stock = perOpt;
    if (kind === 'limited' && !perOpt) {
      const raw = $('#in-pr-stock').value.trim();
      const c = count(raw);
      if (c === null && (raw || !prEditing)) { prErr('pr-stock', 'How many you have, as a number (0 is fine).'); focusEl($('#in-pr-stock')); return; }
      if (c !== null) { b.stock = c; if ($('#in-pr-stock').dataset.was !== undefined) b.stock_was = +$('#in-pr-stock').dataset.was; }
    }
    if (b.status === 'scheduled') {
      b.drop_at = $('#in-pr-drop').value || '';
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(b.drop_at)) { prErr('pr-drop', 'Pick a day and a time for it to go live.'); focusEl($('#in-pr-drop')); return; }
    }
    prBusy = true;
    setBusy(btn, true, 'Saving…');
    busy++;
    const progress = $('#pr-progress');
    let saved = null;
    try {
      const r = await prodApi.save(b);
      saved = cleanProduct(r && r.product);
      if (!saved) throw fail('server');
      prEditing = saved;
      keepProduct(saved);
      // then the photos: each new one sends on its own, and the order (and any taken off) is saved last
      const fresh = prPics.filter((x) => x.blob);
      let have = saved.photos.map((x) => x.name);
      for (let i = 0; i < prPics.length; i++) {
        const ph = prPics[i];
        if (!ph.blob) continue;
        progress.hidden = false;
        progress.textContent = 'Sending photo ' + (fresh.indexOf(ph) + 1) + ' of ' + fresh.length + '…';
        const r2 = await prodApi.photo(saved.id, ph.blob, 'photo.' + ph.ext);
        const name = r2 && r2.photo && str(r2.photo.name, 120);
        if (!name) throw fail('server');
        URL.revokeObjectURL(ph.src);
        prPics[i] = { name, src: prFileUrl(r2.photo.thumb) || prFileUrl(r2.photo.url) };
        saved = cleanProduct(r2.product) || saved;
        have = saved.photos.map((x) => x.name);
      }
      const want = prPics.map((x) => x.name);
      if (want.join('/') !== have.join('/')) {
        const r3 = await prodApi.photos(saved.id, want);
        saved = cleanProduct(r3 && r3.product) || saved;
      }
      keepProduct(saved);
      progress.hidden = true;
      closeProductForm();
      const row = $('#prs').querySelector('[data-product="' + saved.id + '"]');
      if (row) focusEl(row.querySelector('.pr-edit'), true);
      toast(saved.state === 'live' ? 'Saved. ' + saved.title + ' is on your site.' : saved.state === 'sold_out' ? 'Saved. ' + saved.title + ' shows as sold out.'
        : saved.state === 'scheduled' ? 'Saved. ' + saved.title + ' goes live ' + saved.drop_label + '.' : 'Saved. ' + saved.title + ' is a draft for now.');
    } catch (err) {
      progress.hidden = true;
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      if (saved) $('#pr-form-h').textContent = 'Change ' + saved.title;
      if (err.code === 'input' && err.msg) {
        const id = PR_ERRS[err.field] || 'pr';
        prErr(id, (saved && id === 'pr-photo' ? 'Saved, all but a photo. ' : '') + err.msg);
        if (PR_INPUTS[id]) focusEl($(PR_INPUTS[id]));
      } else prErr('pr', (saved ? 'Saved, but not every photo made it. ' : '') + words(err));
    } finally { prBusy = false; setBusy(btn, false); busy = Math.max(0, busy - 1); }
  }
  function wireProducts() {
    $('#b-pr-new').addEventListener('click', () => openProductForm(null));
    $('#b-pr-cancel').addEventListener('click', () => { const id = prEditing && prEditing.id; closeProductForm(); const row = id && $('#prs').querySelector('[data-product="' + id + '"]'); focusEl(row ? row.querySelector('.pr-edit') : $('#b-pr-new')); });
    $('#f-pr').addEventListener('submit', onProductSave);
    $('#in-pr-photos').addEventListener('change', onPrPhotos);
    $('#b-pr-opt-add').addEventListener('click', () => { const li = optionRow(null); $('#pr-opts').append(li); prSync(); focusEl(li.querySelector('.pr-opt-name')); });
    $('#in-pr-one').addEventListener('change', () => { if ($('#in-pr-one').checked) $('#in-pr-mto').checked = false; prSync(); });
    $('#in-pr-mto').addEventListener('change', () => { if ($('#in-pr-mto').checked) $('#in-pr-one').checked = false; prSync(); });
    $('#in-pr-own').addEventListener('change', prSync);
    $$('input[name="pr-status"]').forEach((r) => r.addEventListener('change', prSync));
  }

  /* ---- payments ---- */
  function renderPay() {
    const c = me.client;
    const sec = $('#sec-pay');
    const pays = me.pay;
    // a free or trade site with nothing to pay: say so, no amounts and no buttons (add 33)
    if (!pays.length && c.no_charge) {
      sec.hidden = false;
      const row = make('div', 'payrow st-later');
      row.id = 'pay-nocharge';
      row.append(make('span', 'p-name', 'No charge'), make('span', 'p-sub', 'Your site is free, so there is nothing to pay. If that ever changes I will tell you first.'));
      $('#pays').replaceChildren(row);
      const fine = $('#pay-fine');
      if (fine) fine.hidden = true;
      return;
    }
    const fine0 = $('#pay-fine');
    if (fine0) fine0.hidden = false;
    if (!pays.length) { sec.hidden = true; return; }
    sec.hidden = false;
    const t = taps.mine();
    const settle = shortDate(stageDate('settling_in'));
    // (ADD 65) the estimates the timeline shows, from the same server day as Coming up: launch, and launch + the settling window
    const estDay = (key) => { const st = arr(me.timeline && me.timeline.steps).find((x) => x.key === key); return st && st.state !== 'done' ? shortDate(str(st.est, 10)) : ''; };
    const launchAbout = estDay('launch'), settleAbout = estDay('settling_in');
    $('#pays').replaceChildren(...pays.map((p) => {
      const tapped = p.state === 'due' && !!t[p.key];
      const div = make('div', 'payrow st-' + (tapped ? 'tapped' : p.state));
      div.id = 'pay-' + p.key;
      let name, sub, amt, payLabel, thanks = PAY_THANKS;
      const starts = p.starts_on ? shortDate(p.starts_on) : '';
      const startsPast = !!p.starts_on && isPast(p.starts_on); // Nov 18 2026: the date always shows, even once it has passed
      if (p.key === 'deposit') { name = 'Deposit'; sub = 'Half the build. It holds your spot.'; amt = money(p.amount); payLabel = 'Pay the deposit'; }
      else if (p.key === 'balance') { name = 'Second half'; sub = 'The other half of the build, due at launch.'; amt = money(p.amount); payLabel = 'Pay the second half'; }
      else {
        name = 'Web Faery subscription';
        amt = money(p.amount) + (p.period === 'year' ? ' a year' : ' a month');
        sub = CARE_SAY[c.build] || 'Hosting, your web address, backups, and your changes as I follow your socials or whenever you email me.';
        payLabel = 'Start my subscription';
        thanks = 'Set up? Thank you! It shows here once it’s running. No need to do it again.';
      }
      if (c.founding && p.key !== 'care') sub += ' Founding price.';
      div.append(make('span', 'p-name', name), make('span', 'p-amt', p.amount ? amt : ''), make('span', 'p-sub', sub));
      // the start date stands on its own line (Nov 11 2026), not tucked into the paragraph
      if (p.key === 'care' && p.state === 'due' && starts) {
        const st0 = make('span', 'p-start');
        st0.append(icon('i-mushroom', 'p-start-i'), make('span', 'p-start-l', startsPast ? 'Was set to start' : 'Starts'), make('span', 'p-start-d', starts));
        div.append(st0);
      }
      const st = make('div', 'p-state');
      if (p.key === 'care' && !me.care_stopped_on && me.care_autostart_on) {
        // their care starts by itself from the bank account they saved at the deposit
        div.classList.add('st-autostart');
        const s = make('span', 'p-paid');
        s.append(icon('i-check'), make('span', null, careStartsLine()));
        st.append(s);
      } else if (p.key === 'care' && me.care_stopped_on) {
        // they stopped it (Nov 18 2026): nothing more is taken, no pay button, no cancel button
        div.classList.add('st-stopped');
        const s = make('span', 'p-paid');
        s.append(icon('i-check'), make('span', null, 'Stopped, nothing more will be taken'));
        st.append(s);
      } else if (p.state === 'paid') {
        const s = make('span', 'p-paid');
        s.append(icon('i-check'), make('span', null, 'Paid' + (p.paid_on ? ' ' + shortDate(p.paid_on) : '')));
        st.append(s);
      } else if (p.state === 'active') {
        const s = make('span', 'p-paid');
        s.append(icon('i-check'), make('span', null, 'Active' + (p.paid_on ? ' since ' + shortDate(p.paid_on) : '')));
        st.append(s);
        // Stripe's own next charge (it comes from Stripe, so it matches what Stripe will bill)
        if (p.next_on && !isPast(p.next_on)) st.append(make('span', 'p-later', 'Next payment ' + shortDate(p.next_on) + (p.next_amount ? ', ' + money(p.next_amount) : '')));
        const canManage = (me.care_manage_live && typeof api.careManage === 'function') || !!me.care_manage_url;
        if (me.care_trouble) {
          const tr = make('p', 'p-trouble');
          tr.setAttribute('role', 'status');
          tr.textContent = canManage ? 'Your last payment didn’t go through. You can update your card below.'
            : 'Your last payment didn’t go through. Email me and I’ll send you a link to update your card.';
          st.append(tr);
          div.classList.add('has-trouble');
        }
        if (me.care_manage_live && typeof api.careManage === 'function') st.append(manageButton());
        else if (me.care_manage_url) st.append(outLink(me.care_manage_url, 'Update your card or subscription', 'later', 'your Stripe subscription page'));
      } else if (p.key === 'deposit' && p.state === 'due' && me.care_deposit_live && typeof api.careAgreement === 'function' && typeof api.careDeposit === 'function') {
        // (Nov 18 2026) a NEW client with the care auto-start on: the agreement words first, then Stripe
        st.append(agreementControl());
      } else if (p.state === 'due' && p.url && tapped) {
        // they already tapped it: a thank-you, and only a small way to pay again
        const s = make('p', 'p-thanks');
        s.append(icon('i-check'), make('span', null, thanks));
        st.append(s, outLink(p.url, p.key === 'care' ? 'Open it again' : 'Pay again', 'later', 'Stripe so you can pay', p.key));
      } else if (p.state === 'due' && p.url) {
        st.append(outLink(p.url, payLabel, 'btn', 'Stripe so you can pay', p.key));
      } else if (p.state === 'due') {
        st.append(make('span', 'p-later', 'I’ll send the link soon'));
      } else {
        let later = 'I’ll send the link soon';
        if (p.key === 'deposit' && !me.things.agreement) later = 'After you sign our agreement';
        if (p.key === 'balance') later = 'Due at launch' + (launchAbout ? ', about ' + launchAbout : '');
        if (p.key === 'care') later = starts ? (startsPast ? 'Was set to start ' : 'Starts ') + starts : 'Starts after settling in' + (settle || settleAbout ? ', about ' + (settle || settleAbout) : '');
        st.append(make('span', 'p-later', later));
      }
      if (p.key === 'care' && !me.care_stopped_on && me.care_cancel_live && typeof api.careCancel === 'function' && p.state !== 'paid') st.append(cancelControl());
      div.append(st);
      return div;
    }));
  }

  // care auto-start (Nov 18 2026): "December 15, 2026" and the line the Web Faery page and the Payments row both say
  const longDate = (s) => { const q = dayParts(s); return q && q.m >= 1 && q.m <= 12 ? BK_MONTHS[q.m - 1] + ' ' + q.d + ', ' + q.y : ''; };
  const careStartsLine = () => 'Care starts on ' + longDate(me.care_autostart_on) + ', from your bank account' + (me.care_bank_last4 ? ' ending ' + me.care_bank_last4 : '') + '.';
  // "Pay the deposit" for a client with the auto-start on: the server's own agreement words, an I agree, then Stripe. Nothing is
  // charged until they agree and finish at Stripe; the words are never written in this file.
  function agreementControl() {
    const box = make('div', 'p-agree');
    const ask = make('button', 'btn', 'Pay the deposit');
    ask.type = 'button';
    box.append(ask);
    ask.addEventListener('click', async () => {
      if (ask.getAttribute('aria-busy') === 'true') return;
      ask.setAttribute('aria-busy', 'true');
      let a = null;
      try { a = await api.careAgreement(); } catch (err) {
        ask.removeAttribute('aria-busy');
        if (err.code === 'signed_out') { quietSignOut(true); return; }
        if (err.status === 404 || err.status === 503) { me.care_deposit_live = false; renderPay(); return; } // not offered to them: back to the usual button
        toast(err.status === 429 ? 'That’s a few taps in a row. Give it a minute and try again.' : 'That didn’t load just now. Try again in a few minutes, or email me at ' + TAYA + '.');
        return;
      }
      ask.removeAttribute('aria-busy');
      const text = str(a && a.text, 4000).trim();
      if (!a || a.ok !== true || !text) { me.care_deposit_live = false; renderPay(); return; }
      const h = make('h4', 'small-h', 'Before the deposit');
      h.tabIndex = -1;
      const words = make('div', 'p-agree-words');
      text.split(/\n{2,}/).forEach((para) => words.append(make('p', null, para.trim())));
      const label = make('label', 'p-agree-ok');
      const cb = make('input'); cb.type = 'checkbox'; cb.id = 'in-care-agree';
      label.append(cb, make('span', null, 'I agree'));
      const go = make('button', 'btn', 'Continue to Stripe'); go.type = 'button'; go.disabled = true;
      const no = make('button', 'later', 'Not now'); no.type = 'button';
      const btns = make('div', 'p-agree-btns'); btns.append(go, no);
      cb.addEventListener('change', () => { go.disabled = !cb.checked; });
      no.addEventListener('click', () => box.replaceChildren(ask));
      go.addEventListener('click', async () => {
        if (!cb.checked || go.getAttribute('aria-busy') === 'true') return;
        go.setAttribute('aria-busy', 'true');
        try {
          const d = await api.careDeposit();
          if (DEMO) { me.care_autostart_on = /^\d{4}-\d{2}-\d{2}$/.test(str(a.start_on, 10)) ? str(a.start_on, 10) : me.care_autostart_on; toast('Preview: this is where Stripe opens.'); renderPay(); renderNotes(); return; }
          const url = d && /^https:\/\/checkout\.stripe\.com\//.test(str(d.url, 1200)) ? str(d.url, 1200) : '';
          if (!url) throw fail('server', 502);
          window.location.href = url;
        } catch (err) {
          go.removeAttribute('aria-busy');
          if (err.code === 'signed_out') { quietSignOut(true); return; }
          if (err.status === 404 || err.status === 503) { me.care_deposit_live = false; renderPay(); return; }
          toast(err.status === 429 ? 'That’s a few taps in a row. Give it a minute and try again.' : 'That didn’t go through just now, and nothing was charged. Try again in a few minutes, or email me at ' + TAYA + '.');
        }
      });
      box.replaceChildren(h, words, label, btns);
      focusEl(h);
    });
    return box;
  }
  // "Cancel my subscription" (Nov 18 2026): one gentle confirm, then the server stops it right away. Hidden until the
  // server says it can (care_cancel_live), so nothing is live before the route exists.
  function cancelControl() {
    const box = make('div', 'p-cancel');
    const ask = make('button', 'later p-cancel-b', 'Cancel my subscription');
    ask.type = 'button';
    box.append(ask);
    ask.addEventListener('click', () => {
      const q = make('p', 'p-cancel-q', 'Stop your subscription? Nothing more will be taken.');
      q.setAttribute('role', 'status');
      const yes = make('button', 'later p-cancel-yes', 'Yes, stop it');
      const no = make('button', 'later p-cancel-no', 'Keep it');
      yes.type = no.type = 'button';
      no.addEventListener('click', () => box.replaceChildren(ask));
      yes.addEventListener('click', async () => {
        if (yes.getAttribute('aria-busy') === 'true') return;
        yes.setAttribute('aria-busy', 'true');
        try {
          const d = await api.careCancel();
          if (!d || d.stopped !== true) throw fail('server', 502);
          me.care_stopped_on = /^\d{4}-\d{2}-\d{2}$/.test(str(d.stopped_on, 10)) ? str(d.stopped_on, 10) : new Date().toISOString().slice(0, 10); // shown at once; the next portal read says it too
          renderPay();
        } catch (err) {
          if (err.code === 'signed_out') { quietSignOut(true); return; }
          if (err.status === 404 || err.status === 503) { me.care_cancel_live = false; renderPay(); return; } // no plan to stop, or the server isn't ready: no button
          toast(err.status === 429 ? 'That’s a few taps in a row. Give it a minute and try again.' : err.status === 502 || err.status === 500 ? 'That didn’t go through just now, and nothing was changed. Try again in a few minutes, or email me at ' + TAYA + '.' : words(err));
        } finally { yes.removeAttribute('aria-busy'); }
      });
      box.replaceChildren(q, yes, no);
      yes.focus();
    });
    return box;
  }

  // "Update your card or subscription" through the server (Oct 16 2026): each tap asks for a fresh Stripe billing
  // portal link for their own subscription. A tab is opened during the tap (so phones allow it) and sent there once
  // the link arrives. If the server can't make one, Taya's saved link (care_manage_url) still works when she set one.
  function manageButton() {
    const b = make('button', 'later p-manage');
    b.type = 'button';
    const label = me && me.manage_sub ? 'Manage your subscription' : 'Update your card or subscription'; // (add 34) the new wording waits for Settings
    b.append(make('span', null, label), icon('i-out'));
    b.setAttribute('aria-label', label + ' (opens your Stripe subscription page in a new tab)');
    b.addEventListener('click', () => openManage(b));
    return b;
  }
  async function openManage(btn) {
    if (btn.getAttribute('aria-busy') === 'true') return;
    let win = null;
    try { win = window.open('', '_blank'); } catch (e) { win = null; }
    if (win) { try { win.opener = null; win.document.title = 'Opening…'; win.document.body.textContent = 'Opening your Stripe subscription page…'; } catch (e) { /* fine */ } }
    btn.setAttribute('aria-busy', 'true');
    try {
      const d = await api.careManage();
      const url = d && /^https:\/\/billing\.stripe\.com\//.test(str(d.url)) ? safeUrl(d.url) : '';
      if (!url) throw fail('server', 502);
      if (win && !win.closed) win.location.href = url;
      else window.location.href = url;
    } catch (err) {
      if (err.code === 'signed_out') { if (win) win.close(); quietSignOut(true); return; }
      const saved = me && me.care_manage_url;
      if (saved && win && !win.closed) { win.location.href = saved; return; }
      if (win) win.close();
      if (saved) { window.location.href = saved; return; }
      toast(err.status === 502 ? 'Stripe didn’t answer just now. Try again in a few minutes, or email me at ' + TAYA + '.' : words(err));
    } finally { btn.removeAttribute('aria-busy'); }
  }

  /* ---- ask for a change ---- */
  function renderChange() {
    const c = me.client;
    const sec = $('#sec-change');
    const ci = stageIndex(me.timeline.current);
    const hasCare = c.care === 'monthly' || c.care === 'yearly';
    if (me.care.can_ask) {
      sec.hidden = false;
      $('#change-care').hidden = false;
      $('#change-email').hidden = true;
      // words kept from before a quiet sign-out
      if (!$('#in-what').value && drafts.get('change')) { $('#in-what').value = drafts.get('change'); whatCount(); }
      if (!$('#in-where').value && drafts.get('change-where')) $('#in-where').value = drafts.get('change-where');
      renderAsks();
      return;
    }
    $('#change-care').hidden = true;
    if (ci >= 5 && !hasCare) {
      sec.hidden = false;
      $('#change-email').hidden = false;
      const settle = shortDate(stageDate('settling_in'));
      $('#change-email-text').textContent = me.timeline.current === 'settling_in'
        ? 'Settling-in tweaks are on me' + (settle ? ' until ' + settle : '') + '. Send me one email with everything you’d like changed.'
        : 'Want a change? Send me one email with everything in it, and I’ll reply with a price before I start. Anything broken, or anything I got wrong, is always fixed free.';
      return;
    }
    sec.hidden = true;
  }

  function renderAsks() {
    const reqs = me.care.requests;
    $('#asks-wrap').hidden = !reqs.length;
    $('#asks').replaceChildren(...reqs.map((r) => {
      const li = make('li');
      li.append(make('p', 'a-what', r.what));
      const meta = make('div', 'a-meta');
      meta.append(make('span', 'pill ' + r.status, ASK_STATUS[r.status]));
      if (r.created) meta.append(make('span', 'a-date', shortDate(r.created)));
      if (r.where_on_site) meta.append(make('span', 'a-where', r.where_on_site));
      li.append(meta);
      if (r.taya_reply) {
        const rep = make('div', 'a-reply');
        const img = make('img');
        img.src = 'taya.jpg';
        img.alt = '';
        img.width = 28;
        img.height = 28;
        const p = make('p');
        p.append(make('span', 'sr-only', 'Taya replied: '), r.taya_reply);
        rep.append(img, p);
        li.append(rep);
      }
      return li;
    }));
  }

  function whatCount() {
    const n = $('#in-what').value.length;
    const c = $('#what-count');
    c.textContent = n > WHAT_MAX - 400 ? (WHAT_MAX - n) + ' characters left' : '';
    c.classList.toggle('near', n > WHAT_MAX - 150);
  }

  function renderPics() {
    $('#pic-list').replaceChildren(...pics.map((f, i) => {
      const li = make('li');
      const b = make('button');
      b.type = 'button';
      b.setAttribute('aria-label', 'Take out ' + f.name);
      b.append(icon('i-x'));
      b.addEventListener('click', () => { pics.splice(i, 1); renderPics(); $('#in-pics').focus(); });
      li.append(make('span', null, f.name), b);
      return li;
    }));
    const pick = $('#f-change .pick span');
    pick.textContent = pics.length ? (pics.length >= CHANGE_FILES ? 'That’s 3, the most' : 'Add another') : 'Choose pictures';
    $('#in-pics').disabled = pics.length >= CHANGE_FILES;
  }

  function onPics() {
    const input = $('#in-pics');
    const chosen = Array.from(input.files || []);
    input.value = '';
    const left = [];
    for (const f of chosen) {
      if (!CHANGE_EXT.includes(extOf(f.name))) { left.push(f.name); continue; }
      if (pics.length >= CHANGE_FILES) { left.push(f.name); continue; }
      pics.push(f);
    }
    renderPics();
    showErr('change', left.length ? 'I left out ' + left.slice(0, 3).join(', ') + '. Up to 3 photos or PDFs.' : '');
  }

  async function onChange(e) {
    e.preventDefault();
    const what = cleanText($('#in-what').value, WHAT_MAX + 1);
    const where = cleanLine($('#in-where').value, 200);
    showErr('change', '');
    if (what.length < 3) { showErr('what', 'Tell me a little more. Even one sentence helps.'); $('#in-what').focus(); return; }
    if (what.length > WHAT_MAX) { showErr('what', 'That’s a lot for one message! Could you trim it a little, or email me the rest?'); $('#in-what').focus(); return; }
    showErr('what', '');
    const btn = $('#b-change');
    setBusy(btn, true, 'Sending…');
    busy++;
    try {
      const files = [];
      for (const f of pics) {
        const s = await shrink(f);
        if (s.size > CHANGE_MAX) throw Object.assign(fail('too_big', 413), { file: f.name });
        files.push(s);
      }
      const r = await api.change({ what, where, nonce, files }, (p) => { btn.querySelector('span').textContent = 'Sending… ' + Math.min(99, Math.round(p * 100)) + '%'; });
      const replyBy = dayParts(r && r.reply_by) ? r.reply_by : replyByLocal();
      if (!me.care.requests.some((x) => x.id && x.id === (r && r.id))) {
        me.care.requests.unshift({ id: str(r && r.id, 40), what: what.slice(0, 140), where_on_site: where, status: 'new', taya_reply: '', created: todayISO });
        me.care.requests = me.care.requests.slice(0, 10);
      }
      $('#f-change').reset();
      drafts.set('change', '');
      drafts.set('change-where', '');
      pics = [];
      renderPics();
      whatCount();
      nonce = newNonce();
      busy--;
      setBusy(btn, false);
      $('#f-change').hidden = true;
      $('#got-text').textContent = 'That’s all you need to do. I’ll reply by ' + longDay(replyBy) + '. If it’s a big one, you’ll get a price first, and nothing starts until you say yes.';
      $('#got-it').hidden = false;
      renderAsks();
      focusEl($('#got-it'));
      announce('Got it, thank you! I’ll reply by ' + longDay(replyBy) + '.');
    } catch (err) {
      busy--;
      setBusy(btn, false);
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      if (err.code === 'no_care') { me.care.can_ask = false; renderChange(); toast(words(err)); return; }
      showErr('change', err.code === 'too_big' && err.file ? err.file + ' is a bit big. Pictures up to 10 MB work.' : err.code === 'slow_down' ? 'That’s a lot of asks for one day! Email me if it’s urgent.' : words(err));
    }
  }

  function askAnother() {
    $('#got-it').hidden = true;
    $('#f-change').hidden = false;
    nonce = newNonce();
    $('#in-what').focus();
  }

  /* ---- your newsletter (Oct 12 2026) ----
     Only for a client whose newsletter runs on Web Faery's server (the server answers news: null for everyone else, and
     the section stays hidden). Four tabs, each with its own address (#newsletter-write, -sent, -people, -settings):
     write (drafts, a preview, a test to their own email, send now or at a time), sent (how many it reached), people
     (who is on the list, a CSV that is theirs), settings (where replies go, the mailing address the law asks for).
     Every call goes through newsCall, the one place this part signs in. The server side: hub DEPLOY.md section 64. */
  let nl = null;              // the overview as the server last sent it (cleaned)
  let nlBusy = false;
  let nlTab = 'write';
  let nlTabsReady = false;
  let nlEdit = null;          // the newsletter open in the editor: { id, status } (id '' until it is first saved)
  let nlDirty = false;
  let nlWhich = 'on';
  let nlPage = 1;
  let nlPeopleShown = false;
  const NL_TABS = ['write', 'sent', 'people', 'settings'];
  const NL_STATES = ['draft', 'scheduled', 'sending', 'sent', 'stopped'];
  const nlNum = (v) => Math.max(0, Math.floor(+v || 0));
  async function loadNews() {
    if (nlBusy) return;
    nlBusy = true;
    try {
      nl = cleanNl(await newsCall('/overview'));
      renderNl();
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      if (!nl) $('#sec-news').hidden = true;
    } finally { nlBusy = false; }
  }
  function cleanNlRow(r) {
    if (!r || typeof r !== 'object' || !str(r.id) || !NL_STATES.includes(r.status)) return null;
    return { id: str(r.id, 20), subject: cleanLine(r.subject, 150), status: r.status, at: str(r.at, 30), total: nlNum(r.total), sent: nlNum(r.sent),
      failed: nlNum(r.failed), skipped: nlNum(r.skipped), by: r.by === 'taya' ? 'taya' : 'owner', wait: str(r.wait, 20), tested: str(r.tested, 30) };
  }
  function cleanNl(d) {
    d = d && typeof d === 'object' ? d : {};
    if (!d.news || typeof d.news !== 'object') return null;
    const n = d.news, l = n.list && typeof n.list === 'object' ? n.list : {}, c = n.counts && typeof n.counts === 'object' ? n.counts : {};
    const lim = n.limits && typeof n.limits === 'object' ? n.limits : {};
    return {
      list: { name: cleanLine(l.name, 120), business: cleanLine(l.business, 120), from: cleanLine(l.from, 300), reply_to: cleanLine(l.reply_to, 200),
        postal_address: cleanText(l.postal_address, 300), ready: !!l.ready, why: str(l.why, 20), address_missing: !!l.address_missing },
      counts: { on: nlNum(c.on), waiting: nlNum(c.waiting), left: nlNum(c.left), unreachable: nlNum(c.unreachable) },
      limits: { sends_left: nlNum(lim.sends_left), sends_7d: nlNum(lim.sends_7d) || 4, max_send: nlNum(lim.max_send) },
      working: arr(n.working).slice(0, 60).map(cleanNlRow).filter(Boolean),
      sent: arr(n.sent).slice(0, 30).map(cleanNlRow).filter(Boolean)
    };
  }
  // dates and times from the server (ISO), in this computer's own time
  const nlDate = (s) => { const t = Date.parse(str(s, 30)); return isNaN(t) ? null : new Date(t); };
  const nlDay = (s) => { const d = nlDate(s); return d ? MON[d.getMonth()] + ' ' + d.getDate() + (d.getFullYear() !== now.getFullYear() ? ', ' + d.getFullYear() : '') : ''; };
  const nlTime = (d) => { const h = d.getHours(); return (h % 12 || 12) + ':' + pad(d.getMinutes()) + ' ' + (h < 12 ? 'AM' : 'PM'); };
  const nlWhen = (s) => { const d = nlDate(s); return d ? DAYS[d.getDay()].slice(0, 3) + ', ' + nlDay(s) + ', ' + nlTime(d) : ''; };
  const NL_WAIT = {
    day_cap: ' It reached today’s sending limit and picks up by itself tomorrow.',
    throttle: ' Taking a short breather. It picks up in a minute.',
    paused: ' Paused for now. I’ve been told, and it picks up by itself once it’s sorted.',
    creds: ' Paused for now. I’ve been told, and it picks up by itself once it’s sorted.',
    sandbox: ' Paused for now. I’ve been told, and it picks up by itself once it’s sorted.',
    server: ' Paused for now. I’ve been told, and it picks up by itself once it’s sorted.',
    off: ' Paused for now. I’ve been told, and it picks up by itself once it’s sorted.',
    not_on: ' Waiting on your sending address. I’m on it.',
    domain: ' Waiting on your sending address. I’m on it.',
    address: ' Waiting for your mailing address (in Settings).'
  };
  function nlLine(r) {
    const wait = NL_WAIT[r.wait] || '';
    if (r.status === 'draft') return 'Draft, saved ' + nlDay(r.at) + '.' + (r.tested ? ' Test sent ' + nlDay(r.tested) + '.' : '');
    if (r.status === 'scheduled') return 'Goes out ' + nlWhen(r.at) + '.' + wait;
    if (r.status === 'sending') return 'Sending now: ' + r.sent + ' of ' + r.total + ' so far.' + wait;
    if (r.status === 'stopped') return 'Stopped ' + nlDay(r.at) + ' after ' + r.sent + ' of ' + r.total + '.';
    return 'Sent ' + nlDay(r.at) + ' to ' + plural(r.sent, 'person', 'people') + '.' +
      (r.failed ? ' ' + plural(r.failed, 'email', 'emails') + ' could not be delivered.' : '');
  }
  function renderNl() {
    const sec = $('#sec-news');
    if (!nl) { sec.hidden = true; return; }
    sec.hidden = false;
    const l = nl.list;
    const note = $('#nl-not-ready');
    note.textContent = l.ready ? '' : l.why === 'address'
      ? 'Add your mailing address in Settings before your first send. The law asks for one in every newsletter.'
      : 'Sending opens once I finish setting up your sending address. You can write and save drafts now.';
    note.hidden = l.ready;
    $('#nl-from').textContent = l.from ? 'Your newsletter comes from ' + l.from + '.' : '';
    $('#nl-from').hidden = !l.from;
    if (!$('#nl-working .nl-sure')) {
      $('#nl-working').replaceChildren(...nl.working.map((r) => nlRow(r, false)));
      $('#nl-working-empty').hidden = nl.working.length > 0;
    }
    $('#nl-sent').replaceChildren(...nl.sent.map((r) => nlRow(r, true)));
    $('#nl-sent-empty').hidden = nl.sent.length > 0;
    const c = nl.counts;
    $('#nl-counts').textContent = plural(c.on, 'person', 'people') + ' on your list.' +
      (c.waiting ? ' ' + c.waiting + ' waiting to confirm.' : '') + (c.left ? ' ' + c.left + ' left.' : '') +
      (c.unreachable ? ' ' + c.unreachable + ' can’t be reached.' : '');
    $('#nl-set-from').textContent = l.from ? l.from + '. I set up this address with you; email me to change it.' : 'I set up the address it comes from with you, on your own web address.';
    if (!$('#f-nl-set').contains(document.activeElement)) {
      $('#in-nl-reply').value = l.reply_to;
      $('#in-nl-postal').value = l.postal_address;
    }
    if (!$('#f-nl').hidden) nlSendWho();
    if (nlTab === 'people' && !nlPeopleShown) loadPeople(nlWhich, nlPage);
    if (!nlTabsReady) {
      nlTabsReady = true;
      const h = nlHashTab();
      if (h) selectNlTab(h, false, true);
    }
  }
  function nlRow(r, sent) {
    const li = make('li', 'order nl-row');
    li.dataset.issue = r.id;
    const head = make('div', 'o-head');
    head.append(make('span', 'o-what nl-subj', r.subject || 'No subject yet'));
    if (r.by === 'taya') head.append(make('span', 'o-date', 'From Taya'));
    li.append(head, make('p', 'o-opt nl-line', nlLine(r)));
    const act = make('div', 'o-act o-act2');
    const btn = (label, fn) => { const b = make('button', 'open-btn', label); b.type = 'button'; b.addEventListener('click', () => fn(b)); act.append(b); return b; };
    if (!sent && (r.status === 'draft' || r.status === 'scheduled')) btn(r.status === 'draft' ? 'Open' : 'Open and change', () => openNl(r.id));
    if (!sent && r.status === 'scheduled') sureBtn(btn, 'Don’t send it', 'Yes, back to drafts', () => nlStop(r, 'It won’t go out. It’s back in your drafts.'));
    if (!sent && r.status === 'sending') sureBtn(btn, 'Stop sending', 'Yes, stop it', () => nlStop(r, 'Stopped. Whoever didn’t get it yet won’t.'));
    if (!sent && r.status === 'draft') sureBtn(btn, 'Delete', 'Yes, delete it', () => nlRemove(r));
    if (act.childNodes.length) li.append(act);
    return li;
  }
  // a button that asks once more before it acts (the second tap does it; it settles back after a few seconds)
  function sureBtn(btn, label, sure, fn) {
    let armed = 0;
    const b = btn(label, async (el) => {
      if (!armed) {
        el.textContent = sure; el.classList.add('nl-sure');
        armed = setTimeout(() => { armed = 0; el.textContent = label; el.classList.remove('nl-sure'); }, 6000);
        return;
      }
      clearTimeout(armed); armed = 0;
      el.setAttribute('aria-busy', 'true');
      try { await fn(); } finally { el.removeAttribute('aria-busy'); el.classList.remove('nl-sure'); el.textContent = label; }
    });
    return b;
  }
  async function nlStop(r, said) {
    try { await newsCall('/stop', { id: r.id }); toast(said); await loadNews(); } catch (e) { if (e.code === 'signed_out') { quietSignOut(true); return; } toast(nlWords(e)); }
  }
  async function nlRemove(r) {
    try { await newsCall('/remove', { id: r.id }); toast('Deleted.'); await loadNews(); focusEl($('#b-nl-new'), true); } catch (e) { if (e.code === 'signed_out') { quietSignOut(true); return; } toast(nlWords(e)); }
  }

  // ---- the tabs
  const nlHashTab = () => { const m = /^#newsletter-([a-z]+)$/.exec(location.hash || ''); return m && NL_TABS.includes(m[1]) ? m[1] : ''; };
  function selectNlTab(key, focus, fromHash) {
    if (!NL_TABS.includes(key)) key = 'write';
    nlTab = key;
    $$('#sec-news .nl-tab').forEach((t) => {
      const on = t.dataset.tab === key;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    $$('#sec-news .nl-panel').forEach((p) => { p.hidden = p.id !== 'nl-p-' + key; });
    if (!fromHash) { try { history.replaceState(null, '', location.pathname + location.search + '#newsletter-' + key); } catch (e) { /* fine */ } }
    if (focus) focusEl($('#nl-tab-' + key));
    if (key === 'people' && nl) loadPeople(nlWhich, nlPage);
  }
  function onNlTabKey(ev) {
    const i = NL_TABS.indexOf(nlTab);
    let n = -1;
    if (ev.key === 'ArrowRight') n = (i + 1) % NL_TABS.length;
    else if (ev.key === 'ArrowLeft') n = (i + NL_TABS.length - 1) % NL_TABS.length;
    else if (ev.key === 'Home') n = 0;
    else if (ev.key === 'End') n = NL_TABS.length - 1;
    if (n < 0) return;
    ev.preventDefault();
    selectNlTab(NL_TABS[n], true, false);
  }

  // ---- what people read when something goes sideways here
  function nlWords(e) {
    const w = e && e.why;
    if (e && e.code === 'input' && e.field === 'postal_address') return 'Add your full mailing address, with the street number or PO box.';
    if (e && e.code === 'input' && e.field === 'reply_to') return 'That email doesn’t look quite right. Check for a little typo?';
    if (w === 'not_ready') return 'Sending opens once I finish setting up your sending address. Your draft is saved.';
    if (w === 'address') return 'Add your mailing address in Settings first. The law asks for one in every newsletter.';
    if (w === 'no_people') return 'No one has confirmed yet, so there’s no one to send to. Once people sign up on your site, it’s ready.';
    if (w === 'limit') return 'That’s ' + ((nl && nl.limits.sends_7d) || 4) + ' sends this week already. Need one more? Email me at ' + TAYA + ' and I’ll send it for you.';
    if (w === 'too_many') return 'Your list is bigger than one send can take here. Email me at ' + TAYA + ' and I’ll send it for you.';
    if (w === 'not_draft' || w === 'not_sending') return 'That one has already gone out. Try refreshing the page.';
    if (w === 'too_many_drafts') return 'That’s a lot of drafts. Delete one you don’t need, then try again.';
    if (w === 'not_sent') return 'The test didn’t go out. Try again in a little while.';
    if (w === 'no_email') return 'I don’t have an email for you to send the test to. Email me and I’ll fix that.';
    if (e && e.code === 'input' && e.field === 'subject') return e.why === 'too_long' ? 'That subject is a bit long. Keep it under 150 letters.' : 'Add a subject first.';
    if (e && e.code === 'input' && e.field === 'body') return e.why === 'too_long' ? 'That’s more words than one newsletter can hold. Try splitting it in two.' : 'Add your words first.';
    if (e && e.code === 'input' && e.field === 'at') return 'Choose a day and time from now up to 60 days ahead.';
    return words(e);
  }

  // ---- the editor
  const nlFields = () => ({ subject: cleanLine($('#in-nl-subject').value, 150), preheader: cleanLine($('#in-nl-pre').value, 150), body: cleanText($('#in-nl-body').value, 20000) });
  function nlErr(id, text) {
    const p = $('#nl-' + id + '-err');
    if (!p) return;
    p.textContent = text || '';
    p.hidden = !text;
    const input = { subject: '#in-nl-subject', body: '#in-nl-body', send: null, reply: '#in-nl-reply', postal: '#in-nl-postal' }[id];
    if (input) { if (text) $(input).setAttribute('aria-invalid', 'true'); else $(input).removeAttribute('aria-invalid'); }
  }
  function nlBodyCount() {
    const n = $('#in-nl-body').value.length;
    $('#nl-body-count').textContent = n > 16000 ? (20000 - n) + ' letters left' : '';
    $('#nl-body-count').classList.toggle('near', n > 18000);
  }
  function nlSendWho() {
    const n = nl ? nl.counts.on : 0;
    $('#nl-send-who').textContent = n ? 'It goes to the ' + plural(n, 'person', 'people') + ' on your list, each with their own link to leave.' : 'No one has confirmed yet. Once people sign up on your site, you can send.';
  }
  async function openNl(id) {
    ['subject', 'body', 'send'].forEach((k) => nlErr(k, ''));
    $('#nl-preview').hidden = true;
    $('#nl-confirm').hidden = true;
    $('#nl-saved').textContent = '';
    if (id) {
      try {
        const d = await newsCall('/issue', { id });
        const r = d && d.issue ? d.issue : null;
        if (!r) throw fail('not_found');
        $('#in-nl-subject').value = cleanLine(r.subject, 150);
        $('#in-nl-pre').value = cleanLine(r.preheader, 150);
        $('#in-nl-body').value = cleanText(r.body, 20000);
        nlEdit = { id: str(r.id, 20), status: str(r.status, 12) };
      } catch (e) { if (e.code === 'signed_out') { quietSignOut(true); return; } toast(nlWords(e)); return; }
    } else {
      $('#in-nl-subject').value = ''; $('#in-nl-pre').value = ''; $('#in-nl-body').value = '';
      nlEdit = { id: '', status: 'draft' };
    }
    nlDirty = false;
    $('input[name="nl-when"][value="now"]').checked = true;
    $('#nl-later').hidden = true;
    $('#nl-ed-h').textContent = id ? 'Your newsletter' : 'A new newsletter';
    nlBodyCount();
    nlSendWho();
    $('#nl-list-view').hidden = true;
    $('#f-nl').hidden = false;
    focusEl($('#nl-ed-h'));
  }
  function closeNl() {
    $('#f-nl').hidden = true;
    $('#nl-list-view').hidden = false;
    nlEdit = null;
    nlDirty = false;
    loadNews();
    focusEl($('#b-nl-new'), true);
  }
  // Save what is in the editor (quietly before a test or a send). -> true when saved
  async function nlSave(quiet) {
    if (!nlEdit) return false;
    nlErr('subject', ''); nlErr('body', '');
    const f = nlFields();
    const d = await newsCall('/save', Object.assign(nlEdit.id ? { id: nlEdit.id } : {}, f));
    const r = d && d.issue ? d.issue : null;
    if (!r || !str(r.id)) throw fail('server');
    nlEdit = { id: str(r.id, 20), status: str(r.status, 12) };
    nlDirty = false;
    if (!quiet) $('#nl-saved').textContent = 'Saved. It’s in your drafts until you send it.';
    return true;
  }
  async function onNlSave(ev) {
    ev.preventDefault();
    const btn = $('#b-nl-save');
    setBusy(btn, true, 'Saving…');
    try { await nlSave(false); loadNews(); }
    catch (e) { nlShowErr(e); }
    finally { setBusy(btn, false); }
  }
  function nlShowErr(e) {
    if (e.code === 'signed_out') { quietSignOut(true); return; }
    const t = nlWords(e);
    if (e.field === 'subject') { nlErr('subject', t); focusEl($('#in-nl-subject')); }
    else if (e.field === 'body') { nlErr('body', t); focusEl($('#in-nl-body')); }
    else { nlErr('send', t); }
  }
  async function onNlPreview() {
    const btn = $('#b-nl-preview');
    btn.setAttribute('aria-busy', 'true');
    try {
      const d = await newsCall('/preview', nlFields());
      renderPreview(d && d.preview);
      focusEl($('#nl-preview'));
    } catch (e) { nlShowErr(e); }
    finally { btn.removeAttribute('aria-busy'); }
  }
  // the preview: built from the server's blocks with text only (no HTML from anywhere reaches the page)
  function renderPreview(p) {
    const box = $('#nl-preview');
    if (!p || typeof p !== 'object') { box.hidden = true; return; }
    const acc = /^#[0-9a-f]{6}$/i.test(str(p.accent, 7)) ? str(p.accent, 7) : '';  // their color, already checked to read on white
    const runs = (rs, el) => {
      arr(rs).slice(0, 200).forEach((r) => {
        if (!r || typeof r.x !== 'string') return;
        const u = safeUrl(r.u);
        if (u) { const a = make('a', null, r.x.slice(0, 1500)); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; if (acc) a.style.color = acc; el.append(a); }
        else el.append(r.x.slice(0, 4000));
      });
      return el;
    };
    const head = make('div', 'nl-pv-head');
    head.append(make('p', 'nl-pv-meta', 'From: ' + cleanLine(p.from, 300)), make('p', 'nl-pv-meta', 'Subject: ' + (cleanLine(p.subject, 150) || 'No subject yet')));
    if (p.preheader) head.append(make('p', 'nl-pv-meta nl-pv-pre', 'Preview line: ' + cleanLine(p.preheader, 150)));
    const card = make('div', 'nl-pv-card');
    const biz = make('p', 'nl-pv-biz', cleanLine(p.business, 120));
    if (acc) biz.style.color = acc;
    card.append(biz);
    arr(p.blocks).slice(0, 400).forEach((b) => {
      if (!b || typeof b !== 'object') return;
      if (b.t === 'h') card.append(runs(b.runs, make('h4', 'nl-pv-h')));
      else if (b.t === 'ul') { const ul = make('ul', 'nl-pv-ul'); arr(b.items).slice(0, 200).forEach((i) => ul.append(runs(i, make('li')))); card.append(ul); }
      else if (b.t === 'p') {
        const para = make('p', 'nl-pv-p');
        arr(b.lines).slice(0, 200).forEach((ln, i) => { if (i) para.append(make('br')); runs(ln, para); });
        card.append(para);
      }
    });
    if (!arr(p.blocks).length) card.append(make('p', 'nl-pv-p nl-pv-empty', 'Your words show up here.'));
    const f = p.footer && typeof p.footer === 'object' ? p.footer : {};
    const foot = make('div', 'nl-pv-foot');
    foot.append(make('p', null, cleanLine(f.reason, 400)), make('p', null, cleanLine(f.address, 400)), make('p', 'nl-pv-leave', cleanLine(f.leave, 40)));
    card.append(foot);
    box.replaceChildren(make('h4', 'small-h nl-pv-title', 'Preview'), head, card);
    box.hidden = false;
  }
  async function onNlTest() {
    const btn = $('#b-nl-test');
    btn.setAttribute('aria-busy', 'true');
    nlErr('send', '');
    try {
      await nlSave(true);
      const d = await newsCall('/test', { id: nlEdit.id });
      toast('Test sent to ' + cleanLine(d && d.to, 200) + '. It can take a minute to arrive.');
      $('#nl-saved').textContent = 'Saved, and a test is on its way to you.';
    } catch (e) { nlShowErr(e); }
    finally { btn.removeAttribute('aria-busy'); }
  }
  const nlLater = () => { const r = document.querySelector('input[name="nl-when"]:checked'); return !!r && r.value === 'later'; };
  function nlAt() {
    if (!nlLater()) return '';
    const v = $('#in-nl-at').value;
    const t = v ? new Date(v) : null;
    return t && !isNaN(t.getTime()) ? t.toISOString() : 'bad';
  }
  function onNlSendAsk() {
    nlErr('send', '');
    const f = nlFields();
    if (!f.subject) { nlErr('subject', 'Add a subject first.'); focusEl($('#in-nl-subject')); return; }
    if (!f.body) { nlErr('body', 'Add your words first.'); focusEl($('#in-nl-body')); return; }
    const at = nlAt();
    if (at === 'bad') { nlErr('send', 'Choose a day and a time.'); focusEl($('#in-nl-at')); return; }
    const n = nl ? nl.counts.on : 0;
    $('#nl-confirm-text').textContent = 'Send “' + f.subject + '” to ' + plural(n, 'person', 'people') + (at ? ' on ' + nlWhen(at) : ' now') + '?';
    $('#nl-confirm').hidden = false;
    focusEl($('#b-nl-yes'));
  }
  async function onNlSend() {
    const btn = $('#b-nl-yes');
    setBusy(btn, true, 'Sending…');
    try {
      await nlSave(true);
      const at = nlAt();
      const d = await newsCall('/send', at && at !== 'bad' ? { id: nlEdit.id, at } : { id: nlEdit.id });
      const r = d && d.issue ? cleanNlRow(d.issue) : null;
      toast(at && r ? 'Scheduled. It goes out ' + nlWhen(r.at) + '.' : 'On its way! It goes out over the next few minutes.', 7000);
      $('#nl-confirm').hidden = true;
      closeNl();
    } catch (e) { $('#nl-confirm').hidden = true; nlShowErr(e); focusEl($('#nl-send-err')); }
    finally { setBusy(btn, false); }
  }

  // ---- people
  async function loadPeople(which, page) {
    nlWhich = which; nlPage = page;
    try {
      const d = await newsCall('/people', { which, page });
      const ppl = arr(d && d.people).slice(0, 100).map((p) => (p && typeof p.email === 'string' ? { email: cleanLine(p.email, 200), since: str(p.since, 30), why: str(p.why, 12) } : null)).filter(Boolean);
      const pages = Math.max(1, nlNum(d && d.pages)), pg = Math.min(pages, Math.max(1, nlNum(d && d.page)));
      nlPage = pg;
      nlPeopleShown = true;
      const verb = { on: 'joined', waiting: 'signed up', left: 'left', unreachable: '' }[which] || '';
      $('#nl-people').replaceChildren(...ppl.map((p) => {
        const li = make('li', 'nl-person');
        li.append(make('span', 'nl-p-email', p.email));
        const when = p.why === 'complaint' ? 'marked a newsletter as spam' : p.why === 'bounce' ? 'their inbox turned it away' : (verb ? verb + ' ' + nlDay(p.since) : '');
        if (when) li.append(make('span', 'nl-p-when', when));
        return li;
      }));
      $('#nl-people-empty').hidden = ppl.length > 0;
      $('#nl-people-empty-text').textContent = { on: 'No one on your list yet. People join from the sign-up box on your site.', waiting: 'No one is waiting to confirm.', left: 'No one has left. Lovely.', unreachable: 'Everyone can be reached.' }[which] || '';
      $('#nl-pager').hidden = pages < 2;
      $('#nl-page').textContent = 'Page ' + pg + ' of ' + pages;
      $('#b-nl-prev').disabled = pg <= 1;
      $('#b-nl-next').disabled = pg >= pages;
    } catch (e) { if (e.code === 'signed_out') { quietSignOut(true); return; } toast(nlWords(e)); }
  }
  async function onNlCsv() {
    const btn = $('#b-nl-csv');
    if (btn.getAttribute('aria-busy')) return;
    btn.setAttribute('aria-busy', 'true');
    try {
      const res = await post('/export', {}, token, NEWS);
      if (!res.ok) throw errorFrom(res.status, await res.json().catch(() => ({})));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'newsletter-list-' + todayISO + '.csv';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 120000);
    } catch (e) { if (e.code === 'signed_out') { quietSignOut(true); return; } toast(nlWords(e)); }
    finally { btn.removeAttribute('aria-busy'); }
  }

  // ---- settings
  async function onNlSet(ev) {
    ev.preventDefault();
    nlErr('reply', ''); nlErr('postal', '');
    const reply = cleanLine($('#in-nl-reply').value, 200);
    const postal = cleanText($('#in-nl-postal').value, 300);
    if (reply && !EMAIL_RE.test(reply)) { nlErr('reply', 'That email doesn’t look quite right. Check for a little typo?'); focusEl($('#in-nl-reply')); return; }
    const btn = $('#b-nl-set');
    setBusy(btn, true, 'Saving…');
    try {
      await newsCall('/settings', { reply_to: reply, postal_address: postal });
      toast('Saved.');
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      await loadNews();
    } catch (e) {
      if (e.code === 'signed_out') { quietSignOut(true); return; }
      if (e.field === 'reply_to') { nlErr('reply', nlWords(e)); focusEl($('#in-nl-reply')); }
      else if (e.field === 'postal_address') { nlErr('postal', nlWords(e)); focusEl($('#in-nl-postal')); }
      else toast(nlWords(e));
    } finally { setBusy(btn, false); }
  }

  function wireNews() {
    $$('#sec-news .nl-tab').forEach((t) => {
      t.addEventListener('click', () => selectNlTab(t.dataset.tab, false, false));
      t.addEventListener('keydown', onNlTabKey);
    });
    window.addEventListener('hashchange', () => { const h = nlHashTab(); if (h && nl) selectNlTab(h, false, true); });
    $('#b-nl-new').addEventListener('click', () => { if (nl) openNl(''); });
    $('#b-nl-close').addEventListener('click', closeNl);
    $('#f-nl').addEventListener('submit', onNlSave);
    $('#b-nl-preview').addEventListener('click', onNlPreview);
    $('#b-nl-test').addEventListener('click', onNlTest);
    $('#b-nl-send').addEventListener('click', onNlSendAsk);
    $('#b-nl-yes').addEventListener('click', onNlSend);
    $('#b-nl-no').addEventListener('click', () => { $('#nl-confirm').hidden = true; focusEl($('#b-nl-send')); });
    ['#in-nl-subject', '#in-nl-pre', '#in-nl-body'].forEach((s) => $(s).addEventListener('input', () => { nlDirty = true; $('#nl-saved').textContent = ''; }));
    $('#in-nl-body').addEventListener('input', nlBodyCount);
    $$('input[name="nl-when"]').forEach((r) => r.addEventListener('change', () => {
      $('#nl-later').hidden = !nlLater();
      if (nlLater()) {
        const t = new Date(Date.now() + 60 * 60000);
        const local = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
        $('#in-nl-at').min = local(new Date());
        $('#in-nl-at').max = local(new Date(Date.now() + 59 * 86400000));
        if (!$('#in-nl-at').value) $('#in-nl-at').value = local(t);
      }
    }));
    $('#in-nl-which').addEventListener('change', () => loadPeople($('#in-nl-which').value, 1));
    $('#b-nl-prev').addEventListener('click', () => loadPeople(nlWhich, nlPage - 1));
    $('#b-nl-next').addEventListener('click', () => loadPeople(nlWhich, nlPage + 1));
    $('#b-nl-csv').addEventListener('click', onNlCsv);
    $('#f-nl-set').addEventListener('submit', onNlSet);
  }

  /* ---- gift certificates (Oct 10 2026) ----
     Only for a client whose site sells gift certificates through Web Faery's server (the server answers gifts: null
     for everyone else, and the section stays hidden). Look up a code, see what is left on it, record what was used
     (part or all). The server checks the code is theirs, and refuses more than the balance. */
  let gifts = null;          // { business, test, outstanding, recent: [...] } (cleaned)
  let giftNow = null;        // the certificate on screen (cleaned)
  let giftNonce = '';
  const GIFT_STATES = ['paid', 'sent', 'partly_redeemed', 'redeemed', 'refunded', 'pending', 'canceled'];
  async function loadGifts() {
    try {
      const d = await api.giftOwner();
      gifts = cleanGifts(d);
      renderGifts();
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      if (!gifts) $('#sec-gifts').hidden = true;
    }
  }
  function cleanGifts(d) {
    const g = d && typeof d === 'object' && d.gifts && typeof d.gifts === 'object' ? d.gifts : null;
    if (!g) return null;
    return {
      test: !!g.test, outstanding: str(g.outstanding, 20),
      recent: arr(g.recent).slice(0, 30).map((r) => (r && typeof r === 'object' ? {
        code_end: str(r.code_end, 4), bought_on: str(r.bought_on, 10), amount: str(r.amount, 20), balance: str(r.balance, 20),
        status: GIFT_STATES.includes(r.status) ? r.status : 'paid', words: str(r.status_words, 40), to: str(r.to, 120), by: str(r.by, 120)
      } : null)).filter(Boolean)
    };
  }
  function cleanGift(x) {
    if (!x || typeof x !== 'object' || !str(x.code)) return null;
    const int = (v) => (Number.isInteger(+v) && +v >= 0 ? +v : 0);
    return {
      code: str(x.code, 14), amount: str(x.amount, 20), balance: str(x.balance, 20), balance_cents: int(x.balance_cents),
      status: GIFT_STATES.includes(x.status) ? x.status : 'paid', words: str(x.status_words, 40), usable: !!x.usable, test: !!x.test,
      bought_on: str(x.bought_on, 10), buyer_name: str(x.buyer_name, 120), buyer_email: str(x.buyer_email, 200),
      recipient_name: str(x.recipient_name, 120), recipient_email: str(x.recipient_email, 200), message: str(x.message, 600),
      send_on: str(x.send_on, 10), sent_on: str(x.sent_on, 10), expires_on: str(x.expires_on, 10), cash_note: !!x.cash_note,
      redemptions: arr(x.redemptions).slice(0, 200).map((r) => ({ day: str(r && r.day, 10), amount: str(r && r.amount, 20), note: str(r && r.note, 200), left: str(r && r.left, 20) }))
    };
  }
  function renderGifts() {
    const sec = $('#sec-gifts');
    if (!gifts) { sec.hidden = true; return; }
    sec.hidden = false;
    $('#gifts-test').hidden = !gifts.test;
    $('#gifts-empty').hidden = gifts.recent.length > 0;
    const out = $('#gifts-out');
    out.textContent = gifts.recent.length ? 'Still to be used, in all: ' + gifts.outstanding + '.' : '';
    out.hidden = !gifts.recent.length;
    $('#gifts').replaceChildren(...gifts.recent.map((r) => {
      const li = make('li', 'dc gift-row st-' + r.status);
      const head = make('div', 'dc-head');
      head.append(make('span', 'dc-name', '••••' + r.code_end), make('span', 'dc-off', r.balance === r.amount ? r.amount : r.balance + ' of ' + r.amount));
      li.append(head, make('p', 'dc-meta', [shortDate(r.bought_on), r.to ? 'For ' + r.to : (r.by ? 'Bought by ' + r.by : ''), r.words].filter(Boolean).join(' · ')));
      return li;
    }));
  }
  // what the code box takes: letters and numbers, shown in its three groups
  const giftCodeOf = (v) => {
    const s = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    return s.length === 10 ? s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8) : '';
  };
  const giftErr = (text) => {
    const p = $('#gift-code-err');
    p.textContent = text || '';
    p.hidden = !text;
    if (text) $('#in-gift-code').setAttribute('aria-invalid', 'true'); else $('#in-gift-code').removeAttribute('aria-invalid');
  };
  async function onGiftFind(ev) {
    ev.preventDefault();
    const code = giftCodeOf($('#in-gift-code').value);
    giftErr('');
    if (!code) { giftErr('A code has 10 letters and numbers, like ABCD-EFGH-JK.'); focusEl($('#in-gift-code')); return; }
    const btn = $('#b-gift-find');
    setBusy(btn, true, 'Looking…');
    busy++;
    try {
      const d = await api.giftLookup(code);
      giftNow = cleanGift(d && d.gift);
      giftNonce = newNonce().replace(/[^A-Za-z0-9]/g, '');
      renderGiftCard(true);
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      $('#gift-card').hidden = true;
      giftNow = null;
      giftErr(err.code === 'not_found' ? 'That code isn’t one of your certificates. Check the letters, and ask to see the email it came in.'
        : err.code === 'input' ? 'A code has 10 letters and numbers, like ABCD-EFGH-JK.' : words(err));
      focusEl($('#in-gift-code'));
    } finally { setBusy(btn, false); busy = Math.max(0, busy - 1); }
  }
  function renderGiftCard(moveFocus) {
    const card = $('#gift-card');
    const g = giftNow;
    if (!g) { card.hidden = true; return; }
    card.hidden = false;
    card.className = 'gift-card st-' + g.status;
    const head = make('div', 'gift-head');
    head.append(make('span', 'gift-code', g.code), make('span', 'gift-state', g.words));
    const bal = make('p', 'gift-bal');
    bal.append(make('span', 'gift-left', g.balance), make('span', 'gift-of', ' left of ' + g.amount));
    const who = [g.recipient_name ? 'For ' + g.recipient_name : '', g.buyer_name ? 'From ' + g.buyer_name : '', g.bought_on ? 'Bought ' + shortDate(g.bought_on) : '',
      g.expires_on ? 'Good through ' + shortDate(g.expires_on) : 'No expiry date'].filter(Boolean).join(' · ');
    const parts = [head, bal, make('p', 'dc-meta', who)];
    if (g.test) parts.push(make('p', 'gift-note', 'A test certificate: no real money.'));
    if (g.cash_note) parts.push(make('p', 'gift-note', 'Under $15 left: in California they can ask for it in cash instead. If you pay it out, record it here as used.'));
    if (g.usable) {
      const f = make('form', 'gift-use');
      f.noValidate = true;
      const lab = make('label', 'field-label', 'Amount they used');
      lab.htmlFor = 'in-gift-amt';
      const row = make('div', 'dc-amt');
      const pre = make('span', null, '$');
      pre.setAttribute('aria-hidden', 'true');
      const amt = make('input');
      amt.type = 'text'; amt.id = 'in-gift-amt'; amt.className = 'keeps'; amt.inputMode = 'decimal'; amt.maxLength = 9; amt.autocomplete = 'off';
      amt.setAttribute('aria-describedby', 'gift-amt-err');
      row.append(pre, amt);
      const all = make('button', 'later', 'Use all of it (' + g.balance + ')');
      all.type = 'button';
      all.addEventListener('click', () => { amt.value = (g.balance_cents / 100).toFixed(g.balance_cents % 100 ? 2 : 0); amt.focus(); });
      const nl = make('label', 'field-label', 'A note for yourself ');
      nl.htmlFor = 'in-gift-note';
      nl.append(make('span', 'opt-tag', '(optional)'));
      const note = make('input');
      note.type = 'text'; note.id = 'in-gift-note'; note.className = 'keeps'; note.maxLength = 200; note.autocomplete = 'off';
      note.placeholder = 'Like: a massage, or paid out in cash';
      const err = make('p', 'err', '');
      err.id = 'gift-amt-err';
      err.hidden = true;
      const btns = make('div', 'dc-btns');
      const save = make('button', 'btn small');
      save.type = 'submit';
      save.append(make('span', null, 'Record it'));
      btns.append(save, all);
      f.append(lab, row, nl, note, err, btns);
      f.addEventListener('submit', (ev) => { ev.preventDefault(); onGiftRedeem(amt, note, err, save); });
      parts.push(f);
    } else if (g.status === 'redeemed') parts.push(make('p', 'gift-note', 'This one is used up.'));
    else if (g.status === 'refunded') parts.push(make('p', 'gift-note', 'This one was refunded, so it can’t be used.'));
    else if (g.status === 'pending') parts.push(make('p', 'gift-note', 'This one isn’t paid yet, so it can’t be used.'));
    else if (g.expires_on) parts.push(make('p', 'gift-note', 'This one is past its date.'));
    if (g.redemptions.length) {
      const h = make('h3', 'small-h', 'Used so far');
      const ul = make('ul', 'gift-uses');
      g.redemptions.slice().reverse().forEach((r) => {
        const li = make('li');
        li.append(make('span', 'gift-use-what', shortDate(r.day) + ': ' + r.amount + (r.note ? ', ' + r.note : '')), make('span', 'gift-use-left', r.left + ' left'));
        ul.append(li);
      });
      parts.push(h, ul);
    }
    card.replaceChildren(...parts);
    if (moveFocus) focusEl(card);
  }
  async function onGiftRedeem(amt, note, err, save) {
    const g = giftNow;
    if (!g) return;
    const show = (t) => { err.textContent = t || ''; err.hidden = !t; if (t) amt.setAttribute('aria-invalid', 'true'); else amt.removeAttribute('aria-invalid'); };
    show('');
    const cents = toCents(amt.value);
    if (!cents) { show('How much they used, in dollars, like 25 or 12.50.'); amt.focus(); return; }
    if (cents > g.balance_cents) { show('That’s more than is left (' + g.balance + ').'); amt.focus(); return; }
    setBusy(save, true, 'Saving…');
    busy++;
    try {
      const d = await api.giftRedeem({ code: g.code, cents, note: cleanLine(note.value, 200), nonce: giftNonce });
      giftNow = cleanGift(d && d.gift);
      giftNonce = newNonce().replace(/[^A-Za-z0-9]/g, '');
      renderGiftCard(true);
      announce('Recorded. ' + (giftNow ? giftNow.balance + ' left on it.' : ''));
      loadGifts();
    } catch (e) {
      if (e.code === 'signed_out') { quietSignOut(true); return; }
      show(e.code === 'over_balance' ? 'That’s more than is left on it. Look it up again to see the balance.'
        : e.code === 'refunded' ? 'This one was refunded, so it can’t be used.'
        : e.code === 'expired' ? 'This one is past its date.'
        : e.code === 'not_paid' ? 'This one isn’t paid yet.' : words(e));
      amt.focus();
    } finally { if (document.body.contains(save)) setBusy(save, false); busy = Math.max(0, busy - 1); }
  }

  /* ---- your visitors (Oct 15 2026) ----
     Their own site's private visitor counts: the last 30 days next to the 30 before, a bar for each day (drawn to
     scale from 0), the pages opened most, where people came from and what they used. Only for a client whose site is
     counted on Web Faery's server: the server answers visits: null for everyone else, and the section and its tab
     stay hidden. The server sends only their own site's numbers (nothing sent from here picks a site). */
  let visitsSoon = false;    // (add 35) not counted yet and the site has not launched: the card says counting starts at launch
  let visits = null;         // { from, to, since, visitors, views, before, daily, pages, hosts, devices } (cleaned)
  const vsNum = (n) => Number(n || 0).toLocaleString('en-US');
  const vsCount = (v) => (Number.isInteger(+v) && +v >= 0 ? Math.min(+v, 1e9) : 0);
  const vsDay = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(str(s, 10)) ? str(s, 10) : '');
  // a few hosts people know by name (the address stays underneath)
  const VS_NAMES = [[/(^|\.)instagram\.com$/, 'Instagram'], [/(^|\.)facebook\.com$|^fb\.me$/, 'Facebook'], [/(^|\.)google\.[a-z.]+$|^com\.google\./, 'Google'],
    [/(^|\.)bing\.com$/, 'Bing'], [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'], [/(^|\.)yelp\.com$/, 'Yelp'], [/(^|\.)tiktok\.com$/, 'TikTok'],
    [/(^|\.)pinterest\.[a-z.]+$/, 'Pinterest'], [/(^|\.)linktr\.ee$/, 'Linktree'], [/(^|\.)nextdoor\.com$/, 'Nextdoor'], [/(^|\.)webfaery\.love$/, 'Web Faery']];
  const VS_DEVICES = [['phone', 'Phones'], ['desktop', 'Computers'], ['tablet', 'Tablets']];
  async function loadVisits() {
    if (typeof api.visits !== 'function') { visits = null; renderVisits(); return; }
    try {
      const d = await api.visits();
      visits = cleanVisits(d);
      visitsSoon = !visits && !!d && d.soon === true;
      renderVisits();
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      if (!visits) $('#sec-visits').hidden = true; // a quiet refresh that misses keeps what's on screen
    }
  }
  function cleanVisits(d) {
    const v = d && typeof d === 'object' && d.visits && typeof d.visits === 'object' ? d.visits : null;
    if (!v || !vsDay(v.from) || !vsDay(v.to)) return null;
    const b = v.before && typeof v.before === 'object' ? v.before : {};
    const dv = v.devices && typeof v.devices === 'object' ? v.devices : {};
    return {
      from: vsDay(v.from), to: vsDay(v.to), since: vsDay(v.since),
      visitors: vsCount(v.visitors), views: vsCount(v.views),
      before: { from: vsDay(b.from), visitors: vsCount(b.visitors), views: vsCount(b.views) },
      daily: arr(v.daily).slice(0, 60).map((x) => (x && typeof x === 'object' && vsDay(x.day) ? { day: vsDay(x.day), visitors: vsCount(x.visitors), views: vsCount(x.views) } : null)).filter(Boolean),
      pages: arr(v.pages).slice(0, 5).map((x) => (x && typeof x === 'object' && cleanLine(x.path, 200) ? { path: cleanLine(x.path, 200), views: vsCount(x.views) } : null)).filter(Boolean),
      hosts: arr(v.came_from).slice(0, 5).map((x) => (x && typeof x === 'object' && cleanLine(x.host, 100) ? { host: cleanLine(x.host, 100).toLowerCase(), views: vsCount(x.views) } : null)).filter(Boolean),
      devices: { phone: vsCount(dv.phone), tablet: vsCount(dv.tablet), desktop: vsCount(dv.desktop) }
    };
  }
  // the 30 days before can be compared only when counting already ran through all of them
  const vsComparable = (v) => !!v.since && !!v.before.from && v.since <= v.before.from && v.before.visitors > 0;
  // the one plain line at the top: "About 214 visitors in the last 30 days, up from 160."
  function visitsLede(v) {
    if (!v.since) return 'Counting is on. Your first visitors show up here as they come.';
    const people = v.visitors === 0 ? 'No visitors counted' : 'About ' + vsNum(v.visitors) + ' ' + (v.visitors === 1 ? 'visitor' : 'visitors');
    if (v.since > v.from) return people + ' since ' + shortDate(v.since) + ', when counting began.';
    const base = people + ' in the last 30 days';
    if (!vsComparable(v)) return base + '.';
    const was = v.before.visitors, diff = v.visitors - was;
    if (Math.abs(diff) <= Math.max(2, Math.round(was * 0.05))) return base + ', about the same as the 30 days before.';
    return base + (diff > 0 ? ', up from ' : ', down from ') + vsNum(was) + '.';
  }
  const svgEl = (tag, attrs) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attrs || {}).forEach((k) => el.setAttribute(k, String(attrs[k])));
    return el;
  };
  // a bar for each day, its height to scale from 0 up to the busiest day (a quiet day is no bar, just the base line)
  function visitsChart(v) {
    const days = v.daily;
    const W = 300, H = 88, n = Math.max(1, days.length), bw = W / n, gap = Math.min(2, bw * 0.3);
    const top = days.reduce((m, d) => (d.visitors > m.visitors ? d : m), { day: '', visitors: 0 });
    const max = Math.max(1, top.visitors);
    const svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, preserveAspectRatio: 'none', class: 'vs-svg', role: 'img', focusable: 'false' });
    svg.setAttribute('aria-label', top.visitors
      ? 'Visitors each day, ' + shortDate(v.from) + ' to ' + shortDate(v.to) + '. The busiest day was ' + shortDate(top.day) + ', with ' + plural(top.visitors, 'visitor', 'visitors') + '.'
      : 'Visitors each day, ' + shortDate(v.from) + ' to ' + shortDate(v.to) + '. None counted yet.');
    days.forEach((d, i) => {
      if (!d.visitors) return;
      const h = (d.visitors / max) * H;
      const r = svgEl('rect', { x: (i * bw + gap / 2).toFixed(2), y: (H - h).toFixed(2), width: (bw - gap).toFixed(2), height: h.toFixed(2), class: 'vs-bar' });
      const t = svgEl('title');
      t.textContent = shortDate(d.day) + ': ' + plural(d.visitors, 'visitor', 'visitors');
      r.append(t);
      svg.append(r);
    });
    svg.append(svgEl('line', { x1: 0, y1: H - 0.5, x2: W, y2: H - 0.5, class: 'vs-base', 'vector-effect': 'non-scaling-stroke' }));
    return { svg, top };
  }
  function vsRow(label, sub, right) {
    const li = make('li');
    const what = make('span', 'what');
    what.append(make('b', null, label));
    if (sub) what.append(make('small', null, sub));
    li.append(what, make('span', 'vs-n', right));
    return li;
  }
  const vsTimes = (n) => (n === 1 ? 'once' : vsNum(n) + ' times');
  function renderVisits() {
    const sec = $('#sec-visits');
    const v = visits;
    sec.classList.toggle('vs-soon', !v && visitsSoon);
    if (!v && visitsSoon) { $('#vs-lede').textContent = 'Counting starts when your site launches.'; setHidden(sec, false); if (me) renderGlance(); return; }
    if (!v) { setHidden(sec, true); if (me) renderGlance(); return; }
    $('#vs-lede').textContent = visitsLede(v);
    const cmp = vsComparable(v);
    const since = v.since && v.since > v.from ? 'since ' + shortDate(v.since) : 'the last 30 days';
    const cells = [
      ['Visitors', vsNum(v.visitors), cmp ? 'the 30 days before: ' + vsNum(v.before.visitors) : since],
      ['Page loads', vsNum(v.views), cmp ? 'the 30 days before: ' + vsNum(v.before.views) : since]
    ];
    $('#vs-glance').replaceChildren(...cells.map(([label, big, small]) => {
      const d = make('div');
      d.append(make('dt', null, label), make('dd', null, big), make('dd', 'd', small));
      return d;
    }));
    const chart = visitsChart(v);
    $('#vs-chart').replaceChildren(chart.svg);
    $('#vs-cap').textContent = chart.top.visitors ? 'Visitors each day. The busiest: ' + shortDate(chart.top.day) + ', with ' + vsNum(chart.top.visitors) + '.' : 'Visitors each day';
    $('#vs-axis-from').textContent = shortDate(v.daily.length ? v.daily[0].day : v.from);
    $('#vs-axis-to').textContent = shortDate(v.daily.length ? v.daily[v.daily.length - 1].day : v.to);
    $('#vs-pages').replaceChildren(...v.pages.map((p) => vsRow(p.path === '/' ? 'Home page' : p.path, '', vsTimes(p.views))));
    setHidden($('#vs-pages'), !v.pages.length);
    setHidden($('#vs-pages-none'), v.pages.length > 0);
    $('#vs-from').replaceChildren(...v.hosts.map((h) => {
      const known = VS_NAMES.find(([re]) => re.test(h.host));
      return vsRow(known ? known[1] : h.host, known ? h.host : '', vsTimes(h.views));
    }));
    setHidden($('#vs-from'), !v.hosts.length);
    setHidden($('#vs-from-none'), v.hosts.length > 0);
    const all = v.devices.phone + v.devices.tablet + v.devices.desktop;
    const devs = VS_DEVICES.map(([k, label]) => [label, v.devices[k]]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    $('#vs-devices').replaceChildren(...devs.map(([label, n]) => vsRow(label, plural(n, 'visitor', 'visitors'), (Math.round((n / all) * 100) || 'under 1') + '%')));
    setHidden($('#vs-devices'), !devs.length);
    setHidden($('#vs-devices-none'), devs.length > 0);
    setHidden(sec, false);
    if (me) renderGlance();
  }

  /* ---- how you show up on Google (Nov 4 2026) ----
     Search Console numbers for their own site: this month next to last month, the phrases and pages that brought people.
     Hidden unless the server sends them (switch portal_google, the site tracked, they have not stopped it, a month is in).
     A privacy drop-down stops or restarts tracking and deletes the past numbers (two confirmations). Hub: webfaery-google-lib.js. */
  let googleOff = false; // they stopped tracking: only the privacy drop-down shows, with the way back on
  let google = null;   // { months: [ { month, clicks, impressions, position, queries, pages } ] } (cleaned), newest first
  const G_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const gMonth = (m) => (/^\d{4}-(0[1-9]|1[0-2])$/.test(m || '') ? G_MONTHS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4) : '');
  async function loadGoogle() {
    if (typeof api.google !== 'function') { google = null; renderGoogle(); return; }
    try {
      const d = await api.google();
      google = cleanGoogle(d);
      googleOff = !google && !!d && d.opted_out === true;
      renderGoogle();
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      if (!google) $('#sec-google').hidden = true;
    }
  }
  function cleanGoogle(d) {
    const g = d && typeof d === 'object' && d.google && typeof d.google === 'object' ? d.google : null;
    const list = g ? arr(g.months).slice(0, 2) : [];
    const months = list.map((x) => {
      if (!x || typeof x !== 'object' || !gMonth(x.month)) return null;
      const top = (v) => arr(v).slice(0, 5).map((y) => (y && typeof y === 'object' && cleanLine(y.k, 200) ? { k: cleanLine(y.k, 200), clicks: vsCount(y.clicks), impressions: vsCount(y.impressions) } : null)).filter(Boolean);
      return { month: x.month, clicks: vsCount(x.clicks), impressions: vsCount(x.impressions), position: Math.max(0, Math.round((+x.position || 0) * 10) / 10), queries: top(x.queries), pages: top(x.pages) };
    }).filter(Boolean);
    return months.length ? { months } : null;
  }
  function renderGoogle() {
    const sec = $('#sec-google');
    const g = google;
    sec.classList.toggle('gg-off', googleOff);
    ['#gg-glance', '#gg-lede-wrap', '#gg-data'].forEach((id) => setHidden($(id), googleOff));
    $('#gg-stop').textContent = googleOff ? 'Turn tracking back on' : 'Stop tracking my site';
    $('#gg-wipe').hidden = googleOff;
    if (googleOff) { $('#gg-lede').textContent = 'Tracking is stopped. No numbers are being collected.'; setHidden($('#gg-lede-wrap'), false); setHidden(sec, false); return; }
    if (!g) { setHidden(sec, true); return; }
    const cur = g.months[0], prev = g.months[1] || null;
    $('#gg-lede').textContent = cur.clicks === 0
      ? 'Google did not send anyone to your site in ' + gMonth(cur.month) + '.'
      : 'In ' + gMonth(cur.month) + ', Google sent people to your site ' + vsTimes(cur.clicks) + '.';
    const vs = (key) => (prev ? 'the month before: ' + vsNum(prev[key]) : gMonth(cur.month));
    const cells = [
      ['Visits from Google', vsNum(cur.clicks), vs('clicks')],
      ['Times you appeared', vsNum(cur.impressions), vs('impressions')],
      ['Average spot', cur.position ? String(cur.position) : 'none yet', cur.position ? 'lower is closer to the top' : gMonth(cur.month)]
    ];
    $('#gg-glance').replaceChildren(...cells.map(([label, big, small]) => {
      const d = make('div');
      d.append(make('dt', null, label), make('dd', null, big), make('dd', 'd', small));
      return d;
    }));
    const rows = (id, none, items, pages) => {
      $(id).replaceChildren(...items.map((x) => vsRow(pages && x.k === '/' ? 'Home page' : x.k, '', vsTimes(x.clicks))));
      setHidden($(id), !items.length);
      setHidden($(none), items.length > 0);
    };
    rows('#gg-queries', '#gg-queries-none', cur.queries, false);
    rows('#gg-pages', '#gg-pages-none', cur.pages, true);
    setHidden(sec, false);
  }
  async function googlePrivacy(body, doneWord) {
    const note = $('#gg-note');
    try {
      await api.googlePrivacy(body);
      note.textContent = doneWord;
      await loadGoogle();
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      note.textContent = words(err) || 'That did not go through. Please try again in a moment.';
    }
  }
  // asks in the row: each tap moves to the next question, a pause puts the button back
  function askSteps(btn, steps, then) {
    const label = btn.textContent;
    let i = 0, timer = 0;
    const reset = () => { i = 0; btn.textContent = label; btn.classList.remove('armed'); };
    btn.addEventListener('click', () => {
      clearTimeout(timer);
      if (i < steps.length) { btn.textContent = steps[i++]; btn.classList.add('armed'); timer = setTimeout(reset, 8000); return; }
      reset();
      then();
    });
    return reset;
  }
  function wireGoogle() {
    const stop = $('#gg-stop'), wipe = $('#gg-wipe');
    if (!stop || stop.dataset.wired) return;
    stop.dataset.wired = '1';
    const stopSteps = ['Tap again to stop tracking'];
    stop.addEventListener('click', (ev) => {
      if (!googleOff) return;
      ev.stopImmediatePropagation();
      googlePrivacy({ off: false }, 'Done. Tracking is back on; numbers appear after the next monthly update.');
    }, true);
    askSteps(stop, stopSteps, () => { googlePrivacy({ off: true }, 'Done. No new numbers will be collected.'); });
    askSteps(wipe, ['Tap again to delete the past numbers', 'This cannot be undone. Tap once more'], () => { googlePrivacy({ wipe: true }, 'Done. The past numbers are deleted.'); });
  }

  /* ---- your receipts (Oct 15 2026) ----
     A receipts box, not accounting or tax advice. Only for a client Taya switched it on for: the server answers
     receipts: null for everyone else, and the section and its tab stay hidden. Three tabs, each with its own address
     (#receipts-add, -month, -export). Add: take or choose a photo (the page makes it smaller first, since the server
     can't), the server keeps it as a draft and reads it, and what it read fills the fields; nothing is saved until
     they check it and tap Save. Or they type one in. This month: a calm ledger of a month, tap a row to change or
     delete it. Export: a month's CSV for their bookkeeper. One form (#f-rc) does adding and changing: for a change it
     moves under the row. Every call goes through rcCall / rcBlob, the one place this part signs in. Hub DEPLOY.md
     section 74. */
  let rc = null;              // the month as the server last sent it (cleaned)
  let rcBusy = false;
  let rcTab = 'add';
  let rcTabsReady = false;
  let rcMode = '';            // '' (closed), 'add' or 'edit'
  let rcDraft = '';           // the draft row the photo made, until it is saved or let go
  let rcEditing = null;       // the receipt being changed
  let rcAnyway = false;       // they saw the "looks like one you saved" note and said save it anyway
  let rcPicUrl = '';
  const RC_TABS = ['add', 'month', 'export'];
  const RC_CATS = { supplies: 'Supplies', tools: 'Tools and equipment', rent: 'Rent and studio', advertising: 'Advertising', insurance: 'Insurance', fees: 'Fees', other: 'Other' };
  const RC_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const RC_MAX_CHARS = 2700000; // the photo as sent (the server takes 2 MB of photo)
  const RC_ID = /^[a-z0-9]{15}$/;
  const rcDay = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(str(s, 10)) ? str(s, 10) : '');
  const rcMonthOk = (s) => /^\d{4}-(0[1-9]|1[0-2])$/.test(str(s, 7));
  const rcMonthName = (m) => (rcMonthOk(m) ? RC_MONTHS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4) : '');
  const rcMoney = (c) => '$' + (Math.max(0, +c || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // what someone typed as a total: 24.95, $24.95, 1,024.50 -> whole cents, or 0 when it isn't an amount
  const rcCents = (v) => {
    const s = String(v || '').replace(/[$,\s]/g, '');
    if (!/^\d{1,6}(\.\d{1,2})?$/.test(s)) return 0;
    const c = Math.round(parseFloat(s) * 100);
    return c > 0 && c <= 99999999 ? c : 0;
  };
  const rcAmountText = (c) => (c > 0 ? (c / 100).toFixed(2) : '');
  function cleanRcRow(r) {
    if (!r || typeof r !== 'object' || !RC_ID.test(str(r.id, 15))) return null;
    const fn = cleanLine(r.file_name, 120);
    return {
      id: str(r.id, 15), date: rcDay(r.date), vendor: cleanLine(r.vendor, 120),
      amount_cents: Number.isInteger(r.amount_cents) && r.amount_cents >= 0 ? r.amount_cents : 0,
      category: Object.prototype.hasOwnProperty.call(RC_CATS, r.category) ? r.category : 'other', note: cleanText(r.note, 500),
      photo: !!r.photo, file_name: /^[a-z0-9.-]+$/.test(fn) ? fn : '', maybe_same: !!r.maybe_same
    };
  }
  function cleanRc(d) {
    if (!d || typeof d !== 'object' || !d.receipts || typeof d.receipts !== 'object') return null;
    const x = d.receipts, rd = x.reads && typeof x.reads === 'object' ? x.reads : {};
    const n = (v) => (Number.isInteger(v) && v >= 0 ? Math.min(v, 100000) : 0);
    const thisMonth = rcMonthOk(x.this_month) ? str(x.this_month, 7) : todayISO.slice(0, 7);
    const months = arr(x.months).filter(rcMonthOk).slice(0, 60).map((m) => str(m, 7));
    if (!months.includes(thisMonth)) months.unshift(thisMonth);
    return {
      month: rcMonthOk(x.month) ? str(x.month, 7) : thisMonth, this_month: thisMonth, months: months.sort().reverse(),
      rows: arr(x.rows).slice(0, 500).map(cleanRcRow).filter(Boolean),
      reads: { used: n(rd.used), cap: n(rd.cap), left: n(rd.left) }, reader: !!x.reader
    };
  }
  async function loadReceipts(month) {
    if (rcBusy) return;
    rcBusy = true;
    try {
      rc = cleanRc(await rcCall('/mine', month ? { month } : {}));
      renderRc();
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      if (!rc) $('#sec-receipts').hidden = true; // a quiet refresh that misses keeps what's on screen
    } finally { rcBusy = false; }
  }
  function rcMonthOptions(sel, want) {
    const opts = rc.months.map((m) => { const o = make('option', null, rcMonthName(m)); o.value = m; return o; });
    sel.replaceChildren(...opts);
    sel.value = rc.months.includes(want) ? want : rc.this_month;
  }
  function renderRc() {
    const sec = $('#sec-receipts');
    if (!rc) { setHidden(sec, true); return; }
    rcMonthOptions($('#in-rc-month'), rc.month);
    if (document.activeElement !== $('#in-rc-exmonth')) rcMonthOptions($('#in-rc-exmonth'), $('#in-rc-exmonth').value || rc.this_month);
    $('#rc-tab-month').textContent = rc.month === rc.this_month ? 'This month' : rcMonthName(rc.month).split(' ')[0];
    rcReadsLine();
    if (rcMode !== 'edit') rcList();
    setHidden(sec, false);
    if (!rcTabsReady) {
      rcTabsReady = true;
      const h = rcHashTab();
      if (h) selectRcTab(h, false, true);
    }
  }
  function rcReadsLine() {
    const p = $('#rc-reads');
    if (!rc || !rc.reader) { p.hidden = true; return; }
    p.textContent = rc.reads.left > 0
      ? 'Photo reading: ' + rc.reads.left + ' of ' + rc.reads.cap + ' left this month.'
      : 'This month’s ' + rc.reads.cap + ' photo reads are used up. You can still add a photo and type in what it says.';
    p.hidden = false;
  }
  function rcList() {
    const rows = rc.rows;
    const total = rows.reduce((s, r) => s + r.amount_cents, 0);
    $('#rc-total').textContent = rows.length ? plural(rows.length, 'receipt', 'receipts') + ' in ' + rcMonthName(rc.month) + ', ' + rcMoney(total) + ' in all.' : '';
    setHidden($('#rc-total'), !rows.length);
    const same = rows.filter((r) => r.maybe_same).length;
    $('#rc-same-note').textContent = same ? 'These look like the same receipt saved twice. Tap one to check, and delete the extra.' : '';
    setHidden($('#rc-same-note'), !same);
    $('#rc-list').replaceChildren(...rows.map(rcRow));
    setHidden($('#rc-list'), !rows.length);
    setHidden($('#rc-empty'), rows.length > 0);
  }
  function rcRow(r) {
    const li = make('li', 'rc-li');
    li.dataset.id = r.id;
    const b = make('button', 'rc-row');
    b.type = 'button';
    b.append(make('span', 'rc-d', shortDate(r.date)));
    const what = make('span', 'what');
    what.append(make('b', null, r.vendor || 'No name yet'));
    what.append(make('small', null, RC_CATS[r.category] + (r.note ? ', ' + r.note.split('\n')[0].slice(0, 60) : '')));
    if (r.maybe_same) what.append(make('small', 'rc-twice', 'Looks like one saved twice'));
    b.append(what, make('span', 'rc-a', rcMoney(r.amount_cents)));
    b.setAttribute('aria-label', shortDate(r.date) + ', ' + (r.vendor || 'no name yet') + ', ' + rcMoney(r.amount_cents) + ', ' + RC_CATS[r.category] + (r.maybe_same ? ', looks like one saved twice' : '') + '. Change or delete');
    b.addEventListener('click', () => rcOpenEdit(r, li));
    li.append(b);
    return li;
  }

  // ---- the form: adding and changing
  function rcShowErr(which, text) {
    const map = { date: ['#in-rc-date', '#rc-date-err'], vendor: ['#in-rc-vendor', '#rc-vendor-err'], amount: ['#in-rc-amount', '#rc-amount-err'], note: ['#in-rc-note', '#rc-note-err'] };
    const [inp, err] = map[which];
    $(err).textContent = text || '';
    $(err).hidden = !text;
    if (text) $(inp).setAttribute('aria-invalid', 'true'); else $(inp).removeAttribute('aria-invalid');
  }
  function rcClearForm() {
    ['date', 'vendor', 'amount', 'note'].forEach((k) => rcShowErr(k, ''));
    $('#in-rc-date').value = '';
    $('#in-rc-vendor').value = '';
    $('#in-rc-amount').value = '';
    $('#in-rc-cat').value = 'other';
    $('#in-rc-note').value = '';
    $('#rc-status').textContent = '';
    $('#rc-err').hidden = true;
    $('#rc-same').hidden = true;
    rcAnyway = false;
    rcPic('');
  }
  function rcPic(url) {
    if (rcPicUrl && rcPicUrl.startsWith('blob:')) URL.revokeObjectURL(rcPicUrl);
    rcPicUrl = url;
    if (url) $('#rc-pic-img').src = url; else $('#rc-pic-img').removeAttribute('src');
    $('#rc-pic').hidden = !url;
  }
  function rcFill(r) {
    $('#in-rc-date').value = r.date || '';
    $('#in-rc-vendor').value = r.vendor || '';
    $('#in-rc-amount').value = rcAmountText(r.amount_cents);
    $('#in-rc-cat').value = Object.prototype.hasOwnProperty.call(RC_CATS, r.category) ? r.category : 'other';
    $('#in-rc-note').value = r.note || '';
  }
  function rcOpenAdd() {
    rcCloseForm(false);
    rcMode = 'add';
    rcClearForm();
    $('#rc-form-h').textContent = 'A new receipt';
    $('#b-rc-delete').hidden = true;
    $('#b-rc-photo').hidden = true;
    $('#rc-start').hidden = true;
    $('#f-rc').hidden = false;
  }
  function rcOpenEdit(r, li) {
    if (rcMode === 'edit' && rcEditing && rcEditing.id === r.id) { rcCloseForm(true); return; }
    rcCloseForm(false);
    rcMode = 'edit';
    rcEditing = r;
    rcClearForm();
    rcFill(r);
    $('#rc-form-h').textContent = 'Change this receipt';
    $('#b-rc-delete').hidden = false;
    $('#b-rc-delete').textContent = 'Delete';
    $('#b-rc-photo').hidden = !r.photo;
    const holder = make('li', 'rc-edit-li');
    li.after(holder);
    holder.append($('#f-rc'));
    li.querySelector('.rc-row').setAttribute('aria-expanded', 'true');
    $('#f-rc').hidden = false;
    focusEl($('#rc-form-h'), true);
    if (r.photo) {
      rcBlob('/file', { id: r.id }).then((blob) => {
        if (rcMode === 'edit' && rcEditing && rcEditing.id === r.id) rcPic(URL.createObjectURL(blob));
      }).catch((e) => { if (e.code === 'signed_out') quietSignOut(true); });
    }
  }
  // close the form and put it back in Add; a photo's draft that wasn't saved is let go (letGo) on the server too
  function rcCloseForm(focusBack) {
    const wasEdit = rcMode === 'edit' && rcEditing ? rcEditing.id : '';
    if (rcDraft) { const id = rcDraft; rcDraft = ''; rcCall('/remove', { id }).catch(() => {}); }
    rcMode = '';
    rcEditing = null;
    const f = $('#f-rc');
    f.hidden = true;
    const holder = f.closest('.rc-edit-li');
    $('#rc-form-home').append(f);
    if (holder) holder.remove();
    $$('#rc-list .rc-row[aria-expanded]').forEach((b) => b.removeAttribute('aria-expanded'));
    rcClearForm();
    $('#rc-start').hidden = false;
    if (focusBack) {
      const row = wasEdit && $('#rc-list li[data-id="' + wasEdit + '"] .rc-row');
      focusEl(row || $('#b-rc-camera'));
    }
  }
  function rcReset() {
    rc = null;
    rcTabsReady = false;
    if (rcDraft) rcDraft = ''; // signed out: the server lets it go by itself after a day
    rcCloseForm(false);
    $('#sec-receipts').hidden = true;
  }

  // ---- a photo: made smaller here (the server can't), then read
  const rcFail = (code) => { const e = new Error(code); e.code = 'input'; e.reason = code; return e; };
  async function rcShrink(file) {
    if (file.type && !/^image\//.test(file.type)) throw rcFail('type');
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(rcFail('type')); i.src = url; });
      const w0 = img.naturalWidth, h0 = img.naturalHeight;
      if (!w0 || !h0) throw rcFail('type');
      for (const [side, q] of [[1600, 0.82], [1200, 0.72], [900, 0.62]]) {
        const k = Math.min(1, side / Math.max(w0, h0));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(w0 * k));
        c.height = Math.max(1, Math.round(h0 * k));
        const g = c.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        const data = c.toDataURL('image/jpeg', q);
        if (data.length <= RC_MAX_CHARS) return data;
      }
      throw rcFail('size');
    } finally { URL.revokeObjectURL(url); }
  }
  const RC_READ = {
    '': 'Here’s what the photo says, as best it could be read. Check each one, fix anything that’s off, then Save.',
    cap: 'This month’s photo reads are used up, so this one wasn’t read. Your photo is kept: type in the date, where it’s from and the total, then Save.',
    off: 'Photo reading is resting right now. Your photo is kept with it: type in the date, where it’s from and the total, then Save.',
    busy: 'Photo reading is resting right now. Your photo is kept with it: type in the date, where it’s from and the total, then Save.',
    unreadable: 'That photo was hard to read. It’s kept with the receipt: type in the date, where it’s from and the total, then Save. A flat, bright photo reads best.',
    not_receipt: 'That doesn’t look like a receipt. If it is one, type in what it says and Save. Or tap Not now and try another photo.',
    skipped: 'Your photo is kept with it. Type in the date, where it’s from and the total, then Save.'
  };
  const rcSameWords = (rows) => rows.map(cleanRcRow).filter(Boolean)
    .map((r) => [shortDate(r.date), r.vendor, rcMoney(r.amount_cents)].filter(Boolean).join(', ')).join('; ');
  async function rcOnPhoto(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file || !rc) return;
    rcOpenAdd();
    const save = $('#b-rc-save');
    setBusy(save, true, 'Reading…');
    busy++;
    $('#rc-status').textContent = 'Reading your photo…';
    focusEl($('#rc-form-h'), true);
    try {
      const data = await rcShrink(file);
      rcPic(data);
      const d = await rcCall('/photo', { image: data, read: rc.reads.left > 0 || !rc.reader });
      const r = cleanRcRow(d.receipt);
      if (!r || rcMode !== 'add') { if (r) rcCall('/remove', { id: r.id }).catch(() => {}); return; }
      rcDraft = r.id;
      const g = d.read && typeof d.read === 'object' ? cleanRcRow(Object.assign({ id: r.id }, d.read)) : null;
      if (g) rcFill(g);
      if (!$('#in-rc-date').value) $('#in-rc-date').value = todayISO;
      const why = Object.prototype.hasOwnProperty.call(RC_READ, d.why) ? d.why : (g ? '' : 'skipped');
      let said = RC_READ[why];
      if (d.same_photo) said += ' You saved this same photo before: ' + rcSameWords([d.same_photo]) + '.';
      $('#rc-status').textContent = said;
      announce(said);
      if (d.reads && typeof d.reads === 'object') { rc.reads = cleanRc({ receipts: { reads: d.reads } }).reads; rcReadsLine(); }
      $('#in-rc-date').focus();
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      $('#rc-status').textContent = rcWords(err) + ' You can type it in below.';
      rcPic('');
      if (!$('#in-rc-date').value) $('#in-rc-date').value = todayISO;
    } finally { setBusy(save, false); busy = Math.max(0, busy - 1); }
  }

  // ---- saving
  async function rcOnSave(ev) {
    if (ev) ev.preventDefault();
    const save = $('#b-rc-save');
    if (save.getAttribute('aria-busy') === 'true' || !rcMode) return;
    ['date', 'vendor', 'amount', 'note'].forEach((k) => rcShowErr(k, ''));
    $('#rc-err').hidden = true;
    const date = $('#in-rc-date').value;
    const vendor = cleanLine($('#in-rc-vendor').value, 200);
    const cents = rcCents($('#in-rc-amount').value);
    const note = cleanText($('#in-rc-note').value, 600);
    let first = null;
    if (!rcDay(date)) { rcShowErr('date', 'Add the date on the receipt.'); first = first || '#in-rc-date'; }
    if (!vendor) { rcShowErr('vendor', 'Add where it’s from, like the shop’s name.'); first = first || '#in-rc-vendor'; }
    else if (vendor.length > 120) { rcShowErr('vendor', 'That name is a bit long. 120 characters fit.'); first = first || '#in-rc-vendor'; }
    if (!cents) { rcShowErr('amount', 'Add the total, like 24.95.'); first = first || '#in-rc-amount'; }
    if (note.length > 500) { rcShowErr('note', 'That note is a bit long. 500 characters fit.'); first = first || '#in-rc-note'; }
    if (first) { $(first).focus(); return; }
    const body = { date, vendor, amount_cents: cents, category: $('#in-rc-cat').value, note };
    if (rcAnyway) body.anyway = true;
    let path = '/save';
    if (rcMode === 'edit' && rcEditing) { path = '/edit'; body.id = rcEditing.id; } else if (rcDraft) body.id = rcDraft;
    setBusy(save, true, 'Saving…');
    busy++;
    try {
      const d = await rcCall(path, body);
      const r = cleanRcRow(d.receipt);
      rcDraft = '';
      const wasEdit = rcMode === 'edit';
      rcCloseForm(false);
      const month = r ? r.date.slice(0, 7) : rc.month;
      toast(wasEdit ? 'Saved.' : month === rc.this_month ? 'Saved. It’s in This month.' : 'Saved, in ' + rcMonthName(month) + '.');
      await loadReceipts(wasEdit ? rc.month : month);
      focusEl(wasEdit && r ? $('#rc-list li[data-id="' + r.id + '"] .rc-row') || $('#rc-tab-month') : $('#b-rc-camera'), true);
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      if (err.rc === 'maybe_same') {
        $('#rc-same-text').textContent = 'This looks like one you already saved: ' + rcSameWords(err.same) + '. Save it anyway?';
        $('#rc-same').hidden = false;
        focusEl($('#rc-same-text'));
        announce($('#rc-same-text').textContent);
        return;
      }
      if (err.code === 'input' && err.field) {
        const k = { date: 'date', vendor: 'vendor', amount_cents: 'amount', note: 'note' }[err.field];
        if (k) {
          rcShowErr(k, k === 'date' ? 'Check the date: it can’t be later than today.' : k === 'vendor' ? 'Add where it’s from, like the shop’s name.' : k === 'amount' ? 'Add the total, like 24.95.' : 'That note is a bit long. 500 characters fit.');
          $({ date: '#in-rc-date', vendor: '#in-rc-vendor', amount: '#in-rc-amount', note: '#in-rc-note' }[k]).focus();
          return;
        }
      }
      if (err.code === 'not_found') { rcDraft = ''; rcCloseForm(true); toast('That one isn’t here anymore. Try again, or type it in.'); loadReceipts(rc.month); return; }
      $('#rc-err').textContent = rcWords(err);
      $('#rc-err').hidden = false;
      focusEl($('#rc-err'));
    } finally { setBusy(save, false); busy = Math.max(0, busy - 1); }
  }
  async function rcOnDelete() {
    const b = $('#b-rc-delete');
    if (!rcEditing || b.getAttribute('aria-busy') === 'true') return;
    if (b.textContent !== 'Yes, delete it') { b.textContent = 'Yes, delete it'; b.classList.add('nl-sure'); return; }
    b.setAttribute('aria-busy', 'true');
    try {
      await rcCall('/remove', { id: rcEditing.id });
      rcCloseForm(false);
      toast('Deleted.');
      await loadReceipts(rc.month);
      focusEl($('#rc-tab-month'), true);
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      toast(rcWords(err));
    } finally { b.removeAttribute('aria-busy'); b.classList.remove('nl-sure'); b.textContent = 'Delete'; }
  }
  function rcSaveFile(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = make('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 120000);
  }
  async function rcOnPhotoSave() {
    const b = $('#b-rc-photo');
    if (!rcEditing || b.getAttribute('aria-busy') === 'true') return;
    b.setAttribute('aria-busy', 'true');
    try { rcSaveFile(await rcBlob('/file', { id: rcEditing.id }), rcEditing.file_name || 'receipt.jpg'); } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      toast(rcWords(err));
    } finally { b.removeAttribute('aria-busy'); }
  }
  async function rcOnCsv() {
    const b = $('#b-rc-csv');
    const month = $('#in-rc-exmonth').value;
    if (!rcMonthOk(month) || b.getAttribute('aria-busy') === 'true') return;
    setBusy(b, true, 'Getting it…');
    try {
      rcSaveFile(await rcBlob('/export', { month }), 'receipts-' + month + '.csv');
      toast('Downloaded ' + rcMonthName(month) + '.');
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(true); return; }
      toast(rcWords(err));
    } finally { setBusy(b, false); }
  }

  // ---- the tabs
  const rcHashTab = () => { const m = /^#receipts-([a-z]+)$/.exec(location.hash || ''); return m && RC_TABS.includes(m[1]) ? m[1] : ''; };
  function selectRcTab(key, focus, fromHash) {
    if (!RC_TABS.includes(key)) key = 'add';
    rcTab = key;
    $$('#sec-receipts .rc-tab').forEach((t) => {
      const on = t.dataset.tab === key;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    $$('#sec-receipts .rc-panel').forEach((p) => { p.hidden = p.id !== 'rc-p-' + key; });
    if (!fromHash) { try { history.replaceState(null, '', location.pathname + location.search + '#receipts-' + key); } catch (e) { /* fine */ } }
    if (focus) focusEl($('#rc-tab-' + key));
  }
  function onRcTabKey(ev) {
    const i = RC_TABS.indexOf(rcTab);
    let n = -1;
    if (ev.key === 'ArrowRight') n = (i + 1) % RC_TABS.length;
    else if (ev.key === 'ArrowLeft') n = (i + RC_TABS.length - 1) % RC_TABS.length;
    else if (ev.key === 'Home') n = 0;
    else if (ev.key === 'End') n = RC_TABS.length - 1;
    if (n < 0) return;
    ev.preventDefault();
    selectRcTab(RC_TABS[n], true, false);
  }

  // ---- what people read when something goes sideways here
  function rcWords(e) {
    const r = e && e.reason;
    if (e && e.code === 'input' && r === 'size') return 'That photo is too big to send, even made smaller. Try another one.';
    if (e && e.code === 'input' && r === 'type') return 'That photo can’t be opened here. A JPG or PNG works.';
    if (e && e.rc === 'full') return 'That’s a lot for one month. Email me at ' + TAYA + ' and I’ll make room.';
    if (e && e.code === 'not_found') return 'Your receipts box is resting right now. Email me at ' + TAYA + ' if you need it.';
    return words(e);
  }

  function wireReceipts() {
    $$('#sec-receipts .rc-tab').forEach((t) => {
      t.addEventListener('click', () => selectRcTab(t.dataset.tab, false, false));
      t.addEventListener('keydown', onRcTabKey);
    });
    window.addEventListener('hashchange', () => { const h = rcHashTab(); if (h && rc) selectRcTab(h, false, true); });
    $('#b-rc-camera').addEventListener('click', () => $('#in-rc-camera').click());
    $('#b-rc-choose').addEventListener('click', () => $('#in-rc-choose').click());
    $('#in-rc-camera').addEventListener('change', () => rcOnPhoto($('#in-rc-camera')));
    $('#in-rc-choose').addEventListener('change', () => rcOnPhoto($('#in-rc-choose')));
    $('#b-rc-type').addEventListener('click', () => {
      if (!rc) return;
      rcOpenAdd();
      $('#in-rc-date').value = todayISO;
      $('#in-rc-date').focus();
    });
    $('#f-rc').addEventListener('submit', rcOnSave);
    $('#b-rc-cancel').addEventListener('click', () => rcCloseForm(true));
    $('#b-rc-anyway').addEventListener('click', () => { rcAnyway = true; $('#rc-same').hidden = true; rcOnSave(); });
    $('#b-rc-same-no').addEventListener('click', () => { rcCloseForm(true); toast('Not saved.'); });
    $('#b-rc-delete').addEventListener('click', rcOnDelete);
    $('#b-rc-photo').addEventListener('click', rcOnPhotoSave);
    $('#b-rc-csv').addEventListener('click', rcOnCsv);
    $('#in-rc-month').addEventListener('change', () => { rcCloseForm(false); loadReceipts($('#in-rc-month').value); });
    // a changed field after the "looks like one you saved" note asks again
    ['#in-rc-date', '#in-rc-vendor', '#in-rc-amount'].forEach((s) => $(s).addEventListener('input', () => { rcAnyway = false; $('#rc-same').hidden = true; }));
  }

  /* ---- your critique of Web Faery (Oct 23 2026, hub DEPLOY.md section 128) ----
     A client on a trade or free deal (the server says so with eligible: true) sees one card: six short prompts, each a few
     choices plus Other, and one free box. Every one is optional and saves the moment they answer, so they can leave and
     come back. Send marks it sent and shows the thank you; Change an answer opens it again. Everyone else: the server says
     eligible: false and the card stays hidden. A Studio preview reads it and changes nothing. Words go in as text only. */
  let cq = null; // { prompts, answers, fix, status }
  const cqTimers = {};
  function cqReset() {
    cq = null;
    Object.keys(cqTimers).forEach((k) => { clearTimeout(cqTimers[k]); delete cqTimers[k]; });
    const s = $('#sec-critique');
    if (s) { s.hidden = true; $('#cq-prompts').replaceChildren(); }
  }
  async function loadCritique() {
    if (typeof api.critique !== 'function') { cqReset(); return; }
    try {
      const d = await api.critique();
      if (!d || d.eligible !== true || !Array.isArray(d.prompts)) { cqReset(); return; }
      const prompts = d.prompts.slice(0, 8).map((q) => {
        const key = /^[a-z_]{2,20}$/.test(str(q && q.key, 20)) ? q.key : '';
        const title = cleanLine(q && q.title, 120);
        const choices = arr(q && q.choices).map((c) => cleanLine(c, 60)).filter(Boolean).slice(0, 6);
        return key && title && choices.length ? { key, title, choices } : null;
      }).filter(Boolean);
      const answers = {};
      prompts.forEach((q) => {
        const a = d.answers && d.answers[q.key];
        if (a && typeof a === 'object') answers[q.key] = { choice: cleanLine(a.choice, 60), other: cleanLine(a.other, 400) };
      });
      cq = { prompts, answers, fix: cleanText(d.fix_first, 1500) || '', status: d.status === 'sent' ? 'sent' : 'draft',
        lede: cleanLine(d.intro, 400), thanks: cleanLine(d.thanks, 120) || 'Thank you, this helps a lot.', readOnly: !!d.read_only };
      renderCritique(false);
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      if (!cq) { const s = $('#sec-critique'); if (s) s.hidden = true; }
    }
  }
  function cqSay(text, bad) {
    const st = $('#cq-status'), er = $('#cq-err');
    if (bad) { er.textContent = text; er.hidden = !text; st.textContent = ''; } else { st.textContent = text || ''; er.hidden = true; }
  }
  // one save at a time, in the order they were made: two answers changed together must not write over each other on the server
  let cqChain = Promise.resolve();
  function cqSave(body) {
    if (!cq || cq.readOnly) return Promise.resolve();
    cqChain = cqChain.then(async () => {
      cqSay('Saving…', false);
      try {
        await api.critiqueSave(body);
        if (cq && cq.status === 'sent') { cq.status = 'draft'; renderCritique(true); }
        cqSay('Saved.', false);
      } catch (err) {
        if (err.code === 'signed_out') { quietSignOut(false); return; }
        cqSay('That one did not save. Try once more.', true);
      }
    });
    return cqChain;
  }
  function renderCritique(keepFocus) {
    const sec = $('#sec-critique');
    if (!sec || !cq) return;
    sec.hidden = false;
    $('#cq-lede').textContent = cq.lede;
    const sent = cq.status === 'sent';
    $('#f-cq').hidden = sent;
    $('#cq-thanks').hidden = !sent;
    $('#cq-thanks-line').textContent = cq.thanks;
    if (sent) return;
    const host = $('#cq-prompts');
    if (host.dataset.drawn === '1' && keepFocus) return;
    host.replaceChildren();
    host.dataset.drawn = '1';
    cq.prompts.forEach((q) => {
      const a = cq.answers[q.key] || { choice: '', other: '' };
      const fs = document.createElement('fieldset');
      fs.className = 'cq-q';
      const lg = document.createElement('legend');
      lg.className = 'field-label';
      lg.textContent = q.title;
      fs.append(lg);
      q.choices.concat(['Other']).forEach((c, i) => {
        const id = 'cq-' + q.key + '-' + i;
        const row = document.createElement('div');
        row.className = 'cq-choice';
        const r = document.createElement('input');
        r.type = 'radio'; r.name = 'cq-' + q.key; r.id = id; r.value = c;
        r.checked = a.choice === c;
        r.disabled = cq.readOnly;
        r.addEventListener('change', () => { a.choice = c; cq.answers[q.key] = a; cqSave({ key: q.key, choice: c, other: a.other || '' }); });
        const l = document.createElement('label');
        l.htmlFor = id; l.textContent = c;
        row.append(r, l);
        fs.append(row);
      });
      const w = document.createElement('input');
      w.type = 'text'; w.maxLength = 400; w.autocomplete = 'off';
      w.id = 'cq-' + q.key + '-words';
      w.placeholder = 'In your own words (optional)';
      w.setAttribute('aria-label', q.title + ', in your own words');
      w.value = a.other || '';
      w.disabled = cq.readOnly;
      w.addEventListener('input', () => {
        a.other = w.value; cq.answers[q.key] = a;
        clearTimeout(cqTimers[q.key]);
        cqTimers[q.key] = setTimeout(() => cqSave({ key: q.key, choice: a.choice || '', other: a.other || '' }), 900);
      });
      fs.append(w);
      host.append(fs);
    });
    const fix = $('#in-cq-fix');
    fix.value = cq.fix || '';
    fix.disabled = cq.readOnly;
    $('#b-cq-send').disabled = cq.readOnly;
  }
  function wireCritique() {
    const fix = $('#in-cq-fix');
    if (!fix) return;
    fix.addEventListener('input', () => {
      if (!cq) return;
      cq.fix = fix.value;
      clearTimeout(cqTimers.fix);
      cqTimers.fix = setTimeout(() => cqSave({ key: 'fix_first', text: cq.fix }), 900);
    });
    $('#f-cq').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      if (!cq || cq.readOnly) return;
      const btn = $('#b-cq-send');
      Object.keys(cqTimers).forEach((k) => clearTimeout(cqTimers[k]));
      setBusy(btn, true, 'Sending…');
      try {
        await cqChain;
        await api.critiqueSave({ key: 'fix_first', text: fix.value });
        const d = await api.critiqueSend();
        cq.status = 'sent';
        if (d && d.thanks) cq.thanks = cleanLine(d.thanks, 120) || cq.thanks;
        cqSay('', false);
        renderCritique(false);
        focusEl($('#cq-thanks-line'));
      } catch (err) {
        if (err.code === 'signed_out') { quietSignOut(false); return; }
        cqSay(err && err.code === 'input' ? 'Answer at least one, then send.' : 'That did not send. Try once more.', true);
      } finally { setBusy(btn, false); }
    });
    $('#b-cq-edit').addEventListener('click', () => { if (!cq) return; cq.status = 'draft'; $('#cq-prompts').dataset.drawn = ''; renderCritique(false); focusEl($('#h-critique')); });
  }

  /* ---- your business papers (Oct 15 2026) ----
     Insurance, business license, permits, certifications Taya keeps for them on Web Faery's server (hub DEPLOY.md
     section 73). A ledger row each: the title, the kind and who issued it, their number, the days it is good for, who
     to ask, the notes, and a Download link. A quiet gold "Renews in 3 weeks" line once 30 days or fewer are left (the
     server's reminder emails start then too), and a red line only once one has ended. Only for a client Taya added
     papers for: the server answers papers: [] for everyone else, and the section and its tab stay hidden. The server
     sends only their own active papers (nothing sent from here picks one). Each file comes as a link that works for 30
     minutes; a tap on a link older than 20 asks for fresh ones first. */
  /* (Oct 20 2026, hub DEPLOY.md section 98) They add their own too: "Add a paper" under the list (a file, and if they
     like a name, what it is and a "good until" day), shown only when the server sends `upload` (so with an older
     server the card is exactly as before, and for anyone with no papers it stays hidden). Theirs say "Added by you" and
     have Rename (a small field in the row) and Remove (asks once in the row, not a pop-up); Taya's have neither. Files
     are checked by the server by their real bytes. A Studio preview sees the card with these switched off. */
  let papers = null;         // [{ id, theirs, kind, title, issuer, number, from, until, left, contact, notes, file }] (cleaned)
  let papersAt = 0;          // when they came
  let ppUpload = null;       // { readOnly, eachMb, filesLeft, mbLeft } when the server takes their own papers, else null
  let ppAsk = '';            // the id of their paper whose "Remove it?" shows
  let ppEditing = '';        // the id of their paper whose Rename field shows
  const PP_ID = /^[a-z0-9]{15}$/;
  const PP_FRESH_MS = 20 * 60 * 1000;
  const PP_KINDS = { insurance: 'Insurance', license: 'Business license', permit: 'Permit', certification: 'Certification', other: 'Paper' };
  // only the server's own file links (or, in the preview, the sample's blob) become links
  const ppLink = (l) => {
    const s = str(l, 600);
    if (DEMO && /^blob:https?:\/\/[^\s"'<>]+$/.test(s)) return s;
    return /^\/api\/webfaery\/papers\/file\?p=[a-z0-9]{15}&e=\d{13}&t=[a-f0-9]{64}$/.test(s) ? SERVER + s : '';
  };
  // a full day with its year: "Aug 31, 2027"
  const ppDate = (s) => { const p = dayParts(s); return p && p.m >= 1 && p.m <= 12 ? MON[p.m - 1] + ' ' + p.d + ', ' + p.y : ''; };
  async function loadPapers() {
    if (typeof api.papers !== 'function') { papers = null; renderPapers(); return; }
    try {
      const d = await api.papers();
      papers = cleanPapers(d);
      ppUpload = cleanUpload(d);
      papersAt = Date.now();
      renderPapers();
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      if (!papers) $('#sec-papers').hidden = true; // a quiet refresh that misses keeps what's on screen
    }
  }
  function cleanPapers(d) {
    const list = d && typeof d === 'object' ? arr(d.papers) : [];
    return list.slice(0, 80).map((p) => {
      if (!p || typeof p !== 'object' || !cleanLine(p.title, 120)) return null;
      const f = p.file && typeof p.file === 'object' ? p.file : null;
      const link = f ? ppLink(f.link) : '';
      const theirs = p.added_by === 'client' && PP_ID.test(str(p.id, 20));
      return {
        id: theirs ? p.id : '', theirs,
        kind: Object.prototype.hasOwnProperty.call(PP_KINDS, p.kind) ? p.kind : 'other',
        title: cleanLine(p.title, 120), issuer: cleanLine(p.issuer, 120), number: cleanLine(p.member_or_number, 80),
        from: vsDay(p.valid_from), until: vsDay(p.valid_until),
        left: Number.isInteger(p.days_left) ? p.days_left : null,
        contact: cleanLine(p.contact, 200), notes: cleanText(p.notes, 2000),
        file: link ? { link, type: f.type === 'pdf' || f.type === 'image' ? f.type : 'file', name: cleanLine(f.name, 120) } : null
      };
    }).filter(Boolean);
  }
  // (section 98) the server takes their own papers: how much room is left; null when it doesn't (an older server)
  function cleanUpload(d) {
    const u = d && typeof d === 'object' && d.upload && typeof d.upload === 'object' ? d.upload : null;
    if (!u) return null;
    const n = (v, max) => (Number.isInteger(v) && v >= 0 ? Math.min(v, max) : 0);
    return { readOnly: u.read_only === true || PREVIEW, eachMb: n(u.each_mb, 100) || 10, filesLeft: n(u.files_left, 1000), mbLeft: n(u.mb_left, 100000) };
  }
  // the renewal line: only when it is close (30 days or fewer) or has ended
  function ppDue(p) {
    if (p.left === null || !p.until || p.left > 30) return null;
    if (p.left < 0) return { cls: 'pp-due over', text: 'Ended ' + ppDate(p.until) + '. If you’ve renewed, email me the new copy and I’ll put it here.' };
    if (p.left === 0) return { cls: 'pp-due', text: 'Renews today.' };
    if (p.left === 1) return { cls: 'pp-due', text: 'Renews tomorrow.' };
    const when = p.left < 14 ? p.left + ' days' : Math.round(p.left / 7) + ' weeks';
    return { cls: 'pp-due', text: 'Renews in ' + when + ', on ' + ppDate(p.until) + '.' };
  }
  function ppValid(p) {
    if (p.from && p.until) return ppDate(p.from) + ' to ' + ppDate(p.until);
    if (p.until) return 'Through ' + ppDate(p.until);
    if (p.from) return 'Since ' + ppDate(p.from);
    return '';
  }
  function ppRow(p) {
    const li = make('li', 'pp-item' + (p.theirs ? ' theirs' : ''));
    if (p.theirs) li.dataset.id = p.id;
    const what = make('div', 'what');
    what.append(make('b', null, p.title), make('small', null, [PP_KINDS[p.kind], p.issuer, p.theirs ? 'Added by you' : ''].filter(Boolean).join(' · ')));
    const facts = make('dl', 'pp-facts');
    const fact = (label, value, cls) => {
      if (!value) return;
      const d = make('div');
      d.append(make('dt', null, label), make('dd', cls || null, value));
      facts.append(d);
    };
    fact(p.kind === 'insurance' ? 'Policy or member number' : 'Number', p.number, 'pp-sel');
    fact('Good for', ppValid(p));
    fact(p.kind === 'insurance' ? 'Questions or claims' : 'Questions', p.contact, 'pp-sel');
    if (facts.children.length) what.append(facts);
    if (p.notes) what.append(make('p', 'pp-notes', p.notes));
    const due = ppDue(p);
    if (due) what.append(make('p', due.cls, due.text));
    li.append(what);
    if (p.file || p.theirs) {
      const acts = make('span', 'acts');
      if (p.file) acts.append(ppDownload(p));
      if (p.theirs) ppOwnActs(p, acts);
      li.append(acts);
    }
    if (p.theirs && ppEditing === p.id) li.append(ppRenameForm(p));
    if (p.theirs && ppAsk === p.id) li.append(ppAskRow(p));
    return li;
  }
  // (section 98) Rename and Remove, on their own papers only
  function ppOwnActs(p, acts) {
    const ren = make('button', 'later pp-ren', 'Rename');
    ren.type = 'button';
    ren.setAttribute('aria-label', 'Rename ' + p.title);
    ren.addEventListener('click', () => { ppAsk = ''; ppEditing = p.id; renderPapers(); focusEl($('#in-pp-ren'), true); });
    const rm = make('button', 'later pp-rm', 'Remove');
    rm.type = 'button';
    rm.setAttribute('aria-label', 'Remove ' + p.title);
    rm.addEventListener('click', () => { ppEditing = ''; ppAsk = p.id; renderPapers(); focusEl($('#b-pp-keep'), true); });
    acts.append(ren, rm);
  }
  function ppRenameForm(p) {
    const f = make('form', 'pp-ren-form');
    f.noValidate = true;
    const lab = make('label', 'field-label', 'A new name');
    lab.htmlFor = 'in-pp-ren';
    const inp = make('input');
    inp.id = 'in-pp-ren';
    inp.type = 'text';
    inp.maxLength = 120;
    inp.autocomplete = 'off';
    inp.value = p.title;
    const err = make('p', 'err');
    err.id = 'pp-ren-err';
    err.hidden = true;
    const btns = make('div', 'dc-btns');
    const save = make('button', 'btn small');
    save.type = 'submit';
    save.append(make('span', null, 'Save the name'));
    const no = make('button', 'later', 'Not now');
    no.type = 'button';
    no.addEventListener('click', () => { ppEditing = ''; renderPapers(); ppFocusRow(p.id, '.pp-ren'); });
    btns.append(save, no);
    f.append(lab, inp, err, btns);
    f.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const title = cleanLine(inp.value, 120);
      if (!title) { err.textContent = 'Give it a name first, even a short one.'; err.hidden = false; focusEl(inp); return; }
      if (title === p.title) { ppEditing = ''; renderPapers(); ppFocusRow(p.id, '.pp-ren'); return; }
      setBusy(save, true, 'Saving…');
      try {
        await api.papersRename(p.id, title);
        ppEditing = '';
        await loadPapers();
        toast('Renamed.');
        ppFocusRow(p.id, '.pp-ren');
      } catch (e) {
        if (e.code === 'signed_out') { quietSignOut(false); return; }
        setBusy(save, false);
        err.textContent = ppWords(e);
        err.hidden = false;
      }
    });
    return f;
  }
  function ppAskRow(p) {
    const box = make('div', 'pp-ask');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Remove ' + p.title + '?');
    box.append(make('p', null, 'Remove “' + p.title + '” from your portal? Its file goes too.'));
    const btns = make('div', 'dc-btns');
    const yes = make('button', 'btn small');
    yes.type = 'button';
    yes.append(make('span', null, 'Yes, remove it'));
    const keep = make('button', 'later', 'Keep it');
    keep.type = 'button';
    keep.id = 'b-pp-keep';
    keep.addEventListener('click', () => { ppAsk = ''; renderPapers(); ppFocusRow(p.id, '.pp-rm'); });
    yes.addEventListener('click', async () => {
      setBusy(yes, true, 'Removing…');
      try {
        await api.papersRemove(p.id);
        ppAsk = '';
        await loadPapers();
        toast('Removed.');
        focusEl($('#h-papers'), true);
      } catch (e) {
        if (e.code === 'signed_out') { quietSignOut(false); return; }
        setBusy(yes, false);
        if (e.code === 'not_found') { ppAsk = ''; await loadPapers(); toast('That one was already gone.'); return; }
        toast(ppWords(e));
      }
    });
    btns.append(yes, keep);
    box.append(btns);
    return box;
  }
  function ppFocusRow(id, sel) {
    const li = $$('#pp-list li.theirs').find((x) => x.dataset.id === id);
    const b = li ? $(sel, li) : null;
    if (b) focusEl(b, true);
  }
  // what people read when adding, renaming or removing doesn't go through
  function ppWords(e) {
    const r = e && e.reason;
    const each = (ppUpload && ppUpload.eachMb) || 10;
    if (e && (e.code === 'too_big' || (e.code === 'input' && r === 'size'))) return 'That file is bigger than ' + each + ' MB. A smaller copy, or a PDF of it, will fit.';
    if (e && e.code === 'input' && r === 'type') return 'That kind of file can’t go here. A PDF, a photo, a Word, Excel or PowerPoint file, or plain text works.';
    if (e && e.code === 'input' && r === 'too_many') return 'You’ve added 25 papers, which is all this card holds. Remove one you don’t need, or email it to me at ' + TAYA + '.';
    if (e && e.code === 'input' && r === 'full') return 'Your papers are using all of their 200 MB. Remove one you don’t need, or email it to me at ' + TAYA + '.';
    if (e && e.code === 'input' && r === 'count') return 'Pick one file to add.';
    if (e && e.code === 'input' && e.field === 'valid_until') return 'That “good until” day doesn’t look right. Pick it from the calendar, or leave it empty.';
    if (e && e.code === 'input' && e.field === 'title') return 'Give it a name first, even a short one.';
    if (e && e.code === 'slow_down' && !e.retry) return 'Another file is still on its way. Try again in a moment.';
    if (e && e.code === 'slow_down') return 'That’s a lot of papers in one go. Try again in an hour, or email them to me at ' + TAYA + '.';
    if (e && e.code === 'not_ready') return 'Adding papers is resting right now. Email the copy to me at ' + TAYA + ' and I’ll put it here.';
    return words(e);
  }
  function ppDownload(p) {
    const a = make('a', 'open-btn');
    a.href = p.file.link;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    if (DEMO && p.file.name) a.download = p.file.name;
    a.append(make('span', null, 'Download'), icon('i-down'));
    a.setAttribute('aria-label', 'Download ' + p.title + (p.file.type === 'pdf' ? ' (PDF, opens in a new tab)' : p.file.type === 'image' ? ' (picture, opens in a new tab)' : ' (opens in a new tab)'));
    a.addEventListener('click', (ev) => {
      if (DEMO || Date.now() - papersAt < PP_FRESH_MS) return;
      ev.preventDefault();
      ppFresh(a, p);
    });
    return a;
  }
  // the link has (nearly) run out: a tab is opened during the tap (so phones allow it), filled once fresh links come
  async function ppFresh(a, old) {
    if (a.getAttribute('aria-busy') === 'true') return;
    let win = null;
    try { win = window.open('', '_blank'); } catch (e) { win = null; }
    if (win) { try { win.opener = null; win.document.title = 'Opening…'; win.document.body.textContent = 'Opening your file…'; } catch (e) { /* fine */ } }
    a.setAttribute('aria-busy', 'true');
    try {
      await loadPapers();
      const p = (papers || []).find((x) => (old.theirs ? x.id === old.id : x.title === old.title && x.kind === old.kind) && x.file);
      if (p && win && !win.closed) win.location.href = p.file.link;
      else if (win) win.close();
    } finally { if (document.body.contains(a)) a.removeAttribute('aria-busy'); }
  }
  // shown when there are papers, or (section 98) when the server takes their own; hidden otherwise, as before
  function renderPapers() {
    const sec = $('#sec-papers');
    const list = papers || [];
    if (!list.length && !ppUpload) { setHidden(sec, true); return; }
    if (ppAsk && !list.some((x) => x.theirs && x.id === ppAsk)) ppAsk = '';
    if (ppEditing && !list.some((x) => x.theirs && x.id === ppEditing)) ppEditing = '';
    $('#pp-list').replaceChildren(...list.map(ppRow));
    setHidden($('#pp-list'), !list.length);
    setHidden($('#pp-none'), !!list.length || !ppUpload);
    setHidden($('#pp-add'), !ppUpload);
    if (ppUpload) {
      const full = ppUpload.filesLeft < 1 || ppUpload.mbLeft < 1;
      $('#pp-room').textContent = full
        ? 'Your papers have used all their room (25 files, 200 MB). Remove one you don’t need to add another.'
        : 'Room for ' + plural(ppUpload.filesLeft, 'more file', 'more files') + ', ' + ppUpload.mbLeft + ' MB in all. Only you and I can see them.';
      $('#b-pp-send').disabled = full;
    }
    setHidden(sec, false);
  }

  // ---- (section 98) Add a paper
  function ppOpenForm(open) {
    const f = $('#f-pp');
    f.hidden = !open;
    $('#b-pp-add').setAttribute('aria-expanded', String(open));
    setHidden($('#b-pp-add'), open);
    if (open) { ppErr(''); $('#pp-status').textContent = ''; focusEl($('#pp-form-h')); }
    else { f.reset(); ppErr(''); $('#pp-status').textContent = ''; }
  }
  function ppErr(text) {
    const e = $('#pp-err');
    e.textContent = text;
    e.hidden = !text;
    if (text) focusEl(e, true);
  }
  async function ppOnAdd(ev) {
    if (ev) ev.preventDefault();
    if (!ppUpload || ppUpload.readOnly) return;
    const btn = $('#b-pp-send');
    if (btn.getAttribute('aria-busy') === 'true') return;
    const file = $('#in-pp-file').files && $('#in-pp-file').files[0];
    if (!file) { ppErr('Pick a file first.'); return; }
    if (file.size > ppUpload.eachMb * 1024 * 1024) { ppErr(ppWords({ code: 'input', reason: 'size' })); return; }
    if (ppUpload.filesLeft < 1) { ppErr(ppWords({ code: 'input', reason: 'too_many' })); return; }
    const until = $('#in-pp-until').value;
    if (until && !/^\d{4}-\d{2}-\d{2}$/.test(until)) { ppErr(ppWords({ code: 'input', field: 'valid_until' })); return; }
    const fields = [];
    const title = cleanLine($('#in-pp-name').value, 120);
    if (title) fields.push(['title', title]);
    if (Object.prototype.hasOwnProperty.call(PP_KINDS, $('#in-pp-kind').value)) fields.push(['kind', $('#in-pp-kind').value]);
    if (until) fields.push(['valid_until', until]);
    ppErr('');
    setBusy(btn, true, 'Adding…');
    const status = $('#pp-status');
    status.textContent = 'Sending your file…';
    try {
      const d = await api.papersAdd(fields, file, (f) => { status.textContent = 'Sending your file… ' + Math.min(99, Math.round(f * 100)) + '%'; });
      const id = d && d.paper && PP_ID.test(str(d.paper.id, 20)) ? d.paper.id : '';
      setBusy(btn, false);
      ppOpenForm(false);
      await loadPapers();
      toast('Added. It’s in your papers now.');
      if (id) ppFocusRow(id, '.pp-ren'); else focusEl($('#b-pp-add'), true);
    } catch (e) {
      setBusy(btn, false);
      status.textContent = '';
      if (e.code === 'signed_out') { quietSignOut(false); return; }
      ppErr(ppWords(e));
    }
  }
  function wirePapers() {
    $('#b-pp-add').addEventListener('click', () => ppOpenForm(true));
    $('#b-pp-cancel').addEventListener('click', () => { ppOpenForm(false); focusEl($('#b-pp-add'), true); });
    $('#f-pp').addEventListener('submit', ppOnAdd);
    $('#in-pp-file').addEventListener('change', () => {
      const f = $('#in-pp-file').files && $('#in-pp-file').files[0];
      ppErr(f && ppUpload && f.size > ppUpload.eachMb * 1024 * 1024 ? ppWords({ code: 'input', reason: 'size' }) : '');
    });
  }

  /* ---- Resources (Oct 21 2026, hub DEPLOY.md section 101) ----
     Short how-to videos and guides Taya made (finding and verifying their Google profile, setting hours, answering a
     review, adding a photo, and more later), the same for every client. The server sends only the ones she approved,
     already in order (topic, then her order, then title); with none it answers resources: [] and the section and its
     tab stay hidden. A ledger row each, under a plain heading per topic: the title, one line about it, and Watch (a
     video) or Read (a guide), a plain link that opens in a new tab. Nothing is embedded and no outside script runs.
     Only https links on the hosts the server allows become links (checked again here). A Studio preview reads it too. */
  let resources = null;      // [{ id, title, summary, url, kind, topic }] (cleaned), or null before the first load
  const RS_TOPICS = ['google', 'email', 'site', 'shop', 'booking', 'other'];
  const RS_HEADS = { google: 'Your Google profile', email: 'Email', site: 'Your site', shop: 'Your shop', booking: 'Bookings', other: 'More' };
  const RS_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtube-nocookie.com', 'youtube-nocookie.com',
    'vimeo.com', 'www.vimeo.com', 'player.vimeo.com', 'loom.com', 'www.loom.com', 'webfaery.love', 'www.webfaery.love', 'bookings.gardenfaery.love'];
  const rsLink = (u) => {
    const s = str(u, 300);
    const m = /^https:\/\/([a-z0-9.-]+)(?::443)?(?:[/?#][^\s"\x27<>\\]*)?$/.exec(s);
    return m && RS_HOSTS.includes(m[1]) ? s : '';
  };
  async function loadResources() {
    if (typeof api.resources !== 'function') { resources = null; renderResources(); return; }
    try {
      const d = await api.resources();
      resources = cleanResources(d);
      renderResources();
      refreshVideoTodos();
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      if (!resources) $('#sec-resources').hidden = true; // a quiet refresh that misses keeps what's on screen
    }
  }
  function cleanResources(d) {
    const list = d && typeof d === 'object' ? arr(d.resources) : [];
    return list.slice(0, 200).map((r) => {
      if (!r || typeof r !== 'object') return null;
      const title = cleanLine(r.title, 120);
      const url = rsLink(r.url);
      if (!title || !url || !RS_TOPICS.includes(r.topic) || (r.kind !== 'video' && r.kind !== 'guide')) return null;
      const lc = /^\d{4}-\d{2}-\d{2}$/.test(str(r.last_checked, 10)) ? str(r.last_checked, 10) : '';
      return { title, summary: cleanLine(r.summary, 300), url, kind: r.kind, topic: r.topic,
        step: /^[a-z0-9-]{1,40}$/.test(str(r.step, 40)) ? str(r.step, 40) : '', steps_text: str(r.steps_text, 1500), last_checked: lc };
    }).filter(Boolean);
  }
  function rsRow(r) {
    const li = make('li', 'rs-item');
    const what = make('div', 'what');
    what.append(make('b', null, r.title));
    if (r.summary) what.append(make('small', null, r.summary));
    const acts = make('span', 'acts');
    const a = make('a', 'open-btn');
    a.href = r.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.append(make('span', null, r.kind === 'video' ? 'Watch' : 'Read'), icon('i-out'));
    a.setAttribute('aria-label', (r.kind === 'video' ? 'Watch ' : 'Read ') + r.title + ' (opens in a new tab)');
    acts.append(a);
    li.append(what, acts);
    // (Oct 21 2026) a hard step's written steps (a video is never the only way) and when Taya last checked the screens
    if (r.step) li.id = 'rs-step-' + r.step;
    if (r.steps_text || r.last_checked) {
      const d = make('details', 'howto rs-written');
      d.append(make('summary', null, 'The steps in writing'));
      if (r.steps_text) r.steps_text.split(/\n+/).filter(Boolean).forEach((line) => d.append(make('p', 'detail', line)));
      if (r.last_checked) d.append(make('p', 'hint', 'I last checked this on ' + r.last_checked + '. If a screen looks different, tell me.'));
      li.append(d);
    }
    return li;
  }
  function renderResources() {
    const sec = $('#sec-resources');
    if (!resources || !resources.length) { setHidden(sec, true); return; }
    const groups = [];
    RS_TOPICS.forEach((t) => {
      const rows = resources.filter((r) => r.topic === t); // the server's order, kept inside each topic
      if (!rows.length) return;
      const g = make('div', 'rs-group');
      const h = make('h3', 'rs-head', RS_HEADS[t]);
      h.id = 'rs-h-' + t;
      const ul = make('ul', 'ledger rs-list');
      ul.setAttribute('aria-labelledby', h.id);
      ul.append(...rows.map(rsRow));
      g.append(h, ul);
      groups.push(g);
    });
    $('#rs-groups').replaceChildren(...groups);
    setHidden(sec, false);
  }
  // their to-dos that have a video pick it up once Resources has loaded
  function refreshVideoTodos() {
    if (!me || !me.list) return;
    (me.list.open || []).filter((x) => x.video).forEach(replaceRow);
  }

  /* ================= Messages (Oct 20 2026, hub DEPLOY.md section 94) =================
     Their thread with Taya, inside their portal, so nobody digs through email. Plain text both ways: every word is
     drawn with textContent, line breaks kept. The tab shows only when the server sends messages_unread on /me (a
     server without messages sends nothing, and the tab stays away); a quiet dot on it and a "1 new message" row on Home
     while one of Taya's waits unread. The thread loads when they open the tab (the server marks Taya's read then), and
     again on a quiet refresh while it is open. Enter makes a new line; the Send button sends. Words they typed and
     haven't sent stay in this tab (drafts, sessionStorage) until sent or "Sign out". A Studio preview sees the thread,
     the box is switched off, and nothing is marked read.
     (Oct 20 2026, hub section 95) The thread can also carry their emails with Taya, once Taya switches that on for
     them: each in its place by date, with the subject in bold and "via email" under the time; their own emails say
     You, Taya's say Taya. Long words fold behind "Show more" after 600 characters (a body the server folded comes whole
     on tap, a read, so a preview can do it too). A server without these fields sends portal messages only, drawn as
     before. */
  let msgs = null;           // [{ id, from: 'client' | 'taya', body, created, email?, subject?, folded?, files? }] (cleaned), or null before the first load
  let msgsAt = 0;            // when they came
  let msgsLoading = false;
  const MSG_MAX = 4000;
  const MSG_EMAIL_MAX = 20000; // an email's words can run longer than a portal message
  const MSG_FOLD = 600;
  const MSG_FRESH_MS = 30 * 1000;
  // ---- [rich b23] (hub DEPLOY.md section 95): when the thread answer says rich: true (the server has the rich
  // migration) and portal-rich.js is here, the box becomes the composer (Bold, Italic, Underline, lists, Link, Emoji,
  // Attach, Clear formatting), the words are drawn from the restricted markup by WFRich.render (createElement and
  // textContent only) and attachments show under them. Otherwise everything below runs as plain text, as before.
  const RICH_MAX = 8000;
  const RICH_STORE = STORE_KEY + '-msg-rich';
  let msgRich = false;       // the server said rich: true
  let msgRc = null;          // the composer, once made
  const richOn = () => msgRich && !!window.WFRich;
  function richFetch(id, inline) { return api.messageFile(id, inline); }
  function richStart() {
    if (msgRc || !richOn()) return;
    $('#in-msg').hidden = true;
    $('label[for="in-msg"]').hidden = true;
    $('#msg-count').hidden = true;
    $('#msg-intro-plain').hidden = true;
    $('#msg-intro-rich').hidden = false;
    const host = $('#msg-rich');
    host.hidden = false;
    msgRc = window.WFRich.composer({
      host, id: 'msg-rc', label: 'Write to Taya', store: RICH_STORE, readOnly: PREVIEW,
      upload: typeof api.messageUpload === 'function' ? (files, onP) => { busy++; return api.messageUpload(files, onP).finally(() => { busy--; }); } : null,
      unattach: typeof api.messageUnattach === 'function' ? (id) => api.messageUnattach(id) : null,
      fetchFile: typeof api.messageFile === 'function' ? richFetch : null,
      errorWords: (err) => (err && err.code === 'signed_out' ? 'You’ve been signed out. Sign in again to attach files.' : err && err.code === 'slow_down' && err.retry >= 60 ? words(err) : ''),
      onChange: () => { if (!$('#msg-err').hidden) showErr('msg', ''); }
    });
  }
  function richStop() {
    if (msgRc) { msgRc.clear(); msgRc.el.remove(); msgRc = null; }
    try { sessionStorage.removeItem(RICH_STORE); } catch (e) { /* fine */ }
    msgRich = false;
    $('#msg-rich').hidden = true;
    $('#in-msg').hidden = false;
    $('label[for="in-msg"]').hidden = false;
    $('#msg-count').hidden = false;
    $('#msg-intro-plain').hidden = false;
    $('#msg-intro-rich').hidden = true;
  }
  function richFiles(m) {
    return window.WFRich.fileList(m.files, { fetchFile: richFetch, onError: (err) => { if (err.code === 'signed_out') quietSignOut(false); else toast(err.code === 'not_found' ? 'That file isn’t here anymore.' : words(err)); } });
  }
  // ---- [rich b23] end
  function msgSync() {
    const on = !!me && me.messages_unread !== null && typeof api.messages === 'function';
    setHidden($('#sec-messages'), !on);
    if (!on) return;
    const box = $('#in-msg');
    if (!box.value) box.value = drafts.get('message');
    if (PREVIEW) box.disabled = true; // a Studio preview: the thread shows, the box stays off
    msgCount();
    if (page === 'messages' && !$('#v-project').hidden) msgOpened(true);
  }
  function msgReset() {
    msgs = null;
    msgsAt = 0;
    $('#msg-thread').replaceChildren();
    $('#msg-thread').hidden = true;
    $('#msg-none').hidden = true;
    $('#in-msg').value = '';
    richStop(); // [rich b23] the composer and its kept words go with the sign-out too
    showErr('msg', '');
    $('#sec-messages').hidden = true;
  }
  // the tab was opened (or is open during a refresh): load the thread, unless it just came
  function msgOpened(force) {
    if (!me || $('#sec-messages').hidden || msgsLoading) return;
    if (!force && msgs && Date.now() - msgsAt < MSG_FRESH_MS) return;
    loadMessages();
  }
  async function loadMessages() {
    msgsLoading = true;
    if (!msgs) { $('#msg-none').textContent = 'Loading your messages…'; $('#msg-none').hidden = false; }
    try {
      const d = await api.messages();
      msgRich = !!(d && d.rich === true); // [rich b23]
      msgs = arr(d && d.messages).slice(-200).map(msgClean).filter(Boolean);
      richStart(); // [rich b23]
      msgsAt = Date.now();
      // opening the thread reads Taya's messages (a Studio preview reads nothing): the dot and the Home row go
      if (!PREVIEW && me && me.messages_unread) { me.messages_unread = 0; pagesSoon(); }
      renderMessages();
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      if (!msgs) { $('#msg-none').textContent = 'Your messages didn’t load just now. Try again in a moment.'; $('#msg-none').hidden = false; }
    } finally { msgsLoading = false; }
  }
  // "Oct 20, 2:14 PM" in their own time (and the year when it isn't this one)
  function msgWhen(iso) {
    const t = Date.parse(iso || '');
    if (!Number.isFinite(t)) return '';
    const d = new Date(t);
    const h = d.getHours();
    return MON[d.getMonth()] + ' ' + d.getDate() + (d.getFullYear() !== now.getFullYear() ? ', ' + d.getFullYear() : '') + ', ' +
      (h % 12 === 0 ? 12 : h % 12) + ':' + pad(d.getMinutes()) + ' ' + (h < 12 ? 'AM' : 'PM');
  }
  // one message from the server, cleaned (an email keeps its subject, its fold and its attachment count)
  function msgClean(m) {
    if (!m || typeof m !== 'object') return null;
    const email = m.source === 'email';
    const body = cleanText(m.body, email ? MSG_EMAIL_MAX : (richOn() ? RICH_MAX : MSG_MAX));
    const rf = !email && richOn() ? arr(m.files).slice(0, 5) : []; // [rich b23]
    if (!body && !rf.length) return null;
    const o = { id: str(m.id, 40), from: m.from === 'taya' ? 'taya' : 'client', body, created: str(m.created, 40) };
    if (!email) o.files = rf;
    if (email) {
      o.email = true;
      o.subject = cleanLine(m.subject, 200);
      o.files = Number.isInteger(m.attachments) && m.attachments > 0 ? Math.min(m.attachments, 999) : 0;
    }
    if (m.folded === true) o.folded = true;
    return o;
  }
  // the words, folded behind "Show more" after MSG_FOLD characters; one the server folded comes whole on tap
  function msgFold(m, body, li) {
    const short = () => m.body.slice(0, MSG_FOLD).replace(/\s+$/, '') + '…';
    body.textContent = short();
    const more = make('button', 'msg-more', 'Show more');
    more.type = 'button';
    more.setAttribute('aria-expanded', 'false');
    let open = false;
    more.addEventListener('click', async () => {
      if (!open && m.folded && m.id) {
        setBusy(more, true, 'Opening…');
        try {
          const d = await api.messageFull(m.id);
          const full = msgClean(d && d.message);
          if (full && full.body) { m.body = full.body; m.folded = false; }
        } catch (err) {
          if (err.code === 'signed_out') { quietSignOut(false); return; }
          toast(words(err));
          return;
        } finally { setBusy(more, false); }
      }
      open = !open;
      body.textContent = open ? m.body : short();
      more.textContent = open ? 'Show less' : 'Show more';
      more.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (!open && li.getBoundingClientRect().top < 0) li.scrollIntoView({ block: 'start' });
    });
    return more;
  }
  function msgRow(m) {
    const li = make('li', 'msg-row ' + (m.from === 'taya' ? 'from-taya' : 'from-you') + (m.email ? ' is-email' : ''));
    const head = make('p', 'msg-head');
    const when = make('span', 'msg-when', msgWhen(m.created));
    if (m.email) {
      const stamp = make('span', 'msg-stamp');
      stamp.append(when, make('span', 'msg-via', 'via email'));
      head.append(make('b', 'msg-who', m.from === 'taya' ? 'Taya' : 'You'), stamp);
    } else head.append(make('b', 'msg-who', m.from === 'taya' ? 'Taya' : 'You'), when);
    const det = make('div', 'msg-det');
    det.hidden = true;
    det.append(head);
    if (m.email && m.subject) { const s = make('p', 'msg-subject'); s.append(make('b', '', m.subject)); det.append(s); }
    const title = m.email && m.subject ? m.subject : String(m.body || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Message';
    const sum = make('button', 'msg-sum');
    sum.type = 'button';
    sum.setAttribute('aria-expanded', 'false');
    sum.append(make('span', 'msg-sum-when', msgWhen(m.created).replace(/, \d{1,2}:\d{2} [AP]M$/, '')), make('span', 'msg-sum-title', title));
    sum.addEventListener('click', () => { const o = det.hidden; det.hidden = !o; sum.setAttribute('aria-expanded', o ? 'true' : 'false'); li.classList.toggle('is-open', o); });
    li.append(sum, det);
    if (!m.email && richOn()) { // [rich b23] the markup drawn by WFRich.render (createElement and textContent only), then the files
      const rbody = make('div', 'msg-body msg-rich');
      rbody.append(window.WFRich.render(m.body, document));
      det.append(rbody);
      if (m.files && m.files.length) det.append(richFiles(m));
      return li;
    }
    const body = make('p', 'msg-body', m.body);
    det.append(body);
    if (m.body.length > MSG_FOLD || m.folded) det.append(msgFold(m, body, li));
    if (m.email && m.files) det.append(make('p', 'msg-files', m.files === 1 ? '1 attachment, in the email itself' : m.files + ' attachments, in the email itself'));
    return li;
  }
  function renderMessages() {
    const list = $('#msg-thread');
    const none = $('#msg-none');
    const list0 = msgs || [];
    list.replaceChildren(...list0.slice().reverse().map(msgRow)); // newest first, like an inbox
    list.hidden = !list0.length;
    none.textContent = 'No messages yet. Whatever you write here comes straight to me.';
    none.hidden = list0.length > 0;
  }
  function msgCount() {
    const n = $('#in-msg').value.length;
    const c = $('#msg-count');
    c.textContent = n > MSG_MAX - 400 ? (MSG_MAX - n) + ' characters left' : '';
    c.classList.toggle('near', n > MSG_MAX - 100);
  }
  // [rich b23] Send from the composer: the markup and the attachments' ids (uploaded already, as they were attached)
  async function onRichMessage() {
    const btn = $('#b-msg');
    showErr('msg', '');
    if (msgRc.busy()) { showErr('msg', 'A file is still uploading. Send again in a moment.'); return; }
    const v = msgRc.value();
    if (!v.body && !v.files.length) { showErr('msg', 'Write a few words first.'); msgRc.focus(); return; }
    if (v.body.length > RICH_MAX) { showErr('msg', 'That’s a little long for one message. Could you split it in two?'); msgRc.focus(); return; }
    setBusy(btn, true, 'Sending…');
    try {
      const d = await api.message(v.body, v.files);
      const m = d && d.message && typeof d.message === 'object' ? d.message : null;
      if (!msgs) msgs = [];
      msgs.push({ id: str(m && m.id, 40), from: 'client', body: m ? cleanText(m.body, RICH_MAX) : v.body, files: m ? arr(m.files).slice(0, 5) : [], created: str(m && m.created, 40) || new Date().toISOString() });
      msgRc.clear();
      renderMessages();
      toast('Sent. Thank you!');
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      showErr('msg', err.code === 'input' && err.field === 'files' ? 'One of the files couldn’t go with this message. Take it off and attach it again.'
        : err.code === 'input' && err.reason === 'links' ? 'That’s a lot of links for one message (40 at most).'
          : err.code === 'input' && err.reason === 'long' ? 'That’s a little long for one message. Could you split it in two?' : words(err));
    } finally {
      setBusy(btn, false);
    }
  }
  async function onMessage(ev) {
    ev.preventDefault();
    if (PREVIEW) return;
    if (msgRc) { onRichMessage(); return; } // [rich b23]
    const box = $('#in-msg');
    const btn = $('#b-msg');
    const text = cleanText(box.value, MSG_MAX + 1);
    showErr('msg', '');
    if (!text) { showErr('msg', 'Write a few words first.'); box.focus(); return; }
    if (text.length > MSG_MAX) { showErr('msg', 'That’s a little long for one message. Could you split it in two?'); box.focus(); return; }
    setBusy(btn, true, 'Sending…');
    try {
      const d = await api.message(text);
      const m = d && d.message && typeof d.message === 'object' ? d.message : null;
      const body = m ? cleanText(m.body, MSG_MAX) : '';
      if (!msgs) msgs = [];
      msgs.push({ id: str(m && m.id, 40), from: 'client', body: body || text, created: str(m && m.created, 40) || new Date().toISOString() });
      box.value = '';
      drafts.set('message', '');
      msgCount();
      renderMessages();
      toast('Sent. Thank you!');
    } catch (err) {
      if (err.code === 'signed_out') { quietSignOut(false); return; }
      showErr('msg', words(err));
    } finally {
      setBusy(btn, false);
    }
  }

  /* ================= read only view: a Studio preview (Oct 19 2026) =================
     Only when the page opened with #preview=<key> (PREVIEW, near the top). The same page, tabs and data as the client
     sees, plus a calm line at the top. Everything that would change something is shown switched off (aria-disabled,
     a quiet look, the title "Read only view") and does nothing when pressed; reading stays on (the tabs, More, the
     month arrows, opening a file or a receipt, the CSV downloads, the people and month pickers, searching their
     clients). No sign-out. The server refuses a preview's changes anyway (403 read_only), and the api block above
     sends none; anything refused is swallowed quietly. When the key's 10 minutes are up, the page says so. */
  const RO_TITLE = 'Read only view';
  const RO_READ = '[data-read], [role="tab"], summary, #more-btn, #more-close, #b-tl-more, #b-retry, #b-bk-prev, #b-bk-next, ' +
    '#b-nl-prev, #b-nl-next, #b-bk-cl-more, #b-csv-orders, #b-csv-products, #b-bk-cl-csv, #b-nl-csv, #b-rc-csv, #b-rc-photo, ' +
    '.o-slip-btn, .bk-cl-btn, .bk-cd, .rc-row, #in-bk-cl-q, #in-nl-which, #in-rc-month, #in-rc-exmonth';
  let roEndTimer = 0, roWatch = null;
  function roMark() {
    return; // try-it mode (Nov 2 2026): nothing is switched off any more; saves are caught in post()
    // eslint-disable-next-line no-unreachable
    $$('#main button, #main input, #main select, #main textarea, #main a[data-pay], #more button').forEach((el) => {
      if (el.matches(RO_READ) || el.classList.contains('ro-off')) return;
      el.classList.add('ro-off');
      el.setAttribute('aria-disabled', 'true');
      el.title = RO_TITLE;
      if (el.tagName === 'INPUT' && /^(file|checkbox|radio|range|color|date|time|month|week|datetime-local)$/i.test(el.type)) el.disabled = true;
      else if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') el.readOnly = true;
      else if (el.tagName === 'SELECT') el.disabled = true;
      if (el.tagName === 'A') el.tabIndex = -1;
    });
  }
  // a press on anything switched off: nothing happens (capture, so the page's own handlers never hear it)
  function roStop(ev) {
    if (!PREVIEW) return;
    const t = ev.target && ev.target.closest ? ev.target.closest('.ro-off, label') : null;
    if (!t) return;
    const off = t.classList.contains('ro-off') ? t : (t.control && t.control.classList.contains('ro-off') ? t.control : null);
    if (!off) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
  }
  function previewWire() {
    document.documentElement.classList.add('wf-preview');
    ['click', 'input', 'change', 'paste', 'keydown'].forEach((type) => document.addEventListener(type, (ev) => {
      if (type === 'keydown' && !['Enter', ' ', 'Spacebar'].includes(ev.key)) return;
      roStop(ev);
    }, true));
    // every form here sends something, and a dropped file would be one more: neither goes anywhere in a preview
    ['drop'].forEach((type) => document.addEventListener(type, (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); }, true));
    roWatch = new MutationObserver(() => roMark());
    roWatch.observe(document.getElementById('main'), { childList: true, subtree: true });
    const more = document.getElementById('more');
    if (more) roWatch.observe(more, { childList: true, subtree: true });
  }
  function previewStart(data) {
    const c = (me && me.client) || {};
    const bar = $('#pv-bar');
    bar.textContent = 'Viewing as ' + (c.business || c.first_name || 'this client') + '. Try the buttons: nothing is saved or sent.';
    bar.hidden = false;
    roMark();
    const s = data && data.session;
    const ends = s && typeof s.expires_at === 'string' ? Date.parse(s.expires_at) : NaN;
    clearTimeout(roEndTimer);
    if (Number.isFinite(ends)) roEndTimer = setTimeout(() => quietSignOut(false), Math.max(0, Math.min(ends - Date.now(), 24 * 3600 * 1000)));
  }
  function previewEnded() {
    clearTimeout(roEndTimer);
    $('#pv-bar').hidden = true;
    show('v-ended');
    focusEl($('#h-ended'), true);
  }

  /* ================= no do-it-yourself editing (Oct 5 2026) =================
     The "Change it yourself" editors (hours, banner, prices and more) were retired with the Oct 5 2026
     pricing: every change goes through Taya, by email or the change form above. Their code is gone on
     purpose, so they can never show. The content.js that live sites load still reads what was saved. */

  /* ================= the preview: the sample client ================= */
  function loadDemo() {
    return new Promise((resolve, reject) => {
      // the pretend server first, then one file per tool (the shop, bookings, newsletter, the rest), then the sample project
      const TERA = /[?&]brand=tera(&|$)/.test(location.search); // preview only: Tera's brand (portal-sample-tera.js)
      const files = [].concat(TERA ? ['portal-sample-tera.js'] : [], ['portal-sample.js', 'portal-sample-shop.js', 'portal-sample-bookings.js', 'portal-sample-news.js', 'portal-sample-misc.js', 'portal-demo.js']);
      const next = (i) => {
        if (i >= files.length) { window.WFPortalDemo ? resolve(window.WFPortalDemo) : reject(new Error('no demo')); return; }
        const t = document.createElement('script');
        t.src = files[i];
        t.onload = () => next(i + 1);
        t.onerror = () => (/portal-sample/.test(files[i]) ? next(i + 1) : reject(new Error('no ' + files[i])));
        document.head.append(t);
      };
      next(0);
    });
  }

  function wireDemo(D) {
    api = Object.assign({}, realApi, D.api); // the project comes from portal-demo.js, every tool from portal-sample.js (a pretend server)
    $('#demo-bar').hidden = false;
    $$('.demo-hint').forEach((el) => { el.hidden = false; });
    const mark = () => $$('#demo-menu [data-demo]').forEach((b) => b.setAttribute('aria-current', String(b.dataset.demo === D.scenario())));
    mark();
    $$('[data-fill]').forEach((b) => b.addEventListener('click', () => {
      if (b.dataset.fill === 'email') {
        if (usePhone) setPhoneMode(false);
        $('#in-email').value = D.email;
        showErr('email', '');
        $('#b-send').focus();
      } else {
        $('#in-code').value = D.code;
        showErr('code', '');
        $('#b-verify').focus();
      }
    }));
    const signInQuietly = () => { if (!token) { token = D.signIn(); store.set(token); } };
    if (window.WFSampleBrand) { D.setScenario((location.search.match(/[?&]scene=(\w+)/) || [])[1] || 'care'); signInQuietly(); } // brand preview: already signed in
    if (/[?&]tour(=1)?(&|$)/.test(location.search)) { D.setScenario((location.search.match(/[?&]scene=(\w+)/) || [])[1] || 'care'); signInQuietly(); const tq = document.createElement('style'); tq.textContent = '#sec-critique{display:none!important}'; document.head.append(tq); /* (Nov 16, Pollen) no critique card on the public tour */ } // the public tour: already signed in, live with a subscription
    $$('#demo-menu [data-demo]').forEach((b) => b.addEventListener('click', async () => {
      const k = b.dataset.demo;
      $('#demo-menu').open = false;
      const bar = $('#demo-bar');
      if (['mockup', 'waiting', 'new', 'mid', 'launched', 'care'].includes(k)) {
        D.setScenario(k);
        mark();
        signInQuietly();
        firstShow = true;
        openAnswers.clear();
        pics = [];
        askReset();
        await loadProject(false);
        bar.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
        toast('Showing: ' + b.textContent.toLowerCase() + '.', 3200);
      } else if (k === 'wrong-code') {
        if (token) { const key = token; token = ''; store.clear(); api.logout(key).catch(() => {}); }
        who = { email: D.email };
        toCodeStep();
        $('#in-code').value = '123456';
        await onCode();
        bar.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      } else if (k === 'quiet') {
        signInQuietly();
        D.failNext('signed_out');
        await loadProject(false);
        bar.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      } else if (k === 'offline') {
        signInQuietly();
        D.failNext('network');
        await loadProject(true);
        bar.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }
    }));
    // links that would leave for a real page (a draft, Stripe, a booking page) just say where they'd go
    document.addEventListener('click', (e) => {
      const a = e.target.closest && e.target.closest('a[data-what]');
      if (!a) return;
      e.preventDefault();
      toast('Preview: in the real portal, this opens ' + a.dataset.what + '.', 4200);
    });
  }
  function askReset() {
    const f = $('#f-change');
    if (!f) return;
    f.reset();
    drafts.set('change', '');
    drafts.set('change-where', '');
    f.hidden = false;
    $('#got-it').hidden = true;
    showErr('what', '');
    showErr('change', '');
    whatCount();
    renderPics();
    nonce = newNonce();
  }

  /* ================= start ================= */
  function wire() {
    $('#f-email').addEventListener('submit', onEmail);
    $('#f-code').addEventListener('submit', onCode);
    $('#in-code').addEventListener('input', onCodeInput);
    $('#b-resend').addEventListener('click', onResend);
    $('#b-use-pass').addEventListener('click', toPassStep);
    $('#f-pass').addEventListener('submit', onPass);
    $('#in-pshow').addEventListener('change', () => showPw([$('#in-ppass')], $('#in-pshow').checked));
    $('#b-pass-code').addEventListener('click', () => { $('#in-email').value = $('#in-pemail').value.trim(); $('#in-ppass').value = ''; toEmailStep('', true); $('#in-email').focus(); });
    $('#b-restart').addEventListener('click', () => { stopResend(); pending.clear(); who = null; toEmailStep('', false); $('#in-email').focus(); });
    $('#b-retry').addEventListener('click', () => loadProject(true));
    $('#b-signout').addEventListener('click', signOut);
    $('#b-signout-top').addEventListener('click', signOut);
    $('#b-tl-more').addEventListener('click', () => {
      const tl = $('#tl');
      tl.hidden = !tl.hidden;
      $('#b-tl-more').textContent = tl.hidden ? 'See every step' : 'Hide the steps';
      $('#b-tl-more').setAttribute('aria-expanded', String(!tl.hidden));
    });
    $('#in-what').addEventListener('input', () => drafts.set('change', $('#in-what').value));
    $('#in-where').addEventListener('input', () => drafts.set('change-where', $('#in-where').value));
    $('#f-change').addEventListener('submit', onChange);
    // Messages (Oct 20 2026): the button sends (Enter is a new line); unsent words stay in this tab
    $('#f-msg').addEventListener('submit', onMessage);
    $('#in-msg').addEventListener('input', () => { drafts.set('message', $('#in-msg').value); msgCount(); if (!$('#msg-err').hidden) showErr('msg', ''); });
    $('#in-what').addEventListener('input', whatCount);
    $('#in-pics').addEventListener('change', onPics);
    $('#b-another').addEventListener('click', askAnother);
    $('#b-csv-orders').addEventListener('click', () => downloadCsv($('#b-csv-orders'), 'orders'));
    $('#b-csv-products').addEventListener('click', () => downloadCsv($('#b-csv-products'), 'products'));
    $('#b-dc-new').addEventListener('click', () => { if ($('#f-dc').hidden || codeEditing) openCodeForm(null); else closeCodeForm(); });
    $('#b-dc-cancel').addEventListener('click', () => { closeCodeForm(); focusEl($('#b-dc-new')); });
    $('#f-dc').addEventListener('submit', onCodeSave);
    $$('input[name="dc-kind"]').forEach((r) => r.addEventListener('change', syncDcKind));
    $('#f-shop-set').addEventListener('submit', onShopSettings);
    wireProducts(); // the Products card (Oct 10 2026)
    $('#f-gift').addEventListener('submit', onGiftFind);
    wireBookings();
    wireNews();
    wireReceipts();
    wireGoogle();
    wirePapers(); // their own business papers (Oct 20 2026, hub section 98)
    wireCritique(); // their critique of Web Faery (Oct 23 2026, hub section 128)
    wirePages();
    $('#toast').addEventListener('click', () => { $('#toast').hidden = true; });
    if (SMS_SIGNIN) { $('#b-phone').hidden = false; $('#b-phone').addEventListener('click', () => setPhoneMode(!usePhone)); }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && me && Date.now() - lastLoad > REFRESH_AFTER) quietRefresh();
    });
  }

  async function start() {
    // back from paying (Taya can set Stripe's "after payment" link to portal.html?paid=1): say thank you,
    // and tidy the address bar so nothing lingers in it
    try {
      if (location.search) {
        const qs = new URLSearchParams(location.search);
        const v = qs.get('paid') || '';
        const cv = qs.get('care') || ''; // (Nov 18 2026) back from the care deposit Checkout: ?care=ok or ?care=cancel
        paidReturn = ['1', 'deposit', 'balance', 'care'].includes(v) ? v : (cv === 'ok' ? 'deposit' : '');
        backToPay = !paidReturn && (qs.has('canceled') || cv === 'cancel');
        history.replaceState(null, '', location.pathname + location.hash);
      }
    } catch (e) { /* fine */ }
    token = store.get();
    if (PREVIEW && !token) { previewEnded(); return; }
    if (token) {
      hero('Your project', 'Welcome ', 'back.', '');
      await loadProject(null);
    } else {
      // a reload (or a phone that set the tab aside) while a code is on its way: back to the code step,
      // without asking again (a new ask would send another email)
      const p = pending.get();
      if (p) { heroSignedOut(); who = p.who; toCodeStep(p.at); }
      else toEmailStep('', false);
      if (paidReturn) toast('Thank you! Sign in to see your project. It can take a day for a payment to show.', 8000);
    }
  }

  function boot() {
    if (framed && !DEMO) {
      const main = $('#main');
      const p = make('p', 'p-card');
      p.append('Your project opens in its own tab: ');
      const a = make('a', null, 'webfaery.love/portal.html');
      a.href = 'https://webfaery.love/portal.html';
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      p.append(a);
      p.style.marginTop = '40px';
      const box = make('div', 'gutter');
      const wrap = make('div', 'wrap');
      wrap.append(p);
      box.append(wrap);
      document.body.insertBefore(box, main);
      return;
    }
    wire();
    if (PREVIEW) previewWire();
    if (DEMO) {
      loadDemo().then((D) => { wireDemo(D); start(); }, () => {
        const nowhere = () => Promise.reject(fail('network'));
        api = { requestCode: nowhere, verifyCode: nowhere, me: nowhere, logout: nowhere, todo: nowhere, file: nowhere, upload: nowhere, change: nowhere };
        start();
      });
    }
    else start();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
