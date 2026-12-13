/* The flip. The other skin keeps breaking through: stray cut-out letters, words taped over, square
   patches and thin tears seen through the photocopier, a photograph gone to xerox, a red marker
   through a word, and now and then a whole section. Hits land at uneven intervals, in different
   places, in different combinations. Nothing moves the layout or takes a click, and anything in
   use is left alone. */
(function () {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var root = document.documentElement, nav = document.getElementById('nav');
  function mk(id) { var d = document.createElement('div'); d.id = id; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); return d; }
  var layer = mk('pk-layer'), fixedLayer = mk('pk-fixed');

  var UNITS = '.hero, section.frame, .frame--liquid, .engraving, .founded, .tapestry, .stops, .liquid, .promise-band, .serves, .promises, .contact, .footer';
  var HEADS = 'h1, h2, .founded__year';
  var SUBS = 'h3';
  var LABELS = '.label:not(ul), ul.label li';
  var COPY = '.body, .lede, dd, li, .serve__recipe > p, .hero__sub';
  // [data-still] marks a photograph the flip never touches: no copier, no patches, no tape, and its section never jumps or flips
  var PHOTOS = '.arch:not([data-still]), .frame__pin:not([data-still]), .hero__media, .engraving__media';
  var PHOTO_UNITS = '.hero, .frame, .engraving, .tapestry';
  // cut-out faces: [class, size against the original letter]
  var FACES = [['f1', 0.64], ['f2', 0.76], ['f3', 0.6], ['f4', 0.6], ['f5', 0.58], ['f6', 0.66], ['f7', 0.5], ['f8', 0.6]];

  // state of the hit being built
  var H = 1000, host = null, hostFixed = null, useFixed = false, cleanups = [];
  var recent = [], lastBig = 0;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function shuffle(list) { return list.slice().sort(function () { return Math.random() - 0.5; }); }
  function all(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  function onScreen(r, margin) { return r.bottom > (margin || 0) && r.top < window.innerHeight - (margin || 0) && r.right > 4 && r.left < window.innerWidth - 4 && r.width > 0 && r.height > 0; }
  function shown(el) {
    return !el.checkVisibility || el.checkVisibility({ checkOpacity: true, opacityProperty: true, checkVisibilityCSS: true, visibilityProperty: true });
  }
  function busy(unit) { return unit.contains(document.activeElement) && document.activeElement !== document.body; }
  function visible(sel) {
    return all(sel).filter(function (el) { return !el.closest('.gate, #pk-layer, #pk-fixed, [data-still]') && onScreen(el.getBoundingClientRect(), 30) && shown(el); });
  }
  // somewhere new: not one of the last few places hit, when there is a choice
  function choose(list) {
    if (!list.length) return null;
    var fresh = list.filter(function (el) { return recent.indexOf(el) < 0; });
    var el = pick(fresh.length ? fresh : list);
    recent.push(el); if (recent.length > 6) recent.shift();
    return el;
  }
  function units() {
    return all(UNITS).filter(function (u) {
      if (u.matches('.frame') && u.querySelector('[data-still]')) return false;
      var r = u.getBoundingClientRect();
      return Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0) > 90;
    });
  }
  function hasStill(u) { return !!u.querySelector('[data-still]'); }
  function overStill(x, y, w, h) {
    // a little margin, because scraps jitter by a few pixels
    return all('[data-still]').some(function (el) { var r = el.getBoundingClientRect(); return x - 10 < r.right && x + w + 10 > r.left && y - 10 < r.bottom && y + h + 10 > r.top; });
  }
  function bigOK() { return Date.now() - lastBig > 2600; }

  /* ---- reading where the letters and words actually sit ---- */
  function glyphs(el) {
    var out = [], range = document.createRange();
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = walker.nextNode())) {
      var parent = node.parentElement;
      if (!parent || !shown(parent)) continue;
      var size = parseFloat(getComputedStyle(parent).fontSize), text = node.nodeValue;
      var em = !!parent.closest('em');
      for (var i = 0; i < text.length; i++) {
        var ch = text[i];
        if (/\s/.test(ch)) { out.push(null); continue; }
        range.setStart(node, i); range.setEnd(node, i + 1);
        var r = range.getBoundingClientRect();
        if (!r.width || !onScreen(r)) { out.push(null); continue; }
        out.push({ ch: ch, x: r.left, y: r.top, w: r.width, h: r.height, size: size, em: em });
      }
    }
    return out;
  }
  function words(list) {
    var out = [], cur = null;
    list.forEach(function (g) {
      if (!g || (cur && Math.abs(g.y - cur.y) > g.h * 0.5)) { if (cur) out.push(cur); cur = null; }
      if (!g) return;
      if (!cur) cur = { text: '', x: g.x, y: g.y, w: 0, h: g.h, size: g.size, em: g.em };
      cur.text += g.ch; cur.w = g.x + g.w - cur.x; cur.em = cur.em || g.em;
    });
    if (cur) out.push(cur);
    return out;
  }

  /* ---- scraps ---- */
  function timing(loose) {
    // in a full flip everything lands at once; a loose twitch can come and go at any point in the hit
    return loose ? { inAt: rnd(0, H * 0.5), outAt: rnd(H * 0.6, H) } : { inAt: rnd(0, Math.min(150, H * 0.2)), outAt: rnd(Math.max(H * 0.8, H - 110), H) };
  }
  function scrap(cls, x, y, w, h, t) {
    var b = document.createElement('span');
    b.className = cls;
    b.style.cssText = 'left:' + (x + (useFixed ? 0 : window.scrollX)).toFixed(1) + 'px;top:' + (y + (useFixed ? 0 : window.scrollY)).toFixed(1) + 'px;width:' + w.toFixed(1) + 'px;height:' + h.toFixed(1) + 'px;' +
      '--dl:' + Math.round(t.inAt) + 'ms;--do:' + Math.round(t.outAt) + 'ms;--dt:' + Math.round(rnd(t.inAt + 70, Math.max(t.inAt + 90, t.outAt - 150))) + 'ms;' +
      '--jx:' + Math.round(rnd(-5, 5)) + 'px;--jy:' + Math.round(rnd(-3, 3)) + 'px;';
    (useFixed ? hostFixed : host).appendChild(b);
    return b;
  }
  // scheme: 'dk' pale letters on black scraps, or 'lt' black letters on paper scraps. One per headline.
  function letterBox(g, loose, scheme) {
    var size = g.size, w = Math.max(g.w + size * 0.06, size * 0.38), h = size * 0.84, face = pick(FACES);
    var b = scrap('pk-b pk-b--' + scheme + ' pk-' + face[0], g.x + g.w / 2 - w / 2, g.y + g.h / 2 - h / 2 + rnd(-0.05, 0.05) * size, w, h, timing(loose));
    b.style.fontSize = (size * face[1]).toFixed(1) + 'px';
    b.style.setProperty('--r', rnd(-5, 5).toFixed(1) + 'deg');
    b.textContent = Math.random() < 0.45 ? g.ch.toUpperCase() : (Math.random() < 0.3 ? g.ch.toLowerCase() : g.ch);
  }
  function wordBox(wd, kind, loose) {
    var pad = wd.size * 0.1, h = kind === 'tape' ? wd.size * 1.5 : Math.max(wd.size * 0.92, 18);
    var cls = kind === 'tape' ? 'pk-b--tape' : 'pk-b--word' + (kind === 'red' ? ' pk-b--red' : (kind === 'line' ? ' pk-b--line' : ''));
    var b = scrap('pk-b ' + cls, wd.x - pad, wd.y + wd.h / 2 - h / 2, wd.w + pad * 2, h, timing(loose));
    b.style.fontSize = (kind === 'tape' ? wd.size * 0.82 : Math.max(wd.size * 0.86, 15)).toFixed(1) + 'px';
    b.style.setProperty('--r', rnd(-1.4, 1.4).toFixed(1) + 'deg');
    b.textContent = wd.text;
  }
  function keyBox(g, loose) {
    var w = Math.max(g.w - 0.5, g.size * 0.7), h = g.size * 1.5;
    var b = scrap('pk-b pk-b--key', g.x + g.w / 2 - w / 2, g.y + g.h / 2 - h / 2, w, h, timing(loose));
    b.style.fontSize = (g.size * 0.82).toFixed(1) + 'px';
    b.textContent = g.ch;
  }

  // share: how much of the element turns. 1 in a full flip, a fraction for a twitch.
  function cutUp(el, share, loose) {
    var list = glyphs(el).filter(Boolean);
    if (!list.length) return 0;
    if (share < 1) list = shuffle(list).slice(0, Math.max(2, Math.min(26, Math.round(list.length * share))));
    var scheme = Math.random() < 0.65 ? 'dk' : 'lt';
    list.forEach(function (g) { letterBox(g, loose, scheme); });
    return list.length;
  }
  function blockUp(el, loose, some) {
    var list = words(glyphs(el));
    if (some) list = shuffle(list).slice(0, Math.max(1, Math.round(list.length * rnd(0.2, 0.7))));
    list.forEach(function (wd) { wordBox(wd, 'word', loose); });
    return list.length;
  }
  function tapeUp(el, loose) {
    var list = glyphs(el), solid = list.filter(Boolean);
    if (!solid.length) return 0;
    if (solid.length <= 12 && !/·|›/.test(el.textContent)) solid.forEach(function (g) { keyBox(g, loose); });
    else {
      // one strip of tape per line of the label
      var strips = [];
      words(list).forEach(function (wd) {
        var s = strips[strips.length - 1];
        if (s && Math.abs(s.y - wd.y) < wd.h * 0.5) { s.text += ' ' + wd.text; s.w = wd.x + wd.w - s.x; } else strips.push(wd);
      });
      strips.forEach(function (st) { wordBox(st, 'tape', loose); });
    }
    return solid.length;
  }
  function sheets(el) { el.innerHTML = '<i class="pk-g"></i><i class="pk-t"></i>'; return el; }

  /* ---- the other set of pictures: diagrams, packaging, outtakes. Fetched late, used only once they have arrived ---- */
  var IMG = (document.currentScript && document.currentScript.src || 'assets/js/punk.js').replace(/js\/punk\.js.*$/, 'img/');
  // solo: false means never as a small full-strength patch, because pale type sits over this picture
  var ALT = {
    hero: { file: 'alt-hero.png', px: 0.3, solo: false }, engraving: { file: 'alt-engraving.png' },
    bandA: { file: 'alt-band.png' }, contact: { file: 'alt-contact.webp' }
  };
  function fetchAlts() {
    if (navigator.connection && navigator.connection.saveData) return;
    var keys = Object.keys(ALT), n = 0;
    (function next() {
      if (n >= keys.length) return;
      var a = ALT[keys[n++]], im = new Image();
      im.onload = function () { a.w = im.naturalWidth; a.h = im.naturalHeight; a.url = im.src; a.ready = true; next(); };
      im.onerror = next;
      im.src = IMG + a.file;
    })();
  }
  function altFor(el) {
    var img = el.querySelector('img.is-on') || el.querySelector('img');
    if (!img) return null;
    var name = ((img.currentSrc || img.src || '').split('/').pop() || '').replace(/\.\w+$/, '');
    var a = ALT[name];
    return a && a.ready ? a : null;
  }
  // the whole picture is replaced for the length of the hit
  function swap(el, a) {
    var i = document.createElement('i');
    i.className = 'pk-alt'; i.setAttribute('aria-hidden', 'true');
    i.style.backgroundImage = 'url("' + a.url + '")';
    i.style.backgroundPosition = ((a.px === undefined ? 0.5 : a.px) * 100) + '% 50%';
    el.appendChild(i); el.classList.add('pk-alt-on');
    cleanups.push(function () { i.remove(); el.classList.remove('pk-alt-on'); });
  }
  // or it is seen faintly through the photocopier
  function xerox(el) {
    tone(el);
    var i = document.createElement('i');
    i.className = 'pk-xe'; i.setAttribute('aria-hidden', 'true');
    el.appendChild(i); el.classList.add('pk-alt-on');
    cleanups.push(function () { i.remove(); el.classList.remove('pk-alt-on'); });
  }
  function photoAt(cx, cy) {
    var list = all(PHOTOS);
    for (var i = 0; i < list.length; i++) {
      var r = list[i].getBoundingClientRect();
      if (cx > r.left && cx < r.right && cy > r.top && cy < r.bottom) return list[i];
    }
    return null;
  }
  // a patch of the page: a window onto the other picture, the photocopier, or the negative
  function patch(x, y, w, h, unit, extra) {
    if (overStill(x, y, w, h)) return null;
    var c = photoAt(x + w / 2, y + h / 2), a = c && altFor(c), copy = c || isPhotoAt(unit, x + w / 2, y + h / 2);
    // over a picture every patch is a half-strength ghost; over type it is a small grey negative, never a white block
    if (copy) extra += ' pk-sq--soft';
    else if (w * h > 26000 && h > 24) {
      if (w > h * 3) h = Math.min(h, 22);
      else { w = Math.min(w, 160); h = Math.min(h, 160); }
    }
    if (a && (a.solo !== false || extra.indexOf('soft') > 0) && Math.random() < 0.5) {
      var r = c.getBoundingClientRect(), sc = Math.max(r.width / a.w, r.height / a.h), bw = a.w * sc, bh = a.h * sc;
      var b = scrap('pk-sq pk-sq--win' + extra, x, y, w, h, timing(true));
      b.style.background = 'url("' + a.url + '") ' + (r.left + (r.width - bw) * (a.px === undefined ? 0.5 : a.px) - x).toFixed(1) + 'px ' + (r.top + (r.height - bh) * 0.5 - y).toFixed(1) + 'px / ' + bw.toFixed(1) + 'px ' + bh.toFixed(1) + 'px no-repeat';
      return b;
    }
    return sheets(scrap('pk-sq pk-sq--' + (copy ? 'copy' : 'neg') + extra, x, y, w, h, timing(true)));
  }
  function isPhotoAt(unit, cx, cy) {
    if (unit && unit.matches(PHOTO_UNITS)) return true;
    return all('.arch', unit || document).some(function (a) { var r = a.getBoundingClientRect(); return cx > r.left && cx < r.right && cy > r.top && cy < r.bottom; });
  }
  function squares(unit, count) {
    var r = unit.getBoundingClientRect(), vh = window.innerHeight, small = window.innerWidth < 700;
    var top = Math.max(r.top, 64), bottom = Math.min(r.bottom, vh), left = Math.max(r.left, 0), right = Math.min(r.right, window.innerWidth);
    if (bottom - top < 70 || right - left < 120) return 0;
    var cell = pick(small ? [20, 30, 40] : [30, 40, 60, 80]);
    for (var i = 0; i < count; i++) {
      var w = cell * Math.round(rnd(1, small ? 5 : 7)), h = Math.random() < 0.55 ? w : cell * Math.round(rnd(1, 4));
      w = Math.min(w, right - left); h = Math.min(h, bottom - top);
      var x = left + Math.floor(rnd(0, right - left - w) / cell) * cell, y = top + Math.floor(rnd(0, bottom - top - h) / cell) * cell;
      patch(x, y, w, h, unit, Math.random() < 0.35 ? ' pk-sq--edge' : '');
    }
    return count;
  }

  // how hard to push a photograph before the threshold, so pale pictures and dark ones both keep their detail
  var tones = {};
  function tone(el) {
    var img = el.querySelector('img.is-on') || el.querySelector('img');
    if (!img || !img.complete || !img.naturalWidth) return;
    var key = img.currentSrc || img.src, v = tones[key];
    if (v === undefined) {
      v = null;
      try {
        var c = document.createElement('canvas'); c.width = c.height = 12;
        var x = c.getContext('2d'); x.drawImage(img, 0, 0, 12, 12);
        var d = x.getImageData(0, 0, 12, 12).data, sum = 0;
        for (var i = 0; i < d.length; i += 4) sum += (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        v = Math.max(0.7, Math.min(2.6, Math.pow(0.5 / Math.max(0.04, sum / 144), 0.7)));
      } catch (e) {}
      tones[key] = v;
    }
    if (v) el.style.setProperty('--pk-br', v.toFixed(2));
  }

  /* ---- a whole section ---- */
  function flip(unit) {
    var pinned = [];
    all(COPY + ', ' + LABELS, unit).forEach(function (el) {
      var cs = getComputedStyle(el);
      if (cs.display === 'inline') return;
      pinned.push(el);
      el.style.height = el.getBoundingClientRect().height + 'px';
      if (el.matches(COPY)) el.style.lineHeight = cs.lineHeight;
    });
    all(HEADS, unit).forEach(function (el) { if (onScreen(el.getBoundingClientRect())) cutUp(el, 1, false); });
    all(SUBS, unit).forEach(function (el) { if (onScreen(el.getBoundingClientRect())) blockUp(el, false); });
    all(LABELS, unit).forEach(function (el) { if (onScreen(el.getBoundingClientRect())) tapeUp(el, false); });
    all(PHOTOS, unit).forEach(function (ph) { var a = altFor(ph); if (a && Math.random() < 0.5) swap(ph, a); else xerox(ph); });
    unit.style.setProperty('--pk-h', H + 'ms');
    unit.classList.add('is-punk');
    cleanups.push(function () {
      unit.classList.add('pk-snap'); unit.classList.remove('is-punk'); unit.style.removeProperty('--pk-h');
      pinned.forEach(function (el) { el.style.height = ''; el.style.lineHeight = ''; });
      setTimeout(function () { unit.classList.remove('pk-snap'); }, 80);
    });
  }

  /* ---- the moves ---- */
  var MOVES = {
    // letters in a headline turn to cuttings: usually a few, sometimes the lot
    cut: function () {
      var el = choose(visible(HEADS + ', ' + SUBS));
      return !!el && cutUp(el, Math.random() < 0.38 ? 1 : rnd(0.25, 0.8), true) > 0;
    },
    // a word or three in the running copy taped over or blocked out
    words: function () {
      var el = choose(visible(COPY));
      if (!el) return false;
      var list = shuffle(words(glyphs(el))).slice(0, Math.ceil(rnd(1, 7)));
      var kind = pick(['tape', 'tape', 'word', 'line', 'red']);
      list.forEach(function (wd) { wordBox(wd, kind, true); });
      return list.length > 0;
    },
    // a label, a menu link or a button goes to embossed tape or keys
    tape: function () {
      var el = choose(visible(LABELS + ', .nav__links a, .nav__cta, .btn'));
      if (!el) return false;
      useFixed = !!el.closest('.nav');
      var n = tapeUp(el, true);
      useFixed = false;
      return n > 0;
    },
    // some words of a sub-headline become black blocks
    block: function () {
      var el = choose(visible(SUBS + ', .serve__name, .lede'));
      return !!el && blockUp(el, true, Math.random() < 0.7) > 0;
    },
    squares: function () {
      var u = choose(units());
      return !!u && squares(u, Math.ceil(rnd(2, 9))) > 0;
    },
    // thin tears and bars across the screen
    bars: function () {
      var vw = window.innerWidth, vh = window.innerHeight, n = Math.ceil(rnd(1, 7));
      for (var i = 0; i < n; i++) {
        var w = vw * rnd(0.18, 1), x = Math.random() < 0.5 ? 0 : rnd(0, vw - w), y = rnd(70, vh - 20);
        if (Math.random() < 0.55) patch(x, y, w, Math.min(rnd(10, 70), vh - y), null, '');
        else if (!overStill(x, y, w, 18)) scrap('pk-sq pk-bar pk-bar--' + pick(['ink', 'ink', 'paper', 'red']), x, y, w * rnd(0.3, 1), rnd(3, 18), timing(true));
      }
      return true;
    },
    // red marker through or under a word
    strike: function () {
      var el = choose(visible(HEADS + ', ' + SUBS + ', ' + COPY));
      if (!el) return false;
      var list = words(glyphs(el));
      if (!list.length) return false;
      var wd = pick(list), under = Math.random() < 0.4, t = Math.max(2, wd.size * 0.075);
      var s = scrap('pk-sq pk-strike', wd.x - wd.size * 0.12, wd.y + wd.h * (under ? 0.86 : 0.54) - t / 2, wd.w + wd.size * 0.24, t, timing(true));
      s.style.setProperty('--r', rnd(-2.5, 2.5).toFixed(1) + 'deg');
      if (Math.random() < 0.3) { var s2 = scrap('pk-sq pk-strike', wd.x - wd.size * 0.06, wd.y + wd.h * (under ? 0.93 : 0.62) - t / 2, wd.w + wd.size * 0.1, t, timing(true)); s2.style.setProperty('--r', rnd(-2.5, 2.5).toFixed(1) + 'deg'); }
      return true;
    },
    // one photograph alone goes through the photocopier
    photo: function () {
      var list = visible(PHOTOS).filter(function (el) { return !el.classList.contains('pk-alt-on') && !el.closest('.is-punk'); });
      var el = choose(list);
      if (!el) return false;
      var r = el.getBoundingClientRect();
      var area = (Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0)) * Math.min(r.width, window.innerWidth) / (window.innerWidth * window.innerHeight);
      if (area > 0.3) { if (!bigOK()) return false; lastBig = Date.now(); }
      var a = altFor(el);
      if (a && Math.random() < 0.55) swap(el, a); else xerox(el);
      return true;
    },
    // the fine gold rules go to red marker
    rules: function () {
      var list = visible('.rule');
      if (!list.length) return false;
      shuffle(list).slice(0, Math.ceil(rnd(0, list.length))).forEach(function (el) {
        el.classList.add('pk-red');
        cleanups.push(function () { el.classList.remove('pk-red'); });
      });
      return true;
    },
    // a section jumps a few pixels and settles
    jolt: function () {
      var u = choose(units().filter(function (x) { return !busy(x) && !x.classList.contains('is-punk') && !hasStill(x); }));
      if (!u) return false;
      u.classList.remove('pk-jolt'); void u.offsetWidth; u.classList.add('pk-jolt');
      cleanups.push(function () { u.classList.remove('pk-jolt'); });
      return true;
    },
    // a strip of masking tape slapped on a photograph
    tapebit: function () {
      var el = choose(visible('.arch:not([data-still]), .frame__pin:not([data-still]), .piece, .engraving__media'));
      if (!el) return false;
      var r = el.getBoundingClientRect(), w = rnd(70, 130), h = rnd(24, 38);
      var x = Math.max(0, Math.min(window.innerWidth - w, r.left + rnd(0.1, 0.9) * r.width - w / 2)), y = Math.max(70, Math.min(window.innerHeight - h, r.top + rnd(-0.02, 0.3) * r.height));
      if (overStill(x, y, w, h)) return false;
      scrap('pk-sq pk-tapebit', x, y, w, h, timing(true)).style.setProperty('--r', rnd(-14, 14).toFixed(1) + 'deg');
      return true;
    },
    // a big sheet of the page goes through the copier at once
    slab: function () {
      if (!bigOK()) return false;
      // only ever over a photograph, where it shows as a ghost
      var el = choose(visible(PHOTOS));
      if (!el) return false;
      var vw = window.innerWidth, vh = window.innerHeight, r = el.getBoundingClientRect();
      var left = Math.max(r.left, 0), right = Math.min(r.right, vw), top = Math.max(r.top, 64), bottom = Math.min(r.bottom, vh);
      if (right - left < 120 || bottom - top < 90) return false;
      lastBig = Date.now();
      var w = Math.min(vw * rnd(0.3, 0.72), right - left), h = Math.min(vh * rnd(0.22, 0.5), bottom - top);
      patch(left + rnd(0, right - left - w), top + rnd(0, bottom - top - h), w, h, null, ' pk-sq--edge');
      return true;
    },
    // the full treatment
    section: function (only) {
      if (!only && !bigOK()) return false;
      var free = (only ? [only] : units().filter(function (u) { return !busy(u) && !u.classList.contains('is-punk') && recent.indexOf(u) < 0; })).filter(function (u) { return !hasStill(u); });
      if (!free.length) return false;
      var u = pick(free);
      recent.push(u); if (recent.length > 6) recent.shift();
      lastBig = Date.now();
      H = Math.max(H, 750);
      flip(u);
      // now and then the one next to it goes too
      var next = free.filter(function (x) { return x !== u; });
      if (!only && next.length && Math.random() < 0.3) flip(pick(next));
      return true;
    }
  };
  var BAG = [['cut', 17], ['squares', 15], ['section', 13], ['bars', 12], ['words', 11], ['photo', 11], ['tape', 11], ['slab', 8], ['jolt', 8], ['block', 7], ['strike', 7], ['tapebit', 4], ['rules', 3]];
  var TOTAL = BAG.reduce(function (n, m) { return n + m[1]; }, 0);
  function draw() {
    var roll = Math.random() * TOTAL;
    for (var i = 0; i < BAG.length; i++) { roll -= BAG[i][1]; if (roll < 0) return BAG[i][0]; }
    return 'cut';
  }

  /* ---- one hit: a short burst of one to four moves, each somewhere different ---- */
  function hit(force, only) {
    H = rnd(280, 1500);
    host = document.createElement('div'); hostFixed = document.createElement('div'); cleanups = [];
    // each hit's scraps live in a sheet exactly the size of the page, so nothing can stretch it down or sideways
    host.className = 'pk-host'; host.style.height = document.documentElement.scrollHeight + 'px';
    layer.appendChild(host); fixedLayer.appendChild(hostFixed);
    var done = [];
    if (force) { if (MOVES[force] && MOVES[force](only)) done.push(force); }
    else {
      var roll = Math.random(), count = roll < 0.18 ? 1 : roll < 0.48 ? 2 : roll < 0.78 ? 3 : roll < 0.93 ? 4 : 5;
      for (var tries = 0; done.length < count && tries < count + 4; tries++) {
        var name = draw();
        if (done.indexOf(name) < 0 && MOVES[name]()) done.push(name);
      }
    }
    if (window.__punkLog) window.__punkLog.push([Date.now(), Math.round(H), done.join('+')]);
    var h = host, hf = hostFixed, undo = cleanups;
    setTimeout(function () { undo.forEach(function (fn) { fn(); }); h.remove(); hf.remove(); }, H + 30);
    return done;
  }

  function ready() {
    return !document.hidden && root.classList.contains('is-entered') && !(nav && nav.classList.contains('is-open'));
  }
  // uneven rhythm: usually a second or three of calm, sometimes an aftershock straight away
  var starts = [];
  function clear() {
    var now = Date.now();
    starts = starts.filter(function (t) { return now - t < 1000; });
    return starts.length < 2;
  }
  function go() { if (!window.__punkOff && ready() && clear()) { starts.push(Date.now()); hit(); return true; } return false; }
  function loop() {
    go();
    var roll = Math.random();
    // mostly a pause of a few seconds, sometimes a long quiet spell, now and then a quick double
    setTimeout(loop, roll < 0.1 ? rnd(150, 450) : roll < 0.45 ? H + rnd(7000, 14000) : H * rnd(0.6, 1) + rnd(2800, 6400));
  }
  // a fast scroll shakes something loose
  var lastY = window.scrollY, lastT = Date.now(), lastShake = 0;
  window.addEventListener('scroll', function () {
    var now = Date.now(), dt = now - lastT;
    if (dt < 60) return;
    var speed = Math.abs(window.scrollY - lastY) / dt;
    lastY = window.scrollY; lastT = now;
    if (speed > 2.4 && now - lastShake > 3600 && Math.random() < 0.15) { lastShake = now; go(); }
  }, { passive: true });

  // the gothic face is only used here, so it is fetched once the page has settled
  window.addEventListener('load', function () {
    if (document.fonts && document.fonts.load) document.fonts.load('400 40px "PK Gothic"');
    setTimeout(loop, 3000);
    setTimeout(fetchAlts, 4500);
  });

  window.__punk = hit; window.__punkLog = null;   // sandbox hook: __punk('cut' | 'words' | 'tape' | 'block' | 'squares' | 'bars' | 'strike' | 'photo' | 'rules' | 'jolt' | 'tapebit' | 'slab' | 'section', optionalSectionElement)
})();
