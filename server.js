'use strict';
/* AI Chart Scanner server. Zero dependencies (Node >= 18).
 * - API keys live ONLY here (data/config.json or environment variables) and are never sent to browsers.
 * - Admin area is password protected. Users only see the scanner + signal board.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { TIMEFRAMES, MARKETS, STRATEGIES, LANGUAGES } = require('./strategies');

const ROOT = __dirname;
const PUB = path.join(ROOT, 'public');

// ---- tiny .env loader (optional) ----
try {
  const envFile = path.join(ROOT, '.env');
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
} catch (e) { /* ignore */ }

const PORT = parseInt(process.env.PORT, 10) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const DATA = process.env.DATA_DIR || path.join(ROOT, 'data');
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
fs.mkdirSync(DATA, { recursive: true });

// ---------- storage helpers ----------
function readJSON(file, def) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return def; }
}
function writeJSON(file, obj, mode) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), { mode: mode || 0o644 });
  fs.renameSync(tmp, file);
}
const F_CONFIG = path.join(DATA, 'config.json');
const F_ADMIN = path.join(DATA, 'admin.json');
const F_SIGNALS = path.join(DATA, 'signals.json');
const F_SECRET = path.join(DATA, 'secret.key');

const ENV_KEYS = { openrouter: 'OPENROUTER_API_KEY', gemini: 'GEMINI_API_KEY', anthropic: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY' };
const PROVIDERS = Object.keys(ENV_KEYS);

const DEFAULT_CONFIG = {
  appName: 'AI Chart Scanner',
  keys: { openrouter: '', gemini: '', anthropic: '', openai: '' },
  openaiBaseUrl: 'https://api.openai.com/v1',
  // Ordered fallback chain. Model names change often: edit them in the Admin page.
  models: [
    { provider: 'gemini', model: 'gemini-flash-latest', tier: 'free', enabled: true },
    { provider: 'openrouter', model: 'google/gemma-4-31b-it:free', tier: 'free', enabled: true },
    { provider: 'openrouter', model: 'qwen/qwen3.8-27b:free', tier: 'free', enabled: true },
    { provider: 'anthropic', model: 'claude-sonnet-5-5', tier: 'paid', enabled: true },
    { provider: 'openai', model: 'gpt-4o', tier: 'paid', enabled: true },
  ],
  requireAccessCode: false,
  accessCodes: [], // [{code, tier:'free'|'paid', label}]
  rateLimitPerHour: 20,
};

let cfg = Object.assign({}, DEFAULT_CONFIG, readJSON(F_CONFIG, {}));
cfg.keys = Object.assign({}, DEFAULT_CONFIG.keys, cfg.keys || {});
function saveConfig() { writeJSON(F_CONFIG, cfg, 0o600); }
if (!fs.existsSync(F_CONFIG)) saveConfig();
function getKey(p) { return (cfg.keys[p] || process.env[ENV_KEYS[p]] || '').trim(); }

let SECRET = '';
try { SECRET = fs.readFileSync(F_SECRET, 'utf8').trim(); } catch (e) { /* create */ }
if (!SECRET) { SECRET = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(F_SECRET, SECRET, { mode: 0o600 }); }

// ---------- admin password ----------
function hashPw(pw, salt) { return crypto.scryptSync(pw, salt, 64).toString('hex'); }
function setAdminPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  writeJSON(F_ADMIN, { salt, hash: hashPw(pw, salt) }, 0o600);
}
function checkAdminPassword(pw) {
  const a = readJSON(F_ADMIN, null);
  if (!a) return false;
  const h = Buffer.from(hashPw(String(pw), a.salt), 'hex');
  return crypto.timingSafeEqual(h, Buffer.from(a.hash, 'hex'));
}
const adminConfigured = () => fs.existsSync(F_ADMIN);
let SETUP_CODE = '';
if (!adminConfigured()) {
  if (process.env.ADMIN_PASSWORD) { setAdminPassword(process.env.ADMIN_PASSWORD); }
  else { SETUP_CODE = crypto.randomBytes(4).toString('hex'); }
}

