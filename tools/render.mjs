/* Turns the Markdown in src/content into page sections. Used by build.mjs.
   The layout of a section follows its content:
     questions with ### headings      accordion
     other ### headings, bold lists   cards
     numbered list with bold starts   steps
     table                            table
     anything else                    heading beside text */
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const toFile = u => { const p = u.replace(/^\/|\/$/g, ''); return p ? (p.endsWith('.html') ? p : `${p}.html`) : 'index.html'; };
const HIDE = /\s*\[(CONFIRM|PROJECT|REVIEW|TEAM)[^\]]*\]/g;
const ARROW = '<svg aria-hidden="true"><use href="#i-arrow"/></svg>';
const star = (href, text, extra = '') => `<a class="btn btn--star" href="${href}"${extra}><i aria-hidden="true"></i><i aria-hidden="true"></i>${text}</a>`;

const inline = s => esc(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, h) => h.startsWith('/') ? `<a href="{{root}}${toFile(h)}">${t}</a>` : `<a href="${h}" target="_blank" rel="noopener">${t}</a>`)
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>');

/* "**[Start a project]** · [See our work](/work/)" becomes buttons */
const isButtons = s => /^\*\*\[[^\]]+\]\*\*/.test(s);
const buttons = (s, service) => `<div class="cta__actions">${s.split(' · ').map(part => {
  const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
  if (link) return star(`{{root}}${toFile(link[2])}`, esc(link[1]));
  const text = part.replace(/\*|\[|\]/g, '');
  if (/whatsapp/i.test(text)) return star('https://wa.me/{{whatsapp}}', text, ' target="_blank" rel="noopener"');
  return `<a class="btn btn--specular" href="{{root}}contact.html${service ? `?service=${service}` : ''}">${esc(text)} ${ARROW}</a>`;
}).join('')}</div>`;

