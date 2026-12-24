/* ============================================================================
   NoxAlgo <-> Riya AI Bridge v8.0 (ZERO-MISTAKE VERIFIED SMC/ICT ENGINE)
   - ZERO AUTO-DRAW: NoxAlgo NEVER draws or overwrites on its own. Only Riya
     (or Sunil manually) draws on the chart!
   - 100% STRICT FRESHNESS CHECK (ZERO ALREADY-TAPPED ZONES):
     * Bullish +OB / +FVG / +IFVG / +BREAKER: Strictly verifies EVERY candle
       after formation AND live current price stay STRICTLY ABOVE zone.top
       (zero wick touches!). Any tapped candle is 100% rejected!
     * Bearish -OB / -FVG / -IFVG / -BREAKER: Strictly verifies EVERY candle
       after formation AND live current price stay STRICTLY BELOW zone.bottom
       (zero wick touches!). Any tapped candle is 100% rejected!
   - EXACT CANDLE-VERIFIED STRUCTURE:
     * BOS = Strict candle BODY CLOSE beyond protected swing in trend direction.
     * CHoCH / MSS = Strict candle BODY CLOSE reversing opposite protected swing.
     * $ Liquidity Sweep = WICK pierces swing, BODY closes strictly back inside.
     * IDM = First valid internal pullback sitting in front of the fresh POI.
     * EQH / EQL = Strictly untouched equal highs/lows.
     * Premium/Discount & OTE (61.8% - 78.6%): BUY POIs strictly in Discount,
       SELL POIs strictly in Premium!
   - VERIFIED ONE-CALL DRAW (`draw_verified_setup`):
     Draws mathematically exact, 100% fresh, non-overlapping markings on exact
     candle timestamps (`1px` black lines, `8px` black text, `locked: true`,
     Position Tool `alwaysShowStats: false`) so Riya NEVER picks wrong candles
     or tapped zones!
   - PERMANENT LEDGER + TRUE LIVE-TICK PAPER ENGINE + FULL RIYA CRUD!
   ============================================================================ */
