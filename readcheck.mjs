// can-ai-read-your-website · readcheck.mjs
// What an AI assistant that runs no JavaScript sees on a website's home page: the words in the HTML, robots.txt for the
// AI crawlers, noindex, HTTPS, title and description, structured data, and the contact links a visitor taps.
// The same module runs the free web tool at https://fairhewn.com/tools/can-chatgpt-read-your-website/ (on Cloudflare)
// and the sweep behind https://fairhewn.com/research/uae-interior-websites-2026/ (in Node). Plain fetch and regular
// expressions only, no dependencies. The premise: ChatGPT's, Claude's and Perplexity's crawlers don't render JavaScript
// (Vercel, "The rise of the AI crawler", 17 Dec 2024); OpenAI's search crawler is OAI-SearchBot.
// Made by Fairhewn Web Design (https://fairhewn.com), Dubai. MIT licence.

export const UA = 'Mozilla/5.0 (compatible; FairhewnCheck/1.0; +https://fairhewn.com/tools/can-chatgpt-read-your-website/)';
// Claude-SearchBot and Claude-User are the crawlers behind Claude's answers; ClaudeBot collects training data (Anthropic's
// crawler docs; added Fri 4 Dec 2026)
export const BOTS = ['OAI-SearchBot', 'GPTBot', 'Claude-SearchBot', 'Claude-User', 'ClaudeBot', 'PerplexityBot'];
const MAX_BYTES = 2_500_000; // the study's limit; the live tool passes a smaller one (Cloudflare's CPU budget)

/** A public website address from what someone typed, or an error code. No IPs, no local names, http(s) only. */
export function normalize(input) {
  let s = String(input || '').trim();
  if (!s) return { error: 'empty' };
  if (s.length > 300) return { error: 'invalid' };
  if (!/^https?:\/\//i.test(s)) s = 'https://' + s.replace(/^\/+/, '');
  let u;
  try { u = new URL(s); } catch { return { error: 'invalid' }; }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password) return { error: 'invalid' };
  const h = u.hostname.toLowerCase().replace(/\.$/, '');
  if (!h.includes('.') || /^[\d.]+$/.test(h) || h.includes(':') || /(^|\.)(localhost|local|internal|lan|home|test|invalid|example)$/.test(h)) return { error: 'invalid' };
  if (u.port && !['80', '443'].includes(u.port)) return { error: 'invalid' };
  u.hash = '';
  return { url: u.toString(), host: h };
}

async function readCapped(res, cap = MAX_BYTES) {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks = []; let n = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); n += value.byteLength;
    if (n > cap) { try { await reader.cancel(); } catch {} break; }
  }
  const all = new Uint8Array(Math.min(n, cap + 65536)); let o = 0;
  for (const c of chunks) { const k = Math.min(c.byteLength, all.length - o); all.set(c.subarray(0, k), o); o += k; if (o >= all.length) break; }
  return new TextDecoder('utf-8', { fatal: false }).decode(all.subarray(0, o));
}

async function get(url, { fetchImpl, timeoutMs, ua, manual = false }) {
  return fetchImpl(url, {
    redirect: manual ? 'manual' : 'follow',
    headers: { 'User-Agent': ua, Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5', 'Accept-Language': 'en,ar;q=0.8' },
    signal: AbortSignal.timeout(timeoutMs),
  });
}

const decode = (s) => s.replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');

/** The words a reader without JavaScript gets from the HTML: no scripts, styles, templates or drawings; <noscript> kept. */
export function visibleText(html) {
  let b = html;
  const body = b.search(/<body[\s>]/i);
  if (body >= 0) b = b.slice(body);
  b = b.replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|template|svg|iframe|object|canvas)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return decode(b).replace(/\s+/g, ' ').trim();
}

/** robots.txt: is the site root open to this crawler? true · false · null (no robots.txt or no rule). */
export function robotsAllows(txt, bot) {
  if (!txt) return null;
  const groups = []; let cur = null, lastWasAgent = false;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') {
      if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); }
      cur.agents.push(v.toLowerCase()); lastWasAgent = true;
    } else if (cur && (k === 'allow' || k === 'disallow')) { cur.rules.push({ allow: k === 'allow', path: v }); lastWasAgent = false; }
    else lastWasAgent = false;
  }
  const b = bot.toLowerCase();
  const g = groups.find((x) => x.agents.includes(b)) || groups.find((x) => x.agents.includes('*'));
  if (!g) return null;
  // the longest rule matching "/" decides; an empty Disallow allows everything
  let best = null;
  for (const r of g.rules) {
    if (r.path === '' ) { if (!r.allow && !best) best = { allow: true, len: 0 }; continue; }
    if ('/'.startsWith(r.path.replace(/\*$/, '')) || r.path === '/*') {
      const len = r.path.length;
      if (!best || len > best.len || (len === best.len && r.allow)) best = { allow: r.allow, len };
    }
  }
  return best ? best.allow : true;
}

