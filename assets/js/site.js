/* ==========================================================================
   SLATE — interaction

   Scrolling is the browser's own. The scroll storytelling lives in site.css as
   keyframes tied to scroll position; this script does not animate anything
   frame by frame. It:
   - switches classes when things enter the screen,
   - hands CSS a few measurements it cannot take itself,
   - feeds scroll progress to the keyframes only in browsers that lack
     scroll-driven animations,
   - runs the menu, FAQ and lightbox.
   No libraries.
   ========================================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));

  const nav = $('#nav');
  const menu = $('#menu');
  const toggle = $('.nav-toggle');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasIO = 'IntersectionObserver' in window;
  const native = root.classList.contains('sda'); // scroll-driven animations available

  // reduced motion: no pinning, no scroll-linked motion
  if (reduce) root.classList.add('static');
  const isStatic = reduce;

  // run at most once per frame
  const framed = (fn) => {
    let queued = false;
    return () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; fn(); }); };
  };

  /* ---------- first paint: the loader lifts once the hero image is ready ---------- */
  function initIntro() {
    const ready = () => { root.classList.add('is-ready'); root.classList.remove('is-loading'); };
    if (reduce) { ready(); return; }
    const started = performance.now();
    // loaded and decoded, so an image is never caught mid-arrival
    const whenDrawn = (img) => new Promise((res) => {
      if (!img || (img.complete && img.naturalWidth)) res();
      else { img.addEventListener('load', res, { once: true }); img.addEventListener('error', res, { once: true }); }
    }).then(() => (img && img.decode ? img.decode().catch(() => {}) : null));
    // the render, and the plan and drawing behind it: all three take part in the first scroll
    const pictures = $$('.hero-render-img img, .hero-plan img, .hero-sketch img').map(whenDrawn);
    const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    const cap = new Promise((res) => setTimeout(res, 3200));
    Promise.race([Promise.all(pictures.concat(fonts)), cap])
      .then(() => setTimeout(ready, Math.max(0, 1150 - (performance.now() - started))));
  }

  /* ---------- headings split into words so each can rise on its own ---------- */
  function splitWords(el) {
    const text = el.textContent.trim().replace(/\s+/g, ' ');
    el.setAttribute('aria-label', text);
    el.textContent = '';
    text.split(' ').forEach((word, i) => {
      const w = document.createElement('span');
      w.className = 'w';
      w.setAttribute('aria-hidden', 'true');
      w.style.setProperty('--i', i);
      const inner = document.createElement('span');
      inner.textContent = word;
      w.appendChild(inner);
      el.appendChild(w);
      el.appendChild(document.createTextNode(' '));
    });
  }

  /* ---------- arrive when scrolled into view ---------- */
  function initReveals() {
    if (!hasIO || isStatic) return; // reduced motion: everything is simply there
    $$('[data-split],[data-fill]').forEach(splitWords);
    ['.svc-row', '.qa', '.imagine li'].forEach((sel) => {
      $$(sel).forEach((el, i) => el.style.setProperty('--d', (i % 6) * 60 + 'ms'));
    });
    root.classList.add('io');

    const once = (targets, rootMargin, threshold = 0) => {
      const io = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
        });
      }, { rootMargin, threshold });
      targets.forEach((t) => io.observe(t));
    };
    once($$('[data-reveal],[data-split]'), '0px 0px -8% 0px', 0.05);
    once($$('[data-fill],.steps-wrap'), '0px 0px -28% 0px', 0.2);
    once($$('.ps,.work'), '0px 0px -42% 0px');
  }

  /* ---------- hero: numbers CSS cannot work out for itself ----------
     The drawing shares the render's frame so the two line up exactly. For
     frame 4 it is shown smaller, so the whole elevation reads at a glance.
     How much smaller depends on how the image is cropped to this screen. */
  function initHero() {
    const hero = $('.hero');
    const pin = $('.hero-pin');
    const sketch = $('.hero-sketch');
    if (!hero || !sketch || isStatic) return;
    // where the building sits inside the 2688 × 1512 frame
    const IMG = { w: 2688, h: 1512, x0: 407 / 2688, x1: 2494 / 2688, y0: 553 / 1512, y1: 1005 / 1512 };
    const narrowMq = matchMedia('(max-width: 800px), (max-aspect-ratio: 4/5)');

    const layout = () => {
      const W = pin.clientWidth, H = pin.clientHeight;
      if (!W || !H) return;
      const narrow = narrowMq.matches;
      const hx = (parseFloat(getComputedStyle(hero).getPropertyValue('--hx')) || 50) / 100;
      const s = Math.max(W / IMG.w, H / IMG.h);              // object-fit: cover
      const dw = IMG.w * s, dh = IMG.h * s;
      const ox = (W - dw) * hx, oy = (H - dh) * 0.5;
      const bw = (IMG.x1 - IMG.x0) * dw, bh = (IMG.y1 - IMG.y0) * dh;
      const lx = IMG.x0 * dw + bw / 2, ly = IMG.y0 * dh + bh / 2; // building centre, in the image
      const tw = narrow ? W * 0.9 : Math.min(W * 0.58, H * 0.93, 1200); // width it should read at
      const tcx = narrow ? W * 0.5 : W * 0.43;
      const tcy = narrow ? H * 0.42 : H * 0.44; // lifted to leave the headline a clear band below
      // give the drawing the whole cover-fitted frame, not a cropped window, so it can shrink whole
      sketch.style.left = ox + 'px';
      sketch.style.top = oy + 'px';
      sketch.style.width = dw + 'px';
      sketch.style.height = dh + 'px';
      sketch.style.transformOrigin = `${lx}px ${ly}px`;
      hero.style.setProperty('--sk-x', (tcx - (ox + lx)).toFixed(2) + 'px');
      hero.style.setProperty('--sk-y', (tcy - (oy + ly)).toFixed(2) + 'px');
      hero.style.setProperty('--sk-k', (tw / bw).toFixed(5));
    };
    layout();
    addEventListener('resize', framed(layout), { passive: true });
    if (narrowMq.addEventListener) narrowMq.addEventListener('change', layout);
  }

  /* ---------- UNSEEN → is SEEN. ---------- */
  function initProblem() {
    const ps = $('.ps');
    const un = $('.ps-un');
    const is = $('.ps-is');
    const solution = $('.ps-step-para .ps-para'); // the first thing the solution shows
    if (!ps || !un || !is || !solution || isStatic) return;

    // widths in em, so the swap animates and still scales with the type
    const measure = () => {
      const fs = parseFloat(getComputedStyle(un).fontSize) || 1;
      const hold = [un.style.width, is.style.width, un.style.transition, is.style.transition];
      un.style.transition = is.style.transition = 'none';
      un.style.width = is.style.width = 'auto';
      const unW = un.getBoundingClientRect().width / fs;
      const isW = is.getBoundingClientRect().width / fs;
      un.style.width = hold[0]; is.style.width = hold[1];
      void un.offsetWidth;
      un.style.transition = hold[2]; is.style.transition = hold[3];
      ps.style.setProperty('--un-w', unW.toFixed(4) + 'em');
      ps.style.setProperty('--is-w', isW.toFixed(4) + 'em');
    };
    measure();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

    // keep the sticky heading and the cards in step on phones
    const left = $('.ps-left');
    const syncHead = () => {
      if (innerWidth <= 800) ps.style.setProperty('--mh', left.offsetHeight + 'px');
      else ps.style.removeProperty('--mh');
    };
    syncHead();
    addEventListener('resize', framed(syncHead), { passive: true });

    if (!hasIO) { ps.classList.add('is-solved'); return; }
    // solved as the paragraph rises into the lower part of the screen
    new IntersectionObserver(([e]) => {
      ps.classList.toggle('is-solved', e.isIntersecting || e.boundingClientRect.top < 0);
    }, { rootMargin: '0px 0px -18% 0px' }).observe(solution);
  }

  /* ---------- one item at a time lights up as it crosses a line on screen ---------- */
  function spotlight(items, rootMargin, cls) {
    if (!items.length) return;
    items[0].classList.add(cls);
    if (!hasIO) return;
    const io = new IntersectionObserver((entries) => {
      const hit = entries.filter((e) => e.isIntersecting).pop();
      if (!hit) return;
      items.forEach((el) => el.classList.toggle(cls, el === hit.target));
    }, { rootMargin });
    items.forEach((el) => io.observe(el));
  }

  /* ---------- work: the reel runs sideways as the page scrolls ---------- */
  function initWork() {
    const work = $('.work');
    const track = $('.reel-track');
    const reel = $('.reel');
    if (!work || !track) return;

    // media loads just before it is needed; videos play only while on screen
    const hydrate = () => {
      // the whole reel at once, so nothing pops in while it runs sideways
      $$('img[loading="lazy"]', work).forEach((img) => { img.loading = 'eager'; });
      $$('video[data-src]', work).forEach((v) => { v.src = v.dataset.src; v.removeAttribute('data-src'); v.load(); });
    };
    if (!hasIO) hydrate();
    else {
      const near = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { hydrate(); near.disconnect(); }
      }, { rootMargin: '150% 0px' });
      near.observe(work);
      const onScreen = new IntersectionObserver((entries) => {
        entries.forEach((e) => {
          const v = e.target;
          if (e.isIntersecting) { if (v.src && !reduce) v.play().catch(() => {}); }
          else v.pause();
        });
      }, { threshold: 0.2 });
      $$('video', reel).forEach((v) => onScreen.observe(v));
    }

    // phones swipe the reel directly; a small bar shows how far along it is
    const bar = $('.reel-bar i');
    reel.addEventListener('scroll', framed(() => {
      const max = reel.scrollWidth - reel.clientWidth;
      if (max > 0 && innerWidth <= 800) bar.style.transform = `scaleX(${reel.scrollLeft / max})`;
    }), { passive: true });

    if (isStatic) return;

    // the section is as tall as the reel is long, so vertical scroll carries it sideways
    const RATE = 0.62; // vertical scroll spent per pixel of sideways travel
    const size = () => {
      const vw = root.clientWidth;
      root.style.setProperty('--sbw', (innerWidth - vw) + 'px');
      if (innerWidth <= 800) { work.style.height = ''; return; }
      const dist = Math.max(0, track.scrollWidth - vw);
      work.style.height = Math.round(innerHeight + dist * RATE) + 'px';
    };
    size();
    addEventListener('resize', framed(size), { passive: true });
    addEventListener('load', size);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);

    // arrow keys nudge the page, which moves the reel
    reel.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      if (innerWidth <= 800) return;
      e.preventDefault();
      scrollBy({ top: innerHeight * 0.5 * (e.key === 'ArrowRight' ? 1 : -1), behavior: 'smooth' });
    });
  }

  /* ---------- a carousel shown as one cover: its slides play in place on hover ---------- */
  function initStacks() {
    const canHover = matchMedia('(hover: hover)').matches;
    $$('.is-stack').forEach((fig) => {
      const btn = $('.reel-open', fig);
      const slides = $$('img', btn);
      const count = $('.stack-n', fig);
      let at = 0;
      let timer = null;
      const show = (k) => {
        at = (k + slides.length) % slides.length;
        slides.forEach((s, i) => s.classList.toggle('is-on', i === at));
        if (count) count.textContent = at + 1;
        btn.dataset.at = at; // the lightbox opens on the slide being shown
      };
      if (!canHover || reduce || slides.length < 2) return;
      // a short beat before the first change, so a quick click still opens on the cover
      const tick = () => { show(at + 1); timer = setTimeout(tick, 1400); };
      const stop = () => { clearTimeout(timer); timer = null; };
      fig.addEventListener('mouseenter', () => { if (!timer) timer = setTimeout(tick, 650); });
      fig.addEventListener('mouseleave', () => { stop(); show(0); });
      // opening the lightbox holds the cover on the slide it opened from
      btn.addEventListener('click', stop);
    });
  }

  /* ---------- scroll progress for browsers without scroll-driven animations ----------
     Writes each section's progress (0 to 1) into --t. The keyframes in site.css
     read it. Not used where the browser ties animations to scroll itself. */
  function initScrollLink() {
    if (native || isStatic) return;
    const sections = $$('[data-sl]').map((el) => ({ el, mode: el.dataset.sl, last: -1 }));
    const update = () => {
      const vh = innerHeight;
      sections.forEach((s) => {
        const r = s.el.getBoundingClientRect();
        if (r.bottom < -vh || r.top > vh * 2) return;
        let t = s.mode === 'contain'
          ? -r.top / Math.max(1, r.height - vh)       // while the section holds the screen
          : (vh - r.top) / (vh + r.height);           // from first pixel in to last pixel out
        t = Math.min(1, Math.max(0, t));
        if (Math.abs(t - s.last) < 0.00004) return;
        s.last = t;
        s.el.style.setProperty('--t', t.toFixed(5));
      });
    };
    addEventListener('scroll', framed(update), { passive: true });
    addEventListener('resize', framed(update), { passive: true });
    addEventListener('load', update);
    update();
  }

  /* ---------- nav: clear over the intro, solid after, light over dark sections ---------- */
  function initNav() {
    if (!hasIO) { nav.classList.add('is-solid'); return; }
    const strip = { rootMargin: '0px 0px -94% 0px' }; // the band of screen the nav sits in
    new IntersectionObserver(([e]) => nav.classList.toggle('is-solid', e.isIntersecting), strip).observe($('.after-hero'));
    const dark = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? dark.add(e.target) : dark.delete(e.target)));
      nav.classList.toggle('is-dark', dark.size > 0);
    }, strip);
    $$('.work, .finale-dark, .foot').forEach((el) => io.observe(el));
  }

  function setMenu(open) {
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    nav.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.body.style.overflow = open ? 'hidden' : '';
  }

  function initMenu() {
    toggle.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('is-open')) setMenu(false); });
    matchMedia('(min-width: 801px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });
  }

  // in-page links scroll natively (CSS scroll-behavior); only housekeeping here
  function initAnchors() {
    $$('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        if (a.getAttribute('href') === '#') { e.preventDefault(); return; }
        if (menu.classList.contains('is-open')) setMenu(false);
      });
    });
  }

  function initFaq() {
    const items = $$('.qa');
    items.forEach((qa) => {
      const btn = $('.qa-q', qa);
      btn.addEventListener('click', () => {
        const open = !qa.classList.contains('is-open');
        items.forEach((other) => {
          other.classList.remove('is-open');
          $('.qa-q', other).setAttribute('aria-expanded', 'false');
        });
        qa.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
      });
    });
  }

  function initLightbox() {
    const lb = $('.lb');
    if (!lb || typeof lb.showModal !== 'function') return;
    const stage = $('.lb-stage', lb);
    const cap = $('.lb-cap', lb);
    // one entry per picture or film; a carousel cover contributes all of its slides
    const entries = [];
    $$('.reel-open').forEach((btn) => {
      const media = $$('img, video', btn);
      media.forEach((el, i) => entries.push({ btn, el, i, n: media.length }));
    });
    let index = 0;

    const label = (entry) => {
      const fig = entry.btn.closest('.reel-item');
      const group = entry.btn.closest('.reel-group');
      const client = group ? group.dataset.client || '' : '';
      const fc = $('figcaption', fig);
      const detail = fc ? fc.textContent.replace(/\s+/g, ' ').trim() : '';
      const count = entry.n > 1 ? `${entry.i + 1} / ${entry.n}` : '';
      return [client, detail, count].filter(Boolean).join(' · ');
    };

    const render = () => {
      const entry = entries[index];
      const src = entry.el;
      stage.textContent = '';
      if (src.tagName === 'IMG') {
        const el = new Image();
        el.alt = src.alt;
        const set = src.getAttribute('srcset') || '';
        const full = set.split(',').pop().trim().split(' ')[0];
        el.src = full || src.currentSrc || src.src;
        stage.appendChild(el);
      } else {
        const el = document.createElement('video');
        el.src = src.dataset.src || src.currentSrc || src.src;
        el.poster = src.poster;
        el.loop = true; el.muted = true; el.playsInline = true; el.controls = true; el.autoplay = true;
        stage.appendChild(el);
        el.play().catch(() => {});
      }
      cap.textContent = label(entry);
    };

    const go = (d) => { index = (index + d + entries.length) % entries.length; render(); };

    $$('.reel-open').forEach((btn) => btn.addEventListener('click', () => {
      const at = +btn.dataset.at || 0;
      index = entries.findIndex((e) => e.btn === btn && e.i === at);
      if (index < 0) index = entries.findIndex((e) => e.btn === btn);
      render();
      lb.showModal();
    }));
    $('.lb-x', lb).addEventListener('click', () => lb.close());
    $('.lb-prev', lb).addEventListener('click', () => go(-1));
    $('.lb-next', lb).addEventListener('click', () => go(1));
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target === stage) lb.close(); });
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    });
    lb.addEventListener('close', () => { stage.textContent = ''; });
  }

  initIntro();
  initReveals();
  initHero();
  initProblem();
  spotlight($$('.svc-row'), '-54% 0px -46% 0px', 'is-active');
  initWork();
  initStacks();
  initScrollLink();
  initNav();
  initMenu();
  initAnchors();
  initFaq();
  initLightbox();
})();