// ---------- sessions (signed cookie) ----------
function sign(s) { return crypto.createHmac('sha256', SECRET).update(s).digest('base64url'); }
function makeSession() {
  const p = Buffer.from(JSON.stringify({ exp: Date.now() + 7 * 864e5 })).toString('base64url');
  return p + '.' + sign(p);
}
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(c => { const i = c.indexOf('='); if (i > 0) out[c.slice(0, i).trim()] = decodeURIComponent(c.slice(i + 1).trim()); });
  return out;
}
function isAdmin(req) {
  const c = parseCookies(req).sid;
  if (!c) return false;
  const [p, s] = c.split('.');
  if (!p || !s || sign(p) !== s) return false;
  try { return JSON.parse(Buffer.from(p, 'base64url').toString()).exp > Date.now(); } catch (e) { return false; }
}

// ---------- rate limiting ----------
const hits = new Map();
function clientIP(req) {
  if (TRUST_PROXY && req.headers['x-forwarded-for']) return String(req.headers['x-forwarded-for']).split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}
function rateOK(bucket, ip, max, windowMs) {
  const k = bucket + ':' + ip, now = Date.now();
  const arr = (hits.get(k) || []).filter(t => now - t < windowMs);
  if (arr.length >= max) { hits.set(k, arr); return false; }
  arr.push(now); hits.set(k, arr); return true;
}
setInterval(() => { const now = Date.now(); for (const [k, v] of hits) { if (!v.some(t => now - t < 36e5)) hits.delete(k); } }, 6e5).unref();

// ---------- http helpers ----------
function send(res, status, obj, extra) {
  const body = JSON.stringify(obj);
  res.writeHead(status, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, extra || {}));
  res.end(body);
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > limit) { reject(Object.assign(new Error('Request too large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => { try { const s = Buffer.concat(chunks).toString('utf8'); resolve(s ? JSON.parse(s) : {}); } catch (e) { reject(Object.assign(new Error('Invalid JSON'), { status: 400 })); } });
    req.on('error', reject);
  });
}
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const SEC_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'",
};
function serveStatic(req, res, pathname) {
  let rel = pathname === '/' ? '/index.html' : pathname;
  const file = path.normalize(path.join(PUB, rel));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403); return res.end('Forbidden'); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404, SEC_HEADERS); return res.end('Not found'); }
    res.writeHead(200, Object.assign({ 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }, SEC_HEADERS));
    res.end(buf);
  });
}

// ---------- access tier ----------
function resolveTier(req) {
  const code = String(req.headers['x-access-code'] || '').trim();
  if (code) {
    const hit = cfg.accessCodes.find(c => c.code && c.code === code);
    if (hit) return hit.tier === 'paid' ? 'paid' : 'free';
  }
  if (cfg.requireAccessCode) return null; // not allowed
  return 'free';
}