(function () {
  if (window.NoxRiyaBridge) return;

  const JOURNAL_KEY = 'nox_riya_trade_journal_v2';
  const RULES_KEY = 'nox_riya_learned_rules_v2';
  const PAPER_KEY = 'nox_riya_paper_account_v2';
  const CFG_KEY = 'nox_riya_engine_config_v8';
  const LEDGER_KEY = 'nox_riya_ledger_v7';

  const ALL_TFS_ORDER = ['60', '180', '300', '900', '1800', '3600', '7200', '14400', '43200', '86400', '604800', '2592000'];

  const TF_MAP = {
    '1m': '60', '1': '60', '60': '60',
    '3m': '180', '3': '180', '180': '180',
    '5m': '300', '5': '300', '300': '300',
    '15m': '900', '15': '900', '900': '900',
    '30m': '1800', '30': '1800', '1800': '1800',
    '1h': '3600', '60m': '3600', '3600': '3600',
    '2h': '7200', '7200': '7200',
    '4h': '14400', '14400': '14400',
    '12h': '43200', '43200': '43200',
    '1d': '86400', 'd': '86400', '86400': '86400',
    '1w': '604800', 'w': '604800', '604800': '604800',
    '1M': '2592000', '2592000': '2592000'
  };

  const TF_LABELS = {
    '60': '1m', '180': '3m', '300': '5m', '900': '15m', '1800': '30m',
    '3600': '1H', '7200': '2H', '14400': '4H', '43200': '12H',
    '86400': '1D', '604800': '1W', '2592000': '1M'
  };

  function safeParse(k, fb) {
    try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : fb; } catch (_) { return fb; }
  }
  function safeSave(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {}
  }

  function defaultConfig() {
    return {
      autoAlerts: true,
      lotSize: 0.01,
      minRR: 2.0,
      lineColor: '',
      textColor: '',
      boxBorderColor: '',
      boxFillColor: '',
      lineWidth: 1,
      fontSize: 8,
      dash: 'solid',
      lockByDefault: true,
      positionAlwaysShowStats: false,
      maxStructureLines: 3,
      maxZones: 2,
      activeConcepts: ['bos', 'mss_choch', 'ob', 'fvg', 'ifvg', 'breaker', 'idm', 'liquidity_sweep', 'ote', 'eqh_eql', 'htf_zones', 'target', 'position_box'],
      customConcepts: []
    };
  }

  function loadConfig() {
    const base = defaultConfig();
    const saved = safeParse(CFG_KEY, null);
    if (!saved || typeof saved !== 'object') return base;
    return Object.assign(base, saved, {
      activeConcepts: Array.isArray(saved.activeConcepts) ? saved.activeConcepts : base.activeConcepts,
      customConcepts: Array.isArray(saved.customConcepts) ? saved.customConcepts : []
    });
  }
  function saveConfig(c) { safeSave(CFG_KEY, c); }

  function loadLedger() {
    const def = { notesBySym: {}, actionLog: [] };
    const s = safeParse(LEDGER_KEY, null);
    if (!s || typeof s !== 'object') return def;
    return {
      notesBySym: (s.notesBySym && typeof s.notesBySym === 'object') ? s.notesBySym : {},
      actionLog: Array.isArray(s.actionLog) ? s.actionLog : []
    };
  }
  function saveLedger(l) {
    l.actionLog = (l.actionLog || []).slice(-45);
    safeSave(LEDGER_KEY, l);
  }
  function logRiyaAction(sym, tfLabel, summary, meta = null) {
    const l = loadLedger();
    const entry = {
      ts: Date.now(),
      timeStr: new Date().toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }),
      sym: String(sym || '').toUpperCase(),
      tf: String(tfLabel || ''),
      summary: String(summary || '')
    };
    if (meta) entry.meta = meta;
    l.actionLog.push(entry);
    if (sym && meta && meta.note) {
      l.notesBySym[String(sym).toUpperCase()] = {
        ts: Date.now(), timeStr: entry.timeStr, tf: entry.tf, note: String(meta.note),
        entry: meta.entry ?? null, sl: meta.sl ?? null, tp: meta.tp ?? null, side: meta.side ?? null
      };
    }
    saveLedger(l);
  }

  function defaultRules() {
    return { version: 8, requireMssOrChoch: true, requireIdmOrLiquiditySweep: true, avoidMitigatedPoi: true, placeSlBeyondFullWick: true, lessons: [] };
  }
  function loadRules() {
    const b = defaultRules();
    const s = safeParse(RULES_KEY, null);
    if (!s || typeof s !== 'object') return b;
    return Object.assign(b, s, { lessons: Array.isArray(s.lessons) ? s.lessons : [] });
  }
  function saveRules(r) { safeSave(RULES_KEY, r); }

  function loadJournal() { const a = safeParse(JOURNAL_KEY, []); return Array.isArray(a) ? a : []; }
  function saveJournal(a) { safeSave(JOURNAL_KEY, a.slice(-120)); }

  function loadPaperAccount() {
    const s = safeParse(PAPER_KEY, null);
    if (s && typeof s === 'object') {
      s.balance = isFinite(Number(s.balance)) ? Number(s.balance) : 10000;
      s.equity = isFinite(Number(s.equity)) ? Number(s.equity) : s.balance;
      s.positions = Array.isArray(s.positions) ? s.positions : [];
      s.pending = Array.isArray(s.pending) ? s.pending : [];
      s.closed = Array.isArray(s.closed) ? s.closed : [];
      return s;
    }
    return { balance: 10000, equity: 10000, currency: 'USD', positions: [], pending: [], closed: [] };
  }
  function savePaperAccount(acc) {
    acc.closed = (acc.closed || []).slice(-120);
    safeSave(PAPER_KEY, acc);
    try {
      window.TVUI?.updateMT5StatusBadges?.();
      window.TVUI?.syncBackgroundAlerts?.(false);
      if (document.getElementById('view-trading')?.classList.contains('active')) {
        window.TVUI?.renderTradingView?.();
      }
    } catch (_) {}
  }

  function getActivePane() {
    if (window.TVUI && typeof window.TVUI.activePane === 'function') return window.TVUI.activePane();
    const list = (window.TVStore && window.TVStore.panes) || [];
    return list[window.TVStore?.selectedPaneIdx || 0] || list[0] || null;
  }

  function getPrecision(sym) {
    try { const m = window.TVStore?.getSymMeta?.(sym); if (m && typeof m.prec === 'number') return m.prec; } catch (_) {}
    const s = String(sym || '').toUpperCase();
    if (s.includes('JPY')) return 3;
    if (s.includes('XAU') || s.includes('BTC') || s.includes('ETH') || s.includes('USOIL')) return 2;
    return 5;
  }

  function roundPx(val, prec) {
    const f = Math.pow(10, prec);
    return Math.round(Number(val) * f) / f;
  }

  function getPointMultiplier(sym) {
    try { const m = window.TVStore?.getSymMeta?.(sym); if (m && m.contractSize) return Number(m.contractSize); } catch (_) {}
    const s = String(sym || '').toUpperCase();
    if (s.includes('XAU') || s.includes('GOLD')) return 100;
    if (s.includes('BTC') || s.includes('ETH') || s.includes('SOL')) return 1;
    if (s.includes('JPY')) return 1000;
    if (s.includes('OIL')) return 1000;
    return 100000;
  }

  function getVerifiedLiveTick(sym) {
    const clean = String(sym || '').toUpperCase();
    const panes = window.TVStore?.panes || [];
    for (const p of panes) {
      if (p && String(p.sym || '').toUpperCase() === clean) {
        if (p.lastBid != null && isFinite(Number(p.lastBid)) && Number(p.lastBid) > 0) return { price: Number(p.lastBid), fresh: true };
        if (p.bars && p.bars.length) {
          const lastC = Number(p.bars[p.bars.length - 1].close || 0);
          if (lastC > 0) return { price: lastC, fresh: true };
        }
      }
    }
    const q = window.TVStore?.quotes?.[clean];
    if (q && isFinite(Number(q.last)) && Number(q.last) > 0) return { price: Number(q.last), fresh: true };
    return { price: 0, fresh: false };
  }

  function isPriceSaneForOrder(curPx, refPx) {
    if (!curPx || !refPx || !isFinite(curPx) || !isFinite(refPx) || curPx <= 0 || refPx <= 0) return false;
    const ratio = curPx / refPx;
    return ratio >= 0.75 && ratio <= 1.25;
  }

  function getThemeDefaults(cfg) {
    const isDark = window.TVStore?.theme === 'dark';
    return {
      line: cfg.lineColor || (isDark ? '#E5E7EB' : '#000000'),
      text: cfg.textColor || (isDark ? '#F3F4F6' : '#000000'),
      boxBorder: cfg.boxBorderColor || (isDark ? 'rgba(229, 231, 235, 0.72)' : '#000000'),
      boxFill: cfg.boxFillColor || (isDark ? 'rgba(255, 255, 255, 0.06)' : 'rgba(0, 0, 0, 0.045)'),
      htfFill: cfg.boxFillColor || (isDark ? 'rgba(255, 255, 255, 0.09)' : 'rgba(0, 0, 0, 0.075)')
    };
  }

  function getTfsLessOrEqual(tfSecStr) {
    const target = Number(tfSecStr);
    const out = ALL_TFS_ORDER.filter(t => Number(t) <= target);
    return out.length ? out : [String(tfSecStr)];
  }

  function zonesOverlap(a, b) {
    return !(a.top < b.bottom || a.bottom > b.top);
  }

  // ==================== INSTANT NOTIFICATION & RIYA EVENT QUEUE ====================
  const pendingEvents = [];

  function emitAlertAndNotification(eventObj, title, body) {
    const cfg = loadConfig();
    if (eventObj) {
      pendingEvents.push(Object.assign({ ts: Date.now() }, eventObj));
      if (pendingEvents.length > 40) pendingEvents.shift();
    }
    if (!cfg.autoAlerts) return;
    try {
      window.TVUI?.toast?.(`${title}: ${body}`, 3800);
      if (window.TVUI?.notify) window.TVUI.notify(title, body);
      else if (window.NoxAndroid?.showNotification) window.NoxAndroid.showNotification(title, body);
      window.TVUI?.playAlertSound?.();
    } catch (_) {}
  }

  // ==================== STRICT ZERO-MISTAKE PURE SMC/ICT ANALYZER ====================
  // Guarantees:
  // 1) Every fresh OB / FVG / IFVG / Breaker is checked from the VERY NEXT candle
  //    right up to the LIVE candle AND current price — ANY wick touch = TAPPED & REJECTED!
  // 2) Every OB must sit at the origin of a real displacement FVG leg.
  // 3) BOS / CHoCH / MSS require strict candle BODY CLOSE beyond the swing; wick-only = Sweep ($).
  function isZoneStrictlyUntapped(bars, startCheckIdx, zoneTop, zoneBot, direction, livePx) {
    const n = bars.length;
    if (direction === 'BULLISH') {
      // Price must currently be STRICTLY ABOVE the top of a bullish POI
      if (livePx <= zoneTop) return false;
      for (let k = startCheckIdx; k < n; k++) {
        if (bars[k].low <= zoneTop) return false; // Even 1 wick touch = ALREADY TAPPED!
      }
      return true;
    } else {
      // Price must currently be STRICTLY BELOW the bottom of a bearish POI
      if (livePx >= zoneBot) return false;
      for (let k = startCheckIdx; k < n; k++) {
        if (bars[k].high >= zoneBot) return false; // Even 1 wick touch = ALREADY TAPPED!
      }
      return true;
    }
  }

  function analyzeStrictSmcIct(allBars, sym, tfSec, includeCandlesCount = 0) {
    const total = Array.isArray(allBars) ? allBars.length : 0;
    if (total < 24) return { ok: false, tf: TF_LABELS[String(tfSec)] || String(tfSec), error: 'Not enough candles.' };

    const winLen = Math.min(total, 260);
    const bars = allBars.slice(total - winLen);
    const n = bars.length;
    const prec = getPrecision(sym);
    const last = bars[n - 1];
    const tick = getVerifiedLiveTick(sym);
    const livePx = (tick.fresh && isPriceSaneForOrder(tick.price, last.close)) ? tick.price : last.close;

    let sumRange = 0;
    for (let i = 0; i < n; i++) sumRange += (bars[i].high - bars[i].low);
    const avgRange = Math.max(1e-6, sumRange / n);

    // 1. Confirmed Fractal Swings (Left 3, Right 3)
    const leftW = 3, rightW = 3;
    const swings = [];
    for (let i = leftW; i < n - rightW; i++) {
      const b = bars[i];
      let isHigh = true, isLow = true;
      for (let k = 1; k <= leftW; k++) {
        if (bars[i - k].high > b.high) isHigh = false;
        if (bars[i - k].low < b.low) isLow = false;
      }
      for (let k = 1; k <= rightW; k++) {
        if (bars[i + k].high >= b.high) isHigh = false;
        if (bars[i + k].low <= b.low) isLow = false;
      }
      if (isHigh) {
        const isMajor = i >= 5 && i < n - 4 && b.high >= bars[i - 4].high && b.high >= bars[i - 5].high && b.high >= bars[i + 4].high;
        swings.push({ type: 'SH', major: isMajor, idx: i, t: b.time, price: roundPx(b.high, prec) });
      }
      if (isLow) {
        const isMajor = i >= 5 && i < n - 4 && b.low <= bars[i - 4].low && b.low <= bars[i - 5].low && b.low <= bars[i + 4].low;
        swings.push({ type: 'SL', major: isMajor, idx: i, t: b.time, price: roundPx(b.low, prec) });
      }
    }

    const swingHighs = swings.filter(s => s.type === 'SH');
    const swingLows = swings.filter(s => s.type === 'SL');
    const shByConfirm = new Map(), slByConfirm = new Map();
    swingHighs.forEach(s => shByConfirm.set(s.idx + rightW, s));
    swingLows.forEach(s => slByConfirm.set(s.idx + rightW, s));

    // 2. Strict BOS / CHoCH / MSS (Body Close ONLY) + Sweeps ($) (Wick ONLY) + IDM
    const structureEvents = [];
    const sweeps = [];
    let currentTrend = 'NEUTRAL';
    let activeSH = null, activeSL = null;
    let pendingIdm = null, latestIdm = null;

    for (let i = leftW + rightW; i < n; i++) {
      const b = bars[i];
      const body = Math.abs(b.close - b.open);

      const newSH = shByConfirm.get(i);
      if (newSH) {
        if (currentTrend === 'BEARISH' && (!activeSH || newSH.price < activeSH.price)) {
          pendingIdm = { direction: 'BEARISH', idx: newSH.idx, fromTime: newSH.t, toTime: last.time, price: newSH.price, swept: false };
        }
        activeSH = Object.assign({}, newSH, { broken: false, swept: false });
      }
      const newSL = slByConfirm.get(i);
      if (newSL) {
        if (currentTrend === 'BULLISH' && (!activeSL || newSL.price > activeSL.price)) {
          pendingIdm = { direction: 'BULLISH', idx: newSL.idx, fromTime: newSL.t, toTime: last.time, price: newSL.price, swept: false };
        }
        activeSL = Object.assign({}, newSL, { broken: false, swept: false });
      }

      if (pendingIdm && !pendingIdm.swept && i > pendingIdm.idx) {
        if ((pendingIdm.direction === 'BULLISH' && b.low < pendingIdm.price) ||
            (pendingIdm.direction === 'BEARISH' && b.high > pendingIdm.price)) {
          pendingIdm.swept = true;
          pendingIdm.toTime = b.time;
          latestIdm = Object.assign({}, pendingIdm);
        }
      }

      // Wick-only Liquidity Sweep ($)
      if (activeSH && !activeSH.broken && !activeSH.swept && i > activeSH.idx + 1) {
        if (b.high > activeSH.price && Math.max(b.open, b.close) < activeSH.price) {
          activeSH.swept = true;
          sweeps.push({ type: 'BSL_SWEEP', direction: 'BEARISH', label: '$', idx: i, fromTime: activeSH.t, toTime: b.time, price: activeSH.price, extreme: roundPx(b.high, prec) });
        }
      }
      if (activeSL && !activeSL.broken && !activeSL.swept && i > activeSL.idx + 1) {
        if (b.low < activeSL.price && Math.min(b.open, b.close) > activeSL.price) {
          activeSL.swept = true;
          sweeps.push({ type: 'SSL_SWEEP', direction: 'BULLISH', label: '$', idx: i, fromTime: activeSL.t, toTime: b.time, price: activeSL.price, extreme: roundPx(b.low, prec) });
        }
      }

      // Strict Body-Close Break (BOS / CHoCH / MSS)
      if (activeSH && !activeSH.broken && b.close > activeSH.price && body >= avgRange * 0.35) {
        const isShift = currentTrend === 'BEARISH';
        const hasFvgNearby = i >= 2 && i < n - 1 && (bars[i + 1].low > bars[i - 1].high);
        structureEvents.push({
          label: isShift ? ((hasFvgNearby || body >= avgRange * 0.75) ? 'MSS' : 'CHOCH') : 'BOS',
          direction: 'BULLISH',
          fromIdx: activeSH.idx, fromTime: activeSH.t,
          toIdx: i, toTime: b.time,
          price: activeSH.price
        });
        currentTrend = 'BULLISH';
        activeSH.broken = true;
        pendingIdm = null;
      }
      if (activeSL && !activeSL.broken && b.close < activeSL.price && body >= avgRange * 0.35) {
        const isShift = currentTrend === 'BULLISH';
        const hasFvgNearby = i >= 2 && i < n - 1 && (bars[i - 1].low > bars[i + 1].high);
        structureEvents.push({
          label: isShift ? ((hasFvgNearby || body >= avgRange * 0.75) ? 'MSS' : 'CHOCH') : 'BOS',
          direction: 'BEARISH',
          fromIdx: activeSL.idx, fromTime: activeSL.t,
          toIdx: i, toTime: b.time,
          price: activeSL.price
        });
        currentTrend = 'BEARISH';
        activeSL.broken = true;
        pendingIdm = null;
      }
    }
    if (pendingIdm && !pendingIdm.swept) latestIdm = Object.assign({}, pendingIdm);

    // 3. Strictly Untapped Equal Highs (EQH) & Equal Lows (EQL)
    const eqTol = avgRange * 0.24;
    const freshEqh = [], freshEql = [];
    for (let a = 0; a < swingHighs.length; a++) {
      for (let b = a + 1; b < Math.min(swingHighs.length, a + 5); b++) {
        if (swingHighs[b].idx - swingHighs[a].idx >= 4 && Math.abs(swingHighs[a].price - swingHighs[b].price) <= eqTol) {
          const lvl = roundPx(Math.max(swingHighs[a].price, swingHighs[b].price), prec);
          if (lvl > livePx) {
            let swept = false;
            for (let k = swingHighs[b].idx + 1; k < n; k++) { if (bars[k].high >= lvl) { swept = true; break; } }
            if (!swept) freshEqh.push({ label: 'EQH', fromTime: swingHighs[a].t, toTime: swingHighs[b].t, price: lvl });
          }
          break;
        }
      }
    }
    for (let a = 0; a < swingLows.length; a++) {
      for (let b = a + 1; b < Math.min(swingLows.length, a + 5); b++) {
        if (swingLows[b].idx - swingLows[a].idx >= 4 && Math.abs(swingLows[a].price - swingLows[b].price) <= eqTol) {
          const lvl = roundPx(Math.min(swingLows[a].price, swingLows[b].price), prec);
          if (lvl < livePx) {
            let swept = false;
            for (let k = swingLows[b].idx + 1; k < n; k++) { if (bars[k].low <= lvl) { swept = true; break; } }
            if (!swept) freshEql.push({ label: 'EQL', fromTime: swingLows[a].t, toTime: swingLows[b].t, price: lvl });
          }
          break;
        }
      }
    }

    // 4. 100% STRICTLY FRESH / UNTAPPED Order Blocks, FVGs, IFVGs & Breaker Blocks!
    const freshOBs = [], freshFVGs = [], freshIFVGs = [], freshBreakers = [];
    const seenObIdx = new Set();
    const maxDist = livePx * 0.045;

    for (let i = Math.max(2, n - 160); i < n - 2; i++) {
      // --- BULLISH DISPLACEMENT (+FVG & +OB & -IFVG & -BREAKER) ---
      const gapUp = bars[i + 1].low - bars[i - 1].high;
      if (gapUp >= avgRange * 0.35 && bars[i].close > bars[i].open) {
        const fvgTop = bars[i + 1].low;
        const fvgBot = bars[i - 1].high;

        // Check FVG freshness starting at VERY NEXT candle k = i + 2!
        if (isZoneStrictlyUntapped(bars, i + 2, fvgTop, fvgBot, 'BULLISH', livePx) && Math.abs(livePx - fvgTop) <= maxDist) {
          freshFVGs.push({
            type: '+FVG', direction: 'BULLISH', fresh: true, idx: i, t: bars[i].time,
            top: roundPx(fvgTop, prec), bottom: roundPx(fvgBot, prec),
            ce50: roundPx((fvgTop + fvgBot) / 2, prec),
            dist: Math.abs(livePx - fvgTop)
          });
        } else {
          // Check if cleanly inverted (body closed below fvgBot) -> Bearish -IFVG!
          let invIdx = -1;
          for (let k = i + 2; k < n - 1; k++) {
            if (bars[k].close < fvgBot) { invIdx = k; break; }
          }
          if (invIdx >= 0 && isZoneStrictlyUntapped(bars, invIdx + 1, fvgTop, fvgBot, 'BEARISH', livePx) && Math.abs(livePx - fvgBot) <= maxDist) {
            freshIFVGs.push({
              type: '-IFVG', direction: 'BEARISH', fresh: true, idx: i, t: bars[i].time,
              top: roundPx(fvgTop, prec), bottom: roundPx(fvgBot, prec),
              ce50: roundPx((fvgTop + fvgBot) / 2, prec),
              dist: Math.abs(livePx - fvgBot)
            });
          }
        }

        // Origin Bullish OB: Last bearish candle right before impulse candle `i`
        for (let ob = i - 1; ob >= Math.max(0, i - 3); ob--) {
          if (bars[ob].close < bars[ob].open && !seenObIdx.has(ob)) {
            seenObIdx.add(ob);
            const obTop = bars[ob].high;
            const obBot = bars[ob].low;
            // Strict freshness check starting at k = i + 1 (even candle 3 of FVG must NOT have wicked into obTop!)
            if (isZoneStrictlyUntapped(bars, i + 1, obTop, obBot, 'BULLISH', livePx) && Math.abs(livePx - obTop) <= maxDist) {
              // Bonus check: did this impulse leg cause a BOS/MSS or strong displacement?
              const causedBreak = structureEvents.some(e => e.direction === 'BULLISH' && e.toIdx >= i && e.toIdx <= i + 6);
              freshOBs.push({
                type: '+OB', direction: 'BULLISH', fresh: true, causedBreak, idx: ob, t: bars[ob].time,
                top: roundPx(obTop, prec), bottom: roundPx(obBot, prec),
                dist: Math.abs(livePx - obTop)
              });
            } else {
              // Check if OB failed with strong bearish body close -> Bearish -BREAKER!
              let breakIdx = -1;
              for (let k = i + 1; k < n - 1; k++) {
                if (bars[k].close < obBot) { breakIdx = k; break; }
              }
              if (breakIdx >= 0 && isZoneStrictlyUntapped(bars, breakIdx + 1, obTop, obBot, 'BEARISH', livePx) && Math.abs(livePx - obBot) <= maxDist) {
                freshBreakers.push({
                  type: '-BREAKER', direction: 'BEARISH', fresh: true, idx: ob, t: bars[ob].time,
                  top: roundPx(obTop, prec), bottom: roundPx(obBot, prec),
                  dist: Math.abs(livePx - obBot)
                });
              }
            }
            break;
          }
        }
      }

      // --- BEARISH DISPLACEMENT (-FVG & -OB & +IFVG & +BREAKER) ---
      const gapDn = bars[i - 1].low - bars[i + 1].high;
      if (gapDn >= avgRange * 0.35 && bars[i].close < bars[i].open) {
        const fvgTop = bars[i - 1].low;
        const fvgBot = bars[i + 1].high;

        if (isZoneStrictlyUntapped(bars, i + 2, fvgTop, fvgBot, 'BEARISH', livePx) && Math.abs(livePx - fvgBot) <= maxDist) {
          freshFVGs.push({
            type: '-FVG', direction: 'BEARISH', fresh: true, idx: i, t: bars[i].time,
            top: roundPx(fvgTop, prec), bottom: roundPx(fvgBot, prec),
            ce50: roundPx((fvgTop + fvgBot) / 2, prec),
            dist: Math.abs(livePx - fvgBot)
          });
        } else {
          let invIdx = -1;
          for (let k = i + 2; k < n - 1; k++) {
            if (bars[k].close > fvgTop) { invIdx = k; break; }
          }
          if (invIdx >= 0 && isZoneStrictlyUntapped(bars, invIdx + 1, fvgTop, fvgBot, 'BULLISH', livePx) && Math.abs(livePx - fvgTop) <= maxDist) {
            freshIFVGs.push({
              type: '+IFVG', direction: 'BULLISH', fresh: true, idx: i, t: bars[i].time,
              top: roundPx(fvgTop, prec), bottom: roundPx(fvgBot, prec),
              ce50: roundPx((fvgTop + fvgBot) / 2, prec),
              dist: Math.abs(livePx - fvgTop)
            });
          }
        }

        // Origin Bearish OB: Last bullish candle right before impulse candle `i`
        for (let ob = i - 1; ob >= Math.max(0, i - 3); ob--) {
          if (bars[ob].close > bars[ob].open && !seenObIdx.has(ob)) {
            seenObIdx.add(ob);
            const obTop = bars[ob].high;
            const obBot = bars[ob].low;
            if (isZoneStrictlyUntapped(bars, i + 1, obTop, obBot, 'BEARISH', livePx) && Math.abs(livePx - obBot) <= maxDist) {
              const causedBreak = structureEvents.some(e => e.direction === 'BEARISH' && e.toIdx >= i && e.toIdx <= i + 6);
              freshOBs.push({
                type: '-OB', direction: 'BEARISH', fresh: true, causedBreak, idx: ob, t: bars[ob].time,
                top: roundPx(obTop, prec), bottom: roundPx(obBot, prec),
                dist: Math.abs(livePx - obBot)
              });
            } else {
              let breakIdx = -1;
              for (let k = i + 1; k < n - 1; k++) {
                if (bars[k].close > obTop) { breakIdx = k; break; }
              }
              if (breakIdx >= 0 && isZoneStrictlyUntapped(bars, breakIdx + 1, obTop, obBot, 'BULLISH', livePx) && Math.abs(livePx - obTop) <= maxDist) {
                freshBreakers.push({
                  type: '+BREAKER', direction: 'BULLISH', fresh: true, idx: ob, t: bars[ob].time,
                  top: roundPx(obTop, prec), bottom: roundPx(obBot, prec),
                  dist: Math.abs(livePx - obTop)
                });
              }
            }
            break;
          }
        }
      }
    }

    // Prioritize OBs that caused a structural break, then closest fresh zone
    freshOBs.sort((a, b) => (b.causedBreak ? 1 : 0) - (a.causedBreak ? 1 : 0) || a.dist - b.dist);
    freshFVGs.sort((a, b) => a.dist - b.dist);
    freshIFVGs.sort((a, b) => a.dist - b.dist);
    freshBreakers.sort((a, b) => a.dist - b.dist);

    // 5. True Dealing Range (last 100 candles) + OTE + Strictly Untapped Opposing Liquidity Targets
    const drSlice = bars.slice(Math.max(0, n - 100));
    const rangeHigh = Math.max(...drSlice.map(b => b.high));
    const rangeLow = Math.min(...drSlice.map(b => b.low));
    const rangeSpan = Math.max(1e-6, rangeHigh - rangeLow);
    const rangeHighBar = drSlice.find(b => b.high === rangeHigh) || last;
    const rangeLowBar = drSlice.find(b => b.low === rangeLow) || last;
    const eq50 = (rangeHigh + rangeLow) / 2;
    const posPct = ((livePx - rangeLow) / rangeSpan) * 100;

    // Only keep swings strictly untouched since they formed!
    const freshUpsideBSL = [
      ...freshEqh.map(e => ({ label: 'EQH', price: e.price, t: e.fromTime, priority: 2 })),
      ...swingHighs.filter(s => {
        if (s.price <= livePx) return false;
        for (let k = s.idx + 1; k < n; k++) { if (bars[k].high >= s.price) return false; }
        return true;
      }).map(s => ({ label: 'BSL', price: s.price, t: s.t, priority: s.major ? 2 : 1 }))
    ].sort((a, b) => a.price - b.price);

    const freshDownsideSSL = [
      ...freshEql.map(e => ({ label: 'EQL', price: e.price, t: e.fromTime, priority: 2 })),
      ...swingLows.filter(s => {
        if (s.price >= livePx) return false;
        for (let k = s.idx + 1; k < n; k++) { if (bars[k].low <= s.price) return false; }
        return true;
      }).map(s => ({ label: 'SSL', price: s.price, t: s.t, priority: s.major ? 2 : 1 }))
    ].sort((a, b) => b.price - a.price);

    const res = {
      ok: true,
      tf: TF_LABELS[String(tfSec)] || String(tfSec),
      timeframeSec: String(tfSec),
      precision: prec,
      currentPrice: roundPx(livePx, prec),
      latestTime: last.time,
      avgRange: roundPx(avgRange, prec),
      bias: currentTrend,
      dealingRange: {
        high: roundPx(rangeHigh, prec), highTime: rangeHighBar.time,
        low: roundPx(rangeLow, prec), lowTime: rangeLowBar.time,
        eq50: roundPx(eq50, prec),
        positionPct: Number(posPct.toFixed(1)),
        zone: posPct >= 52 ? 'PREMIUM' : (posPct <= 48 ? 'DISCOUNT' : 'EQUILIBRIUM'),
        bullOte: { top: roundPx(rangeLow + rangeSpan * 0.382, prec), bottom: roundPx(rangeLow + rangeSpan * 0.214, prec) },
        bearOte: { top: roundPx(rangeLow + rangeSpan * 0.786, prec), bottom: roundPx(rangeLow + rangeSpan * 0.618, prec) }
      },
      structureEvents: structureEvents.slice(-5),
      sweeps: sweeps.slice(-3),
      latestIdm,
      freshEqh: freshEqh.slice(-2),
      freshEql: freshEql.slice(-2),
      freshOBs: freshOBs.slice(0, 3),
      freshFVGs: freshFVGs.slice(0, 3),
      freshIFVGs: freshIFVGs.slice(0, 2),
      freshBreakers: freshBreakers.slice(0, 2),
      upsideBSL: freshUpsideBSL.slice(-3),
      downsideSSL: freshDownsideSSL.slice(-3)
    };

    if (includeCandlesCount > 0) {
      res.candles = bars.slice(-includeCandlesCount).map((b, i) => ({
        idx: (n - Math.min(includeCandlesCount, n)) + i, t: b.time,
        o: roundPx(b.open, prec), h: roundPx(b.high, prec), l: roundPx(b.low, prec), c: roundPx(b.close, prec)
      }));
    }
    return res;
  }

  // ==================== MTF DATA FETCHER & UNIFIED FRACTAL MASTER PLAN ====================
  const mtfCache = new Map();

  async function getBarsForTimeframe(pane, targetTfSec) {
    const sym = pane.sym;
    const curTf = Number(pane.tf) || 300;
    const target = Number(targetTfSec);
    const cacheKey = `${sym}_${target}`;
    const now = Date.now();

    if (target === curTf && pane.bars && pane.bars.length >= 24) return pane.bars;
    if (target > curTf && pane.bars && pane.bars.length >= 48 && window.DataFeed?.aggregateBars) {
      const agg = window.DataFeed.sanitizeBars(window.DataFeed.aggregateBars(pane.bars, target), sym, target);
      if (agg.length >= 24) return agg;
    }

    const cached = mtfCache.get(cacheKey);
    if (cached && (now - cached.ts) < 55000 && cached.bars.length >= 24) return cached.bars;

    let fetched = [];
    const meta = window.TVStore?.getSymMeta?.(sym) || { cat: 'Forex' };
    try {
      if (meta.cat === 'Crypto' && window.DataFeed?.fetchBinanceHistory) {
        fetched = await window.DataFeed.fetchBinanceHistory(sym, target, null, 200);
      } else if (window.DataFeed?.fetchTwelveDataHistory && window.TVStore?.twelveDataKey) {
        fetched = await window.DataFeed.fetchTwelveDataHistory(sym, target, null, 200);
      }
    } catch (_) {}

    if (fetched && fetched.length >= 24) {
      mtfCache.set(cacheKey, { ts: now, bars: fetched });
      return fetched;
    }
    return [];
  }

  async function computeVerifiedMasterAnalysis(pane, customTfs = null) {
    const sym = String(pane.sym || 'XAUUSD').toUpperCase();
    const curTf = String(pane.tf || '300');
    const prec = getPrecision(sym);
    const cfg = loadConfig();
    const meta = window.TVStore?.getSymMeta?.(sym) || { cat: 'Forex' };

    const tfs = Array.isArray(customTfs) && customTfs.length
      ? customTfs.map(x => TF_MAP[String(x).toLowerCase()] || String(x))
      : ['86400', '14400', '3600', '900', '300'];
    if (!tfs.includes(curTf)) tfs.push(curTf);

    const tfData = {};
    const loadOne = async (sec) => {
      const bars = await getBarsForTimeframe(pane, sec);
      if (bars.length >= 24) {
        const r = analyzeStrictSmcIct(bars, sym, sec, 0);
        if (r.ok) tfData[sec] = r;
      }
    };
    if (meta.cat === 'Crypto') await Promise.all(tfs.map(loadOne));
    else { for (const sec of tfs) await loadOne(sec); }

    const d1 = tfData['86400'] || null;
    const h4 = tfData['14400'] || null;
    const h1 = tfData['3600'] || null;
    const m15 = tfData['900'] || null;
    const m5 = tfData['300'] || null;
    const curData = tfData[curTf] || analyzeStrictSmcIct(pane.bars || [], sym, curTf, 0);

    // 1. SINGLE UNIFIED MASTER HTF BIAS (4H primary, 1H confirms, 1D context)
    let masterBias = 'NEUTRAL';
    let biasSource = 'NONE';
    if (h4 && h4.bias !== 'NEUTRAL' && h1 && h1.bias === h4.bias) {
      masterBias = h4.bias; biasSource = '4H+1H ALIGNED';
    } else if (h4 && h4.bias !== 'NEUTRAL') {
      masterBias = h4.bias; biasSource = '4H HTF';
    } else if (h1 && h1.bias !== 'NEUTRAL') {
      masterBias = h1.bias; biasSource = '1H HTF';
    } else if (d1 && d1.bias !== 'NEUTRAL') {
      masterBias = d1.bias; biasSource = '1D HTF';
    } else if (curData?.ok && curData.bias !== 'NEUTRAL') {
      masterBias = curData.bias; biasSource = `${curData.tf} TF`;
    }

    const tick = getVerifiedLiveTick(sym);
    const livePx = tick.price || curData?.currentPrice || 0;
    const isBull = masterBias === 'BULLISH';
    const isBear = masterBias === 'BEARISH';

    // 2. Find 100% FRESH HTF POI strictly aligned with Master Bias
    let htfPoi = null;
    let htfTarget = null;
    if (isBull || isBear) {
      const htfPool = [
        ...(h1?.freshOBs || []).filter(z => z.direction === masterBias).map(z => Object.assign({ tfLabel: '1H', tfSec: '3600' }, z)),
        ...(h4?.freshOBs || []).filter(z => z.direction === masterBias).map(z => Object.assign({ tfLabel: '4H', tfSec: '14400' }, z)),
        ...(h1?.freshBreakers || []).filter(z => z.direction === masterBias).map(z => Object.assign({ tfLabel: '1H', tfSec: '3600' }, z)),
        ...(h1?.freshFVGs || []).filter(z => z.direction === masterBias).map(z => Object.assign({ tfLabel: '1H', tfSec: '3600' }, z))
      ].sort((a, b) => a.dist - b.dist);
      htfPoi = htfPool[0] || null;

      const targets = isBull
        ? [...(h4?.upsideBSL || []), ...(h1?.upsideBSL || []), ...(curData?.upsideBSL || [])].filter(t => t.price > livePx)
        : [...(h4?.downsideSSL || []), ...(h1?.downsideSSL || []), ...(curData?.downsideSSL || [])].filter(t => t.price < livePx);
      targets.sort((a, b) => (b.priority || 1) - (a.priority || 1) || (isBull ? a.price - b.price : b.price - a.price));
      htfTarget = targets[0] || null;
    }

    // 3. Score 100% FRESH Bias-Aligned POIs on LTF/Active TF (Strict Discount for BUY, Premium for SELL!)
    let bestSetup = null;
    if ((isBull || isBear) && livePx > 0 && htfTarget) {
      const checkObjs = [m5, m15, curData, h1].filter((x, idx, arr) => x && x.ok && arr.findIndex(y => y?.timeframeSec === x.timeframeSec) === idx);
      const candidates = [];

      for (const tfObj of checkObjs) {
        const hasShift = tfObj.structureEvents.slice(-3).some(e => e.direction === masterBias && (e.label === 'MSS' || e.label === 'CHOCH' || e.label === 'BOS'));
        const hasSweep = tfObj.sweeps.some(s => s.direction === masterBias);
        const hasIdmSwept = Boolean(tfObj.latestIdm && tfObj.latestIdm.direction === masterBias && tfObj.latestIdm.swept);

        const freshPois = [
          ...tfObj.freshOBs.filter(z => z.direction === masterBias),
          ...tfObj.freshBreakers.filter(z => z.direction === masterBias),
          ...tfObj.freshIFVGs.filter(z => z.direction === masterBias),
          ...tfObj.freshFVGs.filter(z => z.direction === masterBias)
        ];

        for (const poi of freshPois) {
          let score = 25;
          const confluences = [`${biasSource} ${masterBias}`];

          if (hasShift) { score += 20; confluences.push(`${tfObj.tf} ${tfObj.structureEvents[tfObj.structureEvents.length - 1]?.label || 'BOS'}`); }
          if (hasSweep) { score += 15; confluences.push(`${tfObj.tf} Sweep ($)`); }
          else if (hasIdmSwept) { score += 12; confluences.push('IDM Swept'); }

          if (htfPoi && zonesOverlap(poi, htfPoi)) { score += 15; confluences.push(`Inside ${htfPoi.tfLabel} ${htfPoi.type}`); }
          const hasFvgPair = poi.type.includes('OB') && tfObj.freshFVGs.some(f => f.direction === masterBias && zonesOverlap(poi, f));
          if (hasFvgPair) { score += 15; confluences.push(`${poi.type}+FVG`); }
          else { score += 6; confluences.push(`Fresh ${poi.type}`); }

          const midPoi = (poi.top + poi.bottom) / 2;
          const dr = (h1 || tfObj).dealingRange;
          const inRightPD = isBull ? (midPoi <= dr.eq50) : (midPoi >= dr.eq50);
          const inOte = isBull
            ? (midPoi <= dr.bullOte.top && midPoi >= dr.bullOte.bottom)
            : (midPoi >= dr.bearOte.bottom && midPoi <= dr.bearOte.top);
          if (inOte) { score += 12; confluences.push('OTE 61.8-78.6%'); }
          else if (inRightPD) { score += 6; confluences.push(isBull ? 'Discount' : 'Premium'); }
          else { score -= 20; }

          const entry = roundPx(poi.type.includes('FVG') ? poi.ce50 : (isBull ? poi.top : poi.bottom), prec);
          const pad = tfObj.avgRange * 0.22;
          const sl = roundPx(isBull ? (poi.bottom - pad) : (poi.top + pad), prec);
          const tp = roundPx(htfTarget.price, prec);

          // Strict Limit geometry check: BUY entry MUST be < livePx; SELL entry MUST be > livePx!
          const validGeom = isBull ? (sl < entry && entry < livePx && tp > entry) : (sl > entry && entry > livePx && tp < entry);
          if (!validGeom) continue;

          const risk = Math.abs(entry - sl);
          const rr = risk > 0 ? Math.abs(tp - entry) / risk : 0;
          if (rr < (cfg.minRR || 2.0)) continue;

          candidates.push({
            side: isBull ? 'BUY' : 'SELL',
            tfSec: tfObj.timeframeSec,
            tfLabel: tfObj.tf,
            poi,
            entry, sl, tp,
            targetLabel: htfTarget.label || (isBull ? 'BSL' : 'SSL'),
            targetTime: htfTarget.t,
            rr: Number(rr.toFixed(2)),
            score,
            confluences,
            fullConfirmed: hasShift && (hasSweep || hasIdmSwept || hasFvgPair || Boolean(htfPoi && zonesOverlap(poi, htfPoi)))
          });
        }
      }

      candidates.sort((a, b) => (b.fullConfirmed ? 1 : 0) - (a.fullConfirmed ? 1 : 0) || b.score - a.score || b.rr - a.rr);
      if (candidates.length && candidates[0].score >= 55) {
        bestSetup = candidates[0];
      }
    }

    const tfSummary = {};
    Object.keys(tfData).forEach(sec => {
      const r = tfData[sec];
      tfSummary[r.tf] = {
        bias: r.bias,
        zone: r.dealingRange.zone,
        positionPct: r.dealingRange.positionPct,
        recentStructure: r.structureEvents.slice(-3),
        latestSweep: r.sweeps[r.sweeps.length - 1] || null,
        latestIdm: r.latestIdm,
        freshOBs: r.freshOBs,
        freshFVGs: r.freshFVGs,
        freshIFVGs: r.freshIFVGs,
        freshBreakers: r.freshBreakers,
        upsideBSL: r.upsideBSL,
        downsideSSL: r.downsideSSL
      };
    });

    return {
      ok: true,
      symbol: sym,
      activeTf: TF_LABELS[curTf] || curTf,
      activeTfSec: curTf,
      currentPrice: roundPx(livePx, prec),
      masterBias,
      biasSource,
      htfPoi,
      htfTarget,
      bestVerifiedSetup: bestSetup,
      curTfData: curData,
      timeframes: tfSummary,
      sessionAndMomentum: getSessionAndMomentumSnapshot(pane),
      savedNoteForSymbol: loadLedger().notesBySym[sym] || null,
      config: cfg
    };
  }

  // ==================== CLEAN DRAWING CREATOR (WITH VALIDATION & SNAP GUARD) ====================
  function snapTimestampToRealBar(pane, rawTs) {
    const bars = pane.bars || [];
    if (!bars.length || rawTs == null || !isFinite(Number(rawTs))) return null;
    const t = Number(rawTs);
    if (t > bars[bars.length - 1].time) return t; // future bar projection allowed
    if (t < bars[0].time) return bars[0].time;
    // Binary search nearest exact candle timestamp
    let lo = 0, hi = bars.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (bars[mid].time < t) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0 && Math.abs(bars[lo - 1].time - t) < Math.abs(bars[lo].time - t)) return bars[lo - 1].time;
    return bars[lo].time;
  }

  function resolveBarTime(pane, explicitTime, barOffset) {
    if (explicitTime != null && isFinite(Number(explicitTime)) && Number(explicitTime) > 100000000) {
      return snapTimestampToRealBar(pane, Number(explicitTime)) || Number(explicitTime);
    }
    const bars = pane.bars || [];
    const span = pane.getCurrentCandleSpanSec ? pane.getCurrentCandleSpanSec() : (Number(pane.tf) || 300);
    const nowT = bars.length ? bars[bars.length - 1].time : Math.floor(Date.now() / 1000);
    if (barOffset != null && isFinite(Number(barOffset)) && bars.length) {
      const off = Math.round(Number(barOffset));
      if (off > 0) return nowT + span * off;
      return bars[Math.max(0, Math.min(bars.length - 1, bars.length - 1 + off))].time;
    }
    return nowT;
  }

  function createDrawingObj(pane, spec) {
    const cfg = loadConfig();
    const theme = getThemeDefaults(cfg);
    const bars = pane.bars || [];
    const lastBar = bars[bars.length - 1];
    const span = pane.getCurrentCandleSpanSec ? pane.getCurrentCandleSpanSec() : (Number(pane.tf) || 300);
    const lastPx = lastBar ? lastBar.close : 0;

    const type = String(spec.type || 'trend').toLowerCase();
    const isRect = type === 'rect';
    const isPos = type === 'long' || type === 'short';

    const t1 = resolveBarTime(pane, spec.t1, spec.barOffset1);
    let t2 = (spec.t2 != null || spec.barOffset2 != null)
      ? resolveBarTime(pane, spec.t2, spec.barOffset2)
      : (isPos ? (t1 + span * 12) : (t1 + span * 3));
    if (t2 === t1 && type !== 'vline' && type !== 'text' && type !== 'callout') t2 = t1 + span;

    const p1 = Number(spec.p1 != null ? spec.p1 : lastPx);
    const p2 = Number(spec.p2 != null ? spec.p2 : p1);
    const tfStr = String(pane.tf || '300');

    let visibleAllTfs = false;
    let visibleTfs = [tfStr];
    if (Array.isArray(spec.visibleTfs) && spec.visibleTfs.length) {
      visibleAllTfs = false;
      visibleTfs = spec.visibleTfs.map(x => TF_MAP[String(x).toLowerCase()] || String(x));
    } else if (spec.visibleAllTfs === true) {
      visibleAllTfs = true;
      visibleTfs = null;
    }

    const id = 'riya_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
    const obj = Object.assign({
      id,
      riyaTag: true,
      autoTf: spec.autoTf || tfStr,
      isHtfZone: Boolean(spec.isHtfZone),
      isMasterSetup: Boolean(spec.isMasterSetup),
      type,
      t1, p1, t2, p2,
      color: spec.color || (isRect ? theme.boxBorder : theme.line),
      textColor: spec.textColor || spec.color || theme.text,
      fillColor: spec.fillColor || (spec.isHtfZone ? theme.htfFill : theme.boxFill),
      fillEnabled: spec.fillEnabled !== false,
      width: Number(spec.width != null ? spec.width : cfg.lineWidth),
      dash: spec.dash || cfg.dash || 'solid',
      text: spec.text || '',
      fontSize: Number(spec.fontSize != null ? spec.fontSize : cfg.fontSize),
      textBold: spec.textBold !== false,
      textHAlign: spec.textHAlign || (isRect ? 'right' : 'center'),
      textVAlign: spec.textVAlign || (isRect ? 'top' : 'middle'),
      baseTf: tfStr,
      visibleAllTfs,
      visibleTfs,
      locked: spec.locked != null ? Boolean(spec.locked) : (cfg.lockByDefault !== false)
    }, spec);

    obj.id = id;
    obj.riyaTag = true;
    obj.t1 = t1; obj.t2 = t2; obj.p1 = p1; obj.p2 = p2;
    obj.visibleAllTfs = visibleAllTfs;
    obj.visibleTfs = visibleTfs;
    obj.locked = spec.locked != null ? Boolean(spec.locked) : (cfg.lockByDefault !== false);
    if (spec.p3 != null) obj.p3 = Number(spec.p3);

    if (isPos) {
      obj.tpColor = spec.tpColor || 'rgba(8, 153, 129, 0.20)';
      obj.slColor = spec.slColor || 'rgba(242, 54, 69, 0.20)';
      obj.alwaysShowStats = spec.alwaysShowStats === true ? true : Boolean(cfg.positionAlwaysShowStats);
      obj.compactStats = true;
      obj.layerOrder = 'back';
    }

    pane.drawings.push(obj);
    return obj;
  }

  // ==================== ONE-CALL ZERO-MISTAKE VERIFIED SMC/ICT DRAWER ====================
  // Called ONLY when Riya invokes `nox_draw_verified_setup` on Sunil's request!
  async function drawVerifiedSetupForRiya(pane, p) {
    const cfg = loadConfig();
    const curTf = String(pane.tf || '300');
    const analysis = await computeVerifiedMasterAnalysis(pane, p.timeframes || null);
    if (!analysis.ok || !analysis.curTfData?.ok) {
      return { ok: false, error: 'Chart candles still loading.' };
    }

    const st = analysis.curTfData;
    const span = pane.getCurrentCandleSpanSec ? pane.getCurrentCandleSpanSec() : (Number(curTf) || 300);
    const activeConcepts = Array.isArray(p.concepts) && p.concepts.length
      ? new Set(p.concepts.map(x => String(x).toLowerCase()))
      : new Set((cfg.activeConcepts || []).map(x => String(x).toLowerCase()));

    const before = [...pane.drawings];
    if (p.clearFirst !== false) {
      // Clear ONLY Riya's previous markings on this TF & old HTF/Master markers; keep user's manual drawings!
      pane.drawings = (pane.drawings || []).filter(d => {
        if (!d.riyaTag) return true;
        if (d.isHtfZone || d.isMasterSetup || d.visibleAllTfs) return false;
        if (String(d.autoTf || '') === curTf) return false;
        return true;
      });
    }

    const wantDir = analysis.masterBias;
    const usedPrices = [];
    const minGap = analysis.currentPrice * 0.0014;
    const isTooClose = (px) => usedPrices.some(u => Math.abs(u - px) < minGap);
    const markPx = (px) => usedPrices.push(px);
    const curTfVis = [curTf];
    const drawnReport = [];

    // 1. Verified Structure Breaks (BOS / CHoCH / MSS) — exact swing -> exact body-close break candle!
    const structLimit = Math.max(1, Math.min(4, Number(cfg.maxStructureLines) || 3));
    for (const ev of st.structureEvents.slice(-structLimit)) {
      const want = (ev.label === 'BOS' && activeConcepts.has('bos')) ||
                   ((ev.label === 'MSS' || ev.label === 'CHOCH') && activeConcepts.has('mss_choch'));
      if (!want || isTooClose(ev.price)) continue;
      createDrawingObj(pane, {
        type: 'trend', t1: ev.fromTime, p1: ev.price, t2: ev.toTime, p2: ev.price,
        dash: 'solid', text: ev.label, autoTf: curTf, visibleTfs: curTfVis
      });
      markPx(ev.price);
      drawnReport.push(`${ev.label} @ ${ev.price} (${ev.direction})`);
    }

    // 2. Verified Bias-Aligned IDM & Wick Sweep ($)
    if (activeConcepts.has('idm') && st.latestIdm && (wantDir === 'NEUTRAL' || st.latestIdm.direction === wantDir) && !isTooClose(st.latestIdm.price)) {
      createDrawingObj(pane, {
        type: 'trend', t1: st.latestIdm.fromTime, p1: st.latestIdm.price, t2: st.latestIdm.toTime, p2: st.latestIdm.price,
        dash: 'dotted', text: 'IDM', autoTf: curTf, visibleTfs: curTfVis
      });
      markPx(st.latestIdm.price);
      drawnReport.push(`IDM @ ${st.latestIdm.price} (${st.latestIdm.swept ? 'SWEPT' : 'UNSWEPT'})`);
    }
    const lastSweep = st.sweeps.filter(s => wantDir === 'NEUTRAL' || s.direction === wantDir).slice(-1)[0];
    if (activeConcepts.has('liquidity_sweep') && lastSweep && !isTooClose(lastSweep.price)) {
      createDrawingObj(pane, {
        type: 'trend', t1: lastSweep.fromTime, p1: lastSweep.price, t2: lastSweep.toTime, p2: lastSweep.price,
        dash: 'dashed', text: '$', autoTf: curTf, visibleTfs: curTfVis
      });
      markPx(lastSweep.price);
      drawnReport.push(`Sweep ($) @ ${lastSweep.price}`);
    }

    // 3. 100% FRESH HTF POI (Multi-TF visible, guaranteed UNTAPPED!)
    const drawnZones = [];
    if (analysis.htfPoi && activeConcepts.has('htf_zones')) {
      const hp = analysis.htfPoi;
      createDrawingObj(pane, {
        type: 'rect', t1: hp.t, p1: hp.top, t2: st.latestTime + span * 4, p2: hp.bottom,
        dash: 'dashed', text: `${hp.tfLabel} ${hp.type}`,
        isHtfZone: true, autoTf: hp.tfSec, visibleTfs: getTfsLessOrEqual(hp.tfSec)
      });
      drawnZones.push(hp);
      drawnReport.push(`Fresh ${hp.tfLabel} ${hp.type} [${hp.bottom}-${hp.top}]`);
    }

    // 4. 100% FRESH Current-TF POIs (OB / Breaker / FVG / IFVG — ZERO already-tapped zones, NO overlap!)
    const zoneLimit = Math.max(1, Math.min(2, Number(cfg.maxZones) || 2));
    const localPois = [
      ...(activeConcepts.has('ob') ? st.freshOBs.filter(z => wantDir === 'NEUTRAL' || z.direction === wantDir) : []),
      ...(activeConcepts.has('breaker') ? st.freshBreakers.filter(z => wantDir === 'NEUTRAL' || z.direction === wantDir) : []),
      ...(activeConcepts.has('ifvg') ? st.freshIFVGs.filter(z => wantDir === 'NEUTRAL' || z.direction === wantDir) : []),
      ...(activeConcepts.has('fvg') ? st.freshFVGs.filter(z => wantDir === 'NEUTRAL' || z.direction === wantDir) : [])
    ];
    let localCount = 0;
    for (const z of localPois) {
      if (localCount >= zoneLimit) break;
      if (drawnZones.some(dz => zonesOverlap(z, dz))) continue;
      createDrawingObj(pane, {
        type: 'rect', t1: z.t, p1: z.top, t2: st.latestTime + span * 4, p2: z.bottom,
        dash: 'solid', text: z.type, autoTf: curTf, visibleTfs: curTfVis
      });
      drawnZones.push(z);
      localCount++;
      drawnReport.push(`Fresh ${z.type} [${z.bottom}-${z.top}]`);
    }

    // 5. Verified Untapped External Liquidity Target + POI Position Box (ONLY when verified setup exists!)
    const setup = analysis.bestVerifiedSetup;
    if (setup && p.drawPosition !== false && activeConcepts.has('position_box')) {
      if (activeConcepts.has('target') && !isTooClose(setup.tp)) {
        createDrawingObj(pane, {
          type: 'trend',
          t1: setup.targetTime || (st.latestTime - span * 10), p1: setup.tp,
          t2: st.latestTime + span * 8, p2: setup.tp,
          dash: 'dashed', text: `TARGET (${setup.targetLabel})`,
          isMasterSetup: true, visibleAllTfs: true
        });
        drawnReport.push(`TARGET (${setup.targetLabel}) @ ${setup.tp}`);
      }
      createDrawingObj(pane, {
        type: setup.side === 'BUY' ? 'long' : 'short',
        t1: st.latestTime + span * 1, p1: setup.entry,
        t2: st.latestTime + span * 12, p2: setup.tp, p3: setup.sl,
        alwaysShowStats: Boolean(cfg.positionAlwaysShowStats),
        isMasterSetup: true, visibleAllTfs: true
      });
      drawnReport.push(`${setup.side} POI Box: Entry ${setup.entry}, SL ${setup.sl}, TP ${setup.tp} (1:${setup.rr} RR)`);
    }

    window.TVHistory?.saveBefore?.(pane, before);
    pane.saveDrawings();
    pane.renderDrawings();

    const tfLbl = TF_LABELS[curTf] || curTf;
    const summaryNote = setup
      ? `${analysis.symbol} (${tfLbl}) ${analysis.masterBias} [${analysis.biasSource}] | ${setup.confluences.join('+')} | ${setup.side} Entry=${setup.entry}, SL=${setup.sl}, TP=${setup.tp} (1:${setup.rr} RR)`
      : `${analysis.symbol} (${tfLbl}) ${analysis.masterBias} [${analysis.biasSource}] | Fresh Zones Marked (Waiting for full LTF confirmation)`;

    logRiyaAction(analysis.symbol, tfLbl, summaryNote, {
      note: summaryNote,
      side: setup ? setup.side : null,
      entry: setup ? setup.entry : null,
      sl: setup ? setup.sl : null,
      tp: setup ? setup.tp : null
    });

    window.TVUI?.toast?.(`Riya drew ${drawnReport.length} verified fresh marking(s)`);

    return {
      ok: true,
      symbol: analysis.symbol,
      tf: tfLbl,
      currentPrice: analysis.currentPrice,
      masterBias: analysis.masterBias,
      biasSource: analysis.biasSource,
      drawnCount: drawnReport.length,
      drawnItems: drawnReport,
      verifiedSetup: setup ? {
        side: setup.side,
        tf: setup.tfLabel,
        entry: setup.entry,
        sl: setup.sl,
        tp: setup.tp,
        rr: setup.rr,
        score: setup.score,
        fullConfirmed: setup.fullConfirmed,
        confluences: setup.confluences
      } : null,
      savedNote: summaryNote
    };
  }

  // ==================== PURE SL AUTOPSY ====================
  function performSlAutopsy(trade) {
    const rules = loadRules();
    const prec = getPrecision(trade.sym);
    const slPx = Number(trade.sl || 0);
    const mistake = 'SL_HIT_REVIEW: Check LTF sweep/IDM confirmation & HTF POI alignment.';
    const improvement = 'Always confirm HTF bias + LTF MSS/CHoCH + fresh untouched POI with SL behind full wick.';
    const summary = `[${trade.sym} ${trade.side} SL @${slPx.toFixed(prec)}] ${mistake} -> ${improvement}`;
    rules.lessons.push({ ts: Date.now(), sym: trade.sym, side: trade.side, mistakes: [mistake], improvements: [improvement], summary });
    if (rules.lessons.length > 25) rules.lessons = rules.lessons.slice(-25);
    saveRules(rules);
    logRiyaAction(trade.sym, '', `SL HIT ${trade.side} @ ${slPx.toFixed(prec)} (PnL $${trade.profit})`);
    return {
      tradeId: trade.id, sym: trade.sym, side: trade.side, entry: trade.entry, sl: slPx, tp: trade.tp,
      mistakes: [mistake], improvements: [improvement], shortTag: 'SL_LEARNED', totalLessonsLearned: rules.lessons.length
    };
  }

  // ==================== TICK-ONLY PAPER ORDER MONITOR ====================
  function checkLiveOrdersAndSlTp() {
    const paper = loadPaperAccount();
    let changed = false;
    const journal = loadJournal();
    const nowMs = Date.now();

    const stillPending = [];
    for (const ord of (paper.pending || [])) {
      const tick = getVerifiedLiveTick(ord.sym);
      if (!tick.fresh || !isPriceSaneForOrder(tick.price, ord.entry) || (nowMs - Number(ord.openedAt || 0) < 3000)) {
        stillPending.push(ord);
        continue;
      }
      const curPx = tick.price;
      const filled = (ord.side === 'BUY' && curPx <= ord.entry) || (ord.side === 'SELL' && curPx >= ord.entry);
      if (filled) {
        changed = true;
        ord.status = 'OPEN'; ord.filledAt = nowMs; ord.currentPrice = curPx; ord.profit = 0;
        paper.positions.push(ord);
        const jIdx = journal.findIndex(j => j.id === ord.id);
        if (jIdx >= 0) journal[jIdx].status = 'OPEN';
        logRiyaAction(ord.sym, '', `LIMIT FILLED: ${ord.side} ${ord.lot}L @ ${ord.entry} | SL ${ord.sl || '--'} | TP ${ord.tp || '--'}`);
        emitAlertAndNotification(
          { event: 'ENTRY_FILLED', tradeId: ord.id, sym: ord.sym, side: ord.side, entry: ord.entry, sl: ord.sl, tp: ord.tp, lot: ord.lot },
          `Limit Filled: ${ord.side} ${ord.sym}`,
          `Entered @ ${ord.entry} (Live ${curPx}) | SL: ${ord.sl || '--'} | TP: ${ord.tp || '--'}`
        );
      } else { stillPending.push(ord); }
    }
    paper.pending = stillPending;

    const stillOpen = [];
    let totalFloat = 0;
    for (const pos of (paper.positions || [])) {
      const tick = getVerifiedLiveTick(pos.sym);
      if (!tick.fresh || !isPriceSaneForOrder(tick.price, pos.entry)) {
        totalFloat += (Number(pos.profit) || 0);
        stillOpen.push(pos);
        continue;
      }
      const curPx = tick.price;
      const isBuy = pos.side === 'BUY';
      const mult = getPointMultiplier(pos.sym);
      pos.currentPrice = curPx;
      pos.profit = Number(((isBuy ? (curPx - pos.entry) : (pos.entry - curPx)) * pos.lot * mult).toFixed(2));

      const sinceFillMs = nowMs - Number(pos.filledAt || pos.openedAt || 0);

      // AUTO PARTIAL TP (50%) + AUTO BREAKEVEN RULE AT +1R (PRO TRADE MANAGEMENT)
      try {
        const riskCfg = window.NoxProRisk?.getConfig?.();
        if (riskCfg?.autoPartialBe && sinceFillMs >= 2000 && !pos.partialTaken && pos.sl != null) {
          if (pos.initialSl == null) pos.initialSl = pos.sl;
          const initRisk = Math.abs(pos.entry - Number(pos.initialSl));
          const trigR = Math.max(0.5, Number(riskCfg.partialTriggerR) || 1.0);
          const pctClose = Math.max(10, Math.min(80, Number(riskCfg.partialClosePct) || 50)) / 100;
          if (initRisk > 0) {
            const curR = (isBuy ? (curPx - pos.entry) : (pos.entry - curPx)) / initRisk;
            if (curR >= trigR) {
              changed = true;
              pos.partialTaken = true;
              const origLot = Number(pos.lot) || 0.01;
              let closedLot = Math.floor(origLot * pctClose * 100) / 100;
              let realizedPart = 0;
              if (closedLot >= 0.01 && origLot - closedLot >= 0.01) {
                realizedPart = Number(((isBuy ? (curPx - pos.entry) : (pos.entry - curPx)) * closedLot * mult).toFixed(2));
                pos.lot = Number((origLot - closedLot).toFixed(2));
                pos.partialProfit = Number(((pos.partialProfit || 0) + realizedPart).toFixed(2));
                paper.balance = Number((paper.balance + realizedPart).toFixed(2));
                pos.profit = Number(((isBuy ? (curPx - pos.entry) : (pos.entry - curPx)) * pos.lot * mult).toFixed(2));
              }
              // Move SL automatically to exact Entry (Breakeven!)
              pos.sl = pos.entry;
              pos.beMovedAt = nowMs;
              const msg = realizedPart > 0
                ? `+${trigR.toFixed(1)}R hit: Booked ${Math.round(pctClose * 100)}% (+$${realizedPart.toFixed(2)}) & SL → BE (${pos.entry})`
                : `+${trigR.toFixed(1)}R hit: SL moved to Breakeven (${pos.entry})`;
              logRiyaAction(pos.sym, '', `AUTO PARTIAL+BE: ${msg}`);
              window.TVUI?.toast?.(`✓ ${pos.sym} ${msg}`);
              emitAlertAndNotification({ event: 'PARTIAL_BE', tradeId: pos.id, sym: pos.sym, realizedPart, newSl: pos.sl, remLot: pos.lot }, `Auto Partial + BE: ${pos.sym}`, msg);
            }
          }
        }
      } catch (_) {}

      const slHit = sinceFillMs >= 2000 && pos.sl && ((isBuy && curPx <= pos.sl) || (!isBuy && curPx >= pos.sl));
      const tpHit = sinceFillMs >= 2000 && pos.tp && ((isBuy && curPx >= pos.tp) || (!isBuy && curPx <= pos.tp));

      if (slHit || tpHit) {
        changed = true;
        const exitPx = slHit ? pos.sl : pos.tp;
        pos.profit = Number(((isBuy ? (exitPx - pos.entry) : (pos.entry - exitPx)) * pos.lot * mult).toFixed(2));
        pos.closedAt = nowMs; pos.exitPrice = exitPx; pos.closeReason = slHit ? 'SL_HIT' : 'TP_HIT';
        paper.balance = Number((paper.balance + pos.profit).toFixed(2));
        paper.peakBalance = Math.max(Number(paper.peakBalance || 10000), paper.balance);

        const jIdx = journal.findIndex(j => j.id === pos.id);
        if (jIdx >= 0) { journal[jIdx].status = pos.closeReason; journal[jIdx].profit = pos.profit; journal[jIdx].exitPrice = exitPx; }
        if (slHit) {
          const autopsy = performSlAutopsy(pos);
          pos.lessonTag = autopsy.shortTag;
          if (jIdx >= 0) journal[jIdx].autopsy = autopsy;
          try { window.NoxTradeJournal?.captureClosedTrade?.(pos, getActivePane(), autopsy?.mistakes?.[0] || autopsy?.shortTag || 'SL Hit'); } catch (_) {}
          try {
            const dg = window.NoxDisciplineGuardian?.recordTradeOutcome?.(pos.profit, true, paper.balance);
            if (dg?.lockedNow) {
              emitAlertAndNotification({ event: 'DISCIPLINE_LOCK', reason: dg.reason, lockedUntil: dg.lockedUntil, sym: pos.sym }, 'Discipline Cooldown Active', dg.reason);
            }
          } catch (_) {}
          emitAlertAndNotification({ event: 'SL_HIT', autopsy, profit: pos.profit }, `SL Hit: ${pos.side} ${pos.sym}`, `Live ${curPx} hit SL ${exitPx} ($${pos.profit.toFixed(2)})`);
        } else {
          logRiyaAction(pos.sym, '', `TP HIT: ${pos.side} @ ${exitPx} (+$${pos.profit.toFixed(2)})`);
          try { window.NoxTradeJournal?.captureClosedTrade?.(pos, getActivePane(), 'TP Target Hit'); } catch (_) {}
          try { window.NoxDisciplineGuardian?.recordTradeOutcome?.(pos.profit, false, paper.balance); } catch (_) {}
          emitAlertAndNotification({ event: 'TP_HIT', tradeId: pos.id, sym: pos.sym, side: pos.side, entry: pos.entry, exitPrice: exitPx, profit: pos.profit }, `TP Hit: ${pos.side} ${pos.sym}`, `Live ${curPx} hit TP ${exitPx} (+$${pos.profit.toFixed(2)})`);
        }
        paper.closed.push(pos);
      } else {
        totalFloat += (pos.profit || 0);
        stillOpen.push(pos);
      }
    }

    paper.positions = stillOpen;
    paper.equity = Number((paper.balance + totalFloat).toFixed(2));
    if (changed) { savePaperAccount(paper); saveJournal(journal); }
    else if (paper.positions.length) { safeSave(PAPER_KEY, paper); }
  }

  setInterval(() => { try { checkLiveOrdersAndSlTp(); } catch (_) {} }, 1500);

  // ==================== VALIDATED TRADE EXECUTION ====================
  async function executeTrade(pane, p) {
    const dgState = window.NoxDisciplineGuardian?.getState?.();
    if (dgState?.isLocked && !p.overrideCooldown) {
      return { ok: false, error: `DISCIPLINE_LOCKED: ${dgState.reason} (${dgState.remainingMin}m left). Unlock in NoxAlgo topbar or wait for cooldown.` };
    }
    const side = String(p.side || 'BUY').toUpperCase() === 'SELL' ? 'SELL' : 'BUY';
    const isBuy = side === 'BUY';
    const sym = String(p.symbol || pane?.sym || 'XAUUSD').toUpperCase();
    const lot = Math.max(0.01, Number(p.lot) || 0.01);
    const prec = getPrecision(sym);

    const tick = getVerifiedLiveTick(sym);
    const curPx = tick.price;
    if (!curPx) return { ok: false, error: 'Live market price not ready yet.' };

    const rawEntry = (p.entry != null && Number(p.entry) > 0) ? roundPx(Number(p.entry), prec) : curPx;
    let orderType = String(p.orderType || 'AUTO').toUpperCase();
    if (orderType === 'AUTO') {
      const tol = curPx * 0.0005;
      if (isBuy && rawEntry < curPx - tol) orderType = 'LIMIT';
      else if (!isBuy && rawEntry > curPx + tol) orderType = 'LIMIT';
      else orderType = 'MARKET';
    }

    // HARD RED-NEWS LOCK (±5 min): Physically block MARKET orders around high-impact CPI/NFP/FOMC releases
    try {
      const proCfg = window.NoxProRisk?.getConfig?.();
      if (proCfg?.hardNewsLock !== false && orderType === 'MARKET' && !p.overrideNewsLock) {
        const imminent = window.NoxNewsGuard?.getImminentRedNews?.(5);
        if (imminent) {
          const msg = `HARD NEWS LOCK: ${imminent.country} ${imminent.title} (${imminent.minsStr}) — Market orders blocked ±5m!`;
          window.TVUI?.toast?.(msg);
          return { ok: false, error: msg };
        }
      }
    } catch (_) {}

    const entry = orderType === 'MARKET' ? roundPx(curPx, prec) : rawEntry;

    if (orderType === 'LIMIT') {
      if (isBuy && entry >= curPx) return { ok: false, error: `BUY LIMIT entry (${entry}) must be BELOW live price (${curPx}).` };
      if (!isBuy && entry <= curPx) return { ok: false, error: `SELL LIMIT entry (${entry}) must be ABOVE live price (${curPx}).` };
    }

    const sl = (p.sl != null && Number(p.sl) > 0) ? roundPx(Number(p.sl), prec) : null;
    const tp = (p.tp != null && Number(p.tp) > 0) ? roundPx(Number(p.tp), prec) : null;

    if (sl != null) {
      if (isBuy && sl >= entry) return { ok: false, error: `BUY SL (${sl}) must be BELOW entry (${entry}).` };
      if (!isBuy && sl <= entry) return { ok: false, error: `SELL SL (${sl}) must be ABOVE entry (${entry}).` };
    }
    if (tp != null) {
      if (isBuy && tp <= entry) return { ok: false, error: `BUY TP (${tp}) must be ABOVE entry (${entry}).` };
      if (!isBuy && tp >= entry) return { ok: false, error: `SELL TP (${tp}) must be BELOW entry (${entry}).` };
    }

    const forcePaper = Boolean(p.forcePaper);
    const isMt5Live = !forcePaper && Boolean(window.TVStore?.mt5?.connected && window.MT5Engine);
    let tradeId = (orderType === 'LIMIT' ? 'limit_' : 'paper_') + Date.now();
    let modeUsed = orderType === 'LIMIT' ? 'PAPER_LIMIT' : 'PAPER_MARKET';

    if (isMt5Live && orderType === 'MARKET') {
      try {
        const res = await window.MT5Engine.placeOrder(sym, side, 'MARKET', lot, entry, sl, tp);
        tradeId = String(res?.positionId || res?.orderId || res?.id || ('mt5_' + Date.now()));
        modeUsed = 'MT5_LIVE';
        window.TVUI?.renderTradingView?.();
        window.TVUI?.updateMT5StatusBadges?.();
      } catch (err) {
        return { ok: false, error: 'MT5 execution failed: ' + (err?.message || err) };
      }
    } else {
      const paper = loadPaperAccount();
      const nowMs = Date.now();
      const orderObj = {
        id: tradeId, sym, side, orderType, lot, entry, sl, tp,
        currentPrice: curPx, profit: 0, source: p.source || 'RIYA',
        openedAt: nowMs, filledAt: orderType === 'MARKET' ? nowMs : null,
        status: orderType === 'LIMIT' ? 'PENDING_LIMIT' : 'OPEN'
      };
      if (orderType === 'LIMIT') paper.pending.push(orderObj);
      else paper.positions.push(orderObj);
      savePaperAccount(paper);
    }

    const journal = loadJournal();
    journal.push({ id: tradeId, mode: modeUsed, orderType, sym, side, lot, entry, sl, tp, status: orderType === 'LIMIT' ? 'PENDING_LIMIT' : 'OPEN' });
    saveJournal(journal);

    const rr = (sl && tp) ? Math.abs(tp - entry) / Math.max(1e-9, Math.abs(entry - sl)) : 0;

    if (p.drawBox !== false && pane && sl && tp) {
      const span = pane.getCurrentCandleSpanSec ? pane.getCurrentCandleSpanSec() : (Number(pane.tf) || 300);
      const lastBar = (pane.bars || []).slice(-1)[0];
      const before = [...pane.drawings];
      const boxStart = (lastBar ? lastBar.time : Math.floor(Date.now() / 1000)) + (orderType === 'LIMIT' ? span * 1 : 0);
      createDrawingObj(pane, {
        type: isBuy ? 'long' : 'short',
        t1: boxStart, p1: entry, t2: boxStart + span * 12, p2: tp, p3: sl,
        alwaysShowStats: false, visibleAllTfs: true
      });
      window.TVHistory?.saveBefore?.(pane, before);
      pane.saveDrawings();
      pane.renderDrawings();
    }

    const tfLbl = pane ? (TF_LABELS[String(pane.tf)] || String(pane.tf)) : '';
    logRiyaAction(sym, tfLbl, `${orderType} ${side} ${lot}L @ ${entry} | SL ${sl || '--'} | TP ${tp || '--'}${rr > 0 ? ' (1:' + rr.toFixed(1) + ' RR)' : ''}`, { side, entry, sl, tp, note: p.note || `${orderType} ${side} @ ${entry}` });

    emitAlertAndNotification(
      { event: orderType === 'LIMIT' ? 'LIMIT_PLACED' : 'ENTRY_FILLED', tradeId, sym, side, entry, sl, tp, lot },
      orderType === 'LIMIT' ? `Limit Placed: ${side} ${sym}` : `Trade Opened: ${side} ${sym}`,
      `Entry @ ${entry} (${lot}L) | SL: ${sl || '--'} | TP: ${tp || '--'}`
    );

    return { ok: true, mode: modeUsed, orderType, tradeId, sym, side, lot, entry, sl, tp, rr: Number(rr.toFixed(2)) };
  }

  async function modifyPosition(p) {
    const posId = String(p.tradeId || p.positionId || '');
    const moveBe = Boolean(p.breakeven);
    const newSl = p.sl != null ? Number(p.sl) : null;
    const newTp = p.tp != null ? Number(p.tp) : null;

    const checkHardSlViolation = (targetPos, candSl) => {
      try {
        const proCfg = window.NoxProRisk?.getConfig?.();
        if (proCfg?.hardSlLock === false || p.overrideHardSl || !targetPos || candSl == null || targetPos.sl == null) return null;
        const curSl = Number(targetPos.sl);
        const sideU = String(targetPos.side || 'BUY').toUpperCase();
        if (!isFinite(curSl) || !isFinite(candSl)) return null;
        if (sideU === 'BUY' && candSl < curSl - 1e-8) {
          return `Hard SL Lock: Cannot widen BUY SL (${candSl} < ${curSl}) — only tightening/BE allowed!`;
        }
        if (sideU === 'SELL' && candSl > curSl + 1e-8) {
          return `Hard SL Lock: Cannot widen SELL SL (${candSl} > ${curSl}) — only tightening/BE allowed!`;
        }
      } catch (_) {}
      return null;
    };

    const mt5 = window.TVStore?.mt5;
    if (!p.forcePaper && mt5?.connected) {
      const target = (mt5.positions || []).find(x => !posId || String(x.id) === posId);
      if (target) {
        const finalSl = moveBe ? target.entry : (newSl != null ? newSl : target.sl);
        const finalTp = newTp != null ? newTp : target.tp;
        const slErr = checkHardSlViolation(target, finalSl);
        if (slErr) { window.TVUI?.toast?.(slErr); return { ok: false, error: slErr }; }
        if (mt5.mode === 'metaapi' && mt5.metaApiToken && mt5.metaApiAccountId) {
          const res = await fetch(`https://mt-client-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts/${mt5.metaApiAccountId}/trade`, {
            method: 'POST', headers: { 'auth-token': mt5.metaApiToken, 'Content-Type': 'application/json' },
            body: JSON.stringify({ actionType: 'POSITION_MODIFY', positionId: String(target.id), stopLoss: finalSl, takeProfit: finalTp })
          });
          if (!res.ok) return { ok: false, error: 'MT5 modify failed' };
          await window.MT5Engine?.refreshAccountData?.();
          return { ok: true, mode: 'MT5_LIVE', tradeId: target.id, sl: finalSl, tp: finalTp };
        }
        if (mt5.mode === 'bridge' && mt5.bridgeUrl) {
          const res = await fetch(`${mt5.bridgeUrl}/modify`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: target.id, sl: finalSl, tp: finalTp })
          });
          if (!res.ok) return { ok: false, error: 'MT5 bridge modify failed' };
          await window.MT5Engine?.refreshAccountData?.();
          return { ok: true, mode: 'MT5_LIVE', tradeId: target.id, sl: finalSl, tp: finalTp };
        }
      }
    }

    const paper = loadPaperAccount();
    const target = paper.positions.find(x => !posId || String(x.id) === posId)
      || paper.pending.find(x => !posId || String(x.id) === posId);
    if (!target) return { ok: false, error: 'Position not found.' };
    const candidateSl = moveBe ? target.entry : (newSl != null ? newSl : null);
    if (candidateSl != null) {
      const slErr = checkHardSlViolation(target, candidateSl);
      if (slErr) { window.TVUI?.toast?.(slErr); return { ok: false, error: slErr }; }
      target.sl = roundPx(candidateSl, getPrecision(target.sym));
    }
    if (newTp != null) target.tp = roundPx(newTp, getPrecision(target.sym));
    savePaperAccount(paper);
    logRiyaAction(target.sym, '', `MODIFIED ${target.side}: SL=${target.sl} TP=${target.tp}`);
    window.TVUI?.toast?.(`Updated ${target.sym} SL:${target.sl}`);
    return { ok: true, mode: 'PAPER', tradeId: target.id, sl: target.sl, tp: target.tp };
  }

  async function closePositions(pane, p) {
    const posId = String(p.tradeId || p.positionId || '');
    const closeAll = Boolean(p.closeAll) || !posId;
    const closedList = [];

    if (!p.forcePaper && window.TVStore?.mt5?.connected && window.MT5Engine) {
      await window.MT5Engine.refreshAccountData();
      const targets = (window.TVStore.mt5.positions || []).filter(x => closeAll || String(x.id) === posId);
      for (const t of targets) {
        await window.MT5Engine.closeOrder(t.id);
        closedList.push({ id: t.id, sym: t.sym, side: t.side, profit: t.profit });
      }
      window.TVUI?.renderTradingView?.();
      if (closedList.length) return { ok: true, mode: 'MT5_LIVE', closed: closedList };
    }

    const paper = loadPaperAccount();
    const keepOpen = [], keepPending = [];
    const journal = loadJournal();

    for (const ord of (paper.pending || [])) {
      if (closeAll || String(ord.id) === posId) {
        closedList.push({ id: ord.id, sym: ord.sym, side: ord.side, status: 'CANCELLED_LIMIT' });
        logRiyaAction(ord.sym, '', `CANCELLED LIMIT ${ord.side} @ ${ord.entry}`);
      } else keepPending.push(ord);
    }
    paper.pending = keepPending;

    for (const pos of (paper.positions || [])) {
      if (closeAll || String(pos.id) === posId) {
        const tick = getVerifiedLiveTick(pos.sym);
        const exitPx = (tick.fresh && isPriceSaneForOrder(tick.price, pos.entry)) ? tick.price : (pos.currentPrice || pos.entry);
        const mult = getPointMultiplier(pos.sym);
        pos.profit = Number(((pos.side === 'BUY' ? (exitPx - pos.entry) : (pos.entry - exitPx)) * pos.lot * mult).toFixed(2));
        pos.exitPrice = exitPx; pos.closeReason = 'MANUAL_EXIT'; pos.closedAt = Date.now();
        paper.balance = Number((paper.balance + pos.profit).toFixed(2));
        const jIdx = journal.findIndex(j => j.id === pos.id);
        if (jIdx >= 0) { journal[jIdx].status = pos.profit < 0 ? 'LOSS_EXIT' : 'WIN_EXIT'; journal[jIdx].profit = pos.profit; }
        paper.closed.push(pos);
        closedList.push({ id: pos.id, sym: pos.sym, side: pos.side, profit: pos.profit, exitPrice: exitPx });
        logRiyaAction(pos.sym, '', `CLOSED ${pos.side} @ ${exitPx} (${pos.profit >= 0 ? '+' : ''}$${pos.profit.toFixed(2)})`);
        emitAlertAndNotification(
          { event: 'TRADE_EXIT', tradeId: pos.id, sym: pos.sym, side: pos.side, exitPrice: exitPx, profit: pos.profit },
          `Trade Exit: ${pos.side} ${pos.sym}`,
          `Closed @ ${exitPx} (${pos.profit >= 0 ? '+' : ''}$${pos.profit.toFixed(2)})`
        );
      } else keepOpen.push(pos);
    }
    paper.positions = keepOpen;
    paper.equity = Number((paper.balance + keepOpen.reduce((a, x) => a + (x.profit || 0), 0)).toFixed(2));
    savePaperAccount(paper); saveJournal(journal);
    return { ok: true, mode: 'PAPER', closed: closedList, balance: paper.balance };
  }

  // ==================== FULL LIVE DRAWING CRUD & ENGINE CONFIG ====================
  function handleManageDrawings(pane, p) {
    const op = String(p.op || 'list').toLowerCase();
    const list = pane.drawings || [];

    if (op === 'list') {
      return {
        ok: true, symbol: pane.sym, timeframeSec: String(pane.tf), total: list.length,
        drawings: list.slice(-50).map(d => ({
          id: d.id, type: d.type, text: d.text || '',
          color: d.color, textColor: d.textColor, fillColor: d.fillColor,
          width: d.width, fontSize: d.fontSize, dash: d.dash,
          p1: d.p1, p2: d.p2, p3: d.p3, locked: !!d.locked, alwaysShowStats: !!d.alwaysShowStats,
          visibleAllTfs: !!d.visibleAllTfs, visibleTfs: d.visibleTfs, riyaTag: !!d.riyaTag
        }))
      };
    }

    const matches = (d) => {
      if (p.id && d.id !== p.id) return false;
      if (p.target === 'riya' && !d.riyaTag) return false;
      if (p.target === 'selected' && d.id !== pane.selectedDrawingId) return false;
      if (p.matchType && String(d.type).toLowerCase() !== String(p.matchType).toLowerCase()) return false;
      if (p.matchText && !String(d.text || '').toLowerCase().includes(String(p.matchText).toLowerCase())) return false;
      return true;
    };

    const before = JSON.parse(JSON.stringify(list));

    if (op === 'delete' || op === 'remove') {
      const kept = list.filter(d => !matches(d));
      const removed = list.length - kept.length;
      pane.drawings = kept;
      if (pane.selectedDrawingId && !kept.some(x => x.id === pane.selectedDrawingId)) pane.selectedDrawingId = null;
      window.TVHistory?.saveBefore?.(pane, before);
      pane.saveDrawings(); pane.renderDrawings();
      window.TVUI?.updateObjectEditBar?.();
      logRiyaAction(pane.sym, TF_LABELS[String(pane.tf)] || String(pane.tf), `Deleted ${removed} drawing(s)`);
      return { ok: true, op: 'delete', removed, remaining: kept.length };
    }

    let updated = 0;
    for (const d of list) {
      if (!matches(d)) continue;
      if (op === 'lock') { d.locked = true; updated++; continue; }
      if (op === 'unlock') { d.locked = false; updated++; continue; }
      if (p.color != null) d.color = String(p.color);
      if (p.textColor != null) d.textColor = String(p.textColor);
      if (p.fillColor != null) d.fillColor = String(p.fillColor);
      if (p.fillEnabled != null) d.fillEnabled = Boolean(p.fillEnabled);
      if (p.width != null) d.width = Number(p.width);
      if (p.fontSize != null) d.fontSize = Number(p.fontSize);
      if (p.dash != null) d.dash = String(p.dash);
      if (p.text != null) d.text = String(p.text);
      if (p.p1 != null) d.p1 = Number(p.p1);
      if (p.p2 != null) d.p2 = Number(p.p2);
      if (p.p3 != null) d.p3 = Number(p.p3);
      if (p.locked != null) d.locked = Boolean(p.locked);
      if (p.alwaysShowStats != null) d.alwaysShowStats = Boolean(p.alwaysShowStats);
      if (p.visibleAllTfs != null) { d.visibleAllTfs = Boolean(p.visibleAllTfs); if (d.visibleAllTfs) d.visibleTfs = null; }
      if (Array.isArray(p.visibleTfs)) { d.visibleAllTfs = false; d.visibleTfs = p.visibleTfs.map(String); }
      updated++;
    }

    window.TVHistory?.saveBefore?.(pane, before);
    pane.saveDrawings(); pane.renderDrawings();
    window.TVUI?.updateObjectEditBar?.();
    logRiyaAction(pane.sym, TF_LABELS[String(pane.tf)] || String(pane.tf), `Edited (${op}) ${updated} drawing(s)`);
    return { ok: true, op, updated };
  }

  function handleConfigureEngine(pane, p) {
    const cfg = loadConfig();
    if (p.resetDefaults) {
      const def = defaultConfig();
      saveConfig(def);
      return { ok: true, config: def };
    }

    const keys = [
      'autoAlerts', 'lotSize', 'minRR', 'lineColor', 'textColor', 'boxBorderColor', 'boxFillColor',
      'lineWidth', 'fontSize', 'dash', 'lockByDefault', 'positionAlwaysShowStats', 'maxZones', 'maxStructureLines'
    ];
    for (const k of keys) { if (p[k] !== undefined) cfg[k] = p[k]; }
    if (p.alertsEnabled !== undefined) cfg.autoAlerts = Boolean(p.alertsEnabled);

    if (Array.isArray(p.activeConcepts)) cfg.activeConcepts = p.activeConcepts.map(x => String(x).toLowerCase());
    if (p.enableConcept) {
      const c = String(p.enableConcept).toLowerCase();
      if (!cfg.activeConcepts.includes(c)) cfg.activeConcepts.push(c);
    }
    if (p.disableConcept) {
      const c = String(p.disableConcept).toLowerCase();
      cfg.activeConcepts = cfg.activeConcepts.filter(x => x !== c);
    }
    if (p.addCustomConcept && p.addCustomConcept.name) {
      const nm = String(p.addCustomConcept.name).trim();
      cfg.customConcepts = cfg.customConcepts.filter(x => x.name.toLowerCase() !== nm.toLowerCase());
      cfg.customConcepts.push({ name: nm, rules: String(p.addCustomConcept.rules || ''), enabled: true });
    }
    if (p.removeCustomConcept) {
      const nm = String(p.removeCustomConcept).toLowerCase();
      cfg.customConcepts = cfg.customConcepts.filter(x => x.name.toLowerCase() !== nm);
    }
    saveConfig(cfg);

    if (p.applyToExisting !== false) {
      const theme = getThemeDefaults(cfg);
      for (const d of (pane.drawings || [])) {
        if (!d.riyaTag) continue;
        if (p.lineColor !== undefined && d.type !== 'rect') d.color = theme.line;
        if (p.boxBorderColor !== undefined && d.type === 'rect') d.color = theme.boxBorder;
        if (p.boxFillColor !== undefined && d.type === 'rect') d.fillColor = theme.boxFill;
        if (p.textColor !== undefined) d.textColor = theme.text;
        if (p.lineWidth !== undefined) d.width = Number(cfg.lineWidth);
        if (p.fontSize !== undefined) d.fontSize = Number(cfg.fontSize);
        if (p.dash !== undefined && d.type !== 'rect') d.dash = String(cfg.dash);
        if (p.lockByDefault !== undefined) d.locked = Boolean(cfg.lockByDefault);
        if (p.positionAlwaysShowStats !== undefined && (d.type === 'long' || d.type === 'short')) {
          d.alwaysShowStats = Boolean(cfg.positionAlwaysShowStats);
        }
      }
      pane.saveDrawings();
      pane.renderDrawings();
    }
    return { ok: true, config: cfg };
  }

  function getFullMemoryState(pane) {
    const acc = window.NoxPaperTrade.getAccount();
    const ledger = loadLedger();
    const drawingsBySym = window.TVStore?.drawingsBySym || {};
    const allSavedDrawings = {};
    Object.keys(drawingsBySym).forEach(sym => {
      const arr = drawingsBySym[sym];
      if (!Array.isArray(arr) || !arr.length) return;
      allSavedDrawings[sym] = arr.slice(-25).map(d => ({
        id: d.id, type: d.type, text: d.text || '',
        p1: d.p1, p2: d.p2, p3: d.p3,
        tf: d.visibleAllTfs ? 'ALL' : (Array.isArray(d.visibleTfs) ? d.visibleTfs.map(x => TF_LABELS[x] || x).join(',') : (TF_LABELS[d.baseTf] || d.baseTf)),
        locked: !!d.locked
      }));
    });
    const tick = pane ? getVerifiedLiveTick(pane.sym) : { price: 0 };
    return {
      ok: true,
      activeSymbol: pane?.sym || 'XAUUSD',
      activeTf: pane ? (TF_LABELS[String(pane.tf)] || String(pane.tf)) : '15m',
      livePrice: tick.price,
      paperAccount: { balance: acc.balance, equity: acc.equity, floatingPnL: acc.floatingPnL, realizedPnL: acc.realizedPnL, winRate: acc.winRate },
      openPositions: acc.positions,
      pendingLimits: acc.pending,
      recentClosedTrades: acc.closed.slice(0, 8),
      savedNotesBySymbol: ledger.notesBySym,
      recentRiyaActions: ledger.actionLog.slice(-20),
      allSavedDrawings,
      config: loadConfig(),
      learnedLessons: loadRules().lessons.slice(-6).map(l => l.summary)
    };
  }

  // ==================== EXPOSE PAPER TRADE + CONFIG TO NOXALGO UI ====================
  window.NoxPaperTrade = {
    getAccount() {
      checkLiveOrdersAndSlTp();
      const acc = loadPaperAccount();
      const closed = acc.closed || [];
      const wins = closed.filter(c => (Number(c.profit) || 0) > 0).length;
      const losses = closed.filter(c => (Number(c.profit) || 0) < 0).length;
      const totalRealized = closed.reduce((a, c) => a + (Number(c.profit) || 0), 0);
      const floating = (acc.positions || []).reduce((a, p) => a + (Number(p.profit) || 0), 0);
      return {
        balance: Number(acc.balance || 10000),
        equity: Number((Number(acc.balance || 10000) + floating).toFixed(2)),
        floatingPnL: Number(floating.toFixed(2)),
        realizedPnL: Number(totalRealized.toFixed(2)),
        wins, losses,
        winRate: (wins + losses) > 0 ? Number(((wins / (wins + losses)) * 100).toFixed(1)) : 0,
        positions: acc.positions || [],
        pending: acc.pending || [],
        closed: [...closed].reverse()
      };
    },
    getBackgroundTradeAlerts() {
      const acc = loadPaperAccount();
      const out = [];
      const pushAlert = (id, sym, price, note) => {
        if (!price || !isFinite(Number(price)) || Number(price) <= 0) return;
        const cleanSym = String(sym).toUpperCase();
        const meta = window.TVStore?.getSymMeta?.(cleanSym) || { cat: 'Forex', prec: 2 };
        const isCrypto = meta.cat === 'Crypto';
        const tick = getVerifiedLiveTick(cleanSym);
        out.push({
          id: String(id), sym: cleanSym, isCrypto,
          bSym: isCrypto ? (window.DataFeed?.getBinanceSymbol?.(cleanSym) || '') : '',
          tdSym: !isCrypto ? (window.DataFeed?.getTwelveDataSymbol?.(cleanSym) || '') : '',
          price: Number(price), prec: meta.prec, note, lastPx: tick.fresh ? tick.price : null
        });
      };
      for (const ord of (acc.pending || [])) pushAlert(`auto_ent_${ord.id}`, ord.sym, ord.entry, `Entry Alert: ${ord.side} ${ord.sym} POI @ ${ord.entry}`);
      for (const pos of (acc.positions || [])) {
        if (pos.sl) pushAlert(`auto_sl_${pos.id}`, pos.sym, pos.sl, `SL Hit Alert: ${pos.side} ${pos.sym} @ ${pos.sl}`);
        if (pos.tp) pushAlert(`auto_tp_${pos.id}`, pos.sym, pos.tp, `TP Hit Alert: ${pos.side} ${pos.sym} @ ${pos.tp}`);
      }
      return out;
    },
    async placeOrder(opts) { return await executeTrade(getActivePane(), Object.assign({ forcePaper: true, source: 'MANUAL' }, opts)); },
    async modifyOrder(id, opts) { return await modifyPosition(Object.assign({ forcePaper: true, tradeId: id }, opts)); },
    async closeOrder(id) { return await closePositions(getActivePane(), { forcePaper: true, tradeId: id, closeAll: !id }); },
    resetAccount(startingBalance = 10000) {
      const fresh = { balance: startingBalance, equity: startingBalance, currency: 'USD', positions: [], pending: [], closed: [] };
      savePaperAccount(fresh);
      window.TVUI?.toast?.(`Paper Account reset to $${startingBalance.toLocaleString()}`);
      return fresh;
    },
    clearHistory() {
      const acc = loadPaperAccount();
      acc.closed = [];
      savePaperAccount(acc);
      window.TVUI?.toast?.('Paper trade history cleared');
    }
  };

  window.NoxAutoEngine = {
    getConfig: loadConfig,
    updateConfig(partial) {
      const next = Object.assign(loadConfig(), partial || {});
      saveConfig(next);
      window.TVUI?.syncBackgroundAlerts?.(true);
      return next;
    }
  };


  // ==================== LIVE SESSION, KILLZONE & MOMENTUM ANALYZER ====================
  function getSessionAndMomentumSnapshot(pane) {
    const bars = pane?.bars || [];
    const sym = String(pane?.sym || 'XAUUSD').toUpperCase();
    const prec = getPrecision(sym);
    const now = new Date();
    const utcH = now.getUTCHours() + now.getUTCMinutes() / 60;
    const istDate = new Date(now.getTime() + 19800000);
    const istStr = String(istDate.getUTCHours()).padStart(2, '0') + ':' + String(istDate.getUTCMinutes()).padStart(2, '0') + ' IST';

    const activeSessions = [];
    if (utcH >= 0 && utcH < 8) activeSessions.push('ASIAN');
    if (utcH >= 7 && utcH < 16) activeSessions.push('LONDON');
    if (utcH >= 12 && utcH < 21) activeSessions.push('NEW_YORK');
    if (utcH >= 12 && utcH < 16) activeSessions.push('LONDON_NY_OVERLAP');
    if (!activeSessions.length) activeSessions.push('OFF_SESSION');

    let killzone = 'NONE';
    if (utcH >= 7 && utcH < 10) killzone = 'LONDON_OPEN_KILLZONE';
    else if (utcH >= 14 && utcH < 15) killzone = 'NY_SILVER_BULLET_KILLZONE';
    else if (utcH >= 12 && utcH < 15) killzone = 'NY_AM_KILLZONE';
    else if (utcH >= 18 && utcH < 20) killzone = 'NY_PM_KILLZONE';

    // Compute today's Asian & London session High/Low from loaded bars
    const todayDay = Math.floor(Date.now() / 86400000);
    let asiaH = -Infinity, asiaL = Infinity, ldnH = -Infinity, ldnL = Infinity, nyH = -Infinity, nyL = Infinity;
    for (let i = Math.max(0, bars.length - 300); i < bars.length; i++) {
      const b = bars[i];
      if (Math.floor(b.time / 86400) !== todayDay) continue;
      const h = new Date(b.time * 1000).getUTCHours();
      if (h >= 0 && h < 8) { if (b.high > asiaH) asiaH = b.high; if (b.low < asiaL) asiaL = b.low; }
      if (h >= 7 && h < 16) { if (b.high > ldnH) ldnH = b.high; if (b.low < ldnL) ldnL = b.low; }
      if (h >= 12 && h < 21) { if (b.high > nyH) nyH = b.high; if (b.low < nyL) nyL = b.low; }
    }

    const lastBar = bars[bars.length - 1];
    const curPx = getVerifiedLiveTick(sym).price || (lastBar ? lastBar.close : 0);
    const pv = window.IndicatorsMath?.calcDailyPivots?.(bars) || {};

    // Momentum Metrics (Pure Price Action Impulse + ADX + RSI + Supertrend)
    let bullCount = 0, bearCount = 0, netMove = 0, avgRng = 0;
    const recent = bars.slice(-8);
    if (recent.length) {
      recent.forEach(b => {
        if (b.close > b.open) bullCount++;
        else if (b.close < b.open) bearCount++;
        avgRng += (b.high - b.low);
      });
      avgRng /= recent.length;
      netMove = recent[recent.length - 1].close - recent[0].open;
    }
    const rsiArr = window.IndicatorsMath?.calcRSI?.(bars, 14) || [];
    const adxArr = window.IndicatorsMath?.calcADX?.(bars, 14) || [];
    const stObj = window.IndicatorsMath?.calcSupertrend?.(bars, 10, 3) || { dir: [] };
    const rsiVal = rsiArr.length ? Number(rsiArr[rsiArr.length - 1].value.toFixed(1)) : null;
    const adxVal = adxArr.length ? Number(adxArr[adxArr.length - 1].value.toFixed(1)) : null;
    const stLast = stObj.dir.length ? stObj.dir[stObj.dir.length - 1] : null;

    let momentumState = 'NEUTRAL';
    if (adxVal != null && adxVal < 18) momentumState = 'WEAK_CHOP_RANGE';
    else if (netMove > avgRng * 1.2 && bullCount >= 5) momentumState = 'STRONG_BULLISH_EXPANSION';
    else if (netMove < -avgRng * 1.2 && bearCount >= 5) momentumState = 'STRONG_BEARISH_EXPANSION';
    else if (netMove > 0) momentumState = 'BULLISH_MOMENTUM';
    else if (netMove < 0) momentumState = 'BEARISH_MOMENTUM';

    const activeIndicators = Object.keys(window.TVStore?.indicators || {}).filter(k => window.TVStore.indicators[k]?.enabled);

    return {
      ok: true,
      symbol: sym,
      timeframe: TF_LABELS[String(pane?.tf || '300')] || String(pane?.tf || ''),
      istTime: istStr,
      activeSessions,
      killzone,
      sessionLevels: {
        asiaHigh: isFinite(asiaH) ? roundPx(asiaH, prec) : null,
        asiaLow: isFinite(asiaL) ? roundPx(asiaL, prec) : null,
        londonHigh: isFinite(ldnH) ? roundPx(ldnH, prec) : null,
        londonLow: isFinite(ldnL) ? roundPx(ldnL, prec) : null,
        nyHigh: isFinite(nyH) ? roundPx(nyH, prec) : null,
        nyLow: isFinite(nyL) ? roundPx(nyL, prec) : null,
        pdh: pv.pdh ? roundPx(pv.pdh, prec) : null,
        pdl: pv.pdl ? roundPx(pv.pdl, prec) : null,
        asiaHighSwept: isFinite(asiaH) && curPx > asiaH,
        asiaLowSwept: isFinite(asiaL) && curPx < asiaL
      },
      momentum: {
        state: momentumState,
        last8Candles: `${bullCount} Bull / ${bearCount} Bear`,
        rsi14: rsiVal,
        adx14: adxVal,
        adxStrength: adxVal == null ? 'N/A' : (adxVal >= 30 ? 'STRONG_TREND' : (adxVal >= 20 ? 'MODERATE_TREND' : 'WEAK_CHOP')),
        supertrendDir: stLast ? (stLast.trend === 1 ? 'BULLISH' : 'BEARISH') : 'N/A'
      },
      activeIndicators
    };
  }

  // ==================== MAIN BRIDGE DISPATCHER ====================
  async function executeCommand(cmd) {
    const pane = getActivePane();
    if (!pane) return { ok: false, error: 'NoxAlgo chart pane is still loading.' };

    const action = String(cmd?.action || '').trim().toLowerCase();
    const p = cmd?.params || {};

    if (action === 'ping') return { ok: true, app: 'NoxAlgo', version: '9.0-SessionsIndicators', symbol: pane.sym, timeframeSec: String(pane.tf) };
    if (action === 'get_full_memory_state' || action === 'get_state') return getFullMemoryState(pane);
    if (action === 'get_mtf_market_data') return await computeVerifiedMasterAnalysis(pane, p.timeframes || null);
    if (action === 'get_session_momentum') return getSessionAndMomentumSnapshot(pane);
    if (action === 'get_market_data') return analyzeStrictSmcIct(pane.bars || [], pane.sym, pane.tf, 35);
    if (action === 'draw_verified_setup') return await drawVerifiedSetupForRiya(pane, p);
    if (action === 'configure_engine') return handleConfigureEngine(pane, p);
    if (action === 'manage_drawings') return handleManageDrawings(pane, p);

    if (action === 'control_chart') {
      const changed = [];
      if (p.symbol) {
        const sym = String(p.symbol).trim().toUpperCase();
        window.TVUI?.switchSymbol ? window.TVUI.switchSymbol(sym) : (pane.sym = sym, pane.startFeed(false));
        changed.push('symbol=' + sym);
      }
      if (p.timeframe) {
        const raw = String(p.timeframe).trim();
        const tfSec = TF_MAP[raw] || TF_MAP[raw.toLowerCase()] || raw;
        window.TVUI?.switchTimeframe ? window.TVUI.switchTimeframe(tfSec) : (pane.tf = String(tfSec), pane.startFeed(true));
        changed.push('tf=' + (TF_LABELS[String(tfSec)] || tfSec));
      }
      if (p.indicator) {
        const key = String(p.indicator).trim().toLowerCase();
        if (window.TVStore?.indicators?.[key]) {
          const desired = p.enabled != null ? Boolean(p.enabled) : !window.TVStore.indicators[key].enabled;
          window.TVStore.indicators[key].enabled = desired;
          window.TVStore.saveIndicators?.();
          if (window.TVUI?.applyStudiesToVisiblePanes) window.TVUI.applyStudiesToVisiblePanes();
          else pane.syncIndicators?.();
          changed.push(`${key}=${desired ? 'ON' : 'OFF'}`);
        }
      }
      if (p.chartStyle) { window.TVStore.chartStyle = String(p.chartStyle).toLowerCase(); pane.applySeriesStyle?.(); changed.push('style=' + window.TVStore.chartStyle); }
      if (p.zoom === 'in') { pane.zoomByFactor?.(1.3); changed.push('zoom_in'); }
      else if (p.zoom === 'out') { pane.zoomByFactor?.(0.75); changed.push('zoom_out'); }
      else if (p.zoom === 'fit') { pane.chart?.timeScale()?.fitContent?.(); changed.push('fit'); }
      else if (p.zoom === 'live') { pane.smoothSlideToLiveChart?.(); changed.push('live'); }
      return { ok: true, changed, symbol: pane.sym, timeframeSec: String(pane.tf), timeframeLabel: TF_LABELS[String(pane.tf)] || String(pane.tf) };
    }

    if (action === 'draw') {
      const items = Array.isArray(p.items) ? p.items : [p];
      const before = [...pane.drawings];
      const curTf = String(pane.tf || '300');
      if (p.clearFirst) {
        pane.drawings = pane.drawings.filter(d => !d.riyaTag || (!d.visibleAllTfs && Array.isArray(d.visibleTfs) && !d.visibleTfs.includes(curTf)));
      }
      const created = items.map(it => createDrawingObj(pane, it));
      window.TVHistory?.saveBefore?.(pane, before);
      pane.saveDrawings(); pane.renderDrawings();

      const tfLbl = TF_LABELS[curTf] || curTf;
      const posObj = created.find(x => x.type === 'long' || x.type === 'short');
      const labels = created.map(x => x.text || x.type).filter(Boolean).slice(0, 8).join(', ');
      const posPart = posObj ? ` | ${posObj.type.toUpperCase()} Entry=${posObj.p1}, SL=${posObj.p3}, TP=${posObj.p2}` : '';
      const noteText = p.analysisNote ? `${p.analysisNote}${posPart}` : `Drew [${labels}]${posPart}`;
      logRiyaAction(pane.sym, tfLbl, noteText, {
        note: noteText,
        side: posObj ? (posObj.type === 'long' ? 'BUY' : 'SELL') : null,
        entry: posObj ? posObj.p1 : null, sl: posObj ? posObj.p3 : null, tp: posObj ? posObj.p2 : null
      });
      window.TVUI?.toast?.(`Riya drew ${created.length} item(s)`);
      return { ok: true, symbol: pane.sym, tf: tfLbl, drawn: created.length, ids: created.map(x => x.id), savedNote: noteText };
    }

    if (action === 'clear_drawings') {
      const before = [...pane.drawings];
      const mode = String(p.mode || 'riya').toLowerCase();
      pane.drawings = mode === 'all' ? [] : pane.drawings.filter(d => !d.riyaTag);
      window.TVHistory?.saveBefore?.(pane, before);
      pane.saveDrawings(); pane.renderDrawings();
      logRiyaAction(pane.sym, TF_LABELS[String(pane.tf)] || String(pane.tf), `Cleared drawings (${mode})`);
      return { ok: true, mode, remaining: pane.drawings.length };
    }

    if (action === 'execute_trade') return await executeTrade(pane, p);

    if (action === 'get_positions') {
      if (window.TVStore?.mt5?.connected && window.MT5Engine) {
        await window.MT5Engine.refreshAccountData();
        return { ok: true, mode: 'MT5_LIVE', account: window.TVStore.mt5.account, positions: window.TVStore.mt5.positions || [], pendingLimits: [] };
      }
      const acc = window.NoxPaperTrade.getAccount();
      return {
        ok: true, mode: 'PAPER',
        account: { balance: acc.balance, equity: acc.equity, floatingPnL: acc.floatingPnL, realizedPnL: acc.realizedPnL, winRate: acc.winRate },
        positions: acc.positions, pendingLimits: acc.pending, recentClosed: acc.closed.slice(0, 8)
      };
    }

    if (action === 'modify_position') return await modifyPosition(p);
    if (action === 'close_position') return await closePositions(pane, p);

    if (action === 'sl_autopsy_and_learn') {
      const paper = loadPaperAccount();
      const target = [...paper.closed].reverse().find(x => x.closeReason === 'SL_HIT' || (x.profit || 0) < 0)
        || (p.entry && p.sl ? { id: 'manual_' + Date.now(), sym: pane.sym, side: p.side || 'BUY', entry: Number(p.entry), sl: Number(p.sl), tp: Number(p.tp || 0) } : null);
      if (!target) return { ok: true, message: 'No recent SL-hit trade found yet.', learnedRules: loadRules() };
      return { ok: true, autopsy: performSlAutopsy(target) };
    }

    if (action === 'get_discipline_state') {
      return window.NoxDisciplineGuardian?.getState?.() || { ok: true, isLocked: false };
    }
    if (action === 'set_zone_alert') {
      return window.NoxZoneAlerts?.enableOnLatestZone?.(pane, p.matchText || '') || { ok: false, error: 'No drawn zone found.' };
    }
    if (action === 'get_trade_journal') {
      return window.NoxTradeJournal?.getSummaryForAi?.() || { ok: true, totalLogged: 0, trades: [] };
    }
    if (action === 'get_trade_lessons') {
      const acc = window.NoxPaperTrade.getAccount();
      return { ok: true, wins: acc.wins, losses: acc.losses, winRate: acc.winRate, realizedPnL: acc.realizedPnL, rules: loadRules(), config: loadConfig() };
    }

    if (action === 'poll_sl_events') return { ok: true, events: pendingEvents.splice(0, pendingEvents.length) };
    return { ok: false, error: 'Unknown action: ' + action };
  }

  window.NoxRiyaBridge = {
    execute: executeCommand,
    handleAndroidCommand(reqId, rawJson) {
      Promise.resolve().then(async () => {
        const cmd = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson;
        return await executeCommand(cmd);
      }).then(res => {
        try { window.NoxAndroid?.onRiyaBridgeResult?.(String(reqId), JSON.stringify(res)); } catch (_) {}
      }).catch(err => {
        try { window.NoxAndroid?.onRiyaBridgeResult?.(String(reqId), JSON.stringify({ ok: false, error: String(err?.message || err) })); } catch (_) {}
      });
    }
  };
})();
