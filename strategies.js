'use strict';
// Shared catalogue: strategies, timeframes, markets, languages.
// To add a strategy, add a line here (pick an existing icon id from public/app.js ICONS).

const TIMEFRAMES = ['1m', '5m', '15m', '30m', '1h', '4h'];

const MARKETS = [
  { id: 'forex', name: 'Forex', examples: ['EURUSD', 'GBPUSD', 'USDJPY', 'GBPJPY', 'AUDUSD', 'USDZAR'] },
  { id: 'metals', name: 'Metals', examples: ['XAUUSD', 'XAGUSD'] },
  { id: 'indices', name: 'Indices', examples: ['US30', 'NAS100', 'SPX500', 'GER40', 'UK100'] },
  { id: 'crypto', name: 'Crypto', examples: ['BTCUSDT', 'ETHUSDT', 'SOLUSDT', 'XRPUSDT'] },
  { id: 'synthetics', name: 'Synthetics', examples: ['Volatility 75 Index', 'Volatility 100 Index', 'Boom 1000 Index', 'Crash 1000 Index', 'Step Index'] },
];

const G_PAT = 'Chart patterns';
const G_SMC = 'Smart money';
const G_PA = 'Price action';
const G_IND = 'Trend & indicators';
const G_ADV = 'Advanced';

const STRATEGIES = [
  // Chart patterns
  { id: 'asc_triangle', name: 'Ascending triangle', group: G_PAT, icon: 'asc_tri' },
  { id: 'desc_triangle', name: 'Descending triangle', group: G_PAT, icon: 'desc_tri' },
  { id: 'sym_triangle', name: 'Symmetrical triangle', group: G_PAT, icon: 'sym_tri' },
  { id: 'head_shoulders', name: 'Head and shoulders', group: G_PAT, icon: 'hs' },
  { id: 'inv_head_shoulders', name: 'Inverse head and shoulders', group: G_PAT, icon: 'ihs' },
  { id: 'bull_flag', name: 'Bull flag', group: G_PAT, icon: 'bull_flag' },
  { id: 'bear_flag', name: 'Bear flag', group: G_PAT, icon: 'bear_flag' },
  { id: 'rising_wedge', name: 'Rising wedge (bearish)', group: G_PAT, icon: 'rising_wedge' },
  { id: 'falling_wedge', name: 'Falling wedge (bullish)', group: G_PAT, icon: 'falling_wedge' },
  { id: 'double_top', name: 'Double top', group: G_PAT, icon: 'double_top' },
  { id: 'double_bottom', name: 'Double bottom', group: G_PAT, icon: 'double_bottom' },
  { id: 'triple_top', name: 'Triple top', group: G_PAT, icon: 'triple_top' },
  { id: 'triple_bottom', name: 'Triple bottom', group: G_PAT, icon: 'triple_bottom' },
  { id: 'rectangle', name: 'Rectangle / range', group: G_PAT, icon: 'range' },
  { id: 'cup_handle', name: 'Cup and handle', group: G_PAT, icon: 'cup' },
  { id: 'pennant', name: 'Pennant', group: G_PAT, icon: 'pennant' },
  // Smart money
  { id: 'smc', name: 'SMC (Smart Money Concepts)', group: G_SMC, icon: 'smc' },
  { id: 'ict', name: 'ICT (kill zones, OTE, PD arrays)', group: G_SMC, icon: 'ict' },
  { id: 'liquidity_sweep', name: 'Liquidity sweep / stop hunt', group: G_SMC, icon: 'sweep' },
  { id: 'delta', name: 'Delta / order flow (needs footprint)', group: G_SMC, icon: 'delta' },
  { id: 'bos_choch', name: 'Break of structure / CHoCH', group: G_SMC, icon: 'bos' },
  { id: 'order_block', name: 'Order block', group: G_SMC, icon: 'ob' },
  { id: 'breaker_block', name: 'Breaker / mitigation block', group: G_SMC, icon: 'breaker' },
  { id: 'fvg', name: 'Fair value gap (FVG) fill', group: G_SMC, icon: 'fvg' },
  { id: 'supply_demand', name: 'Supply & demand zones', group: G_SMC, icon: 'zone' },
  { id: 'wyckoff', name: 'Wyckoff accumulation / distribution', group: G_SMC, icon: 'wyckoff' },
  // Price action
  { id: 'sr', name: 'Support & resistance', group: G_PA, icon: 'sr' },
  { id: 'trendline', name: 'Trendline / channel', group: G_PA, icon: 'trend' },
  { id: 'fibonacci', name: 'Fibonacci retracement', group: G_PA, icon: 'fib' },
  { id: 'break_retest', name: 'Break and retest', group: G_PA, icon: 'retest' },
  { id: 'orb', name: 'Opening range breakout', group: G_PA, icon: 'orb' },
  // Indicators
  { id: 'supertrend', name: 'Supertrend', group: G_IND, icon: 'supertrend' },
  { id: 'ma_cross', name: 'Moving average cross (50/200)', group: G_IND, icon: 'ma' },
  { id: 'vwap', name: 'VWAP', group: G_IND, icon: 'vwap' },
  { id: 'rsi_div', name: 'RSI divergence', group: G_IND, icon: 'rsi' },
  { id: 'bollinger_mr', name: 'Bollinger mean reversion', group: G_IND, icon: 'bb' },
  // Advanced
  { id: 'elliott', name: 'Elliott wave', group: G_ADV, icon: 'elliott' },
  { id: 'harmonic', name: 'Harmonic (Gartley, Bat, Butterfly)', group: G_ADV, icon: 'harmonic' },
  { id: 'other', name: 'Other (AI-found)', group: G_ADV, icon: 'spark' },
];

const LANGUAGES = [
  ['en', 'English'], ['es', 'Español'], ['fr', 'Français'], ['pt', 'Português'], ['ar', 'العربية'],
  ['vi', 'Tiếng Việt'], ['hi', 'हिन्दी'], ['zh', '中文'], ['sw', 'Kiswahili'], ['de', 'Deutsch'],
  ['it', 'Italiano'], ['ru', 'Русский'], ['tr', 'Türkçe'], ['id', 'Bahasa Indonesia'], ['ur', 'اردو'],
  ['af', 'Afrikaans'], ['zu', 'isiZulu'], ['ja', '日本語'], ['ko', '한국어'], ['th', 'ไทย'],
];

module.exports = { TIMEFRAMES, MARKETS, STRATEGIES, LANGUAGES };
