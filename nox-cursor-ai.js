/* ============================================================================
   NOX-CURSOR-AI.JS — Full Multi-Level Fractal + All-Concepts AI Analyst (V12.10)
   1) TRUE FRACTAL ENGINE: 3-Bar Internal Fractals (iBOS / IDM) + 5-Bar Major
      Williams Fractals (HH / HL / LH / LL / BOS / CHoCH) across FULL History!
   2) DRAWS ON PAST CANDLES ("PICHLIYA CANDLES") + CURRENT + FUTURISTIC ROADMAP
   3) FULL CONCEPT INTEGRATION: Fractals + SMC (OB, Breaker, FVG, IDM, EQH/EQL,
      Sweep) + Classic Patterns (Range, Channel, Triangles, Wedges, Double Top/Bot,
      H&S, Trendline, Key S/R) + Geometric Time-Price Cycles + Fib + Volume Profile
   4) BAR-PRICE SPATIAL COLLISION GUARD (Zero overlap across past & present!)
   5) CLEAN MONOCHROME STRUCTURE + EXACT USER SAVED COLORS ON LONG/SHORT BOX!
   ============================================================================ */
(function () {
  'use strict';

  const GEMINI_KEY_STORAGE = 'noxalgo_gemini_key_v1';
  const PLAYBOOK_STORAGE = 'nox_ai_playbook_v1';

  const PLAYBOOK_PRESETS = {
    sweep_choch_ob: {
      id: 'sweep_choch_ob',
      name: 'HTF Sweep + CHoCH + OB/FVG',
      desc: 'Institutional reversal: ONLY Liquidity Sweep, CHoCH/BOS, Refined OB/FVG & Roadmap',
      rules: { fractals: true, breaks: true, obs: true, fvgs: true, idm: true, liq: true, patterns: false, srTl: false, fib: false, cycles: false, vp: false, trade: true }
    },
    fractal_bos_ob: {
      id: 'fractal_bos_ob',
      name: 'Clean Fractal BOS + Pullback',
      desc: 'Trend continuation: ONLY 5-bar Fractals, BOS, Origin/Recent OB, Fib OTE & Roadmap',
      rules: { fractals: true, breaks: true, obs: true, fvgs: false, idm: true, liq: false, patterns: false, srTl: false, fib: true, cycles: false, vp: false, trade: true }
    },
    pattern_sr_break: {
      id: 'pattern_sr_break',
      name: 'Clean Price Action (Patterns + S/R)',
      desc: 'Zero SMC noise: ONLY Triangles/Channels/Wedges/M-W/H&S, Key S/R, Trendline & Roadmap',
      rules: { fractals: false, breaks: false, obs: false, fvgs: false, idm: false, liq: true, patterns: true, srTl: true, fib: true, cycles: false, vp: false, trade: true }
    },
    all_concepts: {
      id: 'all_concepts',
      name: 'Full All-Concept Scan',
      desc: 'All 20 structures evaluated together (only valid ones drawn)',
      rules: { fractals: true, breaks: true, obs: true, fvgs: true, idm: true, liq: true, patterns: true, srTl: true, fib: true, cycles: true, vp: true, trade: true }
    }
  };

  function loadPlaybook() {
    const def = { activeId: 'sweep_choch_ob', customName: 'My A+ Setup', rules: { ...PLAYBOOK_PRESETS.sweep_choch_ob.rules } };
    try {
      const s = JSON.parse(localStorage.getItem(PLAYBOOK_STORAGE) || 'null');
      if (s && typeof s === 'object' && s.rules) return Object.assign(def, s, { rules: Object.assign({}, def.rules, s.rules) });
    } catch (_) {}
    return def;
  }

  function savePlaybook(pb) {
    try { localStorage.setItem(PLAYBOOK_STORAGE, JSON.stringify(pb)); } catch (_) {}
    window.CloudSyncEngine?.scheduleBasicSync?.();
  }

  function openPlaybookEditorModal(onSaved) {
    const pb = loadPlaybook();
    const ruleLabels = [
      ['fractals', '5-Bar Fractals (HH/HL/LH/LL)'],
      ['breaks', 'Fractal BOS / CHoCH / iBOS'],
      ['obs', 'Origin & Refined Order Blocks'],
      ['fvgs', 'Unfilled FVG / Imbalance'],
      ['idm', 'Fractal Inducement (IDM)'],
      ['liq', 'Liquidity Pools (EQH/EQL) & Sweeps'],
      ['patterns', 'Classic Patterns (Triangles/Channels/H&S/M-W)'],
      ['srTl', 'Key S/R & Non-Violated Trendlines'],
      ['fib', 'Active Retracement Fibonacci'],
      ['cycles', 'Geometric Time-Price Cycles'],
      ['vp', 'Volume Profile (POC)'],
      ['trade', 'Futuristic Roadmap & Position Box']
    ];

    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop open';
    wrap.style.zIndex = '9785';
    wrap.innerHTML = `<div class="modal-card" style="max-width:395px;width:93%;max-height:85vh;display:flex;flex-direction:column;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <strong style="font-size:15px;">🎯 My Trading Playbook</strong>
          <div style="font-size:11px;color:var(--text-muted);">Lock 1–2 proven rules so AI never clutters your chart</div>
        </div>
        <button type="button" class="tv-top-icon" id="closePbBtn" style="width:28px;height:28px;">✕</button>
      </div>
      <div style="overflow-y:auto;flex:1;padding-right:2px;">
        <div style="font-size:10px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">QUICK PRESET PLAYBOOKS</div>
        <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px;">
          ${Object.values(PLAYBOOK_PRESETS).map(pr => `
            <button type="button" class="nox-mode-btn ${pb.activeId === pr.id ? 'primary' : ''}" data-pick-pb="${pr.id}" style="padding:8px 10px;">
              <strong>${pr.name}</strong>
              <small>${pr.desc}</small>
            </button>
          `).join('')}
        </div>
        <div style="font-size:10px;font-weight:700;color:var(--text-muted);margin-bottom:6px;">LOCKED RULES (CUSTOMIZE)</div>
        <div id="pbRulesBox">
          ${ruleLabels.map(([k, lbl]) => `
            <label class="smc-check-item" style="padding:7px 10px;margin-bottom:5px;font-size:12px;">
              <input type="checkbox" data-pb-rule="${k}" ${pb.rules[k] ? 'checked' : ''} />
              <span>${lbl}</span>
            </label>
          `).join('')}
        </div>
      </div>
      <button type="button" id="savePbBtn" class="soft-pill-action primary" style="margin-top:10px;height:40px;font-size:13px;">Save &amp; Lock Playbook</button>
    </div>`;

    wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
    document.body.appendChild(wrap);
    wrap.querySelector('#closePbBtn')?.addEventListener('click', () => wrap.remove());

    let selectedId = pb.activeId || 'custom';
    wrap.querySelectorAll('[data-pick-pb]').forEach(btn => {
      btn.onclick = () => {
        const pr = PLAYBOOK_PRESETS[btn.dataset.pickPb];
        if (!pr) return;
        selectedId = pr.id;
        wrap.querySelectorAll('[data-pick-pb]').forEach(b => b.classList.toggle('primary', b === btn));
        wrap.querySelectorAll('[data-pb-rule]').forEach(chk => { chk.checked = !!pr.rules[chk.dataset.pbRule]; });
      };
    });

    wrap.querySelector('#savePbBtn')?.addEventListener('click', () => {
      const nextRules = {};
      wrap.querySelectorAll('[data-pb-rule]').forEach(chk => { nextRules[chk.dataset.pbRule] = !!chk.checked; });
      const presetObj = PLAYBOOK_PRESETS[selectedId];
      const nextPb = {
        activeId: selectedId,
        customName: presetObj ? presetObj.name : 'Custom Playbook',
        rules: nextRules
      };
      savePlaybook(nextPb);
      wrap.remove();
      toast(`Playbook locked: ${nextPb.customName}`);
      if (typeof onSaved === 'function') onSaved(nextPb);
    });
  }
  const TF_NAMES = {
    '60': '1m', '180': '3m', '300': '5m', '900': '15m', '1800': '30m',
    '3600': '1H', '7200': '2H', '14400': '4H', '43200': '12H', '86400': '1D', '604800': '1W'
  };

  let activeRunToken = 0;
  let isRunning = false;
  let isSkipRequested = false;
  let voiceEnabled = false;
  let lastAnalysisResult = null;

  function getPane() {
    if (window.TVUI?.activePane) return window.TVUI.activePane();
    const list = window.TVStore?.panes || [];
    return list[window.TVStore?.selectedPaneIdx || 0] || list[0] || null;
  }

  function toast(msg) {
    if (window.TVUI?.toast) window.TVUI.toast(msg);
  }

  function getPrec(sym) {
    const m = window.TVStore?.getSymMeta?.(sym);
    if (m && typeof m.prec === 'number') return m.prec;
    const s = String(sym || '').toUpperCase();
    if (s.includes('JPY')) return 3;
    if (s.includes('XAU') || s.includes('BTC') || s.includes('ETH') || s.includes('US30') || s.includes('NAS')) return 2;
    return 5;
  }

  function fmtPx(v, sym) {
    const n = Number(v);
    return isFinite(n) ? n.toFixed(getPrec(sym)) : '--';
  }

  function calcAtr(bars, period = 14) {
    if (!bars || bars.length < 3) return 0;
    const start = Math.max(1, bars.length - period);
    let sum = 0, cnt = 0;
    for (let i = start; i < bars.length; i++) {
      const tr = Math.max(
        bars[i].high - bars[i].low,
        Math.abs(bars[i].high - bars[i - 1].close),
        Math.abs(bars[i].low - bars[i - 1].close)
      );
      sum += tr; cnt++;
    }
    return cnt ? sum / cnt : 0;
  }

  // Resolve EXACT user-selected Long/Short position TP & SL colors!
  function getUserSavedPositionColors(pane, side) {
    const wantType = side === 'BUY' ? 'long' : 'short';
    // 1) If user has an existing manual Long/Short drawing on this chart, inherit its exact TP/SL colors!
    const existingManual = [...(pane?.drawings || [])].reverse().find(d => !d.aiGenerated && (d.type === wantType || d.type === 'long' || d.type === 'short') && (d.tpColor || d.slColor));
    if (existingManual) {
      return {
        tpColor: existingManual.tpColor || window.TVStore?.lastPosTpColor || 'rgba(8, 153, 129, 0.25)',
        slColor: existingManual.slColor || window.TVStore?.lastPosSlColor || 'rgba(242, 54, 69, 0.25)'
      };
    }
    // 2) Otherwise use persisted TVStore.lastPosTpColor / lastPosSlColor (saved whenever user edited any Long/Short tool)
    let savedLS = {};
    try { savedLS = JSON.parse(localStorage.getItem('nox_last_pos_colors_v1') || '{}') || {}; } catch (_) {}
    return {
      tpColor: window.TVStore?.lastPosTpColor || savedLS.tp || 'rgba(8, 153, 129, 0.25)',
      slColor: window.TVStore?.lastPosSlColor || savedLS.sl || 'rgba(242, 54, 69, 0.25)'
    };
  }

  function resampleBars(bars, targetSec) {
    if (!bars || bars.length < 6) return [];
    const out = [];
    let cur = null;
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      const bucket = Math.floor(b.time / targetSec) * targetSec;
      if (!cur || cur.time !== bucket) {
        if (cur) out.push(cur);
        cur = { time: bucket, open: b.open, high: b.high, low: b.low, close: b.close, volume: Number(b.volume) || 1 };
      } else {
        if (b.high > cur.high) cur.high = b.high;
        if (b.low < cur.low) cur.low = b.low;
        cur.close = b.close;
        cur.volume += (Number(b.volume) || 1);
      }
    }
    if (cur) out.push(cur);
    return out;
  }

  function evaluateTrendBias(bars) {
    if (!bars || bars.length < 6) return { bias: 'NEUTRAL', strength: 0 };
    const n = bars.length;
    const fastLen = Math.min(9, Math.max(3, Math.floor(n / 4)));
    const slowLen = Math.min(21, Math.max(6, Math.floor(n / 2)));
    const emaF = window.IndicatorsMath?.calcEMA?.(bars, fastLen) || [];
    const emaS = window.IndicatorsMath?.calcEMA?.(bars, slowLen) || [];
    const last = bars[n - 1].close;
    const fVal = emaF.length ? emaF[emaF.length - 1].value : last;
    const sVal = emaS.length ? emaS[emaS.length - 1].value : last;
    const refClose = bars[Math.max(0, n - Math.min(22, n - 1))].close;
    let score = 0;
    if (fVal > sVal) score++; else if (fVal < sVal) score--;
    if (last > sVal) score++; else if (last < sVal) score--;
    if (last > refClose) score++; else if (last < refClose) score--;
    return { bias: score >= 2 ? 'BULL' : (score <= -2 ? 'BEAR' : 'NEUTRAL'), strength: Math.abs(score) };
  }

  // ==================== BAR-TIME & ATR SPATIAL NON-OVERLAP GUARD (WORKS ON ALL PAST CANDLES!) ====================
  function createBarPriceGuard(spanSec, atr) {
    const zoneBoxes = [];  // { t1, t2, pLow, pHigh }
    const labelBoxes = []; // { t1, t2, pLow, pHigh }

    const boxesOverlap = (a, b, padT, padP) => {
      return !(a.t2 + padT < b.t1 || a.t1 - padT > b.t2 || a.pHigh + padP < b.pLow || a.pLow - padP > b.pHigh);
    };

    return {
      canPlaceZone(t1, top, t2, bottom) {
        const box = { t1: Math.min(t1, t2), t2: Math.max(t1, t2), pLow: Math.min(top, bottom), pHigh: Math.max(top, bottom) };
        if (box.pHigh - box.pLow < atr * 0.16) return false;
        if (zoneBoxes.some(ex => boxesOverlap(box, ex, spanSec * 1.5, atr * 0.35))) return false;
        zoneBoxes.push(box);
        // Reserve internal label area so swing/break text never collides with zone label
        labelBoxes.push({ t1: box.t1, t2: box.t2, pLow: box.pLow, pHigh: box.pHigh });
        return true;
      },

      reserveLabel(time, basePrice, text, dirHint = 0) {
        const halfT = Math.max(spanSec * 2.2, (String(text || '').length * 0.72) * spanSec);
        const halfP = atr * 0.36;
        const shifts = dirHint >= 0 ? [0, 0.42, 0.85, -0.45] : [0, -0.42, -0.85, 0.45];
        for (const s of shifts) {
          const p = basePrice + s * atr;
          const b = { t1: time - halfT, t2: time + halfT, pLow: p - halfP, pHigh: p + halfP };
          if (!labelBoxes.some(ex => boxesOverlap(b, ex, spanSec * 0.5, atr * 0.12))) {
            labelBoxes.push(b);
            return p;
          }
        }
        return null;
      },

      pickLineLabel(t1, p1, t2, p2, text) {
        const minT = Math.min(t1, t2), maxT = Math.max(t1, t2);
        const spanT = maxT - minT;
        const txtT = Math.max(spanSec * 3.0, String(text || '').length * 0.9 * spanSec);
        if (spanT < txtT * 0.75) return { align: 'center', showText: false };
        const midP = (p1 + p2) / 2;
        const halfP = atr * 0.32;
        const tries = [
          { align: 'right',  t1: maxT - txtT, t2: maxT },
          { align: 'center', t1: (minT + maxT - txtT) / 2, t2: (minT + maxT + txtT) / 2 },
          { align: 'left',   t1: minT, t2: minT + txtT }
        ];
        for (const tr of tries) {
          const b = { t1: tr.t1, t2: tr.t2, pLow: midP - halfP, pHigh: midP + halfP };
          if (!labelBoxes.some(ex => boxesOverlap(b, ex, spanSec * 0.4, atr * 0.12))) {
            labelBoxes.push(b);
            return { align: tr.align, showText: true };
          }
        }
        return { align: 'right', showText: false };
      }
    };
  }

  // ==================== TRUE MULTI-LEVEL FRACTAL ENGINE (3-BAR INTERNAL + 5-BAR MAJOR WILLIAMS) ====================
  function extractMultiLevelFractals(bars, atr) {
    const n = bars.length;
    const internalFractals = []; // 3-bar Bill Williams micro fractals (for IDM, iBOS, micro sweeps)
    const majorRaw = [];         // 5-bar Bill Williams swing fractals (for External Market Structure)

    for (let i = 1; i < n - 1; i++) {
      const b = bars[i];
      if (b.high > bars[i - 1].high && b.high >= bars[i + 1].high) {
        internalFractals.push({ kind: 'H', idx: i, time: b.time, price: b.high });
      }
      if (b.low < bars[i - 1].low && b.low <= bars[i + 1].low) {
        internalFractals.push({ kind: 'L', idx: i, time: b.time, price: b.low });
      }
    }

    for (let i = 2; i < n - 2; i++) {
      const b = bars[i];
      const is5H = b.high > bars[i - 1].high && b.high >= bars[i - 2].high && b.high > bars[i + 1].high && b.high >= bars[i + 2].high;
      const is5L = b.low < bars[i - 1].low && b.low <= bars[i - 2].low && b.low < bars[i + 1].low && b.low <= bars[i + 2].low;
      if (is5H) majorRaw.push({ kind: 'H', idx: i, time: b.time, price: b.high });
      if (is5L) majorRaw.push({ kind: 'L', idx: i, time: b.time, price: b.low });
    }

    // Build alternating External Swing Fractal chain (validated by >= 1.25 * ATR displacement + fractal alternation)
    const majorFractals = [];
    for (const f of majorRaw) {
      const prev = majorFractals[majorFractals.length - 1];
      if (!prev) { majorFractals.push(f); continue; }
      if (prev.kind === f.kind) {
        if ((f.kind === 'H' && f.price > prev.price) || (f.kind === 'L' && f.price < prev.price)) {
          majorFractals[majorFractals.length - 1] = f;
        }
      } else {
        // Confirm real fractal swing leg (ATR threshold OR internal fractal pullback existed between them)
        const hasInternalBetween = internalFractals.some(inf => inf.idx > prev.idx && inf.idx < f.idx);
        if (Math.abs(f.price - prev.price) >= atr * 1.15 || (hasInternalBetween && Math.abs(f.price - prev.price) >= atr * 0.85)) {
          majorFractals.push(f);
        }
      }
    }

    // Tag External Fractals as HH / LH / HL / LL
    let prevH = null, prevL = null;
    majorFractals.forEach((f) => {
      if (f.kind === 'H') { f.tag = prevH == null ? 'FH' : (f.price > prevH.price ? 'HH' : 'LH'); prevH = f; }
      else { f.tag = prevL == null ? 'FL' : (f.price > prevL.price ? 'HL' : 'LL'); prevL = f; }
    });

    // Detect BOTH External Fractal Breaks (BOS / CHoCH) across ENTIRE history AND Internal Fractal Breaks (iBOS / iCHoCH)
    const externalBreaks = [];
    let extDir = 'NONE';
    for (let i = 0; i < majorFractals.length; i++) {
      const sw = majorFractals[i];
      if (sw.kind === 'H') {
        for (let j = sw.idx + 1; j < n; j++) {
          if (bars[j].close > sw.price) {
            const lbl = extDir === 'BEAR' ? 'CHoCH' : 'BOS';
            extDir = 'BULL';
            externalBreaks.push({ label: lbl, dir: 'BULL', price: sw.price, t1: sw.time, t2: bars[j].time, idx1: sw.idx, idx2: j });
            break;
          }
        }
      } else {
        for (let j = sw.idx + 1; j < n; j++) {
          if (bars[j].close < sw.price) {
            const lbl = extDir === 'BULL' ? 'CHoCH' : 'BOS';
            extDir = 'BEAR';
            externalBreaks.push({ label: lbl, dir: 'BEAR', price: sw.price, t1: sw.time, t2: bars[j].time, idx1: sw.idx, idx2: j });
            break;
          }
        }
      }
    }

    // Recent Internal Fractal Shift (iCHoCH / iBOS on 3-bar fractals inside current dealing leg!)
    const recentInternalBreaks = [];
    let intDir = extDir;
    const recentIntFracs = internalFractals.filter(f => f.idx >= Math.max(0, n - 45));
    for (let i = 0; i < recentIntFracs.length; i++) {
      const f = recentIntFracs[i];
      if (f.kind === 'H') {
        for (let j = f.idx + 1; j < n; j++) {
          if (bars[j].close > f.price && (j - f.idx) <= 18) {
            const lbl = intDir === 'BEAR' ? 'iCHoCH' : 'iBOS';
            intDir = 'BULL';
            recentInternalBreaks.push({ label: lbl, dir: 'BULL', price: f.price, t1: f.time, t2: bars[j].time, idx2: j });
            break;
          }
        }
      } else {
        for (let j = f.idx + 1; j < n; j++) {
          if (bars[j].close < f.price && (j - f.idx) <= 18) {
            const lbl = intDir === 'BULL' ? 'iCHoCH' : 'iBOS';
            intDir = 'BEAR';
            recentInternalBreaks.push({ label: lbl, dir: 'BEAR', price: f.price, t1: f.time, t2: bars[j].time, idx2: j });
            break;
          }
        }
      }
    }

    return {
      internalFractals,
      majorFractals,
      externalBreaks,
      latestInternalShift: recentInternalBreaks.slice(-1)[0] || null
    };
  }

  function refineZoneBounds(candle, dir, atr) {
    const maxZoneH = Math.max(atr * 0.40, Math.min(atr * 1.35, (candle.high - candle.low)));
    if (dir === 'BULL') {
      const top = Math.min(Math.max(candle.open, candle.close), candle.low + maxZoneH);
      return { bottom: candle.low, top: Math.max(candle.low + atr * 0.25, top) };
    }
    const bottom = Math.max(Math.min(candle.open, candle.close), candle.high - maxZoneH);
    return { top: candle.high, bottom: Math.min(candle.high - atr * 0.25, bottom) };
  }

  function detectRealVolumeProfile(bars, numBins = 28) {
    if (!bars || bars.length < 25) return null;
    const vols = bars.map(b => Number(b.volume) || 0);
    const minV = Math.min(...vols), maxV = Math.max(...vols);
    if (maxV <= 1 || (maxV - minV) / Math.max(1, maxV) < 0.25) return null;
    let hi = -Infinity, lo = Infinity;
    bars.forEach(b => { if (b.high > hi) hi = b.high; if (b.low < lo) lo = b.low; });
    const range = hi - lo;
    if (!isFinite(range) || range <= 0) return null;
    const binSize = range / numBins, bins = new Array(numBins).fill(0);
    let totalVol = 0;
    bars.forEach(b => {
      const vol = Math.max(0, Number(b.volume) || 0);
      const b0 = Math.max(0, Math.floor((b.low - lo) / binSize));
      const b1 = Math.min(numBins - 1, Math.floor((b.high - lo) / binSize));
      const per = vol / Math.max(1, b1 - b0 + 1);
      for (let k = b0; k <= b1; k++) { bins[k] += per; totalVol += per; }
    });
    if (totalVol <= 0) return null;
    let pocIdx = 0;
    for (let k = 1; k < numBins; k++) if (bins[k] > bins[pocIdx]) pocIdx = k;
    let vaVol = bins[pocIdx], loI = pocIdx, hiI = pocIdx;
    while (vaVol < totalVol * 0.70 && (loI > 0 || hiI < numBins - 1)) {
      const u = hiI < numBins - 1 ? bins[hiI + 1] : -1, d = loI > 0 ? bins[loI - 1] : -1;
      if (u >= d && hiI < numBins - 1) { hiI++; vaVol += bins[hiI]; }
      else if (loI > 0) { loI--; vaVol += bins[loI]; }
      else break;
    }
    return { poc: lo + (pocIdx + 0.5) * binSize, vah: lo + (hiI + 1) * binSize, val: lo + loI * binSize, tStart: bars[Math.floor(bars.length * 0.15)].time, tEnd: bars[bars.length - 1].time };
  }

  function findValidTrendline(bars, fracList, isSupport, atr) {
    if (!fracList || fracList.length < 2) return null;
    const n = bars.length;
    let best = null;
    const sample = fracList.slice(-10);
    for (let i = 0; i < sample.length - 1; i++) {
      for (let j = i + 1; j < sample.length; j++) {
        const a = sample[i], b = sample[j];
        const idxSpan = b.idx - a.idx;
        if (idxSpan < 8) continue;
        const slope = (b.price - a.price) / idxSpan;
        if (Math.abs(b.price - a.price) < atr * 0.85) continue;
        let broken = false, touches = 2;
        for (let k = a.idx + 1; k < n; k++) {
          const lp = a.price + slope * (k - a.idx);
          const bar = bars[k];
          if (isSupport) {
            if (bar.close < lp - atr * 0.42) { broken = true; break; }
            if (k !== b.idx && Math.abs(bar.low - lp) <= atr * 0.28 && bar.close >= lp) touches++;
          } else {
            if (bar.close > lp + atr * 0.42) { broken = true; break; }
            if (k !== b.idx && Math.abs(bar.high - lp) <= atr * 0.28 && bar.close <= lp) touches++;
          }
        }
        if (broken) continue;
        const endIdx = Math.min(n - 1, b.idx + Math.max(5, Math.floor((n - 1 - b.idx) * 0.9)));
        const score = touches * 10 + idxSpan * 0.2;
        if (!best || score > best.score) {
          best = { label: isSupport ? 'Support TL' : 'Resistance TL', slope, touches, score, t1: a.time, p1: a.price, t2: bars[endIdx].time, p2: a.price + slope * (endIdx - a.idx) };
        }
      }
    }
    return best;
  }

  function detectClassicPatterns(bars, highs, lows, atr, span) {
    const n = bars.length, last = bars[n - 1], found = [];
    if (n >= 28) {
      const win = bars.slice(-28);
      const rHi = Math.max(...win.map(b => b.high)), rLo = Math.min(...win.map(b => b.low)), rH = rHi - rLo;
      if (rH > atr * 1.4 && rH <= atr * 4.2) {
        let hH = 0, lH = 0;
        for (let i = 1; i < win.length - 1; i++) {
          if (win[i].high >= rHi - rH * 0.14 && win[i].high >= win[i - 1].high && win[i].high >= win[i + 1].high) hH++;
          if (win[i].low <= rLo + rH * 0.14 && win[i].low <= win[i - 1].low && win[i].low <= win[i + 1].low) lH++;
        }
        if (hH >= 2 && lH >= 2 && Math.abs(win[win.length - 1].close - win[0].open) < rH * 0.5) {
          found.push({ type: 'RANGE_BOX', name: 'Range', dir: 'NEUTRAL', top: rHi, bottom: rLo, t1: win[0].time, t2: last.time + span * 3, priority: 89 });
        }
      }
    }
    if (highs.length >= 2) {
      const h1 = highs[highs.length - 2], h2 = highs[highs.length - 1];
      if (h2.idx - h1.idx >= 6 && Math.abs(h1.price - h2.price) <= atr * 0.42 && h2.idx >= n - 45) {
        const neck = Math.min(...bars.slice(h1.idx, h2.idx + 1).map(b => b.low));
        if (Math.max(h1.price, h2.price) - neck >= atr * 1.8) {
          found.push({ type: 'DOUBLE_TOP', name: 'Double Top', dir: 'BEAR', p1: h1, p2: h2, neckline: neck, t1: h1.time, t2: last.time + span * 3, priority: 95 });
        }
      }
    }
    if (lows.length >= 2) {
      const l1 = lows[lows.length - 2], l2 = lows[lows.length - 1];
      if (l2.idx - l1.idx >= 6 && Math.abs(l1.price - l2.price) <= atr * 0.42 && l2.idx >= n - 45) {
        const neck = Math.max(...bars.slice(l1.idx, l2.idx + 1).map(b => b.high));
        if (neck - Math.min(l1.price, l2.price) >= atr * 1.8) {
          found.push({ type: 'DOUBLE_BOTTOM', name: 'Double Bottom', dir: 'BULL', p1: l1, p2: l2, neckline: neck, t1: l1.time, t2: last.time + span * 3, priority: 95 });
        }
      }
    }
    if (highs.length >= 3) {
      const ls = highs[highs.length - 3], hd = highs[highs.length - 2], rs = highs[highs.length - 1];
      if (hd.price > ls.price + atr * 0.55 && hd.price > rs.price + atr * 0.55 && Math.abs(ls.price - rs.price) <= atr * 0.85 && rs.idx >= n - 40) {
        const v1 = Math.min(...bars.slice(ls.idx, hd.idx + 1).map(b => b.low));
        const v2 = Math.min(...bars.slice(hd.idx, rs.idx + 1).map(b => b.low));
        if (Math.abs(v1 - v2) <= atr * 1.1 && (hd.price - Math.min(v1, v2)) >= atr * 2.0) {
          found.push({ type: 'HEAD_SHOULDERS', name: 'H&S Top', dir: 'BEAR', ls, hd, rs, neck1: { time: bars[Math.floor((ls.idx + hd.idx) / 2)].time, price: v1 }, neck2: { time: last.time + span * 3, price: v2 }, priority: 98 });
        }
      }
    }
    if (lows.length >= 3) {
      const ls = lows[lows.length - 3], hd = lows[lows.length - 2], rs = lows[lows.length - 1];
      if (hd.price < ls.price - atr * 0.55 && hd.price < rs.price - atr * 0.55 && Math.abs(ls.price - rs.price) <= atr * 0.85 && rs.idx >= n - 40) {
        const pk1 = Math.max(...bars.slice(ls.idx, hd.idx + 1).map(b => b.high));
        const pk2 = Math.max(...bars.slice(hd.idx, rs.idx + 1).map(b => b.high));
        if (Math.abs(pk1 - pk2) <= atr * 1.1 && (Math.max(pk1, pk2) - hd.price) >= atr * 2.0) {
          found.push({ type: 'INV_HEAD_SHOULDERS', name: 'Inv H&S', dir: 'BULL', ls, hd, rs, neck1: { time: bars[Math.floor((ls.idx + hd.idx) / 2)].time, price: pk1 }, neck2: { time: last.time + span * 3, price: pk2 }, priority: 98 });
        }
      }
    }
    if (highs.length >= 2 && lows.length >= 2) {
      const h1 = highs[highs.length - 2], h2 = highs[highs.length - 1];
      const l1 = lows[lows.length - 2], l2 = lows[lows.length - 1];
      if (h2.idx - h1.idx >= 6 && l2.idx - l1.idx >= 6 && Math.max(h2.idx, l2.idx) >= n - 40) {
        const upS = (h2.price - h1.price) / (h2.idx - h1.idx);
        const loS = (l2.price - l1.price) / (l2.idx - l1.idx);
        const flatTol = atr * 0.04;
        const startG = h1.price - l1.price, endG = h2.price - l2.price;
        if (startG > atr * 1.4 && endG > atr * 0.35) {
          const sameDir = (upS > flatTol && loS > flatTol) || (upS < -flatTol && loS < -flatTol);
          const ratio = sameDir ? Math.abs(upS) / Math.max(1e-9, Math.abs(loS)) : 0;
          if (sameDir && ratio >= 0.65 && ratio <= 1.55) {
            found.push({
              type: 'CHANNEL', name: upS > 0 ? 'Asc Channel' : 'Desc Channel', dir: upS > 0 ? 'BULL' : 'BEAR',
              upper: { t1: h1.time, p1: h1.price, t2: last.time, p2: h1.price + upS * (n - 1 - h1.idx) },
              lower: { t1: l1.time, p1: l1.price, t2: last.time, p2: l1.price + loS * (n - 1 - l1.idx) },
              priority: 91
            });
          } else if (endG < startG * 0.78) {
            let pName = 'Sym Triangle', pDir = 'NEUTRAL';
            if (Math.abs(upS) <= flatTol && loS > flatTol) { pName = 'Asc Triangle'; pDir = 'BULL'; }
            else if (Math.abs(loS) <= flatTol && upS < -flatTol) { pName = 'Desc Triangle'; pDir = 'BEAR'; }
            else if (upS > flatTol && loS > flatTol && loS > upS * 1.25) { pName = 'Rising Wedge'; pDir = 'BEAR'; }
            else if (upS < -flatTol && loS < -flatTol && upS < loS * 1.25) { pName = 'Falling Wedge'; pDir = 'BULL'; }
            found.push({
              type: 'TRIANGLE_WEDGE', name: pName, dir: pDir,
              upper: { t1: h1.time, p1: h1.price, t2: last.time, p2: h1.price + upS * (n - 1 - h1.idx) },
              lower: { t1: l1.time, p1: l1.price, t2: last.time, p2: l1.price + loS * (n - 1 - l1.idx) },
              priority: 94
            });
          }
        }
      }
    }
    return found.sort((a, b) => b.priority - a.priority);
  }

  function detectGeometricCycles(bars, majorFractals, atr, span) {
    if (!bars || bars.length < 30 || !majorFractals || majorFractals.length < 3) return null;
    const n = bars.length, last = bars[n - 1];
    let bestWave = null;
    const sIdx = Math.max(0, majorFractals.length - 8);
    for (let i = sIdx; i <= majorFractals.length - 3; i++) {
      const a = majorFractals[i], b = majorFractals[i + 1], c = majorFractals[i + 2];
      if (!a || !b || !c || a.kind === b.kind || b.kind === c.kind) continue;
      const impP = Math.abs(b.price - a.price), impB = b.idx - a.idx;
      if (impP < atr * 2.9 || impB < 5) continue;
      const isBull = b.price > a.price;
      const retRatio = (isBull ? (b.price - c.price) : (c.price - b.price)) / Math.max(1e-9, impP);
      if (retRatio < 0.24 || retRatio > 0.88) continue;
      if (bars.slice(c.idx + 1).some(bar => isBull ? (bar.close < a.price - atr * 0.25) : (bar.close > a.price + atr * 0.25))) continue;

      const dt = Math.max(span * 5, b.time - a.time);
      const sign = isBull ? 1 : -1;
      const liveRadius = Number(Math.hypot((last.time - a.time) / dt, (last.close - a.price) / impP).toFixed(2));
      const score = (impP / atr) * 4 + (c.idx / n) * 18;
      if (!bestWave || score > bestWave.score) {
        bestWave = {
          dir: isBull ? 'BULL' : 'BEAR', a, b, c, dt, impP,
          retracePct: Math.round(retRatio * 100), liveRadius,
          cyclePhase: Math.abs(liveRadius - 1.0) <= 0.16 ? '1.0× Cycle Rim' : (Math.abs(liveRadius - 1.618) <= 0.18 ? '1.618× Golden Edge' : `${liveRadius}× Expansion`),
          proj: { p100: c.price + sign * impP, p1272: c.price + sign * impP * 1.272, p1618: c.price + sign * impP * 1.618 },
          score
        };
      }
    }
    return bestWave ? { wave: bestWave } : null;
  }

  // ==================== FULL HISTORICAL + CURRENT + FUTURISTIC ALL-CONCEPT ANALYZER ====================
  function analyzeFullChartDeeply(pane) {
    const allBars = pane.bars || [];
    if (allBars.length < 30) return null;

    const sym = pane.sym;
    const tfSec = Math.max(60, Number(pane.tf) || 300);
    const tfLbl = TF_NAMES[String(tfSec)] || `${Math.round(tfSec / 60)}m`;
    const span = pane.getCurrentCandleSpanSec ? pane.getCurrentCandleSpanSec() : tfSec;

    // Scan FULL deep historical window (up to 320 bars back across pichliya candles!)
    const deepStart = Math.max(0, allBars.length - 320);
    const bars = allBars.slice(deepStart);
    const n = bars.length;
    const last = bars[n - 1];
    const atr = Math.max(last.close * 0.0004, calcAtr(bars, 14));

    // 1) Multi-Timeframe Institutional Bias (2 HTFs + Current TF)
    const tfLadder = [60, 300, 900, 3600, 14400, 86400];
    const htf1Sec = tfLadder.find(x => x >= tfSec * 4) || (tfSec * 4);
    const htf2Sec = tfLadder.find(x => x >= htf1Sec * 4) || (htf1Sec * 4);
    const bHtf2 = resampleBars(allBars, htf2Sec);
    const bHtf1 = resampleBars(allBars, htf1Sec);
    const tHtf2 = evaluateTrendBias(bHtf2.length >= 8 ? bHtf2 : allBars);
    const tHtf1 = evaluateTrendBias(bHtf1.length >= 8 ? bHtf1 : allBars);
    const tCur = evaluateTrendBias(bars.slice(-Math.min(n, 90)));
    const mtfReadings = [
      { label: TF_NAMES[String(htf2Sec)] || `${Math.round(htf2Sec / 60)}m`, bias: tHtf2.bias },
      { label: TF_NAMES[String(htf1Sec)] || `${Math.round(htf1Sec / 60)}m`, bias: tHtf1.bias },
      { label: tfLbl, bias: tCur.bias }
    ];

    // 2) TRUE MULTI-LEVEL FRACTAL MARKET STRUCTURE across ENTIRE 320-bar history!
    const frac = extractMultiLevelFractals(bars, atr);
    const majorFractals = frac.majorFractals;
    const majorHighs = majorFractals.filter(f => f.kind === 'H');
    const majorLows = majorFractals.filter(f => f.kind === 'L');
    const externalBreaks = frac.externalBreaks; // FULL timeline past -> present breaks!
    const latestInternalShift = frac.latestInternalShift;

    // Macro Dealing Range (True Past Major High & Low controlling current price)
    let macroHi = bars[0], macroLo = bars[0];
    bars.forEach(b => { if (b.high > macroHi.high) macroHi = b; if (b.low < macroLo.low) macroLo = b; });
    const rangeSpan = Math.max(1e-6, macroHi.high - macroLo.low);
    const rangePct = Math.round(((last.close - macroLo.low) / rangeSpan) * 100);
    const zoneState = rangePct >= 58 ? `Premium (${rangePct}%)` : (rangePct <= 42 ? `Discount (${rangePct}%)` : `Equilibrium (${rangePct}%)`);

    // 3) FULL-HISTORY ORDER BLOCKS, ORIGIN DEMAND/SUPPLY & FLIPPED BREAKER BLOCKS (Past -> Present!)
    const allValidObs = [];
    const allBreakers = [];
    for (let i = 2; i < n - 2; i++) {
      const c = bars[i], nxt = bars[i + 1];
      const disp = Math.abs(nxt.close - nxt.open);
      if (disp < atr * 1.35) continue;
      const isHistorical = i < n - 65;

      if (c.close < c.open && nxt.close > nxt.open && nxt.close > c.high) {
        const ref = refineZoneBounds(c, 'BULL', atr);
        let brokenAt = -1, touched = false;
        for (let k = i + 2; k < n; k++) {
          if (bars[k].close < ref.bottom - atr * 0.2) { brokenAt = k; break; }
          if (k > i + 4 && bars[k].low <= ref.top && bars[k].close > ref.bottom) touched = true;
        }
        if (brokenAt === -1) {
          allValidObs.push({
            dir: 'BULL', isHistorical, touched, idx: i,
            label: isHistorical ? (touched ? 'Origin Demand' : 'Fresh Origin OB') : `${tfLbl} Bull OB`,
            top: ref.top, bottom: ref.bottom,
            t1: c.time, t2: isHistorical ? Math.min(last.time + span * 3, c.time + span * 95) : (last.time + span * 5),
            score: (disp / atr) + (isHistorical ? 1.5 : 2.2) + (touched ? 0 : 1.0)
          });
        } else if (brokenAt > i + 3 && last.close < ref.bottom && (n - brokenAt) <= 65) {
          allBreakers.push({
            dir: 'BEAR', idx: i, label: 'Bear Breaker',
            top: ref.top, bottom: ref.bottom,
            t1: c.time, t2: last.time + span * 4, score: disp / atr
          });
        }
      } else if (c.close > c.open && nxt.close < nxt.open && nxt.close < c.low) {
        const ref = refineZoneBounds(c, 'BEAR', atr);
        let brokenAt = -1, touched = false;
        for (let k = i + 2; k < n; k++) {
          if (bars[k].close > ref.top + atr * 0.2) { brokenAt = k; break; }
          if (k > i + 4 && bars[k].high >= ref.bottom && bars[k].close < ref.top) touched = true;
        }
        if (brokenAt === -1) {
          allValidObs.push({
            dir: 'BEAR', isHistorical, touched, idx: i,
            label: isHistorical ? (touched ? 'Origin Supply' : 'Fresh Origin OB') : `${tfLbl} Bear OB`,
            top: ref.top, bottom: ref.bottom,
            t1: c.time, t2: isHistorical ? Math.min(last.time + span * 3, c.time + span * 95) : (last.time + span * 5),
            score: (disp / atr) + (isHistorical ? 1.5 : 2.2) + (touched ? 0 : 1.0)
          });
        } else if (brokenAt > i + 3 && last.close > ref.top && (n - brokenAt) <= 65) {
          allBreakers.push({
            dir: 'BULL', idx: i, label: 'Bull Breaker',
            top: ref.top, bottom: ref.bottom,
            t1: c.time, t2: last.time + span * 4, score: disp / atr
          });
        }
      }
    }

    // Select clean mix of Historical Origin POIs + Current POIs (up to 4 total, spatial guard prevents any overlap!)
    const histPois = allValidObs.filter(o => o.isHistorical).sort((a, b) => b.score - a.score).slice(0, 2);
    const curPois = allValidObs.filter(o => !o.isHistorical).sort((a, b) => b.score - a.score).slice(0, 2);
    const selectedObs = [...histPois, ...curPois];
    const bestBreaker = allBreakers.sort((a, b) => b.score - a.score)[0] || null;

    // 4) UNFILLED FAIR VALUE GAPS (FVG / IMB) across full history (past unmitigated + recent!)
    const validFvgs = [];
    for (let i = 2; i < n - 1; i++) {
      const c0 = bars[i - 1], c1 = bars[i], c2 = bars[i + 1];
      if (c2.low > c0.high && (c2.low - c0.high) >= atr * 0.40 && (c2.low - c0.high) <= atr * 2.2) {
        if (!bars.slice(i + 2).some(k => k.low <= c0.high + (c2.low - c0.high) * 0.2)) {
          validFvgs.push({ dir: 'BULL', idx: i, label: 'Bull FVG', top: c2.low, bottom: c0.high, t1: c1.time, t2: Math.min(last.time + span * 4, c1.time + span * 55) });
        }
      } else if (c2.high < c0.low && (c0.low - c2.high) >= atr * 0.40 && (c0.low - c2.high) <= atr * 2.2) {
        if (!bars.slice(i + 2).some(k => k.high >= c0.low - (c0.low - c2.high) * 0.2)) {
          validFvgs.push({ dir: 'BEAR', idx: i, label: 'Bear FVG', top: c0.low, bottom: c2.high, t1: c1.time, t2: Math.min(last.time + span * 4, c1.time + span * 55) });
        }
      }
    }
    const selectedFvgs = validFvgs.slice(-3);

    // 5) FRACTAL INDUCEMENT (IDM) — Internal 3-bar fractal resting directly in front of active OB!
    const inducements = [];
    for (const ob of curPois) {
      if (ob.dir === 'BULL') {
        const idmF = frac.internalFractals.filter(f => f.kind === 'L' && f.idx > ob.idx + 1 && f.price > ob.top && f.price < last.close).slice(-1)[0];
        if (idmF) inducements.push({ label: 'IDM', dir: 'BULL', price: idmF.price, t1: idmF.time, t2: last.time + span * 2 });
      } else {
        const idmF = frac.internalFractals.filter(f => f.kind === 'H' && f.idx > ob.idx + 1 && f.price < ob.bottom && f.price > last.close).slice(-1)[0];
        if (idmF) inducements.push({ label: 'IDM', dir: 'BEAR', price: idmF.price, t1: idmF.time, t2: last.time + span * 2 });
      }
    }

    // 6) FRACTAL LIQUIDITY POOLS (EQH / EQL) & FRACTAL SWEEPS across history!
    const equalPools = [];
    const eqTol = atr * 0.25;
    for (let i = 0; i < majorHighs.length - 1; i++) {
      for (let j = i + 1; j < majorHighs.length; j++) {
        if (Math.abs(majorHighs[i].price - majorHighs[j].price) <= eqTol) {
          const lvl = Math.max(majorHighs[i].price, majorHighs[j].price);
          if (!bars.slice(majorHighs[j].idx + 1).some(b => b.high > lvl + atr * 0.14)) {
            equalPools.push({ label: 'EQH', dir: 'BEAR', price: lvl, t1: majorHighs[i].time, t2: last.time + span * 3 });
            break;
          }
        }
      }
    }
    for (let i = 0; i < majorLows.length - 1; i++) {
      for (let j = i + 1; j < majorLows.length; j++) {
        if (Math.abs(majorLows[i].price - majorLows[j].price) <= eqTol) {
          const lvl = Math.min(majorLows[i].price, majorLows[j].price);
          if (!bars.slice(majorLows[j].idx + 1).some(b => b.low < lvl - atr * 0.14)) {
            equalPools.push({ label: 'EQL', dir: 'BULL', price: lvl, t1: majorLows[i].time, t2: last.time + span * 3 });
            break;
          }
        }
      }
    }

    const sweeps = [];
    for (let i = 5; i < n; i++) {
      const b = bars[i];
      for (const ph of majorHighs.filter(h => h.idx < i - 2).slice(-2)) {
        if (b.high > ph.price + atr * 0.10 && b.close < ph.price) {
          sweeps.push({ label: 'BSL Sweep', dir: 'BEAR', price: b.high, time: b.time, idx: i });
          break;
        }
      }
      for (const pl of majorLows.filter(l => l.idx < i - 2).slice(-2)) {
        if (b.low < pl.price - atr * 0.10 && b.close > pl.price) {
          sweeps.push({ label: 'SSL Sweep', dir: 'BULL', price: b.low, time: b.time, idx: i });
          break;
        }
      }
    }
    const selectedSweeps = sweeps.slice(-2);
    const latestSweep = sweeps.filter(s => s.idx >= n - 24).slice(-1)[0] || null;

    // 7) MULTI-TOUCH KEY HORIZONTAL S/R, CLASSIC PATTERNS, TRENDLINE, FIB, CYCLES & VOLUME PROFILE!
    const srClusters = [];
    majorFractals.forEach(f => {
      const m = srClusters.find(c => Math.abs(c.price - f.price) <= atr * 0.34);
      if (m) { m.price = (m.price * m.touches + f.price) / (m.touches + 1); m.touches++; if (f.time < m.t1) m.t1 = f.time; }
      else srClusters.push({ price: f.price, touches: 1, t1: f.time });
    });
    const validSR = srClusters.filter(c => c.touches >= 3).sort((a, b) => b.touches - a.touches).slice(0, 2)
      .map(c => ({ label: c.price > last.close ? `Key Res (${c.touches}×)` : `Key Sup (${c.touches}×)`, dir: c.price > last.close ? 'BEAR' : 'BULL', price: c.price, t1: c.t1, t2: last.time + span * 3 }));

    const classicPatterns = detectClassicPatterns(bars, majorHighs, majorLows, atr, span);
    const primaryPattern = classicPatterns[0] || null;

    let validTrendline = null;
    if (!primaryPattern || (primaryPattern.type !== 'CHANNEL' && primaryPattern.type !== 'TRIANGLE_WEDGE')) {
      const sTL = findValidTrendline(bars, majorLows, true, atr);
      const rTL = findValidTrendline(bars, majorHighs, false, atr);
      validTrendline = (sTL && rTL) ? (sTL.score >= rTL.score ? sTL : rTL) : (sTL || rTL);
    }

    let validFib = null;
    const lastH = majorHighs[majorHighs.length - 1], lastL = majorLows[majorLows.length - 1];
    if (lastH && lastL && Math.abs(lastH.price - lastL.price) >= atr * 3.0) {
      const isBullImp = lastH.idx > lastL.idx;
      const p1 = isBullImp ? lastL.price : lastH.price, t1 = isBullImp ? lastL.time : lastH.time;
      const p2 = isBullImp ? lastH.price : lastL.price, t2 = isBullImp ? lastH.time : lastL.time;
      const ret = isBullImp ? (p2 - last.close) / (p2 - p1) : (last.close - p2) / (p1 - p2);
      if (ret >= 0.24 && ret <= 0.87) {
        validFib = { dir: isBullImp ? 'BULL' : 'BEAR', t1, p1, t2, p2, retracePct: Math.round(ret * 100), ote618: p2 + (p1 - p2) * 0.618 };
      }
    }

    const validGeoCycle = detectGeometricCycles(bars, majorFractals, atr, span);
    const validVp = detectRealVolumeProfile(bars, 28);

    // 8) FULL-CONCEPT LOGICAL CONFLUENCE SCORE
    let bullVotes = 0, bearVotes = 0;
    if (tHtf2.bias === 'BULL') bullVotes += 2; else if (tHtf2.bias === 'BEAR') bearVotes += 2;
    if (tHtf1.bias === 'BULL') bullVotes += 1.5; else if (tHtf1.bias === 'BEAR') bearVotes += 1.5;
    if (tCur.bias === 'BULL') bullVotes += 1; else if (tCur.bias === 'BEAR') bearVotes += 1;
    const latestExtBreak = externalBreaks[externalBreaks.length - 1] || null;
    if (latestExtBreak) {
      const w = latestExtBreak.label === 'CHoCH' ? 2.5 : 1.5;
      if (latestExtBreak.dir === 'BULL') bullVotes += w; else bearVotes += w;
    }
    if (latestInternalShift) {
      if (latestInternalShift.dir === 'BULL') bullVotes += 0.8; else bearVotes += 0.8;
    }
    if (primaryPattern?.dir === 'BULL') bullVotes += 2; else if (primaryPattern?.dir === 'BEAR') bearVotes += 2;
    if (latestSweep?.dir === 'BULL') bullVotes += 1.5; else if (latestSweep?.dir === 'BEAR') bearVotes += 1.5;
    if (validGeoCycle?.wave?.dir === 'BULL') bullVotes += 1; else if (validGeoCycle?.wave?.dir === 'BEAR') bearVotes += 1;
    if (rangePct <= 38) bullVotes += 1; else if (rangePct >= 62) bearVotes += 1;

    const biasDiff = Math.abs(bullVotes - bearVotes);
    const isRangeLocked = Boolean(primaryPattern?.type === 'RANGE_BOX' && biasDiff < 2.2);
    let masterBias = 'NEUTRAL', regime = 'Equilibrium / Compression';
    if (!isRangeLocked && bullVotes > bearVotes + 1.1) {
      masterBias = 'BULL';
      regime = latestExtBreak?.label === 'CHoCH' ? 'Bullish Fractal Reversal' : 'Bullish Fractal Orderflow';
    } else if (!isRangeLocked && bearVotes > bullVotes + 1.1) {
      masterBias = 'BEAR';
      regime = latestExtBreak?.label === 'CHoCH' ? 'Bearish Fractal Reversal' : 'Bearish Fractal Orderflow';
    } else if (primaryPattern) {
      regime = primaryPattern.name;
    }

    const detectedTags = [
      `${majorFractals.length} Fractals`,
      externalBreaks.length ? `${externalBreaks.length}× BOS/CHoCH` : '',
      latestInternalShift ? latestInternalShift.label : '',
      primaryPattern ? primaryPattern.name : '',
      selectedObs.length ? `${selectedObs.length}× OB/POI` : '',
      bestBreaker ? bestBreaker.label : '',
      selectedFvgs.length ? `${selectedFvgs.length}× FVG` : '',
      inducements.length ? 'Fractal IDM' : '',
      latestSweep ? latestSweep.label : '',
      equalPools.length ? equalPools[0].label : '',
      validTrendline ? validTrendline.label : '',
      validFib ? `Fib ${validFib.retracePct}%` : '',
      validGeoCycle?.wave ? `Cycle ${validGeoCycle.wave.liveRadius}×` : '',
      validVp ? 'Volume Profile' : ''
    ].filter(Boolean);

    // 9) FUTURISTIC ROADMAP + TRADE PLAN (OR HONEST WAIT)
    let plan = null;
    if (masterBias !== 'NEUTRAL') {
      const isBull = masterBias === 'BULL';
      const alignedPoi = [...selectedObs, bestBreaker, ...selectedFvgs]
        .filter(z => z && z.dir === masterBias)
        .find(z => Math.abs((isBull ? z.top : z.bottom) - last.close) <= atr * 5.2) || null;

      let entryPx = last.close;
      let poiLabel = 'fractal pullback equilibrium';
      if (alignedPoi) {
        entryPx = isBull ? alignedPoi.top : alignedPoi.bottom;
        poiLabel = `${alignedPoi.label} (${fmtPx(alignedPoi.bottom, sym)}–${fmtPx(alignedPoi.top, sym)})`;
      } else if (validFib && validFib.dir === masterBias && Math.abs(validFib.ote618 - last.close) <= atr * 3.5) {
        entryPx = validFib.ote618;
        poiLabel = `0.618 Fractal OTE (${fmtPx(validFib.ote618, sym)})`;
      }

      const slPad = alignedPoi
        ? Math.max(atr * 1.15, Math.abs(entryPx - (isBull ? alignedPoi.bottom : alignedPoi.top)) + atr * 0.45)
        : atr * 1.45;
      const slPx = isBull ? (entryPx - slPad) : (entryPx + slPad);
      const riskDist = Math.max(1e-6, Math.abs(entryPx - slPx));

      const geoW = (validGeoCycle?.wave && validGeoCycle.wave.dir === masterBias) ? validGeoCycle.wave : null;
      const pickTp = (cand, fb) => {
        if (cand == null || !isFinite(cand)) return fb;
        const g = isBull ? (cand - entryPx) : (entryPx - cand);
        return (g >= riskDist * 1.3 && g <= riskDist * 5.5) ? cand : fb;
      };
      const tp1Px = pickTp(geoW?.proj?.p100, isBull ? (entryPx + riskDist * 1.5) : (entryPx - riskDist * 1.5));
      const tp2Px = pickTp(geoW?.proj?.p1272, isBull ? (entryPx + riskDist * 2.5) : (entryPx - riskDist * 2.5));
      const tp3Px = pickTp(geoW?.proj?.p1618, isBull ? (entryPx + riskDist * 3.5) : (entryPx - riskDist * 3.5));

      const confScore = Math.min(97, Math.round(54 + biasDiff * 6.5 + (alignedPoi ? 10 : 0) + (latestSweep?.dir === masterBias ? 7 : 0) + (primaryPattern?.dir === masterBias ? 7 : 0) + (geoW ? 5 : 0)));
      const grade = confScore >= 85 ? 'A+' : (confScore >= 74 ? 'A' : 'B+');
      const riskCalc = typeof window.NoxRiskCalc === 'function'
        ? window.NoxRiskCalc(sym, entryPx, slPx, tp2Px)
        : { lot: 0.10, riskPct: 1.0, riskUsd: 100, rewardUsd: 250 };
      const isLimit = isBull ? (entryPx < last.close - atr * 0.15) : (entryPx > last.close + atr * 0.15);

      const pastOrig = histPois.find(o => o.dir === masterBias);
      const pastCause = isBull
        ? `Across the past ${n} candles, 5-bar fractal structure built ${externalBreaks.filter(b => b.dir === 'BULL').length} bullish break(s) from the macro low at ${fmtPx(macroLo.low, sym)}${pastOrig ? `, anchored by ${pastOrig.label} (${fmtPx(pastOrig.bottom, sym)}–${fmtPx(pastOrig.top, sym)})` : ''}.`
        : `Across the past ${n} candles, 5-bar fractal structure printed ${externalBreaks.filter(b => b.dir === 'BEAR').length} bearish break(s) off the macro high at ${fmtPx(macroHi.high, sym)}${pastOrig ? `, capped by ${pastOrig.label} (${fmtPx(pastOrig.bottom, sym)}–${fmtPx(pastOrig.top, sym)})` : ''}.`;

      const presentLogic = `Price sits in ${zoneState}${latestInternalShift ? ` with an internal 3-bar fractal ${latestInternalShift.label} (${fmtPx(latestInternalShift.price, sym)})` : ''}${inducements.length ? ` and fractal IDM sitting at ${fmtPx(inducements[0].price, sym)}` : ''}${primaryPattern ? `, forming a ${primaryPattern.name}` : ''}${geoW ? ` at ${geoW.cyclePhase}` : ''}.`;

      const futureRoadmap = isBull
        ? `Expect liquidity collection/dip into ${poiLabel} before expanding toward TP1 ${fmtPx(tp1Px, sym)}, TP2 ${fmtPx(tp2Px, sym)}, and extension TP3 ${fmtPx(tp3Px, sym)}. A clean close below ${fmtPx(slPx, sym)} invalidates the bullish fractal sequence.`
        : `Expect a retracement into ${poiLabel} before sellers expand toward TP1 ${fmtPx(tp1Px, sym)}, TP2 ${fmtPx(tp2Px, sym)}, and extension TP3 ${fmtPx(tp3Px, sym)}. A clean close above ${fmtPx(slPx, sym)} invalidates the bearish fractal sequence.`;

      plan = {
        actionable: true, side: isBull ? 'BUY' : 'SELL', orderType: isLimit ? 'LIMIT' : 'MARKET',
        entry: entryPx, sl: slPx, tp1: tp1Px, tp2: tp2Px, tp3: tp3Px,
        grade, confScore, lot: riskCalc.lot, riskPct: riskCalc.riskPct,
        riskUsd: riskCalc.riskUsd, rewardUsd: riskCalc.rewardUsd,
        poiLabel, pastCause, presentLogic, futureRoadmap
      };
    } else {
      const watchHigh = primaryPattern?.top || macroHi.high;
      const watchLow = primaryPattern?.bottom || macroLo.low;
      plan = {
        actionable: false, side: 'WAIT', grade: 'WAIT', watchHigh, watchLow,
        pastCause: `Historical fractal swings boxed price between ${fmtPx(macroLo.low, sym)} and ${fmtPx(macroHi.high, sym)}.`,
        presentLogic: `Sitting in ${zoneState} with mixed HTF/LTF fractal signals — no clean directional edge yet.`,
        futureRoadmap: `Wait for a confirmed fractal close above ${fmtPx(watchHigh, sym)} for longs or below ${fmtPx(watchLow, sym)} for shorts.`
      };
    }

    return {
      sym, tfSec, tfLbl, span, last, atr, barsCount: n,
      mtfReadings, regime, masterBias, zoneState,
      majorFractals, externalBreaks, latestInternalShift,
      selectedObs, bestBreaker, selectedFvgs, inducements,
      equalPools: equalPools.slice(-2), selectedSweeps,
      validSR, primaryPattern, validTrendline, validFib, validGeoCycle, validVp,
      detectedTags, plan
    };
  }

  // ==================== 60FPS ANIMATED CURSOR + INSTANT PAST-CANDLE ANCHORING ====================
  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function animateDuration(ms, token, onFrame) {
    return new Promise((resolve) => {
      if (token !== activeRunToken) return resolve(false);
      if (isSkipRequested || ms <= 0) { onFrame(1); return resolve(true); }
      const t0 = performance.now();
      function step(now) {
        if (token !== activeRunToken) return resolve(false);
        if (isSkipRequested) { onFrame(1); return resolve(true); }
        const raw = Math.min(1, (now - t0) / ms);
        onFrame(easeInOutCubic(raw));
        if (raw >= 1) return resolve(true);
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }

  function isTimeVisibleOnScreen(pane, t1, t2) {
    const plot = pane.getPlotBounds();
    const a = pane.anchorToScreen({ time: t1, price: pane.bars?.[pane.bars.length - 1]?.close || 1, baseTf: String(pane.tf || '300') });
    const b = pane.anchorToScreen({ time: t2 ?? t1, price: pane.bars?.[pane.bars.length - 1]?.close || 1, baseTf: String(pane.tf || '300') });
    if (a.x == null && b.x == null) return false;
    const maxX = Math.max(a.x ?? -9999, b.x ?? -9999);
    const minX = Math.min(a.x ?? 9999, b.x ?? 9999);
    return maxX >= 8 && minX <= plot.right - 8;
  }

  function toScreenPt(pane, time, price) {
    const pt = pane.anchorToScreen({ time, price, baseTf: String(pane.tf || '300') });
    const plot = pane.getPlotBounds();
    const x = (pt.x != null && isFinite(pt.x)) ? Math.max(10, Math.min(plot.right - 10, pt.x)) : plot.right * 0.5;
    const y = (pt.y != null && isFinite(pt.y)) ? Math.max(12, Math.min(plot.bottom - 12, pt.y)) : plot.bottom * 0.5;
    return { x, y };
  }

  async function glideCursor(pane, targetX, targetY, label, durationMs, token, opts = {}) {
    const st = pane.aiCursorState;
    if (!st || token !== activeRunToken) return false;
    const startX = st.x, startY = st.y;
    const dist = Math.hypot(targetX - startX, targetY - startY);
    const adaptiveMs = Math.max(100, Math.min(durationMs, 115 + dist * 0.70));
    const arcLift = Math.min(20, dist * 0.08) * (targetX >= startX ? -1 : 1);
    const midX = (startX + targetX) / 2, midY = (startY + targetY) / 2 + arcLift;

    st.label = label || st.label;
    st.showCrosshair = Boolean(opts.showCrosshair);
    st.dragging = Boolean(opts.dragging);

    return animateDuration(adaptiveMs, token, (e) => {
      const omt = 1 - e;
      st.x = omt * omt * startX + 2 * omt * e * midX + e * e * targetX;
      st.y = omt * omt * startY + 2 * omt * e * midY + e * e * targetY;
      pane._renderOverlay();
    });
  }

  async function clickPulseAtCursor(pane, token) {
    const st = pane.aiCursorState;
    if (!st || token !== activeRunToken) return false;
    st.clicking = true;
    await animateDuration(95, token, (e) => { st.clickPulse = 1 - e; pane._renderOverlay(); });
    st.clicking = false; st.clickPulse = 0;
    pane._renderOverlay();
    return token === activeRunToken;
  }

  function makeAiDrawingBase(pane, spec) {
    return Object.assign({
      id: 'ai_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      aiGenerated: true,
      zoneAlert: false,
      baseTf: String(pane.tf || '300'),
      visibleAllTfs: true,
      locked: false,
      width: 1.1,
      fontSize: 8.5,
      fillEnabled: true
    }, spec);
  }

  // Draws live with cursor if visible on screen; anchors immediately onto exact past candle if off-screen left!
  async function drawAdaptive2Pt(pane, spec, label, token, dragMs = 340) {
    if (token !== activeRunToken) return false;
    if (!isTimeVisibleOnScreen(pane, spec.t1, spec.t2)) {
      pane.drawings.push(makeAiDrawingBase(pane, spec));
      return true;
    }
    const p1Px = toScreenPt(pane, spec.t1, spec.p1);
    if (!(await glideCursor(pane, p1Px.x, p1Px.y, label, 240, token, { showCrosshair: true }))) return false;
    await clickPulseAtCursor(pane, token);

    const liveObj = makeAiDrawingBase(pane, Object.assign({}, spec, { t2: spec.t1, p2: spec.p1, aiAnimating: true }));
    pane.drawings.push(liveObj);

    const st = pane.aiCursorState;
    st.dragging = true;
    const ok = await animateDuration(dragMs, token, (e) => {
      liveObj.t2 = Math.round(spec.t1 + (spec.t2 - spec.t1) * e);
      liveObj.p2 = spec.p1 + (spec.p2 - spec.p1) * e;
      const curPx = toScreenPt(pane, liveObj.t2, liveObj.p2);
      st.x = curPx.x; st.y = curPx.y; st.handles = [p1Px, curPx];
      pane._renderOverlay();
    });
    if (!ok) return false;
    liveObj.t2 = spec.t2; liveObj.p2 = spec.p2; liveObj.aiAnimating = false;
    st.dragging = false; st.handles = [];
    await clickPulseAtCursor(pane, token);
    pane._renderOverlay();
    return true;
  }

  async function drawAdaptiveStamp(pane, spec, label, token) {
    if (token !== activeRunToken) return false;
    if (!isTimeVisibleOnScreen(pane, spec.t1, spec.t1)) {
      pane.drawings.push(makeAiDrawingBase(pane, spec));
      return true;
    }
    const pPx = toScreenPt(pane, spec.t1, spec.p1);
    if (!(await glideCursor(pane, pPx.x, pPx.y, label, 150, token))) return false;
    pane.aiCursorState.handles = [pPx];
    await clickPulseAtCursor(pane, token);
    pane.drawings.push(makeAiDrawingBase(pane, spec));
    pane.aiCursorState.handles = [];
    pane._renderOverlay();
    return true;
  }

  async function drawAdaptiveTradeBox(pane, spec, label, token) {
    if (token !== activeRunToken) return false;
    const p1Px = toScreenPt(pane, spec.t1, spec.p1);
    if (!(await glideCursor(pane, p1Px.x, p1Px.y, label, 280, token, { showCrosshair: true }))) return false;
    await clickPulseAtCursor(pane, token);

    const liveObj = makeAiDrawingBase(pane, Object.assign({}, spec, { t2: spec.t1, p2: spec.p1, p3: spec.p1 }));
    pane.drawings.push(liveObj);

    const st = pane.aiCursorState;
    st.dragging = true;
    const ok = await animateDuration(450, token, (e) => {
      liveObj.t2 = Math.round(spec.t1 + (spec.t2 - spec.t1) * e);
      liveObj.p2 = spec.p1 + (spec.p2 - spec.p1) * e;
      liveObj.p3 = spec.p1 + (spec.p3 - spec.p1) * e;
      const tpPx = toScreenPt(pane, liveObj.t2, liveObj.p2);
      const slPx = toScreenPt(pane, liveObj.t2, liveObj.p3);
      st.x = tpPx.x; st.y = tpPx.y; st.handles = [p1Px, tpPx, slPx];
      pane._renderOverlay();
    });
    if (!ok) return false;
    liveObj.t2 = spec.t2; liveObj.p2 = spec.p2; liveObj.p3 = spec.p3;
    st.dragging = false; st.handles = [];
    await clickPulseAtCursor(pane, token);
    pane._renderOverlay();
    return true;
  }

  function clearAiDrawingsOnly(pane) {
    if (!pane || !Array.isArray(pane.drawings)) return 0;
    const before = pane.drawings.length;
    pane.drawings = pane.drawings.filter(d => !d.aiGenerated);
    const removed = before - pane.drawings.length;
    pane.saveDrawings();
    pane._renderOverlay();
    return removed;
  }

  function speakShort(text) {
    if (!voiceEnabled || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-IN'; u.rate = 1.05;
      window.speechSynthesis.speak(u);
    } catch (_) {}
  }

  async function askOptionalGeminiNarrative(promptText, a) {
    const key = (localStorage.getItem(GEMINI_KEY_STORAGE) || '').trim();
    if (!key) return null;
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `You are a senior institutional fractal & SMC analyst. Write 3 crisp non-robotic sentences (Past Fractal Origin -> Current Multi-Concept Logic -> Futuristic Roadmap & Invalidation) using ONLY these verified chart numbers.\nDATA: ${a.sym} (${a.tfLbl}), Scanned=${a.barsCount} candles, Regime=${a.regime}, Range=${a.zoneState}, Concepts=${a.detectedTags.join(', ')}, Plan=${a.plan.actionable ? `${a.plan.side} @ ${fmtPx(a.plan.entry, a.sym)} SL ${fmtPx(a.plan.sl, a.sym)} TP2 ${fmtPx(a.plan.tp2, a.sym)}` : 'WAIT'}.\nUSER: ${promptText || 'Full deep analysis'}` }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 210 }
        })
      });
      if (!res.ok) return null;
      const j = await res.json();
      return j?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
    } catch (_) { return null; }
  }

  // ==================== PLAN HUD & TRADE CARD ====================
  function ensurePlanHud() {
    let hud = document.getElementById('noxAiPlanHud');
    if (hud) return hud;
    hud = document.createElement('div');
    hud.id = 'noxAiPlanHud';
    hud.className = 'nox-plan-hud hidden';
    hud.innerHTML = `
      <div class="nph-head">
        <div style="display:flex;align-items:center;gap:6px;">
          <span class="nph-dot"></span>
          <strong id="nphTitle">Fractal Scan...</strong>
        </div>
        <div style="display:flex;align-items:center;gap:4px;">
          <button type="button" class="nph-mini-btn" id="nphSkipBtn">Skip</button>
          <button type="button" class="nph-mini-btn danger" id="nphStopBtn">Stop</button>
        </div>
      </div>
      <div class="nph-mtf" id="nphMtfStrip"></div>
      <div class="nph-steps">
        <div class="nph-step" data-step="1"><span class="nph-ico">○</span><span>Map 3-bar &amp; 5-bar fractals across full history</span></div>
        <div class="nph-step" data-step="2"><span class="nph-ico">○</span><span>Draw past + current valid concepts (zero overlap)</span></div>
        <div class="nph-step" data-step="3"><span class="nph-ico">○</span><span>Project futuristic roadmap &amp; position plan</span></div>
      </div>
    `;
    document.getElementById('chartStage')?.appendChild(hud);
    hud.querySelector('#nphSkipBtn')?.addEventListener('click', () => { isSkipRequested = true; });
    hud.querySelector('#nphStopBtn')?.addEventListener('click', () => stopActiveAnalysis());
    return hud;
  }

  function updatePlanStep(stepNum, state) {
    const hud = ensurePlanHud();
    const row = hud.querySelector(`.nph-step[data-step="${stepNum}"]`);
    if (!row) return;
    row.classList.remove('active', 'done');
    const ico = row.querySelector('.nph-ico');
    if (state === 'active') { row.classList.add('active'); if (ico) ico.textContent = '◔'; }
    else if (state === 'done') { row.classList.add('done'); if (ico) ico.textContent = '✓'; }
    else if (ico) ico.textContent = '○';
  }

  function stopActiveAnalysis() {
    activeRunToken++;
    isRunning = false;
    isSkipRequested = false;
    const p = getPane();
    if (p) { p.aiCursorState = null; p._renderOverlay(); }
    document.getElementById('noxAiPlanHud')?.classList.add('hidden');
    try { window.speechSynthesis?.cancel?.(); } catch (_) {}
  }

  function openTradePlanCard(a, geminiOverride = null) {
    if (!a || !a.plan) return;
    const pl = a.plan;
    const sym = a.sym;
    const isWait = !pl.actionable;
    const isBuy = pl.side === 'BUY';
    const tagsHtml = (a.detectedTags || []).slice(0, 8).map(t => `<span class="nph-tf-chip">${t}</span>`).join('');

    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop open';
    wrap.style.zIndex = '9780';
    wrap.innerHTML = `<div class="modal-card nox-signal-card" style="max-width:400px;width:93%;max-height:85vh;display:flex;flex-direction:column;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <strong style="font-size:15.5px;">${sym} · ${a.tfLbl}</strong>
          <div style="font-size:11px;color:var(--text-muted);">${a.regime} · ${a.zoneState} (${a.barsCount} bars)</div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;">
          <span class="nsc-side-pill ${isWait ? 'wait' : (isBuy ? 'buy' : 'sell')}">${pl.side}</span>
          <button type="button" class="tv-top-icon" id="closeNscBtn" style="width:28px;height:28px;">✕</button>
        </div>
      </div>

      ${tagsHtml ? `<div class="nph-mtf" style="margin-bottom:10px;">${tagsHtml}</div>` : ''}

      <div style="overflow-y:auto;flex:1;padding-right:2px;">
        ${isWait ? `
          <div class="nsc-grid-2">
            <div class="nsc-box"><span>BULL BREAKOUT</span><strong class="num">${fmtPx(pl.watchHigh, sym)}</strong></div>
            <div class="nsc-box"><span>BEAR BREAKDOWN</span><strong class="num">${fmtPx(pl.watchLow, sym)}</strong></div>
          </div>
        ` : `
          <div class="nsc-grid-2">
            <div class="nsc-box"><span>ENTRY (${pl.orderType})</span><strong class="num">${fmtPx(pl.entry, sym)}</strong></div>
            <div class="nsc-box"><span>INVALIDATION / SL</span><strong class="num">${fmtPx(pl.sl, sym)}</strong></div>
          </div>
          <div class="nsc-grid-3">
            <div class="nsc-box"><span>TP1</span><strong class="num">${fmtPx(pl.tp1, sym)}</strong></div>
            <div class="nsc-box"><span>TP2</span><strong class="num">${fmtPx(pl.tp2, sym)}</strong></div>
            <div class="nsc-box"><span>TP3</span><strong class="num">${fmtPx(pl.tp3, sym)}</strong></div>
          </div>
          <div class="nsc-meta-row"><span>Grade &amp; Auto Lot (${pl.riskPct}%)</span><strong class="num">${pl.grade} · ${pl.lot.toFixed(2)}L (-$${pl.riskUsd.toFixed(0)})</strong></div>
        `}

        ${geminiOverride ? `<div class="nsc-explain">${geminiOverride}</div>` : `
          <div class="nsc-explain">
            <div style="margin-bottom:6px;"><strong>1. Past Fractal Origin:</strong> ${pl.pastCause}</div>
            <div style="margin-bottom:6px;"><strong>2. Multi-Concept Logic:</strong> ${pl.presentLogic}</div>
            <div><strong>3. Futuristic Roadmap:</strong> ${pl.futureRoadmap}</div>
          </div>
        `}
      </div>

      <div style="display:flex;gap:8px;margin-top:12px;">
        <button type="button" id="nscClearAiBtn" class="soft-pill-action" style="margin-top:0;flex:0.75;height:38px;font-size:12px;">Clear AI</button>
        ${isWait
          ? `<button type="button" id="nscOkBtn" class="soft-pill-action primary" style="margin-top:0;flex:1.45;height:38px;font-size:12.5px;">Watch Levels</button>`
          : `<button type="button" id="nscPlaceOrderBtn" class="soft-pill-action primary" style="margin-top:0;flex:1.45;height:38px;font-size:12.5px;">Place ${pl.side} Order</button>`
        }
      </div>
    </div>`;

    wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
    document.body.appendChild(wrap);
    wrap.querySelector('#closeNscBtn')?.addEventListener('click', () => wrap.remove());
    wrap.querySelector('#nscOkBtn')?.addEventListener('click', () => wrap.remove());
    wrap.querySelector('#nscClearAiBtn')?.addEventListener('click', () => {
      const cnt = clearAiDrawingsOnly(getPane());
      wrap.remove();
      toast(`Cleared ${cnt} AI drawings`);
    });
    wrap.querySelector('#nscPlaceOrderBtn')?.addEventListener('click', async () => {
      wrap.remove();
      if (window.NoxPaperTrade?.placeOrder) {
        const res = await window.NoxPaperTrade.placeOrder({
          symbol: sym, side: pl.side, orderType: pl.orderType, lot: pl.lot,
          entry: pl.entry, sl: pl.sl, tp: pl.tp2, drawBox: false,
          note: `Nox AI ${pl.grade} (${pl.poiLabel})`
        });
        if (res?.ok) {
          toast(`${pl.side} ${pl.orderType} ${pl.lot.toFixed(2)}L placed @ ${fmtPx(pl.entry, sym)}`);
          window.TVUI?.renderTradingView?.();
          window.TVUI?.updateMT5StatusBadges?.();
        } else {
          toast(res?.error || 'Order blocked');
        }
      }
    });
  }

  // ==================== FULL-HISTORY + ALL-CONCEPTS CURSOR ORCHESTRATOR ====================
  async function runCursorAnalysis(mode = 'auto', userPrompt = '') {
    const pane = getPane();
    if (!pane || !pane.bars || pane.bars.length < 30) {
      toast('Chart candles loading — wait a second and try again');
      return;
    }

    stopActiveAnalysis();
    const token = ++activeRunToken;
    isRunning = true;
    isSkipRequested = false;

    clearAiDrawingsOnly(pane);
    try {
      const ts = pane.chart?.timeScale?.();
      if (ts) {
        const curOff = Number(ts.options?.()?.rightOffset || 0);
        if (curOff < 20) ts.applyOptions({ rightOffset: 24 });
        ts.scrollToRealTime();
      }
    } catch (_) {}

    const hud = ensurePlanHud();
    hud.classList.remove('hidden');
    [1, 2, 3].forEach(n => updatePlanStep(n, 'idle'));

    const titleEl = hud.querySelector('#nphTitle');
    const mtfStrip = hud.querySelector('#nphMtfStrip');
    if (titleEl) titleEl.textContent = `Deep Fractal Scan (${pane.sym})...`;
    if (mtfStrip) mtfStrip.innerHTML = '';

    // ---- STEP 1: DEEP FULL-CONCEPT FRACTAL ANALYSIS ----
    updatePlanStep(1, 'active');
    const a = analyzeFullChartDeeply(pane);
    if (!a || token !== activeRunToken) { stopActiveAnalysis(); return; }
    lastAnalysisResult = a;

    const plot = pane.getPlotBounds();
    pane.aiCursorState = {
      visible: true, x: plot.right * 0.16, y: plot.bottom * 0.25,
      label: 'Fractal Scan', showCrosshair: false, dragging: false, clicking: false, clickPulse: 0, handles: []
    };
    pane._renderOverlay();
    await animateDuration(240, token, () => {});
    if (token !== activeRunToken) return;

    if (titleEl) titleEl.textContent = `${a.sym} · ${a.regime}`;
    if (mtfStrip) {
      mtfStrip.innerHTML = a.mtfReadings.map(r => {
        const arrow = r.bias === 'BULL' ? '▲' : (r.bias === 'BEAR' ? '▼' : '•');
        return `<span class="nph-tf-chip">${r.label} ${arrow}</span>`;
      }).join('') + `<span class="nph-tf-cnt">${a.zoneState}</span>`;
    }
    updatePlanStep(1, 'done');

    // ---- STEP 2: DRAW ALL VALID CONCEPTS ACROSS PAST ("PICHLIYA CANDLES") -> PRESENT ----
    updatePlanStep(2, 'active');
    const guard = createBarPriceGuard(a.span, a.atr);
    const isLight = window.TVStore?.theme === 'light';

    // Clean Monochrome Institutional Palette for structure/zones (Long/Short box uses user's EXACT saved colors!)
    const inkStrong  = isLight ? '#131722' : '#E5E7EB';
    const inkMid     = isLight ? '#4B5563' : '#9CA3AF';
    const lineMain   = isLight ? 'rgba(19, 23, 34, 0.54)' : 'rgba(229, 231, 235, 0.52)';
    const lineSubtle = isLight ? 'rgba(19, 23, 34, 0.34)' : 'rgba(229, 231, 235, 0.32)';
    const zoneBorder = isLight ? 'rgba(19, 23, 34, 0.36)' : 'rgba(229, 231, 235, 0.34)';
    const zoneFillA  = isLight ? 'rgba(19, 23, 34, 0.055)' : 'rgba(255, 255, 255, 0.06)';
    const zoneFillB  = isLight ? 'rgba(19, 23, 34, 0.030)' : 'rgba(255, 255, 255, 0.035)';

    const isPlaybook = mode === 'playbook';
    const pb = isPlaybook ? loadPlaybook() : null;
    const pr = pb?.rules || {};
    const wantFull = mode === 'auto';
    const allowObs = isPlaybook ? !!pr.obs : (wantFull || mode === 'smc' || mode === 'cycles');
    const allowFvgs = isPlaybook ? !!pr.fvgs : (wantFull || mode === 'smc' || mode === 'cycles');
    const allowBreaks = isPlaybook ? !!pr.breaks : (wantFull || mode === 'smc' || mode === 'cycles');
    const allowIdm = isPlaybook ? !!pr.idm : (wantFull || mode === 'smc' || mode === 'cycles');
    const allowLiq = isPlaybook ? !!pr.liq : (wantFull || mode === 'smc' || mode === 'cycles');
    const allowFractals = isPlaybook ? !!pr.fractals : (wantFull || mode === 'smc' || mode === 'cycles');
    const allowPatterns = isPlaybook ? !!pr.patterns : (wantFull || mode === 'patterns');
    const allowSrTl = isPlaybook ? !!pr.srTl : (wantFull || mode === 'patterns');
    const allowFib = isPlaybook ? !!pr.fib : (wantFull || mode === 'patterns');
    const allowCycles = isPlaybook ? !!pr.cycles : (wantFull || mode === 'cycles');
    const allowVp = isPlaybook ? !!pr.vp : wantFull;
    const allowTrade = isPlaybook ? (pr.trade !== false) : (wantFull || mode === 'smc' || mode === 'trade' || mode === 'cycles');

    // 2A) PAST ORIGIN & CURRENT ORDER BLOCKS + BREAKER + FVGs
    if (allowObs || allowFvgs) {
      if (allowObs) for (const ob of a.selectedObs) {
        if (!guard.canPlaceZone(ob.t1, ob.top, ob.t2, ob.bottom)) continue;
        if (!(await drawAdaptive2Pt(pane, {
          type: 'rect', t1: ob.t1, p1: ob.top, t2: ob.t2, p2: ob.bottom,
          color: zoneBorder, fillColor: zoneFillA, textColor: inkStrong,
          width: 1.0, dash: 'solid', fontSize: 8.5, text: ob.label,
          textHAlign: ob.isHistorical ? 'left' : 'center', textVAlign: 'middle'
        }, ob.label, token, 340))) return;
      }
      if (allowObs && a.bestBreaker && guard.canPlaceZone(a.bestBreaker.t1, a.bestBreaker.top, a.bestBreaker.t2, a.bestBreaker.bottom)) {
        const br = a.bestBreaker;
        if (!(await drawAdaptive2Pt(pane, {
          type: 'rect', t1: br.t1, p1: br.top, t2: br.t2, p2: br.bottom,
          color: lineMain, fillColor: zoneFillB, textColor: inkMid,
          width: 1.0, dash: 'dashed', fontSize: 8.0, text: br.label
        }, br.label, token, 310))) return;
      }
      if (allowFvgs) for (const f of a.selectedFvgs) {
        if (!guard.canPlaceZone(f.t1, f.top, f.t2, f.bottom)) continue;
        if (!(await drawAdaptive2Pt(pane, {
          type: 'rect', t1: f.t1, p1: f.top, t2: f.t2, p2: f.bottom,
          color: lineSubtle, fillColor: zoneFillB, textColor: inkMid,
          width: 0.9, dash: 'dotted', fontSize: 8.0, text: f.label
        }, f.label, token, 290))) return;
      }
    }

    // 2B) CLASSIC CHART PATTERN (Range / Channel / Triangle / Wedge / Double Top-Bot / H&S)
    if (allowPatterns && a.primaryPattern) {
      const pt = a.primaryPattern;
      if (pt.type === 'RANGE_BOX' && guard.canPlaceZone(pt.t1, pt.top, pt.t2, pt.bottom)) {
        if (!(await drawAdaptive2Pt(pane, {
          type: 'rect', t1: pt.t1, p1: pt.top, t2: pt.t2, p2: pt.bottom,
          color: lineMain, fillColor: zoneFillB, textColor: inkMid,
          width: 1.0, dash: 'dashed', fontSize: 8.5, text: pt.name
        }, pt.name, token, 360))) return;
      } else if (pt.type === 'CHANNEL' || pt.type === 'TRIANGLE_WEDGE') {
        const uL = guard.pickLineLabel(pt.upper.t1, pt.upper.p1, pt.upper.t2, pt.upper.p2, pt.name);
        if (!(await drawAdaptive2Pt(pane, {
          type: 'trend', t1: pt.upper.t1, p1: pt.upper.p1, t2: pt.upper.t2, p2: pt.upper.p2,
          color: lineMain, textColor: inkStrong, width: 1.2, fontSize: 8.5,
          text: uL.showText ? pt.name : '', textHAlign: uL.align, textVAlign: 'top'
        }, pt.name, token, 340))) return;
        if (!(await drawAdaptive2Pt(pane, {
          type: 'trend', t1: pt.lower.t1, p1: pt.lower.p1, t2: pt.lower.t2, p2: pt.lower.p2,
          color: lineMain, width: 1.2
        }, `${pt.name} Base`, token, 320))) return;
      } else if (pt.type === 'DOUBLE_TOP' || pt.type === 'DOUBLE_BOTTOM') {
        const lvl = pt.dir === 'BULL' ? Math.min(pt.p1.price, pt.p2.price) : Math.max(pt.p1.price, pt.p2.price);
        const lL = guard.pickLineLabel(pt.p1.time, lvl, pt.p2.time, lvl, pt.name);
        if (!(await drawAdaptive2Pt(pane, {
          type: 'trend', t1: pt.p1.time, p1: lvl, t2: pt.p2.time, p2: lvl,
          color: lineMain, textColor: inkStrong, width: 1.2, fontSize: 8.5,
          text: lL.showText ? pt.name : '', textHAlign: lL.align, textVAlign: 'top'
        }, pt.name, token, 320))) return;
        const nL = guard.pickLineLabel(pt.t1, pt.neckline, pt.t2, pt.neckline, 'Neckline');
        if (!(await drawAdaptive2Pt(pane, {
          type: 'trend', t1: pt.t1, p1: pt.neckline, t2: pt.t2, p2: pt.neckline,
          color: lineSubtle, textColor: inkMid, dash: 'dashed', width: 1.0, fontSize: 8.0,
          text: nL.showText ? 'Neckline' : '', textHAlign: nL.align
        }, 'Neckline', token, 290))) return;
      } else if (pt.type === 'HEAD_SHOULDERS' || pt.type === 'INV_HEAD_SHOULDERS') {
        const nL = guard.pickLineLabel(pt.neck1.time, pt.neck1.price, pt.neck2.time, pt.neck2.price, pt.name);
        if (!(await drawAdaptive2Pt(pane, {
          type: 'trend', t1: pt.neck1.time, p1: pt.neck1.price, t2: pt.neck2.time, p2: pt.neck2.price,
          color: lineMain, textColor: inkStrong, dash: 'dashed', width: 1.2, fontSize: 8.5,
          text: nL.showText ? `${pt.name} Neck` : '', textHAlign: nL.align
        }, pt.name, token, 340))) return;
      }
    }

    // 2C) FULL-TIMELINE FRACTAL BOS & CHoCH (Past candles -> Present! Up to 6 clean breaks across history!)
    if (allowBreaks && a.externalBreaks.length) {
      for (const br of a.externalBreaks.slice(-6)) {
        const pos = guard.pickLineLabel(br.t1, br.price, br.t2, br.price, br.label);
        if (!(await drawAdaptive2Pt(pane, {
          type: 'trend', t1: br.t1, p1: br.price, t2: br.t2, p2: br.price,
          color: lineMain, textColor: inkStrong,
          dash: br.label === 'CHoCH' ? 'dashed' : 'solid',
          width: 1.0, fontSize: 8.0,
          text: pos.showText ? br.label : '', textHAlign: pos.align, textVAlign: 'top'
        }, br.label, token, 260))) return;
      }
      // Internal 3-bar fractal shift (iCHoCH / iBOS)
      if (a.latestInternalShift) {
        const is = a.latestInternalShift;
        const pos = guard.pickLineLabel(is.t1, is.price, is.t2, is.price, is.label);
        if (!(await drawAdaptive2Pt(pane, {
          type: 'trend', t1: is.t1, p1: is.price, t2: is.t2, p2: is.price,
          color: lineSubtle, textColor: inkMid, dash: 'dotted', width: 0.9, fontSize: 7.5,
          text: pos.showText ? is.label : '', textHAlign: pos.align, textVAlign: 'top'
        }, is.label, token, 240))) return;
      }
    }

    // 2D) FRACTAL INDUCEMENT (IDM), LIQUIDITY POOLS (EQH/EQL), KEY S/R & NON-VIOLATED TRENDLINE
    if (allowIdm || allowLiq) {
      if (allowIdm) for (const idm of a.inducements) {
        const pos = guard.pickLineLabel(idm.t1, idm.price, idm.t2, idm.price, 'IDM');
        if (!(await drawAdaptive2Pt(pane, {
          type: 'trend', t1: idm.t1, p1: idm.price, t2: idm.t2, p2: idm.price,
          color: lineSubtle, textColor: inkMid, dash: 'dotted', width: 0.9, fontSize: 7.5,
          text: pos.showText ? 'IDM' : '', textHAlign: pos.align, textVAlign: 'top'
        }, 'Fractal IDM', token, 240))) return;
      }
      if (allowLiq) for (const eq of a.equalPools) {
        const pos = guard.pickLineLabel(eq.t1, eq.price, eq.t2, eq.price, eq.label);
        if (!(await drawAdaptive2Pt(pane, {
          type: 'trend', t1: eq.t1, p1: eq.price, t2: eq.t2, p2: eq.price,
          color: lineSubtle, textColor: inkMid, dash: 'dotted', width: 1.0, fontSize: 8.0,
          text: pos.showText ? eq.label : '', textHAlign: pos.align, textVAlign: 'top'
        }, eq.label, token, 250))) return;
      }
    }
    if (allowSrTl) {
      for (const sr of a.validSR) {
        const pos = guard.pickLineLabel(sr.t1, sr.price, sr.t2, sr.price, sr.label);
        if (!(await drawAdaptive2Pt(pane, {
          type: 'trend', t1: sr.t1, p1: sr.price, t2: sr.t2, p2: sr.price,
          color: lineMain, textColor: inkMid, dash: 'solid', width: 1.1, fontSize: 8.0,
          text: pos.showText ? sr.label : '', textHAlign: pos.align, textVAlign: 'top'
        }, sr.label, token, 280))) return;
      }
      if (a.validTrendline) {
        const tl = a.validTrendline;
        const pos = guard.pickLineLabel(tl.t1, tl.p1, tl.t2, tl.p2, tl.label);
        if (!(await drawAdaptive2Pt(pane, {
          type: 'trend', t1: tl.t1, p1: tl.p1, t2: tl.t2, p2: tl.p2,
          color: lineMain, textColor: inkMid, width: 1.2, fontSize: 8.0,
          text: pos.showText ? tl.label : '', textHAlign: pos.align
        }, tl.label, token, 320))) return;
      }
    }

    // 2E) FULL-TIMELINE 5-BAR MAJOR FRACTAL LABELS (HH/HL/LH/LL across past + present!) & SWEEPS
    if (allowFractals || allowLiq) {
      if (allowFractals) for (const f of a.majorFractals.slice(-14)) {
        const baseP = f.kind === 'H' ? (f.price + a.atr * 0.25) : (f.price - a.atr * 0.30);
        const cleanP = guard.reserveLabel(f.time, baseP, f.tag, f.kind === 'H' ? 1 : -1);
        if (cleanP == null) continue;
        if (!(await drawAdaptiveStamp(pane, {
          type: 'text', t1: f.time, p1: cleanP,
          color: inkMid, textColor: inkMid, text: f.tag, fontSize: 7.8, textBold: true, centerText: true
        }, f.tag, token))) return;
      }
      if (allowLiq) for (const sw of a.selectedSweeps) {
        const baseP = sw.dir === 'BEAR' ? (sw.price + a.atr * 0.32) : (sw.price - a.atr * 0.36);
        const cleanP = guard.reserveLabel(sw.time, baseP, sw.label, sw.dir === 'BEAR' ? 1 : -1);
        if (cleanP == null) continue;
        if (!(await drawAdaptiveStamp(pane, {
          type: 'text', t1: sw.time, p1: cleanP,
          color: inkStrong, textColor: inkStrong, text: sw.label, fontSize: 7.8, textBold: true, centerText: true
        }, sw.label, token))) return;
      }
    }

    // 2F) REAL VOLUME PROFILE (POC / VAH / VAL — ONLY if genuine varied volume exists!)
    if (allowVp && a.validVp) {
      const vp = a.validVp;
      const pos = guard.pickLineLabel(vp.tStart, vp.poc, vp.tEnd, vp.poc, 'POC');
      if (!(await drawAdaptive2Pt(pane, {
        type: 'trend', t1: vp.tStart, p1: vp.poc, t2: vp.tEnd, p2: vp.poc,
        color: lineSubtle, textColor: inkMid, dash: 'dashed', width: 0.9, fontSize: 7.8,
        text: pos.showText ? 'POC' : '', textHAlign: pos.align, textVAlign: 'top'
      }, 'Volume POC', token, 250))) return;
    }

    // 2G) ACTIVE FIBONACCI RETRACEMENT (Monochrome clean — when price genuinely retracing!)
    if (allowFib && a.validFib) {
      const fb = a.validFib;
      const monoLvls = [0, 0.5, 0.618, 0.786, 1].map(v => ({ v, on: true, color: inkMid }));
      if (!(await drawAdaptive2Pt(pane, {
        type: 'fib', t1: fb.t1, p1: fb.p1, t2: fb.t2, p2: fb.p2,
        fibLevelsCfg: monoLvls, fibTrendline: true, fibBgFill: true, fibBgOpacity: 0.04,
        fibShowPrices: false, fibShowLevels: true, fibReverse: false, width: 1.0, fontSize: 8.0
      }, `Fib ${fb.retracePct}%`, token, 360))) return;
    }

    // 2H) GEOMETRIC TIME-PRICE CYCLES (Included in FULL analysis when valid!)
    if (allowCycles && a.validGeoCycle?.wave) {
      const w = a.validGeoCycle.wave;
      if (!(await drawAdaptive2Pt(pane, {
        type: 'fib_circles', t1: w.a.time, p1: w.a.price, t2: w.b.time, p2: w.b.price,
        cycleEllipseMode: true, fibLevels: [0.618, 1, 1.618],
        color: lineSubtle, textColor: inkMid, width: 0.95, fillEnabled: false, text: `Cycle ${w.liveRadius}×`
      }, `Cycle ${w.liveRadius}×`, token, 380))) return;
    }

    updatePlanStep(2, 'done');

    // ---- STEP 3: FUTURISTIC ROADMAP + LONG/SHORT POSITION WITH USER'S EXACT SAVED COLORS! ----
    updatePlanStep(3, 'active');
    if (allowTrade && a.plan.actionable) {
      const pl = a.plan;
      const userPosColors = getUserSavedPositionColors(pane, pl.side);
      const tPull = a.last.time + a.span * 5;
      const tExp1 = a.last.time + a.span * 11;
      const tExp2 = a.last.time + a.span * 18;

      if (Math.abs(pl.entry - a.last.close) > a.atr * 0.25) {
        if (!(await drawAdaptive2Pt(pane, {
          type: 'trend', t1: a.last.time, p1: a.last.close, t2: tPull, p2: pl.entry,
          color: inkMid, width: 1.15, dash: 'dashed'
        }, 'Pullback', token, 240))) return;
      }
      if (!(await drawAdaptive2Pt(pane, {
        type: 'trend', t1: tPull, p1: pl.entry, t2: tExp1, p2: pl.tp1,
        color: inkStrong, width: 1.35, dash: 'solid'
      }, 'Expansion', token, 260))) return;
      if (!(await drawAdaptive2Pt(pane, {
        type: 'arrow', t1: tExp1, p1: pl.tp1, t2: tExp2, p2: pl.tp2,
        color: inkStrong, width: 1.45
      }, 'Target Path', token, 290))) return;

      // Apply user's EXACT previously chosen Long/Short TP & SL colors!
      if (!(await drawAdaptiveTradeBox(pane, {
        type: pl.side === 'BUY' ? 'long' : 'short',
        t1: tPull, p1: pl.entry, t2: tExp2, p2: pl.tp3, p3: pl.sl,
        tp1: pl.tp1, tp2: pl.tp2, tp3: pl.tp3,
        showInternalTargets: true, alwaysShowStats: false,
        tpColor: userPosColors.tpColor,
        slColor: userPosColors.slColor
      }, `${pl.side} Position (${pl.grade})`, token))) return;
    } else if (allowTrade && !a.plan.actionable) {
      const tStart = a.last.time, tEnd = a.last.time + a.span * 12;
      if (!(await drawAdaptive2Pt(pane, {
        type: 'trend', t1: tStart, p1: a.plan.watchHigh, t2: tEnd, p2: a.plan.watchHigh,
        color: lineMain, textColor: inkMid, dash: 'dashed', width: 1.1, fontSize: 8.0,
        text: 'Breakout ↑', textHAlign: 'right', textVAlign: 'top'
      }, 'Bull Breakout', token, 270))) return;
      if (!(await drawAdaptive2Pt(pane, {
        type: 'trend', t1: tStart, p1: a.plan.watchLow, t2: tEnd, p2: a.plan.watchLow,
        color: lineMain, textColor: inkMid, dash: 'dashed', width: 1.1, fontSize: 8.0,
        text: 'Breakdown ↓', textHAlign: 'right', textVAlign: 'bottom'
      }, 'Bear Breakdown', token, 270))) return;
    }

    pane.saveDrawings();
    pane.aiCursorState = null;
    pane._renderOverlay();

    const geminiText = await askOptionalGeminiNarrative(userPrompt, a);
    if (token !== activeRunToken) return;

    updatePlanStep(3, 'done');
    isRunning = false;
    speakShort(geminiText || `${a.plan.pastCause} ${a.plan.futureRoadmap}`);

    setTimeout(() => {
      if (token === activeRunToken) {
        hud.classList.add('hidden');
        openTradePlanCard(a, geminiText);
      }
    }, 440);
  }

  // ==================== CLEAN COMPOSER SHEET ====================
  function openAiAnalystComposer() {
    const p = getPane();
    const sym = p?.sym || 'XAUUSD';
    const tfLbl = TF_NAMES[String(p?.tf || '300')] || '';
    const hasAiDrawings = Boolean(p?.drawings?.some(d => d.aiGenerated));

    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop open';
    wrap.style.zIndex = '9770';
    wrap.innerHTML = `<div class="modal-card" style="max-width:395px;width:93%;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <strong style="font-size:15.5px;">Nox AI · Full Fractal Analyst</strong>
          <div style="font-size:11px;color:var(--text-muted);">${sym} · ${tfLbl} — Past + Current + Future (All Concepts)</div>
        </div>
        <div style="display:flex;align-items:center;gap:5px;">
          <button type="button" class="tv-top-icon" id="aiApiKeyBtn" title="Optional Gemini API Key" style="width:28px;height:28px;">⚙</button>
          <button type="button" class="tv-top-icon" id="closeAiCompBtn" style="width:28px;height:28px;">✕</button>
        </div>
      </div>

      <div class="nox-ai-prompt-box">
        <input type="text" id="noxAiPromptInp" placeholder="Ask AI: Full fractal, past + future analysis..." autocomplete="off" />
        <button type="button" class="nox-ai-voice-btn" id="noxAiMicBtn" title="Voice">🎙</button>
      </div>

      <div style="display:flex;gap:6px;margin-bottom:8px;">
        <button type="button" class="nox-mode-btn primary" data-run-mode="playbook" style="flex:1;margin:0;">
          <strong>🎯 My Playbook: ${loadPlaybook().customName}</strong>
          <small>Zero clutter — draws ONLY your locked A+ setup rules</small>
        </button>
        <button type="button" class="nox-mode-btn" id="aiEditPlaybookBtn" style="width:48px;align-items:center;justify-content:center;padding:0;" title="Customize My Playbook Rules">
          <strong style="font-size:16px;">⚙</strong>
        </button>
      </div>

      <div class="nox-ai-modes-grid">
        <button type="button" class="nox-mode-btn" data-run-mode="auto" style="grid-column:1 / -1;">
          <strong>✦ Full All-Concept Fractal Analysis</strong>
          <small>3/5-bar Fractals + Past Origin + SMC + Patterns + Cycles + Fib + Roadmap</small>
        </button>
        <button type="button" class="nox-mode-btn" data-run-mode="smc">
          <strong>Fractal SMC / ICT</strong>
          <small>Full History Fractals, BOS/CHoCH, iBOS, IDM, OB, Breaker, FVG</small>
        </button>
        <button type="button" class="nox-mode-btn" data-run-mode="patterns">
          <strong>Patterns &amp; Price Action</strong>
          <small>Triangles, Wedges, Channels, H&amp;S, M/W, Key S/R, TL, Fib</small>
        </button>
        <button type="button" class="nox-mode-btn" data-run-mode="cycles">
          <strong>◎ Geometric Cycles</strong>
          <small>Locked Time-Price Circles + Fractal POI + Roadmap</small>
        </button>
        <button type="button" class="nox-mode-btn" data-run-mode="trade">
          <strong>Future Roadmap Only</strong>
          <small>Trajectory + Long/Short Position (your saved colors)</small>
        </button>
      </div>

      <div class="ind-stg-row" style="margin-top:10px;margin-bottom:8px;">
        <span>Voice Narration</span>
        <label class="tv-toggle"><input type="checkbox" id="noxAiVoiceChk" ${voiceEnabled ? 'checked' : ''} /><span class="tv-toggle-slider"></span></label>
      </div>

      <div style="display:flex;gap:8px;">
        ${lastAnalysisResult ? `<button type="button" id="aiShowLastPlanBtn" class="soft-pill-action" style="margin-top:0;height:38px;font-size:12px;">📋 Last Plan</button>` : ''}
        ${hasAiDrawings ? `<button type="button" id="aiClearDrawBtn" class="soft-pill-action" style="margin-top:0;height:38px;font-size:12px;">🗑 Clear AI</button>` : ''}
      </div>
    </div>`;

    wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
    document.body.appendChild(wrap);

    const inp = wrap.querySelector('#noxAiPromptInp');
    const micBtn = wrap.querySelector('#noxAiMicBtn');
    const voiceChk = wrap.querySelector('#noxAiVoiceChk');
    if (voiceChk) voiceChk.onchange = () => { voiceEnabled = voiceChk.checked; };

    wrap.querySelector('#closeAiCompBtn')?.addEventListener('click', () => wrap.remove());
    wrap.querySelector('#aiEditPlaybookBtn')?.addEventListener('click', () => {
      wrap.remove();
      openPlaybookEditorModal(() => openAiAnalystComposer());
    });
    wrap.querySelector('#aiApiKeyBtn')?.addEventListener('click', () => {
      const cur = localStorage.getItem(GEMINI_KEY_STORAGE) || '';
      const val = prompt('Optional Gemini API Key for deep written thesis (blank = 100% free built-in engine):', cur);
      if (val !== null) {
        try { localStorage.setItem(GEMINI_KEY_STORAGE, val.trim()); } catch (_) {}
        toast(val.trim() ? 'Gemini Key saved' : 'Using built-in fractal engine');
      }
    });
    wrap.querySelector('#aiShowLastPlanBtn')?.addEventListener('click', () => {
      wrap.remove();
      if (lastAnalysisResult) openTradePlanCard(lastAnalysisResult);
    });
    wrap.querySelector('#aiClearDrawBtn')?.addEventListener('click', () => {
      const cnt = clearAiDrawingsOnly(getPane());
      wrap.remove();
      toast(`Cleared ${cnt} AI drawings`);
    });

    const routeMode = (txt) => {
      const low = String(txt || '').toLowerCase();
      if (low.includes('circle') || low.includes('cycle') || low.includes('gann')) return 'cycles';
      if (low.includes('smc') || low.includes('ict') || low.includes('ob') || low.includes('fvg') || low.includes('fractal')) return 'smc';
      if (low.includes('pattern') || low.includes('triangle') || low.includes('channel') || low.includes('fib')) return 'patterns';
      if (low.includes('trade') || low.includes('roadmap') || low.includes('future')) return 'trade';
      return 'auto';
    };

    inp?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); const q = inp.value.trim(); wrap.remove(); runCursorAnalysis(routeMode(q), q); }
    });
    wrap.querySelectorAll('[data-run-mode]').forEach((btn) => {
      btn.addEventListener('click', () => { const m = btn.dataset.runMode; const q = (inp?.value || '').trim(); wrap.remove(); runCursorAnalysis(m, q); });
    });
    micBtn?.addEventListener('click', () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { toast('Voice mic unavailable — tap Full Analysis'); return; }
      try {
        const rec = new SR();
        rec.lang = 'en-IN';
        rec.onresult = (ev) => { const s = ev.results?.[0]?.[0]?.transcript || ''; wrap.remove(); if (s) runCursorAnalysis(routeMode(s), s); };
        rec.start();
      } catch (_) {}
    });
  }

  document.getElementById('cabAiAnalystBtn')?.addEventListener('click', openAiAnalystComposer);

  window.NoxCursorAI = {
    open: openAiAnalystComposer,
    run: runCursorAnalysis,
    stop: stopActiveAnalysis,
    clear: () => clearAiDrawingsOnly(getPane()),
    openPlaybook: openPlaybookEditorModal,
    getLastAnalysis: () => lastAnalysisResult
  };
})();
