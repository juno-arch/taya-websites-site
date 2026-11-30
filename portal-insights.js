/* The owner's booking Insights (Nov 30 2026), a view under Bookings for the two-tab layout only. Its own file beside portal.js.
   It counts ONLY what the portal can already fetch: the overview's last 60 days (visits that have ended, canceled bookings,
   marked no-shows, what is coming up) and, for new and returning people, the client list (bookings/clients), which knows each
   person's first visit. No money, no reschedule counts and nothing older than 60 days: the server doesn't send those.
   Days are the server's own YYYY-MM-DD in the owner's zone (no time zone math here). A hold that ran out unpaid was never a
   booking, so it isn't counted. Drawn with createElement and textContent only; nothing here changes anything. */
(() => {
  'use strict';
  const RANGES = [7, 30, 60];
  const OVERVIEW_PAST_MAX = 300;      // the server sends at most this many past and canceled rows
  const PEOPLE_PAGES = 6;             // 50 people a page
  const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const MON3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const noon = (d) => Date.parse(d + 'T12:00:00Z');
  const plus = (d, n) => new Date(noon(d) + n * 86400000).toISOString().slice(0, 10);
  const dow = (d) => (new Date(noon(d)).getUTCDay() + 6) % 7;
  const short = (d) => MON3[+d.slice(5, 7) - 1] + ' ' + (+d.slice(8, 10));
  const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
  const count = (list, key) => {
    const m = new Map();
    list.forEach((x) => { const k = key(x); if (k !== '' && k != null) m.set(k, (m.get(k) || 0) + 1); });
    return Array.from(m, (e) => ({ key: e[0], n: e[1] }));
  };
  // '... 5:30 PM' -> minutes after midnight, from the server's own words for the time
  function startMin(when) {
    const m = /(\d{1,2}):(\d{2})\s?(AM|PM)/i.exec(when || '');
    return m ? (+m[1] % 12 + (m[3].toUpperCase() === 'PM' ? 12 : 0)) * 60 + +m[2] : null;
  }
  const hourWord = (h) => (h % 12 || 12) + (h < 12 ? ' AM' : ' PM');

  /* the numbers, from the overview alone. data: { today, past: [rows], upcoming: [rows], noshowTool }, days: 7 | 30 | 60 */
  function compute(data, days) {
    const today = data.today;
    const past = (data.past || []).filter((b) => isDay(b.day));
    // when the list is full, the oldest day in it may be only partly there: count from the day after
    let covered = plus(today, -59);
    if (past.length >= OVERVIEW_PAST_MAX) {
      const oldest = past.reduce((a, b) => (b.day < a ? b.day : a), today);
      if (plus(oldest, 1) > covered) covered = plus(oldest, 1);
    }
    const want = plus(today, 1 - days);
    const from = want < covered ? covered : want;
    const within = (a, z) => past.filter((b) => b.day >= a && b.day <= z);
    const split = (rows) => ({
      visits: rows.filter((b) => b.status === 'confirmed' && !b.noshow),
      noshows: rows.filter((b) => b.status === 'confirmed' && b.noshow),
      canceled: rows.filter((b) => b.status === 'canceled' && b.canceled_by !== 'unpaid')
    });
    const now = split(within(from, today));
    const tracked = !!data.noshowTool || past.some((b) => b.noshow);
    let before = null;
    const prevFrom = plus(want, -days);
    if (prevFrom >= covered) { const p = split(within(prevFrom, plus(want, -1))); before = { visits: p.visits.length, canceled: p.canceled.length, noshows: p.noshows.length }; }
    const weeks = [];
    for (let w = plus(from, -dow(from)); w <= today; w = plus(w, 7)) {
      const end = plus(w, 6);
      const inWeek = (b) => b.day >= w && b.day <= end;
      weeks.push({ from: w, part: w < from || end > today, visits: now.visits.filter(inWeek).length, canceled: now.canceled.filter(inWeek).length });
    }
    const services = count(now.visits, (b) => b.service_name).sort((a, b) => b.n - a.n || String(a.key).localeCompare(String(b.key)));
    const weekdays = count(now.visits, (b) => dow(b.day)).sort((a, b) => a.key - b.key);
    const hours = count(now.visits, (b) => { const m = startMin(b.when); return m === null ? '' : Math.floor(m / 60); }).sort((a, b) => a.key - b.key);
    return {
      from: from, to: today, short: want < covered, visits: now.visits.length, canceled: now.canceled.length,
      byThem: now.canceled.filter((b) => b.canceled_by !== 'owner').length, byYou: now.canceled.filter((b) => b.canceled_by === 'owner').length,
      noshows: tracked ? now.noshows.length : null, before: before,
      canceledAhead: past.filter((b) => b.day > today && b.status === 'canceled' && b.canceled_by !== 'unpaid').length,
      coming: (data.upcoming || []).filter((b) => b.status === 'confirmed').length,
      weeks: weeks, services: services, weekdays: weekdays, hours: hours,
      reasons: now.canceled.filter((b) => b.canceled_by !== 'owner' && b.client_reason).map((b) => b.client_reason).slice(0, 5),
      people: Array.from(new Set(now.visits.map((b) => String(b.email || '').trim().toLowerCase()).filter(Boolean)))
    };
  }
  /* new or returning: new = their first visit ever (the client list's first_day) falls in these days */
  function newness(emails, firstDays, from) {
    let fresh = 0, back = 0, unknown = 0;
    emails.forEach((e) => { const f = firstDays.get(e); if (!isDay(f)) unknown++; else if (f >= from) fresh++; else back++; });
    return { fresh: fresh, back: back, unknown: unknown };
  }

  // ---------------------------------------------------------------- the view
  const B = () => window.WFBk;
  const host = () => document.getElementById('bk-ins');
  let days = 30;
  let first = null;       // Map email -> first visit day, as far as it has been fetched
  let asked = 0;
  const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text !== undefined) x.textContent = text; return x; };
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

  function tile(label, value, note) {
    const t = el('li', 'ins-tile');
    t.append(el('span', 'ins-label', label), el('span', 'ins-num', value));
    if (note) t.append(el('span', 'ins-note', note));
    return t;
  }
  function bars(title, rows, empty) {
    const s = el('section', 'ins-card');
    s.append(el('h4', 'ins-h', title));
    if (!rows.length) { s.append(el('p', 'orders-fine', empty)); return s; }
    const max = Math.max(1, ...rows.map((r) => r.n));
    const ul = el('ul', 'ins-bars');
    rows.forEach((r) => {
      const li = el('li');
      const bar = el('span', 'ins-bar'); bar.setAttribute('aria-hidden', 'true');
      const fill = el('span', 'ins-fill'); fill.style.width = (r.n / max * 100) + '%'; bar.append(fill);
      li.append(el('span', 'ins-k', r.label), el('span', 'ins-v', r.words || String(r.n)), bar);
      ul.append(li);
    });
    s.append(ul);
    return s;
  }
  const against = (n, was) => (was === null || was === undefined ? '' : 'The ' + days + ' days before: ' + was);

  function render() {
    const box = host();
    const data = B() && B().data();
    if (!box || !data) return;
    const m = compute({ today: data.owner.today, past: data.past, upcoming: data.upcoming, noshowTool: !!(data.owner.settings.card && data.owner.settings.card.on) }, days);
    const kids = [];
    const pick = el('div', 'ins-range'); pick.setAttribute('role', 'group'); pick.setAttribute('aria-label', 'Which days');
    RANGES.forEach((n) => {
      const b = el('button', 'bk-view', 'Last ' + n + ' days'); b.type = 'button'; b.dataset.days = n; b.setAttribute('aria-pressed', n === days ? 'true' : 'false');
      b.addEventListener('click', () => { days = n; render(); const again = host().querySelector('[data-days="' + n + '"]'); if (again) again.focus({ preventScroll: true }); });
      pick.append(b);
    });
    kids.push(pick, el('p', 'orders-fine ins-span', short(m.from) + ' to ' + short(m.to) + ', counted by the day of the visit.' + (data.owner.sample ? ' These are the practice bookings.' : '')));
    if (m.short) kids.push(el('p', 'orders-fine', 'You have more bookings than this page receives at once, so the count starts on ' + short(m.from) + '.'));
    const tiles = el('ul', 'ins-tiles');
    tiles.append(
      tile('Visits', String(m.visits), against(m.visits, m.before && m.before.visits)),
      tile('Canceled', String(m.canceled), [m.canceled ? m.byThem + ' by them, ' + m.byYou + ' by you.' : against(m.canceled, m.before && m.before.canceled).replace(/(\d)$/, '$1.'),
        m.canceledAhead ? 'Plus ' + m.canceledAhead + ' canceled for days still ahead.' : ''].filter(Boolean).join(' ')),
      tile('No-shows', m.noshows === null ? 'Not tracked' : String(m.noshows), m.noshows === null ? 'No-shows are counted once the no-show tool is on.' : 'Only the ones you marked.'),
      tile('Coming up', String(m.coming), 'Confirmed, from now on.')
    );
    kids.push(tiles);
    if (!m.visits && !m.canceled && !m.noshows) {
      kids.push(el('p', 'orders-fine ins-empty', 'Nothing to count in these days yet. Numbers show up here after visits happen.'));
    } else {
      const who = el('section', 'ins-card'); who.id = 'ins-people';
      who.append(el('h4', 'ins-h', 'New and returning people'));
      who.append(el('p', 'orders-fine', m.people.length ? 'Checking your client list…' : 'No visits in these days, so there is nobody to count.'));
      const grid = el('div', 'ins-grid');
      grid.append(
        bars('Week by week', m.weeks.map((w) => ({ label: 'Week of ' + short(w.from) + (w.part ? ' (part)' : ''), n: w.visits, words: plural(w.visits, 'visit', 'visits') + (w.canceled ? ', ' + w.canceled + ' canceled' : '') })), 'Nothing yet.'),
        who,
        bars('Most visited services', m.services.slice(0, 6).map((x) => ({ label: x.key, n: x.n })), 'No visits in these days.'),
        bars('Busiest days', m.weekdays.map((x) => ({ label: WEEKDAYS[x.key], n: x.n })), 'No visits in these days.'),
        bars('Busiest start times', m.hours.map((x) => ({ label: 'From ' + hourWord(x.key), n: x.n })), 'No visits in these days.')
      );
      if (m.reasons.length) {
        const s = el('section', 'ins-card'); s.append(el('h4', 'ins-h', 'What people said when they canceled'));
        const ul = el('ul', 'ins-reasons'); m.reasons.forEach((r) => ul.append(el('li', null, r))); s.append(ul); grid.append(s);
      }
      kids.push(grid);
    }
    kids.push(el('p', 'orders-fine ins-foot', 'This page goes back 60 days. Moves to a new time and money taken aren’t counted here.'));
    box.replaceChildren(...kids);
    if (m.people.length) people(m);
  }

  // the client list, latest visit first: read pages until everyone in these days is found
  async function people(m) {
    const turn = ++asked;
    const map = first || new Map();
    let failed = false;
    try {
      for (let page = 0; page < PEOPLE_PAGES && m.people.some((e) => !map.has(e)); page++) {
        const r = await B().call('/clients', { page: page });
        ((r && r.people) || []).forEach((p) => { if (p && p.email) map.set(String(p.email).trim().toLowerCase(), String(p.first_day || '')); });
        if (!r || !r.more) break;
      }
    } catch (e) {
      if (e && e.code === 'signed_out') { B().signedOut(); return; }
      failed = true;
    }
    if (turn !== asked) return;
    first = map;
    const s = document.getElementById('ins-people');
    if (!s) return;
    const n = newness(m.people, map, m.from);
    const head = s.querySelector('.ins-h');
    if (failed || n.unknown) {
      // a part count would mislead, so none is shown
      s.replaceChildren(head, el('p', 'orders-fine', 'I couldn’t check everyone against your client list just now, so this one is left blank.'));
      return;
    }
    const card = bars('New and returning people', [{ label: 'First visit', n: n.fresh }, { label: 'Been before', n: n.back }], '');
    card.id = 'ins-people';
    card.append(el('p', 'orders-fine', 'Each person counted once, by email, from the bookings kept here.'));
    s.replaceWith(card);
  }

  window.WFInsights = { show() { if (B()) render(); }, compute: compute, newness: newness };
  if (typeof document !== 'undefined') {
    document.addEventListener('wf-bk-updated', () => { first = null; if (host() && !host().closest('[hidden]')) render(); });
  }
})();
