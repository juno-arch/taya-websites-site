/* =====================================================================================================
   A light brand touch for a client's portal (portal.html), Oct 16 2026. OFF until Taya sets a color for
   that client (the server sends `brand: { accent: '#rrggbb' }` in `me` only then; hub DEPLOY.md section 80).

   This file only does the color math, no page work: portal.js asks pick() and paints the result.
     - contrast(a, b)       the WCAG contrast ratio of two #rrggbb colors (1 to 21)
     - darken(hex, papers)  the same hue, lightness stepped down 1% at a time until the color reads at 4.5:1 or
                            better on every paper color given; '' if it would have to go darker than LIGHT_FLOOR
     - pick(accent, opts)   what the portal uses, or null for Web Faery's own look:
                              { accent, text, darkened, bar }
                              text  the accent as it is if it passes 4.5:1 on the paper (and the page ground),
                                    else its darker shade; used for the italic heading words, link underlines,
                                    the Heads up edge, small icons and the focus ring
                              bar   the accent as it is if it shows at 3:1 on the night bar (the current tab's
                                    line); '' keeps the gold line
                            null for anything that isn't a strict #rrggbb, for white, black, greys and near whites
                            (no hue to bring in), and when no shade of the hue passes.
   Works in the browser (window.WFBrand) and in plain Node (module.exports) for _tests/portal-text.test.mjs.
   ===================================================================================================== */
