/* ==========================================================================
   main.js: shared helpers (window.Site), FAQ accordion, back-to-top
   No libraries. Load order: main, then the feature files (all deferred)
   ========================================================================== */
(function () {
  const Site = window.Site = {
    $: (s, el = document) => el.querySelector(s),
    $$: (s, el = document) => Array.from(el.querySelectorAll(s)),
    clamp: (v, a, b) => Math.min(b, Math.max(a, v)),
    reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
    hover: matchMedia('(hover: hover) and (pointer: fine)').matches,

    rand: (a, b) => a + Math.random() * (b - a),
    ease: {
      out: t => 1 - Math.pow(1 - t, 3),
      inOut: t => t * t * (3 - 2 * t)
    },

    /* One shared animation loop: ticker.add(fn), fn(deltaSeconds, timeSeconds) */
    ticker: (() => {
      const fns = new Set();
      let raf = 0, last = 0;
      const loop = now => {
        const dt = Math.min((now - last) / 1000, .05);
        last = now;
        fns.forEach(fn => fn(dt, now / 1000));
        raf = fns.size ? requestAnimationFrame(loop) : 0;
      };
      return {
        add(fn) { fns.add(fn); if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } },
        remove(fn) { fns.delete(fn); }
      };
    })(),

    /* Animates a number. Returns { kill } */
    tween({ from, to, duration, delay = 0, ease = Site.ease.out, update, done }) {
      let t = -delay;
      const fn = dt => {
        t += dt;
        if (t < 0) return;
        const k = Math.min(t / duration, 1);
        update(from + (to - from) * ease(k));
        if (k === 1) { Site.ticker.remove(fn); done?.(); }
      };
      Site.ticker.add(fn);
      return { kill: () => Site.ticker.remove(fn) };
    },

    /* Runs fn(deltaSeconds, time) every frame, only while el is near the viewport. */
    whileVisible(el, fn) {
      let on = false;
      new IntersectionObserver(([e]) => {
        if (e.isIntersecting === on) return;
        on = e.isIntersecting;
        Site.ticker[on ? 'add' : 'remove'](fn);
      }, { rootMargin: '80px' }).observe(el);
    },

    /* Sizes a canvas to its box and returns { ctx, w, h } in CSS pixels. */
    fitCanvas(canvas, maxDpr = 2) {
      const dpr = Math.min(devicePixelRatio || 1, maxDpr);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx, w, h };
    }
  };
  const { $, $$ } = Site;

  /* FAQ: native <details>, with an animated height on top */
  $$('.faq details').forEach(item => {
    const summary = $('summary', item), body = $('.faq__body', item);
    summary.addEventListener('click', e => {
      if (Site.reduced) return;
      e.preventDefault();
      const closing = item.open && !item.dataset.closing;
      const from = item.open ? body.offsetHeight : 0;
      body.getAnimations().forEach(a => a.cancel());
      item.open = true;
      if (closing) item.dataset.closing = '1'; else delete item.dataset.closing;
      const to = closing ? 0 : body.scrollHeight;
      const anim = body.animate({ height: [from + 'px', to + 'px'] }, { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
      if (closing) anim.onfinish = () => { item.open = false; delete item.dataset.closing; };
    });
  });

  /* Back to top */
  const top = $('.to-top');
  if (top) {
    // Offered only while scrolling back up, so it never sits on the content being read.
    let last = scrollY;
    addEventListener('scroll', () => {
      const y = scrollY;
      if (Math.abs(y - last) < 6) return;
      top.classList.toggle('is-on', y < last && y > innerHeight);
      last = y;
    }, { passive: true });
    top.addEventListener('click', () => {
      scrollTo({ top: 0, behavior: Site.reduced ? 'auto' : 'smooth' });
      $('.logo').focus({ preventScroll: true });
    });
  }
})();
