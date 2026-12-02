// Local preview server that mirrors vercel.json (clean URLs, redirects, security headers).
// Usage: node scripts/build.js --preview && node scripts/serve.js --preview [port] [host]
// Remote (Tailscale) access: tailscale serve --bg --https=<port> http://127.0.0.1:<port>
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const preview = args.includes('--preview');
const [portArg, hostArg] = args.filter(arg => arg !== '--preview');
const output = path.join(root, preview ? 'public-preview' : 'public');
const port = Number(portArg || process.env.PORT || 5173);
const host = hostArg || process.env.HOST || '127.0.0.1';
const config = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const headers = Object.fromEntries(config.headers[0].headers.map(h => [h.key, h.value]));
const redirects = new Map((config.redirects || []).map(r => [r.source, r]));
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
if (!fs.existsSync(path.join(output, 'index.html'))) {
  console.error(`${path.basename(output)}/ is empty. Run node scripts/build.js${preview ? ' --preview' : ''} first.`);
  process.exit(1);
}
const server = http.createServer((req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/api/fragrance') return void require('../api/fragrance.js')(req, res);
    let name = decodeURIComponent(url.pathname);
    const redirect = redirects.get(name);
    if (redirect) { res.writeHead(redirect.permanent ? 308 : 307, { ...headers, Location: redirect.destination }); res.end(); return; }
    if (name === '/') name = '/index.html';
    if (!path.extname(name)) name += '.html';
    const file = path.resolve(output, '.' + name);
    if (!file.startsWith(output + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
      res.writeHead(404, { ...headers, 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    const extra = preview ? { 'Cache-Control': 'private, no-cache' } : name.startsWith('/assets/') ? { 'Cache-Control': 'public, max-age=3600, must-revalidate' } : { 'Cache-Control': 'no-cache' };
    res.writeHead(200, { ...headers, ...extra, 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
    res.end(fs.readFileSync(file));
  } catch {
    res.writeHead(400, headers);
    res.end();
  }
});
server.listen(port, host, () => console.log(`Fragrance dashboard on http://${host}:${port}`));
