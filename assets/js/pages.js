/* ==========================================================================
   pages.js: contact form, blog search and filters, project filter,
   animated list, article contents and share links
   ========================================================================== */
(function () {
  const { $, $$, reduced, hover, ticker } = window.Site;

  /* ---- Page header: the picture and arches follow the mouse a little ---- */
  if (hover && !reduced) $$('[data-stage]').forEach(el => {
    let x = 0, y = 0, tx = 0, ty = 0, on = false;
    const move = dt => {
      const k = 1 - Math.exp(-dt * 6);
      x += (tx - x) * k; y += (ty - y) * k;
      el.style.setProperty('--px', x.toFixed(3)); el.style.setProperty('--py', y.toFixed(3));
      if (Math.abs(tx - x) + Math.abs(ty - y) < .002) { ticker.remove(move); on = false; }
    };
    const go = (a, b) => { tx = a; ty = b; if (!on) { on = true; ticker.add(move); } };
    el.addEventListener('pointermove', e => { const r = el.getBoundingClientRect(); go((e.clientX - r.left) / r.width * 2 - 1, (e.clientY - r.top) / r.height * 2 - 1); });
    el.addEventListener('pointerleave', () => go(0, 0));
  });

  /* ---- Contact form ----
     Set "formEndpoint" in src/site.config.json to the address of your form
     service. Until then nothing is sent, and the visitor is told so. */
  $$('[data-form]').forEach(form => {
    const status = $('[data-status]', form), button = $('[type="submit"]', form);
    const { name, phone, email, service, message } = form.elements;
    const wanted = new URLSearchParams(location.search).get('service');
    if (wanted && $$('option', service).some(o => o.value === wanted)) service.value = wanted;

    const say = (input, text) => {
      const field = input.closest('.field'), id = input.id + '-error';
      let note = $('.field__error', field);
      if (!text) { note?.remove(); input.removeAttribute('aria-invalid'); if (input.getAttribute('aria-describedby')?.includes(id)) input.setAttribute('aria-describedby', input.getAttribute('aria-describedby').replace(id, '').trim()); return true; }
      if (!note) { note = Object.assign(document.createElement('p'), { className: 'field__error', id }); field.append(note); input.setAttribute('aria-describedby', `${input.getAttribute('aria-describedby') || ''} ${id}`.trim()); }
      note.textContent = text; input.setAttribute('aria-invalid', 'true');
      return false;
    };
    const rules = {
      name: () => say(name, name.value.trim() ? '' : name.dataset.error),
      phone: () => say(phone, !phone.value.trim() ? (email.value.trim() ? '' : 'Add a phone number or an email address so we can reply.')
        : /^\+?[\d\s().-]+$/.test(phone.value.trim()) && phone.value.replace(/\D/g, '').length >= 8 ? '' : 'This phone number looks incomplete. Check the digits.'),
      email: () => say(email, !email.value.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim()) ? '' : 'This email address looks incomplete. Check it, for example name@company.com.'),
      message: () => say(message, message.value.trim() ? '' : message.dataset.error)
    };
    form.addEventListener('input', e => {
      if (e.target.getAttribute('aria-invalid')) rules[e.target.name]?.();
      if (e.target === email && phone.getAttribute('aria-invalid')) rules.phone();
    });
    form.addEventListener('submit', async e => {
      e.preventDefault();
      status.textContent = '';
      const ok = Object.values(rules).map(r => r()).every(Boolean);
      if (!ok) { $('[aria-invalid="true"]', form).focus(); return; }
      if (!form.dataset.endpoint) {
        status.textContent = 'Your details are filled in correctly, but this form is not connected yet, so nothing was sent. Please use WhatsApp, phone or email.';
        return;
      }
      button.disabled = true; status.textContent = 'Sending…';
      try {
        const res = await fetch(form.dataset.endpoint, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(res.status);
        location.href = form.dataset.done;
      } catch {
        status.textContent = 'Your message was not sent. Please try again, or contact us on WhatsApp.';
        button.disabled = false;
      }
    });
  });

  const press = (buttons, on) => buttons.forEach(b => b.setAttribute('aria-pressed', b === on));

  /* ---- Blog: search + topic + pages ---- */
  $$('[data-blog]').forEach(root => {
    const posts = $$('.blog__grid .post', root), search = $('#blog-search', root), chips = $$('.chips button', root);
    const pager = $('.pager', root), empty = $('.blog__empty', root), status = $('[data-blog-status]', root), size = +root.dataset.size;
    let topic = '', page = 1;
    const draw = first => {
      const words = search.value.toLowerCase().split(/\s+/).filter(Boolean);
      const hits = posts.filter(p => (!topic || p.dataset.topic === topic) && words.every(w => p.dataset.find.includes(w)));
      const pages = Math.max(1, Math.ceil(hits.length / size));
      page = Math.min(page, pages);
      const show = hits.slice((page - 1) * size, page * size);
      posts.forEach(p => {
        const on = show.includes(p);
        if (on && p.hidden && !reduced) p.animate({ opacity: [0, 1], transform: ['translateY(18px)', 'none'] }, { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
        p.hidden = !on;
      });
      empty.hidden = hits.length > 0;
      pager.hidden = pages < 2;
      pager.replaceChildren(...Array.from({ length: pages }, (_, i) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', textContent: i + 1 });
        b.setAttribute('aria-label', `Page ${i + 1}`);
        if (i + 1 === page) b.setAttribute('aria-current', 'page');
        b.addEventListener('click', () => { page = i + 1; draw(); $(`button:nth-child(${page})`, pager).focus({ preventScroll: true }); $('.blog__bar', root).scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); });
        return b;
      }));
      if (!first) status.textContent = `${hits.length} guide${hits.length === 1 ? '' : 's'} found. Page ${page} of ${pages}.`;
    };
    search.addEventListener('input', () => { page = 1; draw(); });
    chips.forEach(c => c.addEventListener('click', () => { topic = c.dataset.filter; page = 1; press(chips, c); draw(); }));
    draw(true);
  });

  /* ---- Work: filter by service ---- */
  $$('[data-filterable]').forEach(root => {
    const chips = $$('.chips button', root), tiles = $$('.tile', root), status = $('[data-filter-status]', root);
    chips.forEach(c => c.addEventListener('click', () => {
      press(chips, c);
      let n = 0;
      tiles.forEach(t => {
        const on = !c.dataset.filter || t.dataset.kinds.split('|').includes(c.dataset.filter);
        n += on;
        if (on && !reduced) t.animate({ opacity: [0, 1], transform: ['scale(.94)', 'none'] }, { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
        t.hidden = !on;
      });
      status.textContent = `${n} project${n === 1 ? '' : 's'} shown.`;
    }));
  });

  /* ---- Animated list: items scale in as they scroll into the box ---- */
  $$('[data-alist]').forEach(list => {
    const box = $('.alist__scroll', list), items = $$('li', list);
    const end = () => list.classList.toggle('is-end', box.scrollTop + box.clientHeight >= box.scrollHeight - 6);
    box.addEventListener('scroll', end, { passive: true });
    new ResizeObserver(end).observe(box);
    box.addEventListener('keydown', e => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const links = $$('a', list), at = links.indexOf(document.activeElement);
      links[Math.min(links.length - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1)))].focus();
    });
    if (reduced) return;
    list.classList.add('is-live');
    const seen = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('is-in', e.isIntersecting)), { root: box, threshold: .2 });
    items.forEach(li => { seen.observe(li); $('a', li).addEventListener('focus', () => li.classList.add('is-in')); });
  });

  /* ---- Article: mark the section being read, share links ---- */
  const toc = $$('.article__side .toc a');
  if (toc.length) {
    const heads = toc.map(a => document.getElementById(a.hash.slice(1)));
    const mark = () => {
      let at = 0;
      heads.forEach((h, i) => { if (h.getBoundingClientRect().top < innerHeight * .35) at = i; });
      toc.forEach((a, i) => a.classList.toggle('is-here', i === at));
    };
    addEventListener('scroll', mark, { passive: true });
    mark();
  }
  if (/^https?:/.test(location.protocol)) $$('[data-share]').forEach(a => { a.href = a.dataset.share + encodeURIComponent(location.href.split('#')[0]); });
  $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href.split('#')[0]); b.textContent = 'Link copied'; }
    catch { b.textContent = 'Copy the address from your browser'; }
    setTimeout(() => { b.textContent = 'Copy link'; }, 2500);
  }));
})();