// ---------- prompt ----------
function buildPrompt(o) {
  const sel = STRATEGIES.filter(s => o.strategies.includes(s.id));
  const lang = (LANGUAGES.find(l => l[0] === o.lang) || LANGUAGES[0])[1];
  const mk = (MARKETS.find(m => m.id === o.market) || {}).name || 'unknown';
  const tfGuide = {
    '1m': 'scalping: tight stops, targets typically a few times the stop distance within minutes',
    '5m': 'scalping/intraday: tight stops, targets within the hour or two',
    '15m': 'intraday: moderate stops, targets within the session',
    '30m': 'intraday/swing: moderate stops, targets within a day',
    '1h': 'swing: wider stops, targets over a day or more',
    '4h': 'swing/position: wide stops, targets over several days',
  }[o.timeframe] || 'unknown timeframe: size stops from visible structure';
  return `You are a senior technical analyst and risk manager. Analyze the attached trading chart screenshot.

Context: market=${mk}; symbol=${o.symbol || 'unknown'}; timeframe=${o.timeframe || 'unknown'} (${tfGuide}). Trader notes: ${o.notes || 'none'}.

Strategies to check (id: name):
${sel.map(s => `- ${s.id}: ${s.name}`).join('\n') || '- none selected'}
${o.extra ? 'You may also use any other well-known strategy that clearly fits (use id "other" for those).' : 'Do not use strategies outside the list above.'}

Think step by step BEFORE deciding: (1) read the price axis and the visible timeframe, (2) trend and market structure, (3) key levels, liquidity pools and zones, (4) which listed strategies are really present and how much they agree (confluence), (5) where the idea is invalid, (6) targets from real structure/liquidity, (7) is a trade worth taking, or should the trader wait. Put short versions of these steps in "reasoning_steps".

Rules:
- Read price levels ONLY from the price axis or visible labels. Do not invent precise numbers you cannot read; if you must interpolate between axis labels, say so in "level_confidence".
- Only report patterns that are actually visible. If nothing is clear or the risk/reward is poor, set bias to "wait".
- One primary trade plan: entry, stop_loss, tp1, tp2, tp3, tp4 (progressively further). Long: stop_loss < entry < tp1 <= tp2 <= tp3 <= tp4. Short: the reverse.
- The stop loss goes beyond the invalidation point (structure / pattern boundary / swept liquidity), not an arbitrary distance.
- "primary_strategy_id" must be one id from the list above (or "other").
- Write every text value in ${lang}. Keep JSON keys and the enum values (long/short/wait, forming/confirmed/failed, market/limit/breakout/retest) in English.
- Confidence values are integers 0-100. Be honest about uncertainty.

Respond with ONLY valid JSON, no markdown, in exactly this shape:
{
 "reasoning_steps": ["..."],
 "market_summary": "2-3 sentences",
 "patterns": [{"name":"","strategy_id":"","confidence":0,"status":"forming|confirmed|failed","explanation":""}],
 "strategies": [{"name":"","strategy_id":"","confidence":0,"explanation":""}],
 "key_levels": [{"label":"support|resistance|order block|FVG|liquidity|other","price":0}],
 "bias": "long|short|wait",
 "primary_strategy_id": "",
 "confidence": 0,
 "trade_plan": {"entry":0,"stop_loss":0,"tp1":0,"tp2":0,"tp3":0,"tp4":0,"entry_type":"market|limit|breakout|retest","trigger":"","invalidation":""},
 "level_confidence": "high|medium|low + short note",
 "risks": ["..."]
}
If bias is "wait", set every trade_plan number to null.`;
}

