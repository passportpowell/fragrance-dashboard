const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const preview = process.argv.includes('--preview');
const outputName = preview ? 'public-preview' : 'public';
const output = path.join(root, outputName);
require('./render-pages.js');
require('./verify-source.js');
if(process.exitCode)throw new Error('Source integrity validation failed; output not changed');
const pages = ['index.html', 'collection.html', 'occasions.html', 'layering.html', 'guide.html'];
const files = [...pages, 'css/styles.css', 'js/data.js', 'js/inventory.js', 'js/theme.js', 'js/app.js', 'robots.txt', 'sitemap.xml'];
const fallbacks = ['default-bottle.svg', 'fresh-aquatic-blue.svg', 'niche-flacon-amber.svg', 'pp-extrait-gold.svg', 'pp-spray-black.svg'];
for (const name of fallbacks) files.push(`assets/bottles/${name}`);
const { FRAGRANCE_DATABASE } = require('../js/data.js');
const photos = new Map();
for (const { image } of FRAGRANCE_DATABASE) {
  if (preview) {
    const packshot = `assets/bottles/packshots/${path.parse(image).name}.webp`;
    photos.set(image, packshot);
    files.push(packshot);
  } else {
    files.push(image);
  }
}
// Resolve every input before touching generated output. Refuse links/junctions.
for (const file of files) {
  const source = path.join(root, file);
  if (!fs.statSync(source).isFile() || fs.realpathSync(source) !== source) throw new Error(`Unsafe or missing build input: ${file}`);
}
if (path.dirname(output) !== root || path.basename(output) !== outputName) throw new Error('Unsafe output path');
if (fs.existsSync(output) && fs.realpathSync(output) !== output) throw new Error('Output must not be a link/junction');
// Delete only the explicitly contained generated directory; source assets remain intact.
if (fs.existsSync(output)) { for (const entry of fs.readdirSync(output)) fs.rmSync(path.join(output, entry), { recursive: true, force: true }); } else { fs.mkdirSync(output, { recursive: true }); }
for (const file of files) {
  const destination = path.join(output, file);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  const source = path.join(root, file);
  if (preview && (pages.includes(file) || file === 'js/data.js')) {
    let markup = fs.readFileSync(source, 'utf8');
    for (const [original, packshot] of photos) {
      markup = markup.replaceAll(`"${original}"`, `"${packshot}"`);
    }
    fs.writeFileSync(destination, markup);
  } else {
    fs.copyFileSync(source, destination);
  }
}
console.log(`Built ${files.length} allowlisted files in ${outputName}/`);
