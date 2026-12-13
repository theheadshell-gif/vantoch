/* Vantoch Griotte: age gate, navigation, motion, form */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ---------- Age gate ---------- */
  var gate = $('#gate');
  var site = $('#site');

  function enter(dissolve) {
    site.removeAttribute('inert');
    // next frame so the hero transition runs from its start state
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { root.classList.add('is-entered'); });
    });
    if (dissolve && !reduce.matches) {
      // the gate falls out of focus while the hero finds it
      gate.classList.add('gate--leaving');
      setTimeout(function () { root.classList.add('age-ok'); }, 1150);
    } else {
      root.classList.add('age-ok');
    }
  }

  if (root.classList.contains('age-ok')) {
    enter();
  } else {
    site.setAttribute('inert', '');
    $('#gate-yes').addEventListener('click', function () {
      try { localStorage.setItem('vantoch-age', 'yes'); } catch (e) {}
      enter(true);
    });
    $('#gate-no').addEventListener('click', function () {
      $('#gate-btns').hidden = true;
      $('#gate-q').hidden = true;
      $('#gate-sorry').hidden = false;
    });
    $('#gate-yes').focus();
  }

  /* ---------- Navigation ---------- */
  var nav = $('#nav');
  var menuBtn = $('#nav-menu');
  var navLinks = $$('[data-nav]');

  function setMenu(open) {
    nav.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.textContent = open ? 'Close' : 'Menu';
  }
  menuBtn.addEventListener('click', function () { setMenu(!nav.classList.contains('is-open')); });
  navLinks.forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });

  // The link for the section in view turns cherry.
  var sections = $$('[data-section]');
  function updateActive() {
    var mid = window.innerHeight * 0.4;
    var current = null;
    sections.forEach(function (s) {
      var r = s.getBoundingClientRect();
      if (r.top <= mid && r.bottom > mid) current = s.getAttribute('data-section');
    });
    navLinks.forEach(function (a) {
      a.classList.toggle('is-active', a.getAttribute('data-nav') === current);
    });
  }

  /* ---------- Reveals ---------- */
  // Every label, heading and paragraph comes into focus as it arrives.
  $$('main .label, main h2, main h3, main .body, main .lede, .founded__year, .form, .footer__grid > *').forEach(function (el) {
    if (el.closest('[data-reveal], .hero, .tapestry, .arch') || (el.closest('.form') && !el.classList.contains('form'))) return;
    el.setAttribute('data-reveal', '');
  });

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  $$('[data-reveal]').forEach(function (el) { io.observe(el); });

  // Photographs rack into focus as they arrive, and fall soft again once they have left the screen.
  var ioFocus = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.intersectionRatio >= 0.3) en.target.classList.add('is-sharp');
      else if (!en.isIntersecting) en.target.classList.remove('is-sharp');
    });
  }, { threshold: [0, 0.3] });
  $$('[data-focus]').forEach(function (el) { ioFocus.observe(el); });

  // Promise italics turn cherry when their line reaches the middle of the screen.
  var ioMid = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { en.target.classList.add('in'); ioMid.unobserve(en.target); }
    });
  }, { rootMargin: '0px 0px -50% 0px' });
  $$('.turn').forEach(function (el) { ioMid.observe(el); });

  // Split the table line into words.
  $$('[data-words]').forEach(function (el) {
    var i = 0;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (child) {
        if (child.nodeType === 3) {
          var frag = document.createDocumentFragment();
          child.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            var span = document.createElement('span');
            span.className = 'w';
            span.style.setProperty('--i', i++);
            span.textContent = part;
            frag.appendChild(span);
          });
          node.replaceChild(frag, child);
        } else if (child.nodeType === 1 && child.tagName !== 'BR') {
          walk(child);
        }
      });
    })(el);
  });

  /* ---------- The turning bottle ---------- */
  // Plays only while it is on screen, and stays a still for reduced motion and data saver.
  $$('video[data-film]').forEach(function (v) {
    var conn = navigator.connection;
    if (reduce.matches || (conn && conn.saveData)) return;
    new IntersectionObserver(function (entries) {
      if (entries[entries.length - 1].isIntersecting) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
      else v.pause();
    }, { rootMargin: '200px 0px' }).observe(v.parentNode);
  });

  /* ---------- A frame that cycles through photographs ---------- */
  $$('[data-cycle]').forEach(function (pin) {
    var imgs = $$('img', pin), i = 0, timer = null;
    if (imgs.length < 2) return;
    imgs.forEach(function (im, k) { if (k) im.setAttribute('aria-hidden', 'true'); });
    if (reduce.matches) return;
    function load(im) { if (!im.getAttribute('src')) im.src = im.getAttribute('data-src'); }
    function step() {
      var n = (i + 1) % imgs.length, next = imgs[n];
      load(next);
      if (!next.complete || !next.naturalWidth) return;   // not arrived yet: hold the current one a beat longer
      imgs[i].classList.remove('is-on'); imgs[i].setAttribute('aria-hidden', 'true');
      next.classList.add('is-on'); next.removeAttribute('aria-hidden');
      i = n;
      load(imgs[(i + 1) % imgs.length]);
    }
    // only turns over while it is on screen
    new IntersectionObserver(function (entries) {
      var on = entries[0].isIntersecting;
      if (on) load(imgs[(i + 1) % imgs.length]);
      if (on && !timer) timer = setInterval(step, 3600);
      else if (!on && timer) { clearInterval(timer); timer = null; }
    }, { rootMargin: '200px 0px' }).observe(pin);
  });

  /* ---------- 1878 counts up from 1800 ---------- */
  var year = $('#year');
  var yearText = year.firstElementChild;
  if (!reduce.matches) {
    yearText.textContent = '1800';
    var ioYear = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      ioYear.disconnect();
      var start = null, dur = 3200;
      (function tick(t) {
        if (start === null) start = t;
        var p = clamp((t - start) / dur, 0, 1);
        var eased = 1 - Math.pow(1 - p, 5);
        yearText.textContent = String(Math.round(1800 + 78 * eased));
        if (p < 1) requestAnimationFrame(tick);
      })(performance.now());
    }, { threshold: 0.45 });
    ioYear.observe(year);
  }

  /* ---------- Tapestry ---------- */
  var tapestry = $('#tapestry');
  var caption = $('#tap-caption');
  var rows = $$('.tap-row', tapestry).map(function (row) {
    var track = $('.tap-track', row);
    return {
      track: track,
      originals: $$('.piece', track),
      speed: parseFloat(row.getAttribute('data-speed')),
      dir: parseFloat(row.getAttribute('data-dir')),
      start: parseFloat(row.getAttribute('data-start')) || 0,
      width: 0
    };
  });

  // Each row loops, so the wall never runs out.
  function buildRows() {
    rows.forEach(function (row) {
      $$('.piece[data-clone]', row.track).forEach(function (c) { c.remove(); });
      row.width = row.track.scrollWidth;
      if (reduce.matches || !row.width) return;
      var copies = Math.ceil(window.innerWidth / row.width) + 1;
      for (var i = 0; i < copies; i++) {
        row.originals.forEach(function (p) {
          var c = p.cloneNode(true);
          c.setAttribute('data-clone', '');
          c.setAttribute('aria-hidden', 'true');
          row.track.appendChild(c);
        });
      }
    });
  }

  function activate(piece) {
    $$('.piece.is-active', tapestry).forEach(function (p) { p.classList.remove('is-active'); });
    if (!piece) {
      tapestry.classList.remove('has-active');
      caption.classList.remove('is-on');
      return;
    }
    piece.classList.add('is-active');
    tapestry.classList.add('has-active');
    var text = piece.getAttribute('data-caption');
    caption.textContent = text || '';
    caption.classList.toggle('is-on', !!text);
  }
  tapestry.addEventListener('pointerover', function (e) {
    if (e.pointerType === 'touch') return;
    activate(e.target.closest('.piece'));
  });
  tapestry.addEventListener('pointerleave', function () { activate(null); });
  tapestry.addEventListener('click', function (e) {
    var piece = e.target.closest('.piece');
    activate(piece && !piece.classList.contains('is-active') ? piece : null);
  });

  /* ---------- Scroll-driven motion ---------- */
  var heroImg = $('.hero__media img');
  var hero = $('#hero');
  var engravingImg = $('#engraving-img');
  var engravingMedia = engravingImg.parentNode;
  var frames = $$('[data-frame]').map(function (f) { return { el: f, img: $('.frame__pin > img', f), parallax: f.hasAttribute('data-parallax'), win: f.hasAttribute('data-window') }; });
  var floats = $$('[data-float]').map(function (f) { return { el: f, box: f.firstElementChild }; });
  var drifts = $$('[data-drift]').map(function (a) { return { el: a, img: $('img', a) }; });
  var ticking = false;

  function progress(rect, vh) {
    // 0 as the element's top enters the bottom of the screen, 1 as its bottom leaves the top
    return clamp((vh - rect.top) / (vh + rect.height), 0, 1);
  }

  // Motion follows a smoothed scroll position, so nothing snaps: it drifts and settles.
  var smooth = window.scrollY;

  function update() {
    ticking = false;
    var real = window.scrollY;
    var vh = window.innerHeight;

    nav.classList.toggle('is-stuck', real > 80);
    updateActive();
    if (reduce.matches) return;

    smooth += (real - smooth) * 0.085;
    if (Math.abs(real - smooth) < 0.3) smooth = real;
    var lag = real - smooth;            // how far the drifting position trails the real one
    var y = smooth;
    var rectOf = function (el) {
      var r = el.getBoundingClientRect();
      return { top: r.top + lag, bottom: r.bottom + lag, height: r.height };
    };

    // Hero photograph moves at half speed, so the page slides up over it.
    if (y < hero.offsetHeight) heroImg.style.setProperty('--py', (y * 0.35).toFixed(1) + 'px');

    // Engraving pans left to right by 6% of its width as it crosses the screen. Its window is
    // shallower than the picture, so the factory also climbs inside it, a little faster than the page:
    // sky and chimneys on the way in, the yard and the railway by the time it reaches mid-screen.
    var er = rectOf(engravingMedia);
    if (er.bottom > -200 && er.top < vh + 200) {
      engravingImg.style.setProperty('--px', ((progress(er, vh) - 1) * 5.66).toFixed(3) + '%');
      var climb = Math.max(0, engravingImg.offsetHeight - er.height);
      var eq = clamp((vh * 0.92 - er.top) / Math.max(1, vh * 0.47 + er.height), 0, 1);
      engravingImg.style.setProperty('--ey', (-eq * climb).toFixed(1) + 'px');
      engravingMedia.style.setProperty('--haze', eq.toFixed(3));
    }

    // 1878 starts low and climbs faster than the page, arriving under the factory as if shouldering it up.
    var yr = rectOf(year);
    if (yr.bottom > -300 && yr.top < vh + 500) {
      var yt = clamp((vh - yr.top) / Math.min(vh * 0.62, yr.height * 1.8), 0, 1);   // settles sooner where the numeral is small, so it never sits on the note beneath it
      year.style.setProperty('--yy', (Math.pow(1 - yt, 1.6) * (yr.height * 0.42 + 40)).toFixed(1) + 'px');
    }

    // Tapestry rows drift at different speeds and directions.
    var tr = rectOf(tapestry);
    if (tr.bottom > -300 && tr.top < vh + 300) {
      var travelled = vh - tr.top;
      rows.forEach(function (row) {
        if (!row.width) return;
        var offset = (travelled * row.speed * row.dir + row.start) % row.width;
        if (offset > 0) offset -= row.width;
        row.track.style.transform = 'translate3d(' + offset.toFixed(1) + 'px,0,0)';
      });
    }

    // Full-bleed frames ease in very slightly as they pass; the scroll never stops for them.
    frames.forEach(function (f) {
      var r = rectOf(f.el);
      if (r.bottom < -200 || r.top > vh + 200) return;
      if (f.win) {
        // shallow window: the photograph stays nearly still behind it, so the window
        // shows its foot on the way in and its head on the way out, every part in between
        var travel = Math.max(0, f.img.offsetHeight - r.height);
        var q = clamp((vh - r.height - r.top) / Math.max(1, vh - r.height), 0, 1);
        f.img.parentNode.style.setProperty('--fy', (-(1 - q) * travel).toFixed(1) + 'px');
        return;
      }
      var p = progress(r, vh);
      f.img.style.setProperty('--z', (1 + 0.04 * p).toFixed(4));
      // parallax frames: the photograph drifts against the scroll inside its window
      if (f.parallax) f.img.style.setProperty('--fy', ((p - 0.5) * r.height * 0.22).toFixed(1) + 'px');
    });

    // The floating film travels slower than the page: it starts above the border and settles across it as the border climbs the screen.
    floats.forEach(function (f) {
      var r = rectOf(f.el);
      if (r.top < -800 || r.top > vh + 800) return;
      f.box.style.setProperty('--fy', (-0.14 * vh * (1 - clamp((vh - r.top) / vh, 0, 1))).toFixed(1) + 'px');
    });

    // Arch photographs drift sideways by 4% inside a still window.
    drifts.forEach(function (d) {
      var r = rectOf(d.el);
      if (r.bottom < -200 || r.top > vh + 200) return;
      d.img.style.setProperty('--x', (-3.7 + 3.7 * progress(r, vh)).toFixed(3) + '%');
    });

    if (smooth !== real) requestUpdate();   // keep drifting until it settles
  }

  function requestUpdate() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }

  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', function () { buildRows(); requestUpdate(); });
  window.addEventListener('load', function () { buildRows(); requestUpdate(); });
  if (reduce.addEventListener) reduce.addEventListener('change', function () { location.reload(); });
  buildRows();
  update();

  /* ---------- Contact form ---------- */
  var form = $('#contact-form');
  var thanks = $('#form-thanks');
  var error = $('#form-error');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var btn = $('.form__send', form);
    btn.disabled = true;
    error.hidden = true;
    var body = new URLSearchParams(new FormData(form)).toString();
    fetch(form.getAttribute('action') || '/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body
    }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      // On success the form is replaced by one line of thanks; no page reload.
      form.hidden = true;
      thanks.hidden = false;
      thanks.focus();
    }).catch(function () {
      btn.disabled = false;
      error.hidden = false;
    });
  });
})();
