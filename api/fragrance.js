const { FRAGRANCE_DATABASE } = require('../js/data.js');

const gateway = 'https://ai-gateway.vercel.sh/v1';
const photoHost = 'https://upload.wikimedia.org/';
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
    headers: { 'User-Agent': 'ScentIndex/1.0 (https://github.com/passportpowell/fragrance-dashboard)' }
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

async function generate(key, { instructions, input, lookup }) {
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

function profileFrom(answer, sources) {
  const start = answer.indexOf('{');
  const end = answer.lastIndexOf('}');
  if (start < 0 || end < start) return null;
  let raw;
  try { raw = JSON.parse(answer.slice(start, end + 1)); } catch { return null; }
  if (!raw || raw.match !== true || !sources.length) return null;
  const profile = Object.fromEntries(
    ['name', 'brand', 'concentration', 'originalName', 'originalHouse', 'longevity', 'sillage'].map(field => [field, clean(raw[field])])
  );
  if (!profile.name || !profile.brand) return null;
  profile.description = clean(raw.description, 800);
  for (const field of ['top', 'heart', 'base', 'mainAccords', 'occasions']) profile[field] = list(raw[field]);
  return profile;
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
  const key = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN ||
    (process.env.VERCEL === '1' ? req.headers['x-vercel-oidc-token'] : null);
  if (!key) return send(503, { error: 'Online fragrance assistance is temporarily unavailable.' });
  const now = Date.now();
  for (const [ip, window] of agents) if (now >= window.until) agents.delete(ip);
  const ip = req.headers['x-vercel-forwarded-for'] || req.socket.remoteAddress;
  const window = agents.get(ip) || { count: 0, until: now + 60000 };
  if (window.count >= 8 || (!agents.has(ip) && agents.size >= 1000)) return send(429, { error: 'Please wait a minute before trying again.' });
  window.count++;
  agents.set(ip, window);

  try {
    if (lookup) {
      const result = await generate(key, {
        lookup, input: query,
        instructions: 'Find the exact commercial fragrance and concentration using official brand or reputable fragrance sources. Cite the pages using web search citation annotations. Return only one JSON object with keys match (boolean), name, brand, concentration, description, originalName, originalHouse, longevity, sillage (strings), and top, heart, base, mainAccords, occasions (arrays of strings). Set match false if the fragrance or variant is ambiguous or unverified. Use only supported notes and clone references, with empty fields for missing facts. Describe reported performance as such. Occasions may be suggestions and use these exact labels where appropriate: Gym, Running, Walking, Office / Work, Dates, Wedding, Parks, City Centre, Malls, Clubbing / Evening, Casual. Do not guess ratings, scores, or inventory. Keep citation markers outside the JSON object.'
      });
      const profile = profileFrom(result.answer, result.sources);
      if (!profile) return send(404, { error: 'No verified match. Try adding the brand and concentration, or enter the details by hand.' });
      const photo = await findPhoto(profile).catch(() => null);
      return send(200, { profile, photo, sources: result.sources.slice(0, 3) });
    }
    const history = Array.isArray(body.history) ? body.history.slice(-6).flatMap(turn =>
      ['user', 'assistant'].includes(turn?.role) && typeof turn.content === 'string'
        ? [{ role: turn.role, content: clean(turn.content, 900) }] : []) : [];
    const { answer } = await generate(key, {
      input: [...history, { role: 'user', content: query }],
      instructions: 'You are Scent Index’s fragrance assistant. Answer only fragrance, wear, collection and layering questions. Keep answers under 120 words, plain text, and distinguish suggestions from verified facts. Never imply you can access personal bottles or measurements. The published collection data is ' + JSON.stringify(guide)
    });
    return send(200, { answer });
  } catch (error) {
    console.warn('Fragrance assistant upstream:', error.message);
    return send(502, { error: 'Online fragrance assistance is temporarily unavailable. Try again shortly.' });
  }
};
