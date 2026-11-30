// Renders the five root pages from templates/layout.html and templates/pages/*.html,
// so the header, dialogs, backup panel and footer exist in one place.
// Usage: node scripts/render-pages.js (scripts/build.js runs it first). Edit templates, not root pages.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const templates = path.join(root, 'templates');
const SITE = 'https://fragrance-dashboard.vercel.app/';
const NAV = [['index.html', 'Today'], ['collection.html', 'Collection'], ['occasions.html', 'Occasions'], ['layering.html', 'Layering'], ['guide.html', 'Guide']];
const layout = fs.readFileSync(path.join(templates, 'layout.html'), 'utf8');
const attr = value => String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

for (const [file] of NAV) {
  const source = fs.readFileSync(path.join(templates, 'pages', file), 'utf8');
  const header = source.match(/^<!--\s*(\{[\s\S]*?\})\s*-->\s*/);
  if (!header) throw new Error(`${file}: missing metadata comment`);
  const meta = JSON.parse(header[1]);
  const url = SITE + (file === 'index.html' ? '' : file.replace('.html', ''));
  const nav = className => NAV.map(([href, label]) =>
    `<a href="${href}" class="${className}"${href === file ? ' aria-current="page"' : ''}>${label}</a>`
  ).join('\n        ');
  const values = {
    page: meta.page,
    title: attr(meta.title),
    description: attr(meta.description),
    ogTitle: attr(meta.ogTitle || meta.title),
    ogDescription: attr(meta.ogDescription || meta.description),
    url,
    jsonld: JSON.stringify({ '@context': 'https://schema.org', ...meta.jsonld, url }).replace(/</g, '\\u003c'),
    nav: nav('nav-link'),
    drawerNav: nav('drawer-link'),
    main: source.slice(header[0].length).trimEnd()
  };
  const html = layout.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`${file}: unknown placeholder ${key}`);
    return values[key];
  });
  fs.writeFileSync(path.join(root, file), html.replace(/\r?\n/g, '\r\n'));
}
console.log(`Rendered ${NAV.length} pages from templates/`);