/* ---- Markdown to blocks ---- */
function blocks(text) {
  const out = [];
  for (const chunk of text.trim().split(/\n{2,}/)) {
    let lines = chunk.split('\n').filter(l => l.trim() && l.trim() !== '---');
    while (lines.length) {
      const test = lines[0].startsWith('### ') ? 'h3' : lines[0].startsWith('|') ? 'table' : /^- /.test(lines[0]) ? 'ul' : /^\d+\. /.test(lines[0]) ? 'ol' : lines[0].startsWith('> ') ? 'quote' : 'p';
      if (test === 'h3') { out.push({ type: 'h3', text: lines.shift().slice(4) }); continue; }
      const same = { table: l => l.startsWith('|'), ul: l => /^- /.test(l), ol: l => /^\d+\. /.test(l), quote: l => l.startsWith('> '), p: l => !/^(### |\||- |\d+\. |> )/.test(l) }[test];
      let n = 0; while (n < lines.length && same(lines[n])) n++;
      const take = lines.splice(0, n);
      if (test === 'table') out.push({ type: 'table', rows: take.filter(l => !/^\|[-| ]+\|$/.test(l)).map(l => l.slice(1, -1).split('|').map(c => c.trim())) });
      else if (test === 'p') out.push(...(take.every(l => l.startsWith('**')) && !isButtons(take[0]) ? take : [take.join(' ')]).map(t => ({ type: 'p', text: t })));
      else out.push({ type: test, items: take.map(l => l.replace(/^(- |\d+\. |> )/, '')) });
    }
  }
  return out;
}

export function parsePage(source, path, waiting) {
  const [, top, rest] = source.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const meta = {};
  for (const line of top.split('\n')) {
    const [, k, v] = line.match(/^(\w+): (.*)$/);
    meta[k] = /^["[{]|^(true|false)$/.test(v) ? JSON.parse(v) : v;
  }
  for (const m of rest.matchAll(HIDE)) waiting.push(`${path}: ${m[0].trim()}`);
  const text = rest.replace(HIDE, '');
  meta.h1 = text.match(/^# (.*)$/m)[1];
  const [intro, ...parts] = text.replace(/^# .*$/m, '').split(/^## /m);
  const sections = parts.map(p => { const i = p.indexOf('\n'); return { title: p.slice(0, i).trim(), blocks: blocks(p.slice(i)) }; });
  // drop questions and sections that lost their only text
  for (const s of sections) s.blocks = s.blocks.filter((b, i) => b.type !== 'h3' || (s.blocks[i + 1] && s.blocks[i + 1].type !== 'h3'));
  meta.crumbs ??= { service: [['Services', 'services.html']], article: [['Blog', 'blog.html']], project: [['Work', 'work.html']] }[meta.layout] || [];
  return { file: toFile(meta.url), meta, intro: blocks(intro), sections: sections.filter(s => s.blocks.length), words: text.split(/\s+/).length };
}

/* ---- Blocks to HTML ---- */
const lead = s => { const m = s.match(/^\*\*([^*]+?)[.:]?\*\*[,:]?\s*(.*)$/); return m && m[2] ? { title: m[1], text: m[2][0].toUpperCase() + m[2].slice(1) } : null; };
const table = b => `<div class="dtable"><table class="board">
  <thead><tr>${b.rows[0].map(c => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead>
  <tbody>${b.rows.slice(1).map(r => `<tr>${r.map((c, i) => i ? `<td data-label="${esc(b.rows[0][i])}">${inline(c)}</td>` : `<th scope="row">${inline(c)}</th>`).join('')}</tr>`).join('\n  ')}</tbody></table></div>`;
const block = (b, ctx) => ({
  p: () => isButtons(b.text) ? buttons(b.text, ctx?.service) : `<p>${inline(b.text)}</p>`,
  h3: () => `<h3 id="${slug(b.text)}">${inline(b.text)}</h3>`,
  ul: () => `<ul class="ticks">${b.items.map(i => `<li>${inline(i)}</li>`).join('')}</ul>`,
  ol: () => `<ol class="count">${b.items.map(i => `<li>${inline(i)}</li>`).join('')}</ol>`,
  quote: () => `<blockquote class="pull">${b.items.map(inline).join('<br>')}</blockquote>`,
  table: () => table(b)
}[b.type]());
const card = (title, html) => `<article class="card"><h3>${inline(title)}</h3>${html}</article>`;
const cards = items => `<div class="cards" data-n="${items.length}" data-stagger>${items.join('\n')}</div>`;
const headTop = t => `<div class="section-head"><h2 data-fade>${inline(t)}</h2></div>`;

export const faqSection = (title, blocks) => {
  const qa = [];
  for (const b of blocks) b.type === 'h3' ? qa.push([b.text, []]) : qa.length && qa.at(-1)[1].push(b);
  return `<section class="section"><div class="wrap faq__grid">
  <div class="faq__side"><h2 data-fade>${inline(title)}</h2>
    <a class="circular" href="{{root}}contact.html" aria-label="Ask us a question"><span class="circular__ring" data-text="ASK US ANYTHING ✦ ASK US ANYTHING ✦ " aria-hidden="true"></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M8 6h10v10" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></a></div>
  <div class="faq">
    ${qa.map(([q, a]) => `<details><summary><h3>${inline(q)}</h3></summary><div class="faq__body">${a.map(b => block(b)).join('')}</div></details>`).join('\n    ')}
  </div></div></section>`;
};

const ctaSection = (s, ctx) => `<section class="cta on-ink" data-swarm><canvas class="cta__canvas" aria-hidden="true"></canvas>
  <div class="wrap cta__inner"><h2 data-fade>${inline(s.title)}</h2>
  ${s.blocks.map(b => b.type === 'p' && !isButtons(b.text) ? `<p class="lead">${inline(b.text)}</p>` : block(b, ctx)).join('\n  ')}</div></section>`;

function section(s, ctx) {
  const B = s.blocks, types = B.map(b => b.type), has = t => types.includes(t);
  if (B.some(b => b.type === 'p' && isButtons(b.text))) return ctaSection(s, ctx);
  if (has('h3') && /^(questions|common questions|before you)/i.test(s.title)) return faqSection(s.title, B);
  const sheet = ctx.sheet && ctx.sheetAt === s.title ? ctx.sheet : '';
  const wrap = (inner, cls = '') => `<section class="section ${cls}" id="${slug(s.title)}"><div class="wrap">${inner}</div></section>`;
  const after = list => list.length ? `<div class="after" data-rise>${list.map(b => block(b, ctx)).join('')}</div>` : '';

  if (has('h3')) {
    const first = types.indexOf('h3'), items = [];
    for (const b of B.slice(first)) b.type === 'h3' ? items.push([b.text, '']) : items.at(-1)[1] += block(b);
    return wrap(`${headTop(s.title)}${after(B.slice(0, first))}${cards(items.map(([t, h]) => card(t, h)))}`);
  }
  const bold = B.filter(b => b.type === 'p' && lead(b.text));
  if (!sheet && bold.length >= 3 && bold.length >= B.length - 1) return wrap(`${headTop(s.title)}${cards(bold.map(b => { const l = lead(b.text); return card(l.title, `<p>${inline(l.text)}</p>`); }))}${after(B.filter(b => !bold.includes(b)))}`);
  const list = B.find(b => b.type === 'ul' && b.items.length >= 3 && b.items.every(lead));
  if (!sheet && list) {
    const at = B.indexOf(list);
    return wrap(`${headTop(s.title)}${after(B.slice(0, at))}${cards(list.items.map(i => { const l = lead(i); return card(l.title, `<p>${inline(l.text)}</p>`); }))}${after(B.slice(at + 1))}`);
  }
  const steps = B.find(b => b.type === 'ol' && b.items.every(lead));
  const body = steps
    ? B.map(b => b === steps ? `<ol class="steps">${b.items.map(i => { const l = lead(i); return `<li data-rise><h3>${inline(l.title)}</h3><p>${inline(l.text)}</p></li>`; }).join('\n')}</ol>` : block(b, ctx)).join('\n')
    : B.map(b => block(b, ctx)).join('\n');
  return wrap(`<div class="split${sheet ? ' split--sheet' : ''}"><div class="split__head"><h2 data-fade>${inline(s.title)}</h2>${sheet}</div><div class="split__body rich"${steps ? '' : ' data-rise'}>${body}</div></div>`, steps ? 'section--glow' : '');
}

const crumbs = m => `<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="{{root}}index.html">Home</a></li>${m.crumbs.map(([n, f]) => `<li><a href="{{root}}${f}">${esc(n)}</a></li>`).join('')}<li aria-current="page">${esc(m.short)}</li></ol></nav>`;
const pic = (m, cls, eager) => `<img class="${cls}" src="{{root}}${m.image}" width="${(m.size || '1200x896').split('x')[0]}" height="${(m.size || '1200x896').split('x')[1]}" alt="${esc(m.alt || '')}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'}>`;
/* ---- Page headers ----
   stage   the object stands in front of glowing arches or rings
   cine    full-width picture with the title over it
   Both can carry a rail of links to the sections below. */
const HUES = { 'website-design': 1, 'website-redesign': 1, 'website-development': 1, 'ecommerce-website': 1, seo: 2, 'local-seo': 2, 'ai-seo': 2, 'social-media-marketing': 3, 'content-marketing': 3 };
export const halo = '<div class="halo" aria-hidden="true"><i></i><i></i><i></i><i></i></div>';
const rail = p => {
  const items = p.sections.slice(0, -1).filter(s => !/^(questions|common questions|before you)/i.test(s.title) && !s.blocks.some(b => b.type === 'p' && isButtons(b.text))).slice(0, 4);
  return items.length > 2 ? `<nav class="wrap rail" aria-label="Jump to a section" data-n="${items.length}">${items.map(s => `<a href="#${slug(s.title)}"><span>${inline(s.title)}</span>${ARROW}</a>`).join('')}</nav>` : '';
};
const heroCopy = (p, ctx) => {
  const [name, rest] = p.meta.layout === 'project' ? p.meta.h1.split(/: (.*)/) : [];
  return `<div class="phero__copy">${crumbs(p.meta)}
  <h1>${rest ? `<span class="phero__name">${inline(name)}<span class="sr-only">:</span></span> <span class="phero__rest">${inline(rest)}</span>` : inline(p.meta.h1)}</h1>
  ${p.intro.map((b, i) => b.type === 'p' && !isButtons(b.text) ? `<p class="${i ? 'phero__more' : 'lead'}">${inline(b.text)}</p>` : block(b, ctx)).join('\n  ')}</div>`;
};
const hero = (p, ctx, kind = 'arch') => kind === 'cine'
  ? `<section class="phero phero--cine" data-stage><div class="phero__film">${pic(p.meta, '', true)}</div><div class="wrap phero__grid">${heroCopy(p, ctx)}</div>${rail(p)}</section>`
  : `<section class="phero phero--stage" data-stage data-hue="${HUES[p.meta.id] || 1}"><div class="wrap phero__grid">${heroCopy(p, ctx)}
  <div class="stage stage--${kind}"><div class="stage__lines" aria-hidden="true"><i></i><i></i><i></i><i></i></div>${pic(p.meta, 'stage__obj', true)}</div></div>${rail(p)}</section>`;

const byFile = (site, f) => site.texts.find(t => t.file === f);
const serviceTile = t => `<a class="tile" href="{{root}}${t.file}">${pic(t.meta, 'tile__img')}<h3>${esc(t.meta.short)}</h3><p>${esc(t.meta.line)}</p></a>`;
const date = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const posts = site => site.texts.filter(t => t.meta.topic).sort((a, b) => (a.meta.order || 9) - (b.meta.order || 9));
const postCard = t => `<article class="post" data-topic="${esc(t.meta.topic)}" data-find="${esc((t.meta.h1 + ' ' + t.meta.description + ' ' + t.meta.topic).toLowerCase())}">
  <div class="post__img">${pic(t.meta, '')}</div><div><p class="post__meta">${esc(t.meta.topic)} · ${Math.round(t.words / 200)} min read</p><h3><a href="{{root}}${t.file}">${inline(t.meta.h1)}</a></h3><p class="post__line">${esc(t.meta.line)}</p></div></article>`;
const recent = (site, not) => `<div class="alist" data-alist><div class="alist__scroll" tabindex="0" role="region" aria-label="Recent guides"><ul>${posts(site).filter(t => t !== not).map(t => `<li><a href="{{root}}${t.file}"><strong>${inline(t.meta.h1)}</strong><span>${esc(t.meta.topic)} · ${date(t.meta.date)}</span></a></li>`).join('')}</ul></div></div>`;

const related = (p, site) => {
  const items = (p.meta.related || []).map(r => byFile(site, toFile(r))).filter(Boolean);
  if (!items.length) return '';
  const guides = p.meta.layout === 'article';
  return `<section class="section" style="padding-top:0"><div class="wrap"><div class="section-head"><h2 data-fade>${guides ? 'Read next' : 'Often planned together'}</h2></div><div class="tiles" data-stagger>${items.map(t => guides ? postCard(t) : serviceTile(t)).join('\n')}</div></div></section>`;
};

const layouts = {
  article(p, site) {
    const toc = p.sections.map(s => `<li><a href="#${slug(s.title)}">${inline(s.title)}</a></li>`).join('');
    return `<article class="article"><header class="phero phero--cine phero--article" data-stage><div class="phero__film">${pic(p.meta, '', true)}</div><div class="wrap phero__grid"><div class="phero__copy">${crumbs(p.meta)}<h1>${inline(p.meta.h1)}</h1>
  <p class="lead">${esc(p.meta.line)}</p>
  <p class="article__meta"><span>${esc(p.meta.topic)}</span><span>${Math.round(p.words / 200)} min read</span><span><time datetime="${p.meta.date}">${date(p.meta.date)}</time></span><span>By the [NEW BRAND NAME] team</span></p></div></div></header>
  <div class="wrap article__grid"><div class="rich article__body">
  ${p.intro.map((b, i) => i ? block(b) : `<p class="article__answer">${inline(b.text)}</p>`).join('\n')}
  <details class="toc toc--small"><summary>On this page</summary><ol>${toc}</ol></details>
  ${p.sections.map(s => `<h2 id="${slug(s.title)}">${inline(s.title)}</h2>\n${s.blocks.map(b => block(b)).join('\n')}`).join('\n')}
  <div class="share"><span>Share this guide</span><a data-share="https://wa.me/?text=" href="https://wa.me/?text={{canonical}}" target="_blank" rel="noopener">WhatsApp</a><a data-share="https://www.linkedin.com/sharing/share-offsite/?url=" href="https://www.linkedin.com/sharing/share-offsite/?url={{canonical}}" target="_blank" rel="noopener">LinkedIn</a><button type="button" data-copy>Copy link</button></div>
  </div><aside class="article__side"><nav class="toc" aria-label="On this page"><h2>On this page</h2><ol>${toc}</ol></nav><h2>Recent guides</h2>${recent(site, p)}</aside></div></article>
  ${related(p, site)}
  ${ctaSection({ title: 'Have a question this guide did not answer?', blocks: [{ type: 'p', text: 'Send it to us with a line about your business.' }, { type: 'p', text: '**[Ask us]** · **[Chat on WhatsApp]**' }] }, {})}`;
  },
  service(p, site) {
    const ctx = { service: p.meta.id, sheet: site.sheets[p.meta.id], sheetAt: p.meta.sheetAt };
    if (ctx.sheet && !p.sections.some(s => s.title === ctx.sheetAt)) throw new Error(`${p.file}: sheetAt not found`);
    const last = p.sections.at(-1);
    return `${hero(p, ctx)}\n${p.sections.slice(0, -1).map(s => section(s, ctx)).join('\n')}\n${related(p, site)}\n${section(last, ctx)}`;
  },
  services(p, site) {
    const ctx = {}, first = p.sections.find(s => s.title === 'Find your starting point');
    const rows = first.blocks.find(b => b.type === 'table').rows.slice(1).map(([need, link]) => {
      const t = byFile(site, toFile(link.match(/\((.*)\)/)[1]));
      return `<a class="need" href="{{root}}${t.file}">${pic(t.meta, 'need__img')}<span class="need__text">${inline(need)}</span><b>${esc(t.meta.short)}</b></a>`;
    }).join('\n');
    return `${hero(p, ctx, 'cine')}\n<section class="section" id="${slug(first.title)}"><div class="wrap">${headTop(first.title)}<div class="needs" data-stagger>${rows}</div></div></section>\n${p.sections.filter(s => s !== first).map(s => section(s, ctx)).join('\n')}`;
  },
  about(p, site) {
    const band = `<section class="wrap band" data-rise><img src="{{root}}assets/images/about/naka-junction.webp" width="1376" height="768" loading="lazy" alt="A Mumbai street junction at night with taxis and a tea stall"></section>`;
    return `${hero(p, {}, 'ring')}\n${p.sections.map((s, i) => section(s, {}) + (i === 0 ? band : '')).join('\n')}`;
  },
  project(p, site) {
    const shot = `<section class="section section--glow" style="padding-top:0"><div class="wrap shot"><div class="shot__copy"><h2 data-fade>${inline(p.meta.screenTitle)}</h2><p class="lead" data-rise>${esc(p.meta.screenText)}</p></div><img data-rise src="{{root}}${p.meta.screen}" width="928" height="1152" loading="lazy" alt="${esc(p.meta.screenAlt)}"></div></section>`;
    const all = site.texts.filter(t => t.meta.layout === 'project'), next = all[(all.indexOf(p) + 1) % all.length];
    return `${hero(p, {})}\n${p.sections.map((s, i) => section(s, {}) + (i === 1 ? shot : '')).join('\n')}
  <section class="section"><div class="wrap"><a class="next" href="{{root}}${next.file}"><span>Next concept project</span><strong>${esc(next.meta.short)}</strong>${ARROW}</a></div></section>`;
  },
  legal: p => `<section class="phero phero--plain">${halo}<div class="wrap">${crumbs(p.meta)}<h1>${inline(p.meta.h1)}</h1></div></section><section class="section" style="padding-top:0"><div class="wrap rich rich--narrow">${p.intro.map(b => block(b)).join('\n')}</div></section>`,
  page: (p, site) => `${hero(p, {}, 'cine')}\n${p.sections.slice(0, -1).map(s => section(s, {})).join('\n')}\n${related(p, site)}\n${section(p.sections.at(-1), {})}`
};
export const renderPage = (p, site) => layouts[p.meta.layout](p, site);

/* Lists for hand-built pages: {{list:posts}} etc. */
renderPage.list = (kind, site) => ({
  posts: () => posts(site).slice(1).map(postCard).join('\n'),
  fan: () => { const [a, b, c] = posts(site); return [b, c, a].map((t, i) => `<a class="fan__card" href="{{root}}${t.file}">${pic(t.meta, '', true)}<span>${i === 2 ? 'Start here' : esc(t.meta.topic)} · ${Math.round(t.words / 200)} min read</span><strong>${inline(t.meta.h1)}</strong></a>`).join('\n'); },
  topics: () => [...new Set(posts(site).slice(1).map(t => t.meta.topic))].map(t => `<button type="button" aria-pressed="false" data-filter="${esc(t)}">${esc(t)}</button>`).join(''),
  recent: () => recent(site),
  options: () => site.texts.filter(t => t.meta.layout === 'service').sort((a, b) => a.meta.order - b.meta.order).map(t => `<option value="${t.meta.id}">${esc(t.meta.short)}</option>`).join(''),
  projects: () => site.texts.filter(t => t.meta.layout === 'project').map(t => `<a class="tile" href="{{root}}${t.file}" data-kinds="${esc(t.meta.kinds)}">${pic(t.meta, 'tile__img')}<h3>${esc(t.meta.short)}</h3><p class="tile__kind">${esc(t.meta.services)}</p><p>${esc(t.meta.line)}</p></a>`).join('\n')
}[kind]());
