/* Builds the plain HTML site. No packages needed:  node tools/build.mjs

   src/content/**.md   text pages. Settings at the top, then simple Markdown.
   src/pages/**.html   hand-built pages (home, work, blog, contact ...)
   src/partials        head, header, footer, example panels (sheets)
   src/site.config.json  brand name, contact details, form address

   Placeholders: {{root}} is the path to the site root; any key from
   site.config.json works too, e.g. {{name}}. "[NEW BRAND NAME]" in text
   is replaced by the name in site.config.json.

   Unfinished details: text marked [CONFIRM ...], [PROJECT ...], [REVIEW ...]
   or [TEAM ...] is left out of the site and listed after each build. */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parsePage, renderPage, toFile } from './render.mjs';

const base = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(base, p), 'utf8').replace(/\r\n/g, '\n');
const list = (dir, ext) => readdirSync(join(base, dir), { recursive: true }).map(p => p.replaceAll('\\', '/')).filter(p => p.endsWith(ext)).sort();
const config = JSON.parse(read('src/site.config.json'));
const [head, header, footer] = ['head', 'header', 'footer'].map(n => read(`src/partials/${n}.html`));
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const plain = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').trim();

/* ---- Collect pages: { file, meta, body } ---- */
const waiting = [];
const texts = list('src/content', '.md').map(p => parsePage(read(`src/content/${p}`), p, waiting));
const sheets = Object.fromEntries(list('src/partials/sheets', '.html').map(p => [p.replace('.html', ''), read(`src/partials/sheets/${p}`)]));
const site = { texts, sheets };
const pages = [
  ...list('src/pages', '.html').map(p => {
    const source = read(`src/pages/${p}`);
    return { file: p, meta: JSON.parse(source.match(/^<!--(\{[\s\S]*?\})-->/)[1]), body: source.replace(/^<!--\{[\s\S]*?\}-->\n/, '') };
  }),
  ...texts.map(t => ({ file: t.file, meta: t.meta, body: renderPage(t, site) }))
];

