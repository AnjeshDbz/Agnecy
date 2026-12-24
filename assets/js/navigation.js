/* ==========================================================================
   navigation.js: gooey nav, card-nav services panel, flowing mobile menu
   ========================================================================== */
(function () {
  const { $, $$, reduced, hover, rand } = window.Site;
  const header = $('.header');

  /* ---- Header: solid after scroll, hides on the way down ---- */
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    header.classList.toggle('is-stuck', y > 30);
    const busy = $('.cardnav.is-open') || $('.flowing.is-open') || header.contains(document.activeElement);
    if (Math.abs(y - lastY) > 6) {
      header.classList.toggle('is-hidden', y > lastY && y > 500 && !busy);
      lastY = y;
    }
  };
  addEventListener('scroll', onScroll, { passive: true });
  header.addEventListener('focusin', () => header.classList.remove('is-hidden'));
  onScroll();

  /* ---- Gooey nav: a liquid blob slides between items and throws droplets ---- */
  const nav = $('.gooey');
  if (nav) {
    const goo = $('.gooey__goo', nav), blob = $('.gooey__blob', nav);
    const items = $$('.gooey__list > li', nav);
    const home = items.find(li => $('[aria-current="page"]', li));
    const dots = Array.from({ length: 9 }, () => goo.appendChild(Object.assign(document.createElement('span'), { className: 'gooey__dot' })));
    let current = null;

    const box = li => {
      const a = li.getBoundingClientRect(), g = goo.getBoundingClientRect();
      return { x: a.left - g.left, y: a.top - g.top, width: a.width, height: a.height };
    };
    const burst = b => {
      if (reduced) return;
      dots.forEach((dot, i) => {
        const a = (i / dots.length) * Math.PI * 2 + Math.random();
        const cx = b.x + b.width / 2 - 6, cy = b.y + b.height / 2 - 6;
        const at = (x, y, s) => `translate(${x}px, ${y}px) scale(${s})`;
        dot.getAnimations().forEach(an => an.cancel());
        dot.animate([
          { transform: at(cx + Math.cos(a) * b.width * .36, cy + Math.sin(a) * 12, rand(.7, 1.5)), opacity: 1, easing: 'ease-out' },
          { transform: at(cx + Math.cos(a) * (b.width * .5 + rand(8, 24)), cy + Math.sin(a) * rand(28, 42), 1), opacity: 1, offset: .43, easing: 'ease-in' },
          { transform: at(cx, cy, .2), opacity: 0 }
        ], { duration: 740 });
      });
    };
    const moveTo = (li, instant) => {
      if (li === current && !instant) return;
      items.forEach(i => i.classList.toggle('is-lit', i === li));
      current = li;
      if (!li) { blob.style.opacity = 0; return; }
      const b = box(li);
      blob.style.transitionDuration = instant || reduced ? '0s' : '';
      Object.assign(blob.style, { transform: `translate(${b.x}px, ${b.y}px)`, width: b.width + 'px', height: b.height + 'px', opacity: 1 });
      if (!instant) burst(b);
    };
    const reset = instant => moveTo($('.cardnav.is-open') ? items.find(i => i.classList.contains('has-panel')) : home || null, instant);
    items.forEach(li => {
      if (hover) li.addEventListener('pointerenter', () => moveTo(li));
      li.addEventListener('focusin', () => moveTo(li));
    });
    nav.addEventListener('pointerleave', () => reset());
    nav.addEventListener('focusout', e => { if (!nav.contains(e.relatedTarget)) reset(); });
    new ResizeObserver(() => reset(true)).observe(nav);
    document.fonts?.ready.then(() => reset(true));

    /* ---- Card nav panel ---- */
    const holder = $('.has-panel', nav), toggle = $('.gooey__toggle', nav), panel = $('.cardnav');
    let timer;
    const setPanel = open => {
      clearTimeout(timer);
      if (toggle.getAttribute('aria-expanded') === String(open)) return;
      toggle.setAttribute('aria-expanded', open);
      panel.classList.toggle('is-open', open);
      if (!open && !nav.matches(':hover')) reset();
    };
    const later = open => { clearTimeout(timer); timer = setTimeout(() => setPanel(open), open ? 110 : 260); };
    // A mouse click right after hover must not close what hover just opened.
    toggle.addEventListener('click', e => setPanel(e.detail && hover ? true : toggle.getAttribute('aria-expanded') !== 'true'));
    if (hover) {
      [holder, panel].forEach(el => {
        el.addEventListener('pointerenter', () => later(true));
        el.addEventListener('pointerleave', () => later(false));
      });
    }
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && panel.classList.contains('is-open')) { toggle.focus(); setPanel(false); }
    });
    document.addEventListener('pointerdown', e => { if (!panel.contains(e.target) && !holder.contains(e.target)) setPanel(false); });
    // Tab order: toggle > panel links > next nav item
    const links = $$('a', panel);
    toggle.addEventListener('keydown', e => {
      if (e.key === 'Tab' && !e.shiftKey && panel.classList.contains('is-open')) { e.preventDefault(); links[0].focus(); }
    });
    panel.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      if (e.shiftKey && document.activeElement === links[0]) { e.preventDefault(); toggle.focus(); }
      if (!e.shiftKey && document.activeElement === links.at(-1)) { e.preventDefault(); setPanel(false); $('a', holder.nextElementSibling).focus(); }
    });
  }

  /* ---- Flowing menu ---- */
  const menu = $('.flowing'), burger = $('.burger');
  if (menu && burger) {
    const label = $('.sr-only', burger), rows = $$('.flowing__item', menu);
    menu.inert = true;
    const setMenu = open => {
      burger.setAttribute('aria-expanded', open);
      label.textContent = open ? 'Close menu' : 'Open menu';
      menu.classList.toggle('is-open', open);
      menu.inert = !open;
      document.body.classList.toggle('is-locked', open);
      if (open && !reduced) $$('.flowing__item > a', menu).forEach((a, i) => a.animate({ transform: ['translateY(70%)', 'none'], opacity: [0, 1] }, { duration: 600, delay: 180 + i * 55, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    };
    burger.addEventListener('click', () => setMenu(burger.getAttribute('aria-expanded') !== 'true'));
    document.addEventListener('keydown', e => {
      if (!menu.classList.contains('is-open')) return;
      if (e.key === 'Escape') { setMenu(false); burger.focus(); }
      if (e.key === 'Tab') { // keep focus inside burger + menu
        const last = $$('a', menu).at(-1);
        if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); burger.focus(); }
        if (e.shiftKey && document.activeElement === burger) { e.preventDefault(); last.focus(); }
      }
    });
    matchMedia('(min-width: 1024px)').addEventListener('change', e => e.matches && setMenu(false));

    rows.forEach(row => {
      const link = $('a', row), veil = $('.flowing__marquee', row), inner = veil.firstElementChild;
      const track = $('.flowing__track', row);
      track.innerHTML = `<span>${link.textContent}</span><i></i>`.repeat(8);
      const flow = (e, show) => {
        const r = row.getBoundingClientRect();
        const from = e.clientY && e.clientY < r.top + r.height / 2 ? -101 : 101;
        if (!show && !row.classList.contains('is-on')) return;
        row.classList.toggle('is-on', show);
        const o = { duration: reduced ? 0 : 550, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' };
        const slide = (el, y) => el.animate({ transform: show ? [`translateY(${y}%)`, 'translateY(0)'] : ['translateY(0)', `translateY(${y}%)`] }, o);
        slide(veil, from); slide(inner, -from);
      };
      row.addEventListener('pointerenter', e => flow(e, true));
      row.addEventListener('pointerleave', e => flow(e, false));
      row.addEventListener('pointercancel', e => flow(e, false));
      link.addEventListener('focus', e => link.matches(':focus-visible') && flow(e, true));
      link.addEventListener('blur', e => flow(e, false));
    });
  }
})();
