/* ==========================================================================
   interactions.js: specular buttons, magic bento, pixel cards,
   circular text, swarm cursor, journey (How we work)
   ========================================================================== */
(function () {
  const { $, $$, clamp, reduced, hover, whileVisible, fitCanvas, ticker, rand } = window.Site;

  /* ---- Specular buttons: one pointer listener lights every rim ---- */
  const buttons = $$('.btn--specular');
  if (hover && buttons.length) {
    let e = null;
    addEventListener('pointermove', ev => {
      if (!e) requestAnimationFrame(() => {
        const rects = buttons.map(b => b.getBoundingClientRect());
        buttons.forEach((b, i) => {
          const r = rects[i], cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          const dx = e.clientX - cx, dy = e.clientY - cy;
          const far = Math.hypot(Math.max(Math.abs(dx) - r.width / 2, 0), Math.max(Math.abs(dy) - r.height / 2, 0));
          if (far > 400) return;
          b.style.setProperty('--a', (Math.atan2(dx / r.width, -dy / r.height) * 180 / Math.PI).toFixed(1) + 'deg');
          b.style.setProperty('--near', (.3 + .7 * Math.pow(clamp(1 - far / 260, 0, 1), 2)).toFixed(2));
        });
        e = null;
      });
      e = ev;
    }, { passive: true });
  }

  /* ---- Magic bento: shared spotlight, tilt, sparks, click ripple ---- */
  $$('.bento, .cards').forEach(grid => {
    const cards = $$('.bento__card, .card', grid);
    if (hover) {
      grid.addEventListener('pointermove', e => cards.forEach(card => {
        const r = card.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        const far = Math.hypot(Math.max(-x, x - r.width, 0), Math.max(-y, y - r.height, 0));
        card.style.setProperty('--x', x + 'px'); card.style.setProperty('--y', y + 'px');
        card.style.setProperty('--glow', clamp(1 - far / 240, 0, 1).toFixed(2));
      }));
      grid.addEventListener('pointerleave', () => cards.forEach(c => c.style.setProperty('--glow', 0)));
    }
    if (reduced || grid.matches('.cards')) return; // plain cards only get the spotlight
    cards.forEach(card => {
      if (hover) {
        const sparks = [];
        card.addEventListener('pointermove', e => {
          const r = card.getBoundingClientRect(), nx = (e.clientX - r.left) / r.width - .5, ny = (e.clientY - r.top) / r.height - .5;
          card.style.transform = `perspective(1100px) translate(${nx * 8}px, ${ny * 8}px) rotateX(${-ny * 6}deg) rotateY(${nx * 5}deg)`;
        });
        card.addEventListener('pointerenter', () => {
          for (let i = 0; i < 9; i++) {
            const s = Object.assign(document.createElement('span'), { className: 'bento__spark' });
            s.style.left = rand(8, 92) + '%'; s.style.top = rand(10, 90) + '%';
            card.append(s); sparks.push(s);
            s.animate({ opacity: [0, .9] }, { duration: 400, delay: i * 50, fill: 'both' });
            s.animate({ transform: ['none', `translate(${rand(-50, 50)}px, ${rand(-50, 50)}px)`] }, { duration: rand(2000, 4000), iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
          }
        });
        card.addEventListener('pointerleave', () => {
          card.style.transform = '';
          sparks.splice(0).forEach(s => { s.animate({ opacity: 0 }, { duration: 300, fill: 'forwards' }).onfinish = () => s.remove(); });
        });
      }
      card.addEventListener('pointerdown', e => {
        const r = card.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
        const s = Object.assign(document.createElement('span'), { className: 'bento__ripple' });
        Object.assign(s.style, { width: d + 'px', height: d + 'px', left: e.clientX - r.left - d / 2 + 'px', top: e.clientY - r.top - d / 2 + 'px' });
        card.append(s);
        s.animate({ transform: ['scale(0)', 'scale(1)'], opacity: [1, 0] }, { duration: 800, easing: 'ease-out', fill: 'forwards' }).onfinish = () => s.remove();
      });
    });
  });

  /* ---- Pixel cards: pixels bloom from the centre, then shimmer ---- */
  $$('.pixel').forEach(card => {
    const canvas = card.insertBefore(document.createElement('canvas'), card.firstChild);
    canvas.setAttribute('aria-hidden', 'true');
    const colors = card.dataset.colors.split(',');
    let g, px = [], shown = 0, want = 0, running = false;
    const build = () => {
      g = fitCanvas(canvas); px = [];
      const gap = 9, max = Math.hypot(g.w, g.h) / 2;
      for (let x = 0; x < g.w; x += gap) for (let y = 0; y < g.h; y += gap)
        px.push({ x, y, c: colors[Math.random() * colors.length | 0], d: Math.hypot(x - g.w / 2, y - g.h / 2) / max, s: 1 + Math.random() * 3.2, f: Math.random() * 6.3, r: 1.5 + Math.random() * 3 });
      paint(0);
    };
    const paint = t => {
      g.ctx.clearRect(0, 0, g.w, g.h);
      if (shown < .005) return;
      for (const p of px) {
        const k = clamp((shown * 1.5 - p.d) / .5, 0, 1);
        if (!k) continue;
        const s = p.s * k * (reduced ? 1 : .72 + .28 * Math.sin(t * p.r + p.f));
        g.ctx.fillStyle = p.c;
        g.ctx.fillRect(p.x + (4 - s) / 2, p.y + (4 - s) / 2, s, s);
      }
    };
    const tick = (dt, time) => {
      shown += clamp(want - shown, -dt / .45, dt / .75);
      paint(time);
      if (!want && shown <= 0) { ticker.remove(tick); running = false; }
    };
    const set = on => {
      want = on ? 1 : 0;
      if (reduced) { shown = want; paint(0); return; }
      if (!running && on) { running = true; ticker.add(tick); }
    };
    new ResizeObserver(build).observe(card);
    if (hover) { card.addEventListener('pointerenter', () => set(true)); card.addEventListener('pointerleave', () => set(false)); }
    else new IntersectionObserver(([e]) => set(e.isIntersecting), { threshold: .75 }).observe(card);
  });

  /* ---- Circular text ---- */
  $$('.circular').forEach(link => {
    const ring = $('.circular__ring', link), chars = [...ring.dataset.text];
    chars.forEach((c, i) => {
      const s = document.createElement('span');
      s.textContent = c; s.style.transform = `rotate(${i * 360 / chars.length}deg)`;
      ring.append(s);
    });
    if (reduced) return;
    const spin = ring.animate({ transform: ['rotate(0deg)', 'rotate(360deg)'] }, { duration: 18000, iterations: Infinity });
    const pace = v => spin.updatePlaybackRate(v);
    link.addEventListener('pointerenter', () => pace(4)); link.addEventListener('pointerleave', () => pace(1));
    new IntersectionObserver(([e]) => spin[e.isIntersecting ? 'play' : 'pause']()).observe(link);
  });

  /* ---- Swarm cursor: particles trail the pointer and orbit hovered buttons ---- */
  $$('[data-swarm]').forEach(section => {
    if (reduced) return;
    const canvas = $('canvas', section), palette = ['#ff9201', '#ff9201', '#ffbc7d', '#00ff01', '#7d5cf0'];
    const N = hover ? 320 : 90;
    let g, target = null, hot = null;
    const p = Array.from({ length: N }, (_, i) => ({ x: 0, y: 0, vx: 0, vy: 0, a: Math.random() * 6.283, r: Math.sqrt(Math.random()), k: 2.4 + Math.random() * 5, s: 1 + Math.random() * 2.1, c: palette[i % palette.length] }));
    const resize = () => {
      const first = !g; g = fitCanvas(canvas, 1.5);
      if (first) p.forEach(q => { q.x = Math.random() * g.w; q.y = Math.random() * g.h; });
    };
    new ResizeObserver(resize).observe(section); resize();
    if (hover) {
      section.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); target = { x: e.clientX - r.left, y: e.clientY - r.top }; }, { passive: true });
      section.addEventListener('pointerleave', () => { target = null; });
      $$('a', section).forEach(a => { a.addEventListener('pointerenter', () => { hot = a; }); a.addEventListener('pointerleave', () => { hot = null; }); });
      section.addEventListener('pointerdown', e => {
        const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
        p.forEach(q => { const a = Math.atan2(q.y - y, q.x - x), f = 300 + Math.random() * 500; q.vx += Math.cos(a) * f; q.vy += Math.sin(a) * f; });
      });
    }
    whileVisible(section, (dt, t) => {
      // idle: roam the right half, clear of the headline (above it on phones)
      const home = target || (g.w < 768 ? { x: g.w * (.72 + .1 * Math.sin(t * .4)), y: 70 + 14 * Math.sin(t * .63) } : { x: g.w * (.72 + .17 * Math.sin(t * .4)), y: g.h * (.48 + .26 * Math.sin(t * .63)) });
      let hx = 0, hy = 0;
      if (hot) { const r = hot.getBoundingClientRect(), c = canvas.getBoundingClientRect(); home.x = r.left - c.left + r.width / 2; home.y = r.top - c.top + r.height / 2; hx = r.width / 2 + 16; hy = r.height / 2 + 16; }
      const spread = target ? 105 : g.w < 768 ? 62 : Math.min(200, g.w * .28), damp = Math.exp(-3.4 * dt);
      const { ctx } = g;
      ctx.clearRect(0, 0, g.w, g.h);
      ctx.lineCap = 'round';
      for (const q of p) {
        q.a += dt * (hot ? 1.5 : .5 + (1 - q.r) * .9);
        const tx = home.x + Math.cos(q.a) * (hx ? hx + q.r * 12 : q.r * spread) + Math.sin(t * 1.3 + q.a * 3) * 9;
        const ty = home.y + Math.sin(q.a) * (hy ? hy + q.r * 12 : q.r * spread) + Math.cos(t * 1.1 + q.a * 2) * 9;
        q.vx = (q.vx + (tx - q.x) * q.k * 5 * dt) * damp; q.vy = (q.vy + (ty - q.y) * q.k * 5 * dt) * damp;
        q.x += q.vx * dt; q.y += q.vy * dt;
        ctx.strokeStyle = q.c; ctx.lineWidth = q.s; ctx.globalAlpha = .35 + .65 * q.r;
        ctx.beginPath(); ctx.moveTo(q.x - q.vx * .035, q.y - q.vy * .035); ctx.lineTo(q.x + .1, q.y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });
  });

  /* ---- Journey: the example sheet follows the step being read ---- */
  $$('[data-journey]').forEach(root => {
    const steps = $$('.journey__step', root), sheets = $$('.sheet', root);
    const stage = Object.assign(document.createElement('div'), { className: 'journey__stage' });
    const wide = matchMedia('(min-width: 1024px) and (min-height: 600px)');
    sheets.forEach((el, i) => el.classList.toggle('sheet--monthly', steps[i].classList.contains('journey__step--monthly')));
    let current = -1, queued = false;
    const update = () => {
      queued = false;
      if (!wide.matches) return;
      const mid = innerHeight / 2;
      let next = 0;
      steps.forEach((el, i) => { if (el.getBoundingClientRect().top <= mid) next = i; });
      if (next === current) return;
      current = next;
      steps.forEach((el, i) => { el.classList.toggle('is-active', i === next); el.classList.toggle('is-past', i < next); });
      sheets.forEach((el, i) => el.classList.toggle('is-active', i === next));
    };
    const layout = () => {
      root.classList.toggle('is-staged', wide.matches);
      if (wide.matches) { stage.append(...sheets); root.append(stage); }
      else { sheets.forEach((el, i) => steps[i].append(el)); stage.remove(); }
      current = -1; update();
    };
    const queue = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    addEventListener('scroll', queue, { passive: true });
    addEventListener('resize', queue);
    wide.addEventListener('change', layout);
    root.addEventListener('pointermove', e => { // Spotlight Card
      const el = e.target.closest('.sheet');
      if (!el || e.pointerType === 'touch') return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--x', `${e.clientX - r.left}px`); el.style.setProperty('--y', `${e.clientY - r.top}px`);
    });
    layout();
  });
})();