(function (root) {
  'use strict';

  const HEX_RE = /^#[0-9a-f]{6}$/;
  // the portal's paper (--wf-b-sheet) and its ground (--wf-b-bg) in the light look; text sits on both
  const PAPERS = ['#fcfbff', '#efebf8'];
  const BAR = '#2a1236';          // --wf-night: the bar and the phone dock
  const TEXT_RATIO = 4.5;         // WCAG AA, normal text
  const BAR_RATIO = 3;            // WCAG AA, non-text (the tab's line)
  const MIN_SATURATION = 0.12;    // below this it's a grey: no hue to bring in
  const MIN_CHROMA = 0.05;        // and near white or near black (HSL calls #fcfbff fully saturated): no hue either
  const LIGHT_FLOOR = 0.15;       // darker than this it reads as near black, not their color

  const parse = (hex) => {
    const h = String(hex == null ? '' : hex).trim().toLowerCase();
    if (!HEX_RE.test(h)) return null;
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  };
  const toHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');

  function luminance(hex) {
    const rgb = parse(hex);
    if (!rgb) return NaN;
    const lin = rgb.map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  }
  function contrast(a, b) {
    const la = luminance(a), lb = luminance(b);
    if (Number.isNaN(la) || Number.isNaN(lb)) return NaN;
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  }
  const passes = (hex, papers, ratio) => papers.every((p) => contrast(hex, p) >= ratio);

  function toHsl(rgb) {
    const r = rgb[0] / 255, g = rgb[1] / 255, b = rgb[2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return { h: 0, s: 0, l: l };
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h;
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return { h: h * 60, s: s, l: l };
  }
  function fromHsl(h, s, l) {
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const hp = (h % 360) / 60;
    const x = c * (1 - Math.abs((hp % 2) - 1));
    let rgb = [0, 0, 0];
    if (hp < 1) rgb = [c, x, 0];
    else if (hp < 2) rgb = [x, c, 0];
    else if (hp < 3) rgb = [0, c, x];
    else if (hp < 4) rgb = [0, x, c];
    else if (hp < 5) rgb = [x, 0, c];
    else rgb = [c, 0, x];
    const m = l - c / 2;
    return rgb.map((v) => (v + m) * 255);
  }
  const hueOf = (hex) => { const rgb = parse(hex); return rgb ? toHsl(rgb) : null; };

  // the same hue and saturation, lightness down 1% at a time until it passes on every paper; '' if it can't
  function darken(hex, papers, ratio) {
    const rgb = parse(hex);
    if (!rgb) return '';
    papers = papers && papers.length ? papers : PAPERS;
    ratio = ratio || TEXT_RATIO;
    const own = toHex(rgb);
    if (passes(own, papers, ratio)) return own;
    const hsl = toHsl(rgb);
    for (let step = 1; ; step++) {
      const l = hsl.l - step / 100;
      if (l < LIGHT_FLOOR - 1e-9) return '';
      const c = toHex(fromHsl(hsl.h, hsl.s, l));
      if (passes(c, papers, ratio)) return c;
    }
  }

  function pick(accent, opts) {
    const o = opts || {};
    const rgb = parse(accent);
    if (!rgb || String(accent).trim() !== String(accent)) return null;
    const hex = toHex(rgb);
    const papers = (o.papers || []).filter((p) => parse(p)).map((p) => toHex(parse(p)));
    const bar = parse(o.bar) ? toHex(parse(o.bar)) : BAR;
    const chroma = (Math.max.apply(null, rgb) - Math.min.apply(null, rgb)) / 255;
    if (toHsl(rgb).s < MIN_SATURATION || chroma < MIN_CHROMA) return null;
    const text = darken(hex, papers.length ? papers : PAPERS, TEXT_RATIO);
    if (!text) return null;
    return { accent: hex, text: text, darkened: text !== hex, bar: contrast(hex, bar) >= BAR_RATIO ? hex : '' };
  }

  /* ---------- brand surfaces (Nov 19 2026) ----------
     surfaces(colors, accent): the client's whole palette as the portal's own surfaces, or null when the palette has no light
     color, no dark color or no mid color to carry the buttons (then only the accent and fonts apply, as before).
     Roles come from names when the name says it (band, on band, ink, soft, hair) and from lightness otherwise.
     Every pair is checked and NUDGED WITHIN the palette (darker or lighter, same hue), never swapped for Web Faery's colors:
       text on card, ground and well 4.5:1, the button's words on its fill and on hover 4.5:1, the header band's words 4.5:1,
       small status words 4.5:1 on card and well, input edges 3:1.
     Returns plain #rrggbb strings; notes lists every nudge made. */
  const mix = (a, b, t) => { const x = parse(a), y = parse(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  function nudge(hex, bgs, ratio, toward) {
    // step the color toward black (or white) in 2% mixes until it reads on every background; '' if it never does
    for (let t = 0; t <= 1.0001; t += 0.02) { const c = mix(hex, toward, t); if (bgs.every((b) => contrast(c, b) >= ratio)) return c; }
    return '';
  }
  function surfaces(colors, accent) {
    const notes = [];
    const list = (Array.isArray(colors) ? colors : []).map((c) => ({ name: String(c && c.name || ''), hex: String(c && c.hex || '').toLowerCase() }))
      .filter((c) => parse(c.hex)).map((c) => Object.assign(c, { l: luminance(c.hex), sat: toHsl(parse(c.hex)).s }));
    const named = (re, not) => list.find((c) => re.test(c.name) && !(not && not.test(c.name)));
    const onband = named(/on[\s-]*band/i), band = named(/band|header|nav/i, /on[\s-]*band/i), hair = named(/hair|line|border|rule/i);
    const inkN = named(/^ink$|^text$/i), softN = named(/soft|muted/i);
    const used = new Set([onband, band, hair, inkN, softN].filter(Boolean));
    const rest = list.filter((c) => !used.has(c));
    const lights = rest.filter((c) => c.l >= 0.55).sort((a, b) => b.l - a.l);
    const darks = rest.filter((c) => c.l < 0.05).sort((a, b) => a.l - b.l);
    const mids = rest.filter((c) => c.l >= 0.05 && c.l < 0.55);
    if (!lights.length || !(inkN || darks.length || band) || !mids.length) return null;
    const WHITE = '#ffffff', BLACK = '#000000';
    const paper0 = lights[0].hex;
    const ground = lights[1] ? lights[1].hex : mix(paper0, BLACK, 0.05);
    const card = mix(paper0, WHITE, 0.6);                  // cream cards: the lightest palette color, lifted toward white
    const well = mix(ground, card, 0.5);
    let ink = (inkN || darks[0] || band).hex;
    const bgs = [card, ground, well];
    if (!bgs.every((b) => contrast(ink, b) >= 4.5)) { const n = nudge(ink, bgs, 4.5, BLACK); if (!n) return null; notes.push('ink nudged'); ink = n; }
    let soft = softN ? softN.hex : mix(ink, card, 0.28);
    if (!bgs.every((b) => contrast(soft, b) >= 4.5)) { soft = nudge(soft, bgs, 4.5, BLACK) || ink; notes.push('soft nudged'); }
    const bandHex = (band || darks.find((d) => d.hex !== ink) || { hex: ink }).hex;
    if (luminance(bandHex) > 0.2) return null;
    let on = onband ? onband.hex : card;
    if (contrast(on, bandHex) < 4.5) { on = nudge(on, [bandHex], 4.5, WHITE) || card; notes.push('on-band nudged'); }
    // the button: the accent if it is in the palette, else the first mid color; its words are the card color, else the ink
    const acc = parse(accent) ? toHex(parse(accent)) : '';
    const rank = (c) => (c.hex === acc ? 0 : 1) + (c.sat > 0.12 ? 0 : 2);
    const mid = mids.slice().sort((a, b) => rank(a) - rank(b))[0];
    let btn = mid.hex, btnInk = card;
    if (contrast(btnInk, btn) < 4.5) {
      if (contrast(ink, btn) >= 4.5) btnInk = ink;
      else { const n = nudge(btn, [card], 4.5, BLACK); if (!n) return null; btn = n; notes.push('button nudged'); }
    }
    const bh = toHsl(parse(btn));
    const deeper = mids.filter((c) => c.hex !== mid.hex && c.l < luminance(btn) && Math.abs(toHsl(parse(c.hex)).h - bh.h) < 35).sort((a, b) => b.l - a.l)[0];
    let hover = deeper ? deeper.hex : mix(btn, BLACK, 0.22);
    if (contrast(btnInk, hover) < 4.5) { hover = nudge(hover, [btnInk], 4.5, btnInk === card ? BLACK : WHITE) || btn; notes.push('hover nudged'); }
    // quiet accents (waiting, needs you) are fills with ink words; their small-text shades are darkened until 4.5:1
    const accs = mids.filter((c) => c.hex !== mid.hex && (!deeper || c.hex !== deeper.hex));
    const a1 = (accs[0] || mid).hex, a2 = (accs[1] || accs[0] || mid).hex;
    const fillOk = (f) => (contrast(ink, f) >= 4.5 ? f : nudge(f, [ink], 4.5, WHITE) || f);
    const textOn = (c) => nudge(c, [card, well], 4.5, BLACK) || ink;
    const edge = hair ? hair.hex : mix(ground, ink, 0.18);
    const field = nudge(edge, [card], 3, ink) || ink;   // input edges 3:1
    return {
      ground, card, well, ink, soft, band: bandHex, onband: on, hair: edge, field,
      btn, btnInk, hover,
      done: textOn(btn), wait: textOn(a1), need: textOn(a2),
      waitFill: fillOk(a1), needFill: fillOk(a2),
      waitTint: mix(a1, card, 0.78), needTint: mix(a2, card, 0.78), doneTint: mix(btn, card, 0.86),
      notes
    };
  }

  const WFBrand = Object.freeze({
    PAPERS: PAPERS.slice(), BAR: BAR, TEXT_RATIO: TEXT_RATIO, BAR_RATIO: BAR_RATIO, MIN_SATURATION: MIN_SATURATION, MIN_CHROMA: MIN_CHROMA,
    LIGHT_FLOOR: LIGHT_FLOOR,
    parse: parse, luminance: luminance, contrast: contrast, hueOf: hueOf, darken: darken, pick: pick, surfaces: surfaces,
  });
  if (typeof module === 'object' && module && module.exports) module.exports = WFBrand;
  else root.WFBrand = WFBrand;
})(typeof window !== 'undefined' ? window : globalThis);