/** Everything the check reads from one page's HTML. */
export function analyze(html, finalUrl) {
  const head = (html.match(/<head[\s>][\s\S]*?<\/head>/i) || [html.slice(0, 20000)])[0];
  const text = visibleText(html);
  const words = text ? text.split(' ').filter((w) => /[\p{L}\p{N}]/u.test(w)).length : 0;
  const arabicChars = (text.match(/[؀-ۿ]/g) || []).length;
  const attr = (re) => (html.match(re) || [])[1];
  const lang = (attr(/<html[^>]*\blang=["']?([A-Za-z-]+)/i) || '').toLowerCase();
  const title = decode((head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').replace(/\s+/g, ' ').trim();
  const description = decode((head.match(/<meta[^>]+name=["']description["'][^>]*content=["']([^"']*)["']/i) || head.match(/<meta[^>]+content=["']([^"']*)["'][^>]*name=["']description["']/i) || [])[1] || '').trim();
  const hrefs = [...html.matchAll(/\bhref\s*=\s*["']([^"']+)["']/gi)].map((m) => decode(m[1]));
  const has = (re) => hrefs.some((h) => re.test(h));
  // an Arabic version a reader can follow: hreflang, an /ar path (/ar/, /ar-ae/, /ar_AE), ?lang=ar, an ar. subdomain, or a
  // link whose words are «عربي», «العربية» or "Arabic" (widened Mon 30 Nov after the study's first pass missed these forms)
  const arabicLinked = /hreflang=["']ar/i.test(html)
    || has(/^(https?:\/\/[^/]+)?\/ar([-_][a-z]{2})?(\/|$|\?|#)/i) || has(/[?&](lang|language|locale|lng)=ar(?![a-z])/i) || has(/^https?:\/\/ar\./i)
    || /<a(?:\s[^>]*)?>\s*(?:<[^>]+>\s*)*(?:عربي|العربية|arabic)\s*(?:<[^>]+>\s*)*<\/a>/i.test(html);
  const types = [];
  for (const m of html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      const walk = (o) => { if (Array.isArray(o)) return o.forEach(walk); if (o && typeof o === 'object') { if (o['@type']) types.push(...[o['@type']].flat()); Object.values(o).forEach(walk); } };
      walk(JSON.parse(m[1].trim()));
    } catch { /* a block that doesn't parse counts for nothing */ }
  }
  const scripts = (html.match(/<script\b/gi) || []).length;
  const shell = words < 80 && (scripts >= 3 || /id=["'](root|app|__next|__nuxt|svelte)["']/i.test(html));
  const business = types.some((t) => /LocalBusiness|Organization|ProfessionalService|HomeAndConstructionBusiness|GeneralContractor|InteriorDesign|Corporation|Store/i.test(String(t)));
  return {
    finalUrl,
    https: finalUrl.startsWith('https://'),
    title, description, lang,
    words, arabicChars,
    arabic: arabicChars >= 40 || lang.startsWith('ar') ? 'page' : arabicLinked ? 'linked' : 'none',
    whatsapp: has(/^(https?:\/\/)?(wa\.me|api\.whatsapp\.com|web\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com\/send)|^whatsapp:/i),
    phone: has(/^tel:/i),
    email: has(/^mailto:/i),
    maps: has(/(google\.[a-z.]+\/maps|maps\.google\.|goo\.gl\/maps|maps\.app\.goo\.gl|g\.page\/|business\.site|g\.co\/kgs)/i),
    schema: types.length > 0, business, types: [...new Set(types.map(String))].slice(0, 12),
    noindex: /<meta[^>]+name=["'](robots|googlebot)["'][^>]*content=["'][^"']*noindex/i.test(head),
    viewport: /<meta[^>]+name=["']viewport["']/i.test(head),
    scripts, shell,
  };
}

/** Reads a site's home page the way a crawler without JavaScript does, plus its robots.txt and its http → https. */
export async function readSite(input, { fetchImpl = fetch, timeoutMs = 9000, ua = UA, maxBytes = MAX_BYTES, skipHttpProbe = () => false } = {}) {
  const t0 = Date.now();
  const n = normalize(input);
  if (n.error) return { ok: false, error: n.error };
  const opt = { fetchImpl, timeoutMs, ua };
  let res;
  try { res = await get(n.url, opt); }
  catch (e) {
    // https failed outright: try plain http before giving up (some small sites still have no certificate)
    if (n.url.startsWith('https://')) {
      try { res = await get(n.url.replace(/^https:/, 'http:'), opt); } catch { return { ok: false, error: 'unreachable', host: n.host, ms: Date.now() - t0 }; }
    } else return { ok: false, error: 'unreachable', host: n.host, ms: Date.now() - t0 };
  }
  const finalUrl = res.url || n.url;
  const status = res.status;
  const ctype = res.headers.get('content-type') || '';
  const xrobots = res.headers.get('x-robots-tag') || '';
  if (status >= 400) return { ok: false, error: status === 403 || status === 429 || status === 503 ? 'refused' : 'status', status, host: n.host, finalUrl, ms: Date.now() - t0 };
  if (ctype && !/html|xml|text\/plain/i.test(ctype)) return { ok: false, error: 'not-html', status, host: n.host, finalUrl, ms: Date.now() - t0 };
  const html = await readCapped(res, maxBytes);
  const a = analyze(html, finalUrl);
  if (/noindex/i.test(xrobots)) a.noindex = true;
  const origin = new URL(finalUrl).origin;
  // robots.txt and http → https, side by side
  const [robots, httpToHttps] = await Promise.all([
    get(origin + '/robots.txt', opt).then(async (r) => (r.ok && /text|plain|octet/i.test(r.headers.get('content-type') || 'text') ? (await readCapped(r)).slice(0, 200000) : '')).catch(() => ''),
    a.https && !skipHttpProbe(new URL(finalUrl).hostname) ? get('http://' + new URL(finalUrl).host + '/', { ...opt, manual: true })
      .then((r) => { const loc = r.headers.get('location') || ''; return r.status >= 300 && r.status < 400 ? /^https:/i.test(loc) : r.url ? r.url.startsWith('https:') : null; })
      .catch(() => null) : Promise.resolve(a.https ? null : false),
  ]);
  const bots = Object.fromEntries(BOTS.map((b) => [b, robotsAllows(robots, b)]));
  const verdict = a.noindex || bots['OAI-SearchBot'] === false ? 'blocked' : a.words >= 250 ? 'readable' : a.words >= 80 ? 'partly' : 'unreadable';
  return { ok: true, host: n.host, url: n.url, status, ...a, httpToHttps, robots: !!robots, bots, verdict, ms: Date.now() - t0 };
}

/** The checks, in the order the page lists them: [key, pass | warn | fail]. 11 in all; the score counts the passes. */
export function grade(r) {
  if (!r || !r.ok) return { checks: [], score: 0, of: 11 };
  const c = [
    ['words', r.words >= 250 ? 'pass' : r.words >= 80 ? 'warn' : 'fail'],
    ['crawlers', r.bots['OAI-SearchBot'] === false ? 'fail' : (r.bots['Claude-SearchBot'] === false || r.bots['Claude-User'] === false || r.bots.ClaudeBot === false || r.bots.PerplexityBot === false) ? 'warn' : 'pass'],
    ['index', r.noindex ? 'fail' : 'pass'],
    ['https', r.https && r.httpToHttps !== false ? 'pass' : r.https ? 'warn' : 'fail'],
    ['title', r.title && r.description ? 'pass' : r.title || r.description ? 'warn' : 'fail'],
    ['arabic', r.arabic === 'page' ? 'pass' : r.arabic === 'linked' ? 'warn' : 'fail'],
    ['whatsapp', r.whatsapp ? 'pass' : 'fail'],
    ['phone', r.phone ? 'pass' : 'fail'],
    ['maps', r.maps ? 'pass' : 'fail'],
    ['schema', r.business ? 'pass' : r.schema ? 'warn' : 'fail'],
    ['phonefit', r.viewport ? 'pass' : 'fail'],
  ];
  return { checks: c, score: c.filter(([, s]) => s === 'pass').length, of: c.length };
}
