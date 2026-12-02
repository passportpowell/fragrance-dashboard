const { FRAGRANCE_DATABASE } = require('../js/data.js');

const gateway = 'https://ai-gateway.vercel.sh/v1';
const openRouter = 'https://openrouter.ai/api/v1/chat/completions';
const site = 'https://fragrance-dashboard.vercel.app';
const agent = 'ScentIndex/1.0 (https://github.com/passportpowell/fragrance-dashboard)';
const photoHost = 'https://upload.wikimedia.org/';
const MAX_PHOTO_BYTES = 3000000; // keeps the base64 response under Vercel's 4.5 MB body limit
const agents = new Map();
const guide = FRAGRANCE_DATABASE.map(({ name, brand, occasions, notes }) => ({
  name, brand, occasions, notes: Object.values(notes).flat().map(note => note.name)
}));
const clean = (value, max = 120) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const list = value => Array.isArray(value) ? value.slice(0, 12).map(item => clean(item).replace(/[,|\r\n]+/g, ' ').trim()).filter(Boolean) : [];
function httpsLink(value) {
  if (typeof value !== 'string' || value.length > 1200) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

async function findPhoto(profile) {
  const query = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrnamespace: '6', gsrlimit: '12',
    gsrsearch: `"${profile.name.replaceAll('"', '')}" perfume filetype:bitmap`,
    prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiurlwidth: '480'
  });
  const response = await fetch('https://commons.wikimedia.org/w/api.php?' + query, {
    signal: AbortSignal.timeout(4500),
    headers: { 'User-Agent': agent }
  });
  if (!response.ok) return null;
  const data = await response.json();
  const words = text => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();
  const variants = ['intense', 'absolu', 'elixir', 'sport', 'parfum', 'cologne', 'extreme', 'fraiche'];
  const identity = words(profile.name + ' ' + profile.concentration);
  for (const page of Object.values(data.query?.pages || {}).sort((a, b) => a.index - b.index)) {
    const file = page.imageinfo?.[0];
    const title = words(page.title.replace(/^File:/, '').replace(/\.[^.]+$/, ''));
    if (!(' ' + title + ' ').includes(' ' + words(profile.name) + ' ')) continue;
    if (!title.includes(words(profile.brand)) && words(profile.name).split(' ').length < 2) continue;
    if (variants.some(word => title.split(' ').includes(word) && !identity.split(' ').includes(word))) continue;
    if (!file?.thumburl?.startsWith(photoHost) || !/^image\/(jpeg|png|webp)$/.test(file.mime)) continue;
    const license = clean(file.extmetadata?.LicenseShortName?.value, 80);
    if (!/^(CC BY(?:-SA)? [\d.]+|CC0|Public domain)$/i.test(license)) continue;
    const artist = clean(file.extmetadata?.Artist?.value?.replace(/<[^>]+>/g, ''), 200);
    if (/^CC BY/i.test(license) && !artist) continue;
    return { url: file.thumburl, source: httpsLink(file.descriptionurl), credit: [artist, license].filter(Boolean).join(' · ') };
  }
  return null;
}

// Public https hosts only: no credentials, IP literals or local names.
function publicLink(value) {
  const link = httpsLink(value);
  if (!link) return '';
  const host = new URL(link).hostname;
  return /^(localhost|.*\.(local|internal|localhost))$/i.test(host) || /^[\d.]+$/.test(host) || host.includes(':') ? '' : link;
}

async function fetchImage(url) {
  const link = publicLink(url);
  if (!link) return null;
  const response = await fetch(link, {
    signal: AbortSignal.timeout(6000),
    headers: { 'User-Agent': agent, Accept: 'image/webp,image/jpeg,image/png' }
  });
  if (!response.ok || !publicLink(response.url)) return null;
  const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (!/^image\/(jpeg|png|webp)$/.test(type) || Number(response.headers.get('content-length')) > MAX_PHOTO_BYTES) return null;
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 4000 || bytes.length > MAX_PHOTO_BYTES) return null;
  const host = new URL(link).hostname.replace(/^www\./, '');
  return { data: `data:${type};base64,${bytes.toString('base64')}`, source: link, credit: `Product photo from ${host}` };
}

