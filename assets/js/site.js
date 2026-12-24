/* ==========================================================================
   SLATE — interaction

   Scrolling is the browser's own, and the scroll storytelling is CSS (pinned
   layers and stacking blocks, see site.css). This script never moves anything
   frame by frame. It only switches classes when things enter the screen, and
   runs the menu, the FAQ, the work rails and the lightbox.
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

  /* ---------- first paint: the loader lifts once the hero image is ready ---------- */
  function initIntro() {
    const ready = () => { root.classList.add('is-ready'); root.classList.remove('is-loading'); };
    if (reduce) { ready(); return; }
    const img = $('.hf-1 .hf-render img');
    const started = performance.now();
    const imgReady = new Promise((res) => {
      if (!img || (img.complete && img.naturalWidth)) res();
      else { img.addEventListener('load', res, { once: true }); img.addEventListener('error', res, { once: true }); }
    }).then(() => (img && img.decode ? img.decode().catch(() => {}) : null));
    const fonts = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    const cap = new Promise((res) => setTimeout(res, 3200));
    Promise.race([Promise.all([imgReady, fonts]), cap])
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
    if (!hasIO) return;
    $$('[data-split],[data-fill]').forEach(splitWords);
    // rows that belong together arrive a beat apart
    ['.svc-row', '.step', '.qa', '.imagine li'].forEach((sel) => {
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
    once($$('[data-fill]'), '0px 0px -28% 0px', 0.2);
    once($$('.ps'), '0px 0px -42% 0px');
  }

  /* ---------- UNSEEN → is SEEN. ---------- */
  function initProblem() {
    const ps = $('.ps');
    const un = $('.ps-un');
    const is = $('.ps-is');
    const solution = $('.ps-solution');
    if (!ps || !un || !is || !solution) return;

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
    addEventListener('resize', syncHead, { passive: true });

    if (!hasIO) { ps.classList.add('is-solved'); return; }
    // solved once the solution has risen past the lower quarter of the screen
    new IntersectionObserver(([e]) => {
      ps.classList.toggle('is-solved', e.isIntersecting || e.boundingClientRect.top < 0);
    }, { rootMargin: '0px 0px -26% 0px' }).observe(solution);
  }

  /* ---------- one item at a time lights up as it crosses a line on screen ---------- */
  function spotlight(items, linePercent) {
    if (!items.length) return;
    items[0].classList.add('is-active');
    if (!hasIO) return;
    const io = new IntersectionObserver((entries) => {
      const hit = entries.filter((e) => e.isIntersecting).pop();
      if (!hit) return;
      items.forEach((el) => el.classList.toggle('is-active', el === hit.target));
    }, { rootMargin: `${-linePercent}% 0px ${-(100 - linePercent)}% 0px` });
    items.forEach((el) => io.observe(el));
  }

  /* ---------- work: rails moved sideways by hand, videos play while on screen ---------- */
  function initWork() {
    $$('.proj').forEach((proj) => {
      const rail = $('.rail', proj);
      const items = $$('.rail-item', rail);
      const prev = $('.rail-prev', proj);
      const next = $('.rail-next', proj);
      const count = $('.proj-count', proj);
      if (!prev || !next) return;

      const lefts = () => items.map((it) => it.offsetLeft - items[0].offsetLeft);
      const current = () => {
        const x = rail.scrollLeft, ls = lefts();
        let best = 0;
        ls.forEach((l, i) => { if (Math.abs(l - x) < Math.abs(ls[best] - x)) best = i; });
        return best;
      };
      const paint = () => {
        const max = rail.scrollWidth - rail.clientWidth;
        const i = current();
        const atEnd = rail.scrollLeft >= max - 2;
        if (count) count.textContent = `${atEnd ? items.length : i + 1} / ${items.length}`;
        prev.disabled = rail.scrollLeft <= 2;
        next.disabled = atEnd;
        $('.proj-ctrl', proj).hidden = max <= 4;
      };
      const go = (d) => {
        const ls = lefts();
        const i = Math.min(items.length - 1, Math.max(0, current() + d));
        rail.scrollTo({ left: ls[i], behavior: reduce ? 'auto' : 'smooth' });
      };
      prev.addEventListener('click', () => go(-1));
      next.addEventListener('click', () => go(1));
      let queued = false;
      rail.addEventListener('scroll', () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; paint(); });
      }, { passive: true });
      addEventListener('resize', paint, { passive: true });
      rail.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
        if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      });
      paint();
    });

    const videos = $$('.rail video');
    const load = (v) => { if (v.dataset.src) { v.src = v.dataset.src; v.removeAttribute('data-src'); v.load(); } };
    if (!hasIO) { videos.forEach(load); return; }
    const near = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) { load(e.target); near.unobserve(e.target); } });
    }, { rootMargin: '100% 50%' });
    const onScreen = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        const v = e.target;
        if (e.isIntersecting) { load(v); if (!reduce) v.play().catch(() => {}); }
        else v.pause();
      });
    }, { threshold: 0.25 });
    videos.forEach((v) => { near.observe(v); onScreen.observe(v); });
  }

  /* ---------- nav: clear over the intro, solid after, light over dark sections ---------- */
  function initNav() {
    if (!hasIO) { nav.classList.add('is-solid'); return; }
    const strip = { rootMargin: '0px 0px -94% 0px' }; // the band of screen the nav sits in
    new IntersectionObserver(([e]) => nav.classList.toggle('is-solid', !e.isIntersecting), strip).observe($('.hero'));
    const dark = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? dark.add(e.target) : dark.delete(e.target)));
      nav.classList.toggle('is-dark', dark.size > 0);
    }, strip);
    $$('.work, .finale, .foot').forEach((el) => io.observe(el));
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
    const openers = $$('.rail-open');
    let index = 0;

    const label = (btn) => {
      const fig = btn.closest('.rail-item');
      const proj = btn.closest('.proj');
      const title = $('h3', proj).textContent.replace(/\s+/g, ' ').trim();
      const fc = $('figcaption', fig);
      const detail = fc ? fc.textContent.replace(/\s+/g, ' ').trim() : '';
      const inProj = $$('.rail-open', proj);
      const count = inProj.length > 1 && !fc ? `${inProj.indexOf(btn) + 1} / ${inProj.length}` : '';
      return [title, detail, count].filter(Boolean).join(' · ');
    };

    const render = () => {
      const btn = openers[index];
      const img = $('img', btn);
      const vid = $('video', btn);
      stage.textContent = '';
      if (img) {
        const el = new Image();
        el.alt = img.alt;
        const full = (img.getAttribute('srcset') || '').split(',').pop().trim().split(' ')[0];
        el.src = full || img.currentSrc || img.src;
        stage.appendChild(el);
      } else if (vid) {
        const el = document.createElement('video');
        el.src = vid.dataset.src || vid.currentSrc || vid.src;
        el.poster = vid.poster;
        el.loop = true; el.muted = true; el.playsInline = true; el.controls = true; el.autoplay = true;
        stage.appendChild(el);
        el.play().catch(() => {});
      }
      cap.textContent = label(btn);
    };

    const go = (d) => { index = (index + d + openers.length) % openers.length; render(); };

    openers.forEach((btn, i) => btn.addEventListener('click', () => { index = i; render(); lb.showModal(); }));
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
  initProblem();
  spotlight($$('.svc-row'), 54);
  spotlight($$('.proj'), 50);
  initWork();
  initNav();
  initMenu();
  initAnchors();
  initFaq();
  initLightbox();
})();
