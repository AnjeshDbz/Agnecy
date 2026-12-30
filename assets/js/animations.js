/* ==========================================================================
   animations.js: scroll effects
     data-rise     Animated Content: block slides up into place
     data-stagger  Animated Content on each child, one after another
     data-fade     Fade Content: opacity with a slight blur
     data-fill     statement whose words light up as it is scrolled
     data-expand   Scroll Expand: framed picture opens to full bleed
   Elements are only hidden here, at runtime, so nothing is lost without JS.
   ========================================================================== */
(function () {
  const { $, $$, clamp, reduced, ease } = window.Site;
  if (reduced) return;

  /* ---- Animated Content + Fade Content ---- */
  const EASE = 'cubic-bezier(.2,.8,.2,1)';
  const rise = [{ opacity: 0, transform: 'translateY(60px)' }, { opacity: 1, transform: 'none' }];
  const fade = [{ opacity: 0, filter: 'blur(8px)' }, { opacity: 1, filter: 'blur(0)' }];
  // Headings rise out of a mask instead of blurring in.
  const line = [{ clipPath: 'inset(0 0 100% 0)', transform: 'translateY(.7em)' }, { clipPath: 'inset(-10% -5% -25% -5%)', transform: 'none' }];
  const jobs = new Map();
  const seen = new IntersectionObserver(entries => entries.forEach(e => {
    // Also reveal anything already scrolled past (anchor links, fast scrolling).
    if (!e.isIntersecting && e.boundingClientRect.top > 0) return;
    seen.unobserve(e.target);
    jobs.get(e.target).forEach(a => a.play());
  }), { rootMargin: '0px 0px -10% 0px' });
  const prepare = (trigger, els, frames) => {
    jobs.set(trigger, els.map((el, i) => {
      const a = el.animate(frames, { duration: 850, delay: i * 80, easing: EASE, fill: 'backwards' });
      a.pause();
      a.onfinish = () => a.cancel(); // hand styling back to the stylesheet
      return a;
    }));
    seen.observe(trigger);
  };
  $$('[data-rise]').forEach(el => prepare(el, [el], rise));
  $$('[data-fade]').forEach(el => prepare(el, [el], /^H\d$/.test(el.tagName) ? line : fade));
  $$('[data-stagger]').forEach(el => prepare(el, Array.from(el.children), rise));

  /* ---- Hero entrance: headline, text, buttons, then the slide tabs ---- */
  $$('.hero h1, .hero__sub, .hero__cta, .hero__tabs button').forEach((el, i) => {
    const head = el.nodeName === 'H1';
    el.animate(head ? line : rise.map((k, n) => n ? k : { opacity: 0, transform: 'translateY(26px)' }), { duration: head ? 1000 : 800, delay: 120 + i * 95, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
  });

  /* ---- Service chapters: each card settles back as the next one covers it ---- */
  $$('[data-chapters]').forEach(root => {
    const cards = $$('.chapter', root), pinned = matchMedia('(min-width: 1024px) and (min-height: 740px)');
    let queued = false;
    const apply = () => {
      queued = false;
      cards.forEach((c, i) => {
        const next = cards[i + 1];
        const p = next && pinned.matches ? clamp(1 - (next.getBoundingClientRect().top - 90) / c.offsetHeight, 0, 1) : 0;
        c.style.transform = p ? `scale(${1 - .06 * p})` : '';
        c.style.filter = p ? `brightness(${1 - .45 * p})` : '';
      });
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(apply); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
  });

  /* ---- Results: each small picture draws itself when its card is seen ---- */
  $$('[data-metrics] .metric').forEach(card => {
    card.classList.add('is-waiting');
    new IntersectionObserver(([e], io) => {
      if (!e.isIntersecting) return;
      io.disconnect(); card.classList.remove('is-waiting');
    }, { threshold: .35 }).observe(card);
  });

  /* ---- Scroll-filled statement ---- */
  $$('[data-fill]').forEach(el => {
    const words = [];
    const split = node => Array.from(node.childNodes).forEach(n => {
      if (n.nodeName === 'IMG') { words.push(n); return; }
      if (n.nodeType !== 3) return split(n);
      const out = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach(t => {
        if (!t.trim()) { out.append(t); return; }
        const w = document.createElement('span');
        w.textContent = t; words.push(w); out.append(w);
      });
      n.replaceWith(out);
    });
    split(el);
    let queued = false;
    const apply = () => {
      queued = false;
      const r = el.getBoundingClientRect(), h = innerHeight;
      // starts as the first line enters, complete once the block sits mid-screen
      const p = clamp((h * .9 - r.top) / (h * .4 + r.height * .5), 0, 1), head = p * (words.length + 4);
      words.forEach((w, i) => { w.style.opacity = .2 + .8 * clamp((head - i) / 4, 0, 1); });
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(apply); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    apply();
  });

  /* ---- Scroll Expand ---- */
  $$('[data-expand]').forEach(el => {
    const track = $('.expand__track', el), stage = $('.expand__stage', el), frame = $('.expand__frame', el);
    const img = $('img', frame), scrim = $('.expand__scrim', el), text = $('.expand__text', el);
    let queued = false;
    const step = (a, b, x) => ease.inOut(clamp((x - a) / (b - a), 0, 1));
    const apply = () => {
      queued = false;
      const r = track.getBoundingClientRect(), h = stage.offsetHeight;
      const p = clamp((h * .5 - r.top) / (r.height - h * .5), 0, 1); // 0 as it enters, 1 at the end of the pin
      const open = step(0, .62, p), y = 9 * (1 - open), x = 11 * (1 - open);
      frame.style.clipPath = `inset(${y}% ${x}% ${y}% ${x}% round ${36 * (1 - open)}px)`;
      img.style.transform = `scale(${1.18 - .18 * open})`;
      scrim.style.opacity = step(.46, .66, p);
      text.style.opacity = step(.54, .74, p);
      text.style.transform = `translateY(${40 * (1 - step(.54, .74, p))}px)`;
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(apply); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    apply();
  });
})();
