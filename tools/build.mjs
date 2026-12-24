/* Joins src/pages/*.html with src/partials and writes plain HTML to the project root.
   No packages needed:  node tools/build.mjs

   Each page starts with a JSON block in an HTML comment:
     <!--{ "title": "...", "description": "...", "nav": "home" }-->
   Placeholders: {{root}} (relative path to the site root) and any key
   from src/site.config.json, e.g. {{name}}, {{email}}. */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const base = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(base, p), 'utf8').replace(/\r\n/g, '\n');
const config = JSON.parse(read('src/site.config.json'));
const [head, header, footer] = ['head', 'header', 'footer'].map(n => read(`src/partials/${n}.html`));
const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

const pages = readdirSync(join(base, 'src/pages'), { recursive: true }).map(p => p.replaceAll('\\', '/')).filter(p => p.endsWith('.html')).sort();
const urls = [];

for (const page of pages) {
  const source = read(`src/pages/${page}`);
  const meta = JSON.parse(source.match(/^<!--(\{[\s\S]*?\})-->/)[1]);
  const body = source.replace(/^<!--\{[\s\S]*?\}-->\n/, '');
  const root = '../'.repeat(page.split('/').length - 1);
  const canonical = `${config.url}/${page === 'index.html' ? '' : page}`;
  urls.push(canonical);

  const faqs = [...body.matchAll(/<summary><h3>(.*?)<\/h3><\/summary>\s*<div class="faq__body"><p>([\s\S]*?)<\/p>/g)]
    .map(([, q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a.replace(/<[^>]+>/g, '') } }));
  const graph = [
    { '@type': 'Organization', '@id': `${config.url}/#organization`, name: config.name, url: `${config.url}/`, logo: `${config.url}/assets/icons/favicon.svg`, email: config.email, areaServed: { '@type': 'City', name: 'Mumbai' } },
    { '@type': 'WebSite', '@id': `${config.url}/#website`, url: `${config.url}/`, name: config.name, publisher: { '@id': `${config.url}/#organization` }, inLanguage: 'en-IN' },
    ...(meta.schema || []),
    ...(faqs.length ? [{ '@type': 'FAQPage', '@id': `${canonical}#faq`, mainEntity: faqs }] : [])
  ];

  let html = `${head}${header}${body}${footer}`
    .replace('{{schema}}', () => JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2).replace(/</g, '\\u003c'))
    .replaceAll('{{title}}', esc(meta.title)).replaceAll('{{description}}', esc(meta.description))
    .replaceAll('{{canonical}}', canonical).replaceAll('{{image}}', `${config.url}/${meta.image || 'assets/images/og-home.jpg'}`)
    .replaceAll('{{root}}', root);
  for (const [k, v] of Object.entries(config)) html = html.replaceAll(`{{${k}}}`, v);
  html = html.replaceAll(`data-nav="${meta.nav}"`, 'aria-current="page"').replace(/ data-nav="[^"]*"/g, '');

  const left = html.match(/\{\{\w+\}\}/);
  if (left) throw new Error(`${page}: unknown placeholder ${left[0]}`);
  mkdirSync(dirname(join(base, page)), { recursive: true });
  writeFileSync(join(base, page), html);
}

writeFileSync(join(base, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(u => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(base, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /src/\nDisallow: /tools/\nDisallow: /docs/\n\nSitemap: ${config.url}/sitemap.xml\n`);

// Report links that point at files which do not exist yet.
const missing = new Set();
for (const page of pages) {
  const dir = dirname(join(base, page));
  for (const [, ref] of read(page).matchAll(/(?:href|src)="([^"#?]+)[^"]*"/g)) {
    if (/^(https?:|mailto:|tel:|data:)/.test(ref)) continue;
    if (!existsSync(join(dir, ref))) missing.add(relative(base, join(dir, ref)).replaceAll('\\', '/'));
  }
}
console.log(`Built ${pages.length} page(s).`);
if (missing.size) console.log(`Linked but not built yet (${missing.size}):\n  ${[...missing].sort().join('\n  ')}`);