// ---------- providers ----------
function scrub(msg) {
  let s = String(msg || '');
  for (const p of PROVIDERS) { const k = getKey(p); if (k && k.length > 6) s = s.split(k).join('***'); }
  return s.slice(0, 300);
}
async function postJSON(url, headers, body, timeoutMs) {
  const r = await fetch(url, { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, headers), body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs || 90000) });
  const text = await r.text();
  let j; try { j = JSON.parse(text); } catch (e) { j = null; }
  if (!r.ok) {
    const m = (j && (j.error && (j.error.message || j.error) || j.message)) || text.slice(0, 200);
    throw new Error(`HTTP ${r.status}: ${typeof m === 'string' ? m : JSON.stringify(m)}`);
  }
  if (!j) throw new Error('Provider returned non-JSON');
  return j;
}
// image: {mime, b64} or null
async function callProvider(entry, prompt, image) {
  const key = getKey(entry.provider);
  if (!key) throw new Error('No API key set for ' + entry.provider);
  const model = entry.model;
  const p = entry.provider;
  if (p === 'anthropic') {
    const content = [];
    if (image) content.push({ type: 'image', source: { type: 'base64', media_type: image.mime, data: image.b64 } });
    content.push({ type: 'text', text: prompt });
    const j = await postJSON('https://api.anthropic.com/v1/messages', { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, { model, max_tokens: 4000, messages: [{ role: 'user', content }] });
    return (j.content || []).map(c => c.text || '').join('');
  }
  if (p === 'gemini') {
    const parts = [{ text: prompt }];
    if (image) parts.push({ inline_data: { mime_type: image.mime, data: image.b64 } });
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const j = await postJSON(url, { 'x-goog-api-key': key }, { contents: [{ role: 'user', parts }], generationConfig: { maxOutputTokens: 6000, temperature: 0.2 } });
    const c = j.candidates && j.candidates[0];
    const t = c && c.content && c.content.parts ? c.content.parts.map(x => x.text || '').join('') : '';
    if (!t) throw new Error('Empty Gemini response' + (j.promptFeedback ? ' (blocked)' : ''));
    return t;
  }
  // openrouter + openai (OpenAI-compatible)
  const base = p === 'openrouter' ? 'https://openrouter.ai/api/v1' : String(entry.baseUrl || cfg.openaiBaseUrl || 'https://api.openai.com/v1').replace(/\/$/, '');
  const content = [{ type: 'text', text: prompt }];
  if (image) content.push({ type: 'image_url', image_url: { url: `data:${image.mime};base64,${image.b64}` } });
  const body = { model, messages: [{ role: 'user', content }] };
  if (p === 'openai') body.max_completion_tokens = 4000; else body.max_tokens = 4000;
  const headers = { authorization: 'Bearer ' + key };
  if (p === 'openrouter') { headers['X-Title'] = cfg.appName; }
  const j = await postJSON(base + '/chat/completions', headers, body);
  const msg = j.choices && j.choices[0] && j.choices[0].message;
  const t = msg && (typeof msg.content === 'string' ? msg.content : Array.isArray(msg.content) ? msg.content.map(x => x.text || '').join('') : '');
  if (!t) throw new Error('Empty response');
  return t;
}
function buildChain(tier) {
  const ok = m => m.enabled && getKey(m.provider) && PROVIDERS.includes(m.provider);
  const free = cfg.models.filter(m => ok(m) && m.tier === 'free');
  const paid = cfg.models.filter(m => ok(m) && m.tier === 'paid');
  return tier === 'paid' ? paid.concat(free) : free;
}

// ---------- result normalisation ----------
function N(v) {
  if (typeof v === 'number' && isFinite(v)) return v;
  if (typeof v === 'string') { const x = parseFloat(v.replace(/[, ]/g, '')); return isFinite(x) ? x : null; }
  return null;
}
const S_ = (v, n) => String(v == null ? '' : v).slice(0, n || 400);
const C_ = v => { const x = N(v); return x == null ? 0 : Math.max(0, Math.min(100, Math.round(x))); };
function parseModelJSON(t) {
  t = String(t).replace(/```(?:json)?/gi, '');
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('Model did not return JSON');
  return JSON.parse(t.slice(a, b + 1));
}
const STRAT_IDS = new Set(STRATEGIES.map(s => s.id));
function normalize(d) {
  const bias = ['long', 'short', 'wait'].includes(d.bias) ? d.bias : 'wait';
  const tp = d.trade_plan || {};
  const plan = { entry: N(tp.entry), stop_loss: N(tp.stop_loss), tp1: N(tp.tp1), tp2: N(tp.tp2), tp3: N(tp.tp3), tp4: N(tp.tp4), entry_type: S_(tp.entry_type, 20), trigger: S_(tp.trigger), invalidation: S_(tp.invalidation) };
  const warnings = [];
  let valid = false, rr = [];
  if (bias !== 'wait') {
    const nums = [plan.entry, plan.stop_loss, plan.tp1, plan.tp2, plan.tp3, plan.tp4];
    if (nums.some(x => x == null)) warnings.push('missing_levels');
    else {
      const dir = bias === 'long' ? 1 : -1;
      const seq = [plan.stop_loss, plan.entry, plan.tp1, plan.tp2, plan.tp3, plan.tp4].map(x => x * dir);
      let ok = seq[0] < seq[1] && seq[1] < seq[2];
      for (let i = 2; i < 5; i++) if (seq[i] > seq[i + 1]) ok = false;
      if (!ok) warnings.push('levels_wrong_order');
      valid = ok;
      const risk = Math.abs(plan.entry - plan.stop_loss);
      rr = [plan.tp1, plan.tp2, plan.tp3, plan.tp4].map(x => risk > 0 ? Math.round(Math.abs(x - plan.entry) / risk * 100) / 100 : null);
    }
  }
  const list = (arr, withSid) => (Array.isArray(arr) ? arr : []).slice(0, 12).map(x => ({ name: S_(x && x.name, 80), strategy_id: STRAT_IDS.has(x && x.strategy_id) ? x.strategy_id : '', confidence: C_(x && x.confidence), status: S_(x && x.status, 20), explanation: S_(x && x.explanation, 500) }));
  let primary = STRAT_IDS.has(d.primary_strategy_id) ? d.primary_strategy_id : '';
  const patterns = list(d.patterns), strategies = list(d.strategies);
  if (!primary) primary = (patterns.concat(strategies).find(x => x.strategy_id) || {}).strategy_id || 'other';
  return {
    reasoning_steps: (Array.isArray(d.reasoning_steps) ? d.reasoning_steps : []).slice(0, 10).map(x => S_(x, 300)),
    market_summary: S_(d.market_summary, 700),
    patterns, strategies,
    key_levels: (Array.isArray(d.key_levels) ? d.key_levels : []).slice(0, 14).map(k => ({ label: S_(k && k.label, 30), price: N(k && k.price) })).filter(k => k.price != null),
    bias, primary_strategy_id: primary, confidence: C_(d.confidence),
    trade_plan: plan, rr, plan_valid: valid, warnings,
    level_confidence: S_(d.level_confidence, 200),
    risks: (Array.isArray(d.risks) ? d.risks : []).slice(0, 8).map(x => S_(x, 300)),
  };
}

// ---------- signals ----------
let signals = readJSON(F_SIGNALS, []);
if (!Array.isArray(signals)) signals = [];
function saveSignals() { if (signals.length > 3000) signals = signals.slice(-3000); writeJSON(F_SIGNALS, signals); }
const STATUSES = ['pending', 'open', 'tp1', 'tp2', 'tp3', 'tp4', 'sl', 'cancelled'];

// ---------- handlers ----------
async function handleScan(req, res, body) {
  const tier = resolveTier(req);
  if (!tier) return send(res, 401, { error: 'access_code_required' });
  const ip = clientIP(req);
  if (!rateOK('scan', ip, cfg.rateLimitPerHour || 20, 36e5)) return send(res, 429, { error: 'rate_limited' });
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(body.image || ''));
  if (!m) return send(res, 400, { error: 'bad_image' });
  const image = { mime: m[1], b64: m[2] };
  const o = {
    symbol: S_(body.symbol, 40).replace(/[^\w .\-\/]/g, ''),
    market: MARKETS.some(x => x.id === body.market) ? body.market : '',
    timeframe: TIMEFRAMES.includes(body.timeframe) ? body.timeframe : '',
    strategies: (Array.isArray(body.strategies) ? body.strategies : []).filter(x => STRAT_IDS.has(x)),
    extra: body.extra !== false,
    lang: LANGUAGES.some(l => l[0] === body.lang) ? body.lang : 'en',
    notes: S_(body.notes, 300).replace(/[\r\n]+/g, ' '),
  };
  const chain = buildChain(tier);
  if (!chain.length) return send(res, 503, { error: 'no_models' });
  const prompt = buildPrompt(o);
  let result = null, used = null, tried = 0;
  for (const entry of chain) {
    tried++;
    try {
      const text = await callProvider(entry, prompt, image);
      result = normalize(parseModelJSON(text));
      used = entry; break;
    } catch (e) { console.warn(`[scan] ${entry.provider}/${entry.model} failed: ${scrub(e.message)}`); }
  }
  if (!result) return send(res, 502, { error: 'all_models_failed', tried });
  let signal = null;
  if (result.bias !== 'wait' && result.plan_valid) {
    const st = STRATEGIES.find(s => s.id === result.primary_strategy_id) || STRATEGIES[STRATEGIES.length - 1];
    const p = result.trade_plan;
    signal = {
      id: crypto.randomBytes(6).toString('hex'), createdAt: Date.now(), owner: S_(req.headers['x-client-id'], 64),
      symbol: o.symbol || 'Unknown', market: o.market, timeframe: o.timeframe,
      strategyId: st.id, strategyName: st.name, bias: result.bias, confidence: result.confidence,
      entry: p.entry, sl: p.stop_loss, tp1: p.tp1, tp2: p.tp2, tp3: p.tp3, tp4: p.tp4,
      summary: result.market_summary, trigger: p.trigger, invalidation: p.invalidation,
      model: used.model, status: 'pending', history: [{ status: 'pending', at: Date.now() }],
    };
    signals.push(signal); saveSignals();
  }
  send(res, 200, { result, signal, model: { provider: used.provider, model: used.model }, fallbacks: tried - 1 });
}

function filterSignals(q, ignoreStrategy) {
  return signals.filter(s =>
    (ignoreStrategy || !q.strategy || s.strategyId === q.strategy) &&
    (!q.timeframe || s.timeframe === q.timeframe) &&
    (!q.market || s.market === q.market));
}

async function route(req, res) {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  const method = req.method;
  if (!p.startsWith('/api/')) {
    if (method !== 'GET' && method !== 'HEAD') { res.writeHead(405); return res.end(); }
    return serveStatic(req, res, p);
  }
  // CSRF: for state-changing calls, Origin (if present) must match Host
  if (method !== 'GET') {
    const origin = req.headers.origin;
    if (origin) { try { if (new URL(origin).host !== req.headers.host) return send(res, 403, { error: 'bad_origin' }); } catch (e) { return send(res, 403, { error: 'bad_origin' }); } }
  }
  const body = method === 'GET' || method === 'DELETE' ? {} : await readBody(req, p === '/api/scan' ? 12e6 : 1e6);
  const admin = isAdmin(req);
  const ip = clientIP(req);

  if (method === 'GET' && p === '/api/meta') {
    const tier = resolveTier(req);
    const free = buildChain('free').length > 0;
    const paid = buildChain('paid').some(m => m.tier === 'paid');
    return send(res, 200, { appName: cfg.appName, strategies: STRATEGIES, timeframes: TIMEFRAMES, markets: MARKETS, languages: LANGUAGES, requireAccessCode: cfg.requireAccessCode, tier, freeAvailable: free, paidAvailable: paid, adminConfigured: adminConfigured() });
  }
  if (method === 'POST' && p === '/api/scan') return handleScan(req, res, body);

  if (p.startsWith('/api/signals') && !admin && resolveTier(req) === null) return send(res, 401, { error: 'access_code_required' });
  if (method === 'GET' && p === '/api/signals') {
    const q = Object.fromEntries(url.searchParams);
    const client = S_(req.headers['x-client-id'], 64);
    let list = filterSignals(q, false);
    if (q.mine === '1') list = list.filter(s => s.owner && s.owner === client);
    list = list.slice(-500).reverse();
    const counts = {};
    filterSignals(q, true).forEach(s => { counts[s.strategyId] = (counts[s.strategyId] || 0) + 1; });
    return send(res, 200, { signals: list.map(s => Object.assign({}, s, { owner: undefined, mine: !!client && s.owner === client })), counts, admin });
  }
  let m;
  if ((m = /^\/api\/signals\/([a-f0-9]+)$/.exec(p))) {
    const s = signals.find(x => x.id === m[1]);
    if (!s) return send(res, 404, { error: 'not_found' });
    const client = S_(req.headers['x-client-id'], 64);
    if (!admin && !(client && s.owner === client)) return send(res, 403, { error: 'forbidden' });
    if (method === 'PATCH') {
      if (!STATUSES.includes(body.status)) return send(res, 400, { error: 'bad_status' });
      s.status = body.status; s.history.push({ status: body.status, at: Date.now() }); saveSignals();
      return send(res, 200, { ok: true });
    }
    if (method === 'DELETE') { signals = signals.filter(x => x.id !== s.id); saveSignals(); return send(res, 200, { ok: true }); }
  }

  // ----- admin -----
  if (p === '/api/admin/state') return send(res, 200, { configured: adminConfigured(), loggedIn: admin });
  if (method === 'POST' && p === '/api/admin/setup') {
    if (adminConfigured()) return send(res, 400, { error: 'already_configured' });
    if (!rateOK('setup', ip, 10, 6e5)) return send(res, 429, { error: 'rate_limited' });
    if (!SETUP_CODE || String(body.code || '').trim() !== SETUP_CODE) return send(res, 403, { error: 'bad_setup_code' });
    if (String(body.password || '').length < 8) return send(res, 400, { error: 'password_too_short' });
    setAdminPassword(String(body.password)); SETUP_CODE = '';
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookie(req, makeSession()) });
  }
  if (method === 'POST' && p === '/api/admin/login') {
    if (!rateOK('login', ip, 6, 6e5)) return send(res, 429, { error: 'rate_limited' });
    if (!adminConfigured() || !checkAdminPassword(body.password || '')) return send(res, 401, { error: 'bad_password' });
    return send(res, 200, { ok: true }, { 'Set-Cookie': cookie(req, makeSession()) });
  }
  if (method === 'POST' && p === '/api/admin/logout') return send(res, 200, { ok: true }, { 'Set-Cookie': cookie(req, '', 0) });

  if (p.startsWith('/api/admin/')) {
    if (!admin) return send(res, 401, { error: 'not_admin' });
    if (method === 'GET' && p === '/api/admin/config') {
      const keys = {};
      for (const k of PROVIDERS) { const v = getKey(k); keys[k] = { set: !!v, last4: v ? v.slice(-4) : '', fromEnv: !cfg.keys[k] && !!process.env[ENV_KEYS[k]] }; }
      return send(res, 200, { appName: cfg.appName, keys, openaiBaseUrl: cfg.openaiBaseUrl, models: cfg.models, requireAccessCode: cfg.requireAccessCode, accessCodes: cfg.accessCodes, rateLimitPerHour: cfg.rateLimitPerHour, signalCount: signals.length });
    }
    if (method === 'PUT' && p === '/api/admin/config') {
      if (body.keys && typeof body.keys === 'object') {
        for (const k of PROVIDERS) { if (typeof body.keys[k] === 'string' && body.keys[k].trim()) cfg.keys[k] = body.keys[k].trim(); }
      }
      if (Array.isArray(body.clearKeys)) body.clearKeys.forEach(k => { if (PROVIDERS.includes(k)) cfg.keys[k] = ''; });
      if (Array.isArray(body.models)) {
        cfg.models = body.models.slice(0, 40).filter(x => x && PROVIDERS.includes(x.provider) && String(x.model || '').trim())
          .map(x => ({ provider: x.provider, model: String(x.model).trim().slice(0, 120), tier: x.tier === 'paid' ? 'paid' : 'free', enabled: x.enabled !== false }));
      }
      if (typeof body.requireAccessCode === 'boolean') cfg.requireAccessCode = body.requireAccessCode;
      if (Array.isArray(body.accessCodes)) cfg.accessCodes = body.accessCodes.slice(0, 200).filter(c => c && String(c.code || '').trim().length >= 4).map(c => ({ code: String(c.code).trim().slice(0, 64), tier: c.tier === 'paid' ? 'paid' : 'free', label: S_(c.label, 60) }));
      if (typeof body.openaiBaseUrl === 'string' && /^https?:\/\//.test(body.openaiBaseUrl)) cfg.openaiBaseUrl = body.openaiBaseUrl.trim();
      if (N(body.rateLimitPerHour) != null) cfg.rateLimitPerHour = Math.max(1, Math.min(1000, Math.round(N(body.rateLimitPerHour))));
      if (typeof body.appName === 'string' && body.appName.trim()) cfg.appName = body.appName.trim().slice(0, 40);
      saveConfig();
      return send(res, 200, { ok: true });
    }
    if (method === 'POST' && p === '/api/admin/test') {
      if (!PROVIDERS.includes(body.provider)) return send(res, 400, { error: 'bad_provider' });
      const t0 = Date.now();
      try {
        const out = await callProvider({ provider: body.provider, model: S_(body.model, 120) }, 'Reply with the single word OK.', null);
        return send(res, 200, { ok: true, ms: Date.now() - t0, reply: S_(out, 40) });
      } catch (e) { return send(res, 200, { ok: false, error: scrub(e.message) }); }
    }
    if (method === 'POST' && p === '/api/admin/password') {
      if (!checkAdminPassword(body.current || '')) return send(res, 403, { error: 'bad_password' });
      if (String(body.password || '').length < 8) return send(res, 400, { error: 'password_too_short' });
      setAdminPassword(String(body.password)); return send(res, 200, { ok: true });
    }
  }
  send(res, 404, { error: 'not_found' });
}
function cookie(req, val, maxAge) {
  const secure = req.headers['x-forwarded-proto'] === 'https' || process.env.COOKIE_SECURE === '1';
  return `sid=${encodeURIComponent(val)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge == null ? 7 * 86400 : maxAge}${secure ? '; Secure' : ''}`;
}

const server = http.createServer((req, res) => {
  route(req, res).catch(e => {
    if (!res.headersSent) send(res, e.status || 500, { error: e.status ? e.message : 'server_error' });
    if (!e.status) console.error(e);
  });
});
server.listen(PORT, HOST, () => {
  console.log(`\n  ${cfg.appName} running at http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  if (SETUP_CODE) console.log(`\n  FIRST RUN: open /  ->  Profile -> Admin, and create your admin password.\n  One-time setup code (keep it private): ${SETUP_CODE}\n`);
  else if (!adminConfigured()) console.log('  Admin not configured.');
  console.log('  Press Ctrl+C to stop.\n');
});
process.on('SIGTERM', () => server.close(() => process.exit(0)));