const urls = [];
const basePath = new URL(`${config.url}/`).pathname; // "/Agnecy/" on GitHub Pages, "/" on an own domain
for (const { file, meta, body: raw } of pages) {
  // sample blocks (client logos, quotes) appear only when "showSamples" is true in site.config.json
  const body = raw.replace(/<!--sample-->\n?([\s\S]*?)<!--\/sample-->\n*/g, (_, block) => config.showSamples ? block : '').replace(/\{\{list:(\w+)\}\}/g, (_, kind) => renderPage.list(kind, site));
  const root = meta.absolute ? basePath : '../'.repeat(file.split('/').length - 1);
  const canonical = `${config.url}/${file === 'index.html' ? '' : file}`;
  if (!meta.noindex) urls.push(canonical);

  const org = { '@id': `${config.url}/#organization` };
  const image = `${config.url}/${meta.image || 'assets/images/og-home.jpg'}`;
  const faqs = [...body.matchAll(/<summary><h3>(.*?)<\/h3><\/summary>\s*<div class="faq__body">([\s\S]*?)<\/div>/g)]
    .map(([, q, a]) => ({ '@type': 'Question', name: plain(q), acceptedAnswer: { '@type': 'Answer', text: plain(a) } }));
  const crumbs = meta.crumbs ? [['Home', ''], ...meta.crumbs, [meta.short || plain(meta.title.split(' | ')[0]), file]] : null;
  const graph = [
    { '@type': 'Organization', ...org, name: config.name, url: `${config.url}/`, logo: `${config.url}/assets/icons/favicon.svg`, email: config.email, areaServed: { '@type': 'City', name: 'Mumbai' } },
    { '@type': 'WebSite', '@id': `${config.url}/#website`, url: `${config.url}/`, name: config.name, publisher: org, inLanguage: 'en-IN' },
    ...(crumbs ? [{ '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, f], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${config.url}/${f}` })) }] : []),
    ...(meta.layout === 'service' ? [{ '@type': 'Service', name: meta.short, serviceType: meta.short, description: meta.description, url: canonical, provider: org, areaServed: { '@type': 'City', name: 'Mumbai' } }] : []),
    ...(meta.layout === 'article' ? [{ '@type': 'Article', headline: meta.h1, description: meta.description, image, datePublished: meta.date, dateModified: meta.updated || meta.date, author: org, publisher: org, mainEntityOfPage: canonical, inLanguage: 'en-IN' }] : []),
    ...(faqs.length ? [{ '@type': 'FAQPage', '@id': `${canonical}#faq`, mainEntity: faqs }] : [])
  ];
  const scripts = ['main', 'navigation', ...(meta.scripts || []), 'interactions', 'pixel-card', 'animations', 'pages'];

  let html = `${head}${header}${body}${footer}`
    .replace('{{schema}}', () => JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2).replace(/</g, '\\u003c'))
    .replace('{{scripts}}', () => scripts.map(s => `<script src="{{root}}assets/js/${s}.js" defer></script>`).join('\n  '))
    .replace('{{styles}}', () => (meta.styles || []).map(s => `\n  <link rel="stylesheet" href="{{root}}assets/css/${s}.css">`).join(''))
    .replace('{{robots}}', () => meta.noindex || config.demo ? '<meta name="robots" content="noindex">\n  ' : '')
    .replace('{{ogtype}}', meta.layout === 'article' ? 'article' : 'website')
    .replaceAll('{{title}}', () => esc(meta.title)).replaceAll('{{description}}', () => esc(meta.description))
    .replaceAll('{{canonical}}', canonical).replaceAll('{{image}}', image)
    .replaceAll('[NEW BRAND NAME]', () => config.name);
  for (const [k, v] of Object.entries(config)) html = html.replaceAll(`{{${k}}}`, () => v);
  html = html.replaceAll('{{root}}', root);
  html = html.replaceAll(`data-nav="${meta.nav}"`, 'aria-current="page"').replace(/ data-nav="[^"]*"/g, '');

  const left = html.match(/\{\{[\w:]+\}\}/);
  if (left) throw new Error(`${file}: unknown placeholder ${left[0]}`);
  mkdirSync(dirname(join(base, file)), { recursive: true });
  writeFileSync(join(base, file), html);
}

writeFileSync(join(base, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(base, 'robots.txt'), `# All search and AI search crawlers may read the site, including OAI-SearchBot (ChatGPT search).\nUser-agent: *\nAllow: /\nDisallow: /src/\nDisallow: /tools/\nDisallow: /docs/\n\nSitemap: ${config.url}/sitemap.xml\n`);

// Hero photos as text, used only when index.html is opened straight from disk.
const heroDir = join(base, 'assets/images/hero');
if (existsSync(heroDir)) {
  const photos = Object.fromEntries(readdirSync(heroDir).filter(f => f.endsWith('.webp')).map(f => [f, `data:image/webp;base64,${readFileSync(join(heroDir, f)).toString('base64')}`]));
  writeFileSync(join(base, 'assets/js/hero-photos.js'), `/* Generated by tools/build.mjs from assets/images/hero. Not loaded on a live site. */\nwindow.HeroPhotos = ${JSON.stringify(photos, null, 1)};\n`);
}

// Report links that point at files which do not exist.
const missing = new Set();
for (const { file } of pages) {
  const dir = dirname(join(base, file));
  for (const [, ref] of read(file).matchAll(/(?:href|src)="([^"#?]+)[^"]*"/g)) {
    if (/^(https?:|mailto:|tel:|data:)/.test(ref)) continue;
    const target = ref.startsWith('/') ? join(base, ref.replace(basePath, '/')) : join(dir, ref);
    if (!existsSync(target)) missing.add(`${relative(base, target).replaceAll('\\', '/')}  (from ${file})`);
  }
}
console.log(`Built ${pages.length} page(s).`);
if (missing.size) console.log(`Broken links (${missing.size}):\n  ${[...missing].sort().join('\n  ')}`);
if (waiting.length && process.argv.includes('--waiting')) console.log(`Left out until you supply the details (${waiting.length}):\n  ${waiting.join('\n  ')}`);
else if (waiting.length) console.log(`${waiting.length} unfinished details are hidden. List them with: node tools/build.mjs --waiting`);
