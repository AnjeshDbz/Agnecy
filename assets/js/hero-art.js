/* ==========================================================================
   hero-art.js: paints the four Mumbai scenes used by the hero slider.
   A slide with an "image" in the page's slide list shows that photo instead;
   the painted scene is then the fallback if the photo cannot load.
   window.HeroArt.paint(ctx, width, height, index)
   ========================================================================== */
(function () {
  const C = { ink: '#100430', ink2: '#26184f', paper: '#ffffff', foam: '#00ff01', blush: '#ffbc7d', sky: '#b9a6ff', taxi: '#ff9201', red: '#ff9201', sea2: '#7d5cf0' };
  const TAU = Math.PI * 2;

  // Every scene uses local units: origin on the ground line, y up, about 1 unit tall.
  function kit(ctx) {
    const k = {
      glow(color, blur) { ctx.shadowColor = color; ctx.shadowBlur = blur * ctx.canvas.height / 900; },
      dark() { ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; },
      rect(x, y, w, h, fill, r = 0) { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, -y - h, w, h, r); ctx.fill(); },
      disc(x, y, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, -y, r, 0, TAU); ctx.fill(); },
      ring(x, y, r, color, lw) { ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, -y, r, 0, TAU); ctx.stroke(); },
      line(pts, color, lw) { ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], -p[1])); ctx.stroke(); },
      poly(pts, fill) { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p[0], -p[1])); ctx.closePath(); ctx.fill(); },
      rays(x, y, r0, r1, n, color, from = 0, to = Math.PI) {
        const step = (to - from) / n;
        for (let i = 0; i < n; i += 2) {
          const a = from + i * step, b = a + step;
          k.poly([[x + Math.cos(a) * r0, y + Math.sin(a) * r0], [x + Math.cos(a) * r1, y + Math.sin(a) * r1], [x + Math.cos(b) * r1, y + Math.sin(b) * r1], [x + Math.cos(b) * r0, y + Math.sin(b) * r0]], color);
        }
      }
    };
    return k;
  }

  // 1. Bandra-Worli Sea Link at sunrise
  function seaLink(ctx, moon) {
    const k = kit(ctx);
    const line = C.paper, disc = moon ? C.taxi : C.red, halo = moon ? '255,146,1' : '255,146,1';
    k.ring(.02, .4, .5, `rgba(${halo},.16)`, .035);
    k.ring(.02, .4, .41, `rgba(${halo},.3)`, .035);
    k.glow(disc, 90); k.disc(.02, .4, .32, disc); k.dark();
    // skyline
    const towers = [[-.62, .1, .16], [-.5, .07, .22], [-.41, .09, .14], [.36, .08, .2], [.46, .1, .28], [.58, .07, .18], [.68, .12, .24], [.83, .08, .33], [.93, .1, .2], [1.06, .08, .27], [1.2, .1, .17]];
    towers.forEach(t => k.rect(t[0], 0, t[1], t[2], '#1a1c3a'));
    towers.forEach((t, i) => { for (let y = .03; y < t[2] - .03; y += .035) if ((i * 7 + Math.round(y * 200)) % 3) k.rect(t[0] + .015 + (i % 2) * .02, y, .012, .012, 'rgba(255,146,1,.55)'); });
    // sea
    k.rect(-6, -1, 12, 1.02, '#070a1c');
    for (let i = 0; i < 6; i++) k.rect(-.3 + i * .045, -.05 - i * .035, .64 - i * .09, .011, disc, .006);
    for (let i = 0; i < 26; i++) { const x = -3.4 + i * .27; k.rect(x + (i % 3) * .06, -.06 - (i % 4) * .045, .13, .007, '#23264d', .004); }
    // cables + pylons
    const pylon = (x, h, lw) => {
      for (let i = 1; i <= 15; i++) {
        const y = h - .03 - i * .013;
        k.line([[x, y], [x - i * .043, .13]], line, lw * .16);
        k.line([[x, y], [x + i * .043, .13]], line, lw * .16);
      }
      k.line([[x - .065, -.02], [x - .045, .13], [x, h * .6], [x, h]], line, lw);
      k.line([[x + .065, -.02], [x + .045, .13], [x, h * .6]], line, lw);
    };
    pylon(.02, .84, .02);
    pylon(1.34, .84, .02);
    k.rect(moon ? -6 : -.72, .115, 12, .026, line, .012);
    for (let x = moon ? -5.5 : -.55; x < 5; x += .22) if (Math.abs(x - .02) > .12) k.rect(x, -.02, .016, .14, line);
    k.glow(C.taxi, 10); for (let x = moon ? -5.8 : -.66; x < 5; x += .11) k.disc(x, .155, .006, C.taxi);
    k.dark();
  }

  // 2. Kaali-peeli taxi
  function taxi(ctx) {
    const k = kit(ctx);
    k.rays(0, .02, .43, 6, 28, '#241706', 0, Math.PI);
    k.glow(C.taxi, 80); k.disc(0, .28, .4, C.taxi); k.dark();
    k.rect(-6, -1, 12, 1, '#100430');
    k.rect(-6, -.004, 12, .005, '#4a3512');
    for (let i = -12; i < 14; i++) k.rect(i * .34, -.13, .18, .014, C.paper);
    // body
    ctx.save(); ctx.translate(0, -.012);
    ctx.fillStyle = '#081823';
    ctx.beginPath();
    ctx.moveTo(-.52, -.09); ctx.lineTo(-.525, -.21); ctx.quadraticCurveTo(-.52, -.245, -.47, -.25);
    ctx.lineTo(-.26, -.27); ctx.lineTo(.31, -.27); ctx.lineTo(.5, -.25); ctx.quadraticCurveTo(.53, -.24, .525, -.2);
    ctx.lineTo(.53, -.09); ctx.closePath(); ctx.fill();
    // roof + pillars
    ctx.fillStyle = C.taxi;
    ctx.beginPath(); ctx.moveTo(-.285, -.265); ctx.lineTo(-.18, -.425); ctx.quadraticCurveTo(-.165, -.45, -.13, -.45); ctx.lineTo(.2, -.45); ctx.quadraticCurveTo(.235, -.45, .25, -.425); ctx.lineTo(.335, -.265); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#100430'; ctx.lineWidth = .012; ctx.stroke();
    // glass
    k.poly([[-.235, .275], [-.15, .41], [.0, .41], [.0, .275]], C.sky);
    k.poly([[.03, .275], [.03, .41], [.195, .41], [.275, .275]], C.sky);
    k.poly([[-.15, .275], [-.09, .41], [-.05, .41], [-.11, .275]], '#dcebfa');
    k.poly([[.11, .275], [.17, .41], [.195, .41], [.135, .275]], '#dcebfa');
    // meter light, trim, lamps
    k.rect(-.03, .45, .1, .045, C.ink, .01); k.rect(-.018, .46, .076, .024, C.paper, .005);
    k.rect(-.5, .165, 1, .012, C.taxi);
    k.line([[.015, .27], [.015, .1]], '#2a5167', .005);
    k.rect(-.09, .205, .055, .011, C.paper, .005); k.rect(.17, .205, .055, .011, C.paper, .005);
    k.glow('#fff3c9', 60); k.disc(-.497, .2, .026, '#fff3c9'); k.disc(-.497, .2, .026, '#fff3c9'); k.dark(); k.rect(.5, .185, .026, .04, C.red, .006);
    k.rect(-.56, .085, .12, .026, '#c5d2d8', .012); k.rect(.44, .085, .12, .026, '#c5d2d8', .012);
    ctx.restore();
    [-.33, .34].forEach(x => { k.disc(x, .075, .098, '#081823'); k.disc(x, .075, .082, '#1c2f3c'); k.disc(x, .075, .046, '#c5d2d8'); k.disc(x, .075, .018, C.red); });
  }

  // 3. Marine Drive Art Deco apartment block
  function deco(ctx) {
    const k = kit(ctx);
    k.rays(.02, 0, .2, 6, 30, '#210d22', 0, Math.PI);
    k.rect(-6, -1, 12, 1.0, C.ink);
    k.rect(-6, -.05, 12, .05, '#3b2a5c');
    for (let i = -20; i < 22; i++) k.rect(i * .13, -.05, .012, .05, C.ink2);
    // wings
    k.glow('#7048e8', 60); k.rect(-.42, 0, .34, .66, '#3b2a5c', [.08, 0, 0, 0]);
    k.rect(.12, 0, .34, .66, '#3b2a5c', [0, .08, 0, 0]);
    k.dark();
    for (let f = 0; f < 5; f++) {
      const y = .08 + f * .118;
      k.rect(-.375, y, .25, .062, C.ink2, .008); k.rect(.165, y, .25, .062, C.ink2, .008);
      for (let i = 1; i < 4; i++) { k.rect(-.375 + i * .0625, y, .006, .062, '#3b2a5c'); k.rect(.165 + i * .0625, y, .006, .062, '#3b2a5c'); }
      if ((f + 1) % 2) { k.rect(-.375, y, .0625, .062, C.taxi, .008); } else { k.rect(.29, y, .0625, .062, C.taxi, 0); }
      // wrapped balconies
      k.rect(-.475, y - .036, .37, .034, C.red, [.017, 0, 0, .017]); k.rect(.145, y - .036, .37, .034, C.red, [0, .017, .017, 0]);
    }
    // central tower, stepped like a ziggurat
    k.rect(-.125, 0, .29, .74, '#5a3f8f', .01); k.rect(-.095, .74, .23, .07, '#5a3f8f', .008); k.rect(-.06, .81, .16, .06, '#5a3f8f', .008);
    k.glow(C.red, 50); k.rect(-.022, .16, .084, .8, C.red, .042); k.dark(); k.rect(.0, .2, .04, .72, C.blush, .02);
    [[-.082, .66], [-.082, .56], [-.082, .46], [.122, .66], [.122, .56], [.122, .46]].forEach(p => { k.disc(p[0], p[1], .026, C.ink); k.disc(p[0], p[1], .015, C.taxi); });
    k.rect(-.09, 0, .22, .13, C.ink, [.11, .11, 0, 0]); k.rect(-.055, 0, .15, .095, C.taxi, [.075, .075, 0, 0]);
    // palms
    const palm = (x, h) => {
      ctx.strokeStyle = C.ink; ctx.lineWidth = .017; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + .03, -h * .5, x + .01, -h); ctx.stroke();
      for (let i = 0; i < 7; i++) { const a = -.35 + i * (Math.PI + .7) / 6, dx = Math.cos(a) * .15, dy = Math.sin(a) * .09; ctx.fillStyle = C.sea2; ctx.beginPath(); ctx.moveTo(x + .01, -h); ctx.quadraticCurveTo(x + .01 + dx * .6, -h - dy - .07, x + .01 + dx, -h - dy + .05); ctx.quadraticCurveTo(x + .01 + dx * .5, -h - dy - .015, x + .01, -h); ctx.fill(); }
    };
    palm(-.57, .37); palm(.6, .43); palm(.8, .3);
  }

  // 4. Local train, head on
  function local(ctx) {
    const k = kit(ctx);
    k.rays(0, .5, .1, 6, 32, '#101a3a', 0, TAU);
    k.rect(-6, -1, 12, 1.05, '#0a0c1e');
    k.poly([[-.3, .05], [.3, .05], [1.05, -.6], [-1.05, -.6]], '#05060f');
    for (let i = 0; i < 7; i++) { const t = i / 6, y = .03 - t * t * .42, w = .33 + t * t * .6; k.rect(-w, y, w * 2, .012 + t * .02, '#2b3157', .004); }
    k.line([[-.17, .05], [-.52, -.6]], '#c5d2d8', .016); k.line([[.17, .05], [.52, -.6]], '#c5d2d8', .016);
    // overhead lines
    k.line([[-6, 1.06], [0, .93], [6, 1.06]], '#4d5a8c', .006); k.line([[-.13, .8], [0, .93], [.13, .8]], '#8b97c4', .012); k.rect(-.11, .92, .22, .012, '#8b97c4', .005);
    // body
    k.rect(-.33, .06, .66, .75, C.ink, [.13, .13, .03, .03]);
    k.rect(-.31, .08, .62, .71, C.paper, [.115, .115, .02, .02]);
    k.rect(-.31, .27, .62, .14, C.red); k.rect(-.31, .245, .62, .025, C.taxi);
    // destination board + windows
    k.rect(-.17, .685, .34, .062, '#081823', .01);
    for (let i = 0; i < 13; i++) k.rect(-.145 + i * .0225, .7 + (i % 3) * .009, .014, .016, C.taxi, .003);
    k.rect(-.27, .455, .25, .2, C.ink, .03); k.rect(.02, .455, .25, .2, C.ink, .03);
    k.rect(-.257, .468, .224, .174, C.sky, .022); k.rect(.033, .468, .224, .174, C.sky, .022);
    k.poly([[-.2, .468], [-.12, .642], [-.07, .642], [-.15, .468]], '#e6f0fb'); k.poly([[.09, .468], [.17, .642], [.22, .642], [.14, .468]], '#e6f0fb');
    // lamps, coupler, skirt
    [[-.225], [.225]].forEach(p => { k.disc(p[0], .34, .046, C.ink); k.glow('#ffe0b8', 70); k.disc(p[0], .34, .033, '#fff3c9'); k.disc(p[0], .34, .033, '#fff3c9'); k.dark(); });
    k.rect(-.31, .08, .62, .09, C.ink2); k.rect(-.055, .055, .11, .09, C.ink, .012); k.disc(0, .1, .024, '#c5d2d8');
    k.rect(-.24, .185, .1, .03, C.ink, .006); k.rect(.14, .185, .1, .03, C.ink, .006);
    // signal
    k.rect(.555, .05, .018, .62, C.ink); k.rect(.51, .6, .108, .27, C.ink, .05);
    k.disc(.564, .81, .034, '#40535f'); k.disc(.564, .735, .034, '#40535f'); k.glow('#35c48b', 40); k.disc(.564, .66, .034, '#35c48b'); k.dark();
  }

  const SCENES = [
    { bg: '#07091a', draw: seaLink },
    { bg: '#170e05', draw: taxi, scale: .98 },
    { bg: '#16081a', draw: deco },
    { bg: '#090f26', draw: local }
  ];

  window.HeroArt = {
    colors: SCENES.map(s => s.bg),
    paint(ctx, w, h, index) {
      const scene = SCENES[index], wide = w / h > 1.05;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = scene.bg; ctx.fillRect(0, 0, w, h);
      const s = (wide ? Math.min(h * .8, w * .47) : Math.min(h * .4, w * .92)) * (scene.scale || 1);
      ctx.translate(w * (wide ? .735 : .5), h * (wide ? .84 : .87));
      ctx.scale(s, s);
      scene.draw(ctx);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    },
    /* Photo slide. Wide screens: fills the frame; zoom below 1 pulls it back into
       the bottom right to clear the headline. Tall screens: the subject sits in the
       lower part (tall = share of the height). Both fade into the sky. */
    photo(ctx, w, h, img, { x = .5, y = .5, tall = .5, zoom = 1 }) {
      const iw = img.naturalWidth, ih = img.naturalHeight, wide = w / h > 1.05, sky = '#0b0124';
      const back = wide && zoom < 1;
      const s = wide ? Math.max(w / iw, h / ih) * zoom : Math.max(h * tall / ih, w / iw);
      const left = back ? w - iw * s : Math.min(0, Math.max(w - iw * s, w * (wide ? x : .5) - iw * s * x));
      const top = wide && !back ? (h - ih * s) * y : h - ih * s;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, left, top, iw * s, ih * s);
      if (left > 0) { // continue the ground to the left edge with a mirrored copy
        ctx.save(); ctx.translate(left + 1, 0); ctx.scale(-1, 1);
        ctx.drawImage(img, 0, top, iw * s, ih * s); ctx.restore();
      }
      if (wide) { // quiet the left side behind the text
        const g = ctx.createLinearGradient(0, 0, w * .52, 0);
        g.addColorStop(0, 'rgba(11, 1, 36, .62)'); g.addColorStop(.6, 'rgba(11, 1, 36, .5)'); g.addColorStop(1, 'rgba(11, 1, 36, 0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, w * .52, h);
      }
      if (top > 0) {
        const g = ctx.createLinearGradient(0, top, 0, top + ih * s * .3);
        g.addColorStop(0, sky); g.addColorStop(1, 'rgba(11, 1, 36, 0)');
        ctx.fillStyle = g; ctx.fillRect(0, top - 1, w, ih * s * .3 + 1);
      }
    },
    paintNight(ctx, w, h) {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#0b0124'); g.addColorStop(1, '#241a52');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.translate(w * .5, h * .84); ctx.scale(h * .72, h * .72);
      seaLink(ctx, true);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    }
  };
})();
