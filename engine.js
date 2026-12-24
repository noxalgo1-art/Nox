/* ============================================================================
   ENGINE.JS — Store, Firebase Auth (Project: trading-app-109e8) + Strict
               Per-Gmail & Guest Isolated Vault, Technical Indicators Math,
               Real DataFeed (Twelve Data API 5,000-Bar Deep History +
               Unlimited Left-Scroll Pagination + Latest OHLC Sync +
               Weekend/Flat Candle Removal + Binance Crypto), Full TradingView
               Drawing Catalog, MT5 Engine & CSV Exporter
   ============================================================================ */

(function () {
  'use strict';

  /* --------------------------------------------------------------------------
     1. FIREBASE CONFIG & INITIALIZATION (REUSE FIREBASE-CONFIG.JS IF LOADED)
     -------------------------------------------------------------------------- */
  const FIREBASE_CONFIG = {
    apiKey: 'AIzaSyD3YEeGy0YZsWc0vpof0EEnQUnUjsol1-o',
    authDomain: 'trading-app-109e8.firebaseapp.com',
    projectId: 'trading-app-109e8',
    storageBucket: 'trading-app-109e8.firebasestorage.app',
    messagingSenderId: '275553216670',
    appId: '1:275553216670:web:aff87c53d1b30bb675738f',
    measurementId: 'G-8D8MLG7M7X'
  };

  let fbApp = window.TVFirebase?.app || null;
  let fbAuth = window.TVFirebase?.auth || null;
  let fbDb = window.TVFirebase?.db || null;
  let googleProvider = window.TVFirebase?.googleProvider || null;

  try {
    if (window.firebase && firebase.apps) {
      if (!fbApp) fbApp = firebase.apps.length ? firebase.app() : firebase.initializeApp(FIREBASE_CONFIG);
      if (!fbAuth) fbAuth = firebase.auth();
      if (!googleProvider) {
        googleProvider = new firebase.auth.GoogleAuthProvider();
        googleProvider.addScope('email');
        googleProvider.addScope('profile');
        googleProvider.setCustomParameters({ prompt: 'select_account' });
      }
      if (!fbDb) {
        try { fbDb = firebase.firestore(); } catch (_) { fbDb = null; }
      }
    }
  } catch (_) {
    fbAuth = null;
    fbDb = null;
  }

  window.TVFirebase = Object.assign({}, window.TVFirebase || {}, {
    config: FIREBASE_CONFIG,
    app: fbApp,
    auth: fbAuth,
    db: fbDb,
    googleProvider,
    isReady: Boolean(fbApp && fbAuth)
  });

  /* --------------------------------------------------------------------------
     2. CENTRAL STORE & COMPLETE TRADINGVIEW CATALOGS
     -------------------------------------------------------------------------- */
  const STORAGE_KEYS = {
    WATCHLIST: 'tvfb_watchlist_v2',
    MULTI_WL: 'tvfb_multi_watchlists_v1',
    CUSTOM_SYMS: 'tvfb_custom_symbols_v1',
    DRAWINGS: 'tvfb_drawings_v2',
    INDICATORS: 'tvfb_indicators_v1',
    SETTINGS: 'tvfb_settings_v1',
    TEMPLATES: 'tvfb_templates_v1',
    TOOL_TEMPLATES: 'tvfb_tool_templates_v2',
    STARRED: 'tvfb_starred_v2',
    THEME: 'tvfb_theme_v1',
    MT5: 'tvfb_mt5_v2',
    RESUME: 'tvfb_resume_session_v1',
    TWELVE_KEY: 'tvfb_twelvedata_apikey_v1',
    GUEST_ACTIVE: 'tvfb_guest_mode_active_v1'
  };

  const DEFAULT_WATCHLIST = [
    'XAUUSD', 'BTCUSD', 'SOLUSD', 'ETHUSD', 'EURUSD', 'GBPUSD',
    'USDJPY', 'AUDUSD', 'USDCAD', 'USDCHF', 'NZDUSD', 'XAGUSD',
    'USOIL', 'UKOIL', 'NAS100', 'SPX500', 'GER40', 'AAPL', 'TSLA', 'NVDA'
  ];

  const DEFAULT_SYMBOLS_META = {
    XAUUSD: { sym: 'XAUUSD', tvSym: 'OANDA:XAUUSD', desc: 'Gold Spot / U.S. Dollar', cat: 'Metals', prec: 2, badge: 'Au', badgeCol: '#F59E0B', contractSize: 100 },
    XAGUSD: { sym: 'XAGUSD', tvSym: 'OANDA:XAGUSD', desc: 'Silver Spot / U.S. Dollar', cat: 'Metals', prec: 3, badge: 'Ag', badgeCol: '#94A3B8', contractSize: 5000 },
    BTCUSD: { sym: 'BTCUSD', tvSym: 'BINANCE:BTCUSDT', desc: 'Bitcoin / U.S. Dollar', cat: 'Crypto', prec: 2, badge: '₿', badgeCol: '#F7931A', contractSize: 1 },
    ETHUSD: { sym: 'ETHUSD', tvSym: 'BINANCE:ETHUSDT', desc: 'Ethereum / U.S. Dollar', cat: 'Crypto', prec: 2, badge: 'Ξ', badgeCol: '#627EEA', contractSize: 1 },
    SOLUSD: { sym: 'SOLUSD', tvSym: 'BINANCE:SOLUSDT', desc: 'Solana / U.S. Dollar', cat: 'Crypto', prec: 2, badge: 'SOL', badgeCol: '#14F195', contractSize: 1 },
    EURUSD: { sym: 'EURUSD', tvSym: 'OANDA:EURUSD', desc: 'Euro / U.S. Dollar', cat: 'Forex', prec: 5, badge: '€/$', badgeCol: '#2962FF', contractSize: 100000 },
    GBPUSD: { sym: 'GBPUSD', tvSym: 'OANDA:GBPUSD', desc: 'British Pound / U.S. Dollar', cat: 'Forex', prec: 5, badge: '£/$', badgeCol: '#8B5CF6', contractSize: 100000 },
    USDJPY: { sym: 'USDJPY', tvSym: 'OANDA:USDJPY', desc: 'U.S. Dollar / Japanese Yen', cat: 'Forex', prec: 3, badge: '$/¥', badgeCol: '#EF4444', contractSize: 100000 },
    AUDUSD: { sym: 'AUDUSD', tvSym: 'OANDA:AUDUSD', desc: 'Australian Dollar / U.S. Dollar', cat: 'Forex', prec: 5, badge: 'A$', badgeCol: '#10B981', contractSize: 100000 },
    USDCAD: { sym: 'USDCAD', tvSym: 'OANDA:USDCAD', desc: 'U.S. Dollar / Canadian Dollar', cat: 'Forex', prec: 5, badge: 'C$', badgeCol: '#F97316', contractSize: 100000 },
    USDCHF: { sym: 'USDCHF', tvSym: 'OANDA:USDCHF', desc: 'U.S. Dollar / Swiss Franc', cat: 'Forex', prec: 5, badge: 'CHF', badgeCol: '#EC4899', contractSize: 100000 },
    NZDUSD: { sym: 'NZDUSD', tvSym: 'OANDA:NZDUSD', desc: 'New Zealand Dollar / U.S. Dollar', cat: 'Forex', prec: 5, badge: 'NZ$', badgeCol: '#06B6D4', contractSize: 100000 },
    USOIL:  { sym: 'USOIL',  tvSym: 'TVC:USOIL',       desc: 'WTI Crude Oil Futures', cat: 'Commodities', prec: 2, badge: 'OIL', badgeCol: '#111827', contractSize: 1000 },
    UKOIL:  { sym: 'UKOIL',  tvSym: 'TVC:UKOIL',       desc: 'Brent Crude Oil Futures', cat: 'Commodities', prec: 2, badge: 'BRN', badgeCol: '#374151', contractSize: 1000 },
    NAS100: { sym: 'NAS100', tvSym: 'OANDA:NAS100USD', desc: 'US Tech 100 Index', cat: 'Indices', prec: 1, badge: 'NDX', badgeCol: '#3B82F6', contractSize: 1 },
    SPX500: { sym: 'SPX500', tvSym: 'OANDA:SPX500USD', desc: 'S&P 500 Index', cat: 'Indices', prec: 1, badge: 'SPX', badgeCol: '#2563EB', contractSize: 1 },
    GER40:  { sym: 'GER40',  tvSym: 'OANDA:DE30EUR',   desc: 'DAX 40 Germany Index', cat: 'Indices', prec: 1, badge: 'DAX', badgeCol: '#D97706', contractSize: 1 },
    AAPL:   { sym: 'AAPL',   tvSym: 'NASDAQ:AAPL',     desc: 'Apple Inc.', cat: 'Stocks', prec: 2, badge: 'APL', badgeCol: '#64748B', contractSize: 1 },
    TSLA:   { sym: 'TSLA',   tvSym: 'NASDAQ:TSLA',     desc: 'Tesla Inc.', cat: 'Stocks', prec: 2, badge: 'TSL', badgeCol: '#DC2626', contractSize: 1 },
    NVDA:   { sym: 'NVDA',   tvSym: 'NASDAQ:NVDA',     desc: 'NVIDIA Corporation', cat: 'Stocks', prec: 2, badge: 'NVD', badgeCol: '#16A34A', contractSize: 1 }
  };

  const DRAWING_CATALOG = [
    // 1. TOOLS TAB (Screenshot 1)
    { id: 'measure', name: 'Measure', cat: 'Tools', svg: `<svg viewBox="0 0 24 24"><path d="M21.3 8.7 8.7 21.3c-.8.8-2 .8-2.8 0L2.7 18.1c-.8-.8-.8-2 0-2.8L15.3 2.7c.8-.8 2-.8 2.8 0l3.2 3.2c.8.8.8 2 0 2.8Z"/><line x1="7" y1="11" x2="9" y2="13"/><line x1="10" y1="8" x2="12" y2="10"/><line x1="13" y1="5" x2="15" y2="7"/></svg>` },
    { id: 'eraser', name: 'Eraser', cat: 'Tools', svg: `<svg viewBox="0 0 24 24"><path d="M7 20h10"/><path d="M5 14l9-9 5 5-9 9H7l-2-2v-3z"/></svg>` },
    { id: 'keep_drawing', name: 'Keep drawing', cat: 'Tools', isAction: true, svg: `<svg viewBox="0 0 24 24"><path d="M12 19l7-7 3 3-7 7H12v-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18"/><rect x="14" y="15" width="6" height="5" rx="1"/></svg>` },
    { id: 'hide_all_drawings', name: 'Hide drawings', cat: 'Tools', isAction: true, svg: `<svg viewBox="0 0 24 24"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/><line x1="4" y1="20" x2="20" y2="4"/></svg>` },
    { id: 'lock_all_drawings', name: 'Lock all drawings', cat: 'Tools', isAction: true, svg: `<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>` },
    { id: 'magnet_mode', name: 'Weak magnet', cat: 'Tools', isAction: true, svg: `<svg viewBox="0 0 24 24"><path d="M6 4v8a6 6 0 0 0 12 0V4"/><line x1="6" y1="8" x2="9" y2="8"/><line x1="15" y1="8" x2="18" y2="8"/></svg>` },
    { id: 'remove_all_drawings', name: 'Remove all drawings', cat: 'Tools', isAction: true, svg: `<svg viewBox="0 0 24 24"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>` },
    { id: 'zoom_in', name: 'Zoom In', cat: 'Tools', isAction: true, svg: `<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/></svg>` },
    { id: 'zoom_out', name: 'Zoom Out', cat: 'Tools', isAction: true, svg: `<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/></svg>` },

    // 2. TREND TOOLS TAB (Screenshot 2)
    { id: 'trend', name: 'Trendline', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="4" y1="20" x2="20" y2="4"/><circle cx="4" cy="20" r="2"/><circle cx="20" cy="4" r="2"/></svg>` },
    { id: 'ray', name: 'Ray', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="4" y1="18" x2="21" y2="5"/><circle cx="4" cy="18" r="2"/><circle cx="12" cy="12" r="2"/></svg>` },
    { id: 'infoline', name: 'Info line', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="4" y1="19" x2="18" y2="5"/><circle cx="4" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><rect x="14" y="13" width="6" height="5" rx="1"/></svg>` },
    { id: 'extendedline', name: 'Extended line', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="2" y1="21" x2="22" y2="3"/><circle cx="8" cy="15.5" r="2"/><circle cx="16" cy="8.5" r="2"/></svg>` },
    { id: 'trendangle', name: 'Trend angle', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="4" y1="18" x2="20" y2="18"/><line x1="4" y1="18" x2="19" y2="6"/><path d="M11 18a7 7 0 0 0-2-4.8"/></svg>` },
    { id: 'hline', name: 'Horizontal line', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="2" y1="12" x2="22" y2="12"/><circle cx="12" cy="12" r="2"/></svg>` },
    { id: 'hray', name: 'Horizontal ray', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><line x1="7" y1="12" x2="22" y2="12"/></svg>` },
    { id: 'vline', name: 'Vertical line', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="12" y1="2" x2="12" y2="22"/><circle cx="12" cy="12" r="2"/></svg>` },
    { id: 'crossline', name: 'Crossline', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="2" y1="12" x2="22" y2="12"/><line x1="12" y1="2" x2="12" y2="22"/><circle cx="12" cy="12" r="2"/></svg>` },
    { id: 'channel', name: 'Parallel channel', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="3" y1="15" x2="19" y2="4"/><line x1="5" y1="20" x2="21" y2="9"/></svg>` },
    { id: 'regression_trend', name: 'Regression trend', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="4" y1="16" x2="20" y2="6"/><line x1="4" y1="20" x2="20" y2="10"/><line x1="4" y1="18" x2="20" y2="8" stroke-dasharray="2 2"/><line x1="4" y1="16" x2="4" y2="20"/><line x1="20" y1="6" x2="20" y2="10"/></svg>` },
    { id: 'flat_top_bottom', name: 'Flat top/bottom', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="4" y1="8" x2="20" y2="8"/><line x1="4" y1="18" x2="20" y2="12"/><circle cx="4" cy="8" r="1.5"/><circle cx="20" cy="8" r="1.5"/><circle cx="20" cy="12" r="1.5"/></svg>` },
    { id: 'disjoint_channel', name: 'Disjoint channel', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="4" y1="10" x2="20" y2="5"/><line x1="4" y1="15" x2="20" y2="20"/><circle cx="4" cy="10" r="1.5"/><circle cx="20" cy="5" r="1.5"/><circle cx="20" cy="20" r="1.5"/></svg>` },
    { id: 'pitchfork', name: 'Pitchfork', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="4" y1="20" x2="20" y2="4"/><line x1="10" y1="6" x2="21" y2="17"/><line x1="6" y1="10" x2="17" y2="21"/></svg>` },
    { id: 'schiff_pitchfork', name: 'Schiff pitchfork', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="4" y1="16" x2="20" y2="5"/><line x1="9" y1="7" x2="21" y2="16"/><line x1="5" y1="12" x2="17" y2="21"/></svg>` },
    { id: 'mod_schiff_pitchfork', name: 'Modified Schiff pitchfork', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="5" y1="18" x2="20" y2="6"/><line x1="11" y1="6" x2="21" y2="16"/><line x1="6" y1="11" x2="16" y2="21"/></svg>` },
    { id: 'inside_pitchfork', name: 'Inside pitchfork', cat: 'Trend', svg: `<svg viewBox="0 0 24 24"><line x1="5" y1="19" x2="16" y2="4"/><line x1="10" y1="18" x2="19" y2="6"/><line x1="4" y1="14" x2="13" y2="3"/></svg>` },

    // 3. GANN AND FIBONACCI TAB (Screenshot 3)
    { id: 'fib', name: 'Fib retracement', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><line x1="3" y1="5" x2="21" y2="5"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="3" y1="20" x2="21" y2="20"/></svg>` },
    { id: 'fibext', name: 'Trend-based fib extension', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><polyline points="4,15 11,6 16,12"/><line x1="9" y1="15" x2="21" y2="15"/><line x1="9" y1="19" x2="21" y2="19"/></svg>` },
    { id: 'fibchannel', name: 'Fib channel', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><line x1="3" y1="14" x2="20" y2="4"/><line x1="3" y1="18" x2="20" y2="8"/><line x1="3" y1="22" x2="20" y2="12"/></svg>` },
    { id: 'fib_timezone', name: 'Fib time zone', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><line x1="5" y1="4" x2="5" y2="20"/><line x1="9" y1="4" x2="9" y2="20"/><line x1="14" y1="4" x2="14" y2="20"/><line x1="20" y1="4" x2="20" y2="20"/></svg>` },
    { id: 'fib_speed_fan', name: 'Fib speed resistance fan', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14"/><line x1="5" y1="19" x2="19" y2="5"/><line x1="5" y1="19" x2="19" y2="11"/><line x1="5" y1="19" x2="13" y2="5"/></svg>` },
    { id: 'fib_trend_time', name: 'Trend-based fib time', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><polyline points="4,9 9,17 14,12"/><line x1="14" y1="4" x2="14" y2="20"/><line x1="18" y1="4" x2="18" y2="20"/><line x1="21" y1="4" x2="21" y2="20"/></svg>` },
    { id: 'fib_circles', name: 'Fib circles', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="12" r="2.5"/></svg>` },
    { id: 'fib_spiral', name: 'Fib spiral', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><path d="M12 12c0-1.5 1.5-2.5 3-2.5 2.5 0 4 2 4 4.5 0 3.5-3 6-6.5 6-4.5 0-8-3.5-8-8 0-5.5 4.5-9.5 10-9.5"/></svg>` },
    { id: 'fib_speed_arcs', name: 'Fib speed resistance arcs', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><path d="M4 8a8 8 0 0 0 16 0"/><path d="M7 8a5 5 0 0 0 10 0"/><path d="M10 8a2 2 0 0 0 4 0"/></svg>` },
    { id: 'fib_wedge', name: 'Fib wedge', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><line x1="6" y1="19" x2="6" y2="5"/><line x1="6" y1="19" x2="20" y2="19"/><path d="M6 9a10 10 0 0 1 10 10"/><path d="M6 13a6 6 0 0 1 6 6"/></svg>` },
    { id: 'pitchfan', name: 'Pitchfan', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><line x1="5" y1="18" x2="19" y2="6"/><line x1="5" y1="18" x2="20" y2="11"/><line x1="5" y1="18" x2="14" y2="4"/><line x1="5" y1="18" x2="20" y2="16"/></svg>` },
    { id: 'gannbox', name: 'Gann box', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="12" y1="4" x2="12" y2="20"/></svg>` },
    { id: 'gann_fixed_square', name: 'Gann fixed square', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16"/><line x1="4" y1="4" x2="20" y2="20"/><line x1="20" y1="4" x2="4" y2="20"/><circle cx="12" cy="12" r="5"/></svg>` },
    { id: 'gann_square', name: 'Gann square', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16"/><line x1="4" y1="20" x2="20" y2="4"/><line x1="4" y1="12" x2="12" y2="4"/><line x1="12" y1="20" x2="20" y2="12"/></svg>` },
    { id: 'gann_fan', name: 'Gann fan', cat: 'Fib & Gann', svg: `<svg viewBox="0 0 24 24"><line x1="4" y1="19" x2="11" y2="4"/><line x1="4" y1="19" x2="16" y2="5"/><line x1="4" y1="19" x2="20" y2="9"/><line x1="4" y1="19" x2="20" y2="15"/><line x1="4" y1="19" x2="20" y2="19"/></svg>` },

    // 4. PATTERNS TAB (Screenshot 4)
    { id: 'xabcd', name: 'XABCD pattern', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><polyline points="3,17 7,7 12,14 17,5 21,16"/><line x1="7" y1="7" x2="17" y2="5" stroke-dasharray="2 2"/><line x1="3" y1="17" x2="12" y2="14" stroke-dasharray="2 2"/></svg>` },
    { id: 'cypher', name: 'Cypher pattern', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><polyline points="3,16 8,6 13,13 17,9 21,17"/><line x1="8" y1="6" x2="17" y2="9" stroke-dasharray="2 2"/></svg>` },
    { id: 'headshoulders', name: 'Head and shoulders', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><polyline points="2,16 6,11 9,14 12,6 15,14 18,11 22,16"/><line x1="4" y1="14" x2="20" y2="14" stroke-dasharray="2 2"/></svg>` },
    { id: 'abcd', name: 'ABCD pattern', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><polyline points="4,17 9,7 15,15 20,6"/><line x1="4" y1="17" x2="15" y2="15" stroke-dasharray="2 2"/><line x1="9" y1="7" x2="20" y2="6" stroke-dasharray="2 2"/></svg>` },
    { id: 'triangle_pattern', name: 'Triangle pattern', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><polygon points="5,6 20,12 5,18"/><polyline points="5,6 10,16 14,9 20,12"/></svg>` },
    { id: 'three_drives', name: 'Three drives pattern', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><polyline points="3,18 6,11 9,15 12,8 15,13 18,5 21,11"/></svg>` },
    { id: 'elliott12345', name: 'Elliott impulse wave (12345)', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><polyline points="3,18 7,9 10,14 15,5 18,12 21,4"/></svg>` },
    { id: 'elliottabc', name: 'Elliott correction wave (ABC)', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><polyline points="4,7 10,18 15,11 20,19"/></svg>` },
    { id: 'elliott_triangle', name: 'Elliott triangle wave (ABCDE)', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><polyline points="3,17 7,7 11,16 15,9 18,14 21,11"/></svg>` },
    { id: 'elliott_double_combo', name: 'Elliott double combo (WXY)', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><polyline points="3,16 8,8 13,15 19,7"/></svg>` },
    { id: 'elliott_triple_combo', name: 'Elliott triple combo (WXYXZ)', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><polyline points="2,17 6,9 10,16 14,8 18,15 22,7"/></svg>` },
    { id: 'cyclic_lines', name: 'Cyclic lines', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><line x1="5" y1="4" x2="5" y2="20"/><line x1="10" y1="4" x2="10" y2="20"/><line x1="15" y1="4" x2="15" y2="20"/><line x1="20" y1="4" x2="20" y2="20"/></svg>` },
    { id: 'time_cycles', name: 'Time cycles', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><path d="M3 16a4.5 4.5 0 0 1 9 0"/><path d="M12 16a4.5 4.5 0 0 1 9 0"/></svg>` },
    { id: 'sine_line', name: 'Sine line', cat: 'Patterns', svg: `<svg viewBox="0 0 24 24"><path d="M3 12c2.5-7 6.5-7 9 0s6.5 7 9 0"/></svg>` },

    // 5. FORECASTING AND MEASUREMENT TAB (Screenshot 5)
    { id: 'long', name: 'Long position', cat: 'Prediction', svg: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="7" fill="rgba(8,153,129,0.25)"/><rect x="4" y="11" width="16" height="9" fill="rgba(242,54,69,0.25)"/><line x1="4" y1="11" x2="20" y2="11"/></svg>` },
    { id: 'short', name: 'Short position', cat: 'Prediction', svg: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="9" fill="rgba(242,54,69,0.25)"/><rect x="4" y="13" width="16" height="7" fill="rgba(8,153,129,0.25)"/><line x1="4" y1="13" x2="20" y2="13"/></svg>` },
    { id: 'forecast', name: 'Forecast', cat: 'Prediction', svg: `<svg viewBox="0 0 24 24"><polyline points="3,17 11,11 20,6"/><polyline points="16,6 20,6 20,10"/></svg>` },
    { id: 'bar_pattern', name: 'Bars pattern', cat: 'Prediction', svg: `<svg viewBox="0 0 24 24"><line x1="6" y1="6" x2="6" y2="18"/><rect x="4.5" y="9" width="3" height="6"/><line x1="12" y1="4" x2="12" y2="16"/><rect x="10.5" y="7" width="3" height="6"/><line x1="18" y1="8" x2="18" y2="20"/><rect x="16.5" y="11" width="3" height="6"/></svg>` },
    { id: 'ghost_feed', name: 'Ghost feed', cat: 'Prediction', svg: `<svg viewBox="0 0 24 24"><line x1="7" y1="8" x2="7" y2="18" stroke-dasharray="2 2"/><rect x="5.5" y="10" width="3" height="5"/><line x1="15" y1="5" x2="15" y2="15" stroke-dasharray="2 2"/><rect x="13.5" y="7" width="3" height="5"/></svg>` },
    { id: 'sector', name: 'Projection / Sector', cat: 'Prediction', svg: `<svg viewBox="0 0 24 24"><path d="M5 19V5A14 14 0 0 1 19 19Z"/></svg>` },
    { id: 'anchored_vwap', name: 'Anchored VWAP', cat: 'Prediction', svg: `<svg viewBox="0 0 24 24"><circle cx="6" cy="14" r="2"/><path d="M6 14C10 13 14 9 20 6"/></svg>` },
    { id: 'fixed_volume_profile', name: 'Fixed range volume profile', cat: 'Prediction', svg: `<svg viewBox="0 0 24 24"><line x1="5" y1="4" x2="5" y2="20"/><line x1="19" y1="4" x2="19" y2="20"/><rect x="5" y="6" width="7" height="2.5"/><rect x="5" y="10.5" width="11" height="2.5"/><rect x="5" y="15" width="6" height="2.5"/></svg>` },
    { id: 'anchored_volume_profile', name: 'Anchored volume profile', cat: 'Prediction', svg: `<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><rect x="9" y="6" width="8" height="2.5"/><rect x="9" y="10.5" width="11" height="2.5"/><rect x="9" y="15" width="6" height="2.5"/></svg>` },
    { id: 'pricerange', name: 'Price range', cat: 'Prediction', svg: `<svg viewBox="0 0 24 24"><line x1="6" y1="5" x2="18" y2="5"/><line x1="6" y1="19" x2="18" y2="19"/><line x1="12" y1="5" x2="12" y2="19"/></svg>` },
    { id: 'daterange', name: 'Date range', cat: 'Prediction', svg: `<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12"/><line x1="8" y1="6" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="18"/></svg>` },
    { id: 'measure_range', name: 'Date and price range', cat: 'Prediction', svg: `<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12"/><line x1="12" y1="6" x2="12" y2="18"/><line x1="4" y1="12" x2="20" y2="12"/></svg>` },

    // 6. GEOMETRIC SHAPES TAB (Screenshot 6)
    { id: 'brush', name: 'Brush', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><path d="M18 4l2 2-9 9-3 1 1-3 9-9z"/><path d="M4 20c2-2 4-1 5-3"/></svg>` },
    { id: 'highlighter', name: 'Highlighter', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><rect x="6" y="13" width="12" height="5" rx="1" transform="rotate(-35 12 15)"/><line x1="4" y1="20" x2="10" y2="20"/></svg>` },
    { id: 'arrow_marker', name: 'Arrow marker', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><path d="M5 19L19 5"/><polyline points="11 5 19 5 19 13"/></svg>` },
    { id: 'arrow', name: 'Arrow', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><line x1="4" y1="20" x2="20" y2="4"/><polyline points="12 4 20 4 20 12"/></svg>` },
    { id: 'arrowup', name: 'Arrow mark up', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="6,11 12,5 18,11"/></svg>` },
    { id: 'arrowdown', name: 'Arrow mark down', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="6,13 12,19 18,13"/></svg>` },
    { id: 'rect', name: 'Rectangle', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><rect x="4" y="6" width="16" height="12" rx="1"/></svg>` },
    { id: 'rotated_rect', name: 'Rotated rectangle', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><polygon points="12,3 21,12 12,21 3,12"/></svg>` },
    { id: 'path', name: 'Path', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><polyline points="4,17 9,8 15,15 20,6"/><polyline points="16 6 20 6 20 10"/></svg>` },
    { id: 'circle', name: 'Circle', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/></svg>` },
    { id: 'ellipse', name: 'Ellipse', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="9" ry="5.5"/></svg>` },
    { id: 'polyline', name: 'Polyline', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><polygon points="6,5 18,6 20,17 9,19 4,12"/></svg>` },
    { id: 'triangle', name: 'Triangle', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><polygon points="12,4 21,19 3,19"/></svg>` },
    { id: 'arc', name: 'Arc', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><path d="M5 18C5 9 12 5 19 6"/><line x1="5" y1="18" x2="19" y2="6" stroke-dasharray="2 2"/></svg>` },
    { id: 'curve', name: 'Curve', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><path d="M4 18 Q 12 4 20 18" fill="none"/></svg>` },
    { id: 'double_curve', name: 'Double curve', cat: 'Shapes', svg: `<svg viewBox="0 0 24 24"><path d="M4 17C8 4 16 20 20 7" fill="none"/></svg>` },

    // 7. ANNOTATION TAB (Screenshot 7)
    { id: 'text', name: 'Text', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><line x1="5" y1="6" x2="19" y2="6"/><line x1="12" y1="6" x2="12" y2="19"/></svg>` },
    { id: 'anchored_text', name: 'Anchored text', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><line x1="4" y1="6" x2="16" y2="6"/><line x1="10" y1="6" x2="10" y2="18"/><circle cx="18" cy="16" r="2"/></svg>` },
    { id: 'note', name: 'Note', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="10" rx="2"/><line x1="12" y1="14" x2="12" y2="20"/><circle cx="12" cy="20" r="1.5"/></svg>` },
    { id: 'price_note', name: 'Price note', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="10" rx="2"/><line x1="12" y1="14" x2="12" y2="20"/><circle cx="12" cy="20" r="1.5"/></svg>` },
    { id: 'pin', name: 'Pin', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2"/></svg>` },
    { id: 'table', name: 'Table', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="1"/><line x1="4" y1="10" x2="20" y2="10"/><line x1="4" y1="14.5" x2="20" y2="14.5"/><line x1="10" y1="5" x2="10" y2="19"/></svg>` },
    { id: 'callout', name: 'Callout', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="11" rx="2"/><polyline points="9,15 7,20 12,15"/></svg>` },
    { id: 'comment', name: 'Comment', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><path d="M5 17H4a1 1 0 0 1-1-1V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8l-3 3v-2z"/></svg>` },
    { id: 'pricelabel', name: 'Price label', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><polygon points="4,7 17,7 21,12 17,17 4,17"/></svg>` },
    { id: 'signpost', name: 'Signpost', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="5"/><line x1="12" y1="14" x2="12" y2="21"/></svg>` },
    { id: 'flag', name: 'Flag mark', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><line x1="6" y1="4" x2="6" y2="20"/><polygon points="6,5 19,8 6,12"/></svg>` },
    { id: 'image', name: 'Image', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.5"/><polyline points="20 16 15 11 6 19"/></svg>` },
    { id: 'post', name: 'Post', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/></svg>` },
    { id: 'idea', name: 'Idea', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.8c.7.6 1.2 1.4 1.3 2.2h4.4c.1-.8.6-1.6 1.3-2.2A6 6 0 0 0 12 3z"/></svg>` },
    { id: 'fullscreen_action', name: 'Fullscreen Mode', cat: 'Annotation', svg: `<svg viewBox="0 0 24 24"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>` },

    // 8. VISUALS TAB (Screenshot 8)
    { id: 'emojis', name: 'Emojis', cat: 'Visuals', svg: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="9" cy="10" r="1"/><circle cx="15" cy="10" r="1"/><path d="M8.5 14.5a4 4 0 0 0 7 0"/></svg>` },
    { id: 'stickers', name: 'Stickers', cat: 'Visuals', svg: `<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 14a3.5 3.5 0 0 0 6 0"/></svg>` },
    { id: 'icons', name: 'Icons', cat: 'Visuals', svg: `<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/></svg>` }
  ];

  const CHART_TYPES_CATALOG = [
    { id: 'candles', name: 'Candles', svg: `<svg viewBox="0 0 24 24"><line x1="8" y1="3" x2="8" y2="21"/><rect x="5" y="7" width="6" height="10"/><line x1="17" y1="5" x2="17" y2="20"/><rect x="14" y="8" width="6" height="8"/></svg>` },
    { id: 'bars', name: 'Bars (OHLC)', svg: `<svg viewBox="0 0 24 24"><line x1="7" y1="4" x2="7" y2="20"/><line x1="4" y1="8" x2="7" y2="8"/><line x1="7" y1="15" x2="10" y2="15"/><line x1="17" y1="5" x2="17" y2="19"/><line x1="14" y1="13" x2="17" y2="13"/><line x1="17" y1="9" x2="20" y2="9"/></svg>` },
    { id: 'hollow', name: 'Hollow Candles', svg: `<svg viewBox="0 0 24 24"><line x1="8" y1="3" x2="8" y2="21"/><rect x="5" y="7" width="6" height="10" fill="none"/><line x1="17" y1="5" x2="17" y2="20"/><rect x="14" y="8" width="6" height="8"/></svg>` },
    { id: 'heikin', name: 'Heikin Ashi', svg: `<svg viewBox="0 0 24 24"><line x1="8" y1="4" x2="8" y2="20"/><rect x="5" y="8" width="6" height="8"/><line x1="17" y1="4" x2="17" y2="20"/><rect x="14" y="7" width="6" height="9"/></svg>` },
    { id: 'line', name: 'Line', svg: `<svg viewBox="0 0 24 24"><polyline points="3,17 9,11 14,14 21,6"/></svg>` },
    { id: 'area', name: 'Area', svg: `<svg viewBox="0 0 24 24"><polyline points="3,16 9,10 14,13 21,6"/><line x1="3" y1="20" x2="21" y2="20" stroke-dasharray="2 2"/></svg>` },
    { id: 'baseline', name: 'Baseline', svg: `<svg viewBox="0 0 24 24"><line x1="2" y1="12" x2="22" y2="12" stroke-dasharray="2 2"/><polyline points="3,16 9,8 15,15 21,7"/></svg>` }
  ];

  const INDICATOR_CATALOG = [
    { key: 'sessions', name: 'Trading Sessions', cat: 'Sessions', desc: 'Asian, London & New York Shaded Boxes + High/Low' },
    { key: 'killzones', name: 'ICT Killzones', cat: 'Sessions', desc: 'London Open, NY AM, Silver Bullet & NY PM Windows' },
    { key: 'pdhl', name: 'Prev Day High/Low', cat: 'Sessions', desc: 'Institutional PDH / PDL External Liquidity Levels' },
    { key: 'dol', name: 'Auto-Clearing Liquidity (DOL)', cat: 'Sessions', desc: 'Unswept PWH/PWL, Weekly/NY Open, Asia & London H/L (Auto-Clears when Swept)' },
    { key: 'supertrend', name: 'Supertrend (10, 3)', cat: 'Trend', desc: 'Dynamic ATR Trend Following Overlay' },
    { key: 'ema9', name: 'EMA (9)', cat: 'Trend', desc: 'Fast Scalping Exponential Moving Average • 9' },
    { key: 'ema20', name: 'EMA (20)', cat: 'Trend', desc: 'Exponential Moving Average • Period 20' },
    { key: 'ema50', name: 'EMA (50)', cat: 'Trend', desc: 'Exponential Moving Average • Period 50' },
    { key: 'ema200', name: 'EMA (200)', cat: 'Trend', desc: 'Long-term Trend Moving Average • 200' },
    { key: 'sma20', name: 'SMA (20)', cat: 'Trend', desc: 'Simple Moving Average • Period 20' },
    { key: 'sma50', name: 'SMA (50)', cat: 'Trend', desc: 'Simple Moving Average • Period 50' },
    { key: 'ichimoku', name: 'Ichimoku (9, 26)', cat: 'Trend', desc: 'Tenkan-sen & Kijun-sen Equilibrium Lines' },
    { key: 'pivots', name: 'Daily Pivots (P/R1/S1)', cat: 'Trend', desc: 'Classic Daily Floor Pivot Support & Resistance' },
    { key: 'psar', name: 'Parabolic SAR', cat: 'Trend', desc: 'Stop and Reverse Trend Dots' },
    { key: 'bb', name: 'Bollinger Bands (20, 2)', cat: 'Volatility', desc: 'Upper, Middle & Lower Volatility Bands' },
    { key: 'donchian', name: 'Donchian Channels (20)', cat: 'Volatility', desc: '20-Bar High, Mid & Low Breakout Bands' },
    { key: 'keltner', name: 'Keltner Channels (20)', cat: 'Volatility', desc: 'EMA 20 ± 2×ATR Volatility Envelope' },
    { key: 'atr', name: 'ATR (14)', cat: 'Volatility', desc: 'Average True Range Volatility' },
    { key: 'adx', name: 'ADX (14)', cat: 'Momentum', desc: 'Average Directional Trend & Momentum Strength' },
    { key: 'rsi', name: 'RSI (14)', cat: 'Momentum', desc: 'Relative Strength Index Oscillator' },
    { key: 'stoch', name: 'Stochastic (14, 3)', cat: 'Momentum', desc: '%K & %D Momentum Oscillator' },
    { key: 'macd', name: 'MACD (12, 26, 9)', cat: 'Momentum', desc: 'Moving Average Convergence Divergence' },
    { key: 'vwap', name: 'VWAP', cat: 'Volume', desc: 'Volume Weighted Average Price' },
    { key: 'vol', name: 'Volume Bars', cat: 'Volume', desc: 'Tick / Candle Volume Histogram' }
  ];

  const MT5_SERVERS_LIST = [
    'Exness-MT5Real9', 'Exness-MT5Trial7', 'ICMarketsSC-MT5-2',
    'XMGlobal-MT5 3', 'FBS-Real', 'OctaFX-Real', 'Pepperstone-Edge01', 'MetaQuotes-Demo'
  ];

  function createDefaultIndicators() {
    return {
      sessions: {
        enabled: false, hidden: false, tz: 'IST', opacity: 0.14,
        showLabels: true, showHighLow: true, showMidline: false, extendRight: false,
        asia:   { on: true,  label: 'Asia',     start: '05:30', end: '13:30', color: '#6366F1' },
        london: { on: true,  label: 'London',   start: '12:30', end: '21:30', color: '#10B981' },
        ny:     { on: true,  label: 'New York', start: '17:30', end: '02:30', color: '#F59E0B' },
        sydney: { on: false, label: 'Sydney',   start: '03:30', end: '12:30', color: '#EC4899' }
      },
      killzones: {
        enabled: false, hidden: false, tz: 'IST', opacity: 0.10, showLabels: true,
        asiaKz:   { on: false, label: 'Asia KZ',     start: '05:30', end: '09:30', color: '#6366F1' },
        londonKz: { on: true,  label: 'London Open', start: '12:30', end: '15:30', color: '#10B981' },
        nyAmKz:   { on: true,  label: 'NY AM KZ',    start: '17:30', end: '20:30', color: '#F59E0B' },
        nyPmKz:   { on: true,  label: 'NY PM KZ',    start: '23:00', end: '01:30', color: '#A855F7' }
      },
      pdhl: {
        enabled: false, hidden: false, showPdh: true, showPdl: true, showMid: false,
        pdhColor: '#F23645', pdlColor: '#089981', midColor: '#F59E0B', lineWidth: 1.5, dash: true
      },
      dol: {
        enabled: false, hidden: false, autoClearSwept: true,
        showWeekly: true, showWeeklyOpen: true, showNyOpen: true,
        showAsiaHL: true, showLondonHL: true,
        color: '#F59E0B', lineWidth: 1.15
      },
      supertrend: { enabled: false, hidden: false, period: 10, mult: 3, bullColor: '#089981', bearColor: '#F23645', lineWidth: 2 },
      ema9:   { enabled: false, hidden: false, period: 9,   source: 'close', color: '#06B6D4', lineWidth: 1.6 },
      ema20:  { enabled: false, hidden: false, period: 20,  source: 'close', color: '#2962FF', lineWidth: 1.7 },
      ema50:  { enabled: false, hidden: false, period: 50,  source: 'close', color: '#FF9800', lineWidth: 1.7 },
      ema200: { enabled: false, hidden: false, period: 200, source: 'close', color: '#E91E63', lineWidth: 2.0 },
      sma20:  { enabled: false, hidden: false, period: 20,  source: 'close', color: '#00BCD4', lineWidth: 1.6 },
      sma50:  { enabled: false, hidden: false, period: 50,  source: 'close', color: '#9C27B0', lineWidth: 1.6 },
      ichimoku: {
        enabled: false, hidden: false, conv: 9, base: 26, spanB: 52, showCloudLines: true,
        tenkanColor: '#2962FF', kijunColor: '#F23645', spanAColor: '#089981', spanBColor: '#EF5E3C', lineWidth: 1.4
      },
      pivots: {
        enabled: false, hidden: false, showR2S2: true,
        pColor: '#F59E0B', rColor: '#F23645', sColor: '#089981', lineWidth: 1.3
      },
      bb: {
        enabled: false, hidden: false, period: 20, mult: 2, source: 'close',
        upperColor: '#2962FF', midColor: '#FF9800', lowerColor: '#2962FF', lineWidth: 1.3
      },
      donchian: {
        enabled: false, hidden: false, period: 20,
        upperColor: '#10B981', midColor: '#94A3B8', lowerColor: '#F23645', lineWidth: 1.3
      },
      keltner: {
        enabled: false, hidden: false, period: 20, mult: 2,
        upperColor: '#38BDF8', midColor: '#0EA5E9', lowerColor: '#38BDF8', lineWidth: 1.3
      },
      vwap: { enabled: false, hidden: false, resetDaily: true, showBands: false, bandMult: 1.5, color: '#F59E0B', bandColor: '#38BDF8', lineWidth: 1.8 },
      psar: { enabled: false, hidden: false, step: 0.02, maxStep: 0.2, color: '#10B981', dotSize: 2.5 },
      adx:  { enabled: false, hidden: false, period: 14, showDI: false, color: '#EC4899', diPlusColor: '#089981', diMinusColor: '#F23645', lineWidth: 1.6 },
      rsi:  { enabled: false, hidden: false, period: 14, source: 'close', overbought: 70, oversold: 30, color: '#8B5CF6', lineWidth: 1.7 },
      stoch:{ enabled: false, hidden: false, kPeriod: 14, dPeriod: 3, smooth: 3, overbought: 80, oversold: 20, kColor: '#06B6D4', dColor: '#F97316', lineWidth: 1.5 },
      macd: { enabled: false, hidden: false, fast: 12, slow: 26, signal: 9, macdColor: '#2962FF', signalColor: '#FF9800', histUpColor: '#089981', histDownColor: '#F23645', lineWidth: 1.5 },
      atr:  { enabled: false, hidden: false, period: 14, color: '#F23645', lineWidth: 1.6 },
      vol:  { enabled: false, hidden: false, upColor: '#089981', downColor: '#F23645', opacity: 0.48 }
    };
  }

  function deepMergeIndicatorObj(base, saved) {
    if (!saved || typeof saved !== 'object') return base;
    const out = Object.assign({}, base);
    Object.keys(saved).forEach((k) => {
      const sv = saved[k];
      const bv = base[k];
      if (sv && typeof sv === 'object' && !Array.isArray(sv) && bv && typeof bv === 'object' && !Array.isArray(bv)) {
        out[k] = Object.assign({}, bv, sv);
      } else if (sv !== undefined) {
        out[k] = sv;
      }
    });
    return out;
  }

  function mergeIndicatorsWithDefaults(savedMap) {
    const defs = createDefaultIndicators();
    if (!savedMap || typeof savedMap !== 'object') return defs;
    Object.keys(defs).forEach((k) => {
      if (savedMap[k] && typeof savedMap[k] === 'object') {
        defs[k] = deepMergeIndicatorObj(defs[k], savedMap[k]);
      }
    });
    Object.keys(savedMap).forEach((k) => {
      if (k.startsWith('custom_ema_') || k.startsWith('custom_sma_') || k.startsWith('custom_wma_')) {
        const sv = savedMap[k];
        if (sv && typeof sv === 'object') {
          defs[k] = Object.assign({
            enabled: true, hidden: false, custom: true,
            kind: k.startsWith('custom_sma_') ? 'SMA' : (k.startsWith('custom_wma_') ? 'WMA' : 'EMA'),
            period: 21, source: 'close', color: '#F59E0B', lineWidth: 1.7
          }, sv);
        }
      }
    });
    return defs;
  }

  function createDefaultSettings() {
    return {
      showGrid: true, bodyEnabled: true, wickEnabled: true, borderEnabled: true,
      bodyBull: '#089981', bodyBear: '#F23645', wickBull: '#089981', wickBear: '#F23645',
      borderBull: '#089981', borderBear: '#F23645',
      htfToLtfProjection: true
    };
  }

  function createDefaultMT5() {
    return {
      connected: false, mode: 'metaapi', server: 'Exness-MT5Real9', login: '', password: '',
      metaApiToken: '', metaApiAccountId: '', bridgeUrl: 'http://127.0.0.1:8000',
      account: { balance: 0, equity: 0, margin: 0, freeMargin: 0, currency: 'USD' },
      positions: [], history: []
    };
  }

  function createDefaultResume() {
    return {
      activeNav: 'chart',
      layoutGrid: '1x1',
      selectedPaneIdx: 0,
      panes: [
        { sym: 'XAUUSD', tf: '60', chartStyle: 'candles' },
        { sym: 'EURUSD', tf: '300', chartStyle: 'candles' },
        { sym: 'BTCUSD', tf: '300', chartStyle: 'candles' },
        { sym: 'GBPUSD', tf: '900', chartStyle: 'candles' }
      ]
    };
  }

  function safeParse(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  const TVStore = {
    currentUser: null,
    authProvider: 'gmail',
    syncMode: 'BASIC',
    twelveDataKey: (localStorage.getItem(STORAGE_KEYS.TWELVE_KEY) || '').trim(),
    watchlist: safeParse(STORAGE_KEYS.WATCHLIST, [...DEFAULT_WATCHLIST]),
    customSymbols: safeParse(STORAGE_KEYS.CUSTOM_SYMS, {}),
    drawingsBySym: safeParse(STORAGE_KEYS.DRAWINGS, {}),
    indicators: mergeIndicatorsWithDefaults(safeParse(STORAGE_KEYS.INDICATORS, {})),
    settings: Object.assign(createDefaultSettings(), safeParse(STORAGE_KEYS.SETTINGS, {})),
    templates: safeParse(STORAGE_KEYS.TEMPLATES, {}),
    toolTemplates: safeParse(STORAGE_KEYS.TOOL_TEMPLATES, {}),
    starredTools: safeParse(STORAGE_KEYS.STARRED, ['trend', 'rect', 'fib', 'long', 'short', 'text']),
    showFavToolbar: true,
    keepDrawingMode: false,
    magnetMode: false,
    allDrawingsHidden: false,
    allDrawingsLocked: false,
    activeTool: 'cursor',
    lastToolColor: '#2962FF',
    lastToolFill: 'rgba(41, 98, 255, 0.2)',
    lastPosTpColor: safeParse('nox_last_pos_colors_v1', {})?.tp || 'rgba(8, 153, 129, 0.25)',
    lastPosSlColor: safeParse('nox_last_pos_colors_v1', {})?.sl || 'rgba(242, 54, 69, 0.25)',
    theme: localStorage.getItem(STORAGE_KEYS.THEME) || 'dark',
    layoutGrid: '1x1',
    selectedPaneIdx: 0,
    syncSymbol: false,
    syncTf: false,
    quotes: {},
    mt5: Object.assign(createDefaultMT5(), safeParse(STORAGE_KEYS.MT5, {})),
    drawingCatalog: DRAWING_CATALOG,
    chartTypesCatalog: CHART_TYPES_CATALOG,
    indicatorCatalog: INDICATOR_CATALOG,
    mt5ServersList: MT5_SERVERS_LIST,
    panes: [],

    resetToFreshAccountState(keepTwelveKey = false) {
      if (!keepTwelveKey) {
        this.twelveDataKey = '';
      }
      this.watchlist = [...DEFAULT_WATCHLIST];
      this.customSymbols = {};
      this.drawingsBySym = {};
      this.indicators = createDefaultIndicators();
      this.settings = createDefaultSettings();
      this.templates = {};
      this.toolTemplates = {};
      this.starredTools = ['trend', 'rect', 'fib', 'long', 'short', 'text'];
      this.showFavToolbar = true;
      this.keepDrawingMode = false;
      this.magnetMode = false;
      this.allDrawingsHidden = false;
      this.allDrawingsLocked = false;
      this.activeTool = 'cursor';
      this.lastToolColor = '#2962FF';
      this.lastToolFill = 'rgba(41, 98, 255, 0.2)';
      this.lastPosTpColor = 'rgba(8, 153, 129, 0.25)';
      this.lastPosSlColor = 'rgba(242, 54, 69, 0.25)';
      this.theme = 'dark';
      this.layoutGrid = '1x1';
      this.selectedPaneIdx = 0;
      this.syncSymbol = false;
      this.syncTf = false;
      this.mt5 = createDefaultMT5();

      try {
        if (!keepTwelveKey) localStorage.removeItem(STORAGE_KEYS.TWELVE_KEY);
        localStorage.removeItem(STORAGE_KEYS.MULTI_WL);
        localStorage.setItem(STORAGE_KEYS.WATCHLIST, JSON.stringify(this.watchlist));
        localStorage.setItem(STORAGE_KEYS.CUSTOM_SYMS, JSON.stringify(this.customSymbols));
        localStorage.setItem(STORAGE_KEYS.DRAWINGS, JSON.stringify(this.drawingsBySym));
        localStorage.setItem(STORAGE_KEYS.INDICATORS, JSON.stringify(this.indicators));
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(this.settings));
        localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(this.templates));
        localStorage.setItem(STORAGE_KEYS.TOOL_TEMPLATES, JSON.stringify(this.toolTemplates));
        localStorage.setItem(STORAGE_KEYS.STARRED, JSON.stringify(this.starredTools));
        localStorage.setItem(STORAGE_KEYS.THEME, this.theme);
        localStorage.setItem(STORAGE_KEYS.MT5, JSON.stringify(this.mt5));
        localStorage.setItem(STORAGE_KEYS.RESUME, JSON.stringify(createDefaultResume()));
      } catch (_) {}

      window.TVAccountWatchlists?.reset?.();

      (this.panes || []).forEach((p, idx) => {
        const def = createDefaultResume().panes[idx] || { sym: 'XAUUSD', tf: '60', chartStyle: 'candles' };
        p.sym = def.sym;
        p.tf = def.tf;
        p.chartStyle = def.chartStyle;
        p.drawings = [];
        p.selectedDrawingId = null;
        p.applyChartThemeAndGrid?.();
        p.applySeriesStyle?.();
        p.scheduleOverlayDraw?.();
      });
    },

    setTwelveDataKey(keyStr) {
      const clean = String(keyStr || '').trim();
      this.twelveDataKey = clean;
      try {
        if (clean) localStorage.setItem(STORAGE_KEYS.TWELVE_KEY, clean);
        else localStorage.removeItem(STORAGE_KEYS.TWELVE_KEY);
      } catch (_) {}
      window.CloudSyncEngine?.scheduleBasicSync?.();
    },

    deleteTwelveDataKey() {
      this.setTwelveDataKey('');
    },

    getAllSymbols() {
      return Object.values(Object.assign({}, DEFAULT_SYMBOLS_META, this.customSymbols));
    },

    getSymMeta(sym) {
      const clean = String(sym || 'XAUUSD').trim().toUpperCase();
      if (DEFAULT_SYMBOLS_META[clean]) return DEFAULT_SYMBOLS_META[clean];
      if (this.customSymbols[clean]) return this.customSymbols[clean];
      const isCrypto = clean.endsWith('USDT') || (clean.endsWith('USD') && ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'ADA', 'DOGE', 'AVAX', 'DOT', 'LINK'].some(c => clean.startsWith(c)));
      const prec = isCrypto ? 2 : (clean.includes('JPY') ? 3 : 5);
      return {
        sym: clean,
        tvSym: isCrypto ? `BINANCE:${clean.replace(/USD$/, 'USDT')}` : `OANDA:${clean}`,
        desc: `${clean} Market`,
        cat: isCrypto ? 'Crypto' : 'Forex',
        prec,
        badge: clean.slice(0, 3),
        badgeCol: '#2962FF',
        contractSize: isCrypto ? 1 : 100000
      };
    },

    addCustomSymbol(rawSym, desc = '', cat = 'Forex') {
      const clean = String(rawSym || '').trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '');
      if (!clean) return null;
      if (!this.customSymbols[clean] && !DEFAULT_SYMBOLS_META[clean]) {
        const isCrypto = clean.endsWith('USDT') || ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE'].some(c => clean.startsWith(c));
        this.customSymbols[clean] = {
          sym: clean,
          tvSym: isCrypto ? `BINANCE:${clean.replace(/USD$/, 'USDT')}` : `OANDA:${clean}`,
          desc: desc || `${clean} Custom Pair`,
          cat: isCrypto ? 'Crypto' : cat,
          prec: isCrypto ? 2 : (clean.includes('JPY') ? 3 : 5),
          badge: clean.slice(0, 3),
          badgeCol: '#2962FF',
          contractSize: isCrypto ? 1 : 100000
        };
        try { localStorage.setItem(STORAGE_KEYS.CUSTOM_SYMS, JSON.stringify(this.customSymbols)); } catch (_) {}
      }
      if (!this.watchlist.includes(clean)) {
        this.watchlist.push(clean);
        this.saveWatchlist();
      }
      return this.getSymMeta(clean);
    },

    getTfLabel(sec) {
      const n = Number(sec);
      const map = { 60: '1m', 180: '3m', 300: '5m', 900: '15m', 1800: '30m', 3600: '1h', 7200: '2h', 14400: '4h', 43200: '12h', 86400: '1D', 604800: '1W', 2592000: '1M' };
      return map[n] || (n >= 60 ? `${Math.round(n / 60)}m` : `${n}s`);
    },

    getDrawings(sym) {
      const clean = String(sym || 'XAUUSD').toUpperCase();
      return Array.isArray(this.drawingsBySym[clean]) ? JSON.parse(JSON.stringify(this.drawingsBySym[clean])) : [];
    },

    setDrawings(sym, arr) {
      const clean = String(sym || 'XAUUSD').toUpperCase();
      this.drawingsBySym[clean] = Array.isArray(arr) ? JSON.parse(JSON.stringify(arr)) : [];
      try { localStorage.setItem(STORAGE_KEYS.DRAWINGS, JSON.stringify(this.drawingsBySym)); } catch (_) {}
      window.CloudSyncEngine?.scheduleBasicSync?.();
    },

    getTemplatesForTool(toolType) {
      const t = String(toolType || 'trend');
      return (this.toolTemplates[t] && typeof this.toolTemplates[t] === 'object') ? this.toolTemplates[t] : {};
    },

    saveTemplateForTool(toolType, name, snap) {
      const t = String(toolType || 'trend');
      if (!this.toolTemplates[t] || typeof this.toolTemplates[t] !== 'object') this.toolTemplates[t] = {};
      this.toolTemplates[t][name] = JSON.parse(JSON.stringify(snap));
      try { localStorage.setItem(STORAGE_KEYS.TOOL_TEMPLATES, JSON.stringify(this.toolTemplates)); } catch (_) {}
      window.CloudSyncEngine?.scheduleBasicSync?.();
    },

    deleteTemplateForTool(toolType, name) {
      const t = String(toolType || 'trend');
      if (this.toolTemplates[t] && Object.prototype.hasOwnProperty.call(this.toolTemplates[t], name)) {
        const nextObj = {};
        Object.keys(this.toolTemplates[t]).forEach(k => {
          if (k !== name) nextObj[k] = this.toolTemplates[t][k];
        });
        this.toolTemplates[t] = nextObj;
        try { localStorage.setItem(STORAGE_KEYS.TOOL_TEMPLATES, JSON.stringify(this.toolTemplates)); } catch (_) {}
        window.CloudSyncEngine?.scheduleBasicSync?.();
      }
    },

    setLastToolColor(c) { if (c) this.lastToolColor = c; },
    setLastToolFill(c) { if (c) this.lastToolFill = c; },
    setLastPosColors(tp, sl) {
      if (tp) this.lastPosTpColor = tp;
      if (sl) this.lastPosSlColor = sl;
      try {
        localStorage.setItem('nox_last_pos_colors_v1', JSON.stringify({ tp: this.lastPosTpColor, sl: this.lastPosSlColor }));
      } catch (_) {}
      if (this.settings) {
        this.settings.lastPosTpColor = this.lastPosTpColor;
        this.settings.lastPosSlColor = this.lastPosSlColor;
        window.CloudSyncEngine?.scheduleBasicSync?.();
      }
    },

    saveWatchlist() {
      try { localStorage.setItem(STORAGE_KEYS.WATCHLIST, JSON.stringify(this.watchlist)); } catch (_) {}
      window.CloudSyncEngine?.scheduleBasicSync?.();
    },

    getDefaultIndicatorConfig(key) {
      return createDefaultIndicators()[key] || { enabled: false };
    },

    resetIndicatorConfig(key, keepEnabled = true) {
      const def = createDefaultIndicators()[key];
      if (!def) return;
      const wasOn = !!this.indicators[key]?.enabled;
      this.indicators[key] = Object.assign({}, def, { enabled: keepEnabled ? wasOn : false });
      this.saveIndicators();
    },

    addCustomMA(kind = 'EMA', period = 21, color = '#F59E0B', source = 'close', lineWidth = 1.7) {
      const kClean = ['EMA', 'SMA', 'WMA'].includes(String(kind).toUpperCase()) ? String(kind).toUpperCase() : 'EMA';
      const p = Math.max(1, Math.min(500, Math.round(Number(period) || 21)));
      const key = `custom_${kClean.toLowerCase()}_${Date.now().toString(36)}`;
      this.indicators[key] = {
        enabled: true, hidden: false, custom: true,
        kind: kClean, period: p, source: source || 'close',
        color: color || '#F59E0B', lineWidth: Math.max(1, Math.min(4, Number(lineWidth) || 1.7))
      };
      this.saveIndicators();
      return key;
    },

    deleteCustomMA(key) {
      if (this.indicators && Object.prototype.hasOwnProperty.call(this.indicators, key)) {
        delete this.indicators[key];
        this.saveIndicators();
      }
    },

    saveIndicators() {
      try { localStorage.setItem(STORAGE_KEYS.INDICATORS, JSON.stringify(this.indicators)); } catch (_) {}
      window.CloudSyncEngine?.scheduleBasicSync?.();
    },

    saveSettings() {
      try { localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(this.settings)); } catch (_) {}
      window.CloudSyncEngine?.scheduleBasicSync?.();
    },

    saveTemplates() {
      try { localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(this.templates)); } catch (_) {}
      window.CloudSyncEngine?.scheduleBasicSync?.();
    },

    saveStarred() {
      try { localStorage.setItem(STORAGE_KEYS.STARRED, JSON.stringify(this.starredTools)); } catch (_) {}
      window.CloudSyncEngine?.scheduleBasicSync?.();
    },

    saveTheme() {
      try { localStorage.setItem(STORAGE_KEYS.THEME, this.theme); } catch (_) {}
      window.CloudSyncEngine?.scheduleBasicSync?.();
    },

    saveMT5() {
      try { localStorage.setItem(STORAGE_KEYS.MT5, JSON.stringify(this.mt5)); } catch (_) {}
      window.CloudSyncEngine?.scheduleBasicSync?.();
    },

    getResumeState() {
      return safeParse(STORAGE_KEYS.RESUME, createDefaultResume());
    },

    saveResumeState(navOverride = null) {
      const activeNavEl = document.querySelector('.main-view.active');
      const curNav = navOverride || (activeNavEl ? activeNavEl.id.replace('view-', '') : 'chart');
      const snap = {
        activeNav: curNav,
        layoutGrid: this.layoutGrid,
        selectedPaneIdx: this.selectedPaneIdx,
        panes: (this.panes || []).map(p => ({ sym: p.sym, tf: String(p.tf), chartStyle: p.chartStyle || 'candles' }))
      };
      try { localStorage.setItem(STORAGE_KEYS.RESUME, JSON.stringify(snap)); } catch (_) {}
      window.CloudSyncEngine?.scheduleBasicSync?.();
    },

    exportWorkspaceSnapshot() {
      return {
        watchlist: this.watchlist,
        multiWatchlists: window.TVAccountWatchlists?.exportState?.() || null,
        customSymbols: this.customSymbols,
        drawingsBySym: this.drawingsBySym,
        indicators: this.indicators,
        settings: this.settings,
        templates: this.templates,
        toolTemplates: this.toolTemplates,
        starredTools: this.starredTools,
        theme: this.theme,
        twelveDataKey: this.twelveDataKey,
        mt5: this.mt5,
        visualJournal: safeParse('nox_visual_journal_v1', []).slice(0, 12),
        disciplineState: safeParse('nox_discipline_guardian_v1', null),
        indicatorPresets: safeParse('nox_ind_presets_v1', {}),
        aiPlaybook: safeParse('nox_ai_playbook_v1', null),
        proRiskCfg: safeParse('nox_pro_risk_cfg_v1', null),
        resume: this.getResumeState(),
        updatedAt: Date.now()
      };
    },

    importWorkspaceSnapshot(data) {
      this.resetToFreshAccountState(true);
      if (!data || typeof data !== 'object') return;

      if (typeof data.twelveDataKey === 'string' && data.twelveDataKey.trim()) {
        this.twelveDataKey = data.twelveDataKey.trim();
        try { localStorage.setItem(STORAGE_KEYS.TWELVE_KEY, this.twelveDataKey); } catch (_) {}
      }
      if (Array.isArray(data.watchlist) && data.watchlist.length) {
        this.watchlist = [...data.watchlist];
        try { localStorage.setItem(STORAGE_KEYS.WATCHLIST, JSON.stringify(this.watchlist)); } catch (_) {}
      }
      if (data.multiWatchlists && typeof data.multiWatchlists === 'object') {
        window.TVAccountWatchlists?.importState?.(data.multiWatchlists);
      } else {
        window.TVAccountWatchlists?.reset?.();
      }
      if (data.customSymbols && typeof data.customSymbols === 'object') {
        this.customSymbols = JSON.parse(JSON.stringify(data.customSymbols));
        try { localStorage.setItem(STORAGE_KEYS.CUSTOM_SYMS, JSON.stringify(this.customSymbols)); } catch (_) {}
      }
      if (data.drawingsBySym && typeof data.drawingsBySym === 'object') {
        this.drawingsBySym = JSON.parse(JSON.stringify(data.drawingsBySym));
        try { localStorage.setItem(STORAGE_KEYS.DRAWINGS, JSON.stringify(this.drawingsBySym)); } catch (_) {}
      }
      if (data.indicators && typeof data.indicators === 'object') {
        this.indicators = mergeIndicatorsWithDefaults(JSON.parse(JSON.stringify(data.indicators)));
        try { localStorage.setItem(STORAGE_KEYS.INDICATORS, JSON.stringify(this.indicators)); } catch (_) {}
      }
      if (data.settings && typeof data.settings === 'object') {
        this.settings = Object.assign(createDefaultSettings(), JSON.parse(JSON.stringify(data.settings)));
        if (this.settings.lastPosTpColor) this.lastPosTpColor = this.settings.lastPosTpColor;
        if (this.settings.lastPosSlColor) this.lastPosSlColor = this.settings.lastPosSlColor;
        try {
          localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(this.settings));
          localStorage.setItem('nox_last_pos_colors_v1', JSON.stringify({ tp: this.lastPosTpColor, sl: this.lastPosSlColor }));
        } catch (_) {}
      }
      if (data.templates && typeof data.templates === 'object') {
        this.templates = JSON.parse(JSON.stringify(data.templates));
        try { localStorage.setItem(STORAGE_KEYS.TEMPLATES, JSON.stringify(this.templates)); } catch (_) {}
      }
      if (data.toolTemplates && typeof data.toolTemplates === 'object') {
        this.toolTemplates = JSON.parse(JSON.stringify(data.toolTemplates));
        try { localStorage.setItem(STORAGE_KEYS.TOOL_TEMPLATES, JSON.stringify(this.toolTemplates)); } catch (_) {}
      }
      if (Array.isArray(data.starredTools) && data.starredTools.length) {
        this.starredTools = [...data.starredTools];
        try { localStorage.setItem(STORAGE_KEYS.STARRED, JSON.stringify(this.starredTools)); } catch (_) {}
      }
      if (data.theme === 'light' || data.theme === 'dark') {
        this.theme = data.theme;
        try { localStorage.setItem(STORAGE_KEYS.THEME, this.theme); } catch (_) {}
      }
      if (data.mt5 && typeof data.mt5 === 'object') {
        this.mt5 = Object.assign(createDefaultMT5(), JSON.parse(JSON.stringify(data.mt5)));
        try { localStorage.setItem(STORAGE_KEYS.MT5, JSON.stringify(this.mt5)); } catch (_) {}
      }
      if (Array.isArray(data.visualJournal) && data.visualJournal.length) {
        try {
          const curLocal = safeParse('nox_visual_journal_v1', []);
          const merged = [...data.visualJournal];
          curLocal.forEach(item => { if (item?.id && !merged.some(m => m?.id === item.id)) merged.push(item); });
          merged.sort((a, b) => (Number(b?.ts) || 0) - (Number(a?.ts) || 0));
          localStorage.setItem('nox_visual_journal_v1', JSON.stringify(merged.slice(0, 30)));
          const jc = document.getElementById('menuJournalCount');
          if (jc) jc.textContent = String(Math.min(30, merged.length));
        } catch (_) {}
      }
      if (data.disciplineState && typeof data.disciplineState === 'object') {
        try { localStorage.setItem('nox_discipline_guardian_v1', JSON.stringify(data.disciplineState)); } catch (_) {}
      }
      if (data.indicatorPresets && typeof data.indicatorPresets === 'object') {
        try { localStorage.setItem('nox_ind_presets_v1', JSON.stringify(data.indicatorPresets)); } catch (_) {}
      }
      if (data.aiPlaybook && typeof data.aiPlaybook === 'object') {
        try { localStorage.setItem('nox_ai_playbook_v1', JSON.stringify(data.aiPlaybook)); } catch (_) {}
      }
      if (data.proRiskCfg && typeof data.proRiskCfg === 'object') {
        try { localStorage.setItem('nox_pro_risk_cfg_v1', JSON.stringify(data.proRiskCfg)); } catch (_) {}
      }
      if (data.resume && typeof data.resume === 'object') {
        const resSnap = Object.assign(createDefaultResume(), JSON.parse(JSON.stringify(data.resume)));
        this.layoutGrid = resSnap.layoutGrid || '1x1';
        this.selectedPaneIdx = Number(resSnap.selectedPaneIdx) || 0;
        try { localStorage.setItem(STORAGE_KEYS.RESUME, JSON.stringify(resSnap)); } catch (_) {}
        (this.panes || []).forEach((p, idx) => {
          const item = resSnap.panes?.[idx];
          if (item) {
            p.sym = item.sym || p.sym;
            p.tf = String(item.tf || p.tf);
            p.chartStyle = item.chartStyle || 'candles';
          }
          p.drawings = p.loadDrawings ? p.loadDrawings() : this.getDrawings(p.sym);
          p.selectedDrawingId = null;
          p.applyChartThemeAndGrid?.();
          p.applySeriesStyle?.();
          p.scheduleOverlayDraw?.();
        });
      }
      window.TVAccountWatchlists?.refreshUI?.();
    }
  };

  window.TVStore = TVStore;

  /* --------------------------------------------------------------------------
     3. BASIC CLOUD SYNC ENGINE (STRICT PER-GMAIL & GUEST ISOLATION)
     -------------------------------------------------------------------------- */
  const GUEST_VAULT_KEY = 'tvfb_cloud_vault__guest_local_';

  const CloudSyncEngine = {
    syncTimer: null,

    getDocId(email) {
      return String(email || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
    },

    getLocalVaultKey(email) {
      return 'tvfb_cloud_vault_' + String(email || '').trim().toLowerCase();
    },

    isGuestActive() {
      try { return localStorage.getItem(STORAGE_KEYS.GUEST_ACTIVE) === '1'; } catch (_) { return false; }
    },

    hasMeaningfulData(snap) {
      if (!snap || typeof snap !== 'object') return false;
      const hasDrawings = snap.drawingsBySym && Object.values(snap.drawingsBySym).some(arr => Array.isArray(arr) && arr.length > 0);
      const hasToolTpls = snap.toolTemplates && Object.values(snap.toolTemplates).some(g => g && Object.keys(g).length > 0);
      const hasLayouts = snap.templates && Object.keys(snap.templates).length > 0;
      const hasCustomSyms = snap.customSymbols && Object.keys(snap.customSymbols).length > 0;
      const hasTwelveKey = typeof snap.twelveDataKey === 'string' && snap.twelveDataKey.trim().length > 0;
      const hasMt5 = Boolean(snap.mt5 && (snap.mt5.login || snap.mt5.connected));
      const hasMultiWl = Boolean(
        snap.multiWatchlists &&
        Array.isArray(snap.multiWatchlists.lists) &&
        (snap.multiWatchlists.lists.length > 1 ||
          (snap.multiWatchlists.lists[0]?.name && snap.multiWatchlists.lists[0].name !== 'Watchlist'))
      );
      return Boolean(hasDrawings || hasToolTpls || hasLayouts || hasCustomSyms || hasTwelveKey || hasMt5 || hasMultiWl);
    },

    signInAsGuest() {
      if (this.syncTimer) {
        clearTimeout(this.syncTimer);
        this.syncTimer = null;
      }
      try { localStorage.setItem(STORAGE_KEYS.GUEST_ACTIVE, '1'); } catch (_) {}

      TVStore.currentUser = {
        uid: 'guest_local',
        email: '',
        name: 'Guest',
        avatar: '',
        verified: false,
        isGuest: true
      };
      TVStore.authProvider = 'guest';
      TVStore.syncMode = 'LOCAL';

      let guestSnap = null;
      try {
        const raw = localStorage.getItem(GUEST_VAULT_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.isGuest === true) guestSnap = parsed;
        }
      } catch (_) {}

      if (guestSnap && this.hasMeaningfulData(guestSnap)) {
        TVStore.importWorkspaceSnapshot(guestSnap);
      } else {
        TVStore.resetToFreshAccountState(false);
        this.pushNow();
      }
      window.TVUI?.updateSyncStatusUI?.('GUEST');
    },

    async signInWithVerifiedUser(firebaseUser) {
      if (TVStore.currentUser?.isGuest) {
        await this.pushNow();
      }
      try { localStorage.removeItem(STORAGE_KEYS.GUEST_ACTIVE); } catch (_) {}

      const email = String(firebaseUser.email || '').trim().toLowerCase();
      const displayName = firebaseUser.displayName || email.split('@')[0];
      const avatar = firebaseUser.photoURL || '';

      TVStore.currentUser = { uid: firebaseUser.uid, email, name: displayName, avatar, verified: true, isGuest: false };
      TVStore.authProvider = 'gmail';
      TVStore.syncMode = 'BASIC';

      let cloudSnap = null;
      if (fbDb) {
        try {
          const docRef = fbDb.collection('supercharts_workspaces').doc(this.getDocId(email));
          const docSnap = await docRef.get();
          if (docSnap.exists) {
            const data = docSnap.data();
            if (String(data?.email || '').trim().toLowerCase() === email) {
              cloudSnap = data;
            }
          }
        } catch (_) {}
      }

      if (!cloudSnap) {
        try {
          const raw = localStorage.getItem(this.getLocalVaultKey(email));
          if (raw) {
            const parsed = JSON.parse(raw);
            if (String(parsed?.email || '').trim().toLowerCase() === email) {
              cloudSnap = parsed;
            }
          }
        } catch (_) {}
      }

      if (cloudSnap && this.hasMeaningfulData(cloudSnap)) {
        TVStore.importWorkspaceSnapshot(cloudSnap);
      } else {
        TVStore.resetToFreshAccountState(false);
        await this.pushNow();
      }
      window.TVUI?.updateSyncStatusUI?.('BASIC');
    },

    scheduleBasicSync() {
      if (!TVStore.currentUser?.email && !TVStore.currentUser?.isGuest) return;
      if (this.syncTimer) clearTimeout(this.syncTimer);
      this.syncTimer = setTimeout(() => { this.pushNow(); }, 450);
    },

    async pushNow() {
      if (TVStore.currentUser?.isGuest) {
        const guestPayload = Object.assign(
          { isGuest: true, uid: 'guest_local', syncMode: 'LOCAL' },
          TVStore.exportWorkspaceSnapshot()
        );
        try { localStorage.setItem(GUEST_VAULT_KEY, JSON.stringify(guestPayload)); } catch (_) {}
        return;
      }

      if (!TVStore.currentUser?.email) return;
      const email = String(TVStore.currentUser.email).trim().toLowerCase();
      const payload = Object.assign({ email, uid: TVStore.currentUser.uid || '', syncMode: 'BASIC' }, TVStore.exportWorkspaceSnapshot());
      try { localStorage.setItem(this.getLocalVaultKey(email), JSON.stringify(payload)); } catch (_) {}
      if (fbDb) {
        try { await fbDb.collection('supercharts_workspaces').doc(this.getDocId(email)).set(payload, { merge: true }); } catch (_) {}
      }
    },

    signOut() {
      if (this.syncTimer) {
        clearTimeout(this.syncTimer);
        this.syncTimer = null;
      }
      if (TVStore.currentUser?.isGuest) {
        try {
          const guestPayload = Object.assign(
            { isGuest: true, uid: 'guest_local', syncMode: 'LOCAL' },
            TVStore.exportWorkspaceSnapshot()
          );
          localStorage.setItem(GUEST_VAULT_KEY, JSON.stringify(guestPayload));
        } catch (_) {}
      } else {
        const prevEmail = String(TVStore.currentUser?.email || '').trim().toLowerCase();
        if (prevEmail) {
          try {
            const payload = Object.assign({ email: prevEmail, uid: TVStore.currentUser.uid || '', syncMode: 'BASIC' }, TVStore.exportWorkspaceSnapshot());
            localStorage.setItem(this.getLocalVaultKey(prevEmail), JSON.stringify(payload));
          } catch (_) {}
        }
      }
      try { localStorage.removeItem(STORAGE_KEYS.GUEST_ACTIVE); } catch (_) {}
      TVStore.currentUser = null;
      TVStore.resetToFreshAccountState(false);
      if (fbAuth) { try { fbAuth.signOut(); } catch (_) {} }
    }
  };

  window.CloudSyncEngine = CloudSyncEngine;

  /* --------------------------------------------------------------------------
     4. TECHNICAL INDICATORS MATH
     -------------------------------------------------------------------------- */
  const IndicatorsMath = {
    getSourcePrice(b, src = 'close') {
      if (!b) return 0;
      switch (src) {
        case 'open': return Number(b.open);
        case 'high': return Number(b.high);
        case 'low': return Number(b.low);
        case 'hl2': return (Number(b.high) + Number(b.low)) / 2;
        case 'hlc3': return (Number(b.high) + Number(b.low) + Number(b.close)) / 3;
        case 'ohlc4': return (Number(b.open) + Number(b.high) + Number(b.low) + Number(b.close)) / 4;
        default: return Number(b.close);
      }
    },

    toHeikinAshi(bars) {
      if (!bars || !bars.length) return [];
      const out = [];
      for (let i = 0; i < bars.length; i++) {
        const b = bars[i];
        const haClose = (b.open + b.high + b.low + b.close) / 4;
        const haOpen = i === 0 ? (b.open + b.close) / 2 : (out[i - 1].open + out[i - 1].close) / 2;
        const haHigh = Math.max(b.high, haOpen, haClose);
        const haLow = Math.min(b.low, haOpen, haClose);
        out.push({ time: b.time, open: haOpen, high: haHigh, low: haLow, close: haClose });
      }
      return out;
    },

    calcSMA(bars, period = 20, src = 'close') {
      const p = Math.max(1, Math.round(Number(period) || 20));
      const out = [];
      let sum = 0;
      for (let i = 0; i < bars.length; i++) {
        sum += this.getSourcePrice(bars[i], src);
        if (i >= p) sum -= this.getSourcePrice(bars[i - p], src);
        if (i >= p - 1) out.push({ time: bars[i].time, value: sum / p });
      }
      return out;
    },

    calcWMA(bars, period = 20, src = 'close') {
      const p = Math.max(1, Math.round(Number(period) || 20));
      const out = [];
      const denom = (p * (p + 1)) / 2;
      for (let i = p - 1; i < bars.length; i++) {
        let wSum = 0;
        for (let j = 0; j < p; j++) {
          wSum += this.getSourcePrice(bars[i - p + 1 + j], src) * (j + 1);
        }
        out.push({ time: bars[i].time, value: wSum / denom });
      }
      return out;
    },

    calcEMA(bars, period = 20, src = 'close') {
      const p = Math.max(1, Math.round(Number(period) || 20));
      const out = [];
      if (!bars || bars.length < p) {
        if (!bars || !bars.length) return out;
        const k = 2 / (p + 1);
        let ema = this.getSourcePrice(bars[0], src);
        for (let i = 0; i < bars.length; i++) {
          const v = this.getSourcePrice(bars[i], src);
          ema = i === 0 ? v : (v - ema) * k + ema;
          out.push({ time: bars[i].time, value: ema });
        }
        return out;
      }
      // Seed EMA with SMA of first p bars (TradingView accurate!)
      let seed = 0;
      for (let i = 0; i < p; i++) seed += this.getSourcePrice(bars[i], src);
      let ema = seed / p;
      out.push({ time: bars[p - 1].time, value: ema });
      const k = 2 / (p + 1);
      for (let i = p; i < bars.length; i++) {
        const v = this.getSourcePrice(bars[i], src);
        ema = (v - ema) * k + ema;
        out.push({ time: bars[i].time, value: ema });
      }
      return out;
    },

    calcBollinger(bars, period = 20, mult = 2, src = 'close') {
      const p = Math.max(2, Math.round(Number(period) || 20));
      const m = Math.max(0.1, Number(mult) || 2);
      const upper = [], middle = [], lower = [];
      for (let i = p - 1; i < bars.length; i++) {
        let sum = 0;
        for (let j = i - p + 1; j <= i; j++) sum += this.getSourcePrice(bars[j], src);
        const mean = sum / p;
        let sq = 0;
        for (let j = i - p + 1; j <= i; j++) sq += Math.pow(this.getSourcePrice(bars[j], src) - mean, 2);
        const sd = Math.sqrt(sq / p);
        middle.push({ time: bars[i].time, value: mean });
        upper.push({ time: bars[i].time, value: mean + m * sd });
        lower.push({ time: bars[i].time, value: mean - m * sd });
      }
      return { upper, middle, lower };
    },

    calcVWAPFull(bars, resetDaily = true, bandMult = 0) {
      const vwap = [], upper = [], lower = [];
      let cumPV = 0, cumV = 0, cumPV2 = 0, lastDay = -1;
      for (let i = 0; i < bars.length; i++) {
        const b = bars[i];
        const dayKey = Math.floor(b.time / 86400);
        if (resetDaily && dayKey !== lastDay) {
          cumPV = 0; cumV = 0; cumPV2 = 0; lastDay = dayKey;
        }
        const typ = (b.high + b.low + b.close) / 3;
        const vol = Math.max(1, Number(b.volume) || 1);
        cumPV += typ * vol;
        cumPV2 += typ * typ * vol;
        cumV += vol;
        const v = cumPV / Math.max(1, cumV);
        vwap.push({ time: b.time, value: v });
        if (bandMult > 0) {
          const variance = Math.max(0, (cumPV2 / Math.max(1, cumV)) - v * v);
          const sd = Math.sqrt(variance);
          upper.push({ time: b.time, value: v + sd * bandMult });
          lower.push({ time: b.time, value: v - sd * bandMult });
        }
      }
      return { vwap, upper, lower };
    },

    calcVWAP(bars, resetDaily = true) {
      return this.calcVWAPFull(bars, resetDaily, 0).vwap;
    },

    calcPSAR(bars, step = 0.02, maxStep = 0.2) {
      if (bars.length < 3) return [];
      const stp = Math.max(0.001, Number(step) || 0.02);
      const maxS = Math.max(stp, Number(maxStep) || 0.2);
      const out = [];
      let isLong = bars[1].close >= bars[0].close;
      let af = stp;
      let ep = isLong ? bars[1].high : bars[1].low;
      let sar = isLong ? bars[0].low : bars[0].high;
      for (let i = 1; i < bars.length; i++) {
        const b = bars[i];
        const prev = bars[i - 1];
        const prev2 = i >= 2 ? bars[i - 2] : prev;
        if (isLong) {
          sar = Math.min(sar, prev.low, prev2.low);
          if (b.low < sar) {
            isLong = false; sar = ep; ep = b.low; af = stp;
          } else if (b.high > ep) {
            ep = b.high; af = Math.min(maxS, af + stp);
          }
        } else {
          sar = Math.max(sar, prev.high, prev2.high);
          if (b.high > sar) {
            isLong = true; sar = ep; ep = b.high; af = stp;
          } else if (b.low < ep) {
            ep = b.low; af = Math.min(maxS, af + stp);
          }
        }
        out.push({ time: b.time, value: sar, isLong });
        sar = sar + af * (ep - sar);
      }
      return out;
    },

    calcRSI(bars, period = 14, src = 'close') {
      const p = Math.max(2, Math.round(Number(period) || 14));
      if (bars.length <= p) return [];
      const out = [];
      let gains = 0, losses = 0;
      for (let i = 1; i <= p; i++) {
        const diff = this.getSourcePrice(bars[i], src) - this.getSourcePrice(bars[i - 1], src);
        if (diff >= 0) gains += diff; else losses -= diff;
      }
      let avgGain = gains / p, avgLoss = losses / p;
      out.push({ time: bars[p].time, value: avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss) });
      for (let i = p + 1; i < bars.length; i++) {
        const diff = this.getSourcePrice(bars[i], src) - this.getSourcePrice(bars[i - 1], src);
        avgGain = (avgGain * (p - 1) + Math.max(0, diff)) / p;
        avgLoss = (avgLoss * (p - 1) + Math.max(0, -diff)) / p;
        out.push({ time: bars[i].time, value: avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss) });
      }
      return out;
    },

    calcMACD(bars, fast = 12, slow = 26, sig = 9) {
      const f = Math.max(2, Math.round(Number(fast) || 12));
      const s = Math.max(f + 1, Math.round(Number(slow) || 26));
      const sg = Math.max(2, Math.round(Number(sig) || 9));
      const emaFast = this.calcEMA(bars, f);
      const emaSlow = this.calcEMA(bars, s);
      const fastMap = new Map(emaFast.map(x => [x.time, x.value]));
      const macdLine = [];
      for (let i = 0; i < emaSlow.length; i++) {
        const fv = fastMap.get(emaSlow[i].time);
        if (fv == null) continue;
        macdLine.push({ time: emaSlow[i].time, value: fv - emaSlow[i].value });
      }
      const sigLine = this.calcEMA(macdLine.map(m => ({ time: m.time, close: m.value })), sg);
      const sigMap = new Map(sigLine.map(x => [x.time, x.value]));
      const hist = [];
      for (let i = 0; i < macdLine.length; i++) {
        const sv = sigMap.get(macdLine[i].time);
        if (sv == null) continue;
        hist.push({ time: macdLine[i].time, value: macdLine[i].value - sv });
      }
      return { macdLine, sigLine, hist };
    },

    calcATR(bars, period = 14) {
      const p = Math.max(1, Math.round(Number(period) || 14));
      if (bars.length < 2) return [];
      const out = [];
      let trSum = 0;
      for (let i = 1; i < bars.length; i++) {
        const tr = Math.max(bars[i].high - bars[i].low, Math.abs(bars[i].high - bars[i - 1].close), Math.abs(bars[i].low - bars[i - 1].close));
        if (i < p) trSum += tr;
        else if (i === p) { trSum += tr; out.push({ time: bars[i].time, value: trSum / p }); }
        else { const prev = out[out.length - 1].value; out.push({ time: bars[i].time, value: (prev * (p - 1) + tr) / p }); }
      }
      return out;
    },

    calcSupertrend(bars, period = 10, mult = 3) {
      const p = Math.max(2, Math.round(Number(period) || 10));
      const m = Math.max(0.2, Number(mult) || 3);
      if (bars.length < p + 2) return { bull: [], bear: [], dir: [] };
      const atrList = this.calcATR(bars, p);
      const atrMap = new Map(atrList.map(x => [x.time, x.value]));
      const bull = [], bear = [], dir = [];
      let prevUpper = 0, prevLower = 0, prevDir = 1, prevClose = bars[0].close;

      for (let i = 0; i < bars.length; i++) {
        const b = bars[i];
        const a = atrMap.get(b.time);
        if (a == null) { prevClose = b.close; continue; }
        const hl2 = (b.high + b.low) / 2;
        const basicUpper = hl2 + m * a;
        const basicLower = hl2 - m * a;
        const finalUpper = (prevUpper === 0 || basicUpper < prevUpper || prevClose > prevUpper) ? basicUpper : prevUpper;
        const finalLower = (prevLower === 0 || basicLower > prevLower || prevClose < prevLower) ? basicLower : prevLower;

        let curDir = prevDir;
        if (prevDir === -1 && b.close > finalUpper) curDir = 1;
        else if (prevDir === 1 && b.close < finalLower) curDir = -1;

        const val = curDir === 1 ? finalLower : finalUpper;
        dir.push({ time: b.time, value: val, trend: curDir });
        if (curDir === 1) bull.push({ time: b.time, value: val });
        else bear.push({ time: b.time, value: val });

        prevUpper = finalUpper;
        prevLower = finalLower;
        prevDir = curDir;
        prevClose = b.close;
      }
      return { bull, bear, dir };
    },

    calcADXFull(bars, period = 14) {
      const p = Math.max(2, Math.round(Number(period) || 14));
      if (bars.length < p * 2 + 2) return { adx: [], diPlus: [], diMinus: [] };
      const tr = [], pDM = [], mDM = [];
      for (let i = 1; i < bars.length; i++) {
        const up = bars[i].high - bars[i - 1].high;
        const dn = bars[i - 1].low - bars[i].low;
        pDM.push((up > dn && up > 0) ? up : 0);
        mDM.push((dn > up && dn > 0) ? dn : 0);
        tr.push(Math.max(bars[i].high - bars[i].low, Math.abs(bars[i].high - bars[i - 1].close), Math.abs(bars[i].low - bars[i - 1].close)));
      }
      let sTR = 0, sP = 0, sM = 0;
      for (let i = 0; i < p; i++) { sTR += tr[i]; sP += pDM[i]; sM += mDM[i]; }
      const dxArr = [], diPlus = [], diMinus = [];
      for (let i = p; i < tr.length; i++) {
        if (i > p) {
          sTR = sTR - (sTR / p) + tr[i];
          sP = sP - (sP / p) + pDM[i];
          sM = sM - (sM / p) + mDM[i];
        }
        const pDI = sTR > 0 ? (100 * sP / sTR) : 0;
        const mDI = sTR > 0 ? (100 * sM / sTR) : 0;
        const sum = pDI + mDI;
        const t = bars[i + 1].time;
        diPlus.push({ time: t, value: pDI });
        diMinus.push({ time: t, value: mDI });
        dxArr.push({ time: t, dx: sum > 0 ? (100 * Math.abs(pDI - mDI) / sum) : 0 });
      }
      const adx = [];
      if (dxArr.length < p) return { adx, diPlus, diMinus };
      let val = 0;
      for (let i = 0; i < p; i++) val += dxArr[i].dx;
      val /= p;
      adx.push({ time: dxArr[p - 1].time, value: val });
      for (let i = p; i < dxArr.length; i++) {
        val = ((val * (p - 1)) + dxArr[i].dx) / p;
        adx.push({ time: dxArr[i].time, value: val });
      }
      return { adx, diPlus, diMinus };
    },

    calcADX(bars, period = 14) {
      return this.calcADXFull(bars, period).adx;
    },

    calcStochastic(bars, kPeriod = 14, dPeriod = 3, smooth = 3) {
      const kp = Math.max(2, Math.round(Number(kPeriod) || 14));
      const dp = Math.max(1, Math.round(Number(dPeriod) || 3));
      const sm = Math.max(1, Math.round(Number(smooth) || 1));
      const rawK = [];
      for (let i = kp - 1; i < bars.length; i++) {
        let hh = -Infinity, ll = Infinity;
        for (let j = i - kp + 1; j <= i; j++) {
          if (bars[j].high > hh) hh = bars[j].high;
          if (bars[j].low < ll) ll = bars[j].low;
        }
        const kVal = (hh > ll) ? ((bars[i].close - ll) / (hh - ll)) * 100 : 50;
        rawK.push({ time: bars[i].time, value: kVal });
      }
      const kLine = [];
      for (let i = sm - 1; i < rawK.length; i++) {
        let sum = 0;
        for (let j = i - sm + 1; j <= i; j++) sum += rawK[j].value;
        kLine.push({ time: rawK[i].time, value: sum / sm });
      }
      const dLine = [];
      for (let i = dp - 1; i < kLine.length; i++) {
        let sum = 0;
        for (let j = i - dp + 1; j <= i; j++) sum += kLine[j].value;
        dLine.push({ time: kLine[i].time, value: sum / dp });
      }
      return { kLine, dLine };
    },

    calcDonchian(bars, period = 20) {
      const p = Math.max(2, Math.round(Number(period) || 20));
      const upper = [], middle = [], lower = [];
      for (let i = p - 1; i < bars.length; i++) {
        let hh = -Infinity, ll = Infinity;
        for (let j = i - p + 1; j <= i; j++) {
          if (bars[j].high > hh) hh = bars[j].high;
          if (bars[j].low < ll) ll = bars[j].low;
        }
        upper.push({ time: bars[i].time, value: hh });
        lower.push({ time: bars[i].time, value: ll });
        middle.push({ time: bars[i].time, value: (hh + ll) / 2 });
      }
      return { upper, middle, lower };
    },

    calcKeltner(bars, period = 20, mult = 2) {
      const p = Math.max(2, Math.round(Number(period) || 20));
      const m = Math.max(0.2, Number(mult) || 2);
      const ema = this.calcEMA(bars, p);
      const atr = this.calcATR(bars, p);
      const atrMap = new Map(atr.map(x => [x.time, x.value]));
      const upper = [], middle = [], lower = [];
      for (let i = 0; i < ema.length; i++) {
        const a = atrMap.get(ema[i].time);
        if (a == null) continue;
        middle.push({ time: ema[i].time, value: ema[i].value });
        upper.push({ time: ema[i].time, value: ema[i].value + m * a });
        lower.push({ time: ema[i].time, value: ema[i].value - m * a });
      }
      return { upper, middle, lower };
    },

    calcIchimoku(bars, conv = 9, base = 26, spanBPeriod = 52) {
      const cP = Math.max(2, Math.round(Number(conv) || 9));
      const bP = Math.max(2, Math.round(Number(base) || 26));
      const sP = Math.max(4, Math.round(Number(spanBPeriod) || 52));
      const tenkan = [], kijun = [], spanA = [], spanB = [];
      const midHL = (idx, p) => {
        let hh = -Infinity, ll = Infinity;
        for (let j = idx - p + 1; j <= idx; j++) {
          if (bars[j].high > hh) hh = bars[j].high;
          if (bars[j].low < ll) ll = bars[j].low;
        }
        return (hh + ll) / 2;
      };
      for (let i = 0; i < bars.length; i++) {
        let tVal = null, kVal = null;
        if (i >= cP - 1) { tVal = midHL(i, cP); tenkan.push({ time: bars[i].time, value: tVal }); }
        if (i >= bP - 1) { kVal = midHL(i, bP); kijun.push({ time: bars[i].time, value: kVal }); }
        if (tVal != null && kVal != null) spanA.push({ time: bars[i].time, value: (tVal + kVal) / 2 });
        if (i >= sP - 1) spanB.push({ time: bars[i].time, value: midHL(i, sP) });
      }
      return { tenkan, kijun, spanA, spanB };
    },

    calcDailyPivots(bars) {
      if (!bars || bars.length < 5) return { p: [], r1: [], s1: [], r2: [], s2: [], pdh: null, pdl: null, prevMid: null };
      const byDay = new Map();
      for (const b of bars) {
        const dayKey = Math.floor(b.time / 86400);
        let cur = byDay.get(dayKey);
        if (!cur) cur = { h: b.high, l: b.low, c: b.close };
        else { cur.h = Math.max(cur.h, b.high); cur.l = Math.min(cur.l, b.low); cur.c = b.close; }
        byDay.set(dayKey, cur);
      }
      const days = [...byDay.keys()].sort((a, b) => a - b);
      const prevMap = new Map();
      for (let i = 1; i < days.length; i++) prevMap.set(days[i], byDay.get(days[i - 1]));
      const p = [], r1 = [], s1 = [], r2 = [], s2 = [];
      for (const b of bars) {
        const prev = prevMap.get(Math.floor(b.time / 86400));
        if (!prev) continue;
        const pv = (prev.h + prev.l + prev.c) / 3;
        const rng = prev.h - prev.l;
        p.push({ time: b.time, value: pv });
        r1.push({ time: b.time, value: 2 * pv - prev.l });
        s1.push({ time: b.time, value: 2 * pv - prev.h });
        r2.push({ time: b.time, value: pv + rng });
        s2.push({ time: b.time, value: pv - rng });
      }
      const lastPrev = days.length >= 2 ? byDay.get(days[days.length - 2]) : null;
      return {
        p, r1, s1, r2, s2,
        pdh: lastPrev ? lastPrev.h : null,
        pdl: lastPrev ? lastPrev.l : null,
        prevMid: lastPrev ? (lastPrev.h + lastPrev.l) / 2 : null
      };
    }
  };

  window.IndicatorsMath = IndicatorsMath;

  /* --------------------------------------------------------------------------
     5. REAL MARKET DATA FEED (TWELVE DATA 5,000-BAR + INFINITE HISTORY +
        LATEST OHLC SYNC + WEEKEND & FLAT CANDLE REMOVAL + BINANCE CRYPTO)
     -------------------------------------------------------------------------- */
  const DataFeed = {
    isWeekendTimestamp(tsSec, sym = 'XAUUSD', tfSec = 60) {
      const meta = TVStore.getSymMeta(sym);
      if (meta.cat === 'Crypto') return false;

      const d = new Date(Number(tsSec) * 1000);
      const utcDay = d.getUTCDay();
      const utcHour = d.getUTCHours();
      const step = Math.max(60, Number(tfSec) || 60);

      if (step >= 86400) {
        return utcDay === 6 || utcDay === 0;
      }

      if (utcDay === 6) return true;
      if (utcDay === 0 && utcHour < 22) return true;
      if (utcDay === 5 && utcHour >= 22) return true;
      return false;
    },

    isWeekendMarketClosed() {
      const nowSec = Math.floor(Date.now() / 1000);
      return this.isWeekendTimestamp(nowSec, 'XAUUSD', 60);
    },

    isSymbolMarketClosed(sym) {
      const meta = TVStore.getSymMeta(sym);
      if (meta.cat === 'Crypto') return false;
      const nowSec = Math.floor(Date.now() / 1000);
      return this.isWeekendTimestamp(nowSec, sym, 60);
    },

    sanitizeBars(bars, sym = null, tfSec = 60) {
      if (!Array.isArray(bars) || !bars.length) return [];
      const meta = sym ? TVStore.getSymMeta(sym) : null;
      const isNonCrypto = meta ? meta.cat !== 'Crypto' : false;
      const step = Math.max(60, Number(tfSec) || 60);

      const byTime = new Map();
      for (const b of bars) {
        const t = Math.floor(Number(b.time));
        const o = Number(b.open), h = Number(b.high), l = Number(b.low), c = Number(b.close);
        if (!isFinite(t) || t <= 0 || !isFinite(o) || !isFinite(h) || !isFinite(l) || !isFinite(c)) continue;

        if (isNonCrypto && this.isWeekendTimestamp(t, sym, step)) {
          continue;
        }

        byTime.set(t, {
          time: t,
          open: o,
          high: Math.max(o, h, l, c),
          low: Math.min(o, h, l, c),
          close: c,
          volume: Number(b.volume) || 1
        });
      }

      const sorted = [...byTime.values()].sort((a, b) => a.time - b.time);

      if (!isNonCrypto || step >= 86400) {
        return sorted;
      }

      const cleaned = [];
      for (let i = 0; i < sorted.length; i++) {
        const cur = sorted[i];
        const isFlat = cur.open === cur.high && cur.high === cur.low && cur.low === cur.close;
        if (isFlat) {
          const prev = sorted[i - 1];
          const next = sorted[i + 1];
          const prevSameFlat = prev && prev.open === prev.high && prev.high === prev.low && prev.low === prev.close && prev.close === cur.close;
          const nextSameFlat = next && next.open === next.high && next.high === next.low && next.low === next.close && next.close === cur.close;
          const d = new Date(cur.time * 1000);
          const day = d.getUTCDay();
          const hr = d.getUTCHours();
          const nearWeekendBoundary = (day === 5 && hr >= 20) || day === 6 || day === 0 || (day === 1 && hr === 0);
          if (prevSameFlat || nextSameFlat || nearWeekendBoundary) {
            continue;
          }
        }
        cleaned.push(cur);
      }

      return cleaned;
    },

    getTwelveDataSymbol(sym) {
      const clean = String(sym || 'XAUUSD').toUpperCase().replace(/[^A-Z0-9/]/g, '');
      if (clean.includes('/')) return clean;
      const map = {
        XAUUSD: 'XAU/USD', XAGUSD: 'XAG/USD',
        EURUSD: 'EUR/USD', GBPUSD: 'GBP/USD', USDJPY: 'USD/JPY',
        AUDUSD: 'AUD/USD', USDCAD: 'USD/CAD', USDCHF: 'USD/CHF', NZDUSD: 'NZD/USD',
        USOIL: 'WTI/USD', UKOIL: 'BRENT/USD',
        NAS100: 'NDX', SPX500: 'SPX', GER40: 'GDAXI',
        AAPL: 'AAPL', TSLA: 'TSLA', NVDA: 'NVDA',
        BTCUSD: 'BTC/USD', ETHUSD: 'ETH/USD', SOLUSD: 'SOL/USD'
      };
      if (map[clean]) return map[clean];
      if (clean.length === 6 && /^[A-Z]{6}$/.test(clean)) {
        return clean.slice(0, 3) + '/' + clean.slice(3);
      }
      return clean;
    },

    getTwelveDataInterval(tfSec) {
      const n = Number(tfSec);
      const map = {
        60: '1min',
        180: '1min',
        300: '5min',
        900: '15min',
        1800: '30min',
        3600: '1h',
        7200: '2h',
        14400: '4h',
        43200: '4h',
        86400: '1day',
        604800: '1week',
        2592000: '1month'
      };
      return map[n] || '5min';
    },

    getBinanceSymbol(sym) {
      const clean = String(sym || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (clean.endsWith('USDT')) return clean;
      if (clean.endsWith('USD')) return clean.slice(0, -3) + 'USDT';
      return clean + 'USDT';
    },

    getBinanceInterval(tfSec) {
      const n = Number(tfSec);
      const map = { 60: '1m', 180: '3m', 300: '5m', 900: '15m', 1800: '30m', 3600: '1h', 7200: '2h', 14400: '4h', 43200: '12h', 86400: '1d', 604800: '1w', 2592000: '1M' };
      return map[n] || '1m';
    },

    aggregateBars(bars, tfSec) {
      const step = Math.max(60, Number(tfSec) || 60);
      if (!bars.length || step <= 60) return bars;
      const out = [];
      let cur = null;
      for (const b of bars) {
        const bucket = Math.floor(b.time / step) * step;
        if (!cur || cur.time !== bucket) {
          if (cur) out.push(cur);
          cur = { time: bucket, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 1 };
        } else {
          cur.high = Math.max(cur.high, b.high);
          cur.low = Math.min(cur.low, b.low);
          cur.close = b.close;
          cur.volume += (b.volume || 1);
        }
      }
      if (cur) out.push(cur);
      return out;
    },

    fetchWithTimeout(url, opts = {}, ms = 7500) {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
      return fetch(url, Object.assign({}, opts, { signal: ctrl ? ctrl.signal : undefined }))
        .finally(() => { if (timer) clearTimeout(timer); });
    },

    async fetchTwelveDataHistory(sym, tfSec, beforeTimeSec = null, outputsizeOverride = 5000) {
      const apiKey = (TVStore.twelveDataKey || '').trim();
      if (!apiKey) throw new Error('Twelve Data API key not set');

      const tdSym = this.getTwelveDataSymbol(sym);
      const tdInt = this.getTwelveDataInterval(tfSec);
      const needAgg = Number(tfSec) === 180 || Number(tfSec) === 43200;
      const outputsize = Math.max(5, Math.min(5000, Number(outputsizeOverride) || 5000));

      let url = `https://api.twelvedata.com/time_series?symbol=${encodeURIComponent(tdSym)}&interval=${encodeURIComponent(tdInt)}&outputsize=${outputsize}&timezone=UTC&apikey=${encodeURIComponent(apiKey)}`;
      if (beforeTimeSec && isFinite(beforeTimeSec) && beforeTimeSec > 0) {
        const endIso = new Date((Math.floor(beforeTimeSec) - 1) * 1000).toISOString().replace('T', ' ').slice(0, 19);
        url += `&end_date=${encodeURIComponent(endIso)}`;
      }

      const res = await this.fetchWithTimeout(url, { cache: 'no-store' }, 8500);
      if (!res.ok) throw new Error('Twelve Data HTTP ' + res.status);
      const json = await res.json();

      if (json?.status === 'error') {
        throw new Error(json.message || 'Twelve Data API error');
      }
      const values = json?.values;
      if (!Array.isArray(values) || !values.length) {
        return [];
      }

      const rawBars = [];
      for (const v of values) {
        const dtStr = String(v.datetime || '').trim();
        const iso = dtStr.includes(' ') ? dtStr.replace(' ', 'T') + 'Z' : dtStr + 'T00:00:00Z';
        const ms = Date.parse(iso);
        if (!isFinite(ms)) continue;
        rawBars.push({
          time: Math.floor(ms / 1000),
          open: Number(v.open),
          high: Number(v.high),
          low: Number(v.low),
          close: Number(v.close),
          volume: Number(v.volume) || 1
        });
      }

      const baseTf = needAgg ? (Number(tfSec) === 180 ? 60 : 14400) : tfSec;
      const clean = this.sanitizeBars(rawBars, sym, baseTf);
      if (!clean.length) return [];
      return needAgg ? this.sanitizeBars(this.aggregateBars(clean, tfSec), sym, tfSec) : clean;
    },

    async fetchBinanceHistory(sym, tfSec, beforeTimeSec = null, limitOverride = 1000) {
      const bSym = this.getBinanceSymbol(sym);
      const interval = this.getBinanceInterval(tfSec);
      const limit = Math.max(5, Math.min(1000, Number(limitOverride) || 1000));
      let url = `https://api.binance.com/api/v3/klines?symbol=${bSym}&interval=${interval}&limit=${limit}`;
      if (beforeTimeSec && isFinite(beforeTimeSec) && beforeTimeSec > 0) {
        url += `&endTime=${(Math.floor(beforeTimeSec) - 1) * 1000}`;
      }
      const res = await this.fetchWithTimeout(url, { cache: 'no-store' }, 5000);
      if (!res.ok) throw new Error('Binance HTTP ' + res.status);
      const rows = await res.json();
      if (!Array.isArray(rows) || !rows.length) return [];
      return this.sanitizeBars(rows.map(r => ({
        time: Math.floor(Number(r[0]) / 1000),
        open: Number(r[1]),
        high: Number(r[2]),
        low: Number(r[3]),
        close: Number(r[4]),
        volume: Number(r[5]) || 1
      })), sym, tfSec);
    },

    async loadHistory(sym, tfSec) {
      const meta = TVStore.getSymMeta(sym);
      let bars = [];

      if (meta.cat === 'Crypto') {
        try { bars = await this.fetchBinanceHistory(sym, tfSec); } catch (_) {}
      }

      if (!bars.length) {
        if (!TVStore.twelveDataKey) {
          window.TVUI?.toast?.('Menu me Twelve Data API Key add karein', 3000);
          return [];
        }
        try {
          bars = await this.fetchTwelveDataHistory(sym, tfSec);
        } catch (err) {
          window.TVUI?.toast?.(err.message || 'Twelve Data load failed', 3000);
          return [];
        }
      }

      bars = this.sanitizeBars(bars, sym, tfSec);
      if (bars.length) {
        const last = bars[bars.length - 1];
        const first = bars[0];
        TVStore.quotes[meta.sym] = {
          last: last.close,
          open: first.open,
          high: Math.max(...bars.slice(-24).map(x => x.high)),
          low: Math.min(...bars.slice(-24).map(x => x.low)),
          prevLast: bars.length > 1 ? bars[bars.length - 2].close : last.open
        };
      }
      return bars;
    },

    async loadOlderHistory(sym, tfSec, earliestTimeSec) {
      if (!earliestTimeSec || !isFinite(earliestTimeSec)) return [];
      const meta = TVStore.getSymMeta(sym);
      let older = [];

      if (meta.cat === 'Crypto') {
        try { older = await this.fetchBinanceHistory(sym, tfSec, earliestTimeSec); } catch (_) {}
      } else if (TVStore.twelveDataKey) {
        try { older = await this.fetchTwelveDataHistory(sym, tfSec, earliestTimeSec); } catch (_) {}
      }

      return this.sanitizeBars(older, sym, tfSec);
    },

    async loadLatestBars(sym, tfSec, count = 6) {
      const meta = TVStore.getSymMeta(sym);
      const needAgg = Number(tfSec) === 180 || Number(tfSec) === 43200;
      const reqCount = needAgg ? Math.max(18, count * 3) : Math.max(6, count);
      let latest = [];

      if (meta.cat === 'Crypto') {
        try { latest = await this.fetchBinanceHistory(sym, tfSec, null, reqCount); } catch (_) {}
      } else if (TVStore.twelveDataKey) {
        try { latest = await this.fetchTwelveDataHistory(sym, tfSec, null, reqCount); } catch (_) {}
      }

      return this.sanitizeBars(latest, sym, tfSec);
    },

    subscribeLive(sym, onTick, registerCleanup) {
      const meta = TVStore.getSymMeta(sym);
      const isClosed = this.isSymbolMarketClosed(meta.sym);

      if (meta.cat === 'Crypto') {
        const bSym = this.getBinanceSymbol(meta.sym).toLowerCase();
        let ws = null, closedManually = false, pollId = null;

        const startRestPoll = () => {
          if (pollId) return;
          pollId = setInterval(async () => {
            if (closedManually) return;
            try {
              const r = await this.fetchWithTimeout(`https://api.binance.com/api/v3/ticker/price?symbol=${bSym.toUpperCase()}&_=${Date.now()}`, { cache: 'no-store' }, 2500);
              const j = await r.json();
              const px = Number(j?.price);
              if (px > 0) onTick(px, px);
            } catch (_) {}
          }, 1500);
        };

        try {
          ws = new WebSocket(`wss://stream.binance.com:9443/ws/${bSym}@trade`);
          ws.onmessage = (ev) => {
            if (closedManually) return;
            try {
              const data = JSON.parse(ev.data);
              const px = Number(data?.p);
              if (px > 0) onTick(px, px);
            } catch (_) {}
          };
          ws.onerror = () => startRestPoll();
          ws.onclose = () => { if (!closedManually) startRestPoll(); };
        } catch (_) {
          startRestPoll();
        }

        registerCleanup(() => {
          closedManually = true;
          if (pollId) clearInterval(pollId);
          if (ws) { try { ws.close(); } catch (_) {} }
        });
        return;
      }

      if (isClosed) return;

      const apiKey = (TVStore.twelveDataKey || '').trim();
      if (!apiKey) return;

      const tdSym = this.getTwelveDataSymbol(meta.sym);
      let ws = null;
      let stopped = false;
      let pollId = null;

      const startTwelveRestPoll = () => {
        if (pollId || stopped) return;
        const pollOnce = async () => {
          if (stopped || this.isSymbolMarketClosed(meta.sym)) return;
          try {
            const url = `https://api.twelvedata.com/price?symbol=${encodeURIComponent(tdSym)}&apikey=${encodeURIComponent(apiKey)}`;
            const res = await this.fetchWithTimeout(url, { cache: 'no-store' }, 3500);
            if (!res.ok) return;
            const json = await res.json();
            const px = Number(json?.price);
            if (px > 0) onTick(px, px);
          } catch (_) {}
        };
        pollOnce();
        pollId = setInterval(pollOnce, 12000);
      };

      try {
        ws = new WebSocket(`wss://ws.twelvedata.com/v1/quotes/price?apikey=${encodeURIComponent(apiKey)}`);
        ws.onopen = () => {
          if (stopped) return;
          try {
            ws.send(JSON.stringify({
              action: 'subscribe',
              params: { symbols: tdSym }
            }));
          } catch (_) {}
        };
        ws.onmessage = (ev) => {
          if (stopped) return;
          try {
            const msg = JSON.parse(ev.data);
            const px = Number(msg?.price);
            if (px > 0) onTick(px, px);
          } catch (_) {}
        };
        ws.onerror = () => startTwelveRestPoll();
        ws.onclose = () => { if (!stopped) startTwelveRestPoll(); };
      } catch (_) {
        startTwelveRestPoll();
      }

      registerCleanup(() => {
        stopped = true;
        if (pollId) clearInterval(pollId);
        if (ws) { try { ws.close(); } catch (_) {} }
      });
    },

    async refreshAllWatchlistQuotes() {
      const syms = [...new Set(TVStore.watchlist)];
      const cryptos = syms.filter(s => TVStore.getSymMeta(s).cat === 'Crypto');
      if (cryptos.length) {
        try {
          const res = await this.fetchWithTimeout('https://api.binance.com/api/v3/ticker/24hr', { cache: 'no-store' }, 2500);
          if (res.ok) {
            const all = await res.json();
            const map = {};
            all.forEach(t => { map[t.symbol] = t; });
            cryptos.forEach(s => {
              const bSym = this.getBinanceSymbol(s);
              const t = map[bSym];
              if (t) {
                const last = Number(t.lastPrice), open = Number(t.openPrice);
                if (last > 0) {
                  TVStore.quotes[s] = {
                    last,
                    open: open > 0 ? open : (TVStore.quotes[s]?.open || last),
                    high: Number(t.highPrice) || last,
                    low: Number(t.lowPrice) || last,
                    prevLast: TVStore.quotes[s]?.last || last
                  };
                }
              }
            });
          }
        } catch (_) {}
      }
    }
  };

  window.DataFeed = DataFeed;

  /* --------------------------------------------------------------------------
     6. METATRADER 5 ENGINE (METAAPI CLOUD & MT5 BRIDGE)
     -------------------------------------------------------------------------- */
  const MT5Engine = {
    async connectAccount(cfg) {
      const mode = cfg.mode || 'metaapi';
      const server = String(cfg.server || '').trim();
      const login = String(cfg.login || '').trim();
      const password = String(cfg.password || '').trim();
      const metaApiToken = String(cfg.metaApiToken || '').trim();
      const metaApiAccountId = String(cfg.metaApiAccountId || '').trim();
      const bridgeUrl = String(cfg.bridgeUrl || '').trim().replace(/\/+$/, '');

      if (!server) throw new Error('Enter MT5 Server name');
      if (!login) throw new Error('Enter MT5 Login ID');
      if (!password) throw new Error('Enter MT5 Password');

      if (mode === 'metaapi') {
        if (!metaApiToken) throw new Error('Enter MetaApi Token');
        let accId = metaApiAccountId;
        const headers = { 'auth-token': metaApiToken, 'Content-Type': 'application/json' };
        if (!accId) {
          const accRes = await fetch('https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts', { headers });
          if (!accRes.ok) throw new Error('MetaApi auth failed (' + accRes.status + ')');
          const accounts = await accRes.json();
          const match = Array.isArray(accounts) ? (accounts.find(a => String(a.login) === login) || accounts[0]) : null;
          if (!match || !match._id) throw new Error('No MetaApi account found for login ' + login);
          accId = match._id;
        }
        TVStore.mt5 = Object.assign({}, TVStore.mt5, {
          connected: true, mode: 'metaapi', server, login, password, metaApiToken, metaApiAccountId: accId
        });
        TVStore.saveMT5();
        await this.refreshAccountData();
        return TVStore.mt5;
      } else {
        if (!bridgeUrl) throw new Error('Enter MT5 Bridge URL');
        const res = await fetch(`${bridgeUrl}/connect`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ server, login: Number(login), password })
        });
        if (!res.ok) throw new Error('MT5 Bridge connection failed (' + res.status + ')');
        const data = await res.json();
        TVStore.mt5 = Object.assign({}, TVStore.mt5, {
          connected: true, mode: 'bridge', server, login, password, bridgeUrl,
          account: data.account || TVStore.mt5.account,
          positions: data.positions || []
        });
        TVStore.saveMT5();
        return TVStore.mt5;
      }
    },

    async refreshAccountData() {
      const mt5 = TVStore.mt5;
      if (!mt5.connected) return;
      try {
        if (mt5.mode === 'metaapi' && mt5.metaApiToken && mt5.metaApiAccountId) {
          const headers = { 'auth-token': mt5.metaApiToken };
          const base = `https://mt-client-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts/${mt5.metaApiAccountId}`;
          const [infoRes, posRes] = await Promise.all([
            fetch(`${base}/account-information`, { headers }),
            fetch(`${base}/positions`, { headers })
          ]);
          if (infoRes.ok) {
            const info = await infoRes.json();
            mt5.account = {
              balance: Number(info.balance ?? mt5.account.balance ?? 0),
              equity: Number(info.equity ?? mt5.account.equity ?? 0),
              margin: Number(info.margin ?? 0),
              freeMargin: Number(info.freeMargin ?? 0),
              currency: info.currency || 'USD'
            };
          }
          if (posRes.ok) {
            const rawPos = await posRes.json();
            if (Array.isArray(rawPos)) {
              mt5.positions = rawPos.map(p => ({
                id: String(p.id),
                sym: String(p.symbol || '').toUpperCase(),
                side: String(p.type || '').includes('SELL') ? 'SELL' : 'BUY',
                lot: Number(p.volume || 0.01),
                entry: Number(p.openPrice || 0),
                sl: p.stopLoss ? Number(p.stopLoss) : null,
                tp: p.takeProfit ? Number(p.takeProfit) : null,
                profit: Number(p.profit || 0)
              }));
            }
          }
          TVStore.saveMT5();
        } else if (mt5.mode === 'bridge' && mt5.bridgeUrl) {
          const res = await fetch(`${mt5.bridgeUrl}/state`);
          if (res.ok) {
            const d = await res.json();
            if (d.account) mt5.account = d.account;
            if (Array.isArray(d.positions)) mt5.positions = d.positions;
            TVStore.saveMT5();
          }
        }
      } catch (_) {}
    },

    async placeOrder(sym, side, orderType, lot, price, sl, tp) {
      const mt5 = TVStore.mt5;
      if (!mt5.connected) throw new Error('Connect your MT5 account first');
      const cleanSym = String(sym || 'XAUUSD').toUpperCase();
      const vol = Math.max(0.01, Number(lot) || 0.01);

      if (mt5.mode === 'metaapi' && mt5.metaApiToken && mt5.metaApiAccountId) {
        const res = await fetch(`https://mt-client-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts/${mt5.metaApiAccountId}/trade`, {
          method: 'POST',
          headers: { 'auth-token': mt5.metaApiToken, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actionType: side === 'BUY' ? 'ORDER_TYPE_BUY' : 'ORDER_TYPE_SELL',
            symbol: cleanSym,
            volume: vol,
            stopLoss: sl || undefined,
            takeProfit: tp || undefined
          })
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(out.message || 'MT5 trade failed');
        await this.refreshAccountData();
        return out;
      }

      if (mt5.mode === 'bridge' && mt5.bridgeUrl) {
        const res = await fetch(`${mt5.bridgeUrl}/order`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ symbol: cleanSym, side, volume: vol, price, sl, tp })
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(out.error || 'MT5 bridge order failed');
        await this.refreshAccountData();
        return out;
      }

      throw new Error('MT5 transport not configured');
    },

    async closeOrder(posId) {
      const mt5 = TVStore.mt5;
      if (!mt5.connected) return;
      if (mt5.mode === 'metaapi' && mt5.metaApiToken && mt5.metaApiAccountId) {
        await fetch(`https://mt-client-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts/${mt5.metaApiAccountId}/trade`, {
          method: 'POST',
          headers: { 'auth-token': mt5.metaApiToken, 'Content-Type': 'application/json' },
          body: JSON.stringify({ actionType: 'POSITION_CLOSE_ID', positionId: String(posId) })
        });
        await this.refreshAccountData();
      } else if (mt5.mode === 'bridge' && mt5.bridgeUrl) {
        await fetch(`${mt5.bridgeUrl}/close`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: posId })
        });
        await this.refreshAccountData();
      }
    },

    disconnectAccount() {
      TVStore.mt5.connected = false;
      TVStore.mt5.positions = [];
      TVStore.saveMT5();
    }
  };

  window.MT5Engine = MT5Engine;

  /* --------------------------------------------------------------------------
     7. GEOMETRY HELPER & CSV EXPORT
     -------------------------------------------------------------------------- */
  window.distToSegment = function (px, py, x1, y1, x2, y2) {
    const l2 = (x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1);
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    let t = ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  };

  window.exportPaneToCSV = function (pane) {
    if (!pane || !pane.bars.length) return;
    const lines = ['timestamp,open,high,low,close,volume'];
    pane.bars.forEach(b => {
      lines.push(`${new Date(b.time * 1000).toISOString()},${b.open},${b.high},${b.low},${b.close},${b.volume || 0}`);
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${pane.sym}_${TVStore.getTfLabel(pane.tf)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
})();
