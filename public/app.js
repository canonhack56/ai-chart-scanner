(() => {
'use strict';
// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};
function uid() {
  try { if (crypto.randomUUID) return crypto.randomUUID(); } catch (e) { /* insecure context */ }
  const a = new Uint8Array(16); crypto.getRandomValues(a); return [...a].map(b => b.toString(16).padStart(2, '0')).join('');
}
const S = {
  lang: LS.get('lang', 'en'), code: LS.get('code', ''), cid: LS.get('cid', null) || (() => { const i = uid(); LS.set('cid', i); return i; })(),
  scan: { img: null, market: LS.get('market', 'forex'), tf: LS.get('tf', '15m'), strat: new Set(LS.get('strat', [])), extra: LS.get('extra', true), symbol: LS.get('symbol', ''), notes: '' },
  sig: { strategy: '', tf: '', market: '', mine: false, data: null, loading: false },
  admin: { state: null, cfg: null, msg: '' },
};
let META = null;
const t = k => (window.I18N[S.lang] && window.I18N[S.lang][k]) || window.I18N.en[k] || k;

async function api(path, opt = {}) {
  const headers = { 'x-client-id': S.cid };
  if (S.code) headers['x-access-code'] = S.code;
  const init = { method: opt.method || 'GET', headers, credentials: 'same-origin' };
  if (opt.body !== undefined) { headers['content-type'] = 'application/json'; init.body = JSON.stringify(opt.body); }
  const r = await fetch(path, init);
  let j = {}; try { j = await r.json(); } catch (e) { /* ignore */ }
  if (!r.ok) throw Object.assign(new Error(j.error || 'error'), { status: r.status, code: j.error });
  return j;
}
function toast(msg, bad) {
  let el = $('#toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:90px;z-index:99;padding:10px 16px;border-radius:12px;font-weight:600;max-width:90vw;box-shadow:0 8px 30px rgba(0,0,0,.5)'; document.body.appendChild(el); }
  el.textContent = msg; el.style.background = bad ? '#4a1521' : '#10304a'; el.style.color = bad ? '#ffb3c0' : '#bfeaff'; el.style.display = 'block';
  clearTimeout(toast.t); toast.t = setTimeout(() => { el.style.display = 'none'; }, 3500);
}
const ERR = {
  access_code_required: 'An access code is required. Enter it in Profile.', rate_limited: 'Too many requests. Please wait a bit and try again.',
  no_models: 'The scanner is not set up yet: the admin must add an API key.', all_models_failed: 'All AI models failed or are busy. Try again in a minute.',
  bad_image: 'That image could not be used. Try a PNG or JPG screenshot.',
};
const fmt = v => v == null ? '–' : (Math.abs(v) >= 100 ? v.toFixed(2) : String(parseFloat(v.toFixed(5))));

// ---------- animated icons ----------
const ICONS = {
  asc_tri: 'M3 6H29M3 28L27 6M5 24L9 12L13 22L17 10L21 19L25 8',
  desc_tri: 'M3 26H29M3 4L27 26M5 8L9 20L13 10L17 22L21 13L25 24',
  sym_tri: 'M3 5L28 16L3 27M5 9L9 20L12 11L16 18L19 13L24 16',
  hs: 'M2 24L7 14L11 20L16 6L21 20L25 14L30 24',
  ihs: 'M2 8L7 18L11 12L16 26L21 12L25 18L30 8',
  bull_flag: 'M3 28L9 6M9 8L23 14M9 15L23 21M23 17L30 4',
  bear_flag: 'M3 4L9 26M9 24L23 18M9 17L23 11M23 15L30 28',
  rising_wedge: 'M3 28L28 6M3 28L28 16M7 25L11 19L14 22L20 12L23 15',
  falling_wedge: 'M3 4L28 26M3 4L28 14M7 7L11 13L14 10L20 20L23 17',
  double_top: 'M3 26L9 8L16 20L23 8L29 26',
  double_bottom: 'M3 6L9 24L16 12L23 24L29 6',
  triple_top: 'M2 26L6 8L11 20L16 8L21 20L26 8L30 26',
  triple_bottom: 'M2 6L6 24L11 12L16 24L21 12L26 24L30 6',
  range: 'M3 8H29M3 24H29M5 22L10 10L15 22L20 10L25 22',
  cup: 'M3 8C4 24 10 27 16 27C22 27 28 24 29 10M29 10V5M29 10H24',
  pennant: 'M3 28L8 6M8 8L26 16L8 20M26 16L30 6',
  smc: 'M7 6V26M4 12H10V20H4ZM16 10V28M13 16H19V24H13ZM25 4V22M22 8H28V16H22Z',
  ict: 'M16 4A12 12 0 1 0 16.01 4ZM16 9V16L21 19',
  sweep: 'M2 22H30M4 26L10 14L14 18L19 6L24 24L29 12',
  delta: 'M6 28V16M12 28V8M18 28V20M24 28V4M4 28H28',
  bos: 'M3 26L8 14L13 20L19 8L24 16M10 14H28',
  ob: 'M8 10H22V20H8ZM3 26L9 22L15 24L23 8L29 4',
  breaker: 'M5 20H27M8 8H20V18H8ZM24 6L29 12M29 6L24 12',
  fvg: 'M6 22V28M3 14H9V22H3ZM16 4V14M13 4H19V12H13ZM26 2V10M23 10H29V16',
  zone: 'M3 6H29V12H3ZM3 22H29V28H3ZM6 20L14 14L22 18',
  wyckoff: 'M2 14L8 20L12 16L16 24L20 18L24 6L30 4',
  sr: 'M3 10H29M3 22H29M9 28L14 16L19 24L25 6',
  trend: 'M3 28L29 6M5 24L9 22L12 24L17 16L21 18L27 8',
  fib: 'M3 6H29M3 13H29M3 19H29M3 26H29M8 4L24 28',
  retest: 'M2 24L10 14L18 8H29M12 14L18 20L24 6',
  orb: 'M3 12H29M3 20H29M5 26L9 16L14 20L18 8L26 2',
  supertrend: 'M2 24H12L16 12H30M4 28L10 16L14 20L20 6L28 10',
  ma: 'M2 22C10 8 20 8 30 6M2 10C10 22 22 20 30 24',
  vwap: 'M2 20C8 22 12 8 18 14S26 10 30 6',
  rsi: 'M3 12H29M3 24H29M4 22L10 16L14 20L20 8L26 14',
  bb: 'M2 8C10 4 20 4 30 8M2 24C10 28 20 28 30 24M2 16C10 14 20 20 30 16',
  elliott: 'M2 28L7 16L10 20L18 6L21 12L28 2',
  harmonic: 'M3 26L9 8L15 20L21 10L29 28M9 8L21 10M3 26L15 20',
  spark: 'M16 3V29M3 16H29M7 7L25 25M25 7L7 25',
};
const icon = (k, delay) => `<svg class="ico" viewBox="0 0 32 32" aria-hidden="true"><path pathLength="1" d="${ICONS[k] || ICONS.spark}" style="animation-delay:${delay || 0}s"/></svg>`;
const NAVI = {
  scan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg>',
  signals: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h4l3-8 4 16 3-8h4"/></svg>',
  profile: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>',
};
const LOGO = '<svg viewBox="0 0 32 32"><defs><linearGradient id="lg" x1="0" x2="1"><stop offset="0" stop-color="#34d6ff"/><stop offset="1" stop-color="#7c5cff"/></linearGradient></defs><rect width="32" height="32" rx="9" fill="#0b1220"/><path d="M5 22l6-8 5 4 6-10 5 6" fill="none" stroke="url(#lg)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// ---------- shell + router ----------
function route() { return (location.hash.replace(/^#\//, '') || 'scan').split('?')[0]; }
function shell() {
  const r = route();
  document.documentElement.dir = (window.RTL || []).includes(S.lang) ? 'rtl' : 'ltr';
  document.documentElement.lang = S.lang;
  document.title = META ? META.appName : 'AI Chart Scanner';
  const name = META ? META.appName : 'AI Chart Scanner';
  const tier = META && META.tier;
  $('#app').innerHTML = `<div class="shell">
    <nav class="nav"><div class="brand">${LOGO}<span class="hide-sm">${esc(name)}</span></div>
      ${['scan', 'signals', 'profile'].map(k => `<a href="#/${k}" class="${r === k ? 'on' : ''}">${NAVI[k]}<span>${esc(t(k))}</span></a>`).join('')}
    </nav>
    <main class="main">
      <div class="top"><div class="logo">${LOGO}<span><em>${esc(name)}</em></span></div><div class="grow"></div>
        ${tier ? `<span class="badge ${tier}">${esc(t(tier))}</span>` : ''}
        <select class="langsel" id="langsel" aria-label="${esc(t('language'))}">${(META ? META.languages : [['en', 'English']]).map(l => `<option value="${l[0]}" ${l[0] === S.lang ? 'selected' : ''}>${esc(l[1])}</option>`).join('')}</select>
      </div>
      <div id="view"></div>
    </main></div>`;
  const v = { scan: viewScan, signals: viewSignals, profile: viewProfile, admin: viewAdmin }[r] || viewScan;
  v();
}
async function boot() {
  try { META = await api('/api/meta'); } catch (e) { $('#app').innerHTML = '<p style="padding:30px">Cannot reach the server.</p>'; return; }
  if (!S.scan.strat.size) S.scan.strat = new Set(META.strategies.filter(s => s.id !== 'other').map(s => s.id));
  shell();
}
window.addEventListener('hashchange', () => { clearInterval(poll); shell(); });
let poll = null;

// ---------- gate ----------
function gateHTML() {
  return `<div class="card"><h2>${esc(t('accessCode'))}</h2><p class="small">This app needs an access code.</p>
    <div class="row"><input id="gatecode" placeholder="${esc(t('accessCode'))}" style="flex:1"><button class="btn pri" data-act="unlock">${esc(t('unlock'))}</button></div></div>`;
}
async function unlock(codeEl) {
  S.code = (codeEl.value || '').trim(); LS.set('code', S.code);
  try { META = await api('/api/meta'); } catch (e) { /* ignore */ }
  if (META && META.tier) { toast('OK'); shell(); } else toast('Invalid code', true);
}

// ---------- scanner ----------
const THINK = ['Reading the price axis…', 'Mapping market structure…', 'Hunting liquidity pools…', 'Checking patterns & strategies…', 'Measuring confluence…', 'Placing stop loss…', 'Building the trade plan…'];
function stratTiles(selectable) {
  const groups = {};
  META.strategies.forEach(s => { (groups[s.group] = groups[s.group] || []).push(s); });
  return Object.keys(groups).map((g, gi) => `<details class="group" ${gi < 2 ? 'open' : ''}><summary>${esc(g)}</summary><div class="tiles">
    ${groups[g].map((s, i) => `<div class="tile ${S.scan.strat.has(s.id) ? 'on' : ''}" data-act="tog" data-id="${s.id}" role="button" tabindex="0">${icon(s.icon, (i % 6) * 0.25)}<div class="nm">${esc(s.name)}</div></div>`).join('')}
  </div></details>`).join('');
}
function viewScan() {
  if (!META.tier) { $('#view').innerHTML = gateHTML(); return; }
  const mk = META.markets.find(m => m.id === S.scan.market) || META.markets[0];
  $('#view').innerHTML = `<div class="two">
  <div class="sticky">
    <div class="card"><h2>1 · ${esc(t('chooseImage').split('(')[0].trim())}</h2>
      <div class="drop ${S.scan.img ? 'has' : ''}" id="drop" data-act="pick">${S.scan.img ? `<img id="prev" src="${S.scan.img}" alt="">` : `<span>${esc(t('chooseImage'))}</span>`}<div class="radar"></div></div>
      <div class="think" id="think"><span class="dots"><i></i><i></i><i></i></span><span id="thinkTxt">${THINK[0]}</span></div>
      <input type="file" id="file" accept="image/*" class="hide">
    </div>
    <div class="card"><h2>2 · ${esc(t('market'))}</h2>
      <div class="seg" id="mk">${META.markets.map(m => `<button data-act="mk" data-id="${m.id}" class="${m.id === S.scan.market ? 'on' : ''}">${esc(m.name)}</button>`).join('')}</div>
      <label class="l">${esc(t('symbol'))}</label>
      <input id="symbol" list="symlist" value="${esc(S.scan.symbol)}" placeholder="${esc(mk.examples[0])}" autocomplete="off">
      <datalist id="symlist">${mk.examples.map(x => `<option value="${esc(x)}">`).join('')}</datalist>
      <label class="l">${esc(t('timeframe'))}</label>
      <div class="seg" id="tf">${META.timeframes.map(x => `<button data-act="tf" data-id="${x}" class="${x === S.scan.tf ? 'on' : ''}">${x}</button>`).join('')}</div>
    </div>
    <div class="card"><h2>3 · ${esc(t('strategies'))}</h2>
      <div class="row"><button class="btn sm" data-act="all">${esc(t('selectAll'))}</button><button class="btn sm" data-act="none">${esc(t('clear'))}</button><span class="small" id="stcount"></span></div>
      ${stratTiles(true)}
      <label class="row" style="margin-top:12px"><input type="checkbox" id="extra" ${S.scan.extra ? 'checked' : ''}><span class="small">${esc(t('aiExtra'))}</span></label>
      <label class="l">${esc(t('notes'))}</label><input id="notes" maxlength="300" placeholder="London session, news at 3pm…" value="${esc(S.scan.notes)}">
    </div>
    <button class="btn pri block" id="go" data-act="scan">${esc(t('scanChart'))}</button>
    <p class="small">${esc(t('disclaimer'))}</p>
  </div>
  <div id="result"><div class="card empty">${icon('smc')}<p>${esc(t('chooseImage'))}</p></div></div></div>`;
  countSel();
}
function countSel() { const el = $('#stcount'); if (el) el.textContent = S.scan.strat.size + ' / ' + META.strategies.length; }
function persistScan() { LS.set('market', S.scan.market); LS.set('tf', S.scan.tf); LS.set('strat', [...S.scan.strat]); LS.set('extra', S.scan.extra); LS.set('symbol', S.scan.symbol); }

function loadFile(f) {
  if (!f || !f.type.startsWith('image/')) return;
  const r = new FileReader();
  r.onload = () => {
    const im = new Image();
    im.onload = () => {
      const max = 1600, sc = Math.min(1, max / Math.max(im.width, im.height));
      const c = document.createElement('canvas'); c.width = Math.round(im.width * sc); c.height = Math.round(im.height * sc);
      c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      S.scan.img = c.toDataURL('image/jpeg', 0.88);
      const d = $('#drop'); if (d) { d.classList.add('has'); d.innerHTML = `<img id="prev" src="${S.scan.img}" alt=""><div class="radar"></div>`; }
    };
    im.onerror = () => toast('Could not read that image', true);
    im.src = r.result;
  };
  r.readAsDataURL(f);
}

async function doScan() {
  if (!S.scan.img) { toast(t('chooseImage'), true); return; }
  if (!S.scan.strat.size && !S.scan.extra) { toast('Pick at least one strategy', true); return; }
  const go = $('#go'), drop = $('#drop'), think = $('#think');
  S.scan.symbol = ($('#symbol').value || '').trim(); S.scan.notes = $('#notes').value; S.scan.extra = $('#extra').checked; persistScan();
  go.disabled = true; go.textContent = t('scanning'); drop.classList.add('scanning'); think.classList.add('on');
  let i = 0; const iv = setInterval(() => { i = (i + 1) % THINK.length; const el = $('#thinkTxt'); if (el) el.textContent = THINK[i]; }, 1800);
  $('#result').innerHTML = `<div class="card empty"><div class="dots"><i></i><i></i><i></i></div><p>${esc(THINK[0])}</p></div>`;
  try {
    const r = await api('/api/scan', { method: 'POST', body: { image: S.scan.img, symbol: S.scan.symbol, market: S.scan.market, timeframe: S.scan.tf, strategies: [...S.scan.strat], extra: S.scan.extra, lang: S.lang, notes: S.scan.notes } });
    $('#result').innerHTML = resultHTML(r);
    S.lastPlan = r;
    if (window.innerWidth < 1000) $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    $('#result').innerHTML = `<div class="card err">${esc(ERR[e.code] || ('Error: ' + e.message))}</div>`;
  } finally {
    clearInterval(iv); go.disabled = false; go.textContent = t('scanChart'); drop.classList.remove('scanning'); think.classList.remove('on');
  }
}

function resultHTML(r) {
  const d = r.result, p = d.trade_plan, bias = d.bias;
  const st = META.strategies.find(s => s.id === d.primary_strategy_id);
  let h = `<div class="card"><div class="row"><span class="pill ${bias}">${esc(bias.toUpperCase())}</span>
    ${st ? `<span class="row" style="gap:6px">${icon(st.icon)}<b>${esc(st.name)}</b></span>` : ''}<div class="grow"></div><span class="small">${d.confidence}%</span></div>
    <div class="conf"><i style="width:${d.confidence}%"></i></div>
    <p>${esc(d.market_summary)}</p><div class="small">${esc(d.level_confidence)}</div>
    <div class="small" style="margin-top:6px">${esc(r.model.model)}${r.fallbacks ? ` · ${r.fallbacks} fallback${r.fallbacks > 1 ? 's' : ''}` : ''}</div></div>`;
  if (d.reasoning_steps.length) h += `<div class="card"><h2>${esc(t('thinking'))}</h2><ul class="steps">${d.reasoning_steps.map((x, i) => `<li style="animation-delay:${i * 0.12}s">${esc(x)}</li>`).join('')}</ul></div>`;
  if (bias !== 'wait') {
    if (!d.plan_valid) h += `<div class="card"><div class="warn">The AI's price levels failed the sanity check (missing or in the wrong order), so this plan was not saved. Try a clearer screenshot with the price axis visible.</div></div>`;
    else {
      const rows = [{ k: 'en', l: t('entry'), v: p.entry }, { k: 'sl', l: t('stopLoss'), v: p.stop_loss }, ...[1, 2, 3, 4].map(i => ({ k: 'tp', l: 'TP' + i, v: p['tp' + i], rr: d.rr[i - 1] }))];
      const vals = rows.map(x => x.v), mn = Math.min(...vals), mx = Math.max(...vals);
      rows.sort((a, b) => b.v - a.v);
      h += `<div class="card"><h2>${esc(t('entry'))} / SL / TP</h2><div class="ladder">${rows.map(x => `<div class="lad ${x.k}"><span>${esc(x.l)}</span><div class="bar"><i style="width:${12 + 88 * (mx === mn ? 1 : (x.v - mn) / (mx - mn))}%"></i></div><b>${fmt(x.v)}${x.rr ? `<span class="rr">1:${x.rr}</span>` : ''}</b></div>`).join('')}</div>
        <p class="small"><b>${esc(t('trigger'))}:</b> ${esc(p.trigger)}<br><b>${esc(t('invalidation'))}:</b> ${esc(p.invalidation)}</p>
        <div class="row"><button class="btn sm" data-act="copyplan">${esc(t('copy'))}</button>${r.signal ? `<span class="small ok">✓ ${esc(t('saved'))}</span>` : ''}</div></div>`;
    }
  }
  const mkList = (arr) => arr.map(x => `<div style="margin-bottom:10px"><b>${esc(x.name)}</b> <span class="small">${x.status ? '· ' + esc(x.status) + ' ' : ''}· ${x.confidence}%</span><div class="conf"><i style="width:${x.confidence}%"></i></div><div class="small">${esc(x.explanation)}</div></div>`).join('');
  if (d.patterns.length) h += `<div class="card"><h2>${esc(t('patterns'))}</h2>${mkList(d.patterns)}</div>`;
  if (d.strategies.length) h += `<div class="card"><h2>${esc(t('strategies'))}</h2>${mkList(d.strategies)}</div>`;
  if (d.key_levels.length) h += `<div class="card"><h2>${esc(t('keyLevels'))}</h2><table class="t">${d.key_levels.map(k => `<tr><td>${esc(k.label)}</td><td style="text-align:right">${fmt(k.price)}</td></tr>`).join('')}</table></div>`;
  if (d.risks.length) h += `<div class="card"><h2>${esc(t('risks'))}</h2><ul>${d.risks.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>`;
  return h;
}
function copyPlan() {
  const r = S.lastPlan; if (!r) return; const p = r.result.trade_plan;
  const txt = `${S.scan.symbol || 'Trade'} ${S.scan.tf} ${r.result.bias.toUpperCase()}\nEntry: ${fmt(p.entry)}\nSL: ${fmt(p.stop_loss)}\n${[1, 2, 3, 4].map(i => `TP${i}: ${fmt(p['tp' + i])}`).join('\n')}`;
  const done = () => toast(t('copied'));
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, () => toast('Copy failed', true));
  else { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); done(); } catch (e) { toast('Copy failed', true); } ta.remove(); }
}

// ---------- signals ----------
const RANK = { pending: -1, open: 0, tp1: 1, tp2: 2, tp3: 3, tp4: 4 };
async function loadSignals() {
  const q = new URLSearchParams();
  if (S.sig.strategy) q.set('strategy', S.sig.strategy); if (S.sig.tf) q.set('timeframe', S.sig.tf); if (S.sig.market) q.set('market', S.sig.market); if (S.sig.mine) q.set('mine', '1');
  try { S.sig.data = await api('/api/signals?' + q); } catch (e) { S.sig.data = { signals: [], counts: {}, err: e.code }; }
  if (route() === 'signals') paintSignals();
}
function viewSignals() {
  if (!META.tier) { $('#view').innerHTML = gateHTML(); return; }
  $('#view').innerHTML = `<div id="sigwrap"></div>`;
  paintSignals(); loadSignals();
  poll = setInterval(loadSignals, 30000);
}
function paintSignals() {
  const w = $('#sigwrap'); if (!w) return;
  const d = S.sig.data || { signals: [], counts: {} };
  const list = d.signals || [];
  const wins = list.filter(s => /^tp/.test(s.status)).length, loss = list.filter(s => s.status === 'sl').length;
  const active = list.filter(s => s.status === 'pending' || s.status === 'open').length;
  const groups = {}; META.strategies.forEach(s => { (groups[s.group] = groups[s.group] || []).push(s); });
  const total = Object.values(d.counts || {}).reduce((a, b) => a + b, 0);
  w.innerHTML = `
  <div class="card"><h2>${esc(t('strategies'))}</h2>
    <div class="tiles" style="margin-bottom:4px"><div class="tile ${S.sig.strategy ? '' : 'on'}" data-act="sstrat" data-id="">${icon('spark')}<div class="nm">${esc(t('all'))}</div>${total ? `<span class="cnt">${total}</span>` : ''}</div></div>
    ${Object.keys(groups).map((g, gi) => { const open = gi === 0 || groups[g].some(s => (d.counts || {})[s.id] || s.id === S.sig.strategy); return `<details class="group" ${open ? 'open' : ''}><summary>${esc(g)}</summary><div class="tiles">
      ${groups[g].map((s, i) => `<div class="tile ${S.sig.strategy === s.id ? 'on' : ''}" data-act="sstrat" data-id="${s.id}" role="button" tabindex="0">${icon(s.icon, (i % 6) * 0.25)}<div class="nm">${esc(s.name)}</div>${(d.counts || {})[s.id] ? `<span class="cnt">${d.counts[s.id]}</span>` : ''}</div>`).join('')}</div></details>`; }).join('')}
  </div>
  <div class="card"><div class="seg" style="margin-bottom:8px"><button data-act="stf" data-id="" class="${S.sig.tf ? '' : 'on'}">${esc(t('all'))} TF</button>${META.timeframes.map(x => `<button data-act="stf" data-id="${x}" class="${S.sig.tf === x ? 'on' : ''}">${x}</button>`).join('')}</div>
    <div class="seg"><button data-act="smk" data-id="" class="${S.sig.market ? '' : 'on'}">${esc(t('market_all'))}</button>${META.markets.map(m => `<button data-act="smk" data-id="${m.id}" class="${S.sig.market === m.id ? 'on' : ''}">${esc(m.name)}</button>`).join('')}
    <button data-act="smine" class="${S.sig.mine ? 'on' : ''}">${esc(t('mine'))}</button></div></div>
  <div class="stats"><div class="stat"><b>${list.length}</b><span>${esc(t('total'))}</span></div><div class="stat"><b>${active}</b><span>${esc(t('open'))}</span></div>
    <div class="stat"><b class="ok">${wins}</b><span>TP</span></div><div class="stat"><b>${wins + loss ? Math.round(wins / (wins + loss) * 100) + '%' : '–'}</b><span>${esc(t('winRate'))}</span></div></div>
  ${list.length ? list.map(s => sigCard(s, d.admin)).join('') : `<div class="card empty">${icon('smc')}<p>${esc(t('noSignals'))}</p></div>`}`;
}
function sigCard(s, admin) {
  const rank = RANK[s.status] != null ? RANK[s.status] : -1;
  const can = s.mine || admin;
  const st = META.strategies.find(x => x.id === s.strategyId);
  const mk = (META.markets.find(m => m.id === s.market) || {}).name || '';
  return `<div class="sig ${s.bias}" style="${s.status === 'cancelled' ? 'opacity:.5' : ''}">
    <div class="hd"><span class="pill ${s.bias}">${esc(s.bias.toUpperCase())}</span><b>${esc(s.symbol)}</b><span class="small">${esc(s.timeframe)} ${mk ? '· ' + esc(mk) : ''}</span><div class="grow"></div><span class="st ${esc(s.status)}">${esc(s.status.toUpperCase())}</span></div>
    <div class="row small" style="margin-top:4px">${st ? icon(st.icon) : ''}<span>${esc(s.strategyName)} · ${s.confidence}% · ${esc(new Date(s.createdAt).toLocaleString())}</span></div>
    <div class="lv"><div class="e">${esc(t('entry'))}<b>${fmt(s.entry)}</b></div><div class="s">SL<b>${fmt(s.sl)}</b></div>${[1, 2, 3, 4].map(i => `<div class="t">TP${i}<b>${fmt(s['tp' + i])}</b></div>`).join('')}</div>
    <div class="track">${[0, 1, 2, 3, 4].map(i => `<span class="${s.status === 'sl' ? 'x' : (rank >= i ? 'd' : '')}"></span>`).join('')}</div>
    <div class="small">${esc(s.trigger)}</div>
    ${can ? `<div class="row" style="margin-top:8px">${['open', 'tp1', 'tp2', 'tp3', 'tp4', 'sl', 'cancelled'].map(x => `<button class="btn sm" data-act="sset" data-id="${s.id}" data-st="${x}">${x === 'cancelled' ? 'Cancel' : x.toUpperCase()}</button>`).join('')}<button class="btn sm danger" data-act="sdel" data-id="${s.id}">✕</button></div>` : ''}
  </div>`;
}

// ---------- profile ----------
async function viewProfile() {
  const tier = META.tier;
  $('#view').innerHTML = `<div class="two"><div>
    <div class="card"><h2>${esc(t('profile'))}</h2>
      <div class="row">${tier ? `<span class="badge ${tier}">${esc(t(tier))}</span>` : ''}<span class="small">${tier === 'paid' ? 'PRO models are unlocked.' : META.paidAvailable ? 'Enter an access code to unlock PRO models.' : ''}</span></div>
      <label class="l">${esc(t('accessCode'))}</label>
      <div class="row"><input id="gatecode" value="${esc(S.code)}" placeholder="${esc(t('accessCode'))}" style="flex:1" autocomplete="off"><button class="btn pri" data-act="unlock">${esc(t('unlock'))}</button></div></div>
    <div class="card"><h2>${esc(t('myStats'))}</h2><div id="mystats" class="small">…</div></div>
    <div class="card"><a href="#/admin">${esc(t('admin'))} →</a><p class="small">${esc(t('disclaimer'))}</p></div>
  </div></div>`;
  try {
    const r = await api('/api/signals?mine=1'); const l = r.signals;
    const w = l.filter(s => /^tp/.test(s.status)).length, x = l.filter(s => s.status === 'sl').length;
    const el = $('#mystats'); if (el) el.innerHTML = `<div class="stats" style="margin:0"><div class="stat"><b>${l.length}</b><span>${esc(t('total'))}</span></div><div class="stat"><b class="ok">${w}</b><span>TP</span></div><div class="stat"><b class="err">${x}</b><span>SL</span></div><div class="stat"><b>${w + x ? Math.round(w / (w + x) * 100) + '%' : '–'}</b><span>${esc(t('winRate'))}</span></div></div>`;
  } catch (e) { const el = $('#mystats'); if (el) el.textContent = '–'; }
}

// ---------- admin ----------
async function viewAdmin() {
  $('#view').innerHTML = '<div class="card empty">…</div>';
  try { S.admin.state = await api('/api/admin/state'); } catch (e) { return; }
  if (S.admin.state.loggedIn) { try { S.admin.cfg = await api('/api/admin/config'); } catch (e) { S.admin.state.loggedIn = false; } }
  paintAdmin();
}
const PROV = [['gemini', 'Google Gemini'], ['openrouter', 'OpenRouter'], ['anthropic', 'Claude (Anthropic)'], ['openai', 'OpenAI / ChatGPT']];
function paintAdmin() {
  const st = S.admin.state, v = $('#view'); if (!v) return;
  if (!st.configured) {
    v.innerHTML = `<div class="card" style="max-width:460px"><h2>Create admin password</h2><p class="small">The one-time setup code is printed in the terminal where the server started (or in <code>journalctl -u chart-scanner</code>).</p>
      <label class="l">Setup code</label><input id="setupcode" autocomplete="off"><label class="l">New password (8+ characters)</label><input id="pw1" type="password" autocomplete="new-password">
      <p><button class="btn pri block" data-act="asetup">Create</button></p><p class="small err" id="amsg"></p></div>`; return;
  }
  if (!st.loggedIn) {
    v.innerHTML = `<div class="card" style="max-width:420px"><h2>${esc(t('admin'))}</h2><label class="l">Password</label><input id="pw1" type="password" autocomplete="current-password">
      <p><button class="btn pri block" data-act="alogin">Log in</button></p><p class="small err" id="amsg"></p></div>`; return;
  }
  const c = S.admin.cfg;
  v.innerHTML = `<div style="max-width:860px">
  <div class="card"><div class="row"><h2 style="margin:0">${esc(t('admin'))}</h2><div class="grow"></div><button class="btn sm" data-act="alogout">Log out</button></div>
    <p class="small">API keys are stored on this server only and are never sent to any browser. ${c.signalCount} signals stored.</p></div>
  <div class="card"><h2>API keys</h2>
    ${PROV.map(([id, nm]) => `<label class="l">${esc(nm)} ${c.keys[id].set ? `<span class="ok">● saved (…${esc(c.keys[id].last4)})${c.keys[id].fromEnv ? ' from environment' : ''}</span>` : '<span class="small">not set</span>'}</label>
      <div class="row"><input type="password" data-key="${id}" placeholder="${c.keys[id].set ? 'Paste a new key to replace it' : 'Paste API key'}" autocomplete="new-password" style="flex:1">${c.keys[id].set && !c.keys[id].fromEnv ? `<label class="small"><input type="checkbox" data-clear="${id}"> remove</label>` : ''}</div>`).join('')}
    <label class="l">OpenAI-compatible base URL (for ChatGPT or other compatible providers)</label><input id="oaibase" value="${esc(c.openaiBaseUrl)}"></div>
  <div class="card"><h2>AI model chain (tried top to bottom)</h2>
    <p class="small">Free users use the <b>free</b> models only. PRO users try <b>paid</b> models first, then free ones. If a model fails, the next one is tried automatically. Model names change often, so edit them here anytime.</p>
    <div id="models">${c.models.map(modelRow).join('')}</div>
    <button class="btn sm" data-act="addmodel">+ Add model</button></div>
  <div class="card"><h2>Access &amp; limits</h2>
    <label class="row"><input type="checkbox" id="reqcode" ${c.requireAccessCode ? 'checked' : ''}><span>Require an access code to use the app (keeps strangers out)</span></label>
    <div id="codes" style="margin-top:8px">${c.accessCodes.map(codeRow).join('')}</div>
    <div class="row"><button class="btn sm" data-act="addcode">+ Add code</button></div>
    <label class="l">Scans per hour per visitor</label><input id="rate" type="number" min="1" max="1000" value="${c.rateLimitPerHour}" style="max-width:140px">
    <label class="l">App name</label><input id="appname" value="${esc(c.appName)}" style="max-width:300px"></div>
  <div class="row" style="margin-bottom:12px"><button class="btn pri" data-act="asave">Save settings</button><span id="amsg" class="small"></span></div>
  <div class="card"><h2>Change password</h2><div class="row"><input id="curpw" type="password" placeholder="Current" autocomplete="current-password" style="flex:1;min-width:140px"><input id="newpw" type="password" placeholder="New (8+)" autocomplete="new-password" style="flex:1;min-width:140px"><button class="btn sm" data-act="apw">Change</button></div></div></div>`;
}
const provSelect = (cur) => `<select data-f="provider">${PROV.map(([id, nm]) => `<option value="${id}" ${id === cur ? 'selected' : ''}>${esc(nm)}</option>`).join('')}</select>`;
const modelRow = (m) => `<div class="mrow"><input type="checkbox" data-f="enabled" ${m.enabled ? 'checked' : ''} title="enabled">${provSelect(m.provider)}<input data-f="model" value="${esc(m.model)}" placeholder="model name"><select data-f="tier"><option value="free" ${m.tier === 'free' ? 'selected' : ''}>free</option><option value="paid" ${m.tier === 'paid' ? 'selected' : ''}>paid</option></select>
  <span class="row wide" style="flex-wrap:nowrap"><button class="btn sm" data-act="mup" title="up">↑</button><button class="btn sm" data-act="mdown" title="down">↓</button><button class="btn sm" data-act="mtest">Test</button><button class="btn sm danger" data-act="mdel">✕</button><span class="small mres"></span></span></div>`;
const codeRow = (c) => `<div class="row" style="margin-bottom:6px"><input data-f="code" value="${esc(c.code)}" placeholder="code (4+ chars)" style="flex:1;min-width:130px"><select data-f="tier" style="width:90px"><option value="free" ${c.tier === 'free' ? 'selected' : ''}>free</option><option value="paid" ${c.tier === 'paid' ? 'selected' : ''}>paid</option></select><input data-f="label" value="${esc(c.label || '')}" placeholder="note (who)" style="flex:1;min-width:100px"><button class="btn sm danger" data-act="cdel">✕</button></div>`;
function readModels() { return $$('#models .mrow').map(r => ({ enabled: $('[data-f=enabled]', r).checked, provider: $('[data-f=provider]', r).value, model: $('[data-f=model]', r).value.trim(), tier: $('[data-f=tier]', r).value })); }
function readCodes() { return $$('#codes > .row').map(r => ({ code: $('[data-f=code]', r).value.trim(), tier: $('[data-f=tier]', r).value, label: $('[data-f=label]', r).value.trim() })); }
function syncAdminDraft() { if (!S.admin.cfg || !$('#models')) return; S.admin.cfg.models = readModels(); S.admin.cfg.accessCodes = readCodes(); }
async function adminSave() {
  const keys = {}, clearKeys = [];
  $$('[data-key]').forEach(i => { if (i.value.trim()) keys[i.dataset.key] = i.value.trim(); });
  $$('[data-clear]').forEach(i => { if (i.checked) clearKeys.push(i.dataset.clear); });
  const body = { keys, clearKeys, models: readModels(), accessCodes: readCodes(), requireAccessCode: $('#reqcode').checked, rateLimitPerHour: $('#rate').value, appName: $('#appname').value, openaiBaseUrl: $('#oaibase').value };
  if (body.requireAccessCode && !body.accessCodes.length && !confirm('You turned on "require access code" but added no codes. Only you (admin) will be able to use the app. Continue?')) return;
  try { await api('/api/admin/config', { method: 'PUT', body }); toast('Saved'); META = await api('/api/meta'); S.admin.cfg = await api('/api/admin/config'); paintAdmin(); }
  catch (e) { toast('Save failed: ' + e.message, true); }
}

// ---------- events ----------
document.addEventListener('click', async ev => {
  const el = ev.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, id = el.dataset.id;
  switch (a) {
    case 'pick': if (!el.classList.contains('scanning')) $('#file').click(); break;
    case 'tog': { const on = S.scan.strat.has(id); on ? S.scan.strat.delete(id) : S.scan.strat.add(id); el.classList.toggle('on', !on); countSel(); persistScan(); break; }
    case 'all': META.strategies.forEach(s => { if (s.id !== 'other') S.scan.strat.add(s.id); }); $$('.tile').forEach(x => x.classList.add('on')); countSel(); persistScan(); break;
    case 'none': S.scan.strat.clear(); $$('.tile').forEach(x => x.classList.remove('on')); countSel(); persistScan(); break;
    case 'mk': S.scan.market = id; $$('#mk button').forEach(b => b.classList.toggle('on', b.dataset.id === id)); { const m = META.markets.find(x => x.id === id); $('#symlist').innerHTML = m.examples.map(x => `<option value="${esc(x)}">`).join(''); $('#symbol').placeholder = m.examples[0]; } persistScan(); break;
    case 'tf': S.scan.tf = id; $$('#tf button').forEach(b => b.classList.toggle('on', b.dataset.id === id)); persistScan(); break;
    case 'scan': doScan(); break;
    case 'copyplan': copyPlan(); break;
    case 'unlock': unlock($('#gatecode')); break;
    case 'sstrat': S.sig.strategy = id; loadSignals(); break;
    case 'stf': S.sig.tf = id; loadSignals(); break;
    case 'smk': S.sig.market = id; loadSignals(); break;
    case 'smine': S.sig.mine = !S.sig.mine; loadSignals(); break;
    case 'sset': try { await api('/api/signals/' + id, { method: 'PATCH', body: { status: el.dataset.st } }); loadSignals(); } catch (e) { toast('Not allowed', true); } break;
    case 'sdel': if (confirm('Delete this signal?')) { try { await api('/api/signals/' + id, { method: 'DELETE' }); loadSignals(); } catch (e) { toast('Not allowed', true); } } break;
    // admin
    case 'asetup': try { await api('/api/admin/setup', { method: 'POST', body: { code: $('#setupcode').value, password: $('#pw1').value } }); viewAdmin(); } catch (e) { $('#amsg').textContent = ({ bad_setup_code: 'Wrong setup code.', password_too_short: 'Use at least 8 characters.', rate_limited: 'Too many tries, wait a few minutes.' })[e.code] || e.message; } break;
    case 'alogin': try { await api('/api/admin/login', { method: 'POST', body: { password: $('#pw1').value } }); viewAdmin(); } catch (e) { $('#amsg').textContent = e.code === 'rate_limited' ? 'Too many tries, wait a few minutes.' : 'Wrong password.'; } break;
    case 'alogout': await api('/api/admin/logout', { method: 'POST', body: {} }); viewAdmin(); break;
    case 'asave': adminSave(); break;
    case 'apw': try { await api('/api/admin/password', { method: 'POST', body: { current: $('#curpw').value, password: $('#newpw').value } }); toast('Password changed'); $('#curpw').value = $('#newpw').value = ''; } catch (e) { toast('Failed: check current password / length', true); } break;
    case 'addmodel': syncAdminDraft(); S.admin.cfg.models.push({ provider: 'openrouter', model: '', tier: 'free', enabled: true }); paintAdmin(); break;
    case 'mdel': syncAdminDraft(); { const i = $$('#models .mrow').indexOf(el.closest('.mrow')); S.admin.cfg.models.splice(i, 1); paintAdmin(); } break;
    case 'mup': case 'mdown': syncAdminDraft(); { const i = $$('#models .mrow').indexOf(el.closest('.mrow')), j = a === 'mup' ? i - 1 : i + 1, m = S.admin.cfg.models; if (j >= 0 && j < m.length) { [m[i], m[j]] = [m[j], m[i]]; paintAdmin(); } } break;
    case 'mtest': { const row = el.closest('.mrow'), out = $('.mres', row); out.textContent = '…'; out.className = 'small mres';
      try { const r = await api('/api/admin/test', { method: 'POST', body: { provider: $('[data-f=provider]', row).value, model: $('[data-f=model]', row).value } }); out.textContent = r.ok ? `OK ${r.ms}ms` : r.error; out.className = 'small mres ' + (r.ok ? 'ok' : 'err'); } catch (e) { out.textContent = e.message; out.className = 'small mres err'; } break; }
    case 'addcode': syncAdminDraft(); { const b = new Uint8Array(5); crypto.getRandomValues(b); S.admin.cfg.accessCodes.push({ code: [...b].map(x => x.toString(36).padStart(2, '0')).join('').slice(0, 8).toUpperCase(), tier: 'free', label: '' }); paintAdmin(); } break;
    case 'cdel': syncAdminDraft(); { const i = $$('#codes > .row').indexOf(el.closest('.row')); S.admin.cfg.accessCodes.splice(i, 1); paintAdmin(); } break;
  }
});
document.addEventListener('keydown', ev => { if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList && ev.target.classList.contains('tile')) { ev.preventDefault(); ev.target.click(); } if (ev.key === 'Enter' && ev.target.id === 'pw1') { const b = $('[data-act=alogin]') || $('[data-act=asetup]'); if (b) b.click(); } });
document.addEventListener('change', ev => {
  if (ev.target.id === 'langsel') { S.lang = ev.target.value; LS.set('lang', S.lang); shell(); }
  if (ev.target.id === 'file') loadFile(ev.target.files[0]);
});
document.addEventListener('input', ev => { if (ev.target.id === 'symbol') { S.scan.symbol = ev.target.value; LS.set('symbol', S.scan.symbol); } });
window.addEventListener('paste', ev => { if (route() !== 'scan' || !ev.clipboardData) return; for (const it of ev.clipboardData.items) { if (it.type.startsWith('image/')) { loadFile(it.getAsFile()); break; } } });
document.addEventListener('dragover', ev => { if ($('#drop')) ev.preventDefault(); });
document.addEventListener('drop', ev => { if ($('#drop') && ev.dataTransfer.files[0]) { ev.preventDefault(); loadFile(ev.dataTransfer.files[0]); } });

boot();
})();
