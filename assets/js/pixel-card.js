/* ==========================================================================
   pixel-card.js: vanilla port of the React Bits "PixelCard" component
   (https://reactbits.dev/components/pixel-card)
   Pixels sweep in from the centre, twinkle, swell near the pointer and ripple
   on click. Change DEFAULTS for every card, or one card with
   data-pixel='{"gap":8,"opacity":0.5}'.
   ========================================================================== */
(function () {
  const { $$, clamp, reduced } = window.Site;

  const DEFAULTS = {
    colors: ['#f8fafc', '#f1f5f9', '#cbd5e1'],
    glowColor: '203, 213, 225',  // #cbd5e1
    gap: 5,                      // space between pixels, px
    pixelSize: 2,                // largest pixel, px
    speed: 35,                   // twinkle, 0 to 100
    shape: 'square',             // square, circle or diamond
    origin: 'center',            // center or pointer
    revealDuration: 600,         // ms
    spotlight: .5,               // swell near the pointer
    glow: .5,                    // soft light under the pixels
    opacity: .35,
    fade: .7,                    // clears the middle, where the text is
    clickPulse: true,
    intro: true                  // play once when first seen
  };
  const APPEAR = .26, EXIT = .22;

  const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const easeOutBack = t => { const c = 1.9, u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };

  function pixelCard(card, index) {
    const s = { ...DEFAULTS, ...JSON.parse(card.dataset.pixel || '{}') };
    const canvas = document.createElement('canvas');
    canvas.className = 'pixel-card__canvas';
    canvas.setAttribute('aria-hidden', 'true');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    card.classList.add('pixel-card');
    card.prepend(canvas);

    let pixels = [], width = 0, height = 0, ratio = 1, far = 1, key = '';
    let raf = 0, last = 0, time = 0, visible = false, active = false, changedAt = 0;
    let originX = 0, originY = 0, hovering = false, releaseAt = -1, introAt = -1, introDone = !s.intro || reduced;
    let pulses = [];
    const pointer = { x: 0, y: 0 }, spot = { x: 0, y: 0, vx: 0, vy: 0, power: 0 };

    function build() {
      const w = Math.max(1, card.offsetWidth), h = Math.max(1, card.offsetHeight), r = Math.min(devicePixelRatio || 1, 2);
      if (key === (key = [w, h, r].join())) return;
      width = w; height = h; ratio = r;
      canvas.width = Math.round(w * r); canvas.height = Math.round(h * r);
      const columns = Math.floor((w - 1) / s.gap) + 1, rows = Math.floor((h - 1) / s.gap) + 1;
      const left = (w - (columns - 1) * s.gap) / 2, top = (h - (rows - 1) * s.gap) / 2;
      const near = Math.min(w, h) * .05, deep = Math.min(w, h) * .42, was = active ? 1 : 0;
      pixels = [];
      for (let c = 0; c < columns; c++) for (let q = 0; q < rows; q++) {
        const x = left + c * s.gap, y = top + q * s.gap;
        const t = clamp((Math.min(x, w - x, y, h - y) - near) / (deep - near), 0, 1);
        pixels.push({
          x, y, tint: Math.floor(Math.random() * s.colors.length), size: s.pixelSize * (.25 + Math.random() * .75),
          phase: Math.random() * Math.PI * 2, rate: .55 + Math.random() * .9, jitter: Math.random(),
          presence: was, delay: 0, mask: 1 - s.fade * t * t * t * (t * (t * 6 - 15) + 10)
        });
      }
      pixels.sort((a, b) => a.tint - b.tint); // fewer colour changes while drawing
      if (!active) { originX = w / 2; originY = h / 2; }
      schedule();
    }

    function schedule() { // when each pixel joins or leaves the wave
      const span = s.revealDuration / 1000;
      far = 1;
      for (const p of pixels) { p.dist = Math.hypot(p.x - originX, p.y - originY); if (p.dist > far) far = p.dist; }
      for (const p of pixels) {
        const d = p.dist / far;
        p.delay = active ? d * span * .82 + p.jitter * span * .18 : (1 - d) * span * .45 + p.jitter * span * .1;
      }
    }

    function setActive(on, x, y) {
      if (active === on) return;
      active = on; changedAt = time;
      if (on) {
        const here = s.origin === 'pointer' && x !== undefined;
        originX = here ? x : width / 2; originY = here ? y : height / 2;
      }
      schedule();
      card.toggleAttribute('data-active', on);
      wake();
    }

    function draw(dt) {
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const elapsed = time - changedAt;
      let sum = 0;
      for (const p of pixels) {
        const ready = reduced || elapsed >= p.delay, target = ready ? (active ? 1 : 0) : (active ? 0 : p.presence);
        if (reduced) p.presence = target;
        else if (target > p.presence) p.presence = Math.min(1, p.presence + dt / APPEAR);
        else if (target < p.presence) p.presence = Math.max(0, p.presence - dt / EXIT);
        sum += p.presence;
      }
      const average = pixels.length ? sum / pixels.length : 0;

      if (s.glow && average > .001) {
        const lit = spot.power > .01, cx = lit ? spot.x : originX, cy = lit ? spot.y : originY;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(width, height) * .85);
        const strength = s.glow * s.opacity * .32 * Math.min(1, average * 1.4);
        g.addColorStop(0, `rgba(${s.glowColor}, ${strength})`);
        g.addColorStop(.45, `rgba(${s.glowColor}, ${strength * .35})`);
        g.addColorStop(1, `rgba(${s.glowColor}, 0)`);
        ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);
      }

      const reach = Math.min(width, height) * .38 + 30, pull = s.spotlight * spot.power, frequency = s.speed / 35 * 1.35;
      let tint = -1;
      for (const p of pixels) {
        if (p.presence <= .002) continue;
        let size = p.size, alpha = .5 + p.presence * .38;
        if (!reduced && s.speed) {
          const wave = Math.sin(p.phase + time * frequency * p.rate);
          size *= .62 + .38 * wave;
          alpha += .12 * wave + (p.jitter > .92 ? .35 * Math.max(0, wave) : 0);
        }
        size *= easeOutBack(p.presence);
        const flash = p.presence < 1 && active ? Math.sin(p.presence * Math.PI) : 0;
        size *= 1 + flash * .9; alpha += flash * .6;
        if (pull > .001) {
          const near = smoothstep(reach, 0, Math.hypot(p.x - spot.x, p.y - spot.y));
          size *= 1 + pull * near * near * 2.4; alpha += pull * near * .45;
        }
        alpha = Math.min(1, alpha) * p.mask * s.opacity;
        if (alpha <= .004) continue;
        for (const pulse of pulses) {
          const band = (Math.hypot(p.x - pulse.x, p.y - pulse.y) - pulse.radius) / 26, wave = Math.exp(-band * band) * pulse.power;
          size *= 1 + wave * 1.4; alpha = Math.min(1, alpha + wave * .5);
        }
        if (size <= .05) continue;
        if (p.tint !== tint) { tint = p.tint; ctx.fillStyle = s.colors[tint]; }
        ctx.globalAlpha = alpha;
        if (s.shape === 'square') { ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size); continue; }
        ctx.beginPath();
        if (s.shape === 'circle') ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2);
        else { const h = size * .62; ctx.moveTo(p.x, p.y - h); ctx.lineTo(p.x + h, p.y); ctx.lineTo(p.x, p.y + h); ctx.lineTo(p.x - h, p.y); }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return sum;
    }

    function frame(now) {
      raf = 0;
      const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60;
      last = now; time += dt;
      if (introAt >= 0 && time >= introAt) {
        introAt = -1;
        if (!active) { setActive(true); releaseAt = time + s.revealDuration / 1000 + .7; }
      }
      if (releaseAt >= 0 && time >= releaseAt && !hovering) { releaseAt = -1; setActive(false); }

      const want = hovering && !reduced ? 1 : 0, stiff = 120, damp = 2 * Math.sqrt(stiff) * .9;
      spot.power += (want - spot.power) * (1 - Math.exp(-(want ? 6 : 3) * dt));
      spot.vx += (stiff * (pointer.x - spot.x) - damp * spot.vx) * dt;
      spot.vy += (stiff * (pointer.y - spot.y) - damp * spot.vy) * dt;
      spot.x += spot.vx * dt; spot.y += spot.vy * dt;

      const pulseSpeed = far / Math.max(.35, s.revealDuration / 1000 * .9);
      pulses = pulses.filter(p => { p.radius += pulseSpeed * dt; p.power = Math.max(0, 1 - p.radius / (far + 40)); return p.power > 0; });

      const left = draw(dt);
      const busy = (active && !reduced) || introAt >= 0 || (left > 0 && !active) || pulses.length || spot.power > .002;
      if (busy && visible) wake(); else last = 0;
    }
    function wake() { if (!raf && visible) raf = requestAnimationFrame(frame); }

    const local = e => { // the card may be scaled while it is being stacked
      const r = card.getBoundingClientRect(), k = width / (r.width || 1);
      return [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
    };
    card.addEventListener('pointerenter', e => {
      [pointer.x, pointer.y] = local(e);
      hovering = e.pointerType !== 'touch';
      if (spot.power < .01) Object.assign(spot, { x: pointer.x, y: pointer.y, vx: 0, vy: 0 });
      releaseAt = introAt = -1;
      setActive(true, pointer.x, pointer.y); wake();
    });
    card.addEventListener('pointermove', e => { [pointer.x, pointer.y] = local(e); wake(); });
    card.addEventListener('pointerleave', e => {
      hovering = false;
      if (e.pointerType === 'touch') releaseAt = time + 1.2; else setActive(false);
      wake();
    });
    card.addEventListener('pointerdown', e => {
      const [x, y] = local(e);
      setActive(true, x, y);
      if (s.clickPulse && !reduced) pulses.push({ x, y, radius: 0, power: 1 });
      wake();
    });
    card.addEventListener('focusin', () => { releaseAt = introAt = -1; setActive(true); });
    card.addEventListener('focusout', e => { if (!card.contains(e.relatedTarget) && !hovering) setActive(false); });

    new ResizeObserver(() => { if (visible) { build(); wake(); } }).observe(card);
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (!visible) return;
      build(); // pixels are only made for cards that are actually seen
      if (!introDone) { introDone = true; introAt = time + index * .12; }
      wake();
    }).observe(card);
  }

  // the index staggers the intro across a row of cards
  $$('.card, .pixel, .chapter, .metric').forEach(card => pixelCard(card, Array.from(card.parentElement.children).indexOf(card) % 4));
})();