// The og:image of a cited product page is usually the brand's or retailer's bottle shot.
async function pageImage(url) {
  const link = publicLink(url);
  if (!link) return '';
  const response = await fetch(link, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': agent, Accept: 'text/html' } });
  if (!response.ok || !/text\/html/i.test(response.headers.get('content-type') || '')) return '';
  const html = (await response.text()).slice(0, 600000);
  const tag = html.match(/<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image)["'][^>]*>/i)?.[0] || '';
  const content = tag.match(/content=["']([^"']+)["']/i)?.[1]?.replace(/&amp;/g, '&');
  try { return content ? new URL(content, link).href : ''; } catch { return ''; }
}

async function findProductPhoto(candidate, sources) {
  const tried = new Set();
  const attempt = async url => {
    if (!url || tried.has(url)) return null;
    tried.add(url);
    return fetchImage(url).catch(() => null);
  };
  const direct = await attempt(candidate);
  if (direct) return direct;
  for (const source of sources.slice(0, 3)) {
    const photo = await attempt(await pageImage(source).catch(() => ''));
    if (photo) return { ...photo, source };
  }
  return null;
}

async function generateOpenRouter(key, { instructions, input, lookup }) {
  const messages = [{ role: 'system', content: instructions }, ...(Array.isArray(input) ? input : [{ role: 'user', content: input }])];
  const response = await fetch(openRouter, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'HTTP-Referer': site, 'X-Title': 'Fragrance Dashboard' },
    signal: AbortSignal.timeout(lookup ? 26000 : 20000),
    body: JSON.stringify({
      model: process.env.FRAGRANCE_AI_MODEL || 'openai/gpt-4o-mini',
      messages, max_tokens: lookup ? 1500 : 600,
      ...(lookup ? { plugins: [{ id: 'web', max_results: 5 }] } : {})
    })
  });
  if (!response.ok) throw new Error(`OpenRouter status ${response.status}`);
  const message = (await response.json()).choices?.[0]?.message || {};
  const answer = (typeof message.content === 'string' ? message.content : '').trim();
  if (!answer) throw new Error('Empty OpenRouter response');
  const sources = [...new Set((message.annotations || []).map(a => httpsLink(a.url_citation?.url)).filter(Boolean))];
  return { answer, sources };
}

// OpenRouter is preferred: it needs only an API key. Vercel AI Gateway remains a fallback
// and requires a card on the Vercel account before it serves requests.
function generate(provider, request) {
  return provider.kind === 'openrouter' ? generateOpenRouter(provider.key, request) : generateGateway(provider.key, request);
}

async function generateGateway(key, { instructions, input, lookup }) {
  const response = await fetch(gateway + '/responses', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(24000),
    body: JSON.stringify({
      model: process.env.FRAGRANCE_AI_MODEL || 'openai/gpt-5-mini',
      instructions, input, store: false, max_output_tokens: lookup ? 1500 : 700,
      reasoning: { effort: 'low' },
      ...(lookup ? { tools: [{ type: 'web_search', search_context_size: 'low' }], tool_choice: 'required', max_tool_calls: 2 } : {})
    })
  });
  if (!response.ok) throw new Error(`Gateway status ${response.status}`);
  const payload = await response.json();
  const parts = (payload.output || []).flatMap(item => item.type === 'message' ? item.content || [] : []);
  const answer = parts.map(part => part.text || '').join('').trim();
  if (!answer) throw new Error('Empty gateway response');
  const sources = [...new Set(parts.flatMap(part => (part.annotations || []).map(a => httpsLink(a.url))).filter(Boolean))];
  return { answer, sources };
}

