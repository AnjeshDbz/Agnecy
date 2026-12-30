/* ==========================================================================
   sliders.js: hero liquid drag, logo loop, flex carousel, circular gallery,
   infinite spiral
   ========================================================================== */
(function () {
  const { $, $$, clamp, reduced, hover, whileVisible, ticker, tween: run, ease } = window.Site;
  const here = document.currentScript.src;
  const mod = (n, m) => ((n % m) + m) % m;

  /* ======================= Hero: liquid drag ======================= */
  const VERT = `#version 300 es
  out vec2 uv;
  void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); uv = vec2(p.x, 1. - p.y); gl_Position = vec4(p * 2. - 1., 0., 1.); }`;
  // A glassy seam sweeps across the frame; near it, both slides are refracted,
  // colour-split and lit. The seam bows around the pointer with drag speed.
  const FRAG = `#version 300 es
  precision highp float;
  in vec2 uv; out vec4 o;
  uniform sampler2D A, B; uniform float prog, vel, py, amp;
  float bell(float x){ return exp(-x * x); }
  vec3 tap(sampler2D t, vec2 p, float s){ return vec3(texture(t, p - vec2(s, 0.)).r, texture(t, p).g, texture(t, p + vec2(s, 0.)).b); }
  void main(){
    float on = smoothstep(0., .16, min(prog, 1. - prog));
    float y = uv.y - py, bow = bell(y * 3.2), v = tanh(vel * .6);
    float edge = 1.14 - 1.28 * prog + on * amp * (.022 * cos(uv.y * 6.3 + prog * 3.) - .17 * v * bow);
    float d = uv.x - edge;
    float lens = bell(d * 11.), band = bell(d * 5.);
    vec2 p = uv;
    p.x += (d * 1.15 * lens - .005 * sin(d * 46.) * band) * on * amp;
    p.y += (y * .035 * lens + .012 * sin(uv.y * 8. + d * 20.) * band) * on * amp;
    float split = (.008 * lens + .002 * band) * on * amp;
    vec3 a = tap(A, p + vec2(.16 * prog, 0.), split);
    vec3 b = tap(B, p - vec2(.16 * (1. - prog), 0.), split);
    vec3 c = mix(a, b, smoothstep(-.004, .004, d));
    float g = .36 * bell((d - .012) * 85.) + .2 * bell((d + .085) * 60.) + .22 * bell((d - .12) * 55.);
    c += on * amp * (g * (1. - c * .55) - .06 * band);
    o = vec4(c, 1.);
  }`;

  function heroSlider(root) {
    const canvas = $('.hero__canvas', root), tabs = $$('.hero__tabs button', root);
    const word = $('.swap span', root), sub = $('.hero__sub', root), link = $('[data-hero-link]', root), live = $('[data-hero-live]', root);
    const slides = JSON.parse($('[data-hero-slides]', root).textContent);
    const n = slides.length, art = window.HeroArt;

    let gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
    let u, textures = [], sheets = [];
    const flat = gl ? null : canvas.getContext('2d');

    function setupGL() {
      const prog = gl.createProgram();
      [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(([type, src]) => {
        const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s);
      });
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn('Hero shader unavailable', gl.getProgramInfoLog(prog)); return; }
      gl.useProgram(prog);
      u = Object.fromEntries(['A', 'B', 'prog', 'vel', 'py', 'amp'].map(k => [k, gl.getUniformLocation(prog, k)]));
      gl.uniform1i(u.A, 0); gl.uniform1i(u.B, 1);
      textures = slides.map(() => {
        const t = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, t);
        [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]].forEach(p => gl.texParameteri(gl.TEXTURE_2D, ...p));
        return t;
      });
    }

    let pos = 0, target = 0, vel = 0, py = .5, active = 0, drag = null, tween = null, painted = [], copyTimer = 0;

    /* Photos. Browsers do not let WebGL read image files on file://, so when the
       page is opened from disk the same photos come from hero-photos.js. */
    let hopping = false;
    // "imageTall" is the upright version for phones and tablets; only the shape on screen is loaded.
    const photos = slides.map(() => ({}));
    let embedded = null, canLoad = false;
    const settle = i => {
      if (hopping) { setTimeout(settle, 200, i); return; }
      painted[i] = false; draw();
    };
    const photoFor = i => {
      const slide = slides[i], url = (canvas.width / canvas.height <= 1.05 && slide.imageTall) || slide.image;
      return url ? photos[i][url] ||= { img: new Image(), url } : null;
    };
    const loadPhotos = () => canLoad && slides.forEach((_, i) => {
      const p = photoFor(i);
      if (!p || p.asked) return;
      p.asked = true;
      p.img.onload = () => { p.ready = true; settle(i); };
      p.img.onerror = () => { p.failed = true; settle(i); };
      if (i === 0) p.img.fetchPriority = 'high';
      const src = embedded ? embedded[p.url.split('/').pop()] : p.url;
      if (src) p.img.src = src; else p.img.onerror();
    });
    const start = photosAsText => { embedded = photosAsText; canLoad = true; loadPhotos(); };
    if (location.protocol === 'file:') {
      const s = document.createElement('script');
      s.src = new URL('hero-photos.js', here).href;
      s.onload = () => start(window.HeroPhotos); s.onerror = () => start({});
      document.head.append(s);
    }

    function size() {
      const w = root.clientWidth, h = root.clientHeight;
      const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2600000 / (w * h)));
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      painted = [];
      if (location.protocol !== 'file:') canLoad = true;
      loadPhotos();
      draw();
    }
    function sheet(i) { // paint each scene once per size, on demand
      if (painted[i]) return;
      const c = gl ? (sheets[0] ||= document.createElement('canvas')) : (sheets[i] ||= document.createElement('canvas'));
      c.width = canvas.width; c.height = canvas.height;
      const ctx = c.getContext('2d'), photo = photoFor(i);
      if (photo?.ready) art.photo(ctx, c.width, c.height, photo.img, slides[i]);
      else if (photo && !photo.failed) { ctx.fillStyle = '#0b0124'; ctx.fillRect(0, 0, c.width, c.height); } // still loading
      else art.paint(ctx, c.width, c.height, i);
      if (gl) { gl.bindTexture(gl.TEXTURE_2D, textures[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); }
      painted[i] = true;
    }
    function draw() {
      const base = Math.floor(pos), p = pos - base, a = mod(base, n), b = mod(base + 1, n);
      if (gl && !u) return;
      if (gl) gl.activeTexture(gl.TEXTURE0);
      sheet(a); if (p) sheet(b);
      if (flat) { flat.drawImage(sheets[p > .5 ? b : a], 0, 0); return; }
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, textures[a]);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, textures[p ? b : a]);
      gl.uniform1f(u.prog, p); gl.uniform1f(u.vel, vel); gl.uniform1f(u.py, py); gl.uniform1f(u.amp, 1);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function setCopy(i) {
      if (i === active) return;
      active = i;
      const s = slides[i];
      tabs.forEach((t, k) => t.setAttribute('aria-pressed', k === i));
      live.textContent = `Slide ${i + 1} of ${n}: ${s.label}`;
      const apply = () => { word.textContent = s.word; sub.textContent = s.text; link.textContent = s.cta; link.closest('a').href = s.href; };
      if (reduced) return apply();
      clearTimeout(copyTimer);
      [word, sub].forEach(el => el.animate({ opacity: [1, 0], transform: ['none', 'translateY(-14px)'] }, { duration: 200, easing: 'ease-in', fill: 'forwards' }));
      copyTimer = setTimeout(() => {
        apply();
        [word, sub].forEach((el, k) => { el.getAnimations().forEach(a => a.cancel()); el.animate({ opacity: [0, 1], transform: ['translateY(22px)', 'none'] }, { duration: 550, delay: k * 50, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }); });
      }, 200);
    }

    function glide(to, duration = 1.05, curve = ease.inOut) {
      tween?.kill();
      target = to;
      setCopy(mod(Math.round(to), n));
      if (reduced) { pos = to; vel = 0; draw(); return; }
      let before = pos;
      tween = run({
        from: pos, to, duration, ease: curve,
        update(v) { pos = v; vel += ((pos - before) * 60 - vel) * .25; before = pos; draw(); },
        done() { pos = target = mod(to, n); vel = 0; draw(); }
      });
    }
    const step = d => { if (!drag) { py = .5; glide(Math.round(target) + d); } };

    /* drag */
    const frame = dt => { // spring toward the finger
      const prev = pos;
      pos += (target - pos) * (1 - Math.exp(-14 * dt));
      vel += ((pos - prev) / Math.max(dt, .001) - vel) * .3;
      draw();
    };
    root.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button || e.target.closest('a, button')) return;
      tween?.kill();
      drag = { x: e.clientX, from: pos, id: e.pointerId, t: e.timeStamp, lx: e.clientX, speed: 0 };
      target = pos;
      root.setPointerCapture(e.pointerId);
      root.classList.add('is-dragging');
      ticker.add(frame);
    });
    root.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const r = root.getBoundingClientRect();
      py = clamp((e.clientY - r.top) / r.height, 0, 1);
      const reach = r.width * (r.width < 768 ? .8 : .6);
      target = clamp(drag.from + (drag.x - e.clientX) / reach, Math.ceil(drag.from) - 1, Math.floor(drag.from) + 1);
      drag.speed = .5 * drag.speed + .5 * (drag.lx - e.clientX) / Math.max(4, e.timeStamp - drag.t);
      drag.lx = e.clientX; drag.t = e.timeStamp;
    });
    const release = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const moved = target - drag.from, dir = Math.sign(moved);
      const go = Math.abs(moved) > .16 || (Math.abs(moved) > .03 && Math.abs(drag.speed) > .45);
      const to = go && e.type === 'pointerup' ? (dir > 0 ? Math.floor(drag.from) + 1 : Math.ceil(drag.from) - 1) : Math.round(drag.from);
      drag = null;
      root.classList.remove('is-dragging');
      ticker.remove(frame);
      glide(to, .8, ease.out);
    };
    root.addEventListener('pointerup', release);
    root.addEventListener('pointercancel', release);

    tabs.forEach((t, i) => t.addEventListener('click', () => { if (i !== mod(Math.round(target), n)) { py = .5; const d = i - mod(Math.round(target), n); glide(Math.round(target) + Math.sign(d), 1.05); if (Math.abs(d) > 1) hop(i, d); } }));
    // Jumping several slides: finish on the requested one with a single sweep.
    function hop(i, d) {
      tween.kill();
      const at = mod(Math.round(pos), n), next = mod(at + Math.sign(d), n);
      if (gl) { sheet(at); sheet(i); [textures[next], textures[i]] = [textures[i], textures[next]]; }
      else { sheet(at); sheet(i); [sheets[next], sheets[i]] = [sheets[i], sheets[next]]; }
      pos = at; hopping = true;
      const restore = () => {
        hopping = false;
        if (gl) [textures[next], textures[i]] = [textures[i], textures[next]];
        else [sheets[next], sheets[i]] = [sheets[i], sheets[next]];
        [painted[next], painted[i]] = [painted[i], painted[next]];
        pos = target = i; vel = 0; draw(); root.style.pointerEvents = '';
      };
      [painted[next], painted[i]] = [painted[i], painted[next]];
      setCopy(i);
      if (reduced) return restore();
      root.style.pointerEvents = 'none';
      let before = at;
      tween = run({ from: at, to: at + Math.sign(d), duration: 1.05, ease: ease.inOut, update(v) { pos = v; vel += ((pos - before) * 60 - vel) * .25; before = pos; draw(); }, done: restore });
    }

    root.addEventListener('keydown', e => {
      if (!e.target.closest('.hero__tabs')) return;
      if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1); else return;
      e.preventDefault();
    });

    /* "Drag" label that trails the pointer over the picture */
    const hint = $('.hero__hint', root);
    if (hover && hint) {
      let hx = 0, hy = 0, tx = 0, ty = 0, on = false;
      const trail = dt => {
        const k = reduced ? 1 : 1 - Math.exp(-11 * dt);
        hx += (tx - hx) * k; hy += (ty - hy) * k;
        hint.style.transform = `translate(${hx}px, ${hy}px) scale(${drag ? .8 : 1})`;
      };
      const show = v => { if (v === on) return; on = v; hint.classList.toggle('is-on', v); };
      root.addEventListener('pointerenter', e => { const r = root.getBoundingClientRect(); hx = tx = e.clientX - r.left; hy = ty = e.clientY - r.top; ticker.add(trail); });
      root.addEventListener('pointermove', e => {
        const r = root.getBoundingClientRect();
        tx = e.clientX - r.left; ty = e.clientY - r.top;
        show(tx > r.width * .56 && ty > 110 && !e.target.closest('a, button'));
      });
      root.addEventListener('pointerleave', () => { show(false); ticker.remove(trail); });
    }

    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); u = null; });
    canvas.addEventListener('webglcontextrestored', () => { painted = []; setupGL(); draw(); });
    if (gl) setupGL();
    let timer;
    new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(size, 80); }).observe(root);
    size();

    /* One small peek so people discover the drag. */
    if (!reduced) {
      tween = run({ from: 0, to: 1, duration: 1.9, delay: 1.5, ease: t => t, update(v) { pos = .3 * Math.sin(v * Math.PI) ** 2; draw(); }, done() { pos = 0; draw(); } });
    }
  }
  $$('[data-liquid]').forEach(heroSlider);

  /* ======================= Logo loop ======================= */
  $$('.loop').forEach(loop => {
    const track = $('.loop__track', loop), set = $('.loop__set', loop);
    if (reduced) { loop.style.overflowX = 'auto'; return; }
    let width = 0, x = 0, v = 0, paused = false;
    const build = () => {
      width = set.offsetWidth;
      const need = Math.ceil(loop.clientWidth / width) + 1;
      while (track.children.length < need) { const c = set.cloneNode(true); c.setAttribute('aria-hidden', 'true'); track.append(c); }
    };
    build();
    new ResizeObserver(build).observe(loop);
    if (hover) { loop.addEventListener('pointerenter', () => { paused = true; }); loop.addEventListener('pointerleave', () => { paused = false; }); }
    whileVisible(loop, dt => {
      v += ((paused ? 0 : 70) - v) * (1 - Math.exp(-dt / .25));
      x = mod(x + v * dt, width);
      track.style.transform = `translate3d(${-x}px,0,0)`;
    });
  });

  /* ======================= Flex carousel ======================= */
  $$('[data-flex]').forEach(root => {
    const slides = $$('.flex__slide', root), box = root.parentElement;
    const swipe = matchMedia('(max-width: 1023px)');   // phones and tablets scroll natively
    let active = 0, timer, start = null, swiped = false;
    const mark = i => {
      active = mod(i, slides.length);
      slides.forEach((s, k) => s.classList.toggle('is-active', k === active));
      $('[data-flex-status]', box).textContent = `Project ${active + 1} of ${slides.length}`;
    };
    const show = i => {
      mark(i);
      if (swipe.matches) root.scrollTo({ left: slides[active].offsetLeft - slides[0].offsetLeft, behavior: reduced ? 'auto' : 'smooth' });
    };
    root.addEventListener('scroll', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (!swipe.matches) return;
        const atEnd = root.scrollLeft >= root.scrollWidth - root.clientWidth - 4;
        const step = slides[1].offsetLeft - slides[0].offsetLeft;
        // the last cards can share the final scroll position on wide tablets
        if (atEnd && active * step >= root.scrollLeft - 4) return;
        mark(atEnd ? slides.length - 1 : Math.round(root.scrollLeft / step));
      }, 90);
    }, { passive: true });
    slides.forEach((s, i) => {
      s.draggable = false;
      s.addEventListener('focus', () => s.matches(':focus-visible') && show(i));
      if (hover) {
        s.addEventListener('pointerenter', () => { if (!swipe.matches) timer = setTimeout(() => show(i), 140); });
        s.addEventListener('pointerleave', () => clearTimeout(timer));
      }
      s.addEventListener('click', e => {
        if (swipe.matches) return;
        if (swiped || i !== active) { e.preventDefault(); if (!swiped) show(i); }
      });
    });
    root.addEventListener('pointerdown', e => { if (swipe.matches) return; start = e.clientX; swiped = false; });
    root.addEventListener('pointermove', e => {
      if (start === null || Math.abs(e.clientX - start) < 45) return;
      swiped = true; clearTimeout(timer);
      show(active + (e.clientX < start ? 1 : -1));
      start = null;
    });
    ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, () => { start = null; }));
    $('.arrow--prev', box).addEventListener('click', () => show(active - 1));
    $('.arrow--next', box).addEventListener('click', () => show(active + 1));
    mark(0);
    swipe.addEventListener('change', () => { root.scrollLeft = 0; mark(0); });
  });

  /* ======================= Client quotes ======================= */
  $$('[data-quotes]').forEach(root => {
    const slides = $$('.quote', root), nav = root.nextElementSibling, status = $('[data-quotes-status]', nav);
    let active = -1, timer, drag = null;
    const centre = s => s.offsetLeft + s.offsetWidth / 2 - root.clientWidth / 2;
    const nearest = () => slides.reduce((best, s, i) =>
      Math.abs(centre(s) - root.scrollLeft) < Math.abs(centre(slides[best]) - root.scrollLeft) ? i : best, 0);
    const dots = slides.map((s, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', `Show quote ${i + 1}`);
      b.addEventListener('click', () => show(i));
      $('.quotes__dots', nav).append(b);
      return b;
    });
    const mark = i => {
      if (i === active) return;
      const first = active < 0;
      active = i;
      slides.forEach((s, k) => s.classList.toggle('is-active', k === i));
      dots.forEach((d, k) => k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
      if (!first) status.textContent = `Quote ${i + 1} of ${slides.length}`;
    };
    const show = i => {
      i = mod(i, slides.length);
      root.scrollTo({ left: centre(slides[i]), behavior: reduced ? 'auto' : 'smooth' });
      mark(i);
    };
    root.addEventListener('scroll', () => {
      clearTimeout(timer);
      timer = setTimeout(() => { if (!drag) { root.classList.remove('is-dragging'); mark(nearest()); } }, 110);
    }, { passive: true });
    // touch scrolls natively; a mouse gets drag
    root.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button === 0) drag = { x: e.clientX, left: root.scrollLeft, from: active };
    });
    addEventListener('pointermove', e => {
      if (!drag) return;
      if (Math.abs(e.clientX - drag.x) > 4) root.classList.add('is-dragging');
      root.scrollLeft = drag.left - (e.clientX - drag.x);
    });
    ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, e => {
      if (!drag) return;
      const dx = e.clientX - drag.x, { from } = drag;
      drag = null;
      if (Math.abs(dx) <= 4) return;
      const near = nearest(); // a short flick still moves one card
      show(near === from && Math.abs(dx) > 50 ? clamp(from - Math.sign(dx), 0, slides.length - 1) : near);
      clearTimeout(timer);
      timer = setTimeout(() => root.classList.remove('is-dragging'), 700);
    }));
    root.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); show(active + (e.key === 'ArrowRight' ? 1 : -1));
    });
    $('.arrow--prev', nav).addEventListener('click', () => show(active - 1));
    $('.arrow--next', nav).addEventListener('click', () => show(active + 1));
    addEventListener('resize', () => { root.scrollLeft = centre(slides[active]); });
    mark(0);
  });

  /* ======================= Circular gallery ======================= */
  $$('[data-ring]').forEach(root => {
    const originals = $$('.ring__item', root);
    originals.forEach(el => { // a second set keeps the loop seamless on wide screens
      const c = el.cloneNode(true); c.setAttribute('aria-hidden', 'true'); c.tabIndex = -1; root.append(c);
    });
    const items = $$('.ring__item', root), count = items.length;
    items.forEach(i => { i.draggable = false; });
    let step = 0, width = 0, pos = 0, target = 0, drag = null, moved = 0;
    const measure = () => {
      width = root.clientWidth;
      const card = clamp(width * .23, 220, 330);
      root.style.setProperty('--card', card + 'px');
      step = card + clamp(width * .025, 18, 44);
    };
    const render = () => {
      const R = Math.max(width * 1.15, 900), total = count * step;
      items.forEach((el, i) => {
        const x = mod(i * step - pos + total / 2, total) - total / 2;
        const vis = Math.abs(x) < width / 2 + step;
        el.style.visibility = vis ? '' : 'hidden';
        if (!vis) return;
        const a = Math.asin(clamp(x / R, -.95, .95));
        el.style.transform = `translate3d(${x}px, ${R - R * Math.cos(a)}px, 0) rotate(${a}rad)`;
      });
    };
    measure(); render();
    new ResizeObserver(() => { const k = target / step; measure(); pos = target = k * step; render(); }).observe(root);
    const snap = () => { target = Math.round(target / step) * step; };

    root.addEventListener('pointerdown', e => {
      if (e.button) return;
      drag = { x: e.clientX, from: target, id: e.pointerId, v: 0, lx: e.clientX }; moved = 0;
    });
    root.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      moved = Math.max(moved, Math.abs(e.clientX - drag.x));
      if (moved > 5 && !root.hasPointerCapture(e.pointerId)) { root.setPointerCapture(e.pointerId); root.classList.add('is-dragging'); }
      target = drag.from - (e.clientX - drag.x) * 1.25;
      drag.v = .6 * drag.v + .4 * (drag.lx - e.clientX); drag.lx = e.clientX;
    });
    const end = () => { if (!drag) return; target += drag.v * 9; drag = null; root.classList.remove('is-dragging'); snap(); };
    root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
    addEventListener('pointerup', end);
    root.addEventListener('click', e => { if (moved > 5) { e.preventDefault(); e.stopPropagation(); } }, true);
    originals.forEach((el, i) => el.addEventListener('focus', () => {
      if (!el.matches(':focus-visible')) return;
      const total = count * step;
      target += mod(i * step - target + total / 2, total) - total / 2; snap(); root.scrollLeft = 0;
    }));
    const box = root.parentElement;
    $('.arrow--prev', box).addEventListener('click', () => { target -= step; snap(); });
    $('.arrow--next', box).addEventListener('click', () => { target += step; snap(); });

    whileVisible(root, dt => {
      if (!drag && Math.abs(target - pos) < .05) return;
      pos = reduced ? target : pos + (target - pos) * (1 - Math.exp(-(drag ? 18 : 6) * dt));
      render();
    });
  });

  /* ======================= Infinite spiral ======================= */
  $$('.spiral').forEach(root => {
    const items = $$('.spiral__item', root), n = items.length, half = n / 2, perTurn = 6.5;
    let p = 0, speed = 0, held = false, W = 0, H = 0;
    const measure = () => { W = root.clientWidth; H = root.clientHeight; };
    const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    const render = () => {
      const fit = clamp(W / 620, .62, 1), radius = Math.min(250, W * .34), gap = H / (n - 1);
      items.forEach((el, i) => {
        const o = mod(i - p + half, n) - half, a = o * Math.PI * 2 / perTurn;
        const z = Math.cos(a), depth = (z + 1) / 2;
        const s = fit * (.62 + .46 * depth);
        el.style.transform = `translate3d(${Math.sin(a) * radius}px, ${o * gap}px, 0) scale(${s.toFixed(3)})`;
        el.style.opacity = ((1 - smooth(.78, 1, Math.abs(o) / half)) * (.38 + .62 * depth)).toFixed(3);
        el.style.zIndex = Math.round(depth * 100);
      });
    };
    measure(); render();
    new ResizeObserver(() => { measure(); render(); }).observe(root);
    if (reduced) return;
    if (hover) { root.addEventListener('pointerenter', () => { held = true; }); root.addEventListener('pointerleave', () => { held = false; }); }
    whileVisible(root, dt => { speed += ((held ? .08 : .6) - speed) * (1 - Math.exp(-dt * 5)); p += speed * dt; render(); });
  });
})();
