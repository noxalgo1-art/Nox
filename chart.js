/* ============================================================================
   CHART.JS — TradingView Lightweight Charts Engine + No Attribution Logo +
              Exact Multi-Timeframe Candle-Lock (5m/15m/1h/4h/1D Zero Drift) +
              Custom Chart Background & Bull/Bear Wick Colors +
              All TradingView Tools Rendering & Custom Tool Properties
              (Emoji/Sticker/Icon Picker, Fib Levels, Pitchfork Modes,
              Anchored VWAP Source & Bands, Volume Profile Rows/POC,
              Table Rows/Cols, Real Image Upload) + Weak Magnet OHLC Snap +
              Keep Drawing Mode + Unified Live Price & Countdown Badge +
              History Scroll ">>" Jump-to-Live Arrow Button (Smooth Glide)
   ============================================================================ */

(function () {
  'use strict';

  const { TVStore, IndicatorsMath, DataFeed, distToSegment } = window;

  const IST_OFFSET_SEC = 19800; // UTC + 5:30 (India Standard Time)
  const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function toISTParts(time) {
    if (time && typeof time === 'object' && 'year' in time) {
      return {
        year: time.year,
        monthIdx: Math.max(0, (time.month || 1) - 1),
        day: time.day || 1,
        dayOfWeek: 0,
        hours: 0,
        minutes: 0,
        seconds: 0
      };
    }
    const d = new Date((Number(time) + IST_OFFSET_SEC) * 1000);
    return {
      year: d.getUTCFullYear(),
      monthIdx: d.getUTCMonth(),
      day: d.getUTCDate(),
      dayOfWeek: d.getUTCDay(),
      hours: d.getUTCHours(),
      minutes: d.getUTCMinutes(),
      seconds: d.getUTCSeconds()
    };
  }

  function formatISTTickMark(time, tickMarkType) {
    const p = toISTParts(time);
    if (tickMarkType === 0) return String(p.year);
    if (tickMarkType === 1) return MONTHS_SHORT[p.monthIdx] || '';
    if (tickMarkType === 2) return `${p.day} ${MONTHS_SHORT[p.monthIdx] || ''}`;
    if (tickMarkType === 4) return `${pad2(p.hours)}:${pad2(p.minutes)}:${pad2(p.seconds)}`;
    return `${pad2(p.hours)}:${pad2(p.minutes)}`;
  }

  function formatISTCrosshairTime(time) {
    const p = toISTParts(time);
    const yr = String(p.year).slice(-2);
    const dow = DAYS_SHORT[p.dayOfWeek] || '';
    return `${dow} ${pad2(p.day)} ${MONTHS_SHORT[p.monthIdx] || ''} '${yr}  ${pad2(p.hours)}:${pad2(p.minutes)}`;
  }

  const SINGLE_PT_TOOLS = new Set([
    'hline', 'vline', 'crossline', 'hray',
    'text', 'anchored_text', 'note', 'price_note', 'pin', 'table',
    'callout', 'comment', 'pricelabel', 'signpost', 'arrowup', 'arrowdown',
    'flag', 'image', 'post', 'idea', 'emojis', 'stickers', 'icons',
    'anchored_vwap', 'anchored_volume_profile'
  ]);

  const MULTI_PT_MAX = {
    pitchfork: 3,
    schiff_pitchfork: 3,
    mod_schiff_pitchfork: 3,
    inside_pitchfork: 3,
    flat_top_bottom: 3,
    disjoint_channel: 3,
    fibext: 3,
    fib_trend_time: 3,
    triangle_pattern: 4,
    abcd: 4,
    elliottabc: 4,
    elliott_double_combo: 4,
    xabcd: 5,
    cypher: 5,
    elliott12345: 6,
    elliott_triangle: 6,
    elliott_triple_combo: 6,
    three_drives: 7,
    headshoulders: 7,
    polyline: 8
  };

  const _loadedImageCache = new Map();

  function getCachedImage(dataUrl, onReady) {
    if (!dataUrl) return null;
    const hit = _loadedImageCache.get(dataUrl);
    if (hit) {
      return hit.complete && hit.naturalWidth > 0 ? hit : null;
    }
    const img = new Image();
    img.onload = () => { if (typeof onReady === 'function') onReady(); };
    img.src = dataUrl;
    _loadedImageCache.set(dataUrl, img);
    return null;
  }

  const TVHistory = {
    stacks: new Map(),

    getBucket(paneId) {
      if (!this.stacks.has(paneId)) {
        this.stacks.set(paneId, { undo: [], redo: [] });
      }
      return this.stacks.get(paneId);
    },

    saveBefore(pane, beforeDrawingsArray) {
      if (!pane) return;
      const b = this.getBucket(pane.id);
      const snap = JSON.stringify(Array.isArray(beforeDrawingsArray) ? beforeDrawingsArray : []);
      const cur = JSON.stringify(Array.isArray(pane.drawings) ? pane.drawings : []);
      if (snap !== cur && b.undo[b.undo.length - 1] !== snap) {
        b.undo.push(snap);
        if (b.undo.length > 100) b.undo.shift();
        b.redo = [];
      }
    },

    undo(pane) {
      if (!pane) return false;
      const b = this.getBucket(pane.id);
      if (!b.undo.length) return false;

      const curSnap = JSON.stringify(Array.isArray(pane.drawings) ? pane.drawings : []);
      const prevSnap = b.undo.pop();
      b.redo.push(curSnap);

      pane.drawings = JSON.parse(prevSnap);
      pane.selectedDrawingId = null;
      pane.draftDrawing = null;
      pane.activeMultiDrawing = null;
      pane.crosshairPos = null;
      pane.handleDragPos = null;
      TVStore.setDrawings(pane.sym, pane.drawings);
      window.TVUI?.setActiveTool?.('cursor');
      window.TVUI?.updateObjectEditBar?.();
      window.TVUI?.updateMenuProfileStats?.();
      pane._renderOverlay();
      return true;
    },

    redo(pane) {
      if (!pane) return false;
      const b = this.getBucket(pane.id);
      if (!b.redo.length) return false;

      const curSnap = JSON.stringify(Array.isArray(pane.drawings) ? pane.drawings : []);
      const nextSnap = b.redo.pop();
      b.undo.push(curSnap);

      pane.drawings = JSON.parse(nextSnap);
      pane.selectedDrawingId = null;
      pane.draftDrawing = null;
      pane.activeMultiDrawing = null;
      pane.crosshairPos = null;
      pane.handleDragPos = null;
      TVStore.setDrawings(pane.sym, pane.drawings);
      window.TVUI?.setActiveTool?.('cursor');
      window.TVUI?.updateObjectEditBar?.();
      window.TVUI?.updateMenuProfileStats?.();
      pane._renderOverlay();
      return true;
    }
  };

  window.TVHistory = TVHistory;

  function extractAlpha(colorStr, fallback = 0.2) {
    if (!colorStr) return fallback;
    const m = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
    if (m && m[4] !== undefined) return Number(m[4]);
    return fallback;
  }

  function applyColorWithAlpha(colorStr, alphaVal) {
    const a = Math.max(0.04, Math.min(0.95, Number(alphaVal) || 0.2));
    if (!colorStr) return `rgba(41, 98, 255, ${a.toFixed(2)})`;
    if (colorStr.startsWith('#')) {
      const clean = colorStr.replace('#', '');
      const r = parseInt(clean.slice(0, 2), 16) || 0;
      const g = parseInt(clean.slice(2, 4), 16) || 0;
      const b = parseInt(clean.slice(4, 6), 16) || 0;
      return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
    }
    const m = colorStr.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
    if (!m) return colorStr;
    return `rgba(${m[1]}, ${m[2]}, ${m[3]}, ${a.toFixed(2)})`;
  }

  function formatRemainingCloseTime(barTimeSec, tfSec) {
    const step = Math.max(60, Number(tfSec) || 60);
    const nowSec = Math.floor(Date.now() / 1000);
    const base = Number(barTimeSec) || nowSec;
    const elapsed = Math.max(0, nowSec - base);
    const remInCycle = step - (elapsed % step);
    const rem = remInCycle === 0 ? step : remInCycle;

    const hrs = Math.floor(rem / 3600);
    const mins = Math.floor((rem % 3600) / 60);
    const secs = rem % 60;

    if (hrs > 0) return `${pad2(hrs)}:${pad2(mins)}:${pad2(secs)}`;
    return `${pad2(mins)}:${pad2(secs)}`;
  }

  function resolveAlignedCandleTime(lastBarTimeSec, tfSec, nowSec = Math.floor(Date.now() / 1000)) {
    const step = Math.max(60, Number(tfSec) || 60);
    const prevTime = Number(lastBarTimeSec);
    if (!isFinite(prevTime) || prevTime <= 0) {
      return nowSec - (nowSec % step);
    }
    const nextExpected = prevTime + step;
    if (nowSec >= nextExpected) {
      const missedSteps = Math.floor((nowSec - prevTime) / step);
      return prevTime + missedSteps * step;
    }
    return prevTime;
  }

  function x1Fallback(pane, d) {
    const pos = pane.anchorToScreen({ nx: d.x1, ny: d.y1, price: d.p1, time: d.t1, futureBars: d.fb1, baseTf: d.baseTf });
    return pos.x;
  }

  function getActiveChartBgColor() {
    const isLight = TVStore.theme === 'light';
    const customBg = isLight
      ? (TVStore.settings?.chartBgLight || '').trim()
      : (TVStore.settings?.chartBgDark || '').trim();
    if (customBg) return customBg;
    return isLight ? '#EFECE7' : '#17181C';
  }

  class SuperChartPane {
    constructor(id, defaultSym, defaultTf) {
      this.id = id;
      this.el = document.getElementById('pane' + id);
      this.hostEl = document.getElementById('lwcContainer' + id);
      this.canvas = document.getElementById('drawCanvas' + id);
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;

      this.sym = defaultSym;
      this.tf = String(defaultTf);
      this.chartStyle = 'candles';

      this.fullBars = [];
      this.bars = [];
      this.drawings = [];
      this.undoStack = [];
      this.redoStack = [];
      this.draftDrawing = null;
      this.activeMultiDrawing = null;
      this.selectedDrawingId = null;

      this.crosshairPos = null;
      this.handleDragPos = null;
      this.placementStep = 0;

      this.replayActive = false;
      this.replaySelecting = false;
      this.replayIdx = -1;
      this.replayPlaying = false;
      this.replaySpeedIdx = 0;
      this.replayTimer = null;

      this.lastBid = null;
      this.lastAsk = null;

      this.chart = null;
      this.mainSeries = null;
      this.indicatorSeries = [];
      this.jumpLiveBtn = null;
      this._jumpLiveRaf = null;
      this._rafScheduled = false;
      this._loadingMoreHistory = false;
      this._noMoreHistory = false;
      this._syncingLatest = false;
      this._lastLatestSyncMs = 0;
      this._lastSizedW = 0;
      this._lastSizedH = 0;
      this._ignoreClickUntil = 0;

      this.reqId = 0;
      this.cleanups = [];

      this.initChart();
      this.initJumpToLiveButton();
      this.bindViewportSyncWatchers();
      this.bindDrawingLayerEvents();
      this.startAlwaysRunningClock();
    }

    initJumpToLiveButton() {
      if (!this.el) return;
      let btn = this.el.querySelector('.tv-jump-live-btn');
      if (!btn) {
        btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tv-jump-live-btn';
        btn.title = 'Go to Live Chart';
        btn.setAttribute('aria-label', 'Go to Live Chart');
        btn.innerHTML = '&raquo;';
        btn.style.cssText = [
          'position:absolute',
          'right:12px',
          'bottom:38px',
          'z-index:24',
          'width:36px',
          'height:36px',
          'border-radius:10px',
          'background:var(--bg-panel, #FFFFFF)',
          'color:var(--text-primary, #131313)',
          'border:1px solid var(--border-col, #E0E0E0)',
          'box-shadow:0 4px 14px rgba(0, 0, 0, 0.16)',
          'display:none',
          'align-items:center',
          'justify-content:center',
          'font-size:17px',
          'font-weight:700',
          'line-height:1',
          'cursor:pointer',
          'opacity:0',
          'transform:translateY(6px)',
          'transition:opacity 0.22s ease, transform 0.22s ease, background 0.15s ease'
        ].join(';');

        btn.addEventListener('pointerdown', (e) => e.stopPropagation());
        btn.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.smoothSlideToLiveChart();
        });

        this.el.appendChild(btn);
      }
      this.jumpLiveBtn = btn;
    }

    updateJumpToLiveButtonVisibility() {
      if (!this.jumpLiveBtn) return;
      if (!this.chart || !this.bars || !this.bars.length || this.el?.classList.contains('hidden')) {
        this.jumpLiveBtn.style.opacity = '0';
        this.jumpLiveBtn.style.transform = 'translateY(6px)';
        this.jumpLiveBtn.style.display = 'none';
        return;
      }

      const ts = this.chart.timeScale();
      const visibleRange = ts.getVisibleLogicalRange();
      const lastIdx = this.bars.length - 1;
      const isScrolledBack = Boolean(visibleRange && isFinite(visibleRange.to) && (lastIdx - visibleRange.to) > 4);

      if (isScrolledBack) {
        this.jumpLiveBtn.style.display = 'inline-flex';
        requestAnimationFrame(() => {
          if (!this.jumpLiveBtn) return;
          this.jumpLiveBtn.style.opacity = '1';
          this.jumpLiveBtn.style.transform = 'translateY(0px)';
        });
      } else {
        this.jumpLiveBtn.style.opacity = '0';
        this.jumpLiveBtn.style.transform = 'translateY(6px)';
        setTimeout(() => {
          if (!this.jumpLiveBtn || !this.chart || !this.bars.length) return;
          const rng = this.chart.timeScale().getVisibleLogicalRange();
          if (!rng || (this.bars.length - 1 - rng.to) <= 4) {
            this.jumpLiveBtn.style.display = 'none';
          }
        }, 220);
      }
    }

    smoothSlideToLiveChart() {
      if (!this.chart || !this.bars || !this.bars.length) return;
      if (this._jumpLiveRaf) {
        cancelAnimationFrame(this._jumpLiveRaf);
        this._jumpLiveRaf = null;
      }

      const ts = this.chart.timeScale();
      const ps = this.chart.priceScale('right');
      const curRange = ts.getVisibleLogicalRange();
      const lastIdx = this.bars.length - 1;
      const lastBar = this.bars[lastIdx];
      const rightPad = 14;
      const targetTo = lastIdx + rightPad;

      const startPriceRange = ps.getVisiblePriceRange?.();
      const recentSlice = this.bars.slice(Math.max(0, lastIdx - 35), lastIdx + 1);
      let minP = lastBar.low;
      let maxP = lastBar.high;
      recentSlice.forEach(b => {
        if (isFinite(b.low)) minP = Math.min(minP, b.low);
        if (isFinite(b.high)) maxP = Math.max(maxP, b.high);
      });
      const padP = Math.max((maxP - minP) * 0.18, Math.abs(lastBar.close) * 0.0005, 1e-6);
      const targetPriceRange = { from: minP - padP, to: maxP + padP };

      const hasHorizRange = Boolean(curRange && isFinite(curRange.from) && isFinite(curRange.to));
      const hasVertRange = Boolean(
        startPriceRange &&
        isFinite(startPriceRange.from) &&
        isFinite(startPriceRange.to) &&
        (startPriceRange.to - startPriceRange.from) > 0
      );

      if (!hasHorizRange) {
        this.resetPriceScale();
        ts.scrollToRealTime();
        this.updateJumpToLiveButtonVisibility();
        this._renderOverlay();
        return;
      }

      const span = Math.max(10, curRange.to - curRange.from);
      const startTo = curRange.to;
      const horizDist = targetTo - startTo;

      const durationMs = 760;
      const startTime = performance.now();
      const easeInOutCubic = (x) => (
        x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
      );

      const stepFrame = (now) => {
        const rawT = Math.min(1, (now - startTime) / durationMs);
        const easedT = easeInOutCubic(rawT);

        const nextTo = startTo + horizDist * easedT;
        ts.setVisibleLogicalRange({ from: nextTo - span, to: nextTo });

        if (hasVertRange && ps.setVisiblePriceRange) {
          const nextFromP = startPriceRange.from + (targetPriceRange.from - startPriceRange.from) * easedT;
          const nextToP = startPriceRange.to + (targetPriceRange.to - startPriceRange.to) * easedT;
          ps.setVisiblePriceRange({ from: nextFromP, to: nextToP });
        }

        this._renderOverlay();

        if (rawT < 1) {
          this._jumpLiveRaf = requestAnimationFrame(stepFrame);
        } else {
          this._jumpLiveRaf = null;
          this.resetPriceScale();
          ts.scrollToRealTime();
          this.updateJumpToLiveButtonVisibility();
          this._renderOverlay();
        }
      };

      this._jumpLiveRaf = requestAnimationFrame(stepFrame);
    }

    getZoomFontScale() {
      const baseSpacing = 7;
      const curSpacing = Number(this.chart?.timeScale()?.options?.barSpacing) || baseSpacing;
      const ratio = curSpacing / baseSpacing;
      return Math.max(0.55, Math.min(1.65, ratio));
    }

    getScaledFontSize(baseSize, minPx = 5, maxPx = 28) {
      const raw = (Number(baseSize) || 12) * this.getZoomFontScale();
      return Math.max(minPx, Math.min(maxPx, Number(raw.toFixed(1))));
    }

    async syncLatestOfficialBars() {
      if (this.replayActive || this._syncingLatest || !this.bars.length) return;
      if (DataFeed.isSymbolMarketClosed(this.sym)) return;
      const meta = TVStore.getSymMeta(this.sym);
      const minGapMs = meta.cat === 'Crypto' ? 15000 : 45000;
      const now = Date.now();
      if (now - this._lastLatestSyncMs < minGapMs) return;

      this._syncingLatest = true;
      this._lastLatestSyncMs = now;
      const rId = this.reqId;

      try {
        const latest = typeof DataFeed.loadLatestBars === 'function'
          ? await DataFeed.loadLatestBars(this.sym, this.tf, 6)
          : [];
        if (rId !== this.reqId || !Array.isArray(latest) || !latest.length) return;

        const merged = DataFeed.sanitizeBars([...this.bars, ...latest], this.sym, this.tf);
        if (merged.length) {
          this.fullBars = merged;
          this.bars = [...merged];
          this.pushBarsToSeries();
        }
      } catch (_) {
      } finally {
        this._syncingLatest = false;
      }
    }

    startAlwaysRunningClock() {
      const clockId = setInterval(() => {
        if (!this.el || this.el.classList.contains('hidden')) return;

        if (!this.replayActive && this.bars.length && this.mainSeries && !DataFeed.isSymbolMarketClosed(this.sym)) {
          const step = Math.max(60, Number(this.tf) || 60);
          const nowSec = Math.floor(Date.now() / 1000);
          const lastBar = this.bars[this.bars.length - 1];
          const bucket = resolveAlignedCandleTime(lastBar.time, step, nowSec);

          if (bucket > lastBar.time && !DataFeed.isWeekendTimestamp(bucket, this.sym, step)) {
            const openPx = lastBar.close;
            const newBar = {
              time: bucket,
              open: openPx,
              high: openPx,
              low: openPx,
              close: openPx,
              volume: 1
            };
            this.bars.push(newBar);
            this.fullBars = [...this.bars];
            if ((this.chartStyle || 'candles') === 'heikin') {
              this.pushBarsToSeries();
            } else if (['line', 'area', 'baseline'].includes(this.chartStyle)) {
              this.mainSeries.update({ time: newBar.time, value: newBar.close });
            } else {
              this.mainSeries.update(newBar);
            }
            const rId = this.reqId;
            setTimeout(() => {
              if (rId === this.reqId) this.syncLatestOfficialBars();
            }, 2500);
          }
        }

        window.TVUI?.checkAndTriggerPriceAlerts?.();
        this._renderOverlay();
      }, 1000);
      this.cleanups.push(() => clearInterval(clockId));
    }

    getPaneDimensions() {
      const w = (this.el && this.el.clientWidth > 10)
        ? this.el.clientWidth
        : Math.max(280, window.innerWidth || 360);
      const h = (this.el && this.el.clientHeight > 10)
        ? this.el.clientHeight
        : Math.max(240, (window.innerHeight || 640) - 128);
      return { w, h };
    }

    getPlotBounds() {
      const { w, h } = this.getPaneDimensions();
      const priceScaleWidth = this.chart?.priceScale('right')?.width?.() || 66;
      const timeScaleHeight = this.chart?.timeScale()?.height?.() || 26;
      return {
        left: 0,
        top: 0,
        right: Math.max(60, w - priceScaleWidth),
        bottom: Math.max(60, h - timeScaleHeight),
        totalW: w,
        totalH: h
      };
    }

    initChart() {
      if (!this.hostEl || !window.LightweightCharts) return;
      this.hostEl.innerHTML = '';

      const { w, h } = this.getPaneDimensions();
      this._lastSizedW = w;
      this._lastSizedH = h;
      const isLight = TVStore.theme === 'light';
      const bgColor = getActiveChartBgColor();
      const gridCol = TVStore.settings.showGrid !== false
        ? (isLight ? '#E4E0D8' : '#22242B')
        : 'rgba(0, 0, 0, 0)';

      this.chart = window.LightweightCharts.createChart(this.hostEl, {
        width: w,
        height: h,
        localization: {
          locale: 'en-IN',
          timeFormatter: formatISTCrosshairTime
        },
        layout: {
          background: { type: 'solid', color: bgColor },
          textColor: isLight ? '#7D7A74' : '#8D8F99',
          fontSize: 11,
          attributionLogo: false
        },
        grid: {
          vertLines: { color: gridCol },
          horzLines: { color: gridCol }
        },
        crosshair: {
          mode: window.LightweightCharts.CrosshairMode.Normal,
          vertLine: {
            style: window.LightweightCharts.LineStyle.Dashed,
            color: '#787B86',
            width: 1,
            labelBackgroundColor: isLight ? '#1B1B1F' : '#23252C'
          },
          horzLine: {
            style: window.LightweightCharts.LineStyle.Dashed,
            color: '#787B86',
            width: 1,
            labelBackgroundColor: isLight ? '#1B1B1F' : '#23252C'
          }
        },
        rightPriceScale: {
          borderColor: isLight ? '#DCD8CF' : '#2A2C35',
          autoScale: true,
          scaleMargins: { top: 0.1, bottom: 0.1 }
        },
        timeScale: {
          borderColor: isLight ? '#DCD8CF' : '#2A2C35',
          timeVisible: true,
          secondsVisible: false,
          barSpacing: 7,
          rightOffset: 14,
          tickMarkFormatter: formatISTTickMark
        },
        handleScroll: {
          mouseWheel: true,
          pressedMouseMove: true,
          horzTouchDrag: true,
          vertTouchDrag: true
        },
        handleScale: {
          axisPressedMouseMove: true,
          mouseWheel: true,
          pinch: true
        }
      });

      const ts = this.chart.timeScale();
      ts.subscribeVisibleTimeRangeChange(() => {
        this._renderOverlay();
        this.updateJumpToLiveButtonVisibility();
      });
      ts.subscribeVisibleLogicalRangeChange((range) => {
        this._renderOverlay();
        this.updateJumpToLiveButtonVisibility();
        if (
          range &&
          range.from < 30 &&
          !this._loadingMoreHistory &&
          !this._noMoreHistory &&
          !this.replayActive &&
          this.bars.length > 0
        ) {
          this.loadMoreLeftHistory();
        }
      });

      this.createMainSeries();
    }

    async loadMoreLeftHistory() {
      if (this._loadingMoreHistory || this._noMoreHistory || !this.bars.length || this.replayActive) return;
      this._loadingMoreHistory = true;
      const rId = this.reqId;
      const earliestTime = this.bars[0].time;

      try {
        const older = await DataFeed.loadOlderHistory(this.sym, this.tf, earliestTime);
        if (rId !== this.reqId) return;
        if (!older || !older.length) {
          this._noMoreHistory = true;
          return;
        }
        const merged = DataFeed.sanitizeBars([...older, ...this.bars], this.sym, this.tf);
        if (merged.length <= this.bars.length) {
          this._noMoreHistory = true;
          return;
        }
        this.fullBars = merged;
        this.bars = [...merged];
        this.pushBarsToSeries();
      } catch (_) {
      } finally {
        this._loadingMoreHistory = false;
      }
    }

    bindViewportSyncWatchers() {
      if (!this.hostEl) return;
      const syncNow = () => {
        this._renderOverlay();
        this.updateJumpToLiveButtonVisibility();
        requestAnimationFrame(() => {
          this._renderOverlay();
          this.updateJumpToLiveButtonVisibility();
        });
      };
      this.hostEl.addEventListener('touchstart', syncNow, { passive: true });
      this.hostEl.addEventListener('touchmove', syncNow, { passive: true });
      this.hostEl.addEventListener('touchend', syncNow, { passive: true });
      this.hostEl.addEventListener('pointerdown', syncNow, { passive: true });
      this.hostEl.addEventListener('pointermove', (e) => {
        if (e.buttons > 0) syncNow();
      }, { passive: true });
      this.hostEl.addEventListener('wheel', syncNow, { passive: true });
    }

    resetPriceScale() {
      if (!this.chart) return;
      try {
        this.chart.priceScale('right').applyOptions({
          autoScale: true,
          scaleMargins: { top: 0.1, bottom: 0.1 }
        });
      } catch (_) {}
    }

    zoomByFactor(factor = 1.25) {
      if (!this.chart) return;
      const ts = this.chart.timeScale();
      const curSpacing = Number(ts.options().barSpacing) || 7;
      const nextSpacing = Math.max(1.5, Math.min(60, curSpacing * factor));
      ts.applyOptions({ barSpacing: nextSpacing });
      this.scheduleOverlayDraw();
    }

    createMainSeries() {
      if (!this.chart) return;
      if (this.mainSeries) {
        try { this.chart.removeSeries(this.mainSeries); } catch (_) {}
        this.mainSeries = null;
      }

      const stg = TVStore.settings;
      const meta = TVStore.getSymMeta(this.sym);
      const bullCol = stg.bodyBull || '#089981';
      const bearCol = stg.bodyBear || '#F23645';
      const wickBullCol = stg.wickBull || bullCol;
      const wickBearCol = stg.wickBear || bearCol;
      const priceFormat = {
        type: 'price',
        precision: meta.prec,
        minMove: Math.pow(10, -meta.prec)
      };

      const style = this.chartStyle || 'candles';

      if (style === 'line') {
        this.mainSeries = this.chart.addLineSeries({
          color: '#2962FF',
          lineWidth: 2,
          lastValueVisible: false,
          priceLineVisible: true,
          priceFormat
        });
      } else if (style === 'area') {
        this.mainSeries = this.chart.addAreaSeries({
          lineColor: '#2962FF',
          topColor: 'rgba(41, 98, 255, 0.32)',
          bottomColor: 'rgba(41, 98, 255, 0.02)',
          lineWidth: 2,
          lastValueVisible: false,
          priceLineVisible: true,
          priceFormat
        });
      } else if (style === 'baseline') {
        const mid = this.bars.length ? this.bars[Math.floor(this.bars.length / 2)].close : 100;
        this.mainSeries = this.chart.addBaselineSeries({
          baseValue: { type: 'price', price: mid },
          topLineColor: bullCol,
          topFillColor1: 'rgba(8, 153, 129, 0.28)',
          topFillColor2: 'rgba(8, 153, 129, 0.04)',
          bottomLineColor: bearCol,
          bottomFillColor1: 'rgba(242, 54, 69, 0.04)',
          bottomFillColor2: 'rgba(242, 54, 69, 0.28)',
          lastValueVisible: false,
          priceLineVisible: true,
          priceFormat
        });
      } else if (style === 'bars') {
        this.mainSeries = this.chart.addBarSeries({
          upColor: bullCol,
          downColor: bearCol,
          lastValueVisible: false,
          priceLineVisible: true,
          priceFormat
        });
      } else if (style === 'hollow') {
        this.mainSeries = this.chart.addCandlestickSeries({
          upColor: 'rgba(0, 0, 0, 0)',
          downColor: bearCol,
          borderVisible: true,
          borderUpColor: stg.borderBull || bullCol,
          borderDownColor: stg.borderBear || bearCol,
          wickVisible: stg.wickEnabled !== false,
          wickUpColor: wickBullCol,
          wickDownColor: wickBearCol,
          lastValueVisible: false,
          priceLineVisible: true,
          priceFormat
        });
      } else {
        this.mainSeries = this.chart.addCandlestickSeries({
          upColor: stg.bodyEnabled !== false ? bullCol : 'rgba(0,0,0,0)',
          downColor: stg.bodyEnabled !== false ? bearCol : 'rgba(0,0,0,0)',
          borderVisible: stg.borderEnabled !== false,
          borderUpColor: stg.borderBull || bullCol,
          borderDownColor: stg.borderBear || bearCol,
          wickVisible: stg.wickEnabled !== false,
          wickUpColor: wickBullCol,
          wickDownColor: wickBearCol,
          lastValueVisible: false,
          priceLineVisible: true,
          priceFormat
        });
      }

      this.pushBarsToSeries();
    }

    pushBarsToSeries() {
      if (!this.mainSeries) return;
      if (!this.bars.length) {
        this.mainSeries.setData([]);
        this.clearIndicatorSeries();
        this._renderOverlay();
        this.updateJumpToLiveButtonVisibility();
        return;
      }
      const style = this.chartStyle || 'candles';

      if (style === 'line' || style === 'area' || style === 'baseline') {
        this.mainSeries.setData(this.bars.map(b => ({ time: b.time, value: b.close })));
      } else if (style === 'heikin') {
        const ha = IndicatorsMath.toHeikinAshi(this.bars);
        this.mainSeries.setData(ha);
      } else {
        this.mainSeries.setData(this.bars);
      }
      this.syncIndicators();
      this._renderOverlay();
      this.updateJumpToLiveButtonVisibility();
    }

    applySeriesStyle() {
      this.createMainSeries();
    }

    applyChartThemeAndGrid() {
      if (!this.chart) return;
      const isLight = TVStore.theme === 'light';
      const bgColor = getActiveChartBgColor();
      const gridCol = TVStore.settings.showGrid !== false
        ? (isLight ? '#E4E0D8' : '#22242B')
        : 'rgba(0, 0, 0, 0)';

      if (this.el) this.el.style.background = bgColor;
      if (this.hostEl) this.hostEl.style.background = bgColor;

      this.chart.applyOptions({
        layout: {
          background: { type: 'solid', color: bgColor },
          textColor: isLight ? '#7D7A74' : '#8D8F99',
          attributionLogo: false
        },
        grid: {
          vertLines: { color: gridCol },
          horzLines: { color: gridCol }
        },
        crosshair: {
          vertLine: { labelBackgroundColor: isLight ? '#1B1B1F' : '#23252C' },
          horzLine: { labelBackgroundColor: isLight ? '#1B1B1F' : '#23252C' }
        },
        rightPriceScale: { borderColor: isLight ? '#DCD8CF' : '#2A2C35' },
        timeScale: { borderColor: isLight ? '#DCD8CF' : '#2A2C35' }
      });
      this.createMainSeries();
    }

    clearIndicatorSeries() {
      if (!this.chart) return;
      this.indicatorSeries.forEach(s => {
        try { this.chart.removeSeries(s); } catch (_) {}
      });
      this.indicatorSeries = [];
    }

    syncIndicators() {
      if (!this.chart) return;
      this.clearIndicatorSeries();
      if (!this.bars.length) return;

      const inds = TVStore.indicators || {};

      const addLine = (data, color, lineWidth = 1.6, priceScaleId = 'right') => {
        if (!data || !data.length) return;
        const s = this.chart.addLineSeries({
          color,
          lineWidth,
          priceScaleId,
          lastValueVisible: false,
          priceLineVisible: false
        });
        s.setData(data);
        this.indicatorSeries.push(s);
      };

      if (inds.ema9?.enabled) addLine(IndicatorsMath.calcEMA(this.bars, 9), '#06B6D4', 1.5);
      if (inds.ema20?.enabled) addLine(IndicatorsMath.calcEMA(this.bars, 20), '#2962FF', 1.6);
      if (inds.ema50?.enabled) addLine(IndicatorsMath.calcEMA(this.bars, 50), '#FF9800', 1.6);
      if (inds.ema200?.enabled) addLine(IndicatorsMath.calcEMA(this.bars, 200), '#E91E63', 1.8);
      if (inds.sma20?.enabled) addLine(IndicatorsMath.calcSMA(this.bars, 20), '#00BCD4', 1.6);
      if (inds.sma50?.enabled) addLine(IndicatorsMath.calcSMA(this.bars, 50), '#9C27B0', 1.6);

      if (inds.bb?.enabled) {
        const bb = IndicatorsMath.calcBollinger(this.bars, 20, 2);
        addLine(bb.upper, 'rgba(41, 98, 255, 0.75)', 1.2);
        addLine(bb.middle, '#FF9800', 1.2);
        addLine(bb.lower, 'rgba(41, 98, 255, 0.75)', 1.2);
      }

      if (inds.vwap?.enabled) addLine(IndicatorsMath.calcVWAP(this.bars), '#F59E0B', 1.7);

      if (inds.psar?.enabled) {
        const psarData = IndicatorsMath.calcPSAR(this.bars);
        const s = this.chart.addLineSeries({
          color: '#10B981',
          lineVisible: false,
          pointMarkersVisible: true,
          pointMarkersRadius: 2,
          lastValueVisible: false,
          priceLineVisible: false
        });
        s.setData(psarData);
        this.indicatorSeries.push(s);
      }

      if (inds.rsi?.enabled) {
        const rsiData = IndicatorsMath.calcRSI(this.bars, 14);
        const s = this.chart.addLineSeries({
          color: '#8B5CF6',
          lineWidth: 1.6,
          priceScaleId: 'osc_rsi',
          lastValueVisible: true,
          priceLineVisible: false
        });
        this.chart.priceScale('osc_rsi').applyOptions({
          scaleMargins: { top: 0.75, bottom: 0.02 }
        });
        s.setData(rsiData);
        this.indicatorSeries.push(s);
      }

      if (inds.macd?.enabled) {
        const { macdLine, sigLine } = IndicatorsMath.calcMACD(this.bars);
        this.chart.priceScale('osc_macd').applyOptions({
          scaleMargins: { top: 0.76, bottom: 0.02 }
        });
        addLine(macdLine, '#2962FF', 1.5, 'osc_macd');
        addLine(sigLine, '#FF9800', 1.4, 'osc_macd');
      }

      if (inds.atr?.enabled) {
        const atrData = IndicatorsMath.calcATR(this.bars, 14);
        this.chart.priceScale('osc_atr').applyOptions({
          scaleMargins: { top: 0.78, bottom: 0.02 }
        });
        addLine(atrData, '#F23645', 1.5, 'osc_atr');
      }

      if (inds.vol?.enabled) {
        const volSeries = this.chart.addHistogramSeries({
          priceFormat: { type: 'volume' },
          priceScaleId: 'vol_scale',
          lastValueVisible: false,
          priceLineVisible: false
        });
        this.chart.priceScale('vol_scale').applyOptions({
          scaleMargins: { top: 0.8, bottom: 0 }
        });
        volSeries.setData(this.bars.map(b => ({
          time: b.time,
          value: b.volume || 100,
          color: b.close >= b.open ? 'rgba(8, 153, 129, 0.45)' : 'rgba(242, 54, 69, 0.45)'
        })));
        this.indicatorSeries.push(volSeries);
      }

      if (inds.supertrend?.enabled && IndicatorsMath.calcSupertrend) {
        const st = IndicatorsMath.calcSupertrend(this.bars, 10, 3);
        if (st.dir.length) {
          const stSeries = this.chart.addLineSeries({
            color: '#089981',
            lineWidth: 2,
            lastValueVisible: false,
            priceLineVisible: false
          });
          stSeries.setData(st.dir.map(x => ({
            time: x.time,
            value: x.value,
            color: x.trend === 1 ? '#089981' : '#F23645'
          })));
          this.indicatorSeries.push(stSeries);
        }
      }

      if (inds.donchian?.enabled && IndicatorsMath.calcDonchian) {
        const dc = IndicatorsMath.calcDonchian(this.bars, 20);
        addLine(dc.upper, 'rgba(16, 185, 129, 0.8)', 1.2);
        addLine(dc.middle, 'rgba(148, 163, 184, 0.7)', 1.0);
        addLine(dc.lower, 'rgba(242, 54, 69, 0.8)', 1.2);
      }

      if (inds.keltner?.enabled && IndicatorsMath.calcKeltner) {
        const kc = IndicatorsMath.calcKeltner(this.bars, 20, 2);
        addLine(kc.upper, 'rgba(56, 189, 248, 0.75)', 1.2);
        addLine(kc.middle, '#38BDF8', 1.2);
        addLine(kc.lower, 'rgba(56, 189, 248, 0.75)', 1.2);
      }

      if (inds.ichimoku?.enabled && IndicatorsMath.calcIchimoku) {
        const ichi = IndicatorsMath.calcIchimoku(this.bars, 9, 26);
        addLine(ichi.tenkan, '#2962FF', 1.4);
        addLine(ichi.kijun, '#F23645', 1.5);
      }

      if (inds.pivots?.enabled && IndicatorsMath.calcDailyPivots) {
        const pv = IndicatorsMath.calcDailyPivots(this.bars);
        addLine(pv.p, '#F59E0B', 1.3);
        addLine(pv.r1, 'rgba(242, 54, 69, 0.75)', 1.1);
        addLine(pv.s1, 'rgba(8, 153, 129, 0.75)', 1.1);
      }

      if (inds.adx?.enabled && IndicatorsMath.calcADX) {
        const adxData = IndicatorsMath.calcADX(this.bars, 14);
        this.chart.priceScale('osc_adx').applyOptions({ scaleMargins: { top: 0.77, bottom: 0.02 } });
        addLine(adxData, '#EC4899', 1.6, 'osc_adx');
      }

      if (inds.stoch?.enabled && IndicatorsMath.calcStochastic) {
        const stc = IndicatorsMath.calcStochastic(this.bars, 14, 3);
        this.chart.priceScale('osc_stoch').applyOptions({ scaleMargins: { top: 0.76, bottom: 0.02 } });
        addLine(stc.kLine, '#06B6D4', 1.4, 'osc_stoch');
        addLine(stc.dLine, '#F97316', 1.3, 'osc_stoch');
      }

      this._renderOverlay();
    }

    renderSessionAndKillzoneOverlays(plot) {
      const inds = TVStore.indicators || {};
      const showSess = !!inds.sessions?.enabled;
      const showKz = !!inds.killzones?.enabled;
      const showPdhl = !!inds.pdhl?.enabled;
      if (!showSess && !showKz && !showPdhl) return;
      if (!this.bars || !this.bars.length || !this.chart || !this.mainSeries) return;

      const ctx = this.ctx;
      const ts = this.chart.timeScale();
      const isDark = TVStore.theme !== 'light';
      const tfSec = Number(this.tf) || 300;
      const vr = ts.getVisibleLogicalRange();
      const startIdx = Math.max(0, Math.floor((vr ? vr.from : 0) - 20));
      const endIdx = Math.min(this.bars.length - 1, Math.ceil((vr ? vr.to : this.bars.length - 1) + 20));

      const drawSessionBoxes = (defs, isKillzone) => {
        if (tfSec >= 86400) return; // intraday sessions only
        for (const def of defs) {
          let active = null;
          const boxes = [];
          for (let i = startIdx; i <= endIdx; i++) {
            const b = this.bars[i];
            const d = new Date(b.time * 1000);
            const h = d.getUTCHours() + d.getUTCMinutes() / 60;
            const inWin = h >= def.startH && h < def.endH;
            const dayId = Math.floor(b.time / 86400);
            if (inWin) {
              if (!active || active.dayId !== dayId) {
                if (active) boxes.push(active);
                active = { dayId, i1: i, i2: i, high: b.high, low: b.low };
              } else {
                active.i2 = i;
                if (b.high > active.high) active.high = b.high;
                if (b.low < active.low) active.low = b.low;
              }
            } else if (active) {
              boxes.push(active);
              active = null;
            }
          }
          if (active) boxes.push(active);

          for (const bx of boxes) {
            const x1 = ts.logicalToCoordinate(bx.i1);
            const x2 = ts.logicalToCoordinate(bx.i2);
            const yTop = this.mainSeries.priceToCoordinate(bx.high);
            const yBot = this.mainSeries.priceToCoordinate(bx.low);
            if (x1 == null || x2 == null || yTop == null || yBot == null) continue;
            const rx = Math.min(x1, x2) - 2;
            const rw = Math.max(6, Math.abs(x2 - x1) + 4);
            const ry = Math.min(yTop, yBot);
            const rh = Math.max(6, Math.abs(yBot - yTop));

            ctx.save();
            ctx.fillStyle = def.fill;
            if (isKillzone) {
              ctx.fillRect(rx, 0, rw, plot.bottom);
              ctx.fillStyle = def.border;
              ctx.font = 'bold 8px sans-serif';
              ctx.textAlign = 'left';
              ctx.textBaseline = 'top';
              ctx.fillText(def.label, rx + 3, 6);
            } else {
              ctx.fillRect(rx, ry, rw, rh);
              ctx.strokeStyle = def.border;
              ctx.lineWidth = 1;
              ctx.setLineDash([3, 3]);
              ctx.strokeRect(rx, ry, rw, rh);
              ctx.setLineDash([]);
              ctx.fillStyle = def.border;
              ctx.font = 'bold 8.5px sans-serif';
              ctx.textAlign = 'left';
              ctx.textBaseline = 'bottom';
              ctx.fillText(def.label, rx + 3, Math.max(12, ry - 2));
            }
            ctx.restore();
          }
        }
      };

      if (showSess) {
        drawSessionBoxes([
          { label: 'ASIA', startH: 0, endH: 8, fill: isDark ? 'rgba(99, 102, 241, 0.10)' : 'rgba(99, 102, 241, 0.08)', border: isDark ? 'rgba(129, 140, 248, 0.75)' : 'rgba(79, 70, 229, 0.75)' },
          { label: 'LONDON', startH: 7, endH: 16, fill: isDark ? 'rgba(16, 185, 129, 0.10)' : 'rgba(16, 185, 129, 0.08)', border: isDark ? 'rgba(52, 211, 153, 0.75)' : 'rgba(5, 150, 105, 0.75)' },
          { label: 'NY', startH: 12, endH: 21, fill: isDark ? 'rgba(245, 158, 11, 0.10)' : 'rgba(245, 158, 11, 0.08)', border: isDark ? 'rgba(251, 191, 36, 0.75)' : 'rgba(217, 119, 6, 0.75)' }
        ], false);
      }

      if (showKz) {
        drawSessionBoxes([
          { label: 'LDN KZ', startH: 7, endH: 10, fill: 'rgba(16, 185, 129, 0.07)', border: '#10B981' },
          { label: 'NY AM KZ', startH: 12, endH: 15, fill: 'rgba(245, 158, 11, 0.07)', border: '#F59E0B' },
          { label: 'NY PM KZ', startH: 18, endH: 20, fill: 'rgba(168, 85, 247, 0.07)', border: '#A855F7' }
        ], true);
      }

      if (showPdhl && IndicatorsMath.calcDailyPivots) {
        const pv = IndicatorsMath.calcDailyPivots(this.bars);
        const meta = TVStore.getSymMeta(this.sym);
        const drawLvl = (price, lbl, col) => {
          if (price == null || !isFinite(price)) return;
          const py = this.mainSeries.priceToCoordinate(price);
          if (py == null || py < 4 || py > plot.bottom - 4) return;
          ctx.save();
          ctx.strokeStyle = col;
          ctx.lineWidth = 1;
          ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(plot.right, py); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = col;
          ctx.font = 'bold 8.5px monospace';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'bottom';
          ctx.fillText(`${lbl} ${Number(price).toFixed(meta.prec)}`, plot.right - 6, py - 2);
          ctx.restore();
        };
        drawLvl(pv.pdh, 'PDH', isDark ? '#F87171' : '#DC2626');
        drawLvl(pv.pdl, 'PDL', isDark ? '#34D399' : '#059669');
      }
    }

    enterReplaySelectMode() {
      if (!this.fullBars.length) return;
      this.stopReplayTimer();
      this.replayActive = true;
      this.replaySelecting = true;
      this.replayPlaying = false;
      this.bars = [...this.fullBars];
      this.pushBarsToSeries();
      const plot = this.getPlotBounds();
      this.crosshairPos = { x: plot.right * 0.65, y: plot.bottom * 0.5 };
      this.syncOverlayInteractivity();
      this.scheduleOverlayDraw();
    }

    setReplayCutAtScreenX(sx) {
      if (!this.fullBars.length || !this.chart) return;
      const ts = this.chart.timeScale();
      const logical = ts.coordinateToLogical(sx);
      let cutIdx = Math.floor(this.fullBars.length * 0.7);
      if (logical !== null && isFinite(logical)) {
        cutIdx = Math.max(5, Math.min(this.fullBars.length - 1, Math.round(logical)));
      }
      this.replayIdx = cutIdx;
      this.replaySelecting = false;
      this.crosshairPos = null;
      this.bars = this.fullBars.slice(0, this.replayIdx + 1);
      this.pushBarsToSeries();
      this.syncOverlayInteractivity();
      this.scheduleOverlayDraw();
      window.TVUI?.updateReplayBarUI?.();
    }

    stepReplayForward() {
      if (!this.replayActive || !this.fullBars.length) return false;
      if (this.replayIdx < this.fullBars.length - 1) {
        this.replayIdx++;
        this.bars = this.fullBars.slice(0, this.replayIdx + 1);
        this.pushBarsToSeries();
        this.scheduleOverlayDraw();
        try { window.NoxReplayScore?.onReplayBar?.(this.bars[this.bars.length - 1], this); } catch (_) {}
        return true;
      } else {
        this.stopReplayTimer();
        this.replayPlaying = false;
        window.TVUI?.updateReplayBarUI?.();
        window.TVUI?.toast?.('Replay finished');
        return false;
      }
    }

    stopReplayTimer() {
      if (this.replayTimer) {
        clearInterval(this.replayTimer);
        this.replayTimer = null;
      }
    }

    toggleReplayPlay() {
      if (!this.replayActive || this.replaySelecting) return;
      this.replayPlaying = !this.replayPlaying;
      this.stopReplayTimer();
      if (this.replayPlaying) {
        const speeds = [900, 450, 200, 90];
        const delay = speeds[this.replaySpeedIdx % speeds.length];
        this.replayTimer = setInterval(() => {
          this.stepReplayForward();
        }, delay);
      }
      window.TVUI?.updateReplayBarUI?.();
    }

    cycleReplaySpeed() {
      const labels = ['1x', '2x', '5x', '10x'];
      this.replaySpeedIdx = (this.replaySpeedIdx + 1) % labels.length;
      if (this.replayPlaying) {
        this.toggleReplayPlay();
        this.toggleReplayPlay();
      }
      return labels[this.replaySpeedIdx];
    }

    exitReplayMode() {
      this.stopReplayTimer();
      this.replayActive = false;
      this.replaySelecting = false;
      this.replayPlaying = false;
      this.replayIdx = -1;
      this.crosshairPos = null;
      if (this.fullBars.length) {
        this.bars = [...this.fullBars];
        this.pushBarsToSeries();
      }
      this.syncOverlayInteractivity();
      this.scheduleOverlayDraw();
    }

    getCurrentCandleSpanSec() {
      const fallbackTf = Math.max(60, Number(this.tf) || 60);
      if (!this.bars || this.bars.length < 2) return fallbackTf;
      let totalDiff = 0;
      let count = 0;
      const sampleCount = Math.min(20, this.bars.length - 1);
      for (let i = this.bars.length - sampleCount; i < this.bars.length; i++) {
        const d = this.bars[i].time - this.bars[i - 1].time;
        if (d > 0 && (fallbackTf >= 86400 || d <= fallbackTf * 4)) {
          totalDiff += d;
          count++;
        }
      }
      return count > 0 ? Math.max(60, totalDiff / count) : fallbackTf;
    }

    applyMagnetSnap(sx, sy) {
      if (!TVStore.magnetMode || !this.chart || !this.mainSeries || !this.bars.length) {
        return { x: sx, y: sy };
      }
      const ts = this.chart.timeScale();
      const logical = ts.coordinateToLogical(sx);
      if (logical === null || !isFinite(logical)) return { x: sx, y: sy };
      const idx = Math.max(0, Math.min(this.bars.length - 1, Math.round(logical)));
      const bar = this.bars[idx];
      if (!bar) return { x: sx, y: sy };

      const barX = ts.logicalToCoordinate(idx);
      const candidates = [bar.open, bar.high, bar.low, bar.close];
      let bestY = sy;
      let bestDist = 26;
      candidates.forEach(pxVal => {
        const py = this.mainSeries.priceToCoordinate(pxVal);
        if (py !== null && isFinite(py)) {
          const dist = Math.abs(py - sy);
          if (dist < bestDist) {
            bestDist = dist;
            bestY = py;
          }
        }
      });

      const snappedX = (barX !== null && isFinite(barX) && Math.abs(barX - sx) <= 22) ? barX : sx;
      return { x: snappedX, y: bestY };
    }

    screenToAnchor(sx, sy, skipMagnet = false) {
      const snapped = skipMagnet ? { x: sx, y: sy } : this.applyMagnetSnap(sx, sy);
      const effX = snapped.x;
      const effY = snapped.y;

      const { w: W, h: H } = this.getPaneDimensions();
      const stepSec = this.getCurrentCandleSpanSec();
      const nx = effX / Math.max(1, W);
      const ny = effY / Math.max(1, H);

      let price = null;
      let time = null;
      let futureBars = 0;

      if (this.mainSeries && this.chart) {
        const p = this.mainSeries.coordinateToPrice(effY);
        if (p !== null && isFinite(p)) {
          price = Number(p);
        } else if (this.bars.length) {
          const refBar = this.bars[this.bars.length - 1];
          const midY = H * 0.5;
          const stepPx = Math.max(20, refBar.close * 0.002);
          price = Number((refBar.close + ((midY - effY) / 40) * stepPx).toFixed(6));
        }

        const ts = this.chart.timeScale();
        const logical = ts.coordinateToLogical(effX);

        if (logical !== null && isFinite(logical) && this.bars.length) {
          const lastIdx = this.bars.length - 1;
          const firstBar = this.bars[0];
          const lastBar = this.bars[lastIdx];

          if (logical >= lastIdx) {
            futureBars = logical - lastIdx;
            time = Math.round(lastBar.time + futureBars * stepSec);
          } else if (logical <= 0) {
            futureBars = logical - lastIdx;
            time = Math.round(firstBar.time + logical * stepSec);
          } else {
            const nearestIdx = Math.max(0, Math.min(lastIdx, Math.round(logical)));
            time = this.bars[nearestIdx].time;
            futureBars = nearestIdx - lastIdx;
          }
        }
      }

      return { nx, ny, price, time, futureBars, baseTf: stepSec };
    }

    anchorToScreen(anchor) {
      const { h: H } = this.getPaneDimensions();
      const stepSec = this.getCurrentCandleSpanSec();
      let sx = null;
      let sy = (anchor.ny ?? 0.5) * H;

      if (this.mainSeries && anchor.price != null && isFinite(anchor.price)) {
        const py = this.mainSeries.priceToCoordinate(anchor.price);
        if (py !== null && isFinite(py)) {
          sy = py;
        }
      }

      if (this.chart && anchor.time != null && this.bars.length) {
        const ts = this.chart.timeScale();
        const rawTime = Number(anchor.time);
        const lastIdx = this.bars.length - 1;
        const firstBar = this.bars[0];
        const lastBar = this.bars[lastIdx];

        if (rawTime > lastBar.time) {
          const extraBars = Math.round((rawTime - lastBar.time) / stepSec);
          const lx = ts.logicalToCoordinate(lastIdx + extraBars);
          if (lx !== null && isFinite(lx)) sx = lx;
        } else if (rawTime < firstBar.time) {
          const pastBars = Math.round((rawTime - firstBar.time) / stepSec);
          const lx = ts.logicalToCoordinate(pastBars);
          if (lx !== null && isFinite(lx)) sx = lx;
        } else {
          const idx = this.findNearestBarIndex(rawTime);
          const bar = this.bars[idx];
          const px = ts.timeToCoordinate(bar.time);
          if (px !== null && isFinite(px)) {
            sx = px;
          } else {
            const lx = ts.logicalToCoordinate(idx);
            if (lx !== null && isFinite(lx)) sx = lx;
          }
        }
      }

      return { x: sx, y: sy };
    }

    findNearestBarIndex(targetTime) {
      const arr = this.bars;
      if (!arr.length) return 0;
      let lo = 0, hi = arr.length - 1;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid].time < targetTime) lo = mid + 1;
        else hi = mid;
      }
      if (lo > 0 && Math.abs(arr[lo - 1].time - targetTime) < Math.abs(arr[lo].time - targetTime)) {
        return lo - 1;
      }
      return lo;
    }

    getDrawingPointsPx(d) {
      const a1 = this.anchorToScreen({ nx: d.x1, ny: d.y1, price: d.p1, time: d.t1, futureBars: d.fb1, baseTf: d.baseTf });
      const rawT2 = d.t2 != null ? d.t2 : d.t1;
      const rawP2 = d.p2 != null ? d.p2 : d.p1;
      const a2 = this.anchorToScreen({ nx: d.x2 ?? d.x1, ny: d.y2 ?? d.y1, price: rawP2, time: rawT2, futureBars: d.fb2 ?? d.fb1, baseTf: d.baseTf });
      const rawP3 = d.p3 != null ? d.p3 : rawP2;
      const a3 = this.anchorToScreen({ nx: d.x2 ?? d.x1, ny: d.y3 ?? d.y1, price: rawP3, time: rawT2, futureBars: d.fb2 ?? d.fb1, baseTf: d.baseTf });
      return {
        x1: a1.x,
        y1: a1.y,
        x2: a2.x !== null ? a2.x : a1.x,
        y2: a2.y,
        y3: a3.y
      };
    }

    isDrawingVisibleOnCurrentTf(d) {
      if (!d || d.hidden || TVStore.allDrawingsHidden) return false;
      if (d.visibleAllTfs === false && Array.isArray(d.visibleTfs)) {
        return d.visibleTfs.map(String).includes(String(this.tf));
      }
      return true;
    }

    evaluatePositionState(d, fallbackX2, fallbackY2, fallbackY3) {
      const isLong = d.type === 'long';
      const entryPx = Number(d.p1 ?? 0);
      const tpPx = Number(d.p2 ?? entryPx);
      const slPx = Number(d.p3 ?? entryPx);

      const startX = x1Fallback(this, d);
      const minBoxEndX = startX + 6;
      const plannedEndX = Math.max(minBoxEndX, fallbackX2);

      const lastBar = this.bars.length ? this.bars[this.bars.length - 1] : null;
      const rawLastPx = (lastBar && this.chart) ? this.chart.timeScale().logicalToCoordinate(this.bars.length - 1) : null;
      const lastCandleX = (rawLastPx !== null && isFinite(rawLastPx)) ? rawLastPx : startX;

      const startTime = d.t1 != null ? Number(d.t1) : null;
      const isFutureOnly = Boolean(
        !this.bars.length ||
        (lastBar && (
          (startTime != null && startTime > lastBar.time) ||
          (rawLastPx !== null && isFinite(rawLastPx) && startX > rawLastPx + 2)
        ))
      );

      if (isFutureOnly || !this.chart || !this.mainSeries || entryPx <= 0) {
        return {
          isLong,
          entryPx,
          tpPx,
          slPx,
          startX,
          plannedEndX,
          isFutureOnly: true,
          hasActiveHighlight: false,
          activeSide: null,
          hitSide: null,
          dottedEndX: startX,
          dottedEndY: fallbackY2,
          highlightEndX: startX
        };
      }

      const effStartTime = startTime != null ? startTime : this.bars[Math.max(0, this.bars.length - 12)].time;
      const startIdx = this.findNearestBarIndex(effStartTime);

      let entryTriggered = false;
      let lastInsideBar = null;
      let lastInsideX = startX;
      let hitSide = null;
      let hitX = plannedEndX;
      let hitPrice = isLong ? tpPx : slPx;

      for (let i = Math.max(0, startIdx); i < this.bars.length; i++) {
        const b = this.bars[i];
        if (b.time < effStartTime && i !== startIdx) continue;

        const bx = this.chart.timeScale().logicalToCoordinate(i);
        if (bx !== null && isFinite(bx) && bx > plannedEndX + 1) {
          break;
        }

        if (!entryTriggered) {
          if (b.low <= entryPx && b.high >= entryPx) {
            entryTriggered = true;
          } else {
            continue;
          }
        }

        lastInsideBar = b;
        if (bx !== null && isFinite(bx)) {
          lastInsideX = Math.max(minBoxEndX, Math.min(plannedEndX, bx));
        }

        const tpHit = isLong ? (b.high >= tpPx) : (b.low <= tpPx);
        const slHit = isLong ? (b.low <= slPx) : (b.high >= slPx);

        if (tpHit || slHit) {
          if (tpHit && slHit) {
            hitSide = Math.abs(b.open - tpPx) <= Math.abs(b.open - slPx) ? 'TP' : 'SL';
          } else {
            hitSide = tpHit ? 'TP' : 'SL';
          }
          hitPrice = hitSide === 'TP' ? tpPx : slPx;
          if (bx !== null && isFinite(bx)) {
            hitX = Math.max(minBoxEndX, Math.min(plannedEndX, bx));
          }
          break;
        }
      }

      if (!entryTriggered) {
        return {
          isLong,
          entryPx,
          tpPx,
          slPx,
          startX,
          plannedEndX,
          isFutureOnly: true,
          hasActiveHighlight: false,
          activeSide: null,
          hitSide: null,
          dottedEndX: startX,
          dottedEndY: fallbackY2,
          highlightEndX: startX
        };
      }

      const refBar = lastInsideBar || lastBar;
      let activeSide = hitSide;
      if (!activeSide && refBar) {
        activeSide = isLong
          ? (refBar.close >= entryPx ? 'TP' : 'SL')
          : (refBar.close <= entryPx ? 'TP' : 'SL');
      }
      if (!activeSide) activeSide = 'TP';

      const liveCandleX = Math.max(minBoxEndX, Math.min(plannedEndX, Math.min(lastCandleX, lastInsideX)));
      const clampedEndX = Math.max(minBoxEndX, Math.min(plannedEndX, hitSide ? hitX : liveCandleX));
      const highlightEndX = hitSide ? clampedEndX : plannedEndX;

      const dottedPrice = hitSide
        ? hitPrice
        : (refBar ? refBar.close : entryPx);
      const rawDottedY = (this.mainSeries && isFinite(dottedPrice))
        ? (this.mainSeries.priceToCoordinate(dottedPrice) ?? fallbackY2)
        : fallbackY2;

      const minBoxY = Math.min(fallbackY2, fallbackY3);
      const maxBoxY = Math.max(fallbackY2, fallbackY3);
      const dottedEndY = Math.max(minBoxY, Math.min(maxBoxY, rawDottedY));

      return {
        isLong,
        entryPx,
        tpPx,
        slPx,
        startX,
        plannedEndX,
        isFutureOnly: false,
        hasActiveHighlight: true,
        activeSide,
        hitSide,
        dottedEndX: clampedEndX,
        dottedEndY,
        highlightEndX
      };
    }

    drawRotatedLineWithTextGap(ctx, d, x1, y1, x2, y2, segX1, segY1, segX2, segY2) {
      const isAlertLine = Boolean(d.isPriceAlert);
      const isSelected = d.id === this.selectedDrawingId;
      const hasText = Boolean(d.text && d.text.trim().length > 0 && (!isAlertLine || isSelected));
      const fs = this.getScaledFontSize(d.fontSize || 12, 5, 28);
      const weight = d.textBold !== false ? 'bold ' : '';
      const italic = d.textItalic ? 'italic ' : '';
      const txtCol = d.textColor || d.color || '#2962FF';

      ctx.save();
      ctx.font = `${italic}${weight}${fs}px sans-serif`;

      const hAlign = d.textHAlign || 'center';
      const vAlign = d.textVAlign || 'middle';
      const dx = x2 - x1;
      const dy = y2 - y1;
      const angle = Math.atan2(dy, dx);

      let leftPt = { x: x1, y: y1 };
      let rightPt = { x: x2, y: y2 };
      if (x2 < x1) {
        leftPt = { x: x2, y: y2 };
        rightPt = { x: x1, y: y1 };
      }

      let anchorX = (x1 + x2) / 2;
      let anchorY = (y1 + y2) / 2;
      let textAlignMode = 'center';

      if (hAlign === 'left') {
        anchorX = leftPt.x;
        anchorY = leftPt.y;
        textAlignMode = 'left';
      } else if (hAlign === 'right') {
        anchorX = rightPt.x;
        anchorY = rightPt.y;
        textAlignMode = 'right';
      }

      const perpOffset = vAlign === 'top' ? -(fs * 0.55) : (vAlign === 'bottom' ? (fs * 0.55) : 0);
      const nx = -Math.sin(angle);
      const ny = Math.cos(angle);
      const textCx = anchorX + nx * perpOffset;
      const textCy = anchorY + ny * perpOffset;

      if (hasText && vAlign === 'middle') {
        const measuredW = ctx.measureText(d.text).width;
        const textW = measuredW + Math.max(4, fs * 0.3);
        const textH = fs + 2;
        const plot = this.getPlotBounds();
        let rectOffsetX = -textW / 2;
        if (hAlign === 'left') rectOffsetX = 0;
        else if (hAlign === 'right') rectOffsetX = -textW;

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, plot.right, plot.bottom);
        ctx.translate(textCx, textCy);
        ctx.rotate(angle);
        ctx.rect(rectOffsetX, -textH / 2, textW, textH);
        ctx.clip('evenodd');

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        ctx.scale(dpr, dpr);
        ctx.beginPath();
        ctx.moveTo(segX1, segY1);
        ctx.lineTo(segX2, segY2);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.beginPath();
        ctx.moveTo(segX1, segY1);
        ctx.lineTo(segX2, segY2);
        ctx.stroke();
      }

      if (hasText) {
        ctx.save();
        ctx.setLineDash([]);
        ctx.fillStyle = txtCol;
        ctx.translate(textCx, textCy);
        let drawAngle = angle;
        let finalAlign = textAlignMode;
        if (drawAngle > Math.PI / 2) {
          drawAngle -= Math.PI;
          if (finalAlign === 'left') finalAlign = 'right';
          else if (finalAlign === 'right') finalAlign = 'left';
        } else if (drawAngle < -Math.PI / 2) {
          drawAngle += Math.PI;
          if (finalAlign === 'left') finalAlign = 'right';
          else if (finalAlign === 'right') finalAlign = 'left';
        }
        ctx.rotate(drawAngle);
        ctx.textAlign = finalAlign;
        ctx.textBaseline = 'middle';
        ctx.fillText(d.text, 0, 0);
        ctx.restore();
      }

      ctx.restore();
    }

    drawBoxTextAligned(ctx, d, rx, ry, rw, rh) {
      if (!d.text || !d.text.trim()) return;
      const fs = this.getScaledFontSize(d.fontSize || 12, 5, 28);
      const weight = d.textBold !== false ? 'bold ' : '';
      const italic = d.textItalic ? 'italic ' : '';
      const txtCol = d.textColor || d.color || '#2962FF';
      const hAlign = d.textHAlign || 'center';
      const vAlign = d.textVAlign || 'middle';
      const pad = 1;

      ctx.save();
      ctx.setLineDash([]);
      ctx.font = `${italic}${weight}${fs}px sans-serif`;
      ctx.fillStyle = txtCol;

      let tx = rx + rw / 2;
      if (hAlign === 'left') {
        tx = rx + pad;
        ctx.textAlign = 'left';
      } else if (hAlign === 'right') {
        tx = rx + rw - pad;
        ctx.textAlign = 'right';
      } else {
        ctx.textAlign = 'center';
      }

      let ty = ry + rh / 2;
      if (vAlign === 'top') {
        ty = ry + pad;
        ctx.textBaseline = 'top';
      } else if (vAlign === 'bottom') {
        ty = ry + rh - pad;
        ctx.textBaseline = 'bottom';
      } else {
        ctx.textBaseline = 'middle';
      }

      ctx.fillText(d.text, tx, ty);
      ctx.restore();
    }

    renderSelectedDrawingAxisBadges(plot) {
      if (!this.selectedDrawingId || !this.bars.length) return;
      const d = this.drawings.find(x => x.id === this.selectedDrawingId);
      if (!d || !this.isDrawingVisibleOnCurrentTf(d)) return;

      const meta = TVStore.getSymMeta(this.sym);
      const scaleX = plot.right + 1;
      const scaleW = Math.max(60, plot.totalW - scaleX - 1);
      const ctx = this.ctx;
      const { x1, y1, x2, y2, y3 } = this.getDrawingPointsPx(d);

      const drawAxisPriceBadge = (py, val) => {
        if (py == null || !isFinite(py) || val == null || !isFinite(Number(val))) return;
        const clampedY = Math.max(10, Math.min(plot.bottom - 10, py));
        ctx.save();
        ctx.fillStyle = '#000000';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(scaleX, clampedY - 9, scaleW, 18, 2);
        } else {
          ctx.rect(scaleX, clampedY - 9, scaleW, 18);
        }
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 10.5px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(Number(val).toFixed(meta.prec), scaleX + scaleW / 2, clampedY);
        ctx.restore();
      };

      const drawAxisTimeBadge = (sx, tVal) => {
        if (sx == null || !isFinite(sx) || tVal == null || !isFinite(Number(tVal))) return;
        const timeStr = formatISTCrosshairTime(Number(tVal));
        ctx.save();
        ctx.font = '600 10.5px sans-serif';
        const tw = Math.max(114, ctx.measureText(timeStr).width + 14);
        const th = Math.max(20, plot.totalH - plot.bottom - 1);
        const bx = Math.max(2, Math.min(plot.right - tw - 2, sx - tw / 2));
        const by = plot.bottom + 1;
        ctx.fillStyle = '#000000';
        ctx.fillRect(bx, by, tw, th);
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(timeStr, bx + tw / 2, by + th / 2);
        ctx.restore();
      };

      if (d.type === 'long' || d.type === 'short') {
        const drawPosBadge = (py, val, bgCol) => {
          if (py == null || !isFinite(py) || val == null || !isFinite(Number(val))) return;
          const clampedY = Math.max(10, Math.min(plot.bottom - 10, py));
          ctx.save();
          ctx.fillStyle = bgCol;
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(scaleX, clampedY - 9, scaleW, 18, 2);
          } else {
            ctx.rect(scaleX, clampedY - 9, scaleW, 18);
          }
          ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 10.5px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(Number(val).toFixed(meta.prec), scaleX + scaleW / 2, clampedY);
          ctx.restore();
        };

        drawPosBadge(y2, d.p2, '#089981');
        drawPosBadge(y1, d.p1, '#787B86');
        drawPosBadge(y3, d.p3, '#787B86');
      } else {
        if (y1 != null && y2 != null && isFinite(y1) && isFinite(y2) && Math.abs(y2 - y1) > 2) {
          ctx.save();
          ctx.fillStyle = 'rgba(120, 123, 134, 0.16)';
          ctx.fillRect(scaleX, Math.min(y1, y2), scaleW, Math.abs(y2 - y1));
          ctx.restore();
        }

        if (d.p1 != null) drawAxisPriceBadge(y1, d.p1);
        if (d.p2 != null && d.type !== 'hline' && d.type !== 'hray' && d.type !== 'vline' && d.type !== 'crossline' && !SINGLE_PT_TOOLS.has(d.type)) {
          drawAxisPriceBadge(y2, d.p2);
        }
      }

      if (d.type !== 'hline' && d.type !== 'hray') {
        if (x1 != null && x2 != null && isFinite(x1) && isFinite(x2) && Math.abs(x2 - x1) > 2 && d.type !== 'vline' && d.type !== 'crossline' && !SINGLE_PT_TOOLS.has(d.type)) {
          ctx.save();
          ctx.fillStyle = 'rgba(120, 123, 134, 0.16)';
          ctx.fillRect(Math.min(x1, x2), plot.bottom + 1, Math.abs(x2 - x1), Math.max(20, plot.totalH - plot.bottom - 1));
          ctx.restore();
        }
        if (d.t1 != null) drawAxisTimeBadge(x1, d.t1);
        if (d.t2 != null && d.type !== 'vline' && d.type !== 'crossline' && !SINGLE_PT_TOOLS.has(d.type)) {
          drawAxisTimeBadge(x2, d.t2);
        }
      }
    }

    renderCandleCountdownBelowPrice(plot) {
      if (!this.bars.length || !this.mainSeries) return;
      const lastBar = this.bars[this.bars.length - 1];
      let py = this.mainSeries.priceToCoordinate(lastBar.close);
      if (py === null || !isFinite(py)) {
        py = plot.bottom * 0.5;
      }

      const meta = TVStore.getSymMeta(this.sym);
      const isClosed = DataFeed.isSymbolMarketClosed(this.sym);
      const isBull = lastBar.close >= lastBar.open;
      const badgeBg = isClosed
        ? '#5D606B'
        : (isBull ? (TVStore.settings.bodyBull || '#089981') : (TVStore.settings.bodyBear || '#F23645'));

      const priceText = Number(lastBar.close).toFixed(meta.prec);
      const timerText = isClosed ? 'CLOSED' : formatRemainingCloseTime(lastBar.time, this.tf);

      const scaleX = plot.right + 1;
      const scaleW = Math.max(60, plot.totalW - scaleX - 1);
      const totalH = 31;
      const boxY = Math.min(plot.bottom - totalH - 1, Math.max(plot.top + 1, py - 10));

      const ctx = this.ctx;
      ctx.save();
      ctx.fillStyle = badgeBg;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(scaleX, boxY, scaleW, totalH, 3);
      } else {
        ctx.rect(scaleX, boxY, scaleW, totalH);
      }
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = 'bold 11px monospace';
      ctx.fillText(priceText, scaleX + scaleW / 2, boxY + 9);

      ctx.font = '600 10px monospace';
      ctx.fillText(timerText, scaleX + scaleW / 2, boxY + 23);
      ctx.restore();
    }

    isDrawingModeActive() {
      const t = TVStore.activeTool;
      return t && t !== 'cursor';
    }

    syncOverlayInteractivity() {
      if (!this.canvas) return;
      const interactive = this.isDrawingModeActive() || Boolean(this.selectedDrawingId) || this.replaySelecting;
      this.canvas.classList.toggle('interactive', interactive);
    }

    resetActivePlacement() {
      this.draftDrawing = null;
      this.activeMultiDrawing = null;
      this.crosshairPos = null;
      this.handleDragPos = null;
      this.placementStep = 0;
      document.getElementById('multiPtFinishBar')?.classList.add('hidden');
      document.getElementById('toolPlaceBanner')?.classList.add('hidden');
      this.scheduleOverlayDraw();
    }

    scheduleOverlayDraw() {
      this.syncOverlayInteractivity();
      this._renderOverlay();
      if (this._rafScheduled) return;
      this._rafScheduled = true;
      requestAnimationFrame(() => {
        this._rafScheduled = false;
        this._renderOverlay();
      });
    }

    renderDrawings() {
      this._renderOverlay();
    }

    pushHistory(beforeSnap = null) {
      TVHistory.saveBefore(this, beforeSnap ? JSON.parse(beforeSnap) : this.drawings);
    }

    undo() {
      return TVHistory.undo(this);
    }

    redo() {
      return TVHistory.redo(this);
    }

    completeActiveMultiDrawing() {
      if (!this.activeMultiDrawing) return;
      const doneObj = this.activeMultiDrawing;
      this.activeMultiDrawing = null;
      this.crosshairPos = null;
      this.handleDragPos = null;
      this.placementStep = 0;
      document.getElementById('multiPtFinishBar')?.classList.add('hidden');
      document.getElementById('toolPlaceBanner')?.classList.add('hidden');
      if (doneObj.pts && doneObj.pts.length >= 2) {
        const beforeSnap = [...this.drawings];
        this.drawings.push(doneObj);
        TVHistory.saveBefore(this, beforeSnap);
        this.saveDrawings();
        this.selectedDrawingId = doneObj.id;
        window.TVUI?.updateObjectEditBar?.();
      }
      if (!TVStore.keepDrawingMode) {
        window.TVUI?.setActiveTool?.('cursor');
      } else {
        const plot = this.getPlotBounds();
        this.crosshairPos = { x: plot.right * 0.5, y: plot.bottom * 0.5 };
      }
      this._renderOverlay();
    }

    cancelActiveMultiDrawing() {
      this.resetActivePlacement();
      window.TVUI?.setActiveTool?.('cursor');
    }

    loadStoredMeta() {
      this.drawings = TVStore.getDrawings(this.sym);
      this.selectedDrawingId = null;
      this.resetActivePlacement();
      window.TVUI?.updateObjectEditBar?.();
      this._renderOverlay();
    }

    saveDrawings() {
      TVStore.setDrawings(this.sym, this.drawings);
      window.TVUI?.updateMenuProfileStats?.();
    }

    resize(forceApply = false) {
      if (!this.el || this.el.classList.contains('hidden')) return;
      const { w, h } = this.getPaneDimensions();

      if (this.chart && (forceApply || w !== this._lastSizedW || h !== this._lastSizedH)) {
        this._lastSizedW = w;
        this._lastSizedH = h;
        this.chart.applyOptions({ width: w, height: h });
      }
      if (this.canvas && this.ctx) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetCw = Math.floor(w * dpr);
        const targetCh = Math.floor(h * dpr);
        if (this.canvas.width !== targetCw || this.canvas.height !== targetCh) {
          this.canvas.width = targetCw;
          this.canvas.height = targetCh;
        }
        this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      this._renderOverlay();
      this.updateJumpToLiveButtonVisibility();
    }

    getHandles(d) {
      const plot = this.getPlotBounds();
      const { x1, y1, x2, y2, y3 } = this.getDrawingPointsPx(d);

      if (x1 === null || !isFinite(x1)) return [];
      if (d.type === 'hline') return [{ idx: 0, x: plot.right * 0.45, y: y1 }];
      if (d.type === 'vline') return [{ idx: 0, x: x1, y: plot.bottom * 0.5 }];
      if (d.type === 'crossline') return [{ idx: 0, x: x1, y: y1 }];
      if (d.type === 'hray') return [{ idx: 0, x: x1, y: y1 }];
      if (SINGLE_PT_TOOLS.has(d.type)) return [{ idx: 0, x: x1, y: y1 }];

      if (d.pts?.length && d.type !== 'brush' && d.type !== 'highlighter') {
        return d.pts.map((pt, idx) => {
          const pos = this.anchorToScreen({ nx: pt.x, ny: pt.y, price: pt.p, time: pt.t, futureBars: pt.fb, baseTf: d.baseTf });
          return { idx, x: pos.x ?? x1, y: pos.y };
        });
      }

      if (d.type === 'brush' || d.type === 'highlighter') {
        const last = d.pts?.[d.pts.length - 1];
        const endPos = last
          ? this.anchorToScreen({ nx: last.x, ny: last.y, price: last.p, time: last.t, futureBars: last.fb, baseTf: d.baseTf })
          : { x: x2, y: y2 };
        return [{ idx: 0, x: x1, y: y1 }, { idx: 1, x: endPos.x ?? x2, y: endPos.y }];
      }

      if (d.type === 'long' || d.type === 'short') {
        return [
          { idx: 0, x: x1, y: y1 },
          { idx: 1, x: x2, y: y2 },
          { idx: 2, x: x2, y: y3 }
        ];
      }

      return [{ idx: 0, x: x1, y: y1 }, { idx: 1, x: x2, y: y2 }];
    }

    hitTest(sx, sy, includeHidden = false) {
      if (!this.bars || !this.bars.length) return null;

      if (this.selectedDrawingId) {
        const sel = this.drawings.find(d => d.id === this.selectedDrawingId);
        if (sel && (includeHidden || this.isDrawingVisibleOnCurrentTf(sel)) && !sel.locked && !TVStore.allDrawingsLocked) {
          for (const h of this.getHandles(sel)) {
            if (Math.hypot(sx - h.x, sy - h.y) <= 28) return { drawing: sel, handleIdx: h.idx };
          }
        }
      }

      const plot = this.getPlotBounds();
      for (let i = this.drawings.length - 1; i >= 0; i--) {
        const d = this.drawings[i];
        if (!includeHidden && !this.isDrawingVisibleOnCurrentTf(d)) continue;
        if (!d.locked && !TVStore.allDrawingsLocked) {
          for (const h of this.getHandles(d)) {
            if (Math.hypot(sx - h.x, sy - h.y) <= 26) return { drawing: d, handleIdx: h.idx };
          }
        }

        const { x1, y1, x2, y2, y3 } = this.getDrawingPointsPx(d);
        if (x1 === null || !isFinite(x1)) continue;

        if (d.type === 'hline' && Math.abs(sy - y1) <= 20) return { drawing: d, handleIdx: null };
        if (d.type === 'hray' && Math.abs(sy - y1) <= 20 && sx >= x1 - 12) return { drawing: d, handleIdx: null };
        if (d.type === 'vline' && Math.abs(sx - x1) <= 20) return { drawing: d, handleIdx: null };
        if (d.type === 'crossline' && (Math.abs(sy - y1) <= 20 || Math.abs(sx - x1) <= 20)) return { drawing: d, handleIdx: null };
        if (SINGLE_PT_TOOLS.has(d.type) && Math.hypot(sx - x1, sy - y1) <= 34) return { drawing: d, handleIdx: null };

        if (d.pts?.length > 1) {
          for (let j = 1; j < d.pts.length; j++) {
            const a = this.anchorToScreen({ nx: d.pts[j - 1].x, ny: d.pts[j - 1].y, price: d.pts[j - 1].p, time: d.pts[j - 1].t, futureBars: d.pts[j - 1].fb, baseTf: d.baseTf });
            const b = this.anchorToScreen({ nx: d.pts[j].x, ny: d.pts[j].y, price: d.pts[j].p, time: d.pts[j].t, futureBars: d.pts[j].fb, baseTf: d.baseTf });
            if (a.x !== null && b.x !== null && distToSegment(sx, sy, a.x, a.y, b.x, b.y) <= 22) return { drawing: d, handleIdx: null };
          }
        }

        if (['trend', 'ray', 'infoline', 'extendedline', 'trendangle', 'forecast', 'channel', 'regression_trend', 'curve', 'double_curve', 'arc', 'path', 'arrow', 'arrow_marker', 'bar_pattern', 'ghost_feed', 'sine_line'].includes(d.type)) {
          if (distToSegment(sx, sy, x1, y1, x2, y2) <= 24) return { drawing: d, handleIdx: null };
          if (d.type === 'channel' || d.type === 'regression_trend') {
            const offY = (d.chanOffY ?? 0.08) * plot.bottom;
            if (distToSegment(sx, sy, x1, y1 + offY, x2, y2 + offY) <= 24) return { drawing: d, handleIdx: null };
          }
        }

        if (['rect', 'rotated_rect', 'circle', 'ellipse', 'triangle', 'fib', 'fibext', 'fibchannel', 'fib_timezone', 'fib_speed_fan', 'fib_circles', 'fib_spiral', 'fib_speed_arcs', 'fib_wedge', 'pitchfan', 'pitchfork', 'gannbox', 'gann_fixed_square', 'gann_square', 'gann_fan', 'measure', 'measure_range', 'daterange', 'pricerange', 'sector', 'fixed_volume_profile', 'cyclic_lines', 'time_cycles'].includes(d.type)) {
          const minX = Math.min(x1, x2) - 18, maxX = Math.max(x1, x2, x1 + 50) + 18;
          const minY = Math.min(y1, y2) - 18, maxY = Math.max(y1, y2) + 18;
          if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) return { drawing: d, handleIdx: null };
        }

        if (d.type === 'long' || d.type === 'short') {
          const st = this.evaluatePositionState(d, x2, y2, y3);
          const minX = Math.min(x1, st.plannedEndX) - 18;
          const maxX = Math.max(x1, st.plannedEndX) + 18;
          const minY = Math.min(y1, y2, y3) - 18;
          const maxY = Math.max(y1, y2, y3) + 18;
          if (sx >= minX && sx <= maxX && sy >= minY && sy <= maxY) return { drawing: d, handleIdx: null };
        }
      }
      return null;
    }

    renderDottedTargetCrosshair(plot, overridePos = null, showCenterDot = true) {
      const ctx = this.ctx;
      const isLight = TVStore.theme === 'light';
      const target = overridePos || this.crosshairPos;
      if (!target) {
        this.crosshairPos = { x: plot.right * 0.5, y: plot.bottom * 0.5 };
      }
      const pos = overridePos || this.crosshairPos;
      const rawCx = Math.max(4, Math.min(plot.right - 2, pos.x));
      const rawCy = Math.max(4, Math.min(plot.bottom - 2, pos.y));
      const snapped = this.applyMagnetSnap(rawCx, rawCy);
      const cx = snapped.x;
      const cy = snapped.y;

      ctx.save();
      ctx.strokeStyle = this.replaySelecting
        ? '#000000'
        : (isLight ? 'rgba(19, 19, 19, 0.55)' : 'rgba(209, 212, 220, 0.65)');
      ctx.lineWidth = this.replaySelecting ? 1.5 : 1;
      ctx.setLineDash([3, 3]);

      ctx.beginPath();
      if (!this.replaySelecting) {
        ctx.moveTo(0, cy);
        ctx.lineTo(plot.right, cy);
      }
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, plot.bottom);
      ctx.stroke();

      if (showCenterDot) {
        ctx.setLineDash([]);
        ctx.fillStyle = TVStore.magnetMode ? '#FF9800' : (isLight ? '#000000' : '#FFFFFF');
        ctx.strokeStyle = isLight ? '#FFFFFF' : '#131313';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx, cy, TVStore.magnetMode ? 4.2 : 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      const anc = this.screenToAnchor(cx, cy);

      if (!this.replaySelecting && anc.price != null && isFinite(anc.price)) {
        const meta = TVStore.getSymMeta(this.sym);
        const pxText = anc.price.toFixed(meta.prec);
        const scaleX = plot.right + 1;
        const scaleW = Math.max(60, plot.totalW - scaleX - 1);
        ctx.fillStyle = '#131313';
        ctx.fillRect(scaleX, cy - 10, scaleW, 20);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pxText, scaleX + scaleW / 2, cy);
      }

      if (anc.time != null && isFinite(anc.time)) {
        const timeStr = formatISTCrosshairTime(anc.time);
        ctx.font = '600 11px sans-serif';
        const tw = Math.max(118, ctx.measureText(timeStr).width + 16);
        const th = Math.max(20, plot.totalH - plot.bottom - 1);
        const bx = Math.max(2, Math.min(plot.right - tw - 2, cx - tw / 2));
        const by = plot.bottom + 1;

        ctx.fillStyle = '#131313';
        ctx.fillRect(bx, by, tw, th);
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(timeStr, bx + tw / 2, by + th / 2);
      }

      ctx.restore();
    }

    _renderOverlay() {
      if (!this.canvas || !this.ctx || !this.el) return;
      const plot = this.getPlotBounds();
      if (!plot.totalW || !plot.totalH) return;

      const ctx = this.ctx;
      ctx.clearRect(0, 0, plot.totalW, plot.totalH);

      if (!this.bars || !this.bars.length || !this.mainSeries || !this.chart) {
        return;
      }

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, plot.right, plot.bottom);
      ctx.clip();

      this.renderSessionAndKillzoneOverlays(plot);

      const list = [...this.drawings];
      if (this.draftDrawing) list.push(this.draftDrawing);
      if (this.activeMultiDrawing) list.push(this.activeMultiDrawing);

      const visible = list.filter(d => this.isDrawingVisibleOnCurrentTf(d));
      const backDrawings = visible.filter(d => d.layerOrder === 'front' ? false : (d.type === 'long' || d.type === 'short' ? true : false));
      const frontDrawings = visible.filter(d => !backDrawings.includes(d));

      backDrawings.forEach(d => this.renderSingleDrawing(d, plot.right, plot.bottom));
      frontDrawings.forEach(d => this.renderSingleDrawing(d, plot.right, plot.bottom));

      if (this.selectedDrawingId) {
        const sel = this.drawings.find(x => x.id === this.selectedDrawingId);
        if (sel && this.isDrawingVisibleOnCurrentTf(sel)) {
          const isLight = TVStore.theme === 'light';
          const isLocked = sel.locked || TVStore.allDrawingsLocked;
          this.getHandles(sel).forEach(h => {
            ctx.fillStyle = isLight ? '#FFFFFF' : '#131313';
            ctx.strokeStyle = isLocked ? '#FF9800' : '#2962FF';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.arc(h.x, h.y, 6.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          });
        }
      }

      ctx.restore();

      this.renderSelectedDrawingAxisBadges(plot);
      this.renderCandleCountdownBelowPrice(plot);

      if (this.id === TVStore.selectedPaneIdx) {
        if (this.handleDragPos) {
          this.renderDottedTargetCrosshair(plot, this.handleDragPos, false);
        } else if ((this.isDrawingModeActive() && TVStore.activeTool !== 'eraser') || this.replaySelecting) {
          this.renderDottedTargetCrosshair(plot, null, true);
        }
      }
    }

    renderSingleDrawing(d, W, H) {
      const ctx = this.ctx;
      const meta = TVStore.getSymMeta(this.sym);
      const isLight = TVStore.theme === 'light';
      const col = d.color || TVStore.lastToolColor || '#2962FF';
      const fillCol = d.fillColor || TVStore.lastToolFill || 'rgba(41, 98, 255, 0.2)';
      const lw = d.width || 2;
      const dash = d.dash === 'dashed' ? [6, 4] : (d.dash === 'dotted' ? [2, 3] : []);
      const isSelected = d.id === this.selectedDrawingId;
      const isAlertLine = Boolean(d.isPriceAlert);

      const { x1, y1, x2, y2, y3 } = this.getDrawingPointsPx(d);
      if (x1 === null || !isFinite(x1)) return;

      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.setLineDash(dash);

      if (d.type === 'hline') {
        if (isAlertLine && isSelected) {
          ctx.beginPath(); ctx.moveTo(0, y1); ctx.lineTo(W, y1); ctx.stroke();
          ctx.setLineDash([]);
          const fs = this.getScaledFontSize(d.fontSize || 10, 6, 22);
          ctx.font = `bold ${fs}px monospace`;
          const pxPart = d.p1 != null ? Number(d.p1).toFixed(meta.prec) : '';
          const notePart = (d.text && d.text.trim()) ? d.text.trim() : '';
          const tag = notePart ? `${notePart} (${pxPart})` : pxPart;
          const boxW = Math.max(60, ctx.measureText(tag).width + 10);
          ctx.fillStyle = col;
          ctx.fillRect(Math.max(4, W - boxW - 4), y1 - 9, boxW, 18);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(tag, Math.max(8, W - boxW), y1 + 3);
        } else if (!isAlertLine) {
          this.drawRotatedLineWithTextGap(ctx, d, 0, y1, W, y1, 0, y1, W, y1);
        } else {
          ctx.beginPath(); ctx.moveTo(0, y1); ctx.lineTo(W, y1); ctx.stroke();
        }
      } else if (d.type === 'hray') {
        this.drawRotatedLineWithTextGap(ctx, d, x1, y1, W, y1, x1, y1, W, y1);
      } else if (d.type === 'vline') {
        this.drawRotatedLineWithTextGap(ctx, d, x1, 0, x1, H, x1, 0, x1, H);
      } else if (d.type === 'crossline') {
        ctx.beginPath();
        ctx.moveTo(x1, 0); ctx.lineTo(x1, H);
        ctx.stroke();
        this.drawRotatedLineWithTextGap(ctx, d, 0, y1, W, y1, 0, y1, W, y1);
      } else if (d.type === 'trend' || d.type === 'extendedline' || d.type === 'infoline' || d.type === 'trendangle' || d.type === 'forecast' || d.type === 'arrow' || d.type === 'arrow_marker') {
        let sx = x1, sy = y1, ex = x2, ey = y2;
        const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
        if (d.extLeft || d.type === 'extendedline') { sx -= (dx / len) * 3500; sy -= (dy / len) * 3500; }
        if (d.extRight || d.type === 'extendedline') { ex += (dx / len) * 3500; ey += (dy / len) * 3500; }

        if (d.type === 'trendangle') {
          ctx.save();
          ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 + Math.max(40, Math.abs(dx)), y1); ctx.stroke();
          ctx.restore();
          const deg = Math.round((Math.atan2(y1 - y2, x2 - x1) * 180) / Math.PI);
          ctx.font = `bold ${this.getScaledFontSize(10, 5, 20)}px monospace`;
          ctx.fillStyle = col;
          ctx.fillText(`${deg}°`, x1 + 10, y1 - 4);
        } else if (d.type === 'infoline' || d.type === 'forecast') {
          const diff = (d.p2 ?? 0) - (d.p1 ?? 0);
          const pct = d.p1 ? ((diff / d.p1) * 100).toFixed(2) : '0.00';
          ctx.font = `bold ${this.getScaledFontSize(10, 5, 20)}px monospace`;
          ctx.fillStyle = col;
          ctx.fillText(`${diff >= 0 ? '+' : ''}${diff.toFixed(meta.prec)} (${pct}%)`, (x1 + x2) / 2, Math.min(y1, y2) - 8);
        }

        if (d.midPoint) {
          ctx.save();
          ctx.setLineDash([]);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc((x1 + x2) / 2, (y1 + y2) / 2, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if (d.priceLabels && d.p1 != null && d.p2 != null) {
          ctx.save();
          ctx.setLineDash([]);
          const lblFs = this.getScaledFontSize(10, 5, 20);
          ctx.font = `bold ${lblFs}px monospace`;
          const t1 = Number(d.p1).toFixed(meta.prec);
          const t2 = Number(d.p2).toFixed(meta.prec);
          ctx.fillStyle = col;
          ctx.fillRect(x1 - 24, y1 + 5, ctx.measureText(t1).width + 6, lblFs + 4);
          ctx.fillRect(x2 - 24, y2 - lblFs - 9, ctx.measureText(t2).width + 6, lblFs + 4);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(t1, x1 - 21, y1 + 5 + lblFs * 0.8);
          ctx.fillText(t2, x2 - 21, y2 - 6);
          ctx.restore();
        }

        if (d.type === 'arrow_marker') {
          ctx.lineWidth = Math.max(4, lw * 2.5);
        }
        this.drawRotatedLineWithTextGap(ctx, d, x1, y1, x2, y2, sx, sy, ex, ey);

        if (d.type === 'arrow' || d.type === 'arrow_marker') {
          const ang = Math.atan2(y2 - y1, x2 - x1);
          const headLen = d.type === 'arrow_marker' ? 16 : 12;
          ctx.save();
          ctx.setLineDash([]);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(x2, y2);
          ctx.lineTo(x2 - headLen * Math.cos(ang - Math.PI / 6), y2 - headLen * Math.sin(ang - Math.PI / 6));
          ctx.lineTo(x2 - headLen * Math.cos(ang + Math.PI / 6), y2 - headLen * Math.sin(ang + Math.PI / 6));
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      } else if (d.type === 'ray') {
        const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1;
        const ex = x1 + (dx / len) * 3500;
        const ey = y1 + (dy / len) * 3500;
        this.drawRotatedLineWithTextGap(ctx, d, x1, y1, x2, y2, x1, y1, ex, ey);
      } else if (d.type === 'channel' || d.type === 'regression_trend') {
        const offY = (d.chanOffY ?? 0.08) * H;
        if (d.fillEnabled !== false) {
          ctx.fillStyle = fillCol;
          ctx.beginPath();
          ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
          ctx.lineTo(x2, y2 + offY); ctx.lineTo(x1, y1 + offY);
          ctx.closePath(); ctx.fill();
        }
        ctx.beginPath();
        ctx.moveTo(x1, y1 + offY); ctx.lineTo(x2, y2 + offY);
        ctx.stroke();
        if (d.type === 'regression_trend') {
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(x1, y1 + offY / 2); ctx.lineTo(x2, y2 + offY / 2);
          ctx.stroke();
          ctx.restore();
        }
        this.drawRotatedLineWithTextGap(ctx, d, x1, y1, x2, y2, x1, y1, x2, y2);
      } else if (d.type === 'flat_top_bottom' || d.type === 'disjoint_channel') {
        const pts = d.pts?.length
          ? d.pts.map(pt => this.anchorToScreen({ nx: pt.x, ny: pt.y, price: pt.p, time: pt.t, futureBars: pt.fb, baseTf: d.baseTf }))
          : [{ x: x1, y: y1 }, { x: x2, y: y2 }, { x: x2, y: y2 + 40 }];
        const a = pts[0], b = pts[1] || a, c = pts[2] || { x: b.x, y: b.y + 40 };
        const y2Line = c.y;
        const y2Start = d.type === 'flat_top_bottom' ? c.y : (a.y + (c.y - b.y));
        if (d.fillEnabled !== false) {
          ctx.fillStyle = fillCol;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
          ctx.lineTo(b.x, y2Line); ctx.lineTo(a.x, y2Start);
          ctx.closePath(); ctx.fill();
        }
        ctx.beginPath();
        ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
        ctx.moveTo(a.x, y2Start); ctx.lineTo(b.x, y2Line);
        ctx.stroke();
      } else if (d.type === 'rect' || d.type === 'measure' || d.type === 'measure_range' || d.type === 'daterange') {
        const rx = Math.min(x1, x2), ry = Math.min(y1, y2);
        const rw = Math.max(4, Math.abs(x2 - x1)), rh = Math.max(4, Math.abs(y2 - y1));
        if (d.fillEnabled !== false) { ctx.fillStyle = fillCol; ctx.fillRect(rx, ry, rw, rh); }
        ctx.strokeRect(rx, ry, rw, rh);
        if ((d.type === 'measure' || d.type === 'measure_range' || d.type === 'daterange') && d.p1 != null && d.p2 != null) {
          const diff = d.p2 - d.p1;
          const pct = d.p1 ? ((diff / d.p1) * 100).toFixed(2) : '0.00';
          const barCount = Math.max(1, Math.round(Math.abs((d.t2 || 0) - (d.t1 || 0)) / Math.max(60, Number(this.tf) || 60)));
          const mFs = this.getScaledFontSize(10, 5, 20);
          ctx.setLineDash([]);
          ctx.fillStyle = isLight ? '#F2F2F2' : '#131313';
          ctx.fillRect(rx, Math.max(4, ry - mFs - 7), 185, mFs + 7);
          ctx.fillStyle = isLight ? '#131313' : '#D1D4DC';
          ctx.font = `bold ${mFs}px monospace`;
          ctx.fillText(`${diff >= 0 ? '+' : ''}${diff.toFixed(meta.prec)} (${pct}%) · ${barCount} bars`, rx + 5, Math.max(12, ry - 5));
        }
        this.drawBoxTextAligned(ctx, d, rx, ry, rw, rh);
        if (d.zoneAlert) {
          ctx.save();
          const badgeTxt = d.zoneAlertTriggered ? '✓ ALERTED' : '🔔 ALERT';
          ctx.font = 'bold 9.5px sans-serif';
          const bw = ctx.measureText(badgeTxt).width + 10;
          const bx = rx + Math.max(2, rw - bw - 3);
          const by = ry + 3;
          ctx.fillStyle = d.zoneAlertTriggered ? '#089981' : '#EF5E3C';
          if (typeof ctx.roundRect === 'function') {
            ctx.beginPath(); ctx.roundRect(bx, by, bw, 15, 7); ctx.fill();
          } else {
            ctx.fillRect(bx, by, bw, 15);
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.fillText(badgeTxt, bx + 5, by + 7.5);
          ctx.restore();
        }
      } else if (d.type === 'rotated_rect') {
        const ang = Math.atan2(y2 - y1, x2 - x1);
        const len = Math.max(12, Math.hypot(x2 - x1, y2 - y1));
        const halfH = Math.max(14, len * 0.32);
        ctx.save();
        ctx.translate(x1, y1);
        ctx.rotate(ang);
        if (d.fillEnabled !== false) {
          ctx.fillStyle = fillCol;
          ctx.fillRect(0, -halfH, len, halfH * 2);
        }
        ctx.strokeRect(0, -halfH, len, halfH * 2);
        ctx.restore();
      } else if (d.type === 'pricerange') {
        const topY = Math.min(y1, y2), botY = Math.max(y1, y2);
        const rx = Math.min(x1, x2), rw = Math.max(24, Math.abs(x2 - x1));
        if (d.fillEnabled !== false) { ctx.fillStyle = fillCol; ctx.fillRect(rx, topY, rw, Math.max(2, botY - topY)); }
        ctx.beginPath();
        ctx.moveTo(rx, topY); ctx.lineTo(rx + rw, topY);
        ctx.moveTo(rx, botY); ctx.lineTo(rx + rw, botY);
        ctx.moveTo(rx + rw / 2, topY); ctx.lineTo(rx + rw / 2, botY);
        ctx.stroke();
        this.drawBoxTextAligned(ctx, d, rx, topY, rw, Math.max(14, botY - topY));
      } else if (d.type === 'circle') {
        const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
        const r = Math.max(8, Math.hypot(x2 - x1, y2 - y1) / 2);
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
        if (d.fillEnabled !== false) { ctx.fillStyle = fillCol; ctx.fill(); }
        ctx.stroke();
        this.drawBoxTextAligned(ctx, d, cx - r, cy - r, r * 2, r * 2);
      } else if (d.type === 'ellipse') {
        const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
        const rx = Math.max(10, Math.abs(x2 - x1) / 2);
        const ry = Math.max(8, Math.abs(y2 - y1) / 2);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        if (d.fillEnabled !== false) { ctx.fillStyle = fillCol; ctx.fill(); }
        ctx.stroke();
        this.drawBoxTextAligned(ctx, d, cx - rx, cy - ry, rx * 2, ry * 2);
      } else if (d.type === 'triangle') {
        ctx.beginPath();
        ctx.moveTo((x1 + x2) / 2, Math.min(y1, y2));
        ctx.lineTo(Math.max(x1, x2), Math.max(y1, y2));
        ctx.lineTo(Math.min(x1, x2), Math.max(y1, y2));
        ctx.closePath();
        if (d.fillEnabled !== false) { ctx.fillStyle = fillCol; ctx.fill(); }
        ctx.stroke();
        this.drawBoxTextAligned(ctx, d, Math.min(x1, x2), Math.min(y1, y2), Math.max(12, Math.abs(x2 - x1)), Math.max(12, Math.abs(y2 - y1)));
      } else if (d.type === 'arc') {
        const r = Math.max(12, Math.hypot(x2 - x1, y2 - y1));
        const ang = Math.atan2(y2 - y1, x2 - x1);
        ctx.beginPath();
        ctx.arc(x1, y1, r, ang - 0.75, ang + 0.75);
        if (d.fillEnabled !== false) { ctx.lineTo(x1, y1); ctx.closePath(); ctx.fillStyle = fillCol; ctx.fill(); }
        ctx.stroke();
      } else if (d.type === 'curve') {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo((x1 + x2) / 2, Math.min(y1, y2) - Math.abs(x2 - x1) * 0.35, x2, y2);
        ctx.stroke();
      } else if (d.type === 'double_curve') {
        const mx = (x1 + x2) / 2;
        const amp = Math.max(24, Math.abs(y2 - y1) * 0.55 + 20);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.bezierCurveTo(mx, y1 - amp, mx, y2 + amp, x2, y2);
        ctx.stroke();
      } else if (d.type === 'sine_line') {
        const steps = 64;
        const amp = (y2 - y1) / 2;
        const midY = (y1 + y2) / 2;
        ctx.beginPath();
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const sx = x1 + (x2 - x1) * t;
          const sy = midY - Math.sin(t * Math.PI * 2) * amp;
          if (s === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      } else if (d.type === 'path') {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo((x1 + x2) / 2, y2);
        ctx.lineTo(x2, y1);
        ctx.stroke();
      } else if (d.type === 'fib' || d.type === 'gannbox' || d.type === 'gann_fixed_square' || d.type === 'gann_square') {
        const lvls = (Array.isArray(d.fibLevels) && d.fibLevels.length)
          ? d.fibLevels.map(Number).filter(isFinite)
          : [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
        const lx1 = Math.min(x1, x2), lx2 = Math.max(x1, x2, x1 + 80);
        const topY = Math.min(y1, y2), botY = Math.max(y1, y2);
        const fFs = this.getScaledFontSize(10, 5, 20);
        if (d.type.startsWith('gann')) {
          ctx.strokeRect(lx1, topY, lx2 - lx1, botY - topY);
          ctx.beginPath();
          ctx.moveTo(lx1, topY); ctx.lineTo(lx2, botY);
          ctx.moveTo(lx1, botY); ctx.lineTo(lx2, topY);
          ctx.moveTo((lx1 + lx2) / 2, topY); ctx.lineTo((lx1 + lx2) / 2, botY);
          ctx.stroke();
          if (d.type === 'gann_fixed_square') {
            ctx.beginPath();
            ctx.arc((lx1 + lx2) / 2, (topY + botY) / 2, Math.min(lx2 - lx1, botY - topY) / 2, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.font = `bold ${fFs}px monospace`;
        lvls.forEach(l => {
          const ly = y1 + (y2 - y1) * l;
          const pLvl = (d.p1 != null && d.p2 != null)
            ? ` (${(d.p1 + (d.p2 - d.p1) * l).toFixed(meta.prec)})`
            : '';
          ctx.beginPath(); ctx.moveTo(lx1, ly); ctx.lineTo(lx2, ly); ctx.stroke();
          ctx.fillStyle = col;
          ctx.fillText(`${l}${pLvl}`, lx1 + 4, ly - 2);
        });
      } else if (d.type === 'fibext') {
        const pts = d.pts?.length
          ? d.pts.map(pt => this.anchorToScreen({ nx: pt.x, ny: pt.y, price: pt.p, time: pt.t, futureBars: pt.fb, baseTf: d.baseTf }))
          : [{ x: x1, y: y1 }, { x: x2, y: y2 }, { x: x2 + 40, y: y1 + 30 }];
        const a = pts[0], b = pts[1] || a, c = pts[2] || b;
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.stroke();
        ctx.restore();
        const spanY = b.y - a.y;
        const lx1 = Math.min(b.x, c.x), lx2 = Math.max(b.x, c.x, c.x + 90);
        const extLvls = (Array.isArray(d.fibLevels) && d.fibLevels.length)
          ? d.fibLevels.map(Number).filter(isFinite)
          : [0, 0.382, 0.5, 0.618, 1, 1.618];
        extLvls.forEach(l => {
          const ly = c.y + spanY * l;
          ctx.beginPath(); ctx.moveTo(lx1, ly); ctx.lineTo(lx2, ly); ctx.stroke();
          ctx.font = `bold ${this.getScaledFontSize(10, 5, 20)}px monospace`;
          ctx.fillStyle = col;
          ctx.fillText(`${l}`, lx1 + 4, ly - 2);
        });
      } else if (d.type === 'fibchannel') {
        const lvls = (Array.isArray(d.fibLevels) && d.fibLevels.length)
          ? d.fibLevels.map(Number).filter(isFinite)
          : [0, 0.382, 0.5, 0.618, 1];
        const offY = (d.chanOffY ?? 0.14) * H;
        lvls.forEach(l => {
          const shift = offY * l;
          ctx.beginPath(); ctx.moveTo(x1, y1 + shift); ctx.lineTo(x2, y2 + shift); ctx.stroke();
        });
      } else if (d.type === 'fib_timezone' || d.type === 'cyclic_lines') {
        const stepX = Math.max(14, Math.abs(x2 - x1) || 28);
        const dir = x2 >= x1 ? 1 : -1;
        const seq = d.type === 'fib_timezone' ? [0, 1, 2, 3, 5, 8, 13, 21] : [0, 1, 2, 3, 4, 5, 6, 7];
        seq.forEach(n => {
          const vx = x1 + dir * stepX * n;
          ctx.beginPath(); ctx.moveTo(vx, 0); ctx.lineTo(vx, H); ctx.stroke();
        });
      } else if (d.type === 'fib_trend_time') {
        const pts = d.pts?.length
          ? d.pts.map(pt => this.anchorToScreen({ nx: pt.x, ny: pt.y, price: pt.p, time: pt.t, futureBars: pt.fb, baseTf: d.baseTf }))
          : [{ x: x1, y: y1 }, { x: x2, y: y2 }, { x: x2 + 30, y: y1 }];
        const a = pts[0], b = pts[1] || a, c = pts[2] || b;
        const spanX = Math.max(16, b.x - a.x);
        [0, 0.382, 0.618, 1, 1.618].forEach(l => {
          const vx = c.x + spanX * l;
          ctx.beginPath(); ctx.moveTo(vx, 0); ctx.lineTo(vx, H); ctx.stroke();
        });
      } else if (d.type === 'fib_speed_fan' || d.type === 'gann_fan' || d.type === 'pitchfan') {
        const ratios = [0.25, 0.382, 0.5, 0.618, 0.75, 1];
        ratios.forEach(r => {
          const tx = x2;
          const ty = y1 + (y2 - y1) * r;
          const dx = tx - x1, dy = ty - y1, len = Math.hypot(dx, dy) || 1;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x1 + (dx / len) * 2400, y1 + (dy / len) * 2400);
          ctx.stroke();
        });
      } else if (d.type === 'fib_circles') {
        const baseR = Math.max(12, Math.hypot(x2 - x1, y2 - y1));
        const cLvls = (Array.isArray(d.fibLevels) && d.fibLevels.length)
          ? d.fibLevels.map(Number).filter(isFinite)
          : [0.382, 0.5, 0.618, 1, 1.618];
        cLvls.forEach(r => {
          if (r <= 0) return;
          ctx.beginPath();
          ctx.arc(x1, y1, baseR * r, 0, Math.PI * 2);
          ctx.stroke();
        });
      } else if (d.type === 'fib_speed_arcs' || d.type === 'fib_wedge') {
        const baseR = Math.max(14, Math.hypot(x2 - x1, y2 - y1));
        const ang = Math.atan2(y2 - y1, x2 - x1);
        [0.382, 0.5, 0.618, 1].forEach(r => {
          ctx.beginPath();
          ctx.arc(x1, y1, baseR * r, ang - 0.8, ang + 0.8);
          ctx.stroke();
        });
      } else if (d.type === 'fib_spiral') {
        const maxR = Math.max(24, Math.hypot(x2 - x1, y2 - y1));
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 5; a += 0.12) {
          const r = (a / (Math.PI * 5)) * maxR;
          const sx = x1 + Math.cos(a) * r;
          const sy = y1 + Math.sin(a) * r;
          if (a === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      } else if (d.type === 'time_cycles') {
        const r = Math.max(12, Math.abs(x2 - x1) / 2);
        for (let k = 0; k < 5; k++) {
          ctx.beginPath();
          ctx.arc(x1 + r + k * r * 2, y1, r, Math.PI, 0, false);
          ctx.stroke();
        }
      } else if (d.type === 'sector') {
        const r = Math.max(18, Math.hypot(x2 - x1, y2 - y1));
        const ang = Math.atan2(y2 - y1, x2 - x1);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.arc(x1, y1, r, ang - 0.45, ang + 0.45);
        ctx.closePath();
        if (d.fillEnabled !== false) { ctx.fillStyle = fillCol; ctx.fill(); }
        ctx.stroke();
      } else if (d.type === 'pitchfork' || d.type === 'schiff_pitchfork' || d.type === 'mod_schiff_pitchfork' || d.type === 'inside_pitchfork') {
        const pts = d.pts?.length
          ? d.pts.map(pt => this.anchorToScreen({ nx: pt.x, ny: pt.y, price: pt.p, time: pt.t, futureBars: pt.fb, baseTf: d.baseTf }))
          : [{ x: x1, y: y1 }, { x: x2, y: y2 }];
        let a = pts[0], b = pts[1] || a, c = pts[2] || b;
        const pfMode = d.pitchforkMode || d.type;
        if (pfMode === 'schiff_pitchfork') {
          a = { x: a.x, y: (a.y + b.y) / 2 };
        } else if (pfMode === 'mod_schiff_pitchfork') {
          a = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        }
        const midBC = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
        const dx = midBC.x - a.x, dy = midBC.y - a.y, len = Math.hypot(dx, dy) || 1;
        const ux = (dx / len) * 3500, uy = (dy / len) * 3500;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y); ctx.lineTo(c.x, c.y);
        ctx.moveTo(a.x, a.y); ctx.lineTo(a.x + ux, a.y + uy);
        ctx.moveTo(b.x, b.y); ctx.lineTo(b.x + ux, b.y + uy);
        ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + ux, c.y + uy);
        ctx.stroke();
      } else if (['xabcd', 'cypher', 'elliott12345', 'elliottabc', 'elliott_triangle', 'elliott_double_combo', 'elliott_triple_combo', 'three_drives', 'abcd', 'triangle_pattern', 'polyline', 'headshoulders'].includes(d.type)) {
        const pts = d.pts?.length
          ? d.pts.map(pt => this.anchorToScreen({ nx: pt.x, ny: pt.y, price: pt.p, time: pt.t, futureBars: pt.fb, baseTf: d.baseTf }))
          : [{ x: x1, y: y1 }, { x: x2, y: y2 }];
        ctx.beginPath();
        pts.forEach((pt, i) => { if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
        if ((d.type === 'triangle_pattern' || d.type === 'polyline') && pts.length >= 3) {
          ctx.closePath();
          if (d.fillEnabled !== false) { ctx.fillStyle = fillCol; ctx.fill(); }
        }
        ctx.stroke();

        const labelsMap = {
          xabcd: ['X', 'A', 'B', 'C', 'D'],
          cypher: ['X', 'A', 'B', 'C', 'D'],
          abcd: ['A', 'B', 'C', 'D'],
          elliottabc: ['0', 'A', 'B', 'C'],
          elliott12345: ['0', '1', '2', '3', '4', '5'],
          elliott_triangle: ['0', 'A', 'B', 'C', 'D', 'E'],
          elliott_double_combo: ['0', 'W', 'X', 'Y'],
          elliott_triple_combo: ['0', 'W', 'X', 'Y', 'X', 'Z'],
          three_drives: ['0', '1', 'A', '2', 'B', '3', 'C'],
          headshoulders: ['1', 'LS', '2', 'H', '3', 'RS', '4']
        };
        const lbls = labelsMap[d.type];
        if (lbls) {
          ctx.save();
          ctx.setLineDash([]);
          ctx.font = `bold ${this.getScaledFontSize(10, 6, 18)}px sans-serif`;
          ctx.fillStyle = col;
          pts.forEach((pt, i) => {
            if (lbls[i]) ctx.fillText(lbls[i], pt.x - 4, pt.y - 6);
          });
          ctx.restore();
        }
      } else if (d.type === 'fixed_volume_profile' || d.type === 'anchored_volume_profile') {
        const startX = Math.min(x1, x2);
        const endX = d.type === 'anchored_volume_profile' ? Math.max(x1 + 95, W * 0.85) : Math.max(x1 + 36, Math.max(x1, x2));
        const topY = d.type === 'anchored_volume_profile' ? 20 : Math.min(y1, y2);
        const botY = d.type === 'anchored_volume_profile' ? H - 20 : Math.max(y1, y2);
        const rows = Math.max(6, Math.min(40, Number(d.vpRows) || 14));
        const pocCol = d.vpPocColor || '#FF9800';
        const rowH = Math.max(3, (botY - topY) / rows);
        const maxBarW = Math.max(20, (endX - startX) * 0.85);
        ctx.save();
        ctx.setLineDash([]);
        for (let r = 0; r < rows; r++) {
          const norm = Math.sin((r / Math.max(1, rows - 1)) * Math.PI);
          const bw = Math.max(8, maxBarW * (0.25 + 0.75 * norm));
          ctx.fillStyle = r === Math.floor(rows / 2) ? pocCol : fillCol;
          ctx.fillRect(startX, topY + r * rowH + 1, bw, Math.max(2, rowH - 2));
        }
        ctx.strokeRect(startX, topY, endX - startX, Math.max(8, botY - topY));
        ctx.restore();
      } else if (d.type === 'anchored_vwap') {
        const startIdx = this.bars.length ? this.findNearestBarIndex(d.t1 || this.bars[0].time) : 0;
        const srcMode = d.vwapSource || 'hlc3';
        let cumPV = 0, cumV = 0, cumP2V = 0;
        const mainPts = [];
        const upperPts = [];
        const lowerPts = [];
        for (let i = Math.max(0, startIdx); i < this.bars.length; i++) {
          const b = this.bars[i];
          const typ = srcMode === 'close' ? b.close : (srcMode === 'hl2' ? (b.high + b.low) / 2 : (b.high + b.low + b.close) / 3);
          const v = b.volume || 1;
          cumPV += typ * v;
          cumP2V += typ * typ * v;
          cumV += v;
          const vwapPx = cumPV / Math.max(1, cumV);
          const variance = Math.max(0, (cumP2V / Math.max(1, cumV)) - vwapPx * vwapPx);
          const sd = Math.sqrt(variance);
          const sx = this.chart.timeScale().logicalToCoordinate(i);
          const sy = this.mainSeries.priceToCoordinate(vwapPx);
          if (sx !== null && sy !== null && isFinite(sx) && isFinite(sy)) {
            mainPts.push({ x: sx, y: sy });
            if (d.vwapBands) {
              const uy = this.mainSeries.priceToCoordinate(vwapPx + sd);
              const ly = this.mainSeries.priceToCoordinate(vwapPx - sd);
              if (uy !== null && isFinite(uy)) upperPts.push({ x: sx, y: uy });
              if (ly !== null && isFinite(ly)) lowerPts.push({ x: sx, y: ly });
            }
          }
        }
        ctx.beginPath();
        mainPts.forEach((pt, idx) => { if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
        ctx.stroke();

        if (d.vwapBands && upperPts.length > 1) {
          ctx.save();
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          upperPts.forEach((pt, idx) => { if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
          ctx.stroke();
          ctx.beginPath();
          lowerPts.forEach((pt, idx) => { if (idx === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y); });
          ctx.stroke();
          ctx.restore();
        }
      } else if (d.type === 'bar_pattern' || d.type === 'ghost_feed') {
        const count = 8;
        const stepX = (x2 - x1) / count;
        const midY = (y1 + y2) / 2;
        const amp = Math.max(14, Math.abs(y2 - y1) * 0.45);
        for (let k = 0; k < count; k++) {
          const bx = x1 + k * stepX;
          const swing = Math.sin(k * 1.1) * amp;
          ctx.beginPath();
          ctx.moveTo(bx, midY + swing - 10);
          ctx.lineTo(bx, midY + swing + 10);
          ctx.stroke();
        }
      } else if (d.type === 'long' || d.type === 'short') {
        const st = this.evaluatePositionState(d, x2, y2, y3);
        const rawTpCol = d.tpColor || TVStore.lastPosTpColor || 'rgba(8, 153, 129, 0.2)';
        const rawSlCol = d.slColor || TVStore.lastPosSlColor || 'rgba(242, 54, 69, 0.2)';

        const tpBoxAlpha = extractAlpha(rawTpCol, 0.2);
        const slBoxAlpha = extractAlpha(rawSlCol, 0.2);
        const tpHighlightAlpha = Math.min(0.65, tpBoxAlpha + 0.08);
        const slHighlightAlpha = Math.min(0.65, slBoxAlpha + 0.08);

        const tpTop = Math.min(y1, y2);
        const tpHeight = Math.max(2, Math.abs(y2 - y1));
        const slTop = Math.min(y1, y3);
        const slHeight = Math.max(2, Math.abs(y3 - y1));
        const fullBoxW = Math.max(12, st.plannedEndX - x1);
        const boxTop = Math.min(y1, y2, y3);
        const boxBottom = Math.max(y1, y2, y3);

        ctx.save();
        ctx.beginPath();
        ctx.rect(x1, boxTop, fullBoxW, Math.max(4, boxBottom - boxTop));
        ctx.clip();

        ctx.setLineDash([]);
        ctx.fillStyle = applyColorWithAlpha(rawTpCol, tpBoxAlpha);
        ctx.fillRect(x1, tpTop, fullBoxW, tpHeight);

        ctx.fillStyle = applyColorWithAlpha(rawSlCol, slBoxAlpha);
        ctx.fillRect(x1, slTop, fullBoxW, slHeight);

        if (st.hasActiveHighlight) {
          const spanX = Math.max(4, st.highlightEndX - x1);
          const progTop = Math.min(y1, st.dottedEndY);
          const progHeight = Math.max(2, Math.abs(st.dottedEndY - y1));

          if (st.activeSide === 'TP') {
            ctx.fillStyle = applyColorWithAlpha(rawTpCol, tpHighlightAlpha);
            ctx.fillRect(x1, progTop, spanX, progHeight);
          } else {
            ctx.fillStyle = applyColorWithAlpha(rawSlCol, slHighlightAlpha);
            ctx.fillRect(x1, progTop, spanX, progHeight);
          }

          ctx.strokeStyle = isLight ? 'rgba(19, 19, 19, 0.24)' : 'rgba(255, 255, 255, 0.24)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(st.dottedEndX, st.dottedEndY);
          ctx.stroke();
        }

        ctx.setLineDash([]);
        ctx.strokeStyle = isLight ? 'rgba(19, 19, 19, 0.35)' : 'rgba(209, 212, 220, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 + fullBoxW, y1);
        ctx.stroke();

        ctx.restore();

        const showStats = isSelected || (d.alwaysShowStats === true);
        if (showStats) {
          const reward = Math.abs(st.tpPx - st.entryPx);
          const risk = Math.abs(st.entryPx - st.slPx);
          const rr = risk > 0 ? (reward / risk).toFixed(2) : '1.00';
          const tpPct = st.entryPx ? ((reward / st.entryPx) * 100).toFixed(2) : '0.00';
          const slPct = st.entryPx ? ((risk / st.entryPx) * 100).toFixed(2) : '0.00';

          // Auto Lot Size & Risk % Calculator (uses MT5/Paper balance + configurable Risk %)
          const riskCfg = (typeof window.NoxRiskCalc === 'function')
            ? window.NoxRiskCalc(this.sym, st.entryPx, st.slPx, st.tpPx)
            : null;
          const lotTag = riskCfg ? ` · Lot ${riskCfg.lot.toFixed(2)} (${riskCfg.riskPct}%)` : '';
          const tpUsd = riskCfg ? ` +$${riskCfg.rewardUsd.toFixed(0)}` : '';
          const slUsd = riskCfg ? ` -$${riskCfg.riskUsd.toFixed(0)}` : '';

          const pFs = this.getScaledFontSize(10, 5, 20);
          ctx.font = `bold ${pFs}px monospace`;
          const compact = !!d.compactStats;

          if (st.activeSide !== 'SL') {
            const tpLabel = compact
              ? `TP: ${st.tpPx.toFixed(meta.prec)}${tpUsd}`
              : `Target: +${reward.toFixed(meta.prec)} (${tpPct}%)${tpUsd}`;
            const tpW = ctx.measureText(tpLabel).width + 10;
            const tpLabelY = st.isLong
              ? Math.max(4, tpTop - pFs - 7)
              : Math.min(H - pFs - 7, tpTop + tpHeight + 3);
            ctx.fillStyle = '#089981';
            ctx.fillRect(x1, tpLabelY, tpW, pFs + 6);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(tpLabel, x1 + 5, tpLabelY + pFs * 0.85);
          }
          if (st.activeSide === 'SL' || st.isFutureOnly) {
            const slLabel = compact
              ? `SL: ${st.slPx.toFixed(meta.prec)}${slUsd}`
              : `Stop: -${risk.toFixed(meta.prec)} (${slPct}%)${slUsd}`;
            const slW = ctx.measureText(slLabel).width + 10;
            const slLabelY = st.isLong
              ? Math.min(H - pFs - 7, slTop + slHeight + 3)
              : Math.max(4, slTop - pFs - 7);
            ctx.fillStyle = '#F23645';
            ctx.fillRect(x1, slLabelY, slW, pFs + 6);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(slLabel, x1 + 5, slLabelY + pFs * 0.85);
          }

          const statusTag = st.hitSide ? ` · ${st.hitSide} HIT` : '';
          const midLabel = compact
            ? `R:R ${rr}${lotTag}${statusTag}`
            : `${st.isLong ? 'LONG' : 'SHORT'} · R:R ${rr}${lotTag}${statusTag}`;
          const midW = ctx.measureText(midLabel).width + 10;
          ctx.fillStyle = st.hitSide === 'TP' ? '#089981' : (st.hitSide === 'SL' ? '#F23645' : '#5D606B');
          ctx.fillRect(x1 + 5, y1 - pFs / 2 - 2, midW, pFs + 5);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(midLabel, x1 + 10, y1 + pFs * 0.35);
        }
      } else if ((d.type === 'brush' || d.type === 'highlighter') && d.pts?.length > 1) {
        if (d.type === 'highlighter') {
          ctx.lineWidth = Math.max(8, lw * 4);
          ctx.strokeStyle = fillCol;
          ctx.lineCap = 'round';
        }
        ctx.beginPath();
        d.pts.forEach((pt, idx) => {
          const pos = this.anchorToScreen({ nx: pt.x, ny: pt.y, price: pt.p, time: pt.t, futureBars: pt.fb, baseTf: d.baseTf });
          if (pos.x !== null && isFinite(pos.x)) {
            if (idx === 0) ctx.moveTo(pos.x, pos.y); else ctx.lineTo(pos.x, pos.y);
          }
        });
        ctx.stroke();
      } else if (SINGLE_PT_TOOLS.has(d.type)) {
        ctx.setLineDash([]);
        const fs = this.getScaledFontSize(d.fontSize || 13, 6, 30);
        const weight = d.textBold ? 'bold ' : '';
        const italic = d.textItalic ? 'italic ' : '';
        ctx.font = `${italic}${weight}${fs}px sans-serif`;
        const priceTag = d.p1 != null ? Number(d.p1).toFixed(meta.prec) : 'Price';
        const lbl = d.text || (d.type === 'pricelabel' || d.type === 'price_note' ? priceTag : 'Note');
        if (d.type === 'arrowup' || d.type === 'arrowdown' || d.type === 'flag' || d.type === 'pin' || d.type === 'signpost' || d.type === 'emojis' || d.type === 'stickers' || d.type === 'icons') {
          ctx.fillStyle = col;
          const iconSize = this.getScaledFontSize((Number(d.fontSize) || 18) + 6, 12, 46);
          ctx.font = `bold ${iconSize}px sans-serif`;
          const defaultGlyphMap = {
            arrowup: '▲',
            arrowdown: '▼',
            flag: '⚑',
            pin: '📍',
            signpost: '✪',
            emojis: '🚀',
            stickers: '🎯',
            icons: '💎'
          };
          const chosenGlyph = d.emojiIcon || defaultGlyphMap[d.type] || '●';
          ctx.fillText(chosenGlyph, x1 - iconSize * 0.4, y1 + iconSize * 0.35);
        } else if (d.type === 'callout' || d.type === 'comment' || d.type === 'pricelabel' || d.type === 'note' || d.type === 'price_note' || d.type === 'idea') {
          ctx.fillStyle = col;
          const prefix = d.type === 'idea' ? '💡 ' : '';
          const fullTxt = prefix + lbl;
          ctx.fillRect(x1, y1 - fs - 4, ctx.measureText(fullTxt).width + 10, fs + 6);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(fullTxt, x1 + 5, y1 - 2);
        } else if (d.type === 'table') {
          const tCols = Math.max(1, Math.min(5, Number(d.tableCols) || 2));
          const tRows = Math.max(1, Math.min(8, Number(d.tableRows) || 3));
          const cw = 54, ch = 22;
          const totalW = cw * tCols, totalH = ch * tRows;
          ctx.fillStyle = fillCol;
          ctx.fillRect(x1, y1, totalW, totalH);
          ctx.strokeRect(x1, y1, totalW, totalH);
          ctx.beginPath();
          for (let c = 1; c < tCols; c++) {
            ctx.moveTo(x1 + cw * c, y1); ctx.lineTo(x1 + cw * c, y1 + totalH);
          }
          for (let r = 1; r < tRows; r++) {
            ctx.moveTo(x1, y1 + ch * r); ctx.lineTo(x1 + totalW, y1 + ch * r);
          }
          ctx.stroke();
          if (d.text) {
            ctx.fillStyle = d.textColor || col;
            ctx.font = 'bold 11px sans-serif';
            ctx.fillText(d.text, x1 + 6, y1 + 15);
          }
        } else if (d.type === 'image') {
          const iw = Number(d.imgWidth) || 120;
          const ih = Number(d.imgHeight) || 84;
          const imgObj = d.imageDataUrl ? getCachedImage(d.imageDataUrl, () => this.scheduleOverlayDraw()) : null;
          if (imgObj) {
            ctx.drawImage(imgObj, x1, y1, iw, ih);
            ctx.strokeRect(x1, y1, iw, ih);
          } else {
            ctx.fillStyle = fillCol;
            ctx.fillRect(x1, y1, iw, ih);
            ctx.strokeRect(x1, y1, iw, ih);
            ctx.fillStyle = col;
            ctx.font = 'bold 11px sans-serif';
            ctx.fillText('🖼 Tap Settings to Pick Photo', x1 + 8, y1 + ih / 2);
          }
        } else if (d.type === 'post') {
          const pw = 156, ph = 58;
          ctx.fillStyle = isLight ? '#FFFFFF' : '#161A25';
          ctx.fillRect(x1, y1, pw, ph);
          ctx.strokeRect(x1, y1, pw, ph);
          ctx.fillStyle = col;
          ctx.font = 'bold 11px sans-serif';
          ctx.fillText(d.postHandle || '@NoxAlgo', x1 + 10, y1 + 18);
          ctx.fillStyle = isLight ? '#131313' : '#D1D4DC';
          ctx.font = '11px sans-serif';
          ctx.fillText((d.text || 'Chart setup note').slice(0, 22), x1 + 10, y1 + 38);
        } else {
          ctx.fillStyle = d.textColor || col;
          ctx.fillText(lbl, x1, y1);
        }
      }

      if (
        d.text &&
        !SINGLE_PT_TOOLS.has(d.type) &&
        !['trend', 'ray', 'infoline', 'extendedline', 'trendangle', 'forecast', 'channel', 'regression_trend', 'rect', 'measure', 'measure_range', 'daterange', 'pricerange', 'circle', 'ellipse', 'triangle'].includes(d.type)
      ) {
        const lx1 = Math.min(x1, x2);
        const lx2 = Math.max(x1, x2, lx1 + 40);
        const lyTop = Math.min(y1, y2);
        const lyBot = Math.max(y1, y2, lyTop + 20);
        this.drawBoxTextAligned(ctx, d, lx1, lyTop, lx2 - lx1, lyBot - lyTop);
      }

      ctx.restore();
    }

    bindDrawingLayerEvents() {
      if (!this.canvas || !this.el) return;
      let mode = null;
      let lastX = 0, lastY = 0;
      let dragStartX = 0, dragStartY = 0;
      let movedDist = 0;
      let activeHandleIdx = null;
      let anchoredObj = null;
      let awaitingSecondTap = false;
      let gestureStartArray = null;
      let moveSnapshot = null;
      let moveStartLogical = null;

      const timeToLogicalFloat = (tVal) => {
        if (!this.bars.length || tVal == null) return null;
        const stepSec = this.getCurrentCandleSpanSec();
        const lastIdx = this.bars.length - 1;
        const firstBar = this.bars[0];
        const lastBar = this.bars[lastIdx];
        const numT = Number(tVal);
        if (numT >= lastBar.time) {
          return lastIdx + (numT - lastBar.time) / stepSec;
        }
        if (numT <= firstBar.time) {
          return (numT - firstBar.time) / stepSec;
        }
        const idx = this.findNearestBarIndex(numT);
        return idx + (numT - this.bars[idx].time) / stepSec;
      };

      const logicalFloatToTime = (logVal) => {
        if (!this.bars.length || logVal == null || !isFinite(logVal)) return null;
        const stepSec = this.getCurrentCandleSpanSec();
        const lastIdx = this.bars.length - 1;
        const firstBar = this.bars[0];
        const lastBar = this.bars[lastIdx];
        if (logVal >= lastIdx) {
          return Math.round(lastBar.time + (logVal - lastIdx) * stepSec);
        }
        if (logVal <= 0) {
          return Math.round(firstBar.time + logVal * stepSec);
        }
        const baseIdx = Math.max(0, Math.min(lastIdx - 1, Math.floor(logVal)));
        const frac = logVal - baseIdx;
        const span = Math.max(60, this.bars[baseIdx + 1].time - this.bars[baseIdx].time);
        return Math.round(this.bars[baseIdx].time + frac * span);
      };

      const shiftPriceByScreenDelta = (basePrice, baseSy, totalDy) => {
        if (basePrice == null || !isFinite(basePrice) || !this.mainSeries) return basePrice;
        const py = this.mainSeries.priceToCoordinate(basePrice);
        const startSy = (py !== null && isFinite(py)) ? py : baseSy;
        const nextP = this.mainSeries.coordinateToPrice(startSy + totalDy);
        if (nextP !== null && isFinite(nextP)) return Number(nextP);
        return basePrice;
      };

      const updatePlacementBanner = (stepNum, msg) => {
        const banner = document.getElementById('toolPlaceBanner');
        const badge = document.getElementById('toolPlaceStepBadge');
        const txt = document.getElementById('toolPlaceText');
        if (!banner || !badge || !txt) return;
        badge.textContent = stepNum;
        txt.textContent = msg;
        banner.classList.remove('hidden');
      };

      const finalizeDrawing = (obj) => {
        const placedToolType = obj.type;
        if (window.__TV_PENDING_ALERT_MODE) {
          window.__TV_PENDING_ALERT_MODE = false;
          const meta = TVStore.getSymMeta(this.sym);
          const pxStr = obj.p1 != null ? Number(obj.p1).toFixed(meta.prec) : '';
          obj.isPriceAlert = true;
          obj.alertTriggered = false;
          obj.color = obj.color || '#FF9800';
          obj.dash = 'dashed';
          if (!obj.text) obj.text = `Alert @ ${pxStr}`;
          window.TVUI?.toast?.(`🔔 Price alert added @ ${pxStr}`);
        }

        const beforeArr = [...this.drawings];
        this.drawings.push(obj);
        TVHistory.saveBefore(this, beforeArr);
        this.saveDrawings();
        anchoredObj = null;
        awaitingSecondTap = false;
        gestureStartArray = null;
        moveSnapshot = null;
        moveStartLogical = null;
        this.draftDrawing = null;
        this.handleDragPos = null;
        this.placementStep = 0;
        this._ignoreClickUntil = performance.now() + 450;

        if (TVStore.keepDrawingMode && placedToolType && placedToolType !== 'eraser') {
          this.selectedDrawingId = null;
          window.TVUI?.updateObjectEditBar?.();
          updatePlacementBanner('Keep', `Tap to draw next ${placedToolType}`);
        } else {
          this.crosshairPos = null;
          document.getElementById('toolPlaceBanner')?.classList.add('hidden');
          this.selectedDrawingId = obj.id;
          window.TVUI?.setActiveTool?.('cursor');
          window.TVUI?.updateObjectEditBar?.();
        }
        window.TVUI?.checkAndTriggerPriceAlerts?.();
        this._renderOverlay();
      };

      const placeAtCurrentTarget = () => {
        const plot = this.getPlotBounds();
        if (!this.crosshairPos) {
          this.crosshairPos = { x: plot.right * 0.5, y: plot.bottom * 0.5 };
        }
        const tx = this.crosshairPos.x;
        const ty = this.crosshairPos.y;
        const anc = this.screenToAnchor(tx, ty);
        const tool = TVStore.activeTool;

        if (this.replaySelecting) {
          this.setReplayCutAtScreenX(tx);
          return;
        }

        if (tool === 'eraser') {
          const hit = this.hitTest(tx, ty, true);
          if (hit?.drawing) {
            const beforeArr = [...this.drawings];
            this.drawings = this.drawings.filter(x => x.id !== hit.drawing.id);
            TVHistory.saveBefore(this, beforeArr);
            if (this.selectedDrawingId === hit.drawing.id) this.selectedDrawingId = null;
            this.saveDrawings();
            window.TVUI?.updateObjectEditBar?.();
            if (!TVStore.keepDrawingMode) {
              window.TVUI?.setActiveTool?.('cursor');
            }
            this._renderOverlay();
            window.TVUI?.toast?.('Drawing removed');
          }
          return;
        }

        const prevCol = TVStore.lastToolColor || '#2962FF';
        const prevFill = TVStore.lastToolFill || 'rgba(41, 98, 255, 0.2)';

        if (MULTI_PT_MAX[tool]) {
          const maxPts = MULTI_PT_MAX[tool];
          if (!this.activeMultiDrawing) {
            this.activeMultiDrawing = {
              id: 'd_' + Date.now(),
              type: tool,
              baseTf: anc.baseTf,
              x1: anc.nx, y1: anc.ny, p1: anc.price, t1: anc.time, fb1: anc.futureBars,
              x2: anc.nx, y2: anc.ny, p2: anc.price, t2: anc.time, fb2: anc.futureBars,
              pts: [{ x: anc.nx, y: anc.ny, p: anc.price, t: anc.time, fb: anc.futureBars }],
              color: prevCol, fillColor: prevFill, width: 2, dash: 'solid', visibleAllTfs: true
            };
          } else {
            this.activeMultiDrawing.pts.push({ x: anc.nx, y: anc.ny, p: anc.price, t: anc.time, fb: anc.futureBars });
            this.activeMultiDrawing.x2 = anc.nx;
            this.activeMultiDrawing.y2 = anc.ny;
            this.activeMultiDrawing.p2 = anc.price;
            this.activeMultiDrawing.t2 = anc.time;
            this.activeMultiDrawing.fb2 = anc.futureBars;
          }
          if (this.activeMultiDrawing.pts.length >= maxPts) {
            this.completeActiveMultiDrawing();
          } else {
            const bar = document.getElementById('multiPtFinishBar');
            const lbl = document.getElementById('multiPtLabel');
            if (bar && lbl) {
              lbl.textContent = `${tool.toUpperCase()} (${this.activeMultiDrawing.pts.length}/${maxPts} pts)`;
              bar.classList.remove('hidden');
            }
            updatePlacementBanner(`${this.activeMultiDrawing.pts.length} of ${maxPts}`, 'Move target & tap next point');
            this._renderOverlay();
          }
          return;
        }

        if (SINGLE_PT_TOOLS.has(tool)) {
          const isText = ['text', 'anchored_text', 'note', 'callout', 'comment', 'idea'].includes(tool);
          const obj = {
            id: 'd_' + Date.now(),
            type: tool,
            baseTf: anc.baseTf,
            x1: anc.nx, y1: anc.ny, p1: anc.price, t1: anc.time, fb1: anc.futureBars,
            x2: anc.nx, y2: anc.ny, p2: anc.price, t2: anc.time, fb2: anc.futureBars,
            text: isText ? 'Note' : '',
            emojiIcon: tool === 'emojis' ? '🚀' : (tool === 'stickers' ? '🎯' : (tool === 'icons' ? '💎' : '')),
            vwapSource: 'hlc3',
            vwapBands: false,
            vpRows: 14,
            vpPocColor: '#FF9800',
            tableRows: 3,
            tableCols: 2,
            postHandle: '@NoxAlgo',
            color: prevCol,
            textColor: prevCol,
            fontSize: ['emojis', 'stickers', 'icons'].includes(tool) ? 20 : 12,
            textBold: true,
            width: 2,
            dash: 'solid',
            visibleAllTfs: true
          };
          finalizeDrawing(obj);
          return;
        }

        if (tool === 'long' || tool === 'short') {
          const isLong = tool === 'long';
          const barSpacing = this.chart?.timeScale()?.options?.barSpacing || 7;
          const boxWidthPx = Math.max(48, barSpacing * 10);
          const tpOffsetPx = Math.max(36, Math.min(72, plot.bottom * 0.12));
          const slOffsetPx = Math.max(24, Math.min(48, plot.bottom * 0.08));

          const tpAnc = this.screenToAnchor(tx + boxWidthPx, isLong ? ty - tpOffsetPx : ty + tpOffsetPx, true);
          const slAnc = this.screenToAnchor(tx + boxWidthPx, isLong ? ty + slOffsetPx : ty - slOffsetPx, true);

          const posObj = {
            id: 'd_' + Date.now(),
            type: tool,
            baseTf: anc.baseTf,
            x1: anc.nx, y1: anc.ny, p1: anc.price, t1: anc.time, fb1: anc.futureBars,
            x2: tpAnc.nx, y2: tpAnc.ny, p2: tpAnc.price, t2: tpAnc.time, fb2: tpAnc.futureBars,
            y3: slAnc.ny, p3: slAnc.price,
            color: prevCol,
            fillColor: prevFill,
            fillEnabled: true,
            tpColor: TVStore.lastPosTpColor || 'rgba(8, 153, 129, 0.2)',
            slColor: TVStore.lastPosSlColor || 'rgba(242, 54, 69, 0.2)',
            layerOrder: 'back',
            accountSize: 1000,
            lotSize: 1,
            riskPct: 1,
            compactStats: false,
            alwaysShowStats: false,
            width: 2,
            dash: 'solid',
            visibleAllTfs: true
          };
          finalizeDrawing(posObj);
          return;
        }

        if (!awaitingSecondTap) {
          anchoredObj = {
            id: 'd_' + Date.now(),
            type: tool,
            baseTf: anc.baseTf,
            x1: anc.nx, y1: anc.ny, p1: anc.price, t1: anc.time, fb1: anc.futureBars,
            x2: anc.nx, y2: anc.ny, p2: anc.price, t2: anc.time, fb2: anc.futureBars,
            y3: anc.ny, p3: anc.price,
            chanOffY: 0.08,
            vpRows: 14,
            vpPocColor: '#FF9800',
            color: prevCol,
            fillColor: prevFill,
            fillEnabled: true,
            width: 2,
            dash: 'solid',
            visibleAllTfs: true
          };
          this.draftDrawing = anchoredObj;
          awaitingSecondTap = true;
          this.placementStep = 2;
          updatePlacementBanner('2 of 2', 'Move target & tap again to release');
          this._renderOverlay();
        } else if (anchoredObj) {
          anchoredObj.x2 = anc.nx;
          anchoredObj.y2 = anc.ny;
          anchoredObj.p2 = anc.price;
          anchoredObj.t2 = anc.time;
          anchoredObj.fb2 = anc.futureBars;
          finalizeDrawing(anchoredObj);
        }
      };

      const onStart = (sx, sy) => {
        window.TVUI?.selectPane?.(this.id, false);
        window.TVUI?.closeAllPopovers?.();

        lastX = sx;
        lastY = sy;
        dragStartX = sx;
        dragStartY = sy;
        movedDist = 0;
        this.handleDragPos = null;

        const tool = TVStore.activeTool;

        if (this.replaySelecting) {
          mode = 'targetGlide';
          const plot = this.getPlotBounds();
          if (!this.crosshairPos) this.crosshairPos = { x: plot.right * 0.65, y: plot.bottom * 0.5 };
          this._renderOverlay();
          return;
        }

        if (tool === 'eraser') {
          const hit = this.hitTest(sx, sy, true);
          if (hit?.drawing) {
            const beforeArr = [...this.drawings];
            this.drawings = this.drawings.filter(x => x.id !== hit.drawing.id);
            TVHistory.saveBefore(this, beforeArr);
            if (this.selectedDrawingId === hit.drawing.id) this.selectedDrawingId = null;
            this.saveDrawings();
            window.TVUI?.updateObjectEditBar?.();
            if (!TVStore.keepDrawingMode) {
              window.TVUI?.setActiveTool?.('cursor');
            }
            this._renderOverlay();
            window.TVUI?.toast?.('Drawing removed');
          }
          return;
        }

        if (tool && tool !== 'cursor') {
          if (tool === 'brush' || tool === 'highlighter') {
            const anc = this.screenToAnchor(sx, sy, true);
            mode = 'brush';
            this.draftDrawing = {
              id: 'd_' + Date.now(),
              type: tool,
              baseTf: anc.baseTf,
              x1: anc.nx, y1: anc.ny, p1: anc.price, t1: anc.time, fb1: anc.futureBars,
              x2: anc.nx, y2: anc.ny, p2: anc.price, t2: anc.time, fb2: anc.futureBars,
              pts: [{ x: anc.nx, y: anc.ny, p: anc.price, t: anc.time, fb: anc.futureBars }],
              color: TVStore.lastToolColor || '#2962FF',
              fillColor: TVStore.lastToolFill || 'rgba(41, 98, 255, 0.25)',
              width: 2.5, dash: 'solid', visibleAllTfs: true
            };
            this._renderOverlay();
            return;
          }

          mode = 'targetGlide';
          const plot = this.getPlotBounds();
          if (!this.crosshairPos) {
            this.crosshairPos = { x: plot.right * 0.5, y: plot.bottom * 0.5 };
          }
          this._renderOverlay();
          return;
        }

        const hit = this.hitTest(sx, sy);
        if (hit) {
          this.selectedDrawingId = hit.drawing.id;
          window.TVUI?.updateObjectEditBar?.();
          if (!hit.drawing.locked && !TVStore.allDrawingsLocked) {
            gestureStartArray = JSON.parse(JSON.stringify(this.drawings));
            moveSnapshot = JSON.parse(JSON.stringify(hit.drawing));
            const ts = this.chart?.timeScale();
            const lStart = ts?.coordinateToLogical?.(dragStartX);
            moveStartLogical = (lStart !== null && isFinite(lStart)) ? Number(lStart) : null;
            if (hit.handleIdx !== null) {
              mode = 'handle';
              activeHandleIdx = hit.handleIdx;
              const handles = this.getHandles(hit.drawing);
              const hObj = handles.find(h => h.idx === hit.handleIdx) || { x: sx, y: sy };
              this.handleDragPos = { x: hObj.x, y: hObj.y };
            } else {
              mode = 'move';
            }
          }
          this._renderOverlay();
        } else {
          this.selectedDrawingId = null;
          window.TVUI?.updateObjectEditBar?.();
          this._renderOverlay();
        }
      };

      const onMove = (sx, sy) => {
        if (!mode) return;
        const dx = sx - lastX;
        const dy = sy - lastY;
        const totalDx = sx - dragStartX;
        const totalDy = sy - dragStartY;
        lastX = sx;
        lastY = sy;
        movedDist += Math.hypot(dx, dy);

        if (mode === 'targetGlide') {
          const plot = this.getPlotBounds();
          if (!this.crosshairPos) {
            this.crosshairPos = { x: plot.right * 0.5, y: plot.bottom * 0.5 };
          }
          this.crosshairPos.x = Math.max(4, Math.min(plot.right - 2, this.crosshairPos.x + dx));
          this.crosshairPos.y = Math.max(4, Math.min(plot.bottom - 2, this.crosshairPos.y + dy));

          if (awaitingSecondTap && anchoredObj) {
            const anc = this.screenToAnchor(this.crosshairPos.x, this.crosshairPos.y);
            anchoredObj.x2 = anc.nx;
            anchoredObj.y2 = anc.ny;
            anchoredObj.p2 = anc.price;
            anchoredObj.t2 = anc.time;
            anchoredObj.fb2 = anc.futureBars;
          }
          this._renderOverlay();
          return;
        }

        const anc = this.screenToAnchor(sx, sy);

        if (mode === 'brush' && this.draftDrawing) {
          const brushAnc = this.screenToAnchor(sx, sy, true);
          this.draftDrawing.pts.push({ x: brushAnc.nx, y: brushAnc.ny, p: brushAnc.price, t: brushAnc.time, fb: brushAnc.futureBars });
          this.draftDrawing.x2 = brushAnc.nx;
          this.draftDrawing.y2 = brushAnc.ny;
          this.draftDrawing.p2 = brushAnc.price;
          this.draftDrawing.t2 = brushAnc.time;
          this.draftDrawing.fb2 = brushAnc.futureBars;
          this._renderOverlay();
        } else if (mode === 'move' && this.selectedDrawingId && moveSnapshot) {
          const d = this.drawings.find(x => x.id === this.selectedDrawingId);
          if (d) {
            const { w: W, h: H } = this.getPaneDimensions();
            const ts = this.chart?.timeScale();
            const lCur = ts?.coordinateToLogical?.(sx);
            let logicalDelta = 0;
            if (moveStartLogical !== null && lCur !== null && isFinite(lCur)) {
              logicalDelta = Number(lCur) - moveStartLogical;
            } else {
              const barSpacing = Math.max(2, Number(ts?.options?.barSpacing) || 7);
              logicalDelta = totalDx / barSpacing;
            }

            const shiftPt = (origX, origY, origP, origT, origFb) => {
              const nextP = shiftPriceByScreenDelta(origP, (origY ?? 0.5) * H, totalDy);
              let nextT = origT;
              const baseLog = origT != null
                ? timeToLogicalFloat(origT)
                : (this.bars.length ? (this.bars.length - 1 + (origFb || 0)) : null);
              if (baseLog !== null && isFinite(baseLog)) {
                nextT = logicalFloatToTime(baseLog + logicalDelta);
              }
              const nextNx = ((origX ?? 0.5) * W + totalDx) / Math.max(1, W);
              const nextNy = ((origY ?? 0.5) * H + totalDy) / Math.max(1, H);
              const nextFb = (origFb || 0) + logicalDelta;
              return { nx: nextNx, ny: nextNy, price: nextP, time: nextT, fb: nextFb };
            };

            const s1 = shiftPt(moveSnapshot.x1, moveSnapshot.y1, moveSnapshot.p1, moveSnapshot.t1, moveSnapshot.fb1);
            d.x1 = s1.nx; d.y1 = s1.ny; d.p1 = s1.price; d.t1 = s1.time; d.fb1 = s1.fb;

            if (moveSnapshot.p2 != null || moveSnapshot.t2 != null || moveSnapshot.x2 != null) {
              const s2 = shiftPt(moveSnapshot.x2, moveSnapshot.y2, moveSnapshot.p2, moveSnapshot.t2, moveSnapshot.fb2);
              d.x2 = s2.nx; d.y2 = s2.ny; d.p2 = s2.price; d.t2 = s2.time; d.fb2 = s2.fb;
            }

            if (moveSnapshot.p3 != null || moveSnapshot.y3 != null) {
              const s3 = shiftPt(moveSnapshot.x2, moveSnapshot.y3, moveSnapshot.p3, moveSnapshot.t2, moveSnapshot.fb2);
              d.y3 = s3.ny; d.p3 = s3.price;
            }

            if (d.isPriceAlert) d.alertTriggered = false;

            if (Array.isArray(moveSnapshot.pts)) {
              d.pts = moveSnapshot.pts.map(pt => {
                const sp = shiftPt(pt.x, pt.y, pt.p, pt.t, pt.fb);
                return { x: sp.nx, y: sp.ny, p: sp.price, t: sp.time, fb: sp.fb };
              });
            }
            this._renderOverlay();
          }
        } else if (mode === 'handle' && this.selectedDrawingId) {
          const d = this.drawings.find(x => x.id === this.selectedDrawingId);
          if (d) {
            d.baseTf = anc.baseTf;
            if (d.pts?.length && d.type !== 'brush' && d.type !== 'highlighter' && d.pts[activeHandleIdx]) {
              d.pts[activeHandleIdx] = { x: anc.nx, y: anc.ny, p: anc.price, t: anc.time, fb: anc.futureBars };
            } else if (activeHandleIdx === 0) {
              d.x1 = anc.nx; d.y1 = anc.ny; d.p1 = anc.price; d.t1 = anc.time; d.fb1 = anc.futureBars;
              if (d.isPriceAlert) d.alertTriggered = false;
            } else if (activeHandleIdx === 1) {
              d.x2 = anc.nx; d.y2 = anc.ny; d.p2 = anc.price; d.t2 = anc.time; d.fb2 = anc.futureBars;
            } else if (activeHandleIdx === 2 && (d.type === 'long' || d.type === 'short')) {
              d.x2 = anc.nx; d.y3 = anc.ny; d.p3 = anc.price; d.t2 = anc.time; d.fb2 = anc.futureBars;
            }
            const updatedHandles = this.getHandles(d);
            const activeH = updatedHandles.find(h => h.idx === activeHandleIdx);
            this.handleDragPos = activeH ? { x: activeH.x, y: activeH.y } : { x: sx, y: sy };
            this._renderOverlay();
          }
        }
      };

      const onEnd = () => {
        if (mode === 'targetGlide') {
          if (movedDist <= 10) {
            placeAtCurrentTarget();
          }
        } else if (mode === 'brush' && this.draftDrawing) {
          const done = this.draftDrawing;
          finalizeDrawing(done);
        } else if (mode === 'move' || mode === 'handle') {
          if (movedDist >= 3 && gestureStartArray) {
            TVHistory.saveBefore(this, gestureStartArray);
            this.saveDrawings();
          }
          gestureStartArray = null;
          moveSnapshot = null;
          moveStartLogical = null;
          this.handleDragPos = null;
          this._renderOverlay();
        }
        mode = null;
        activeHandleIdx = null;
      };

      this.canvas.addEventListener('touchstart', (e) => {
        window.TVUI?.closeAllPopovers?.();
        if (!this.isDrawingModeActive() && !this.selectedDrawingId && !this.replaySelecting) return;
        e.preventDefault();
        this._ignoreClickUntil = performance.now() + 450;
        const rect = this.canvas.getBoundingClientRect();
        if (e.touches[0]) onStart(e.touches[0].clientX - rect.left, e.touches[0].clientY - rect.top);
      }, { passive: false });

      this.canvas.addEventListener('touchmove', (e) => {
        if (!mode) return;
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        if (e.touches[0]) onMove(e.touches[0].clientX - rect.left, e.touches[0].clientY - rect.top);
      }, { passive: false });

      this.canvas.addEventListener('touchend', () => {
        this._ignoreClickUntil = performance.now() + 450;
        if (mode) onEnd();
      });

      this.canvas.addEventListener('mousedown', (e) => {
        if (performance.now() < this._ignoreClickUntil) return;
        window.TVUI?.closeAllPopovers?.();
        if (!this.isDrawingModeActive() && !this.selectedDrawingId && !this.replaySelecting) return;
        if (e.button !== 0) return;
        const rect = this.canvas.getBoundingClientRect();
        onStart(e.clientX - rect.left, e.clientY - rect.top);
      });

      window.addEventListener('mousemove', (e) => {
        if (!mode) return;
        const rect = this.canvas.getBoundingClientRect();
        onMove(e.clientX - rect.left, e.clientY - rect.top);
      });

      window.addEventListener('mouseup', () => {
        if (mode) onEnd();
      });

      let tapStartX = 0;
      let tapStartY = 0;
      let tapStartTime = 0;

      this.el.addEventListener('touchstart', (e) => {
        window.TVUI?.closeAllPopovers?.();
        if (this.isDrawingModeActive() || this.selectedDrawingId || this.replaySelecting) return;
        if (e.target.closest('.pane-select-btn, .tv-jump-live-btn')) return;
        const t = e.touches[0];
        if (!t) return;
        tapStartX = t.clientX;
        tapStartY = t.clientY;
        tapStartTime = performance.now();
      }, { capture: true, passive: true });

      this.el.addEventListener('touchend', (e) => {
        if (performance.now() < this._ignoreClickUntil) return;
        if (this.isDrawingModeActive() || this.selectedDrawingId || this.replaySelecting) return;
        if (e.target.closest('.pane-select-btn, .tv-jump-live-btn')) return;
        const t = e.changedTouches?.[0];
        if (!t) return;
        const dt = performance.now() - tapStartTime;
        const dist = Math.hypot(t.clientX - tapStartX, t.clientY - tapStartY);
        if (dt < 380 && dist < 14) {
          this._ignoreClickUntil = performance.now() + 450;
          const rect = this.el.getBoundingClientRect();
          const hit = this.hitTest(t.clientX - rect.left, t.clientY - rect.top);
          if (hit?.drawing) {
            this.selectedDrawingId = hit.drawing.id;
            window.TVUI?.selectPane?.(this.id, false);
            window.TVUI?.updateObjectEditBar?.();
            this._renderOverlay();
          }
        }
      }, { capture: true, passive: true });

      this.el.addEventListener('click', (e) => {
        if (performance.now() < this._ignoreClickUntil) return;
        window.TVUI?.closeAllPopovers?.();
        if (this.isDrawingModeActive() || this.replaySelecting) return;
        if (e.target.closest('.pane-select-btn, .tv-jump-live-btn')) return;
        const rect = this.el.getBoundingClientRect();
        const hit = this.hitTest(e.clientX - rect.left, e.clientY - rect.top);
        if (hit?.drawing) {
          this.selectedDrawingId = hit.drawing.id;
          window.TVUI?.selectPane?.(this.id, false);
          window.TVUI?.updateObjectEditBar?.();
          this._renderOverlay();
        }
      }, { capture: true });
    }

    stopFeed() {
      this.reqId++;
      this.cleanups.forEach(fn => { try { fn(); } catch (_) {} });
      this.cleanups = [];
      this.startAlwaysRunningClock();
    }

    applyTick(bid, ask) {
      if (!bid || isNaN(bid) || this.replayActive) return;
      if (DataFeed.isSymbolMarketClosed(this.sym)) return;

      const px = Number(bid);
      if (!isFinite(px) || px <= 0) return;

      if (!TVStore.quotes[this.sym]) {
        TVStore.quotes[this.sym] = {
          last: px,
          open: px,
          high: px,
          low: px,
          prevLast: px
        };
      } else {
        TVStore.quotes[this.sym].prevLast = TVStore.quotes[this.sym].last;
        TVStore.quotes[this.sym].last = px;
        TVStore.quotes[this.sym].high = Math.max(TVStore.quotes[this.sym].high, px);
        TVStore.quotes[this.sym].low = Math.min(TVStore.quotes[this.sym].low, px);
      }

      if (this.bars.length && this.mainSeries) {
        const step = Math.max(60, Number(this.tf) || 60);
        const nowSec = Math.floor(Date.now() / 1000);
        const lastBar = this.bars[this.bars.length - 1];
        const bucket = resolveAlignedCandleTime(lastBar.time, step, nowSec);

        if (bucket > lastBar.time) {
          if (!DataFeed.isWeekendTimestamp(bucket, this.sym, step)) {
            const newBar = {
              time: bucket,
              open: lastBar.close,
              high: Math.max(lastBar.close, px),
              low: Math.min(lastBar.close, px),
              close: px,
              volume: 1
            };
            this.bars.push(newBar);
            this.fullBars = [...this.bars];
            if ((this.chartStyle || 'candles') === 'heikin') {
              this.pushBarsToSeries();
            } else if (['line', 'area', 'baseline'].includes(this.chartStyle)) {
              this.mainSeries.update({ time: newBar.time, value: newBar.close });
            } else {
              this.mainSeries.update(newBar);
            }
            const rId = this.reqId;
            setTimeout(() => {
              if (rId === this.reqId) this.syncLatestOfficialBars();
            }, 2500);
          }
        } else {
          lastBar.close = px;
          lastBar.high = Math.max(lastBar.high, px);
          lastBar.low = Math.min(lastBar.low, px);
          if (this.fullBars.length) {
            this.fullBars[this.fullBars.length - 1] = { ...lastBar };
          }
          if ((this.chartStyle || 'candles') === 'heikin') {
            this.pushBarsToSeries();
          } else if (['line', 'area', 'baseline'].includes(this.chartStyle)) {
            this.mainSeries.update({ time: lastBar.time, value: lastBar.close });
          } else {
            this.mainSeries.update(lastBar);
          }
        }
        window.TVUI?.checkAndTriggerPriceAlerts?.();
        this._renderOverlay();
      }

      const meta = TVStore.getSymMeta(this.sym);
      const aVal = ask || px;

      if (this.id === TVStore.selectedPaneIdx) {
        const sellPxEl = document.getElementById('qtFloatSellPx');
        const buyPxEl = document.getElementById('qtFloatBuyPx');
        if (sellPxEl) sellPxEl.textContent = px.toFixed(meta.prec);
        if (buyPxEl) {
          const buyShown = aVal > px ? aVal : px + Math.pow(10, -meta.prec) * 2;
          buyPxEl.textContent = buyShown.toFixed(meta.prec);
        }
      }

      this.lastBid = px;
      if (ask && !isNaN(ask)) this.lastAsk = ask;
    }

    async startFeed(preserveDrawings = true) {
      this.stopFeed();
      if (this.replayActive) this.exitReplayMode();
      this._loadingMoreHistory = false;
      this._noMoreHistory = false;
      this._syncingLatest = false;
      this._lastLatestSyncMs = Date.now();
      const rId = this.reqId;

      if (!preserveDrawings) {
        this.loadStoredMeta();
        this.fullBars = [];
        this.bars = [];
        this.createMainSeries();
        this.resetPriceScale();
      } else {
        this.drawings = TVStore.getDrawings(this.sym);
        this._renderOverlay();
      }

      this.lastBid = null;
      this.lastAsk = null;
      this.resize(true);

      const bars = await DataFeed.loadHistory(this.sym, this.tf);
      if (rId !== this.reqId) return;

      this.fullBars = bars;
      this.bars = [...bars];
      this.resize(true);
      this.resetPriceScale();
      this.pushBarsToSeries();

      this.chart?.timeScale()?.scrollToRealTime();
      this.updateJumpToLiveButtonVisibility();
      window.TVUI?.checkAndTriggerPriceAlerts?.();
      this._renderOverlay();

      try {
        DataFeed.subscribeLive(
          this.sym,
          (b, a) => {
            if (rId === this.reqId) this.applyTick(b, a);
          },
          (fn) => this.cleanups.push(fn)
        );
      } catch (_) {}
    }
  }

  window.SuperChartPane = SuperChartPane;
})();
/* ============================================================================
   MT5 REAL-TIME BROKER CHART & SUB-SECOND TICK FEED OVERRIDE
   (Supports both MetaApi Cloud & Local/VPS Windows MT5 Python Bridge)
   ============================================================================ */
(function () {
  'use strict';

  if (typeof SuperChartPane === 'undefined' || typeof TVStore === 'undefined') return;

  const METAAPI_REGIONS = ['new-york', 'london', 'singapore', 'vint-hill', 'tokyo'];
  const brokerSymbolCache = new Map();
  let resolvedMetaApiRegion = null;

  function tfSecToMetaApi(tfSec) {
    const map = {
      '60': '1m',
      '180': '3m',
      '300': '5m',
      '900': '15m',
      '1800': '30m',
      '3600': '1h',
      '7200': '2h',
      '14400': '4h',
      '43200': '12h',
      '86400': '1d',
      '604800': '1w',
      '2592000': '1mn'
    };
    return map[String(tfSec)] || '1m';
  }

  function isMt5FeedReady() {
    const mt5 = TVStore.mt5;
    if (!mt5 || !mt5.connected) return false;
    const mode = mt5.mode || 'metaapi';
    if (mode === 'bridge') {
      return Boolean((mt5.bridgeUrl || '').trim());
    }
    return Boolean((mt5.metaApiToken || '').trim() && (mt5.metaApiAccountId || '').trim());
  }

  async function fetchJsonFast(url, headers = {}, timeoutMs = 4500) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { headers, cache: 'no-store', signal: ctrl.signal });
      if (!res.ok) return null;
      return await res.json();
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  async function getMetaApiRegionAndSymbol(baseSym) {
    const mt5 = TVStore.mt5;
    const token = (mt5.metaApiToken || '').trim();
    const accId = (mt5.metaApiAccountId || '').trim();
    const headers = { 'auth-token': token, 'Accept': 'application/json' };

    if (!resolvedMetaApiRegion) {
      if (mt5.region) {
        resolvedMetaApiRegion = mt5.region;
      } else {
        for (const reg of METAAPI_REGIONS) {
          const probe = await fetchJsonFast(
            `https://mt-client-api-v1.${reg}.agiliumtrade.ai/users/current/accounts/${accId}/account-information`,
            headers,
            3500
          );
          if (probe && (probe.login || probe.balance !== undefined)) {
            resolvedMetaApiRegion = reg;
            mt5.region = reg;
            break;
          }
        }
      }
    }

    const region = resolvedMetaApiRegion || 'new-york';
    const clean = String(baseSym || '').trim().toUpperCase();
    const cacheKey = `${accId}:${clean}`;
    if (brokerSymbolCache.has(cacheKey)) {
      return { region, brokerSym: brokerSymbolCache.get(cacheKey) };
    }

    const symList = await fetchJsonFast(
      `https://mt-client-api-v1.${region}.agiliumtrade.ai/users/current/accounts/${accId}/symbols`,
      headers,
      4000
    );

    if (Array.isArray(symList) && symList.length) {
      const exact = symList.find(s => String(s).toUpperCase() === clean);
      if (exact) {
        brokerSymbolCache.set(cacheKey, exact);
        return { region, brokerSym: exact };
      }
      const prefixed = symList.find(s => String(s).toUpperCase().startsWith(clean));
      if (prefixed) {
        brokerSymbolCache.set(cacheKey, prefixed);
        return { region, brokerSym: prefixed };
      }
      if (clean === 'XAUUSD') {
        const goldAlt = symList.find(s => /^GOLD/i.test(String(s)));
        if (goldAlt) {
          brokerSymbolCache.set(cacheKey, goldAlt);
          return { region, brokerSym: goldAlt };
        }
      }
    }

    brokerSymbolCache.set(cacheKey, clean);
    return { region, brokerSym: clean };
  }

  async function fetchMt5HistoricalBars(sym, tfSec, limit = 300) {
    const mt5 = TVStore.mt5;
    const mode = mt5.mode || 'metaapi';

    if (mode === 'bridge') {
      const baseUrl = String(mt5.bridgeUrl || '').trim().replace(/\/+$/, '');
      if (!baseUrl) return null;
      const data = await fetchJsonFast(
        `${baseUrl}/candles?symbol=${encodeURIComponent(sym)}&tf=${encodeURIComponent(tfSec)}&count=${limit}`,
        {},
        5000
      );
      const rawBars = Array.isArray(data?.bars) ? data.bars : (Array.isArray(data) ? data : null);
      if (!rawBars || !rawBars.length) return null;
      return rawBars
        .map(b => ({
          time: Number(b.time),
          open: Number(b.open),
          high: Number(b.high),
          low: Number(b.low),
          close: Number(b.close),
          volume: Number(b.volume || b.tick_volume || 0)
        }))
        .filter(b => isFinite(b.time) && isFinite(b.close) && b.close > 0)
        .sort((a, b) => a.time - b.time);
    }

    const token = (mt5.metaApiToken || '').trim();
    const accId = (mt5.metaApiAccountId || '').trim();
    const headers = { 'auth-token': token, 'Accept': 'application/json' };
    const { region, brokerSym } = await getMetaApiRegionAndSymbol(sym);
    const tfStr = tfSecToMetaApi(tfSec);

    const url = `https://mt-market-data-client-api-v1.${region}.agiliumtrade.ai/users/current/accounts/${accId}/historical-market-data/symbols/${encodeURIComponent(brokerSym)}/timeframes/${tfStr}/candles?limit=${limit}`;
    const raw = await fetchJsonFast(url, headers, 6000);
    if (!Array.isArray(raw) || !raw.length) return null;

    const bars = raw
      .map(c => {
        const ts = typeof c.time === 'number'
          ? (c.time > 1e11 ? Math.floor(c.time / 1000) : c.time)
          : Math.floor(new Date(c.time).getTime() / 1000);
        return {
          time: ts,
          open: Number(c.open),
          high: Number(c.high),
          low: Number(c.low),
          close: Number(c.close),
          volume: Number(c.tickVolume || c.volume || 0)
        };
      })
      .filter(b => isFinite(b.time) && b.time > 0 && isFinite(b.close) && b.close > 0)
      .sort((a, b) => a.time - b.time);

    const dedup = [];
    for (const b of bars) {
      if (dedup.length && dedup[dedup.length - 1].time === b.time) {
        dedup[dedup.length - 1] = b;
      } else {
        dedup.push(b);
      }
    }
    return dedup.length ? dedup : null;
  }

  async function fetchMt5LiveTick(sym) {
    const mt5 = TVStore.mt5;
    const mode = mt5.mode || 'metaapi';

    if (mode === 'bridge') {
      const baseUrl = String(mt5.bridgeUrl || '').trim().replace(/\/+$/, '');
      if (!baseUrl) return null;
      const t = await fetchJsonFast(`${baseUrl}/tick?symbol=${encodeURIComponent(sym)}`, {}, 2000);
      const bid = Number(t?.bid ?? t?.last ?? 0);
      const ask = Number(t?.ask ?? bid);
      if (bid > 0) {
        return { bid, ask, time: Number(t?.time || Math.floor(Date.now() / 1000)) };
      }
      return null;
    }

    const token = (mt5.metaApiToken || '').trim();
    const accId = (mt5.metaApiAccountId || '').trim();
    const headers = { 'auth-token': token, 'Accept': 'application/json' };
    const { region, brokerSym } = await getMetaApiRegionAndSymbol(sym);

    const p = await fetchJsonFast(
      `https://mt-client-api-v1.${region}.agiliumtrade.ai/users/current/accounts/${accId}/symbols/${encodeURIComponent(brokerSym)}/current-price`,
      headers,
      2500
    );
    const bid = Number(p?.bid ?? 0);
    const ask = Number(p?.ask ?? bid);
    if (bid > 0) {
      const ts = p?.time ? Math.floor(new Date(p.time).getTime() / 1000) : Math.floor(Date.now() / 1000);
      return { bid, ask, time: isFinite(ts) && ts > 0 ? ts : Math.floor(Date.now() / 1000) };
    }
    return null;
  }

  function applyMt5TickToPane(pane, tick) {
    if (!pane || !tick || !(tick.bid > 0)) return;
    const bid = tick.bid;
    pane.lastBid = bid;
    pane.lastAsk = tick.ask || bid;

    const cleanSym = String(pane.sym || '').toUpperCase();
    const prevQ = TVStore.quotes[cleanSym] || { open: bid, high: bid, low: bid };
    TVStore.quotes[cleanSym] = {
      open: prevQ.open || bid,
      high: Math.max(prevQ.high || bid, bid),
      low: Math.min(prevQ.low || bid, bid),
      prevLast: prevQ.last || bid,
      last: bid
    };

    if (pane.replayActive) return;
    if (!Array.isArray(pane.bars) || !pane.bars.length) return;

    const tfSec = Math.max(60, Number(pane.tf) || 60);
    const bucketTime = Math.floor(tick.time / tfSec) * tfSec;
    const lastBar = pane.bars[pane.bars.length - 1];

    if (bucketTime > lastBar.time) {
      const newBar = {
        time: bucketTime,
        open: bid,
        high: bid,
        low: bid,
        close: bid,
        volume: 1
      };
      pane.bars.push(newBar);
      if (Array.isArray(pane.fullBars)) pane.fullBars.push({ ...newBar });
    } else {
      lastBar.close = bid;
      if (bid > lastBar.high) lastBar.high = bid;
      if (bid < lastBar.low) lastBar.low = bid;
      lastBar.volume = (lastBar.volume || 0) + 1;
      if (Array.isArray(pane.fullBars) && pane.fullBars.length) {
        const fb = pane.fullBars[pane.fullBars.length - 1];
        fb.close = lastBar.close;
        fb.high = lastBar.high;
        fb.low = lastBar.low;
      }
    }

    const activeBar = pane.bars[pane.bars.length - 1];
    try {
      if (pane.series && typeof pane.series.update === 'function') {
        if (pane.chartStyle === 'line' || pane.chartStyle === 'area' || pane.chartStyle === 'baseline') {
          pane.series.update({ time: activeBar.time, value: activeBar.close });
        } else if (pane.chartStyle === 'heikin') {
          pane.applySeriesStyle?.();
        } else {
          pane.series.update(activeBar);
        }
      }
    } catch (_) {
      pane.applySeriesStyle?.();
    }

    if (typeof pane.updateOhlcHud === 'function') pane.updateOhlcHud(activeBar);
    if (typeof pane.updatePriceLine === 'function') pane.updatePriceLine(bid);
    pane.scheduleOverlayDraw?.();
    window.TVUI?.checkAndTriggerPriceAlerts?.();
  }

  const origStartFeed = SuperChartPane.prototype.startFeed;

  SuperChartPane.prototype.stopMt5LiveFeed = function () {
    if (this._mt5TickTimer) {
      clearInterval(this._mt5TickTimer);
      this._mt5TickTimer = null;
    }
    this._mt5TickBusy = false;
  };

  SuperChartPane.prototype.startFeed = async function (reset = false) {
    this.stopMt5LiveFeed();

    if (!isMt5FeedReady()) {
      return origStartFeed.call(this, reset);
    }

    const sym = String(this.sym || 'XAUUSD').toUpperCase();
    const tf = String(this.tf || '60');
    const reqToken = (this._mt5FeedToken = (this._mt5FeedToken || 0) + 1);

    if (this.ws) {
      try { this.ws.close(); } catch (_) {}
      this.ws = null;
    }
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }

    const mt5Bars = await fetchMt5HistoricalBars(sym, tf, 350);
    if (reqToken !== this._mt5FeedToken) return;

    if (!mt5Bars || !mt5Bars.length) {
      return origStartFeed.call(this, reset);
    }

    this.bars = mt5Bars;
    this.fullBars = mt5Bars.map(b => ({ ...b }));
    const last = mt5Bars[mt5Bars.length - 1];
    this.lastBid = last.close;

    TVStore.quotes[sym] = {
      open: mt5Bars[0].open,
      high: Math.max(...mt5Bars.slice(-50).map(x => x.high)),
      low: Math.min(...mt5Bars.slice(-50).map(x => x.low)),
      prevLast: last.close,
      last: last.close
    };

    if (typeof this.applySeriesStyle === 'function') {
      this.applySeriesStyle();
    } else if (this.series && typeof this.series.setData === 'function') {
      this.series.setData(this.bars);
    }

    if (reset) {
      this.chart?.timeScale()?.fitContent();
    }

    if (TVStore.selectedPaneIdx === this.id) {
      const descEl = document.getElementById('topSymDesc');
      const meta = TVStore.getSymMeta(sym);
      if (descEl) {
        descEl.textContent = `${meta.desc} · MT5 LIVE`;
      }
    }

    this.scheduleOverlayDraw?.();

    const pollIntervalMs = (TVStore.mt5.mode || 'metaapi') === 'bridge' ? 300 : 450;
    this._mt5TickTimer = setInterval(async () => {
      if (reqToken !== this._mt5FeedToken || this.el.classList.contains('hidden')) return;
      if (!isMt5FeedReady()) {
        this.stopMt5LiveFeed();
        origStartFeed.call(this, false);
        return;
      }
      if (this._mt5TickBusy) return;
      this._mt5TickBusy = true;
      try {
        const tick = await fetchMt5LiveTick(sym);
        if (reqToken === this._mt5FeedToken && tick) {
          applyMt5TickToPane(this, tick);
        }
      } finally {
        this._mt5TickBusy = false;
      }
    }, pollIntervalMs);
  };

  if (typeof MT5Engine !== 'undefined' && !MT5Engine._realChartHooked) {
    const origConnect = MT5Engine.connectAccount?.bind(MT5Engine);
    if (origConnect) {
      MT5Engine.connectAccount = async function (...args) {
        resolvedMetaApiRegion = null;
        brokerSymbolCache.clear();
        const res = await origConnect(...args);
        (TVStore.panes || []).forEach(p => {
          if (p && !p.el.classList.contains('hidden')) p.startFeed(true);
        });
        return res;
      };
    }

    const origDisconnect = MT5Engine.disconnectAccount?.bind(MT5Engine);
    if (origDisconnect) {
      MT5Engine.disconnectAccount = function (...args) {
        resolvedMetaApiRegion = null;
        brokerSymbolCache.clear();
        const res = origDisconnect(...args);
        (TVStore.panes || []).forEach(p => {
          p.stopMt5LiveFeed?.();
          if (p && !p.el.classList.contains('hidden')) p.startFeed(true);
        });
        return res;
      };
    }
    MT5Engine._realChartHooked = true;
  }
})();