const OCCASIONS = ['Gym', 'Running', 'Walking', 'Office / Work', 'Dates', 'Wedding', 'Parks', 'City Centre', 'Malls', 'Clubbing / Evening', 'Casual'];
const OCCASION_HINTS = [[/gym|workout|sport/, 'Gym'], [/run/, 'Running'], [/walk/, 'Walking'], [/office|work|business/, 'Office / Work'],
  [/date|romantic/, 'Dates'], [/wedding|formal/, 'Wedding'], [/park|outdoor/, 'Parks'], [/city/, 'City Centre'], [/mall|shopping/, 'Malls'],
  [/club|night|evening|party/, 'Clubbing / Evening'], [/casual|everyday|daily/, 'Casual']];
function occasionLabel(value) {
  const text = value.toLowerCase();
  return OCCASIONS.find(label => label.toLowerCase() === text) || OCCASION_HINTS.find(([pattern]) => pattern.test(text))?.[1] || '';
}

function jsonFrom(answer) {
  const start = answer.indexOf('{');
  const end = answer.lastIndexOf('}');
  if (start < 0 || end < start) return null;
  try { return JSON.parse(answer.slice(start, end + 1)); } catch { return null; }
}

// A brand-only or ambiguous query returns real fragrances to choose from instead of a profile.
function candidatesFrom(raw) {
  if (!Array.isArray(raw?.candidates)) return [];
  const seen = new Set();
  return raw.candidates.slice(0, 12).map(item => ({
    name: clean(item?.name), brand: clean(item?.brand), concentration: clean(item?.concentration)
  })).filter(item => {
    const key = `${item.brand}|${item.name}|${item.concentration}`.toLowerCase();
    if (!item.name || !item.brand || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function profileFrom(answer, sources) {
  const raw = jsonFrom(answer);
  if (!raw || raw.match !== true || !sources.length) return null;
  const profile = Object.fromEntries(
    ['name', 'brand', 'concentration', 'originalName', 'originalHouse', 'longevity', 'sillage'].map(field => [field, clean(raw[field])])
  );
  if (!profile.name || !profile.brand) return null;
  profile.description = clean(raw.description, 800);
  for (const field of ['top', 'heart', 'base', 'mainAccords', 'occasions']) profile[field] = list(raw[field]);
  profile.occasions = [...new Set(profile.occasions.map(occasionLabel).filter(Boolean))];
  // A fragrance is not a clone of itself.
  const same = (a, b) => a.toLowerCase().replace(/[^a-z0-9]/g, '') === b.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (profile.originalName && (same(profile.originalName, profile.name) || (profile.originalHouse && same(profile.originalHouse, profile.brand)))) {
    profile.originalName = profile.originalHouse = '';
  }
  return { profile, image: publicLink(raw.image) };
}

module.exports = async function handler(req, res) {
  const send = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'POST') return send(405, { error: 'Use POST.' });
  if ((req.headers.origin && req.headers.origin !== `https://${req.headers.host}` && req.headers.origin !== `http://${req.headers.host}`) ||
      req.headers['sec-fetch-site'] === 'cross-site') return send(403, { error: 'Open the assistant from the dashboard.' });
  let body;
  try {
    let raw = req.body;
    if (raw == null) {
      raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 18000) return send(413, { error: 'Request is too long.' });
      }
    }
    if (typeof raw === 'string') {
      if (raw.length > 18000) return send(413, { error: 'Request is too long.' });
      raw = JSON.parse(raw);
    }
    body = raw;
  } catch { return send(400, { error: 'Invalid request.' }); }
  const lookup = body?.action === 'lookup';
  if (!lookup && body?.action !== 'chat') return send(400, { error: 'Choose a supported action.' });
  const query = clean(body.query, lookup ? 160 : 500);
  if (!query) return send(400, { error: 'Enter a fragrance or question.' });
  const gatewayKey = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN ||
    (process.env.VERCEL === '1' ? req.headers['x-vercel-oidc-token'] : null);
  const provider = process.env.OPENROUTER_API_KEY ? { kind: 'openrouter', key: process.env.OPENROUTER_API_KEY }
    : gatewayKey ? { kind: 'gateway', key: gatewayKey } : null;
  if (!provider) return send(503, { error: 'Online fragrance assistance is temporarily unavailable.' });
  const now = Date.now();
  for (const [ip, window] of agents) if (now >= window.until) agents.delete(ip);
  const ip = req.headers['x-vercel-forwarded-for'] || req.socket.remoteAddress;
  const window = agents.get(ip) || { count: 0, until: now + 60000 };
  if (window.count >= 8 || (!agents.has(ip) && agents.size >= 1000)) return send(429, { error: 'Please wait a minute before trying again.' });
  window.count++;
  agents.set(ip, window);

  try {
    if (lookup) {
      const started = Date.now();
      const request = {
        lookup, input: query,
        instructions: 'Find the exact commercial fragrance and concentration using official brand or reputable fragrance sources. Cite the pages using web search citation annotations. Return only one JSON object with keys match (boolean), name, brand, concentration, description, originalName, originalHouse, longevity, sillage, image (strings), and top, heart, base, mainAccords, occasions (arrays of strings). image is a direct https URL of a JPEG, PNG or WebP product photo of this exact bottle from the official brand or a retailer page you cited, or empty if you did not see one. If the request names only a brand or house, or could mean several fragrances or concentrations, set match false and add candidates: an array of up to 12 objects with name, brand and concentration for fragrances that fit the request, best-known first. Only list fragrances that appear in the pages you cite and that the named brand really makes; never list a fragrance from another house under it. Otherwise set match false if the fragrance or variant is unverified. Use only supported notes, with empty fields for missing facts. Fill originalName and originalHouse only when sources describe this fragrance as a clone, dupe or inspired-by version of a fragrance from another house; otherwise leave both empty. Describe reported performance as such. Occasions may be suggestions and use these exact labels where appropriate: Gym, Running, Walking, Office / Work, Dates, Wedding, Parks, City Centre, Malls, Clubbing / Evening, Casual. Do not guess ratings, scores, or inventory. Keep citation markers outside the JSON object.'
      };
      let result = await generate(provider, request);
      // Web-search answers vary; retry once when neither a profile nor a list came back and time allows.
      if (!profileFrom(result.answer, result.sources) && !candidatesFrom(jsonFrom(result.answer)).length && Date.now() - started < 15000) {
        result = await generate(provider, request).catch(() => result);
      }
      const found = profileFrom(result.answer, result.sources);
      if (!found) {
        const candidates = candidatesFrom(jsonFrom(result.answer));
        if (candidates.length) return send(200, { candidates, sources: result.sources.slice(0, 3) });
        return send(404, { error: 'No verified match. Try adding the brand and concentration, or enter the details by hand.' });
      }
      const { profile } = found;
      // Bound photo search so the whole lookup stays inside the function's time limit.
      const timeout = new Promise(resolve => setTimeout(resolve, 12000, null));
      const photo = await Promise.race([findProductPhoto(found.image, result.sources), timeout]).catch(() => null) ||
        await findPhoto(profile).catch(() => null);
      return send(200, { profile, photo, sources: result.sources.slice(0, 3) });
    }
    const history = Array.isArray(body.history) ? body.history.slice(-6).flatMap(turn =>
      ['user', 'assistant'].includes(turn?.role) && typeof turn.content === 'string'
        ? [{ role: turn.role, content: clean(turn.content, 900) }] : []) : [];
    const { answer } = await generate(provider, {
      input: [...history, { role: 'user', content: query }],
      instructions: 'You are Scent Index’s fragrance assistant. Answer only fragrance, wear, collection and layering questions. Keep answers under 120 words, plain text, and distinguish suggestions from verified facts. Never imply you can access personal bottles or measurements. The published collection data is ' + JSON.stringify(guide)
    });
    // The chat window shows plain text, so drop markdown emphasis and heading marks.
    return send(200, { answer: answer.replace(/(\*\*|__)(.+?)\1/g, '$2').replace(/^#{1,6}\s+/gm, '').replace(/^\s*[*-]\s+/gm, '• ') });
  } catch (error) {
    console.warn('Fragrance assistant upstream:', error.message);
    return send(502, { error: 'Online fragrance assistance is temporarily unavailable. Try again shortly.' });
  }
};
