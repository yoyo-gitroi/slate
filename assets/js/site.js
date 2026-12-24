/* ==========================================================================
   SLATE — motion and interaction
   Plain script, no build step. Depends on GSAP (ScrollTrigger, SplitText,
   CustomEase) and Lenis, all vendored in assets/js/vendor.
   ========================================================================== */
(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const hasLibs = !!(window.gsap && window.ScrollTrigger && window.SplitText && window.CustomEase);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const motion = hasLibs && !reduce;

  let lenis = null;
  const nav = $('#nav');
  const menu = $('#menu');
  const toggle = $('.nav-toggle');

  /* ------------------------------------------------------------------------
     Shared: lazy media, menu, FAQ, lightbox, anchors (work with or without motion)
     ------------------------------------------------------------------------ */

  function hydrateMedia(scope) {
    $$('img[data-src]', scope).forEach((img) => {
      if (img.dataset.srcset) img.srcset = img.dataset.srcset;
      img.src = img.dataset.src;
      img.removeAttribute('data-src');
      img.removeAttribute('data-srcset');
    });
    $$('video[data-src]', scope).forEach((v) => {
      v.src = v.dataset.src;
      v.removeAttribute('data-src');
      v.load();
    });
  }

  function initLazyMedia() {
    const work = $('.work');
    if (!('IntersectionObserver' in window)) { hydrateMedia(work); return; }
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) { hydrateMedia(work); io.disconnect(); }
    }, { rootMargin: '150% 0px' });
    io.observe(work);

    // play videos only while they are on screen
    const vio = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        const v = e.target;
        if (e.isIntersecting) { if (v.src && !reduce) v.play().catch(() => {}); }
        else v.pause();
      });
    }, { threshold: 0.2 });
    $$('.reel video').forEach((v) => vio.observe(v));
  }

  function setMenu(open) {
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    nav.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (lenis) open ? lenis.stop() : lenis.start();
    else document.body.style.overflow = open ? 'hidden' : '';
  }

  function initMenu() {
    toggle.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('is-open')) setMenu(false); });
    matchMedia('(min-width: 801px)').addEventListener('change', (e) => { if (e.matches) setMenu(false); });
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
        if (window.ScrollTrigger) setTimeout(() => ScrollTrigger.refresh(), 750);
      });
    });
  }

  function initLightbox() {
    const lb = $('.lb');
    if (!lb || typeof lb.showModal !== 'function') return;
    const stage = $('.lb-stage', lb);
    const cap = $('.lb-cap', lb);
    const openers = $$('.reel-open');
    let index = 0;

    const label = (btn) => {
      const fig = btn.closest('.reel-item');
      const group = btn.closest('.reel-group');
      const title = $('h3', group).textContent.replace(/\s+/g, ' ').trim();
      const fc = $('figcaption', fig);
      const detail = fc ? fc.textContent.replace(/\s+/g, ' ').trim() : '';
      const inGroup = $$('.reel-open', group);
      const count = inGroup.length > 1 && !fc ? ` ${inGroup.indexOf(btn) + 1} / ${inGroup.length}` : '';
      return [title, detail].filter(Boolean).join(' · ') + (count ? ' ·' + count : '');
    };

    const render = () => {
      const btn = openers[index];
      const img = $('img', btn);
      const vid = $('video', btn);
      stage.textContent = '';
      if (img) {
        const el = new Image();
        el.alt = img.alt;
        el.src = img.dataset.src || img.currentSrc || img.src;
        const full = (img.dataset.srcset || img.srcset || '').split(',').pop().trim().split(' ')[0];
        if (full) el.src = full;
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

    openers.forEach((btn, i) => btn.addEventListener('click', () => {
      index = i; render(); lb.showModal(); if (lenis) lenis.stop();
    }));
    $('.lb-x', lb).addEventListener('click', () => lb.close());
    $('.lb-prev', lb).addEventListener('click', () => go(-1));
    $('.lb-next', lb).addEventListener('click', () => go(1));
    lb.addEventListener('click', (e) => { if (e.target === lb || e.target === stage) lb.close(); });
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    });
    lb.addEventListener('close', () => { stage.textContent = ''; if (lenis) lenis.start(); });
  }

  // where an in-page link should land (sections with pinned stages need care)
  function targetY(el) {
    const vh = innerHeight;
    const top = el.getBoundingClientRect().top + scrollY;
    if (el.id === 'top') return 0;
    if (el.id === 'contact') return top + el.offsetHeight - vh;
    if (el.id === 'about') return top - vh * 0.24;
    if (el.id === 'services') return top - nav.offsetHeight - vh * 0.06;
    return top;
  }

  function goTo(el, immediate) {
    const y = Math.max(0, targetY(el));
    if (lenis) {
      const dist = Math.abs(y - scrollY);
      lenis.scrollTo(y, { immediate: !!immediate, duration: clamp(dist / 2600, 1.1, 2.6), easing: (t) => 1 - Math.pow(1 - t, 4), force: true });
    } else {
      scrollTo({ top: y, behavior: immediate || reduce ? 'auto' : 'smooth' });
    }
  }

  function initAnchors() {
    $$('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        const id = a.getAttribute('href').slice(1);
        if (!id) { e.preventDefault(); return; }
        const el = document.getElementById(id);
        if (!el) return;
        e.preventDefault();
        if (menu.classList.contains('is-open')) setMenu(false);
        goTo(el);
      });
    });
  }

  initLazyMedia();
  initMenu();
  initFaq();
  initLightbox();
  initAnchors();

  /* ------------------------------------------------------------------------
     Static mode: reduced motion, or libraries missing
     ------------------------------------------------------------------------ */
  if (!motion) {
    root.classList.add('static');
    const l = $('.loader'); if (l) l.remove();
    hydrateMedia(document);
    const solid = () => nav.classList.toggle('is-solid', scrollY > 40);
    addEventListener('scroll', solid, { passive: true }); solid();
    return;
  }

  /* ------------------------------------------------------------------------
     Motion
     ------------------------------------------------------------------------ */
  gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
  CustomEase.create('slate', '0.19,1,0.22,1');
  CustomEase.create('slateIO', '0.76,0,0.24,1');
  gsap.defaults({ ease: 'slate', duration: 1 });
  ScrollTrigger.config({ ignoreMobileResize: true });

  const SCRUB = finePointer ? 0.35 : 0.65;

  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  const startHash = location.hash && document.getElementById(location.hash.slice(1));
  if (!startHash) scrollTo(0, 0);

  if (window.Lenis) {
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }

  /* ---------- intro: loader lifts, render settles, headline rises ---------- */
  function initIntro() {
    const loader = $('.loader');
    const heroImg = $('.hero-render-img img');
    const titleLines = $$('.hero-title > span > span');

    gsap.set(titleLines, { yPercent: 110 });
    gsap.set(nav, { yPercent: -105 });
    gsap.set('.hero-meta', { autoAlpha: 0 });
    gsap.set('.hero-render-img', { scale: 1.16 });
    gsap.set('.loader-logo > span', { yPercent: 110 });

    const done = () => {
      if (loader) loader.remove();
      root.classList.add('is-ready');
      if (lenis) lenis.start();
    };

    const reveal = gsap.timeline({ paused: true, onComplete: done })
      .to('.loader-line i', { scaleX: 1, duration: 0.45, ease: 'power2.out' }, 0)
      .to('.loader-logo > span', { yPercent: -110, duration: 0.7, ease: 'slateIO' }, 0.3)
      .to('.loader-line', { autoAlpha: 0, duration: 0.3 }, 0.4)
      .to(loader, { yPercent: -100, duration: 1.15, ease: 'slateIO' }, 0.55)
      .to('.hero-render-img', { scale: 1, duration: 2.2, ease: 'slate' }, 0.6)
      .to(titleLines, { yPercent: 0, duration: 1.25, stagger: 0.1 }, 1.15)
      .to(nav, { yPercent: 0, duration: 1.1 }, 1.25)
      .to('.hero-meta', { autoAlpha: 1, duration: 0.9, ease: 'power2.out' }, 1.6);

    if (startHash) {
      // deep link: no ceremony, land where asked
      reveal.progress(1);
      requestAnimationFrame(() => { ScrollTrigger.refresh(); goTo(startHash, true); });
      return;
    }

    const imgReady = new Promise((res) => {
      if (heroImg.complete && heroImg.naturalWidth) res();
      else { heroImg.addEventListener('load', res, { once: true }); heroImg.addEventListener('error', res, { once: true }); }
    }).then(() => (heroImg.decode ? heroImg.decode().catch(() => {}) : null));
    const cap = new Promise((res) => setTimeout(res, 3500));

    const hello = gsap.timeline()
      .to('.loader-logo > span', { yPercent: 0, duration: 0.9 }, 0.05)
      .to('.loader-line i', { scaleX: 0.72, duration: 1.3, ease: 'power2.inOut' }, 0.1);

    Promise.all([Promise.race([imgReady, cap]), hello.then()]).then(() => reveal.play());
  }

  /* ---------- hero: one scrubbed sequence, five frames ---------- */
  function initHero() {
    const hero = $('.hero');
    const pin = $('.hero-pin');
    const stage = $('.hero-stage');
    const render = $('.hero-render');
    const renderImg = $('.hero-render-img');
    const planMask = $('.hero-plan-mask');
    const plan = $('.hero-plan-in');
    const skMask = $('.hero-sketch-mask');
    const sketch = $('.hero-sketch');
    const seam = $('.hero-seam');
    const end = $('.hero-end');
    const meta = $('.hero-meta');
    const count = $('.hero-count b');
    const hint = $('.hero-scroll');

    // the building's box inside the 2688 × 1512 frame shared by render and sketch
    const IMG = { w: 2688, h: 1512, x0: 407 / 2688, x1: 2494 / 2688, y0: 553 / 1512, y1: 1005 / 1512 };

    const lines = {
      2: $$('.cap[data-cap="2"] .cap-l > *'),
      3: $$('.cap[data-cap="3"] .cap-l > *'),
      4: $$('.cap[data-cap="4"] .cap-l > *'),
      5: [$('.he-sm > span'), $('.he-lg > span'), $('.he-cta > a')],
    };
    gsap.set([].concat(lines[2], lines[3], lines[4], lines[5]), { yPercent: 108 });
    gsap.set(end, { autoAlpha: 0 });

    let cur = 0;
    const show = (n) => {
      const els = lines[n];
      if (!els) return;
      gsap.killTweensOf(els);
      if (n === 5) gsap.set(end, { autoAlpha: 1 });
      if (Math.abs(gsap.getProperty(els[0], 'yPercent')) >= 100) gsap.set(els, { yPercent: 108 });
      gsap.to(els, { yPercent: 0, duration: 1.05, ease: 'slate', stagger: 0.09, delay: 0.3 });
    };
    const hide = (n) => {
      const els = lines[n];
      if (!els) return;
      gsap.killTweensOf(els);
      gsap.to(els, {
        yPercent: -108, duration: 0.38, ease: 'power2.in', stagger: 0.03,
        onComplete: () => { if (n === 5 && cur !== 5) gsap.set(end, { autoAlpha: 0 }); },
      });
    };
    const setCap = (n) => { if (n === cur) return; const prev = cur; cur = n; hide(prev); show(n); };

    let curIdx = 1;
    const mm = gsap.matchMedia();

    mm.add({ any: 'all', narrow: '(max-width: 800px), (max-aspect-ratio: 4/5)' }, (ctx) => {
      const narrow = ctx.conditions.narrow;

      // where the building sits when the frame is cover-fitted, and how to
      // shrink the sketch so the whole elevation reads at a glance
      const geo = () => {
        const W = pin.clientWidth, H = pin.clientHeight;
        const hx = (parseFloat(getComputedStyle(hero).getPropertyValue('--hx')) || 50) / 100;
        const s = Math.max(W / IMG.w, H / IMG.h);
        const dw = IMG.w * s, dh = IMG.h * s;
        const ox = (W - dw) * hx, oy = (H - dh) * 0.5;
        const bw = (IMG.x1 - IMG.x0) * dw, bh = (IMG.y1 - IMG.y0) * dh;
        const cx = ox + IMG.x0 * dw + bw / 2, cy = oy + IMG.y0 * dh + bh / 2;
        const tw = narrow ? W * 0.9 : Math.min(W * 0.58, 1200);
        const tcx = narrow ? W * 0.5 : W * 0.43;
        const tcy = narrow ? H * 0.42 : H * 0.52;
        return { W, H, dw, dh, ox, oy, lx: cx - ox, ly: cy - oy, k: tw / bw, dx: tcx - cx, dy: tcy - cy };
      };
      // the drawing gets the full cover-fitted frame (not a cropped window) so it can shrink whole
      const setOrigin = () => {
        const g = geo();
        gsap.set(sketch, { left: g.ox, top: g.oy, width: g.dw, height: g.dh, transformOrigin: `${g.lx}px ${g.ly}px` });
      };
      setOrigin();
      ScrollTrigger.addEventListener('refreshInit', setOrigin);

      const frame = (p) => {
        setCap(p < 0.12 ? 0 : p < 0.375 ? 2 : p < 0.605 ? 3 : p < 0.745 ? 4 : p < 0.905 ? 0 : 5);
        const idx = p < 0.12 ? 1 : p < 0.375 ? 2 : p < 0.605 ? 3 : p < 0.86 ? 4 : 5;
        if (idx !== curIdx) { curIdx = idx; count.textContent = '0' + idx; }
        meta.classList.toggle('is-ink', narrow ? (p > 0.05 && p < 0.87) : (p > 0.4 && p < 0.86));
        hint.style.opacity = p < 0.015 ? '' : '0';
      };

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: hero, start: 'top top', end: () => '+=' + pin.offsetHeight * 4.4,
          scrub: SCRUB, invalidateOnRefresh: true,
          onUpdate: (self) => frame(self.progress),
        },
      });

      // timeline runs 0 → 100
      const T1 = [3, 21], T2 = [29, 46], T3 = [53, 68], T4 = [75, 93];
      const d = (t) => t[1] - t[0];

      /* 1 → 2  the render gives way, the plan shows through */
      if (!narrow) {
        tl.fromTo(render, { clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 50% 0% 0%)', duration: d(T1), ease: 'power1.inOut' }, T1[0]);
        tl.fromTo(plan, { scale: 1.16, xPercent: 7 }, { scale: 1.07, xPercent: 0, duration: d(T1), ease: 'power1.out' }, T1[0]);
      } else {
        tl.fromTo(render, { clipPath: 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 52% 0%)', duration: d(T1), ease: 'power1.inOut' }, T1[0]);
        tl.fromTo(renderImg, { yPercent: 0 }, { yPercent: -7, duration: d(T1), ease: 'power1.inOut' }, T1[0]);
        tl.fromTo(plan, { scale: 1.12, yPercent: 26 }, { scale: 1.06, yPercent: 18, duration: d(T1), ease: 'power1.out' }, T1[0]);
      }

      /* 2 → 3  the render leaves, the plan takes the page */
      if (!narrow) {
        tl.to(render, { clipPath: 'inset(0% 100% 0% 0%)', duration: d(T2), ease: 'power1.inOut' }, T2[0]);
        tl.to(renderImg, { xPercent: -5, duration: d(T2), ease: 'power1.in' }, T2[0]);
        tl.to(plan, { scale: 1, duration: d(T2) + 4, ease: 'power1.out' }, T2[0]);
      } else {
        tl.to(render, { clipPath: 'inset(0% 0% 100% 0%)', duration: d(T2), ease: 'power1.inOut' }, T2[0]);
        tl.to(renderImg, { yPercent: -14, duration: d(T2), ease: 'power1.in' }, T2[0]);
        tl.to(plan, { scale: 1, yPercent: 0, duration: d(T2), ease: 'power1.inOut' }, T2[0]);
      }
      tl.set('.hero-title', { autoAlpha: 0 }, T2[1] + 0.5);
      tl.set(renderImg, { xPercent: 0, yPercent: 0 }, T2[1] + 1);

      /* 3 → 4  a line sweeps across: plan becomes drawing */
      const sx0 = narrow ? 104 : 88, sx1 = narrow ? -4 : 6;
      tl.set(skMask, { visibility: 'visible' }, T3[0] - 0.5);
      tl.fromTo(planMask, { clipPath: `inset(0% ${100 - sx0}% 0% 0%)` }, { clipPath: `inset(0% ${100 - sx1}% 0% 0%)`, duration: d(T3), ease: 'power1.inOut' }, T3[0]);
      tl.fromTo(skMask, { clipPath: `inset(0% 0% 0% ${sx0}%)` }, { clipPath: `inset(0% 0% 0% ${sx1}%)`, duration: d(T3), ease: 'power1.inOut' }, T3[0]);
      tl.fromTo(seam, { x: () => geo().W * sx0 / 100 }, { x: () => geo().W * sx1 / 100, duration: d(T3), ease: 'power1.inOut' }, T3[0]);
      tl.fromTo(seam, { opacity: 0 }, { opacity: 0.85, duration: 2 }, T3[0] + 0.5);
      tl.to(seam, { opacity: 0, duration: 2 }, T3[1] - 2.5);
      tl.set(planMask, { visibility: 'hidden' }, T3[1] + 0.5);
      tl.set(skMask, { clipPath: 'inset(0% 0% 0% 0%)' }, T3[1] + 0.5);

      /* the drawing, held at reading size */
      tl.fromTo(sketch,
        { x: () => geo().dx, y: () => geo().dy, scale: () => geo().k },
        { x: 0, y: 0, scale: 1, duration: 8.5, ease: 'power2.inOut', immediateRender: true }, T4[0]);

      /* 4 → 5  the drawing grows into place and the render returns over it */
      const back = narrow ? 'inset(0% 0% 100% 0%)' : 'inset(0% 100% 0% 0%)';
      tl.fromTo(render, { clipPath: back }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 12, ease: 'power1.inOut', immediateRender: false }, T4[0] + 6);
      tl.set(skMask, { visibility: 'hidden' }, T4[1] + 0.5);
      tl.to(renderImg, { scale: 1.045, duration: 100 - T4[1] }, T4[1]);

      // the page that follows slides over the image as it recedes
      const recede = gsap.timeline({ scrollTrigger: { trigger: '.ps', start: 'top bottom', end: 'top top', scrub: true } })
        .to(stage, { scale: 0.93, yPercent: -2.5, borderRadius: narrow ? 18 : 30, ease: 'none' }, 0)
        .to('.hero-dim', { opacity: 0.5, ease: 'none' }, 0);

      frame(0);

      return () => {
        ScrollTrigger.removeEventListener('refreshInit', setOrigin);
        recede.kill();
        gsap.set([render, renderImg, plan, planMask, skMask, sketch, seam, stage, '.hero-title', '.hero-dim'], { clearProps: 'all' });
      };
    });
  }

  /* ---------- problem → solution ---------- */
  function initProblem() {
    const cards = $$('.pcard');
    const stick = (el) => parseFloat(getComputedStyle(el).top) || 0;

    cards.forEach((card, i) => {
      const inner = $('.pcard-in', card);
      if (i > 0) {
        const dir = i % 2 ? 1 : -1;
        gsap.fromTo(inner, { rotate: 6 * dir, xPercent: 5 * dir }, {
          rotate: 0, xPercent: 0, ease: 'power2.out',
          scrollTrigger: { trigger: card, start: 'top bottom', end: () => `top ${stick(card) + 2}px`, scrub: 0.4, invalidateOnRefresh: true },
        });
      }
      const next = cards[i + 1];
      if (next) {
        const depth = cards.length - 1 - i;
        gsap.to(inner, {
          scale: 1 - 0.035 * depth, '--dim': 0.07 * depth, ease: 'none',
          scrollTrigger: { trigger: next, start: 'top 88%', end: () => `top ${stick(next)}px`, scrub: true, invalidateOnRefresh: true },
        });
        if (cards[i + 2]) {
          gsap.to(card, {
            y: -8, ease: 'none',
            scrollTrigger: { trigger: cards[i + 2], start: 'top 88%', end: () => `top ${stick(cards[i + 2])}px`, scrub: true, invalidateOnRefresh: true },
          });
        }
      }
    });

    // the figure under the pile keeps their balance
    gsap.fromTo('.pcard:first-child .pcard-art img', { rotate: -1.3 }, { rotate: 1.3, duration: 2.6, ease: 'sine.inOut', repeat: -1, yoyo: true });

    // keep the sticky heading and the cards in step on small screens
    const left = $('.ps-left');
    const ps = $('.ps');
    const syncHead = () => {
      if (innerWidth <= 800) ps.style.setProperty('--mh', left.offsetHeight + 'px');
      else ps.style.removeProperty('--mh');
    };
    syncHead();
    ScrollTrigger.addEventListener('refreshInit', syncHead);

    /* UNSEEN → is SEEN. */
    const un = $('.ps-un'), is = $('.ps-is'), isEm = $('.ps-is em');
    const fs = parseFloat(getComputedStyle(un).fontSize);
    const unW = un.getBoundingClientRect().width / fs;
    const isW = is.getBoundingClientRect().width / fs;
    gsap.set(un, { width: unW + 'em' });
    gsap.set(is, { width: '0em' });
    gsap.set(isEm, { yPercent: 110 });
    gsap.set('.ps-dot', { autoAlpha: 0 });
    gsap.set('.ps-slot-b', { yPercent: 115 });
    gsap.set('.ps-eb-b', { autoAlpha: 0, y: 10 });
    gsap.set('.ps-para-d', { autoAlpha: 0, y: 22 });

    const morph = gsap.timeline({ paused: true })
      .to('.ps-slot-a', { yPercent: -260, autoAlpha: 0, duration: 0.5, ease: 'power2.in' }, 0)
      .to('.ps-comma', { autoAlpha: 0, duration: 0.3, ease: 'power1.out' }, 0)
      .to('.ps-un > span', { yPercent: -112, duration: 0.55, ease: 'power3.in' }, 0)
      .to(un, { width: '0em', duration: 0.85, ease: 'slateIO' }, 0.22)
      .to(is, { width: isW + 'em', duration: 0.85, ease: 'slateIO' }, 0.22)
      .to(isEm, { yPercent: 0, duration: 0.95 }, 0.34)
      .to('.ps-slot-b', { yPercent: 0, duration: 1 }, 0.4)
      .to('.ps-dot', { autoAlpha: 1, duration: 0.35, ease: 'power1.out' }, 0.95)
      .to('.ps-eb-b', { autoAlpha: 1, y: 0, duration: 0.9 }, 0.55)
      .to('.ps-para-d', { autoAlpha: 1, y: 0, duration: 1.1 }, 0.65);

    ScrollTrigger.create({
      trigger: '.ps-solution', start: 'top 74%',
      onEnter: () => morph.timeScale(1).play(),
      onLeaveBack: () => morph.timeScale(1.5).reverse(),
    });

    // first reveal of the heading as the sheet arrives
    const head = [$('.ps-gw .ps-in'), $('.ps-seen .ps-in')];
    gsap.set(head, { yPercent: 108 });
    gsap.set('.ps-slot-a', { autoAlpha: 0 });
    ScrollTrigger.create({
      trigger: '.ps', start: 'top 55%', once: true,
      onEnter: () => {
        gsap.to(head, { yPercent: 0, duration: 1.25, stagger: 0.12 });
        gsap.to('.ps-slot-a', { autoAlpha: 1, duration: 0.8, delay: 0.25, ease: 'power2.out' });
      },
    });
    gsap.from('.pcard:first-child .pcard-in', {
      yPercent: 16, rotate: 4, autoAlpha: 0, duration: 1.3,
      scrollTrigger: { trigger: '.ps', start: 'top 50%', once: true },
    });

    // imagine this: each line lights up as it is read
    $$('.imagine li').forEach((li) => {
      gsap.set(li, { opacity: 0.2 });
      ScrollTrigger.create({
        trigger: li, start: 'top 72%',
        onEnter: () => gsap.to(li, { opacity: 1, duration: 0.8, ease: 'power2.out' }),
        onLeaveBack: () => gsap.to(li, { opacity: 0.2, duration: 0.5, ease: 'power2.out' }),
      });
    });
  }

  /* ---------- band: the sentence fills in as you read ---------- */
  function initBand() {
    SplitText.create('.band-title', {
      type: 'words', wordsClass: 'word', autoSplit: true,
      onSplit: (self) => gsap.fromTo(self.words, { opacity: 0.12 }, {
        opacity: 1, ease: 'none', duration: 1, stagger: 0.6,
        scrollTrigger: { trigger: '.band', start: 'top 72%', end: 'top 14%', scrub: 0.4 },
      }),
    });
  }

  /* ---------- services ---------- */
  function initServices() {
    const list = $('.svc');
    const rows = $$('.svc-row');
    let active = -1;
    const pick = () => {
      const line = innerHeight * 0.54;
      let best = 0, bestD = Infinity;
      rows.forEach((r, i) => {
        const b = r.getBoundingClientRect();
        const dd = Math.abs((b.top + b.bottom) / 2 - line);
        if (dd < bestD) { bestD = dd; best = i; }
      });
      if (best !== active) {
        active = best;
        rows.forEach((r, i) => r.classList.toggle('is-active', i === best));
      }
    };
    ScrollTrigger.create({ trigger: list, start: 'top bottom', end: 'bottom top', onUpdate: pick, onRefresh: pick });
    if (finePointer) {
      list.addEventListener('pointerenter', () => list.classList.add('is-hovering'));
      list.addEventListener('pointerleave', () => list.classList.remove('is-hovering'));
    }
    gsap.from('.svc-name > span', {
      yPercent: 108, duration: 1.2, stagger: 0.09,
      scrollTrigger: { trigger: list, start: 'top 84%', once: true },
    });
    gsap.from('.svc-i', {
      autoAlpha: 0, duration: 0.9, stagger: 0.09, delay: 0.2, ease: 'power2.out',
      scrollTrigger: { trigger: list, start: 'top 84%', once: true },
    });
  }

  /* ---------- work: a reel that runs sideways ---------- */
  function initWork() {
    const work = $('.work');
    const track = $('.reel-track');
    const reel = $('.reel');
    const bar = $('.reel-bar i');
    const groups = $$('.reel-group');
    const index = $$('.work-index li');
    const setBar = gsap.quickSetter(bar, 'scaleX');

    const markGroup = () => {
      const edge = innerWidth * 0.62;
      let on = 0;
      groups.forEach((g, i) => { if (g.getBoundingClientRect().left < edge) on = i; });
      index.forEach((li, i) => li.classList.toggle('is-on', i === on));
    };

    gsap.fromTo(work, { clipPath: 'inset(0% 4.5% 0% 4.5% round 40px)' }, {
      clipPath: 'inset(0% 0% 0% 0% round 40px)', ease: 'none',
      scrollTrigger: { trigger: work, start: 'top bottom', end: 'top 12%', scrub: true },
    });

    const mm = gsap.matchMedia();

    mm.add('(min-width: 801px)', () => {
      const dist = () => Math.max(0, track.scrollWidth - innerWidth);
      const RATE = 0.62; // vertical scroll spent per pixel of sideways travel
      const size = () => { work.style.height = Math.round(innerHeight + dist() * RATE) + 'px'; };
      size();
      ScrollTrigger.addEventListener('refreshInit', size);

      gsap.to(track, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: work, start: 'top top', end: () => '+=' + dist() * RATE,
          scrub: SCRUB, invalidateOnRefresh: true,
          onUpdate: (self) => { setBar(self.progress); markGroup(); },
        },
      });

      gsap.from('.reel-group[data-g="0"] > *', {
        y: 90, autoAlpha: 0, duration: 1.3, stagger: 0.08,
        scrollTrigger: { trigger: work, start: 'top 52%', once: true },
      });

      // keyboard: arrows move the page, which moves the reel
      const onKey = (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        e.preventDefault();
        const step = innerHeight * 0.5 * (e.key === 'ArrowRight' ? 1 : -1);
        if (lenis) lenis.scrollTo(scrollY + step, { duration: 0.9 }); else scrollBy({ top: step, behavior: 'smooth' });
      };
      reel.addEventListener('keydown', onKey);

      return () => {
        ScrollTrigger.removeEventListener('refreshInit', size);
        reel.removeEventListener('keydown', onKey);
        work.style.height = '';
        gsap.set(track, { clearProps: 'transform' });
      };
    });

    mm.add('(max-width: 800px)', () => {
      const onScroll = () => {
        const max = reel.scrollWidth - reel.clientWidth;
        setBar(max > 0 ? reel.scrollLeft / max : 0);
      };
      reel.addEventListener('scroll', onScroll, { passive: true });
      gsap.from('.reel-group[data-g="0"] > *', {
        y: 50, autoAlpha: 0, duration: 1.2, stagger: 0.08,
        scrollTrigger: { trigger: reel, start: 'top 80%', once: true },
      });
      return () => reel.removeEventListener('scroll', onScroll);
    });
  }

  /* ---------- process: the line draws, the steps wake ---------- */
  function initProcess() {
    const wrap = $('.steps-wrap');
    const line = $('.steps-line i');
    const steps = $$('.step');
    const state = { p: 0 };
    const mm = gsap.matchMedia();
    const run = (vertical) => {
      const paint = () => {
        gsap.set(line, vertical ? { scaleY: state.p, scaleX: 1 } : { scaleX: state.p, scaleY: 1 });
        steps.forEach((s, i) => s.classList.toggle('is-on', state.p > i / steps.length + 0.012));
      };
      state.p = 0; paint();
      gsap.to(state, {
        p: 1, ease: 'none', onUpdate: paint,
        scrollTrigger: vertical
          ? { trigger: wrap, start: 'top 76%', end: 'bottom 62%', scrub: 0.5 }
          : { trigger: wrap, start: 'top 82%', end: 'top 30%', scrub: 0.6 },
      });
      return () => gsap.set(line, { clearProps: 'transform' });
    };
    mm.add('(min-width: 901px)', () => run(false));
    mm.add('(max-width: 900px)', () => run(true));
  }

  /* ---------- why us ---------- */
  function initWhy() {
    const tl = gsap.timeline({ scrollTrigger: { trigger: '.cmp', start: 'top 78%', once: true } });
    tl.from('.cmp-col', { y: 70, autoAlpha: 0, duration: 1.3, stagger: 0.14 }, 0)
      .from('.cmp-col.slate li', { x: -18, autoAlpha: 0, duration: 0.9, stagger: 0.09 }, 0.35)
      .from('.cmp-col.gen li', { x: -18, autoAlpha: 0, duration: 0.9, stagger: 0.09 }, 0.5);
    gsap.from('.qa', {
      y: 30, autoAlpha: 0, duration: 1.1, stagger: 0.09,
      scrollTrigger: { trigger: '.faq-list', start: 'top 84%', once: true },
    });
  }

  /* ---------- finale: a window opens onto the work ---------- */
  function initFinale() {
    const fin = $('.finale');
    const media = $('.finale-media');
    const mm = gsap.matchMedia();

    mm.add({ wide: '(min-width: 801px)', narrow: '(max-width: 800px)' }, (ctx) => {
      const from = ctx.conditions.narrow ? 'inset(29% 4% 29% 4% round 22px)' : 'inset(25% 30% 25% 30% round 30px)';
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: { trigger: fin, start: 'top 55%', end: 'bottom bottom', scrub: SCRUB },
      });
      tl.fromTo(media, { clipPath: from }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 0.78, ease: 'power2.inOut' }, 0)
        .fromTo('.finale-media img', { scale: 1.32 }, { scale: 1.04, duration: 1, ease: 'power1.out' }, 0);
      return () => gsap.set([media, '.finale-media img'], { clearProps: 'all' });
    });

    let shown = false;
    const splits = $$('.finale-title').map((t) => SplitText.create(t, {
      type: 'lines', mask: 'lines', linesClass: 'fl', autoSplit: true,
      onSplit: (self) => { gsap.set(self.lines, { yPercent: shown ? 0 : 108 }); },
    }));
    const ctas = $$('.finale-cta');
    gsap.set(ctas, { autoAlpha: 0, y: 24 });
    ScrollTrigger.create({
      trigger: fin, start: 'top 42%', once: true,
      onEnter: () => {
        shown = true;
        splits.forEach((s) => gsap.to(s.lines, { yPercent: 0, duration: 1.3, stagger: 0.12 }));
        gsap.to(ctas, { autoAlpha: 1, y: 0, duration: 1.1, delay: 0.45 });
      },
    });

    gsap.fromTo('.foot-mark span', { yPercent: 62 }, {
      yPercent: 9, ease: 'none',
      scrollTrigger: { trigger: 'main', start: 'bottom bottom', end: () => '+=' + $('.foot').offsetHeight, scrub: true, invalidateOnRefresh: true },
    });
  }

  /* ---------- small things ---------- */
  function initReveals() {
    $$('[data-reveal="fade"]').forEach((el) => {
      gsap.from(el, { y: 26, autoAlpha: 0, duration: 1.2, scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
    $$('[data-reveal="lines"]').forEach((el) => {
      SplitText.create(el, {
        type: 'lines', mask: 'lines', autoSplit: true,
        onSplit: (self) => gsap.from(self.lines, {
          yPercent: 108, duration: 1.3, stagger: 0.11,
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        }),
      });
    });
  }

  function initMagnetic() {
    if (!finePointer) return;
    $$('[data-magnetic]').forEach((el) => {
      const xTo = gsap.quickTo(el, 'x', { duration: 0.7, ease: 'power3.out' });
      const yTo = gsap.quickTo(el, 'y', { duration: 0.7, ease: 'power3.out' });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.22);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.32);
      });
      el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });
  }

  function initCursor() {
    const el = $('.cursor');
    if (!finePointer || !el) return;
    root.classList.add('has-cursor');
    gsap.set(el, { xPercent: -50, yPercent: -50, scale: 0, autoAlpha: 1 });
    const xTo = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3.out' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3.out' });
    addEventListener('pointermove', (e) => { xTo(e.clientX); yTo(e.clientY); }, { passive: true });
    $$('.reel-open').forEach((b) => {
      b.addEventListener('pointerenter', () => gsap.to(el, { scale: 1, duration: 0.5, overwrite: 'auto' }));
      b.addEventListener('pointerleave', () => gsap.to(el, { scale: 0, duration: 0.35, ease: 'power2.out', overwrite: 'auto' }));
      b.addEventListener('click', () => gsap.to(el, { scale: 0, duration: 0.2, overwrite: 'auto' }));
    });
  }

  function initNav() {
    const hero = $('.hero');
    const darkZones = [$('.work'), $('.foot')];
    const finMedia = $('.finale');
    let lastY = scrollY, hidden = false;

    const update = () => {
      const y = scrollY;
      const pastHero = y > hero.offsetTop + hero.offsetHeight - innerHeight - 2;
      nav.classList.toggle('is-solid', pastHero);

      const probe = nav.offsetHeight / 2;
      let dark = darkZones.some((z) => { const b = z.getBoundingClientRect(); return b.top <= probe && b.bottom > probe; });
      const fb = finMedia.getBoundingClientRect();
      if (fb.top <= -innerHeight * 0.55 && fb.bottom > probe) dark = true;
      nav.classList.toggle('is-dark', dark);

      if (!pastHero || menu.classList.contains('is-open')) {
        if (hidden) { hidden = false; nav.classList.remove('is-hidden'); }
        lastY = y;
        return;
      }
      const dy = y - lastY;
      if (Math.abs(dy) > 6) {
        const hide = dy > 0;
        if (hide !== hidden) { hidden = hide; nav.classList.toggle('is-hidden', hide); }
        lastY = y;
      }
    };
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: update, onRefresh: update });
    update();
  }

  /* ---------- boot ---------- */
  const fontsReady = document.fonts && document.fonts.ready
    ? Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))])
    : Promise.resolve();

  fontsReady.then(() => {
    initHero();
    initProblem();
    initBand();
    initServices();
    initWork();
    initProcess();
    initWhy();
    initFinale();
    initReveals();
    initMagnetic();
    initCursor();
    initNav();
    initIntro();
    addEventListener('load', () => ScrollTrigger.refresh());
  });
})();
