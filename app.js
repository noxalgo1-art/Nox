/* ============================================================================
   APP.JS — Supercharts Controller, Bull/Bear Wick & Chart Background Color
            Settings, Line Angle Snap Button (0°/45°/90°/135°/180°/225°/270°/315°),
            Quick Lock Button Before Settings Icon in Tool Settings Bar,
            Timeframe-Aware Tool Templates + Save Per Timeframe Batch Creator +
            Multi-TF Dot Indicator + Compact Template Spacing,
            Long-Press Movable Tool Settings & Color Palette (Persistent Save),
            Account & Profile Detail Modal (Login Info, Edit Name & Gallery Photo),
            Password Reset + Guest Mode + Verified Gmail & Google Sign-In,
            All-Chart & Background Price Alerts, 35314.png Logo (Auth & About),
            Drawings & Notifications Tab, About Page, Twelve Data API Key
            Manager, Fullscreen Movable Wheel Bar, Multi-Watchlist, Smooth
            Finger-Tracking Fullscreen Sheets, Swipeable Tabs & Tool Settings
   ============================================================================ */

(function () {
  'use strict';

  const {
    TVStore,
    TVFirebase,
    CloudSyncEngine,
    DataFeed,
    MT5Engine,
    SuperChartPane,
    TVHistory,
    exportPaneToCSV
  } = window;

  const GMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@gmail\.com$/i;
  const BLOCKED_LOCAL_PARTS = new Set([
    'test', 'testing', 'demo', 'dummy', 'fake', 'temp', 'example',
    'admin', 'user', 'abc', 'abcd', '123', '1234', '12345', '123456',
    'qwerty', 'asdf', 'djdj', 'djdjdj', 'djdjdjdj', 'xyz', 'none', 'null'
  ]);
  const DELETED_TPL_KEY = 'tvfb_deleted_tool_templates_v1';
  const MULTI_WL_STORAGE_KEY = 'tvfb_multi_watchlists_v1';
  const ALERT_LOGS_KEY = 'tvfb_triggered_alert_logs_v1';
  const PUSH_NOTIF_PREF_KEY = 'tvfb_push_notif_enabled_v1';
  const USER_PROFILE_STORAGE_KEY = 'tvfb_user_profile_v1';

  let appBooted = false;
  let authMode = 'login';
  let wakeLockRef = null;
  let activeSymCat = 'ALL';
  let activeIndCat = 'ALL';
  let symbolModalMode = 'switch';

  window.__TV_PENDING_ALERT_MODE = false;

  function applyNoxAlgoMonogramLogo() {
    const logoSrc = './35314.png';
    ['#splashScreen', '#view-about'].forEach((sel) => {
      const root = document.querySelector(sel);
      if (!root) return;
      root.querySelectorAll('img, svg').forEach((node) => {
        if (node.dataset.noxLogoApplied === '1') return;
        if (node.closest('button')) return;
        const rect = node.getBoundingClientRect ? node.getBoundingClientRect() : { width: 56, height: 56 };
        const size = Math.max(44, Math.min(96, Math.round(rect.width || rect.height || 56)));

        if (node.tagName === 'IMG') {
          node.src = logoSrc;
          node.alt = 'NoxAlgo';
          node.style.width = size + 'px';
          node.style.height = size + 'px';
          node.style.objectFit = 'cover';
          node.style.borderRadius = '12px';
          node.style.background = '#000000';
          node.style.display = 'block';
          if (sel !== '#view-about') node.style.margin = '0 auto';
          node.dataset.noxLogoApplied = '1';
        } else if (node.tagName === 'SVG') {
          if ((rect.width >= 24 && rect.height >= 24) || (node.parentElement?.className || '').toLowerCase().includes('logo')) {
            const img = document.createElement('img');
            img.src = logoSrc;
            img.alt = 'NoxAlgo';
            img.dataset.noxLogoApplied = '1';
            img.style.cssText = `width:${size}px;height:${size}px;object-fit:cover;border-radius:12px;background:#000000;display:block;${sel !== '#view-about' ? 'margin:0 auto;' : ''}`;
            node.replaceWith(img);
          }
        }
      });
    });
  }

  function loadSavedUserProfileOverride() {
    try {
      const raw = JSON.parse(localStorage.getItem(USER_PROFILE_STORAGE_KEY) || 'null');
      if (raw && typeof raw === 'object') {
        TVStore.currentUser = Object.assign({}, TVStore.currentUser || {}, raw);
      }
    } catch (_) {}
  }

  loadSavedUserProfileOverride();

  function loadMultiWatchlistState() {
    const fallbackSyms = Array.isArray(TVStore.watchlist) && TVStore.watchlist.length
      ? [...TVStore.watchlist]
      : ['XAUUSD', 'BTCUSD', 'SOLUSD', 'ETHUSD', 'EURUSD', 'GBPUSD'];

    try {
      const raw = JSON.parse(localStorage.getItem(MULTI_WL_STORAGE_KEY) || 'null');
      if (raw && Array.isArray(raw.lists) && raw.lists.length > 0) {
        const cleanLists = raw.lists
          .filter(l => l && l.id && l.name)
          .map(l => ({
            id: String(l.id),
            name: String(l.name),
            symbols: Array.isArray(l.symbols) ? [...l.symbols] : [...fallbackSyms]
          }));
        if (cleanLists.length > 0) {
          const activeId = cleanLists.some(l => l.id === raw.activeId)
            ? raw.activeId
            : cleanLists[0].id;
          return { activeId, lists: cleanLists };
        }
      }
    } catch (_) {}

    return {
      activeId: 'wl_default',
      lists: [{ id: 'wl_default', name: 'Watchlist', symbols: fallbackSyms }]
    };
  }

  let wlState = loadMultiWatchlistState();

  function getActiveWatchlistObj() {
    let cur = wlState.lists.find(l => l.id === wlState.activeId);
    if (!cur) {
      cur = wlState.lists[0];
      wlState.activeId = cur.id;
    }
    return cur;
  }

  function syncActiveWatchlistToStore() {
    const active = getActiveWatchlistObj();
    TVStore.watchlist = [...active.symbols];
    TVStore.saveWatchlist();
    try {
      localStorage.setItem(MULTI_WL_STORAGE_KEY, JSON.stringify(wlState));
    } catch (_) {}
  }

  function resetAccountWatchlistsToDefault() {
    const fallbackSyms = Array.isArray(TVStore.watchlist) && TVStore.watchlist.length
      ? [...TVStore.watchlist]
      : ['XAUUSD', 'BTCUSD', 'SOLUSD', 'ETHUSD', 'EURUSD', 'GBPUSD'];
    wlState = {
      activeId: 'wl_default',
      lists: [{ id: 'wl_default', name: 'Watchlist', symbols: fallbackSyms }]
    };
    try { localStorage.setItem(MULTI_WL_STORAGE_KEY, JSON.stringify(wlState)); } catch (_) {}
    syncActiveWatchlistToStore();
  }

  function applyAccountWatchlistsToUI() {
    wlState = loadMultiWatchlistState();
    syncActiveWatchlistToStore();
    ensureWatchlistManagerUI();
    renderWatchlist();
    updateMiniWheelLabels();
    updateMT5StatusBadges();
  }

  window.TVAccountWatchlists = {
    exportState: () => JSON.parse(JSON.stringify(wlState)),
    importState: (savedWl) => {
      if (savedWl && Array.isArray(savedWl.lists) && savedWl.lists.length > 0) {
        const cleanLists = savedWl.lists
          .filter(l => l && l.id && l.name)
          .map(l => ({
            id: String(l.id),
            name: String(l.name),
            symbols: Array.isArray(l.symbols) ? [...l.symbols] : []
          }));
        if (cleanLists.length > 0) {
          wlState = {
            activeId: cleanLists.some(l => l.id === savedWl.activeId) ? savedWl.activeId : cleanLists[0].id,
            lists: cleanLists
          };
          try { localStorage.setItem(MULTI_WL_STORAGE_KEY, JSON.stringify(wlState)); } catch (_) {}
          syncActiveWatchlistToStore();
          return;
        }
      }
      resetAccountWatchlistsToDefault();
    },
    reset: () => resetAccountWatchlistsToDefault(),
    refreshUI: () => applyAccountWatchlistsToUI()
  };

  syncActiveWatchlistToStore();

  function loadDeletedTombstones() {
    try {
      const arr = JSON.parse(localStorage.getItem(DELETED_TPL_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) {
      return new Set();
    }
  }

  function saveDeletedTombstones(setObj) {
    try {
      localStorage.setItem(DELETED_TPL_KEY, JSON.stringify([...setObj]));
    } catch (_) {}
  }

  const deletedTemplateTombstones = loadDeletedTombstones();

  function makeTplTombstoneKey(toolType, tplName) {
    return `${String(toolType || 'trend')}::${String(tplName || '')}`;
  }

  const savedSession = TVStore.getResumeState();
  const sPanes = savedSession.panes || [];

  const panes = [
    new SuperChartPane(0, sPanes[0]?.sym || 'XAUUSD', sPanes[0]?.tf || '60'),
    new SuperChartPane(1, sPanes[1]?.sym || 'EURUSD', sPanes[1]?.tf || '300'),
    new SuperChartPane(2, sPanes[2]?.sym || 'BTCUSD', sPanes[2]?.tf || '300'),
    new SuperChartPane(3, sPanes[3]?.sym || 'GBPUSD', sPanes[3]?.tf || '900')
  ];

  panes.forEach((p, idx) => {
    if (sPanes[idx]?.chartStyle) p.chartStyle = sPanes[idx].chartStyle;
    const selBtn = document.createElement('button');
    selBtn.type = 'button';
    selBtn.className = 'pane-select-btn';
    selBtn.textContent = `#${idx + 1}`;
    selBtn.title = `Select Chart ${idx + 1}`;
    selBtn.onclick = (ev) => {
      ev.stopPropagation();
      selectPane(idx, true);
    };
    p.el.appendChild(selBtn);
  });
  TVStore.panes = panes;

  function activePane() {
    return panes[TVStore.selectedPaneIdx] || panes[0];
  }

  function persistWorkspaceNow(navOverride = null) {
    syncActiveWatchlistToStore();
    TVStore.saveResumeState(navOverride);
    TVStore.saveMT5();
    syncActiveAlertsToAndroidBackground(false);
  }

  function hapticTick(ms = 14) {
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(ms);
      }
    } catch (_) {}
  }

  function playAlertSound() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});

      const now = ctx.currentTime;
      const freqs = [880, 1174.66, 1567.98];
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(f, now + i * 0.12);
        gain.gain.setValueAtTime(0.22, now + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.12);
        osc.stop(now + i * 0.12 + 0.26);
      });
    } catch (_) {}
  }

  document.addEventListener('visibilitychange', () => {
    persistWorkspaceNow();
    if (document.hidden) {
      syncActiveAlertsToAndroidBackground(true);
    } else if (appBooted) {
      syncFromBackgroundAlerts();
      panes.forEach(p => {
        if (!p.el.classList.contains('hidden')) {
          p.resize();
          if (!p.bars.length) p.startFeed(true).then(() => p.chart?.timeScale()?.fitContent());
        }
      });
    }
  });

  window.addEventListener('pagehide', () => {
    syncActiveAlertsToAndroidBackground(true);
    persistWorkspaceNow();
  });
  window.addEventListener('beforeunload', () => {
    syncActiveAlertsToAndroidBackground(true);
    persistWorkspaceNow();
  });

  const toastEl = document.getElementById('toastPill');
  let toastTimer = null;

  function showToast(msg, ms = 2400) {
    if (!toastEl) return;
    if (toastTimer) clearTimeout(toastTimer);
    toastEl.textContent = msg;
    toastEl.style.display = 'block';
    if (ms > 0) {
      toastTimer = setTimeout(() => {
        toastEl.style.display = 'none';
      }, ms);
    }
  }

  function closeAllPopovers() {
    closePalettePopoverCleanly();
    document.getElementById('toolTemplatesPopover')?.classList.remove('open');
  }

  function closeAllSheetsAndModals() {
    closeAllPopovers();
    closeSlidingHub();
    document.querySelectorAll('.sheet-backdrop, .modal-backdrop').forEach(el => {
      el.classList.remove('open');
    });
  }

  function hideSplashScreen() {
    const splash = document.getElementById('splashScreen');
    if (!splash || splash.classList.contains('hidden')) return;
    splash.style.opacity = '0';
    setTimeout(() => splash.classList.add('hidden'), 180);
  }

  function isGenuineGmail(email) {
    const clean = String(email || '').trim().toLowerCase();
    if (!GMAIL_REGEX.test(clean)) return false;
    const local = clean.split('@')[0].replace(/\./g, '');
    if (local.length < 4 || BLOCKED_LOCAL_PARTS.has(local) || /^(.)\1+$/.test(local)) return false;
    return true;
  }

  function showVerifyStep(email) {
    document.getElementById('authFormStep')?.classList.add('hidden');
    document.getElementById('verifyEmailStep')?.classList.remove('hidden');
    const targetEl = document.getElementById('verifyTargetEmail');
    if (targetEl) targetEl.textContent = email;
  }

  let resetSoftAuthUiRef = null;

  function showAuthFormStep() {
    document.getElementById('verifyEmailStep')?.classList.add('hidden');
    document.getElementById('authFormStep')?.classList.remove('hidden');
    if (typeof resetSoftAuthUiRef === 'function') resetSoftAuthUiRef();
  }

  async function finishWorkspaceBoot(badgeLabel = 'BASIC') {
    loadSavedUserProfileOverride();
    applyAccountWatchlistsToUI();
    hideSplashScreen();
    document.getElementById('authScreen')?.classList.add('hidden');
    document.getElementById('appShell')?.classList.remove('hidden');
    updateSyncStatusUI(badgeLabel);
    updateMT5StatusBadges();
    requestMobileNotificationPermission();

    if (!appBooted) {
      appBooted = true;
      const resume = TVStore.getResumeState();
      applyTheme(TVStore.theme, true, true);
      initUniversalMovableWidgets();
      renderFavToolbar();
      setGridLayout(resume.layoutGrid || '1x1', true);
      selectPane(resume.selectedPaneIdx || 0, false);
      panes[0].resize();
      await panes[0].startFeed(true);
      panes[0].resetPriceScale();
      panes[0].chart?.timeScale()?.fitContent();
      setTimeout(() => { panes[0].resize(); panes[0].chart?.timeScale()?.fitContent(); }, 120);
      DataFeed.refreshAllWatchlistQuotes().then(() => renderWatchlist());
      if (resume.activeNav && resume.activeNav !== 'chart') switchBottomNav(resume.activeNav, true);
    } else {
      applyTheme(TVStore.theme, true, true);
      setGridLayout(TVStore.layoutGrid || '1x1', true);
      selectPane(TVStore.selectedPaneIdx || 0, false);
      renderFavToolbar();
      setTimeout(() => {
        panes.forEach(p => {
          if (!p.el.classList.contains('hidden')) {
            p.resize();
            p.startFeed(true).then(() => p.chart?.timeScale()?.fitContent());
          }
        });
      }, 40);
    }

    syncFromBackgroundAlerts();
    syncActiveAlertsToAndroidBackground(true);
  }

  async function unlockVerifiedWorkspace(firebaseUser) {
    try {
      if (firebaseUser?.email) {
        localStorage.setItem('nox_bio_email_v1', String(firebaseUser.email).toLowerCase());
        if (localStorage.getItem('nox_bio_enabled_v1') == null) {
          localStorage.setItem('nox_bio_enabled_v1', '1');
        }
      }
    } catch (_) {}
    try { await CloudSyncEngine.signInWithVerifiedUser(firebaseUser); } catch (_) {}
    await finishWorkspaceBoot('BASIC');
  }

  async function unlockGuestWorkspace() {
    try { CloudSyncEngine.signInAsGuest(); } catch (_) {}
    await finishWorkspaceBoot('GUEST');
  }

  function initFirstTimeGmailGate() {
    applyNoxAlgoMonogramLogo();
    const authScreen = document.getElementById('authScreen');
    const appShell = document.getElementById('appShell');
    const errBox = document.getElementById('authErrorBox');
    const successBox = document.getElementById('authSuccessBox');
    const submitBtn = document.getElementById('authSubmitBtn');
    const segTrack = document.getElementById('authSegTrack');
    const medallion = document.getElementById('softMedallion');
    const titleEl = document.getElementById('softAuthTitle');
    const subEl = document.getElementById('softAuthSubtitle');
    const inputPill = document.getElementById('softInputPill');
    const slideName = document.getElementById('softSlideName');
    const slideEmail = document.getElementById('softSlideEmail');
    const slidePass = document.getElementById('softSlidePassword');
    const nameInput = document.getElementById('authName');
    const emailInput = document.getElementById('authEmail');
    const passInput = document.getElementById('authPassword');
    const eyeBtn = document.getElementById('softEyeBtn');
    const dotsWrap = document.getElementById('softStepDots');
    const forgotBtn = document.getElementById('forgotPasswordBtn');
    const backToSignInBtn = document.getElementById('backToSignInBtn');
    const themeToggle = document.getElementById('authThemeToggle');

    // Light <-> Dark Mode toggle for Soft Auth UI (persisted locally)
    const AUTH_THEME_KEY = 'nox_soft_auth_theme_v1';
    try {
      const savedTheme = localStorage.getItem(AUTH_THEME_KEY) || TVStore.theme || 'dark';
      authScreen?.setAttribute('data-auth-theme', savedTheme === 'light' ? 'light' : 'dark');
    } catch (_) {
      authScreen?.setAttribute('data-auth-theme', 'light');
    }

    if (themeToggle) {
      themeToggle.onclick = () => {
        const cur = authScreen?.getAttribute('data-auth-theme') === 'dark' ? 'dark' : 'light';
        const next = cur === 'dark' ? 'light' : 'dark';
        authScreen?.setAttribute('data-auth-theme', next);
        try { localStorage.setItem(AUTH_THEME_KEY, next); } catch (_) {}
        applyTheme(next, false, true);
      };
    }

    const BIO_ENABLED_KEY = 'nox_bio_enabled_v1';
    const BIO_EMAIL_KEY = 'nox_bio_email_v1';

    function canUseBiometricUnlock() {
      try {
        const enabled = localStorage.getItem(BIO_ENABLED_KEY) !== '0';
        const savedEmail = localStorage.getItem(BIO_EMAIL_KEY) || '';
        return enabled && Boolean(savedEmail) && Boolean(window.NoxAndroid?.isBiometricAvailable?.());
      } catch (_) {
        return false;
      }
    }

    window.__onNoxBiometricResult = async (ok, msg) => {
      if (!ok) {
        setLoadingState(false);
        if (msg && !String(msg).toLowerCase().includes('cancel')) {
          showAuthError(String(msg));
        }
        return;
      }
      setSuccessVisual("You're in", 'Unlocked with fingerprint');
      setTimeout(async () => {
        setLoadingState(false);
        const curUser = TVFirebase?.auth?.currentUser;
        if (curUser && curUser.emailVerified) {
          await unlockVerifiedWorkspace(curUser);
        } else {
          await unlockGuestWorkspace();
          showToast('Unlocked via Fingerprint');
        }
      }, 650);
    };

    if (medallion) {
      medallion.onclick = () => {
        if (authBusy || authMode !== 'login') return;
        if (canUseBiometricUnlock()) {
          clearMessages();
          setLoadingState(true);
          const savedEmail = localStorage.getItem(BIO_EMAIL_KEY) || 'NoxAlgo';
          window.NoxAndroid.promptBiometricUnlock('Unlock NoxAlgo', savedEmail);
        } else if (window.NoxAndroid?.isBiometricAvailable?.()) {
          showToast('Sign in once to enable Fingerprint Unlock');
        }
      };
    }

    let stepIndex = 0; // login: [0=email, 1=password] | signup: [0=name, 1=email, 2=password] | reset: [0=email]
    let authBusy = false;
    let activeTypingTimer = null;

    function getStepsForMode() {
      if (authMode === 'signup') return ['name', 'email', 'password'];
      if (authMode === 'reset') return ['email'];
      return ['email', 'password'];
    }

    function clearMessages() {
      errBox?.classList.add('hidden');
      successBox?.classList.add('hidden');
    }

    function showAuthError(msg) {
      if (errBox) {
        errBox.textContent = msg;
        errBox.classList.remove('hidden');
      }
      successBox?.classList.add('hidden');
      if (inputPill) {
        inputPill.classList.remove('is-shake');
        void inputPill.offsetWidth;
        inputPill.classList.add('is-shake');
      }
    }

    function showAuthSuccess(msg) {
      if (successBox) {
        successBox.textContent = msg;
        successBox.classList.remove('hidden');
      }
      errBox?.classList.add('hidden');
    }

    function pulseMedallionRing() {
      if (!medallion || medallion.classList.contains('is-success') || medallion.classList.contains('is-loading')) return;
      medallion.classList.add('is-active');
      clearTimeout(activeTypingTimer);
      activeTypingTimer = setTimeout(() => {
        if (!authBusy) medallion.classList.remove('is-active');
      }, 1400);
    }

    function setLoadingState(loading) {
      authBusy = loading;
      if (submitBtn) submitBtn.disabled = loading;
      submitBtn?.classList.toggle('is-loading', loading);
      medallion?.classList.toggle('is-loading', loading);
      if (loading) medallion?.classList.remove('is-active');
    }

    function setSuccessVisual(titleText, subText) {
      medallion?.classList.remove('is-loading', 'is-active', 'is-reset');
      medallion?.classList.add('is-success');
      submitBtn?.classList.remove('is-loading');
      submitBtn?.classList.add('is-success');
      if (titleEl) titleEl.textContent = titleText;
      if (subEl) subEl.textContent = subText;
    }

    function renderStepUI(direction = 'forward', shouldFocus = false) {
      const steps = getStepsForMode();
      if (stepIndex >= steps.length) stepIndex = steps.length - 1;
      if (stepIndex < 0) stepIndex = 0;
      const curKey = steps[stepIndex];

      // Reset visual states
      medallion?.classList.remove('is-success', 'is-loading');
      medallion?.classList.toggle('is-reset', authMode === 'reset');
      submitBtn?.classList.remove('is-success', 'is-loading');

      // Segmented switcher state
      segTrack?.classList.toggle('mode-signup', authMode === 'signup');
      document.querySelectorAll('.auth-tab').forEach((t) => {
        t.classList.toggle('active', t.dataset.authMode === (authMode === 'signup' ? 'signup' : 'login'));
      });

      // Heading copy matching the soft login flow
      if (titleEl && subEl) {
        if (authMode === 'signup') {
          titleEl.textContent = 'Create account';
          subEl.textContent = 'It takes ten seconds';
        } else if (authMode === 'reset') {
          titleEl.textContent = 'Reset password';
          subEl.textContent = "We'll send a reset link to Gmail";
        } else {
          titleEl.textContent = 'Welcome back';
          subEl.textContent = canUseBiometricUnlock()
            ? 'Tap fingerprint above or sign in'
            : 'Sign in to your space';
        }
      }

      // Show active slide with smooth horizontal slide animation
      [
        { key: 'name', el: slideName, input: nameInput },
        { key: 'email', el: slideEmail, input: emailInput },
        { key: 'password', el: slidePass, input: passInput }
      ].forEach(({ key, el, input }) => {
        if (!el) return;
        const isCurrent = key === curKey;
        el.classList.toggle('hidden', !isCurrent);
        el.classList.toggle('slide-back', isCurrent && direction === 'back');
        if (isCurrent && shouldFocus && input) {
          setTimeout(() => { try { input.focus(); } catch (_) {} }, 60);
        }
      });

      // Update step dots (3 dots visual like the video; clickable to return to earlier step)
      const dots = dotsWrap ? Array.from(dotsWrap.querySelectorAll('.soft-dot')) : [];
      dots.forEach((dot, idx) => {
        const show = authMode === 'reset' ? idx === 0 : true;
        dot.classList.toggle('hidden', !show);
        dot.classList.toggle('active', idx === stepIndex);
        dot.classList.toggle('done', idx < stepIndex);
      });

      // Forgot password / Back to sign in links
      forgotBtn?.classList.toggle('hidden', authMode !== 'login');
      backToSignInBtn?.classList.toggle('hidden', authMode !== 'reset');
    }

    resetSoftAuthUiRef = () => {
      authMode = 'login';
      stepIndex = 0;
      authBusy = false;
      clearMessages();
      if (submitBtn) submitBtn.disabled = false;
      renderStepUI('forward', false);
    };

    // Typing micro-interaction: subtly spins the coral arc around the medallion!
    [nameInput, emailInput, passInput].forEach((inp) => {
      if (!inp) return;
      inp.addEventListener('input', () => {
        clearMessages();
        pulseMedallionRing();
      });
      inp.addEventListener('focus', () => pulseMedallionRing());
    });

    // Show / Hide password toggle
    if (eyeBtn && passInput) {
      eyeBtn.onclick = () => {
        const reveal = passInput.type === 'password';
        passInput.type = reveal ? 'text' : 'password';
        eyeBtn.querySelector('.soft-eye-open')?.classList.toggle('hidden', reveal);
        eyeBtn.querySelector('.soft-eye-off')?.classList.toggle('hidden', !reveal);
      };
    }

    // Segmented pill switcher: Sign in <-> Join
    document.querySelectorAll('.auth-tab').forEach((tab) => {
      tab.onclick = () => {
        if (authBusy) return;
        const targetMode = tab.dataset.authMode === 'signup' ? 'signup' : 'login';
        if (authMode === targetMode && !medallion?.classList.contains('is-success')) return;
        authMode = targetMode;
        stepIndex = 0;
        clearMessages();
        renderStepUI('forward', true);
      };
    });

    // Interactive step dots (tap previous step to edit)
    dotsWrap?.querySelectorAll('.soft-dot').forEach((dot) => {
      dot.onclick = () => {
        if (authBusy || authMode === 'reset') return;
        const idx = Number(dot.dataset.stepDot);
        const steps = getStepsForMode();
        if (Number.isNaN(idx) || idx >= steps.length) return;
        if (idx < stepIndex) {
          stepIndex = idx;
          clearMessages();
          renderStepUI('back', true);
        }
      };
    });

    // Forgot Password mode
    if (forgotBtn) {
      forgotBtn.onclick = () => {
        if (authBusy) return;
        authMode = 'reset';
        stepIndex = 0;
        clearMessages();
        renderStepUI('forward', true);
      };
    }

    if (backToSignInBtn) {
      backToSignInBtn.onclick = () => {
        if (authBusy) return;
        authMode = 'login';
        stepIndex = 0;
        clearMessages();
        renderStepUI('back', true);
      };
    }

    // Stepped Submit Handler (Next step -> Authenticate / Create Account / Send Reset Link)
    const gmailForm = document.getElementById('gmailAuthForm');
    if (gmailForm) {
      gmailForm.onsubmit = async (e) => {
        e.preventDefault();
        if (authBusy) return;
        clearMessages();

        const steps = getStepsForMode();
        const curKey = steps[stepIndex];
        const fullName = (nameInput?.value || '').trim();
        const email = (emailInput?.value || '').trim().toLowerCase();
        const pass = passInput?.value || '';

        // 1) Password Reset Submit
        if (authMode === 'reset') {
          if (!isGenuineGmail(email)) {
            showAuthError('Enter your valid @gmail.com ID to receive a reset link.');
            emailInput?.focus();
            return;
          }
          if (!TVFirebase?.auth) {
            showAuthError('Firebase Auth SDK failed to load.');
            return;
          }
          setLoadingState(true);
          try {
            await TVFirebase.auth.sendPasswordResetEmail(email);
            setSuccessVisual('Link sent', 'Check your Gmail inbox & Spam');
            showAuthSuccess(`Password reset link sent to ${email}.`);
            showToast('Password reset link sent to Gmail');
          } catch (err) {
            showAuthError(err?.message || 'Could not send password reset email.');
          } finally {
            setLoadingState(false);
          }
          return;
        }

        // 2) Validate current step & advance smoothly if not on final step
        if (curKey === 'name') {
          if (fullName.length < 2) {
            showAuthError('Enter your full name to continue.');
            nameInput?.focus();
            return;
          }
          stepIndex++;
          renderStepUI('forward', true);
          return;
        }

        if (curKey === 'email') {
          if (!isGenuineGmail(email)) {
            showAuthError('Enter a valid personal @gmail.com ID.');
            emailInput?.focus();
            return;
          }
          stepIndex++;
          renderStepUI('forward', true);
          return;
        }

        // 3) Final step (Password): Execute Firebase Sign In or Create Account
        if (!isGenuineGmail(email)) {
          stepIndex = steps.indexOf('email');
          renderStepUI('back', true);
          showAuthError('Enter a valid personal @gmail.com ID.');
          return;
        }
        if (pass.length < 6) {
          showAuthError('Password must be at least 6 characters.');
          passInput?.focus();
          return;
        }
        if (!TVFirebase?.auth) {
          showAuthError('Firebase Auth SDK failed to load.');
          return;
        }

        setLoadingState(true);
        try {
          if (authMode === 'signup') {
            const cred = await TVFirebase.auth.createUserWithEmailAndPassword(email, pass);
            if (fullName) {
              try { await cred.user.updateProfile({ displayName: fullName }); } catch (_) {}
            }
            await cred.user.sendEmailVerification();
            setLoadingState(false);
            showVerifyStep(email);
          } else {
            const cred = await TVFirebase.auth.signInWithEmailAndPassword(email, pass);
            await cred.user.reload();
            if (!cred.user.emailVerified) {
              try { await cred.user.sendEmailVerification(); } catch (_) {}
              setLoadingState(false);
              showVerifyStep(email);
            } else {
              // Play the iconic "You're in / Signed in securely" coral checkmark micro-interaction!
              if (dotsWrap) {
                dotsWrap.querySelectorAll('.soft-dot').forEach((d, i) => {
                  d.classList.toggle('active', i === 2);
                  d.classList.toggle('done', i < 2);
                });
              }
              setSuccessVisual("You're in", 'Signed in securely');
              setTimeout(() => {
                setLoadingState(false);
                unlockVerifiedWorkspace(cred.user);
              }, 750);
            }
          }
        } catch (err) {
          setLoadingState(false);
          showAuthError(err?.message || 'Authentication error.');
        }
      };
    }

    const guestBtn = document.getElementById('guestContinueBtn');
    if (guestBtn) {
      guestBtn.onclick = async () => {
        clearMessages();
        await unlockGuestWorkspace();
        showToast('Opened in Guest Mode');
      };
    }

    const checkBtn = document.getElementById('checkVerifiedBtn');
    if (checkBtn) {
      checkBtn.onclick = async () => {
        const vErr = document.getElementById('verifyErrorBox');
        vErr?.classList.add('hidden');
        const user = TVFirebase.auth?.currentUser;
        if (!user) return;
        try {
          await user.reload();
          if (user.emailVerified) await unlockVerifiedWorkspace(user);
          else if (vErr) {
            vErr.textContent = 'Not verified yet! Tap the link in your Gmail inbox first.';
            vErr.classList.remove('hidden');
          }
        } catch (err) {
          if (vErr) {
            vErr.textContent = err.message || 'Could not verify status.';
            vErr.classList.remove('hidden');
          }
        }
      };
    }

    const resendBtn = document.getElementById('resendVerifyBtn');
    if (resendBtn) {
      resendBtn.onclick = async () => {
        const user = TVFirebase.auth?.currentUser;
        if (!user) return;
        try {
          await user.sendEmailVerification();
          showToast('Verification link resent to ' + user.email);
        } catch (_) {
          showToast('Please wait before resending.');
        }
      };
    }

    const changeBtn = document.getElementById('changeGmailBtn');
    if (changeBtn) {
      changeBtn.onclick = () => {
        CloudSyncEngine.signOut();
        showAuthFormStep();
      };
    }

    renderStepUI('forward', false);
    setTimeout(hideSplashScreen, 1000);

    if (TVFirebase?.auth) {
      TVFirebase.auth.onAuthStateChanged(async (user) => {
        hideSplashScreen();
        if (user) {
          try { await user.reload(); } catch (_) {}
          const email = (user.email || '').toLowerCase();
          if (!isGenuineGmail(email)) {
            CloudSyncEngine.signOut();
            authScreen?.classList.remove('hidden');
            appShell?.classList.add('hidden');
            return;
          }
          if (user.emailVerified) {
            // If user just logged in through our form, let the "You're in" animation finish cleanly
            if (!authBusy) await unlockVerifiedWorkspace(user);
          } else {
            authScreen?.classList.remove('hidden');
            appShell?.classList.add('hidden');
            showVerifyStep(email);
          }
        } else if (CloudSyncEngine.isGuestActive?.()) {
          await unlockGuestWorkspace();
        } else {
          authScreen?.classList.remove('hidden');
          appShell?.classList.add('hidden');
          showAuthFormStep();
        }
      });
    } else if (CloudSyncEngine.isGuestActive?.()) {
      unlockGuestWorkspace();
    } else {
      hideSplashScreen();
      authScreen?.classList.remove('hidden');
    }
  }

  /* --------------------------------------------------------------------------
     PRICE ALERT / NOTIFICATION ENGINE (ALL CHARTS + AUTO-REMOVE ON HIT +
     NATIVE MOBILE NOTIFICATIONS + BACKGROUND SERVICE SYNC)
     -------------------------------------------------------------------------- */
  function isPushNotifEnabled() {
    try {
      const saved = localStorage.getItem(PUSH_NOTIF_PREF_KEY);
      if (saved === '0') return false;
    } catch (_) {}
    const chk = document.getElementById('pushNotifToggle');
    return chk ? !!chk.checked : true;
  }

  function requestMobileNotificationPermission() {
    try {
      if (window.NoxAndroid && typeof window.NoxAndroid.requestNotificationPermission === 'function') {
        window.NoxAndroid.requestNotificationPermission();
      }
    } catch (_) {}
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    } catch (_) {}
  }

  function dispatchMobileNotification(title, body) {
    if (!isPushNotifEnabled()) return;
    let sentNative = false;
    try {
      if (window.NoxAndroid && typeof window.NoxAndroid.showNotification === 'function') {
        window.NoxAndroid.showNotification(String(title || 'NoxAlgo Alert'), String(body || 'Price alert triggered'));
        sentNative = true;
      }
    } catch (_) {}

    if (!sentNative) {
      try {
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          new Notification(String(title || 'NoxAlgo Alert'), {
            body: String(body || 'Price alert triggered'),
            icon: './35314.png'
          });
        }
      } catch (_) {}
    }
  }

  const pushNotifToggleEl = document.getElementById('pushNotifToggle');
  if (pushNotifToggleEl) {
    try {
      const savedPref = localStorage.getItem(PUSH_NOTIF_PREF_KEY);
      if (savedPref === '0') pushNotifToggleEl.checked = false;
    } catch (_) {}
    pushNotifToggleEl.onchange = (e) => {
      const on = !!e.target.checked;
      try { localStorage.setItem(PUSH_NOTIF_PREF_KEY, on ? '1' : '0'); } catch (_) {}
      if (on) {
        requestMobileNotificationPermission();
        syncActiveAlertsToAndroidBackground(true);
        showToast('Mobile alert notifications ON');
      } else {
        syncActiveAlertsToAndroidBackground(true);
        showToast('Mobile alert notifications OFF');
      }
    };
  }

  function loadAlertLogs() {
    try {
      const arr = JSON.parse(localStorage.getItem(ALERT_LOGS_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveAlertLogs(arr) {
    try {
      localStorage.setItem(ALERT_LOGS_KEY, JSON.stringify(arr.slice(0, 60)));
    } catch (_) {}
  }

  let triggeredAlertLogs = loadAlertLogs();
  const alertLastPriceById = new Map();
  let lastSyncedBgSignature = '';
  let lastOffChartTdPollMs = 0;

  function getAlertsForPane(pane) {
    if (!pane || !Array.isArray(pane.drawings)) return [];
    return pane.drawings.filter(d => d && d.isPriceAlert === true && !d.alertTriggered);
  }

  function getAllActiveAlertsAcrossCharts() {
    const out = [];
    const bySym = TVStore.drawingsBySym || {};
    Object.keys(bySym).forEach(sym => {
      const arr = bySym[sym];
      if (!Array.isArray(arr)) return;
      arr.forEach(d => {
        if (d && d.isPriceAlert === true && !d.alertTriggered && d.p1 != null && isFinite(Number(d.p1))) {
          out.push({ sym: String(sym).toUpperCase(), drawing: d });
        }
      });
    });
    return out;
  }

  function buildBackgroundAlertsPayload() {
    if (!isPushNotifEnabled()) return [];
    const manualAlerts = getAllActiveAlertsAcrossCharts().map(({ sym, drawing }) => {
      const meta = TVStore.getSymMeta(sym);
      const isCrypto = meta.cat === 'Crypto';
      const targetPx = Number(drawing.p1);
      const pxStr = targetPx.toFixed(meta.prec);
      const quotePx = TVStore.quotes[sym]?.last;
      const paneMatch = panes.find(p => p && p.sym === sym && p.lastBid != null);
      const knownPx = paneMatch ? Number(paneMatch.lastBid) : (quotePx != null ? Number(quotePx) : null);
      return {
        id: String(drawing.id),
        sym,
        isCrypto,
        bSym: isCrypto ? DataFeed.getBinanceSymbol(sym) : '',
        tdSym: !isCrypto ? DataFeed.getTwelveDataSymbol(sym) : '',
        price: targetPx,
        prec: meta.prec,
        note: (drawing.text && drawing.text.trim()) ? drawing.text.trim() : `${sym} hit ${pxStr}`,
        lastPx: isFinite(knownPx) ? knownPx : null
      };
    });
    const autoTradeAlerts = window.NoxPaperTrade?.getBackgroundTradeAlerts?.() || [];
    return [...manualAlerts, ...autoTradeAlerts];
  }

  function syncActiveAlertsToAndroidBackground(force = false) {
    try {
      if (!window.NoxAndroid || typeof window.NoxAndroid.syncBackgroundAlerts !== 'function') return;
      const payload = buildBackgroundAlertsPayload();
      const tdKey = (TVStore.twelveDataKey || '').trim();
      const sig = JSON.stringify(payload.map(x => [x.id, x.sym, x.price, x.note])) + '|' + tdKey;
      if (!force && sig === lastSyncedBgSignature) return;
      lastSyncedBgSignature = sig;
      window.NoxAndroid.syncBackgroundAlerts(JSON.stringify(payload), tdKey);
    } catch (_) {}
  }

  if (typeof TVStore.setDrawings === 'function' && !TVStore._alertHooked) {
    const origSetDrawings = TVStore.setDrawings.bind(TVStore);
    TVStore.setDrawings = function (sym, arr) {
      origSetDrawings(sym, arr);
      syncActiveAlertsToAndroidBackground(false);
    };
    TVStore._alertHooked = true;
  }

  function removeAlertDrawingEverywhere(sym, alertId) {
    const cleanSym = String(sym || '').toUpperCase();
    const storedArr = TVStore.getDrawings(cleanSym);
    const filteredStored = storedArr.filter(d => d && d.id !== alertId);
    if (filteredStored.length !== storedArr.length) {
      TVStore.setDrawings(cleanSym, filteredStored);
    }
    alertLastPriceById.delete(alertId);

    panes.forEach(p => {
      if (!p || String(p.sym || '').toUpperCase() !== cleanSym) return;
      const beforeLen = p.drawings.length;
      p.drawings = p.drawings.filter(d => d && d.id !== alertId);
      if (p.selectedDrawingId === alertId) {
        p.selectedDrawingId = null;
        if (p === activePane()) updateObjectEditBar();
      }
      if (p.drawings.length !== beforeLen) {
        p.scheduleOverlayDraw();
      }
    });
    updateMenuProfileStats();
  }

  function syncFromBackgroundAlerts() {
    try {
      if (!window.NoxAndroid || typeof window.NoxAndroid.consumeBackgroundTriggered !== 'function') return;
      const raw = window.NoxAndroid.consumeBackgroundTriggered();
      if (!raw || raw === '[]') return;
      const items = JSON.parse(raw);
      if (!Array.isArray(items) || !items.length) return;

      let changed = false;
      items.forEach(item => {
        if (!item || !item.id || !item.sym) return;
        removeAlertDrawingEverywhere(item.sym, item.id);
        const alreadyLogged = triggeredAlertLogs.some(l => l.alertId === item.id);
        if (!alreadyLogged) {
          triggeredAlertLogs.unshift({
            id: 'log_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            alertId: item.id,
            sym: String(item.sym).toUpperCase(),
            price: String(item.price || ''),
            note: String(item.note || `${item.sym} hit ${item.price}`),
            timeStr: String(item.timeStr || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }))
          });
        }
        changed = true;
      });

      if (changed) {
        saveAlertLogs(triggeredAlertLogs);
        syncActiveAlertsToAndroidBackground(true);
        if (document.getElementById('notificationsManagerModal')?.classList.contains('open')) {
          renderNotificationsManagerModal();
        }
      }
    } catch (_) {}
  }

  function registerLatestAlertFromPane(pane) {
    if (!pane || !Array.isArray(pane.drawings) || !pane.drawings.length) return false;
    const latest = pane.drawings[pane.drawings.length - 1];
    if (latest && latest.type === 'hline') {
      const meta = TVStore.getSymMeta(pane.sym);
      const pxStr = latest.p1 != null ? Number(latest.p1).toFixed(meta.prec) : '';
      latest.isPriceAlert = true;
      latest.alertTriggered = false;
      latest.color = latest.color || '#FF9800';
      latest.dash = latest.dash || 'dashed';
      if (!latest.text) latest.text = `Alert @ ${pxStr}`;
      pane.saveDrawings();
      pane.scheduleOverlayDraw();
      requestMobileNotificationPermission();
      syncActiveAlertsToAndroidBackground(true);
      return true;
    }
    return false;
  }

  function triggerAlertNow(sym, al, targetPx) {
    const cleanSym = String(sym).toUpperCase();
    const meta = TVStore.getSymMeta(cleanSym);
    const pxStr = Number(targetPx).toFixed(meta.prec);
    const label = (al.text && al.text.trim()) ? al.text.trim() : `${cleanSym} hit ${pxStr}`;

    removeAlertDrawingEverywhere(cleanSym, al.id);

    triggeredAlertLogs.unshift({
      id: 'log_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      alertId: al.id,
      sym: cleanSym,
      price: pxStr,
      note: label,
      timeStr: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    });
    saveAlertLogs(triggeredAlertLogs);

    playAlertSound();
    hapticTick(80);
    showToast(`🔔 Alert Hit: ${cleanSym} @ ${pxStr}`, 4200);
    dispatchMobileNotification(`🔔 Alert Hit: ${cleanSym} @ ${pxStr}`, label);
    syncActiveAlertsToAndroidBackground(true);

    if (document.getElementById('notificationsManagerModal')?.classList.contains('open')) {
      renderNotificationsManagerModal();
    }
  }

  function checkAndTriggerPriceAlerts() {
    if (!appBooted) return;

    const allAlerts = getAllActiveAlertsAcrossCharts();
    if (!allAlerts.length) return;

    const activePaneBySym = new Map();
    panes.forEach(p => {
      if (p && !p.el.classList.contains('hidden')) {
        activePaneBySym.set(String(p.sym || '').toUpperCase(), p);
      }
    });

    allAlerts.forEach(({ sym, drawing: al }) => {
      const targetPx = Number(al.p1);
      if (!isFinite(targetPx)) return;

      const pane = activePaneBySym.get(sym);
      const lastBar = pane && pane.bars && pane.bars.length ? pane.bars[pane.bars.length - 1] : null;
      const livePx = pane && pane.lastBid != null
        ? Number(pane.lastBid)
        : (lastBar ? Number(lastBar.close) : (TVStore.quotes[sym]?.last != null ? Number(TVStore.quotes[sym].last) : null));

      if (livePx == null || !isFinite(livePx) || livePx <= 0) return;

      const meta = TVStore.getSymMeta(sym);
      const tol = Math.max(Math.pow(10, -meta.prec) * 2, Math.abs(livePx) * 0.00015);
      const prevPx = alertLastPriceById.has(al.id) ? Number(alertLastPriceById.get(al.id)) : livePx;
      alertLastPriceById.set(al.id, livePx);

      const barLow = lastBar ? Math.min(Number(lastBar.low), livePx) : livePx;
      const barHigh = lastBar ? Math.max(Number(lastBar.high), livePx) : livePx;

      const touchedRange = targetPx >= (barLow - tol) && targetPx <= (barHigh + tol);
      const crossedTick = (prevPx <= targetPx && livePx >= targetPx) || (prevPx >= targetPx && livePx <= targetPx);

      if (touchedRange || crossedTick) {
        triggerAlertNow(sym, al, targetPx);
      }
    });
  }

  async function pollOffChartAlertPrices() {
    if (!appBooted) return;
    const allAlerts = getAllActiveAlertsAcrossCharts();
    if (!allAlerts.length) return;

    const visibleSyms = new Set(
      panes.filter(p => p && !p.el.classList.contains('hidden')).map(p => String(p.sym || '').toUpperCase())
    );
    const offChartSyms = [...new Set(allAlerts.map(x => x.sym))].filter(s => !visibleSyms.has(s));
    if (!offChartSyms.length) return;

    const cryptoSyms = offChartSyms.filter(s => TVStore.getSymMeta(s).cat === 'Crypto');
    const tdSyms = offChartSyms.filter(s => TVStore.getSymMeta(s).cat !== 'Crypto');

    for (const sym of cryptoSyms) {
      try {
        const bSym = DataFeed.getBinanceSymbol(sym);
        const res = await DataFeed.fetchWithTimeout(`https://api.binance.com/api/v3/ticker/price?symbol=${encodeURIComponent(bSym)}`, { cache: 'no-store' }, 3000);
        if (!res.ok) continue;
        const j = await res.json();
        const px = Number(j?.price);
        if (px > 0) {
          TVStore.quotes[sym] = Object.assign({ open: px, high: px, low: px, prevLast: px }, TVStore.quotes[sym] || {}, { last: px });
        }
      } catch (_) {}
    }

    const apiKey = (TVStore.twelveDataKey || '').trim();
    const nowMs = Date.now();
    if (tdSyms.length && apiKey && !DataFeed.isWeekendMarketClosed() && (nowMs - lastOffChartTdPollMs >= 15000)) {
      lastOffChartTdPollMs = nowMs;
      try {
        const tdPairs = tdSyms.map(s => ({ sym: s, td: DataFeed.getTwelveDataSymbol(s) }));
        const joined = [...new Set(tdPairs.map(x => x.td))].join(',');
        const url = `https://api.twelvedata.com/price?symbol=${encodeURIComponent(joined)}&apikey=${encodeURIComponent(apiKey)}`;
        const res = await DataFeed.fetchWithTimeout(url, { cache: 'no-store' }, 4000);
        if (res.ok) {
          const json = await res.json();
          tdPairs.forEach(({ sym, td }) => {
            const rawPx = tdPairs.length === 1 && json?.price != null ? json.price : json?.[td]?.price;
            const px = Number(rawPx);
            if (px > 0) {
              TVStore.quotes[sym] = Object.assign({ open: px, high: px, low: px, prevLast: px }, TVStore.quotes[sym] || {}, { last: px });
            }
          });
        }
      } catch (_) {}
    }

    checkAndTriggerPriceAlerts();
  }

  setInterval(checkAndTriggerPriceAlerts, 600);
  setInterval(pollOffChartAlertPrices, 5000);

  function startInteractiveHorizontalAlertPlacement() {
    requestMobileNotificationPermission();
    const p = activePane();
    closeAllSheetsAndModals();
    switchBottomNav('chart', true);

    window.__TV_PENDING_ALERT_MODE = true;
    TVStore.setLastToolColor('#FF9800');
    TVStore.activeTool = 'hline';
    renderFavToolbar();
    p.syncOverlayInteractivity();

    const plot = p.getPlotBounds();
    p.crosshairPos = { x: plot.right * 0.5, y: plot.bottom * 0.45 };
    p.scheduleOverlayDraw();

    if (toolPlaceStepBadge) toolPlaceStepBadge.textContent = 'Alert';
    if (toolPlaceText) toolPlaceText.textContent = 'Move line & tap to set Price Alert';
    toolPlaceBanner?.classList.remove('hidden');
  }
  function ensureNotificationsManagerModal() {
    let modal = document.getElementById('notificationsManagerModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'notificationsManagerModal';
    modal.className = 'modal-backdrop';
    modal.style.zIndex = '9988';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:400px;width:93%;max-height:80vh;display:flex;flex-direction:column;padding:16px;border-radius:16px;background:var(--bg-card, var(--panel-bg, #131313));color:var(--text-primary, #FFFFFF);border:1px solid var(--border-color, #262626);box-shadow:0 16px 38px rgba(0,0,0,0.5);">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;padding-bottom:10px;border-bottom:1px solid var(--border-color, #262626);">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="font-size:17px;">🔔</span>
            <strong id="notifModalTitle" style="font-size:15px;">Notifications &amp; Alerts</strong>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" class="auth-primary-btn" id="notifAddNewAlertBtn" style="padding:6px 12px;font-size:12px;width:auto;border-radius:8px;background:#000000;color:#FFFFFF;border:1px solid #262626;">+ Add Notification</button>
            <button type="button" class="obj-btn" id="notifCloseModalBtn" style="padding:5px 9px;">✕</button>
          </div>
        </div>
        <div id="notifModalBody" style="overflow-y:auto;display:flex;flex-direction:column;gap:10px;flex:1;"></div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => modal.classList.remove('open');
    document.getElementById('notifCloseModalBtn')?.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    document.getElementById('notifAddNewAlertBtn')?.addEventListener('click', () => {
      startInteractiveHorizontalAlertPlacement();
    });

    return modal;
  }

  function renderNotificationsManagerModal() {
    const modal = ensureNotificationsManagerModal();
    const bodyEl = document.getElementById('notifModalBody');
    const titleEl = document.getElementById('notifModalTitle');
    if (!bodyEl) return;

    const p = activePane();
    const allActive = getAllActiveAlertsAcrossCharts();

    if (titleEl) titleEl.textContent = `Active Alerts (${allActive.length})`;

    let html = `
      <div style="font-size:11px;font-weight:700;letter-spacing:0.4px;color:var(--text-muted);text-transform:uppercase;">
        All Active Chart Alerts (${allActive.length})
      </div>
    `;

    if (!allActive.length) {
      html += `
        <div style="padding:16px;text-align:center;border-radius:12px;border:1px dashed var(--border-color, #262626);color:var(--text-muted);font-size:12px;">
          No active alerts.<br/>Tap <strong>+ Add Notification</strong> to place a horizontal alert line on ${p.sym}.
        </div>
      `;
    } else {
      html += allActive.map(({ sym, drawing: al }, idx) => {
        const meta = TVStore.getSymMeta(sym);
        const pxStr = al.p1 != null ? Number(al.p1).toFixed(meta.prec) : '--';
        const col = al.color || '#FF9800';
        const note = al.text || `Price Alert @ ${pxStr}`;
        const isOnActivePane = sym === String(p.sym || '').toUpperCase();

        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:12px;background:var(--bg-elevated, rgba(255,255,255,0.04));border:1px solid var(--border-color, #262626);">
            <div style="display:flex;align-items:center;gap:9px;min-width:0;flex:1;">
              <span style="width:14px;height:14px;border-radius:4px;background:${col};flex-shrink:0;border:1px solid rgba(255,255,255,0.25);"></span>
              <div style="min-width:0;flex:1;">
                <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                  <strong style="font-size:13px;" class="num">${sym} · ${pxStr}</strong>
                  <span style="font-size:10px;padding:2px 6px;border-radius:6px;background:rgba(120,123,134,0.18);color:var(--text-primary);font-weight:700;">Active</span>
                </div>
                <div style="font-size:11px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">#${idx + 1} · ${note}</div>
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
              ${isOnActivePane ? `<button type="button" class="obj-btn" data-al-edit="${al.id}" style="padding:4px 8px;font-size:11px;">Edit</button>` : ''}
              <button type="button" class="obj-btn" data-al-del="${al.id}" data-al-sym="${sym}" style="padding:4px 8px;font-size:11px;color:var(--bear);">✕</button>
            </div>
          </div>
        `;
      }).join('');
    }

    html += `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-top:8px;">
        <span style="font-size:11px;font-weight:700;letter-spacing:0.4px;color:var(--text-muted);text-transform:uppercase;">
          All Triggered Notifications (${triggeredAlertLogs.length})
        </span>
        ${triggeredAlertLogs.length ? `<button type="button" class="obj-btn" id="clearAllAlertLogsBtn" style="padding:2px 8px;font-size:10px;color:var(--bear);">Clear All</button>` : ''}
      </div>
    `;

    if (!triggeredAlertLogs.length) {
      html += `<div style="padding:12px;text-align:center;color:var(--text-muted);font-size:11px;">No triggered notifications yet.</div>`;
    } else {
      html += triggeredAlertLogs.map(log => `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 11px;border-radius:10px;background:var(--bg-elevated, rgba(255,255,255,0.03));border:1px solid var(--border-color, #262626);">
          <div style="min-width:0;flex:1;">
            <div style="font-weight:700;font-size:12px;">🔔 ${log.sym} · ${log.price}</div>
            <div style="font-size:11px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${log.note}</div>
          </div>
          <span style="font-size:10px;color:var(--text-muted);flex-shrink:0;" class="num">${log.timeStr}</span>
        </div>
      `).join('');
    }

    bodyEl.innerHTML = html;

    bodyEl.querySelectorAll('[data-al-edit]').forEach(btn => {
      btn.onclick = () => {
        const targetId = btn.dataset.alEdit;
        modal.classList.remove('open');
        p.selectedDrawingId = targetId;
        updateObjectEditBar();
        p.scheduleOverlayDraw();
        openDrawingEditModal('style');
      };
    });

    bodyEl.querySelectorAll('[data-al-del]').forEach(btn => {
      btn.onclick = () => {
        const targetId = btn.dataset.alDel;
        const targetSym = btn.dataset.alSym || p.sym;
        removeAlertDrawingEverywhere(targetSym, targetId);
        syncActiveAlertsToAndroidBackground(true);
        renderNotificationsManagerModal();
        showToast('Alert removed');
      };
    });

    document.getElementById('clearAllAlertLogsBtn')?.addEventListener('click', () => {
      triggeredAlertLogs = [];
      saveAlertLogs([]);
      renderNotificationsManagerModal();
    });

    modal.classList.add('open');
  }

  function getOrientationMode() {
    return window.innerWidth > window.innerHeight ? 'landscape' : 'portrait';
  }

  function clampMovableWidgetsInBounds() {
    document.querySelectorAll('.drag-grip[data-drag-target]').forEach(grip => {
      const el = document.getElementById(grip.dataset.dragTarget);
      if (!el || !el.style.left || !el.style.top) return;
      if (el.id === 'fsTopRightBar' || el.id === 'fsWheelBar') return;
      const parent = el.offsetParent || document.body;
      const maxX = Math.max(0, parent.clientWidth - el.offsetWidth);
      const maxY = Math.max(0, parent.clientHeight - el.offsetHeight);
      el.style.left = Math.max(0, Math.min(maxX, parseFloat(el.style.left) || 0)) + 'px';
      el.style.top = Math.max(0, Math.min(maxY, parseFloat(el.style.top) || 0)) + 'px';
    });
  }

  function clampFullscreenBarInScreen(el, leftVal, topVal) {
    const rect = el.getBoundingClientRect();
    const ew = Math.max(40, rect.width || el.offsetWidth || 160);
    const eh = Math.max(24, rect.height || el.offsetHeight || 40);
    const vw = window.innerWidth || document.documentElement.clientWidth || 360;
    const vh = window.innerHeight || document.documentElement.clientHeight || 640;
    const pad = 4;
    const maxX = Math.max(pad, vw - ew - pad);
    const maxY = Math.max(pad, vh - eh - pad);
    return {
      left: Math.max(pad, Math.min(maxX, Number(leftVal) || pad)),
      top: Math.max(pad, Math.min(maxY, Number(topVal) || pad))
    };
  }

  function makeElementMovableByDrag(el, storageKey, handleEl = null, isFullscreenBar = false) {
    if (!el) return;

    const applySavedPositionForCurrentOrientation = () => {
      try {
        const mode = getOrientationMode();
        const raw = JSON.parse(localStorage.getItem(storageKey) || 'null');
        const pos = raw && typeof raw === 'object'
          ? (raw[mode] || (typeof raw.left === 'number' ? raw : null))
          : null;

        if (pos && typeof pos.left === 'number' && typeof pos.top === 'number') {
          if (isFullscreenBar) {
            const clamped = clampFullscreenBarInScreen(el, pos.left, pos.top);
            el.style.left = clamped.left + 'px';
            el.style.top = clamped.top + 'px';
          } else {
            const parent = el.offsetParent || document.body;
            const pw = parent.clientWidth || window.innerWidth;
            const ph = parent.clientHeight || window.innerHeight;
            const ew = el.offsetWidth || 120;
            const eh = el.offsetHeight || 44;
            el.style.left = Math.max(0, Math.min(Math.max(0, pw - ew), pos.left)) + 'px';
            el.style.top = Math.max(0, Math.min(Math.max(0, ph - eh), pos.top)) + 'px';
          }
          el.style.right = 'auto';
          el.style.bottom = 'auto';
          el.style.transform = 'none';
        }
      } catch (_) {}
    };

    applySavedPositionForCurrentOrientation();

    if (!el.dataset.orientSyncBound) {
      el.dataset.orientSyncBound = '1';
      const syncOrient = () => {
        setTimeout(applySavedPositionForCurrentOrientation, 40);
        setTimeout(applySavedPositionForCurrentOrientation, 180);
      };
      window.addEventListener('resize', syncOrient);
      window.addEventListener('orientationchange', syncOrient);
    }

    if (el.dataset.movableBound) return;
    el.dataset.movableBound = '1';

    const dragTrigger = handleEl || el;
    let dragging = false, moved = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;

    const begin = (cx, cy) => {
      if (isFullscreenBar) {
        const rect = el.getBoundingClientRect();
        origLeft = rect.left;
        origTop = rect.top;
      } else {
        const parent = el.offsetParent || document.body;
        const elRect = el.getBoundingClientRect();
        const parentRect = parent.getBoundingClientRect();
        origLeft = elRect.left - parentRect.left;
        origTop = elRect.top - parentRect.top;
      }
      el.style.left = origLeft + 'px';
      el.style.top = origTop + 'px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.transform = 'none';
      dragging = true;
      moved = false;
      startX = cx;
      startY = cy;
    };

    const move = (cx, cy) => {
      if (!dragging) return;
      const dx = cx - startX;
      const dy = cy - startY;
      if (Math.hypot(dx, dy) > 5) moved = true;
      if (!moved) return;

      if (isFullscreenBar) {
        const clamped = clampFullscreenBarInScreen(el, origLeft + dx, origTop + dy);
        el.style.left = clamped.left + 'px';
        el.style.top = clamped.top + 'px';
      } else {
        const parent = el.offsetParent || document.body;
        const maxX = Math.max(0, parent.clientWidth - el.offsetWidth);
        const maxY = Math.max(0, parent.clientHeight - el.offsetHeight);
        el.style.left = Math.max(0, Math.min(maxX, origLeft + dx)) + 'px';
        el.style.top = Math.max(0, Math.min(maxY, origTop + dy)) + 'px';
      }
    };

    const end = () => {
      if (!dragging) return;
      dragging = false;
      if (moved) {
        try {
          const mode = getOrientationMode();
          const finalPos = isFullscreenBar
            ? clampFullscreenBarInScreen(el, parseFloat(el.style.left) || 0, parseFloat(el.style.top) || 0)
            : { left: parseFloat(el.style.left) || 0, top: parseFloat(el.style.top) || 0 };
          el.style.left = finalPos.left + 'px';
          el.style.top = finalPos.top + 'px';

          const existing = JSON.parse(localStorage.getItem(storageKey) || 'null') || {};
          const map = (existing && typeof existing === 'object' && !Array.isArray(existing)) ? existing : {};
          map[mode] = { left: finalPos.left, top: finalPos.top };
          localStorage.setItem(storageKey, JSON.stringify(map));
        } catch (_) {}
      }
    };

    dragTrigger.addEventListener('mousedown', (e) => {
      if (handleEl) { e.preventDefault(); e.stopPropagation(); }
      begin(e.clientX, e.clientY);
    });
    dragTrigger.addEventListener('touchstart', (e) => {
      if (handleEl) e.stopPropagation();
      if (e.touches[0]) begin(e.touches[0].clientX, e.touches[0].clientY);
    }, { passive: true });

    window.addEventListener('mousemove', (e) => { if (dragging) move(e.clientX, e.clientY); });
    window.addEventListener('touchmove', (e) => {
      if (dragging && e.touches[0]) {
        if (moved) e.preventDefault();
        move(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: false });
    window.addEventListener('mouseup', end);
    window.addEventListener('touchend', end);
  }

  function makeLongPressFixedMovable(el, storageKey, isControlInteractiveFn = null) {
    if (!el || el.dataset.longPressMovableBound) return;
    el.dataset.longPressMovableBound = '1';

    let holdTimer = null;
    let isLongPressDragging = false;
    let startX = 0;
    let startY = 0;
    let origLeft = 0;
    let origTop = 0;

    const applySavedPos = () => {
      try {
        const mode = getOrientationMode();
        const raw = JSON.parse(localStorage.getItem(storageKey) || 'null');
        const pos = raw && typeof raw === 'object'
          ? (raw[mode] || (typeof raw.left === 'number' ? raw : null))
          : null;
        if (pos && typeof pos.left === 'number' && typeof pos.top === 'number') {
          const clamped = clampFullscreenBarInScreen(el, pos.left, pos.top);
          el.style.position = 'fixed';
          el.style.left = clamped.left + 'px';
          el.style.top = clamped.top + 'px';
          el.style.right = 'auto';
          el.style.bottom = 'auto';
          el.style.margin = '0';
          el.style.transform = 'none';
        }
      } catch (_) {}
    };

    el._applySavedLongPressPos = applySavedPos;

    if (!el.dataset.lpOrientBound) {
      el.dataset.lpOrientBound = '1';
      const reSync = () => {
        if (el.classList.contains('open') || el.closest('.modal-backdrop.open')) {
          setTimeout(applySavedPos, 50);
        }
      };
      window.addEventListener('resize', reSync);
      window.addEventListener('orientationchange', reSync);
    }

    const cancelHold = () => {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    };

    const beginLongPressDrag = (cx, cy) => {
      const rect = el.getBoundingClientRect();
      origLeft = rect.left;
      origTop = rect.top;
      el.style.position = 'fixed';
      el.style.left = origLeft + 'px';
      el.style.top = origTop + 'px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.margin = '0';
      el.style.transform = 'none';
      el.style.outline = '2px solid #000000';
      isLongPressDragging = true;
      startX = cx;
      startY = cy;
      hapticTick(25);
    };

    const stepDrag = (cx, cy) => {
      if (!isLongPressDragging) return;
      const clamped = clampFullscreenBarInScreen(el, origLeft + (cx - startX), origTop + (cy - startY));
      el.style.left = clamped.left + 'px';
      el.style.top = clamped.top + 'px';
    };

    const finishDrag = () => {
      cancelHold();
      if (!isLongPressDragging) return;
      isLongPressDragging = false;
      el.style.outline = '';
      try {
        const mode = getOrientationMode();
        const finalPos = clampFullscreenBarInScreen(el, parseFloat(el.style.left) || 0, parseFloat(el.style.top) || 0);
        el.style.left = finalPos.left + 'px';
        el.style.top = finalPos.top + 'px';
        const existing = JSON.parse(localStorage.getItem(storageKey) || 'null') || {};
        const map = (existing && typeof existing === 'object' && !Array.isArray(existing)) ? existing : {};
        map[mode] = { left: finalPos.left, top: finalPos.top };
        localStorage.setItem(storageKey, JSON.stringify(map));
      } catch (_) {}
    };

    const onDown = (cx, cy, target) => {
      if (typeof isControlInteractiveFn === 'function' && isControlInteractiveFn(target)) return;
      cancelHold();
      holdTimer = setTimeout(() => {
        beginLongPressDrag(cx, cy);
      }, 420);
    };

    const onMove = (cx, cy, e) => {
      if (isLongPressDragging) {
        if (e && e.cancelable) e.preventDefault();
        stepDrag(cx, cy);
        return;
      }
      if (holdTimer && Math.hypot(cx - startX, cy - startY) > 10) {
        cancelHold();
      }
    };

    el.addEventListener('touchstart', (e) => {
      if (!e.touches[0]) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      onDown(startX, startY, e.target);
    }, { passive: true });

    el.addEventListener('touchmove', (e) => {
      if (!e.touches[0]) return;
      onMove(e.touches[0].clientX, e.touches[0].clientY, e);
    }, { passive: false });

    el.addEventListener('touchend', finishDrag);
    el.addEventListener('touchcancel', finishDrag);

    el.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      startX = e.clientX;
      startY = e.clientY;
      onDown(startX, startY, e.target);
    });

    window.addEventListener('mousemove', (e) => {
      if (isLongPressDragging || holdTimer) onMove(e.clientX, e.clientY, e);
    });

    window.addEventListener('mouseup', finishDrag);

    el.addEventListener('click', (e) => {
      if (isLongPressDragging) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  }

  function getFullscreenWheelBarElement() {
    const fsSymBtn = document.getElementById('fsSymWheelBtn');
    const fsTfBtn = document.getElementById('fsTfWheelBtn');
    return (
      document.getElementById('fsTopRightBar') ||
      document.getElementById('fsWheelBar') ||
      document.getElementById('fsWheelsWrap') ||
      document.getElementById('fullscreenWheelBar') ||
      fsSymBtn?.closest('.fs-wheel-bar, .fullscreen-wheels, [id*="wheel"]') ||
      fsSymBtn?.parentElement ||
      fsTfBtn?.parentElement ||
      null
    );
  }

  function ensureFullscreenWheelBarMovable(forceVisible = false) {
    const fsBar = getFullscreenWheelBarElement();
    if (!fsBar) return;

    fsBar.classList.remove('hidden');
    fsBar.style.position = 'fixed';
    fsBar.style.zIndex = '220';
    fsBar.style.touchAction = 'none';
    if (forceVisible || document.body.classList.contains('zen-fullscreen')) {
      fsBar.style.display = 'flex';
      fsBar.style.opacity = '1';
      fsBar.style.visibility = 'visible';
    }

    const grip = fsBar.querySelector('.drag-grip') || null;
    makeElementMovableByDrag(fsBar, 'tvfb_wpos_fsWheelBar', grip, true);
  }

  function initUniversalMovableWidgets() {
    document.querySelectorAll('.drag-grip[data-drag-target]').forEach(grip => {
      const targetId = grip.dataset.dragTarget;
      const el = document.getElementById(targetId);
      if (el) makeElementMovableByDrag(el, 'tvfb_wpos_' + targetId, grip, false);
    });
    ensureFullscreenWheelBarMovable(false);

    const drawEditCard = document.querySelector('#drawingEditModal .tv-modal');
    if (drawEditCard) {
      makeLongPressFixedMovable(drawEditCard, 'tvfb_wpos_drawingEditModal', (target) => {
        return Boolean(target && target.closest('button, input, textarea, select, label, .smooth-opacity-slider, .stab, .de-w-btn, .de-d-btn, .de-fs-btn, .de-va-btn, .de-ha-btn, .tv-swatch-btn, .tv-toggle'));
      });
    }

    if (palettePopover) {
      makeLongPressFixedMovable(palettePopover, 'tvfb_wpos_tvColorPalettePopover', (target) => {
        return Boolean(target && target.closest('.cp-cell, .smooth-opacity-slider, #cpCustomHexInp, .cp-plus-btn, button, input'));
      });
    }

    setTimeout(clampMovableWidgetsInBounds, 50);
  }

  function updateFullscreenWheelLabels(symPrev, symCurr, symNext, tfPrev, tfCurr, tfNext) {
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('fsSymPrev', symPrev); setT('fsSymWheelLabel', symCurr); setT('fsSymNext', symNext);
    setT('fsTfPrev', tfPrev); setT('fsTfWheelLabel', tfCurr); setT('fsTfNext', tfNext);
  }

  function enterFullscreen() {
    updateMiniWheelLabels();
    document.body.classList.add('zen-fullscreen');
    document.getElementById('cabFullscreenBtn')?.classList.add('active');
    ensureFullscreenWheelBarMovable(true);
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    setTimeout(() => {
      ensureFullscreenWheelBarMovable(true);
      clampMovableWidgetsInBounds();
      panes.forEach(p => p.resize());
    }, 80);
  }

  function exitFullscreen() {
    document.body.classList.remove('zen-fullscreen');
    document.getElementById('cabFullscreenBtn')?.classList.remove('active');
    const fsBar = getFullscreenWheelBarElement();
    if (fsBar) fsBar.style.display = '';
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    setTimeout(() => { clampMovableWidgetsInBounds(); panes.forEach(p => p.resize()); }, 60);
  }

  const cabFsBtn = document.getElementById('cabFullscreenBtn');
  if (cabFsBtn) cabFsBtn.onclick = () => { if (document.body.classList.contains('zen-fullscreen')) exitFullscreen(); else enterFullscreen(); };
  const exitFsBtn = document.getElementById('exitFsBtn');
  if (exitFsBtn) exitFsBtn.onclick = () => { if (document.body.classList.contains('zen-fullscreen')) exitFullscreen(); else enterFullscreen(); };

  function applyTheme(themeName, skipSave = false, applyToCharts = false) {
    TVStore.theme = themeName;
    if (!skipSave) TVStore.saveTheme();
    const isLight = themeName === 'light';
    document.body.classList.toggle('theme-light', isLight);
    document.body.classList.toggle('theme-dark', !isLight);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isLight ? '#EFECE7' : '#17181C');
    const authEl = document.getElementById('authScreen');
    if (authEl) authEl.setAttribute('data-auth-theme', isLight ? 'light' : 'dark');
    try { localStorage.setItem('nox_soft_auth_theme_v1', isLight ? 'light' : 'dark'); } catch (_) {}
    const valEl = document.getElementById('settingThemeValue');
    if (valEl) valEl.textContent = isLight ? 'Light' : 'Dark';
    document.getElementById('pickLightThemeCard')?.classList.toggle('active', isLight);
    document.getElementById('pickDarkThemeCard')?.classList.toggle('active', !isLight);

    const bgBtn = document.getElementById('stgChartBgColorBtn');
    if (bgBtn) {
      const activeBg = isLight
        ? (TVStore.settings?.chartBgLight || '#EFECE7')
        : (TVStore.settings?.chartBgDark || '#17181C');
      bgBtn.style.background = activeBg;
      bgBtn.dataset.rgba = activeBg;
    }

    if (applyToCharts) {
      panes.forEach(p => {
        p.applyChartThemeAndGrid();
        p.scheduleOverlayDraw();
      });
    }
  }

  function ensureCandleColorSettingsUI() {
    const settingsView = document.getElementById('view-settings');
    if (!settingsView) return;

    const existing = document.getElementById('candleColorsSettingCard');
    if (existing && document.getElementById('stgBullWickColorBtn') && document.getElementById('stgChartBgColorBtn')) {
      return;
    }
    if (existing) existing.remove();

    const isLight = TVStore.theme === 'light';
    const bullCur = TVStore.settings?.bodyBull || '#089981';
    const bearCur = TVStore.settings?.bodyBear || '#F23645';
    const bullWickCur = TVStore.settings?.wickBull || bullCur;
    const bearWickCur = TVStore.settings?.wickBear || bearCur;
    const bgCur = isLight
      ? (TVStore.settings?.chartBgLight || '#EFECE7')
      : (TVStore.settings?.chartBgDark || '#17181C');

    const anchor = document.getElementById('stgChartColorsAnchor');
    if (anchor && !document.getElementById('stgChartColorsLabel')) {
      const lbl = document.createElement('div');
      lbl.id = 'stgChartColorsLabel';
      lbl.className = 'stg-group-label';
      lbl.textContent = 'CHART COLORS';
      anchor.parentNode.insertBefore(lbl, anchor);
    }

    const card = document.createElement('div');
    card.id = 'candleColorsSettingCard';
    card.className = 'tv-menu-list';
    card.innerHTML = `
      <div class="stg-color-head">
        <span style="font-weight:700;font-size:13px;">Candles, Wicks &amp; Background</span>
        <button type="button" id="stgResetChartColorsBtn" class="obj-btn" style="padding:4px 10px;font-size:11px;border-radius:6px;">Reset</button>
      </div>
      <div class="stg-color-row">
        <span>Bull Candle</span>
        <button type="button" id="stgBullCandleColorBtn" class="tv-swatch-btn stg-color-swatch" data-rgba="${bullCur}" style="background:${bullCur};"></button>
      </div>
      <div class="stg-color-row">
        <span>Bear Candle</span>
        <button type="button" id="stgBearCandleColorBtn" class="tv-swatch-btn stg-color-swatch" data-rgba="${bearCur}" style="background:${bearCur};"></button>
      </div>
      <div class="stg-color-row">
        <span>Bull Wick</span>
        <button type="button" id="stgBullWickColorBtn" class="tv-swatch-btn stg-color-swatch" data-rgba="${bullWickCur}" style="background:${bullWickCur};"></button>
      </div>
      <div class="stg-color-row">
        <span>Bear Wick</span>
        <button type="button" id="stgBearWickColorBtn" class="tv-swatch-btn stg-color-swatch" data-rgba="${bearWickCur}" style="background:${bearWickCur};"></button>
      </div>
      <div class="stg-color-row">
        <span>Chart Background</span>
        <button type="button" id="stgChartBgColorBtn" class="tv-swatch-btn stg-color-swatch" data-rgba="${bgCur}" style="background:${bgCur};"></button>
      </div>
    `;

    if (anchor && anchor.parentNode) {
      anchor.parentNode.insertBefore(card, anchor.nextSibling);
    } else {
      const scrollArea = settingsView.querySelector('.tv-menu-scroll') || settingsView;
      scrollArea.appendChild(card);
    }

    const refreshAllChartsAppearance = (rebuildTheme = false) => {
      TVStore.saveSettings?.();
      panes.forEach(p => {
        if (!p.el.classList.contains('hidden')) {
          if (rebuildTheme) p.applyChartThemeAndGrid();
          else p.applySeriesStyle();
          p.scheduleOverlayDraw();
        }
      });
    };

    document.getElementById('stgBullCandleColorBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openColorPalette(e.currentTarget, TVStore.settings?.bodyBull || '#089981', (rgba) => {
        TVStore.settings = TVStore.settings || {};
        TVStore.settings.bodyBull = rgba;
        TVStore.settings.borderBull = rgba;
        refreshAllChartsAppearance(false);
      });
    });

    document.getElementById('stgBearCandleColorBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openColorPalette(e.currentTarget, TVStore.settings?.bodyBear || '#F23645', (rgba) => {
        TVStore.settings = TVStore.settings || {};
        TVStore.settings.bodyBear = rgba;
        TVStore.settings.borderBear = rgba;
        refreshAllChartsAppearance(false);
      });
    });

    document.getElementById('stgBullWickColorBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openColorPalette(e.currentTarget, TVStore.settings?.wickBull || TVStore.settings?.bodyBull || '#089981', (rgba) => {
        TVStore.settings = TVStore.settings || {};
        TVStore.settings.wickBull = rgba;
        refreshAllChartsAppearance(false);
      });
    });

    document.getElementById('stgBearWickColorBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      openColorPalette(e.currentTarget, TVStore.settings?.wickBear || TVStore.settings?.bodyBear || '#F23645', (rgba) => {
        TVStore.settings = TVStore.settings || {};
        TVStore.settings.wickBear = rgba;
        refreshAllChartsAppearance(false);
      });
    });

    document.getElementById('stgChartBgColorBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      const lightNow = TVStore.theme === 'light';
      const curBg = lightNow
        ? (TVStore.settings?.chartBgLight || '#EFECE7')
        : (TVStore.settings?.chartBgDark || '#17181C');
      openColorPalette(e.currentTarget, curBg, (rgba) => {
        TVStore.settings = TVStore.settings || {};
        if (TVStore.theme === 'light') TVStore.settings.chartBgLight = rgba;
        else TVStore.settings.chartBgDark = rgba;
        refreshAllChartsAppearance(true);
      });
    });

    document.getElementById('stgResetChartColorsBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      TVStore.settings = TVStore.settings || {};
      TVStore.settings.bodyBull = '#089981';
      TVStore.settings.borderBull = '#089981';
      TVStore.settings.wickBull = '#089981';
      TVStore.settings.bodyBear = '#F23645';
      TVStore.settings.borderBear = '#F23645';
      TVStore.settings.wickBear = '#F23645';
      delete TVStore.settings.chartBgDark;
      delete TVStore.settings.chartBgLight;
      ensureCandleColorSettingsUI();
      refreshAllChartsAppearance(true);
      showToast('Chart colors reset to default');
    });
  }

  ensureCandleColorSettingsUI();

  function updateTwelveDataBadge() {
    const badge = document.getElementById('twelveDataKeyStatusBadge');
    if (!badge) return;
    const k = (TVStore.twelveDataKey || '').trim();
    if (k) {
      const tail = k.length > 4 ? k.slice(-4) : k;
      badge.textContent = `● Active (••${tail})`;
      badge.style.color = 'var(--bull, #089981)';
    } else {
      badge.textContent = 'Not Set';
      badge.style.color = 'var(--bear, #F23645)';
    }
  }

  function ensureTwelveDataApiModal() {
    let modal = document.getElementById('twelveDataApiModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'twelveDataApiModal';
    modal.className = 'modal-backdrop';
    modal.style.zIndex = '9985';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:360px;width:92%;padding:16px;border-radius:14px;background:var(--bg-card, var(--panel-bg, #131313));color:var(--text-primary, #FFFFFF);border:1px solid var(--border-color, #262626);box-shadow:0 12px 32px rgba(0,0,0,0.45);">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;padding-bottom:8px;border-bottom:1px solid var(--border-color, #262626);">
          <strong style="font-size:15px;">Twelve Data API Key</strong>
          <button type="button" class="obj-btn" id="tdApiCloseBtn" style="padding:4px 9px;">✕</button>
        </div>
        <div style="font-size:12px;color:var(--text-muted);margin-bottom:10px;line-height:1.45;">
          Gold (XAUUSD) aur Forex live chart ke liye apni Twelve Data API Key yahan paste karein.
        </div>
        <input type="text" id="tdApiKeyInput" class="mt5-input-full" placeholder="Enter Twelve Data API Key" autocomplete="off" spellcheck="false" style="width:100%;margin-bottom:12px;font-family:monospace;font-size:12px;" />
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
          <button type="button" class="obj-btn" id="tdApiDeleteBtn" style="color:var(--bear);border-color:var(--bear);padding:7px 12px;">Delete Key</button>
          <div style="display:flex;gap:8px;">
            <button type="button" class="obj-btn" id="tdApiCancelBtn" style="padding:7px 12px;">Cancel</button>
            <button type="button" class="auth-primary-btn" id="tdApiSaveBtn" style="padding:7px 14px;width:auto;background:#000000;color:#FFFFFF;border:1px solid #262626;">Save Key</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => modal.classList.remove('open');
    document.getElementById('tdApiCloseBtn')?.addEventListener('click', closeModal);
    document.getElementById('tdApiCancelBtn')?.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    document.getElementById('tdApiSaveBtn')?.addEventListener('click', async () => {
      const inp = document.getElementById('tdApiKeyInput');
      const val = (inp?.value || '').trim();
      if (!val) {
        showToast('Enter Twelve Data API Key first');
        inp?.focus();
        return;
      }
      TVStore.setTwelveDataKey(val);
      updateTwelveDataBadge();
      syncActiveAlertsToAndroidBackground(true);
      closeModal();
      showToast('Twelve Data API Key saved');

      for (const p of panes) {
        if (!p.el.classList.contains('hidden') && TVStore.getSymMeta(p.sym).cat !== 'Crypto') {
          await p.startFeed(true);
        }
      }
    });

    document.getElementById('tdApiDeleteBtn')?.addEventListener('click', () => {
      const inp = document.getElementById('tdApiKeyInput');
      if (inp) inp.value = '';
      TVStore.deleteTwelveDataKey();
      updateTwelveDataBadge();
      syncActiveAlertsToAndroidBackground(true);
      closeModal();
      showToast('Twelve Data API Key deleted');
    });

    return modal;
  }

  function openTwelveDataApiModal() {
    const modal = ensureTwelveDataApiModal();
    const inp = document.getElementById('tdApiKeyInput');
    if (inp) inp.value = TVStore.twelveDataKey || '';
    modal.classList.add('open');
    setTimeout(() => inp?.focus(), 40);
  }

  function ensureTwelveDataApiKeyMenuUI() {
    const menuView = document.getElementById('view-menu');
    if (!menuView) return;

    if (!document.getElementById('menuTwelveDataApiRow')) {
      const scrollArea = menuView.querySelector('.tv-menu-scroll') || menuView;
      const row = document.createElement('div');
      row.id = 'menuTwelveDataApiRow';
      row.className = 'settings-card';
      row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;margin:10px 14px;border-radius:12px;border:1px solid var(--border-color, #262626);cursor:pointer;';
      row.innerHTML = `
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <span style="font-size:16px;">🔑</span>
          <div style="min-width:0;">
            <div style="font-weight:700;font-size:13px;">Twelve Data API Key</div>
            <div style="font-size:11px;color:var(--text-muted);">Gold &amp; Forex Live Feed Key</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">
          <span id="twelveDataKeyStatusBadge" style="font-size:11px;font-weight:700;"></span>
          <span style="color:var(--text-muted);font-size:14px;">›</span>
        </div>
      `;
      row.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openTwelveDataApiModal();
      });

      const settingsAnchor = document.getElementById('openSettingsScreenBtn');
      if (settingsAnchor && settingsAnchor.parentNode === scrollArea) {
        settingsAnchor.parentNode.insertBefore(row, settingsAnchor.nextSibling);
      } else {
        scrollArea.prepend(row);
      }
    }

    updateTwelveDataBadge();
  }

  ensureTwelveDataApiKeyMenuUI();

  const settingThemeRow = document.getElementById('settingThemeRow');
  if (settingThemeRow) settingThemeRow.onclick = () => { applyTheme(TVStore.theme, true, false); switchBottomNav('theme-picker'); };
  const backFromThemeBtn = document.getElementById('backFromThemeBtn');
  if (backFromThemeBtn) backFromThemeBtn.onclick = () => switchBottomNav('settings');
  const pickLightCard = document.getElementById('pickLightThemeCard');
  if (pickLightCard) pickLightCard.onclick = () => { applyTheme('light', false, true); showToast('Light theme selected'); };
  const pickDarkCard = document.getElementById('pickDarkThemeCard');
  if (pickDarkCard) pickDarkCard.onclick = () => { applyTheme('dark', false, true); showToast('Dark theme selected'); };
  const sysThemeToggle = document.getElementById('systemThemeToggle');
  if (sysThemeToggle) {
    sysThemeToggle.onchange = (e) => {
      if (e.target.checked) {
        const prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
        applyTheme(prefersLight ? 'light' : 'dark', false, true);
        showToast('System theme enabled');
      }
    };
  }

  function updateMT5StatusBadges() {
    const connected = !!TVStore.mt5.connected;
    const headerBadge = document.getElementById('mt5HeaderBadge');
    const statOrd = document.getElementById('statAlerts');
    const statSyms = document.getElementById('statTemplates');
    const paperAcc = window.NoxPaperTrade?.getAccount?.();
    if (headerBadge) {
      if (connected) {
        headerBadge.className = 'mt5-status-pill online';
        headerBadge.textContent = `● MT5 #${TVStore.mt5.login}`;
      } else if (paperAcc) {
        headerBadge.className = 'mt5-status-pill online';
        headerBadge.textContent = `● Paper $${paperAcc.equity.toFixed(2)}`;
      } else {
        headerBadge.className = 'mt5-status-pill offline';
        headerBadge.textContent = '● Disconnected';
      }
    }
    const openCnt = connected ? (TVStore.mt5.positions || []).length : (paperAcc?.positions?.length || 0);
    if (statOrd) statOrd.textContent = openCnt;
    if (statSyms) statSyms.textContent = TVStore.watchlist.length;
  }

  function updateMenuProfileStats() {
    const p = activePane();
    const dCount = document.getElementById('statDrawings');
    if (dCount) dCount.textContent = p ? p.drawings.length : 0;
    updateMT5StatusBadges();
    updateTwelveDataBadge();
  }

  function ensureUserProfileDetailModal() {
    let modal = document.getElementById('userProfileDetailModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'userProfileDetailModal';
    modal.className = 'modal-backdrop';
    modal.style.zIndex = '9988';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:380px;width:93%;padding:16px;border-radius:16px;background:var(--bg-card, #131313);color:var(--text-primary, #FFFFFF);border:1px solid var(--border-col, #262626);box-shadow:0 16px 38px rgba(0,0,0,0.45);display:flex;flex-direction:column;gap:12px;">
        <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:8px;border-bottom:1px solid var(--border-col, #262626);">
          <strong style="font-size:15px;">Account &amp; Profile</strong>
          <button type="button" class="obj-btn" id="updCloseBtn" style="padding:4px 9px;">✕</button>
        </div>

        <div style="display:flex;align-items:center;gap:12px;">
          <img id="updPreviewImg" src="" alt="Avatar" style="width:64px;height:64px;border-radius:50%;object-fit:cover;border:2px solid var(--border-col);display:none;flex-shrink:0;" />
          <div id="updPreviewLetter" style="width:64px;height:64px;border-radius:50%;background:#000000;color:#FFFFFF;font-size:24px;font-weight:800;display:flex;align-items:center;justify-content:center;border:1px solid var(--border-col);flex-shrink:0;">S</div>
          <div style="display:flex;flex-direction:column;gap:6px;flex:1;">
            <label class="obj-btn on" style="text-align:center;padding:6px 10px;font-size:12px;cursor:pointer;">
              Upload Photo from Gallery
              <input type="file" id="updGalleryFileInput" accept="image/*" style="display:none;" />
            </label>
            <button type="button" class="obj-btn" id="updRemovePhotoBtn" style="padding:5px 10px;font-size:11px;color:var(--bear);">Remove Photo</button>
          </div>
        </div>

        <div style="background:var(--bg-elevated, rgba(120,123,134,0.08));border:1px solid var(--border-col);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:4px;font-size:12px;">
          <div style="color:var(--text-muted);font-size:10px;font-weight:700;text-transform:uppercase;">Login Details</div>
          <div id="updLoginStatusText" style="font-weight:600;"></div>
          <div id="updLoginEmailText" style="color:var(--text-muted);font-size:11px;word-break:break-all;"></div>
        </div>

        <div style="display:flex;flex-direction:column;gap:5px;">
          <label for="updNameInput" style="font-size:11px;font-weight:700;color:var(--text-muted);">Display Name</label>
          <input type="text" id="updNameInput" class="mt5-input-full" placeholder="Enter your name" />
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:4px;">
          <button type="button" class="obj-btn" id="updCancelBtn" style="padding:7px 14px;">Cancel</button>
          <button type="button" class="auth-primary-btn" id="updSaveBtn" style="padding:7px 16px;width:auto;background:#000000;color:#FFFFFF;border:1px solid #262626;">Save Changes</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    let pendingAvatarData = null;

    const syncPreview = (nameVal, avatarSrc) => {
      const imgEl = document.getElementById('updPreviewImg');
      const letEl = document.getElementById('updPreviewLetter');
      const ch = ((nameVal || 'U').trim().charAt(0) || 'U').toUpperCase();
      if (letEl) letEl.textContent = ch;
      if (avatarSrc && imgEl) {
        imgEl.src = avatarSrc;
        imgEl.style.display = 'block';
        if (letEl) letEl.style.display = 'none';
      } else {
        if (imgEl) {
          imgEl.src = '';
          imgEl.style.display = 'none';
        }
        if (letEl) letEl.style.display = 'flex';
      }
    };

    const closeModal = () => {
      pendingAvatarData = null;
      modal.classList.remove('open');
    };

    document.getElementById('updCloseBtn')?.addEventListener('click', closeModal);
    document.getElementById('updCancelBtn')?.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    document.getElementById('updGalleryFileInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        pendingAvatarData = String(reader.result || '');
        const curName = document.getElementById('updNameInput')?.value || TVStore.currentUser?.name || 'User';
        syncPreview(curName, pendingAvatarData);
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('updRemovePhotoBtn')?.addEventListener('click', () => {
      pendingAvatarData = '';
      const curName = document.getElementById('updNameInput')?.value || TVStore.currentUser?.name || 'User';
      syncPreview(curName, '');
    });

    document.getElementById('updNameInput')?.addEventListener('input', (e) => {
      const activeSrc = pendingAvatarData !== null ? pendingAvatarData : (TVStore.currentUser?.avatar || '');
      syncPreview(e.target.value, activeSrc);
    });

    document.getElementById('updSaveBtn')?.addEventListener('click', async () => {
      const newName = (document.getElementById('updNameInput')?.value || '').trim();
      TVStore.currentUser = TVStore.currentUser || {};
      if (newName) TVStore.currentUser.name = newName;
      if (pendingAvatarData !== null) TVStore.currentUser.avatar = pendingAvatarData;

      try {
        localStorage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(TVStore.currentUser));
      } catch (_) {}

      try {
        if (TVFirebase?.auth?.currentUser && newName) {
          await TVFirebase.auth.currentUser.updateProfile({ displayName: newName }).catch(() => {});
        }
      } catch (_) {}

      updateSyncStatusUI(TVStore.currentUser?.isGuest ? 'GUEST' : 'BASIC');
      closeModal();
      showToast('Profile updated');
    });

    modal._openWithCurrentUser = () => {
      const u = TVStore.currentUser || {};
      const isGuest = !!u.isGuest;
      pendingAvatarData = null;
      const nameInp = document.getElementById('updNameInput');
      const statusEl = document.getElementById('updLoginStatusText');
      const emailEl = document.getElementById('updLoginEmailText');
      const fileInp = document.getElementById('updGalleryFileInput');
      if (fileInp) fileInp.value = '';
      if (nameInp) nameInp.value = u.name || (isGuest ? 'Guest User' : 'Trader');
      if (statusEl) statusEl.textContent = isGuest ? 'Mode: Guest (Local Storage)' : 'Mode: Verified Gmail Account';
      if (emailEl) emailEl.textContent = isGuest ? 'Signed in as Guest — no external email linked' : `Email: ${u.email || '--'}`;
      syncPreview(nameInp?.value || '', u.avatar || '');
      modal.classList.add('open');
    };

    return modal;
  }

  document.getElementById('menuProfileCard')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const m = ensureUserProfileDetailModal();
    m._openWithCurrentUser?.();
  });

  function updateSyncStatusUI(label = 'BASIC') {
    const isGuest = !!TVStore.currentUser?.isGuest;
    const isSignedIn = !!TVStore.currentUser?.email && !isGuest;
    const topDot = document.getElementById('topSyncStatusDot');
    const badgeEl = document.getElementById('cloudSyncBadge');
    const nameEl = document.getElementById('gmailUserName');
    const avatarTextEl = document.getElementById('menuAvatar');
    const avatarImgEl = document.getElementById('gmailUserAvatar');
    const signOutEl = document.getElementById('googleSignOutBtn');

    if (topDot) topDot.classList.toggle('synced', isSignedIn);

    if (isGuest) {
      if (nameEl) nameEl.textContent = TVStore.currentUser?.name || 'Guest User';
      if (badgeEl) badgeEl.textContent = 'GUEST';
      if (TVStore.currentUser?.avatar && avatarImgEl) {
        avatarImgEl.src = TVStore.currentUser.avatar;
        avatarImgEl.classList.remove('hidden');
        avatarTextEl?.classList.add('hidden');
      } else if (avatarTextEl) {
        const gCh = ((TVStore.currentUser?.name || 'G').trim().charAt(0) || 'G').toUpperCase();
        avatarTextEl.textContent = gCh;
        avatarTextEl.classList.remove('hidden');
        avatarImgEl?.classList.add('hidden');
      }
      if (signOutEl) signOutEl.innerHTML = '<span>↪ Sign In / Exit Guest</span>';
    } else if (isSignedIn) {
      const cleanHandle = (TVStore.currentUser.name || 'Trader').toLowerCase().replace(/[^a-z0-9._]/g, '') || 'trader';
      if (nameEl) nameEl.textContent = cleanHandle;
      if (badgeEl) badgeEl.textContent = label || 'BASIC';
      if (TVStore.currentUser.avatar && avatarImgEl) {
        avatarImgEl.src = TVStore.currentUser.avatar;
        avatarImgEl.classList.remove('hidden');
        avatarTextEl?.classList.add('hidden');
      } else if (avatarTextEl) {
        avatarTextEl.textContent = cleanHandle.charAt(0).toUpperCase();
        avatarTextEl.classList.remove('hidden');
        avatarImgEl?.classList.add('hidden');
      }
      if (signOutEl) signOutEl.innerHTML = '<span>↪ Sign Out</span>';
    }
    ensureTwelveDataApiKeyMenuUI();
    updateMenuProfileStats();
  }

  function toggleExternalNavBarForAbout(hideBar) {
    const candidates = document.querySelectorAll('header, nav, .top-bar, .topbar, .nav-bar, .navbar, .tabs-header, .bnav, .bottom-nav, .tv-main-tabs');
    candidates.forEach(el => {
      if (el.closest('#view-about')) return;
      const txt = (el.textContent || '').replace(/\s+/g, ' ').toLowerCase();
      const hasNavWords = txt.includes('watchlist') && txt.includes('chart') && (txt.includes('mt5') || txt.includes('menu'));
      const hasNavButtons = Boolean(el.querySelector('[data-nav], .bnav-btn'));
      if (hasNavWords || hasNavButtons) {
        el.style.setProperty('display', hideBar ? 'none' : '', 'important');
      }
    });
  }

  function ensureAboutPageView() {
    let aboutView = document.getElementById('view-about');
    if (!aboutView) {
      const mainContainer = document.querySelector('.main-views-wrap') || document.querySelector('#appShell') || document.body;
      aboutView = document.createElement('section');
      aboutView.id = 'view-about';
      aboutView.className = 'main-view';
      aboutView.innerHTML = `
        <div class="about-top-bar">
          <div style="display:flex;align-items:center;gap:10px;">
            <button type="button" class="obj-btn" id="backFromAboutBtn" style="padding:5px 10px;border-radius:8px;">← Back</button>
            <strong style="font-size:15px;">About</strong>
          </div>
          <span class="about-pro-pill">Pro Edition</span>
        </div>

        <div class="tv-menu-scroll about-scroll-body">
          <div class="about-hero-card">
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:12px;">
              <img src="./35314.png" alt="NoxAlgo Logo" class="about-brand-logo" />
              <div>
                <div style="font-size:18px;font-weight:800;letter-spacing:-0.2px;">NoxAlgo Supercharts Pro</div>
                <div style="font-size:12px;color:var(--text-muted);margin-top:2px;">Precision Charting &amp; Trade Execution Terminal</div>
              </div>
            </div>
            <p style="font-size:13px;line-height:1.6;margin:0;color:var(--text-primary, inherit);">
              NoxAlgo Supercharts Pro is a multi-pane charting, technical drawing, price alert, bar replay, and MetaTrader 5 trade management workspace crafted for seamless mobile and desktop market analysis.
            </p>
          </div>

          <div class="about-features-grid">
            <div class="settings-card about-mini-box">
              <div style="font-size:16px;margin-bottom:4px;">📊</div>
              <div style="font-weight:700;font-size:12px;">Multi-Pane Charts</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">1x1 to 2x2 synced layouts</div>
            </div>
            <div class="settings-card about-mini-box">
              <div style="font-size:16px;margin-bottom:4px;">🔔</div>
              <div style="font-weight:700;font-size:12px;">Price Alert Lines</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">Instant touch &amp; cross alerts</div>
            </div>
            <div class="settings-card about-mini-box">
              <div style="font-size:16px;margin-bottom:4px;">📐</div>
              <div style="font-weight:700;font-size:12px;">Smart Drawing Suite</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">Long/Short R:R &amp; Fib tools</div>
            </div>
            <div class="settings-card about-mini-box">
              <div style="font-size:16px;margin-bottom:4px;">⚡</div>
              <div style="font-weight:700;font-size:12px;">MT5 &amp; Bar Replay</div>
              <div style="font-size:11px;color:var(--text-muted);margin-top:2px;">Direct execution &amp; backtest</div>
            </div>
          </div>

          <div class="settings-card about-meta-card">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.6px;color:var(--text-muted);">Creator &amp; Architecture</div>
            <div style="font-size:13px;display:flex;justify-content:space-between;">
              <span style="color:var(--text-muted);">Created &amp; Developed by</span>
              <strong>Sunil Singh</strong>
            </div>
            <div style="font-size:13px;display:flex;justify-content:space-between;">
              <span style="color:var(--text-muted);">Platform</span>
              <span>NoxAlgo Supercharts Pro</span>
            </div>
            <div style="font-size:13px;display:flex;justify-content:space-between;">
              <span style="color:var(--text-muted);">Data Engine</span>
              <span>Twelve Data &amp; Binance Live</span>
            </div>
          </div>

          <div class="about-sig-card">
            <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:var(--text-muted);margin-bottom:6px;">Designed &amp; Signed By</div>
            <div class="about-sig-name">
              Sunil Singh
            </div>
            <div class="about-sig-line"></div>
            <div style="font-size:11px;color:var(--text-muted);">Founder &amp; Lead Developer · NoxAlgo</div>
          </div>
        </div>
      `;
      mainContainer.appendChild(aboutView);
      document.getElementById('backFromAboutBtn')?.addEventListener('click', () => switchBottomNav('menu'));
    } else {
      const existingLogo = aboutView.querySelector('.about-brand-logo');
      if (existingLogo && existingLogo.tagName === 'IMG') {
        existingLogo.src = './35314.png';
      }
    }

    toggleExternalNavBarForAbout(aboutView.classList.contains('active'));
    return aboutView;
  }

  ensureAboutPageView();

  const menuBellBtn = document.getElementById('menuBellBtn');
  if (menuBellBtn) menuBellBtn.onclick = () => { renderNotificationsManagerModal(); };
  const openSettingsBtn = document.getElementById('openSettingsScreenBtn');
  if (openSettingsBtn) openSettingsBtn.onclick = () => { ensureCandleColorSettingsUI(); switchBottomNav('settings'); };
  const backFromSettingsBtn = document.getElementById('backFromSettingsBtn');
  if (backFromSettingsBtn) backFromSettingsBtn.onclick = () => switchBottomNav('menu');
  const settingsChartJumpBtn = document.getElementById('settingsChartJumpBtn');
  if (settingsChartJumpBtn) settingsChartJumpBtn.onclick = () => switchBottomNav('chart');

  document.querySelectorAll('[data-jump-nav]').forEach(btn => { btn.onclick = () => switchBottomNav(btn.dataset.jumpNav); });

  const keepScreenToggle = document.getElementById('keepScreenOnToggle');
  if (keepScreenToggle) {
    keepScreenToggle.onchange = async (e) => {
      if (e.target.checked && 'wakeLock' in navigator) {
        try { wakeLockRef = await navigator.wakeLock.request('screen'); showToast('Keep Screen On enabled'); } catch (_) { showToast('Screen wake active'); }
      } else if (wakeLockRef) { wakeLockRef.release().catch(() => {}); wakeLockRef = null; }
    };
  }

  const menuSubCard = document.getElementById('menuSubCard');
  if (menuSubCard) menuSubCard.onclick = () => showToast('NoxAlgo Plan active for verified account');
  const menuReferCard = document.getElementById('menuReferCard');
  if (menuReferCard) menuReferCard.onclick = () => showToast('Share NoxAlgo with friends');
  const menuRateBtn = document.getElementById('menuRateBtn');
  if (menuRateBtn) menuRateBtn.onclick = () => showToast('Thanks for rating NoxAlgo 5★');
  const menuHelpBtn = document.getElementById('menuHelpBtn');
  if (menuHelpBtn) menuHelpBtn.onclick = () => showToast('NoxAlgo Help • Real Chart & MT5');
  const menuAboutBtn = document.getElementById('menuAboutBtn');
  if (menuAboutBtn) {
    menuAboutBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      switchBottomNav('about');
      ensureAboutPageView();
    };
  }
  const contactInfoRow = document.getElementById('contactInfoRow');
  if (contactInfoRow) {
    contactInfoRow.onclick = () => {
      if (TVStore.currentUser?.isGuest) showToast('Guest Mode (Local Storage Only)');
      else if (TVStore.currentUser?.email) showToast(TVStore.currentUser.email);
    };
  }

  const signOutBtn = document.getElementById('googleSignOutBtn');
  if (signOutBtn) {
    signOutBtn.onclick = () => {
      const wasGuest = !!TVStore.currentUser?.isGuest;
      persistWorkspaceNow();
      CloudSyncEngine.signOut();
      syncActiveAlertsToAndroidBackground(true);
      document.getElementById('appShell')?.classList.add('hidden');
      document.getElementById('authScreen')?.classList.remove('hidden');
      showAuthFormStep();
      showToast(wasGuest ? 'Exited Guest Mode' : 'Signed out');
    };
  }

  const delAccBtn = document.getElementById('deleteAccountBtn');
  if (delAccBtn) {
    delAccBtn.onclick = async () => {
      if (TVStore.currentUser?.isGuest) {
        showToast('Guest mode has no cloud account to delete');
        return;
      }
      if (!confirm('Delete your account permanently?')) return;
      try {
        const user = TVFirebase.auth?.currentUser;
        if (user) {
          const docId = CloudSyncEngine.getDocId(user.email);
          await TVFirebase.db?.collection('supercharts_workspaces').doc(docId).delete().catch(() => {});
          await user.delete();
        }
        CloudSyncEngine.signOut();
        syncActiveAlertsToAndroidBackground(true);
        location.reload();
      } catch (_) {
        showToast('Please Sign Out and Sign In again before deleting account.');
      }
    };
  }

  const favToolbar = document.getElementById('favToolbar');
  const favItemsContainer = document.getElementById('favItemsContainer');
  const toolPlaceBanner = document.getElementById('toolPlaceBanner');
  const toolPlaceStepBadge = document.getElementById('toolPlaceStepBadge');
  const toolPlaceText = document.getElementById('toolPlaceText');

  let reorderingToolId = null;
  let reorderingStartedAt = 0;

  function showToolPlacementPrompt(toolId) {
    const p = activePane();
    if (!toolId || toolId === 'cursor') {
      toolPlaceBanner?.classList.add('hidden');
      p.crosshairPos = null;
      p.scheduleOverlayDraw();
      return;
    }
    const plot = p.getPlotBounds();
    p.crosshairPos = { x: plot.right * 0.5, y: plot.bottom * 0.5 };
    p.scheduleOverlayDraw();
    if (!toolPlaceBanner || !toolPlaceStepBadge || !toolPlaceText) return;
    if (toolId === 'eraser') {
      toolPlaceStepBadge.textContent = 'Eraser';
      toolPlaceText.textContent = 'Tap any drawing to remove it';
    } else if ([
      'hline', 'vline', 'crossline', 'hray', 'text', 'anchored_text', 'note',
      'price_note', 'pin', 'table', 'callout', 'comment', 'pricelabel',
      'signpost', 'arrowup', 'arrowdown', 'flag', 'image', 'post', 'idea',
      'emojis', 'stickers', 'icons', 'anchored_vwap', 'anchored_volume_profile',
      'long', 'short'
    ].includes(toolId)) {
      toolPlaceStepBadge.textContent = window.__TV_PENDING_ALERT_MODE ? 'Alert' : '1 of 1';
      toolPlaceText.textContent = window.__TV_PENDING_ALERT_MODE ? 'Move line & tap to set Price Alert' : 'Move target & tap to place tool';
    } else if (['pitchfork', 'schiff_pitchfork', 'mod_schiff_pitchfork', 'inside_pitchfork', 'flat_top_bottom', 'disjoint_channel', 'fibext', 'fib_trend_time'].includes(toolId)) {
      toolPlaceStepBadge.textContent = '1 of 3';
      toolPlaceText.textContent = 'Move target & tap first point';
    } else if (['elliottabc', 'elliott_double_combo', 'abcd', 'triangle_pattern'].includes(toolId)) {
      toolPlaceStepBadge.textContent = '1 of 4';
      toolPlaceText.textContent = 'Move target & tap first point';
    } else if (['xabcd', 'cypher'].includes(toolId)) {
      toolPlaceStepBadge.textContent = '1 of 5';
      toolPlaceText.textContent = 'Move target & tap X point';
    } else if (['elliott12345', 'elliott_triangle', 'elliott_triple_combo'].includes(toolId)) {
      toolPlaceStepBadge.textContent = '1 of 6';
      toolPlaceText.textContent = 'Move target & tap wave 0 point';
    } else if (['headshoulders', 'three_drives'].includes(toolId)) {
      toolPlaceStepBadge.textContent = '1 of 7';
      toolPlaceText.textContent = 'Move target & tap first point';
    } else if (toolId === 'polyline') {
      toolPlaceStepBadge.textContent = '1 of 8';
      toolPlaceText.textContent = 'Move target & tap points (or Done)';
    } else {
      toolPlaceStepBadge.textContent = '1 of 2';
      toolPlaceText.textContent = 'Move target & tap to set start';
    }
    toolPlaceBanner.classList.remove('hidden');
  }

  document.getElementById('cancelToolPlaceBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    window.__TV_PENDING_ALERT_MODE = false;
    const p = activePane();
    if (p.replaySelecting) { exitReplayUI(); return; }
    p.cancelActiveMultiDrawing();
    setActiveTool('cursor');
  });

  function triggerFavoriteAction(actionId) {
    const p = activePane();
    if (actionId === 'fullscreen_action') {
      if (document.body.classList.contains('zen-fullscreen')) exitFullscreen();
      else enterFullscreen();
      return;
    }
    if (actionId === 'keep_drawing') {
      TVStore.keepDrawingMode = !TVStore.keepDrawingMode;
      renderDrawingsSheet();
      renderFavToolbar();
      showToast(TVStore.keepDrawingMode ? 'Keep Drawing: ON' : 'Keep Drawing: OFF');
      return;
    }
    if (actionId === 'hide_all_drawings') {
      TVStore.allDrawingsHidden = !TVStore.allDrawingsHidden;
      panes.forEach(pn => pn.scheduleOverlayDraw());
      renderDrawingsSheet();
      renderFavToolbar();
      showToast(TVStore.allDrawingsHidden ? 'All drawings hidden' : 'All drawings visible');
      return;
    }
    if (actionId === 'lock_all_drawings') {
      TVStore.allDrawingsLocked = !TVStore.allDrawingsLocked;
      panes.forEach(pn => pn.scheduleOverlayDraw());
      renderDrawingsSheet();
      renderFavToolbar();
      showToast(TVStore.allDrawingsLocked ? 'All drawings locked' : 'All drawings unlocked');
      return;
    }
    if (actionId === 'magnet_mode') {
      TVStore.magnetMode = !TVStore.magnetMode;
      p.scheduleOverlayDraw();
      renderDrawingsSheet();
      renderFavToolbar();
      showToast(TVStore.magnetMode ? 'Weak Magnet: ON (Candle OHLC Snap)' : 'Weak Magnet: OFF');
      return;
    }
    if (actionId === 'remove_all_drawings') {
      const beforeArr = [...p.drawings];
      p.drawings = [];
      TVHistory?.saveBefore(p, beforeArr);
      p.selectedDrawingId = null;
      p.saveDrawings();
      updateObjectEditBar();
      p.scheduleOverlayDraw();
      showToast('All drawings removed');
      return;
    }
    if (actionId === 'zoom_in') {
      p.zoomByFactor?.(1.3);
      showToast('Zoom In');
      return;
    }
    if (actionId === 'zoom_out') {
      p.zoomByFactor?.(0.75);
      showToast('Zoom Out');
      return;
    }

    if (p.replaySelecting) exitReplayUI();
    if (p.activeMultiDrawing && p.activeMultiDrawing.type !== actionId) p.resetActivePlacement();
    if (p.draftDrawing) p.resetActivePlacement();
    TVStore.activeTool = actionId;
    renderFavToolbar();
    p.syncOverlayInteractivity();
    showToolPlacementPrompt(actionId);
  }

  function setActiveTool(toolId) {
    TVStore.activeTool = toolId;
    renderFavToolbar();
    activePane().syncOverlayInteractivity();
    if (toolId === 'cursor') {
      toolPlaceBanner?.classList.add('hidden');
      activePane().crosshairPos = null;
      activePane().scheduleOverlayDraw();
    }
  }

  document.getElementById('finishMultiPtBtn')?.addEventListener('click', (e) => { e.stopPropagation(); activePane().completeActiveMultiDrawing(); });
  document.getElementById('cancelMultiPtBtn')?.addEventListener('click', (e) => { e.stopPropagation(); activePane().cancelActiveMultiDrawing(); });

  function renderFavToolbar() {
    if (!favToolbar || !favItemsContainer) return;
    const show = TVStore.showFavToolbar && TVStore.starredTools.length > 0;
    favToolbar.classList.toggle('hidden', !show);
    favItemsContainer.innerHTML = TVStore.starredTools.map(toolId => {
      const item = TVStore.drawingCatalog.find(t => t.id === toolId);
      if (!item) return '';
      const isToggleOn =
        (item.id === 'keep_drawing' && TVStore.keepDrawingMode) ||
        (item.id === 'hide_all_drawings' && TVStore.allDrawingsHidden) ||
        (item.id === 'lock_all_drawings' && TVStore.allDrawingsLocked) ||
        (item.id === 'magnet_mode' && TVStore.magnetMode);
      const isActive = TVStore.activeTool === item.id || isToggleOn;
      return `<button type="button" class="fav-tool-btn ${isActive ? 'active' : ''} ${reorderingToolId === item.id ? 'reordering' : ''}" data-fav-tool="${item.id}" title="${item.name}">${item.svg}</button>`;
    }).join('');

    favItemsContainer.querySelectorAll('[data-fav-tool]').forEach(btn => {
      const tid = btn.dataset.favTool;
      let holdTimer = null, isDraggingOrder = false, startX = 0, startY = 0;

      btn.addEventListener('touchstart', (e) => {
        isDraggingOrder = false;
        const t = e.touches[0];
        startX = t ? t.clientX : 0; startY = t ? t.clientY : 0;
        holdTimer = setTimeout(() => {
          reorderingToolId = tid;
          reorderingStartedAt = Date.now();
          isDraggingOrder = true;
          hapticTick(25);
          renderFavToolbar();
        }, 350);
      }, { passive: true });

      btn.addEventListener('touchmove', (e) => {
        const touch = e.touches[0];
        if (!touch) return;
        if (!isDraggingOrder) {
          if (Math.hypot(touch.clientX - startX, touch.clientY - startY) > 8 && holdTimer) {
            clearTimeout(holdTimer);
            holdTimer = null;
          }
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        const isVert = favToolbar.classList.contains('vertical');
        const siblings = [...favItemsContainer.querySelectorAll('[data-fav-tool]')];
        for (const sib of siblings) {
          const otherId = sib.dataset.favTool;
          if (otherId === tid) continue;
          const rect = sib.getBoundingClientRect();
          const hit = isVert
            ? (touch.clientY >= rect.top && touch.clientY <= rect.bottom)
            : (touch.clientX >= rect.left && touch.clientX <= rect.right);
          if (hit) {
            const fromIdx = TVStore.starredTools.indexOf(tid);
            const toIdx = TVStore.starredTools.indexOf(otherId);
            if (fromIdx !== -1 && toIdx !== -1 && fromIdx !== toIdx) {
              TVStore.starredTools.splice(fromIdx, 1);
              TVStore.starredTools.splice(toIdx, 0, tid);
              hapticTick(12);
              renderFavToolbar();
              break;
            }
          }
        }
      }, { passive: false });

      btn.addEventListener('touchend', (e) => {
        if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
        if (isDraggingOrder) {
          e.stopPropagation();
          isDraggingOrder = false;
          reorderingToolId = null;
          TVStore.saveStarred();
          renderFavToolbar();
        }
      });

      btn.onclick = (e) => {
        if (Date.now() - reorderingStartedAt < 450) return;
        e.stopPropagation();
        triggerFavoriteAction(tid);
      };
    });
    setTimeout(clampMovableWidgetsInBounds, 10);
  }

  const favRotateBtn = document.getElementById('favRotateBtn');
  if (favRotateBtn && favToolbar) {
    favRotateBtn.onclick = () => {
      const isVert = favToolbar.classList.contains('vertical');
      favToolbar.classList.toggle('vertical', !isVert);
      favToolbar.classList.toggle('horizontal', isVert);
      setTimeout(clampMovableWidgetsInBounds, 10);
    };
  }

  let activeDrawCat = 'Favorites';

  function getSheetCollapsedHeightPx(sheet) {
    const vh = window.innerHeight || 640;
    const isLandscape = (window.innerWidth || 360) > vh;
    if (isLandscape) return Math.min(vh * 0.72, 340);
    const hasFooter = Boolean(sheet.querySelector('.sheet-footer-toggle'));
    return Math.min(vh * 0.64, hasFooter ? 430 : 395);
  }

  function getSheetFullscreenHeightPx() {
    const vh = window.innerHeight || 640;
    return Math.max(320, vh - 14);
  }

  function clearBackdropShade(backdrop) {
    if (!backdrop) return;
    backdrop.style.background = 'transparent';
    backdrop.style.backdropFilter = 'none';
    backdrop.style.webkitBackdropFilter = 'none';
  }

  function initBottomSheetDragGesture(sheetBackdropId, onCloseFn) {
    const backdrop = document.getElementById(sheetBackdropId);
    const sheet = backdrop?.querySelector('.tv-sheet');
    if (!backdrop || !sheet || sheet.dataset.dragGestureBound === '1') return;
    sheet.dataset.dragGestureBound = '1';

    clearBackdropShade(backdrop);

    let startY = 0;
    let startX = 0;
    let startHeight = 0;
    let lastDy = 0;
    let lastMoveTime = 0;
    let velocityY = 0;
    let dragging = false;
    let axisLocked = null;

    const getScrollBody = () => sheet.querySelector('.sheet-grid-body, .tv-context-list');

    sheet.addEventListener('touchstart', (e) => {
      if (!e.touches[0]) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      lastDy = 0;
      velocityY = 0;
      lastMoveTime = performance.now();
      dragging = true;
      axisLocked = null;
      startHeight = sheet.getBoundingClientRect().height || getSheetCollapsedHeightPx(sheet);
    }, { passive: true });

    sheet.addEventListener('touchmove', (e) => {
      if (!dragging || !e.touches[0]) return;
      const cx = e.touches[0].clientX;
      const cy = e.touches[0].clientY;
      const dx = cx - startX;
      const dy = cy - startY;

      if (!axisLocked) {
        if (Math.hypot(dx, dy) < 8) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          axisLocked = 'horizontal';
          return;
        }
        const scrollEl = getScrollBody();
        const inScroll = scrollEl && scrollEl.contains(e.target);
        const isExpanded = sheet.classList.contains('expanded');
        if (inScroll && isExpanded && dy < 0) {
          axisLocked = 'scroll';
          return;
        }
        if (inScroll && isExpanded && dy > 0 && scrollEl.scrollTop > 2) {
          axisLocked = 'scroll';
          return;
        }
        axisLocked = 'vertical';
        sheet.style.transition = 'none';
      }

      if (axisLocked !== 'vertical') return;

      if (e.cancelable) e.preventDefault();

      const now = performance.now();
      const dt = Math.max(8, now - lastMoveTime);
      velocityY = (dy - lastDy) / dt;
      lastDy = dy;
      lastMoveTime = now;

      const fullH = getSheetFullscreenHeightPx();
      const targetH = startHeight - dy;

      if (targetH >= getSheetCollapsedHeightPx(sheet) * 0.85) {
        const clampedH = Math.min(fullH, targetH);
        sheet.style.height = `${clampedH}px`;
        sheet.style.maxHeight = `${clampedH}px`;
        sheet.style.transform = 'translateY(0px)';
      } else {
        const baseH = getSheetCollapsedHeightPx(sheet);
        const pullDown = Math.max(0, baseH - targetH);
        sheet.style.height = `${baseH}px`;
        sheet.style.maxHeight = `${baseH}px`;
        sheet.style.transform = `translateY(${pullDown}px)`;
      }
    }, { passive: false });

    const finishDrag = () => {
      if (!dragging) return;
      dragging = false;

      if (axisLocked !== 'vertical') {
        axisLocked = null;
        return;
      }
      axisLocked = null;

      const collapsedH = getSheetCollapsedHeightPx(sheet);
      const fullH = getSheetFullscreenHeightPx();
      const curH = sheet.getBoundingClientRect().height || collapsedH;
      const curTranslate = parseFloat((sheet.style.transform || '').replace(/[^0-9.-]/g, '')) || 0;

      sheet.style.transition = 'height 0.32s cubic-bezier(0.22, 1, 0.36, 1), max-height 0.32s cubic-bezier(0.22, 1, 0.36, 1), transform 0.32s cubic-bezier(0.22, 1, 0.36, 1)';

      if (velocityY < -0.45 || curH > (collapsedH + fullH) * 0.48) {
        sheet.classList.add('expanded');
        sheet.style.height = `${fullH}px`;
        sheet.style.maxHeight = `${fullH}px`;
        sheet.style.transform = 'translateY(0px)';
        return;
      }

      if (sheet.classList.contains('expanded') && curTranslate < 65 && velocityY < 0.85) {
        sheet.classList.remove('expanded');
        sheet.style.height = `${collapsedH}px`;
        sheet.style.maxHeight = `${collapsedH}px`;
        sheet.style.transform = 'translateY(0px)';
        return;
      }

      if (velocityY > 0.55 || curTranslate > 75) {
        sheet.style.transform = 'translateY(105%)';
        setTimeout(() => {
          backdrop.classList.remove('open');
          sheet.classList.remove('expanded');
          sheet.style.transition = '';
          sheet.style.transform = '';
          sheet.style.height = `${collapsedH}px`;
          sheet.style.maxHeight = `${collapsedH}px`;
          if (typeof onCloseFn === 'function') onCloseFn();
        }, 280);
        return;
      }

      sheet.classList.remove('expanded');
      sheet.style.height = `${collapsedH}px`;
      sheet.style.maxHeight = `${collapsedH}px`;
      sheet.style.transform = 'translateY(0px)';
    };

    sheet.addEventListener('touchend', finishDrag);
    sheet.addEventListener('touchcancel', finishDrag);
  }

  function bindHorizontalTabSwipe(bodyEl, tabsContainerSelector, tabBtnSelector, onTabActivated) {
    if (!bodyEl || bodyEl.dataset.horizSwipeBound === '1') return;
    bodyEl.dataset.horizSwipeBound = '1';

    let sx = 0, sy = 0, swiping = false, lockedVert = false;

    bodyEl.addEventListener('touchstart', (e) => {
      if (!e.touches[0]) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      swiping = false;
      lockedVert = false;
    }, { passive: true });

    bodyEl.addEventListener('touchmove', (e) => {
      if (!e.touches[0] || lockedVert) return;
      const dx = e.touches[0].clientX - sx;
      const dy = e.touches[0].clientY - sy;
      if (!swiping) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
          lockedVert = true;
          return;
        }
        if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          swiping = true;
        }
      }
      if (swiping && e.cancelable) {
        e.preventDefault();
      }
    }, { passive: false });

    bodyEl.addEventListener('touchend', (e) => {
      if (!swiping || lockedVert) return;
      swiping = false;
      const endX = e.changedTouches?.[0]?.clientX ?? sx;
      const dx = endX - sx;
      if (Math.abs(dx) < 38) return;

      const tabsWrap = document.querySelector(tabsContainerSelector);
      if (!tabsWrap) return;
      const tabs = [...tabsWrap.querySelectorAll(tabBtnSelector)];
      if (tabs.length < 2) return;
      const curIdx = tabs.findIndex(t => t.classList.contains('active'));
      if (curIdx === -1) return;

      const nextIdx = dx < 0
        ? Math.min(tabs.length - 1, curIdx + 1)
        : Math.max(0, curIdx - 1);

      if (nextIdx !== curIdx) {
        const targetTab = tabs[nextIdx];
        const slideDir = dx < 0 ? 18 : -18;
        bodyEl.style.transition = 'none';
        bodyEl.style.opacity = '0.45';
        bodyEl.style.transform = `translateX(${slideDir}px)`;

        onTabActivated(targetTab);
        targetTab.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });

        requestAnimationFrame(() => {
          bodyEl.style.transition = 'transform 0.24s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.24s ease';
          bodyEl.style.opacity = '1';
          bodyEl.style.transform = 'translateX(0px)';
        });
      }
    });
  }

  function ensureVisualsTabInDrawingsSheet() {
    const tabsBar = document.getElementById('drawCatTabs');
    if (!tabsBar || tabsBar.querySelector('[data-dcat="Visuals"]')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'stab';
    btn.dataset.dcat = 'Visuals';
    btn.textContent = 'Visuals';
    btn.onclick = () => {
      activeDrawCat = 'Visuals';
      document.querySelectorAll('#drawCatTabs .stab').forEach(t => t.classList.toggle('active', t === btn));
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      renderDrawingsSheet();
    };
    tabsBar.appendChild(btn);
  }

  function configureDrawingSheetDefaultHeight(keepCurrentState = false) {
    const backdrop = document.getElementById('drawingsSheet');
    const sheet = backdrop?.querySelector('.tv-sheet');
    if (!sheet) return;
    clearBackdropShade(backdrop);
    if (!keepCurrentState) {
      const collapsedH = getSheetCollapsedHeightPx(sheet);
      sheet.classList.remove('expanded');
      sheet.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), height 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
      sheet.style.height = `${collapsedH}px`;
      sheet.style.maxHeight = `${collapsedH}px`;
      sheet.style.transform = 'translateY(0px)';
    }
  }

  function renderDrawingsSheet() {
    ensureVisualsTabInDrawingsSheet();
    const grid = document.getElementById('drawToolsGrid');
    if (!grid) return;
    const q = (document.getElementById('drawSearchInput')?.value || '').trim().toLowerCase();
    const showFavChk = document.getElementById('showFavToolbarChk');
    if (showFavChk) showFavChk.checked = TVStore.showFavToolbar;

    const catKey = String(activeDrawCat || '').trim().toLowerCase();
    let items = TVStore.drawingCatalog;

    if (q) {
      items = items.filter(t => t.name.toLowerCase().includes(q) || t.cat.toLowerCase().includes(q));
    } else if (catKey === 'favorites') {
      items = items.filter(t => TVStore.starredTools.includes(t.id));
    } else if (catKey === 'tools') {
      items = items.filter(t => t.cat.toLowerCase() === 'tools');
    } else if (catKey === 'all') {
      items = TVStore.drawingCatalog;
    } else if (catKey.includes('trend')) {
      items = items.filter(t => t.cat.toLowerCase().includes('trend'));
    } else if (catKey.includes('fib') || catKey.includes('gann')) {
      items = items.filter(t => t.cat.toLowerCase().includes('fib') || t.cat.toLowerCase().includes('gann'));
    } else if (catKey.includes('pattern')) {
      items = items.filter(t => t.cat.toLowerCase().includes('pattern'));
    } else if (catKey.includes('forecast') || catKey.includes('measure') || catKey.includes('position') || catKey.includes('predict')) {
      items = items.filter(t => t.cat.toLowerCase().includes('predict') || t.id === 'long' || t.id === 'short');
    } else if (catKey.includes('shape')) {
      items = items.filter(t => t.cat.toLowerCase().includes('shape'));
    } else if (catKey.includes('annot') || catKey.includes('text')) {
      items = items.filter(t => t.cat.toLowerCase().includes('annot'));
    } else if (catKey.includes('visual')) {
      items = items.filter(t => t.cat.toLowerCase().includes('visual'));
    } else {
      items = items.filter(t => t.cat.toLowerCase() === catKey);
    }

    if (!items.length) {
      grid.innerHTML = `<div style="padding:20px;color:var(--text-muted);text-align:center;">No tools here. Tap ★ on any tool to add to Favorites.</div>`;
      return;
    }

    grid.innerHTML = `<div class="draw-cards-grid">` + items.map(t => {
      const starred = TVStore.starredTools.includes(t.id);
      const isToggleOn =
        (t.id === 'keep_drawing' && TVStore.keepDrawingMode) ||
        (t.id === 'hide_all_drawings' && TVStore.allDrawingsHidden) ||
        (t.id === 'lock_all_drawings' && TVStore.allDrawingsLocked) ||
        (t.id === 'magnet_mode' && TVStore.magnetMode);
      const isSelected = TVStore.activeTool === t.id || isToggleOn;
      return `
        <div class="tool-card ${isSelected ? 'active' : ''}" data-pick-tool="${t.id}" title="${t.name}">
          <button type="button" class="star-pin-btn ${starred ? 'starred' : ''}" data-star-tool="${t.id}">${starred ? '★' : '☆'}</button>
          ${t.svg}
          <span>${t.name}</span>
        </div>`;
    }).join('') + `</div>`;

    grid.querySelectorAll('[data-star-tool]').forEach(starBtn => {
      starBtn.onclick = (e) => {
        e.stopPropagation();
        const tid = starBtn.dataset.starTool;
        if (TVStore.starredTools.includes(tid)) TVStore.starredTools = TVStore.starredTools.filter(x => x !== tid);
        else TVStore.starredTools.push(tid);
        TVStore.saveStarred(); renderFavToolbar(); renderDrawingsSheet();
      };
    });

    grid.querySelectorAll('[data-pick-tool]').forEach(card => {
      card.onclick = () => {
        const pickedId = card.dataset.pickTool;
        const itemMeta = TVStore.drawingCatalog.find(x => x.id === pickedId);
        triggerFavoriteAction(pickedId);
        if (!itemMeta?.isAction) {
          document.getElementById('drawingsSheet')?.classList.remove('open');
        }
      };
    });
  }

  initBottomSheetDragGesture('drawingsSheet');
  initBottomSheetDragGesture('chartTypeSheet');
  initBottomSheetDragGesture('toolContextSheet');

  const drawToolsGridEl = document.getElementById('drawToolsGrid');
  if (drawToolsGridEl) {
    bindHorizontalTabSwipe(drawToolsGridEl, '#drawCatTabs', '.stab', (targetTab) => {
      activeDrawCat = targetTab.dataset.dcat;
      document.querySelectorAll('#drawCatTabs .stab').forEach(t => t.classList.toggle('active', t === targetTab));
      renderDrawingsSheet();
    });
  }

  const cabDrawingsBtn = document.getElementById('cabDrawingsBtn');
  if (cabDrawingsBtn) {
    cabDrawingsBtn.onclick = () => {
      closeAllPopovers();
      configureDrawingSheetDefaultHeight(false);
      renderDrawingsSheet();
      document.getElementById('drawingsSheet')?.classList.add('open');
    };
  }
  document.querySelectorAll('#drawCatTabs .stab').forEach(tab => {
    tab.onclick = () => {
      activeDrawCat = tab.dataset.dcat;
      document.querySelectorAll('#drawCatTabs .stab').forEach(t => t.classList.toggle('active', t === tab));
      tab.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      renderDrawingsSheet();
    };
  });
  const drawSearchInput = document.getElementById('drawSearchInput');
  if (drawSearchInput) drawSearchInput.oninput = renderDrawingsSheet;
  const showFavToolbarChk = document.getElementById('showFavToolbarChk');
  if (showFavToolbarChk) {
    showFavToolbarChk.onchange = (e) => { TVStore.showFavToolbar = e.target.checked; TVStore.saveStarred(); renderFavToolbar(); };
  }

  const TV_COLOR_MATRIX = [
    ['#FFFFFF', '#E0E3EB', '#B2B5BE', '#9598A1', '#787B86', '#5D606B', '#434651', '#262626', '#131313', '#000000'],
    ['#F23645', '#FF9800', '#FFEB3B', '#4CAF50', '#089981', '#00BCD4', '#2962FF', '#673AB7', '#9C27B0', '#E91E63'],
    ['#FCCBCD', '#FFE0B2', '#FFF9C4', '#C8E6C9', '#ACE5DC', '#B2EBF2', '#BBD9FB', '#D1C4E9', '#E1BEE7', '#F8BBD0'],
    ['#FAA1A4', '#FFCC80', '#FFF59D', '#A5D6A7', '#70CCBD', '#80DEEA', '#90BFF9', '#B39DDB', '#CE93D8', '#F48FB1'],
    ['#F77C80', '#FFB74D', '#FFF176', '#81C784', '#42B5A2', '#4DD0E1', '#5B9CF6', '#9575CD', '#BA68C8', '#F06292'],
    ['#F7525F', '#FFA726', '#FFEE58', '#66BB6A', '#22AB94', '#26C6DA', '#3179F5', '#7E57C2', '#AB47BC', '#EC407A'],
    ['#B22833', '#F57C00', '#FBC02D', '#388E3C', '#056656', '#0097A7', '#1848CC', '#512DA8', '#7B1FA2', '#C2185B'],
    ['#801922', '#E65100', '#F57F17', '#1B5E20', '#00332A', '#006064', '#0C3299', '#311B92', '#4A148C', '#880E4F']
  ];

  function parseRgba(str) {
    if (!str) return { hex: '#2962FF', alpha: 100 };
    if (str.startsWith('#')) return { hex: str.slice(0, 7).toUpperCase(), alpha: 100 };
    const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/i);
    if (!m) return { hex: '#2962FF', alpha: 100 };
    const toHex = (n) => Number(n).toString(16).padStart(2, '0').toUpperCase();
    return { hex: `#${toHex(m[1])}${toHex(m[2])}${toHex(m[3])}`, alpha: m[4] !== undefined ? Math.round(Number(m[4]) * 100) : 100 };
  }

  function buildRgba(hex, alphaPct) {
    const clean = String(hex || '#2962FF').replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16) || 0;
    const g = parseInt(clean.slice(2, 4), 16) || 0;
    const b = parseInt(clean.slice(4, 6), 16) || 0;
    const a = Math.max(0, Math.min(1, Number(alphaPct) / 100));
    return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(2))})`;
  }

  const palettePopover = document.getElementById('tvColorPalettePopover');
  const cpSwatchesGrid = document.getElementById('cpSwatchesGrid');
  const cpOpacitySlider = document.getElementById('cpOpacitySlider');
  const cpOpacityVal = document.getElementById('cpOpacityVal');
  const cpCustomHexInp = document.getElementById('cpCustomHexInp');
  const cpHexPreview = document.getElementById('cpHexPreview');

  let activeColorCallback = null;
  let activeColorAnchorBtn = null;
  let currentPaletteHex = '#2962FF';
  let currentPaletteAlpha = 100;
  let paletteClosedAt = 0;

  function cleanHex6(val) {
    const s = String(val || '').trim().toUpperCase();
    return /^#[0-9A-F]{6}$/.test(s) ? s : '#2962FF';
  }

  function updateOpacitySliderTrack() {
    if (!cpOpacitySlider) return;
    cpOpacitySlider.style.background = `linear-gradient(90deg, ${buildRgba(currentPaletteHex, 5)} 0%, ${buildRgba(currentPaletteHex, 100)} 100%)`;
  }

  function highlightSelectedSwatchCell() {
    if (!cpSwatchesGrid) return;
    cpSwatchesGrid.querySelectorAll('.cp-cell').forEach(cell => {
      cell.classList.toggle('selected', String(cell.dataset.cpHex || '').toUpperCase() === currentPaletteHex);
    });
  }

  function commitColorAndOpacity() {
    const rgba = buildRgba(currentPaletteHex, currentPaletteAlpha);
    const cb = activeColorCallback;
    const anchor = activeColorAnchorBtn;

    if (anchor && anchor.classList.contains('tv-swatch-btn')) {
      anchor.style.background = rgba;
      anchor.dataset.rgba = rgba;
    }

    const p = activePane();
    const d = p?.drawings?.find(x => x.id === p.selectedDrawingId);

    if (anchor && ['objStrokeColorBtn', 'objFillColorBtn'].includes(anchor.id) && d) {
      const isPos = d.type === 'long' || d.type === 'short';
      if (anchor.id === 'objStrokeColorBtn') {
        if (isPos) {
          d.tpColor = rgba;
          TVStore.setLastPosColors(rgba, null);
        } else {
          d.color = rgba;
          d.textColor = rgba;
          TVStore.setLastToolColor(rgba);
        }
      } else if (anchor.id === 'objFillColorBtn') {
        if (isPos) {
          d.slColor = rgba;
          TVStore.setLastPosColors(null, rgba);
        } else {
          d.fillColor = rgba;
          d.fillEnabled = true;
          TVStore.setLastToolFill(rgba);
        }
      }
      updateObjectEditBar();
      p.saveDrawings();
      p.scheduleOverlayDraw();
    } else if (typeof cb === 'function') {
      cb(rgba);
      if (p) {
        p.saveDrawings();
        p.scheduleOverlayDraw();
      }
    }
  }

  function closePalettePopoverCleanly() {
    if (!palettePopover) return;
    paletteClosedAt = performance.now();
    palettePopover.classList.remove('open');
    palettePopover.style.setProperty('display', 'none', 'important');
    activeColorCallback = null;
    activeColorAnchorBtn = null;
    setTimeout(() => {
      if (!palettePopover.classList.contains('open')) {
        palettePopover.style.removeProperty('display');
      }
    }, 50);
  }

  function removeOkButtonFromColorPalettePopover() {
    if (!palettePopover) return;
    palettePopover.querySelectorAll('#cpConfirmOkWrap, #cpConfirmOkBtn').forEach(el => el.remove());
  }

  removeOkButtonFromColorPalettePopover();

  function renderPaletteSwatches() {
    if (!cpSwatchesGrid) return;
    cpSwatchesGrid.innerHTML = TV_COLOR_MATRIX.flat().map(hex => `
      <div class="cp-cell ${hex === currentPaletteHex ? 'selected' : ''}" data-cp-hex="${hex}" style="background:${hex};"></div>
    `).join('');
  }

  function openColorPalette(anchorBtn, initialColorStr, onChange) {
    if (!palettePopover) return;
    if (palettePopover.parentElement !== document.body) {
      document.body.appendChild(palettePopover);
    }
    palettePopover.style.removeProperty('display');
    removeOkButtonFromColorPalettePopover();
    makeLongPressFixedMovable(palettePopover, 'tvfb_wpos_tvColorPalettePopover', (target) => {
      return Boolean(target && target.closest('.cp-cell, .smooth-opacity-slider, #cpCustomHexInp, .cp-plus-btn, button, input'));
    });

    document.getElementById('toolTemplatesPopover')?.classList.remove('open');
    activeColorAnchorBtn = anchorBtn;
    activeColorCallback = onChange;

    const parsed = parseRgba(initialColorStr || anchorBtn.dataset.rgba || '#2962FF');
    currentPaletteHex = cleanHex6(parsed.hex);
    currentPaletteAlpha = Math.max(0, Math.min(100, Number(parsed.alpha) || 100));

    if (cpOpacitySlider) cpOpacitySlider.value = currentPaletteAlpha;
    if (cpOpacityVal) cpOpacityVal.textContent = currentPaletteAlpha + '%';
    if (cpHexPreview) cpHexPreview.textContent = currentPaletteHex;
    if (cpCustomHexInp) cpCustomHexInp.value = currentPaletteHex;

    updateOpacitySliderTrack();
    renderPaletteSwatches();

    const rect = anchorBtn.getBoundingClientRect();
    const popW = 268;
    const popH = Math.max(260, palettePopover.offsetHeight || 280);
    const vw = window.innerWidth || 360;
    const vh = window.innerHeight || 640;

    const left = Math.max(8, Math.min(vw - popW - 8, rect.left - 90));
    let top = rect.bottom + 8;
    if (top + popH > vh - 12) {
      top = Math.max(12, Math.min(vh - popH - 12, rect.top - popH - 8));
    }
    if (top + popH > vh - 12) {
      top = Math.max(12, vh - popH - 12);
    }

    palettePopover.style.position = 'fixed';
    palettePopover.style.zIndex = '10040';
    palettePopover.style.left = left + 'px';
    palettePopover.style.top = top + 'px';
    palettePopover.style.right = 'auto';
    palettePopover.style.bottom = 'auto';
    palettePopover.style.transform = 'none';
    palettePopover.classList.add('open');
  }

  if (palettePopover) {
    palettePopover.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
    });
    palettePopover.addEventListener('click', (e) => {
      e.stopPropagation();
    });
  }

  if (cpSwatchesGrid) {
    cpSwatchesGrid.addEventListener('click', (e) => {
      const cell = e.target.closest('.cp-cell');
      if (!cell) return;
      e.preventDefault();
      e.stopPropagation();
      currentPaletteHex = cleanHex6(cell.dataset.cpHex);
      if (cpHexPreview) cpHexPreview.textContent = currentPaletteHex;
      if (cpCustomHexInp) cpCustomHexInp.value = currentPaletteHex;
      highlightSelectedSwatchCell();
      updateOpacitySliderTrack();
      commitColorAndOpacity();
    });
  }

  if (cpOpacitySlider) {
    const applySliderNow = () => {
      if (!palettePopover?.classList.contains('open')) return;
      currentPaletteAlpha = Math.max(0, Math.min(100, Number(cpOpacitySlider.value)));
      if (cpOpacityVal) cpOpacityVal.textContent = currentPaletteAlpha + '%';
      commitColorAndOpacity();
    };

    cpOpacitySlider.addEventListener('input', applySliderNow);
    cpOpacitySlider.addEventListener('change', applySliderNow);
    cpOpacitySlider.addEventListener('touchmove', (e) => {
      e.stopPropagation();
      const touch = e.touches?.[0];
      if (!touch) return;
      const rect = cpOpacitySlider.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.max(0, Math.min(1, (touch.clientX - rect.left) / rect.width));
      cpOpacitySlider.value = Math.round(ratio * 100);
      applySliderNow();
    }, { passive: true });
  }

  if (cpCustomHexInp) {
    cpCustomHexInp.addEventListener('input', (e) => {
      const val = String(e.target.value || '').trim().toUpperCase();
      if (/^#[0-9A-F]{6}$/.test(val)) {
        currentPaletteHex = val;
        if (cpHexPreview) cpHexPreview.textContent = currentPaletteHex;
        highlightSelectedSwatchCell();
        updateOpacitySliderTrack();
        commitColorAndOpacity();
      }
    });
  }

  const objEditBar = document.getElementById('objectEditBar');
  const toolTplPopover = document.getElementById('toolTemplatesPopover');
  const toolContextSheet = document.getElementById('toolContextSheet');
  const saveTplNameModal = document.getElementById('saveTplNameModal');

  if (saveTplNameModal) saveTplNameModal.style.zIndex = '220';
  if (toolTplPopover) toolTplPopover.style.zIndex = '215';

  /* --------------------------------------------------------------------------
     QUICK LOCK BUTTON BEFORE SETTINGS ICON + LINE ANGLE SNAP BUTTON IN BAR
     -------------------------------------------------------------------------- */
  function ensureLockButtonInBar() {
    if (!objEditBar) return null;
    let btn = document.getElementById('objLockQuickBtn');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'objLockQuickBtn';
      btn.className = 'tv-bar-icon-btn';
      btn.title = 'Lock / Unlock Drawing';
      btn.innerHTML = `<svg viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
      btn.onclick = (e) => {
        e.stopPropagation();
        const p = activePane();
        const d = p?.drawings?.find(x => x.id === p.selectedDrawingId);
        if (!d) return;
        const beforeArr = JSON.parse(JSON.stringify(p.drawings));
        d.locked = !d.locked;
        TVHistory?.saveBefore(p, beforeArr);
        p.saveDrawings();
        updateObjectEditBar();
        p.scheduleOverlayDraw();
        showToast(d.locked ? 'Drawing locked' : 'Drawing unlocked');
      };
    }

    const settingsBtn = document.getElementById('objSettingsModalBtn');
    if (settingsBtn && settingsBtn.parentNode === objEditBar) {
      if (btn.nextElementSibling !== settingsBtn) {
        objEditBar.insertBefore(btn, settingsBtn);
      }
    } else if (btn.parentNode !== objEditBar) {
      objEditBar.appendChild(btn);
    }

    return btn;
  }

  ensureLockButtonInBar();

  const ANGLE_SNAP_TOOLS = new Set([
    'trend', 'ray', 'infoline', 'extendedline', 'trendangle', 'forecast', 'channel', 'regression_trend'
  ]);
  const SNAP_ANGLES_DEG = [0, 45, 90, 135, 180, 225, 270, 315];

  function snapSelectedLineAngle() {
    const p = activePane();
    const d = p?.drawings?.find(x => x.id === p.selectedDrawingId);
    if (!d || !ANGLE_SNAP_TOOLS.has(d.type)) return;

    const pts = p.getDrawingPointsPx(d);
    if (pts.x1 == null || !isFinite(pts.x1)) return;

    const dx = (pts.x2 ?? pts.x1) - pts.x1;
    const dy = (pts.y2 ?? pts.y1) - pts.y1;
    const len = Math.max(48, Math.hypot(dx, dy));

    let curDeg = (Math.atan2(-dy, dx) * 180) / Math.PI;
    if (curDeg < 0) curDeg += 360;

    let bestDeg = SNAP_ANGLES_DEG[0];
    let minDiff = 999;
    SNAP_ANGLES_DEG.forEach((deg) => {
      const diff = Math.min(Math.abs(curDeg - deg), 360 - Math.abs(curDeg - deg));
      if (diff < minDiff) {
        minDiff = diff;
        bestDeg = deg;
      }
    });

    if (minDiff <= 2.5) {
      const idx = SNAP_ANGLES_DEG.indexOf(bestDeg);
      bestDeg = SNAP_ANGLES_DEG[(idx + 1) % SNAP_ANGLES_DEG.length];
    }

    const rad = (bestDeg * Math.PI) / 180;
    const targetX2 = pts.x1 + Math.cos(rad) * len;
    const targetY2 = pts.y1 - Math.sin(rad) * len;

    const beforeArr = JSON.parse(JSON.stringify(p.drawings));
    const newAnc2 = p.screenToAnchor(targetX2, targetY2, true);
    d.x2 = newAnc2.nx;
    d.y2 = newAnc2.ny;
    d.p2 = newAnc2.price;
    d.t2 = newAnc2.time;
    d.fb2 = newAnc2.futureBars;

    TVHistory?.saveBefore(p, beforeArr);
    p.saveDrawings();
    p.scheduleOverlayDraw();
    showToast(`Angle: ${bestDeg}°`);
  }

  function ensureLineAngleButtonInBar() {
    if (!objEditBar) return null;
    let btn = document.getElementById('objAngleSnapBtn');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'objAngleSnapBtn';
      btn.className = 'tv-bar-icon-btn';
      btn.title = 'Snap Line Angle (90°, 135°, 180°, 225°, 270°)';
      btn.innerHTML = `<svg viewBox="0 0 24 24"><polyline points="5 19 5 5 19 19"/><path d="M5 12a7 7 0 0 1 5 2"/></svg>`;
      btn.onclick = (e) => {
        e.stopPropagation();
        snapSelectedLineAngle();
      };
      const dashBtn = document.getElementById('objDashQuickBtn');
      if (dashBtn && dashBtn.parentNode === objEditBar) {
        dashBtn.parentNode.insertBefore(btn, dashBtn.nextSibling);
      } else {
        objEditBar.appendChild(btn);
      }
    }
    return btn;
  }

  ensureLineAngleButtonInBar();

  let pendingTemplateSnapshot = null;
  let pendingTemplateToolType = null;
  let currentTplMenuToolType = 'trend';

  const TEMPLATE_TF_LIST = ['60', '180', '300', '900', '1800', '3600', '7200', '14400', '43200', '86400', '604800', '2592000'];

  function isTemplateVisibleOnTf(snap, tfSec) {
    if (!snap || typeof snap !== 'object') return false;
    if (snap.visibleAllTfs === false && Array.isArray(snap.visibleTfs)) {
      return snap.visibleTfs.map(String).includes(String(tfSec));
    }
    return true;
  }

  function isTemplateMultiTf(snap) {
    if (!snap || typeof snap !== 'object') return false;
    if (snap.visibleAllTfs !== false) return true;
    return Array.isArray(snap.visibleTfs) && snap.visibleTfs.length >= 3;
  }

  function getToolStyleSnapshot(d) {
    return {
      color: d.color || '#2962FF',
      fillColor: d.fillColor || 'rgba(41, 98, 255, 0.2)',
      fillEnabled: d.fillEnabled !== false,
      tpColor: d.tpColor || 'rgba(8, 153, 129, 0.26)',
      slColor: d.slColor || 'rgba(242, 54, 69, 0.26)',
      layerOrder: d.layerOrder || 'back',
      compactStats: !!d.compactStats,
      alwaysShowStats: !!d.alwaysShowStats,
      midPoint: !!d.midPoint,
      priceLabels: !!d.priceLabels,
      width: d.width || 2,
      dash: d.dash || 'solid',
      extLeft: !!d.extLeft,
      extRight: !!d.extRight,
      text: d.text || '',
      textColor: d.textColor || d.color || '#D1D4DC',
      fontSize: Number(d.fontSize) || 12,
      textBold: d.textBold !== false,
      textItalic: !!d.textItalic,
      textVAlign: d.textVAlign || 'middle',
      textHAlign: d.textHAlign || 'center',
      visibleAllTfs: d.visibleAllTfs !== false,
      visibleTfs: Array.isArray(d.visibleTfs) ? [...d.visibleTfs] : null,
      emojiIcon: d.emojiIcon || '',
      fibLevels: Array.isArray(d.fibLevels) ? [...d.fibLevels] : null,
      pitchforkMode: d.pitchforkMode || null,
      vwapSource: d.vwapSource || 'hlc3',
      vwapBands: !!d.vwapBands,
      vpRows: Number(d.vpRows) || 14,
      vpPocColor: d.vpPocColor || '#FF9800',
      tableRows: Number(d.tableRows) || 3,
      tableCols: Number(d.tableCols) || 2
    };
  }

  function applyToolStyleSnapshot(d, snap) {
    if (!d || !snap) return;
    d.color = snap.color; d.fillColor = snap.fillColor; d.fillEnabled = snap.fillEnabled !== false;
    if (snap.tpColor) d.tpColor = snap.tpColor;
    if (snap.slColor) d.slColor = snap.slColor;
    if (snap.layerOrder) d.layerOrder = snap.layerOrder;
    d.compactStats = !!snap.compactStats; d.alwaysShowStats = !!snap.alwaysShowStats;
    d.midPoint = !!snap.midPoint; d.priceLabels = !!snap.priceLabels;
    d.width = snap.width || 2; d.dash = snap.dash || 'solid';
    d.extLeft = !!snap.extLeft; d.extRight = !!snap.extRight;
    if (typeof snap.text === 'string' && snap.text.length > 0) d.text = snap.text;
    d.textColor = snap.textColor || snap.color;
    d.fontSize = Number(snap.fontSize) || 12;
    d.textBold = snap.textBold !== false; d.textItalic = !!snap.textItalic;
    d.textVAlign = snap.textVAlign || 'middle'; d.textHAlign = snap.textHAlign || 'center';
    d.visibleAllTfs = snap.visibleAllTfs !== false;
    d.visibleTfs = Array.isArray(snap.visibleTfs) ? [...snap.visibleTfs] : null;
    if (snap.emojiIcon) d.emojiIcon = snap.emojiIcon;
    if (Array.isArray(snap.fibLevels)) d.fibLevels = [...snap.fibLevels];
    if (snap.pitchforkMode) d.pitchforkMode = snap.pitchforkMode;
    if (snap.vwapSource) d.vwapSource = snap.vwapSource;
    d.vwapBands = !!snap.vwapBands;
    if (snap.vpRows) d.vpRows = Number(snap.vpRows);
    if (snap.vpPocColor) d.vpPocColor = snap.vpPocColor;
    if (snap.tableRows) d.tableRows = Number(snap.tableRows);
    if (snap.tableCols) d.tableCols = Number(snap.tableCols);
  }

  function purgeDeletedFromStore() {
    if (!TVStore.toolTemplates || typeof TVStore.toolTemplates !== 'object') return;
    Object.keys(TVStore.toolTemplates).forEach(tType => {
      const group = TVStore.toolTemplates[tType];
      if (!group || typeof group !== 'object') return;
      Object.keys(group).forEach(name => {
        if (deletedTemplateTombstones.has(makeTplTombstoneKey(tType, name))) {
          delete group[name];
        }
      });
    });
  }

  function syncToolTemplatesStorageDirectly() {
    purgeDeletedFromStore();
    try {
      localStorage.setItem('tvfb_tool_templates_v2', JSON.stringify(TVStore.toolTemplates));
      localStorage.removeItem('tvfb_tool_templates_v1');
      if (TVStore.currentUser?.email) {
        const vaultKey = 'tvfb_cloud_vault_' + String(TVStore.currentUser.email).trim().toLowerCase();
        const rawVault = localStorage.getItem(vaultKey);
        if (rawVault) {
          const parsedVault = JSON.parse(rawVault);
          parsedVault.toolTemplates = TVStore.toolTemplates;
          parsedVault.updatedAt = Date.now();
          localStorage.setItem(vaultKey, JSON.stringify(parsedVault));
        }
      }
    } catch (_) {}
  }

  function ensureSavePerTfTemplateModal() {
    let modal = document.getElementById('savePerTfTemplateModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'savePerTfTemplateModal';
    modal.className = 'modal-backdrop';
    modal.style.zIndex = '10025';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:360px;width:92%;padding:14px;border-radius:14px;background:var(--bg-card, #131313);color:var(--text-primary, #FFFFFF);border:1px solid var(--border-col, #262626);box-shadow:0 16px 38px rgba(0,0,0,0.5);display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;align-items:center;justify-content:space-between;padding-bottom:6px;border-bottom:1px solid var(--border-col, #262626);">
          <strong style="font-size:14px;">Save Template per Timeframe</strong>
          <button type="button" class="obj-btn" id="perTfTplCloseBtn" style="padding:3px 8px;">✕</button>
        </div>

        <div style="display:flex;flex-direction:column;gap:4px;">
          <label for="perTfTplNameInput" style="font-size:11px;font-weight:700;color:var(--text-muted);">Template Base Name</label>
          <input type="text" id="perTfTplNameInput" class="mt5-input-full" placeholder="e.g. Scalp Setup" style="padding:7px 10px;font-size:12px;" />
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
          <span style="font-size:11px;font-weight:700;color:var(--text-muted);">Select Timeframes</span>
          <div style="display:flex;gap:4px;">
            <button type="button" class="obj-btn" id="perTfSelectAllBtn" style="padding:2px 7px;font-size:10px;">All</button>
            <button type="button" class="obj-btn" id="perTfSelectIntradayBtn" style="padding:2px 7px;font-size:10px;">1m–4h</button>
            <button type="button" class="obj-btn" id="perTfClearAllBtn" style="padding:2px 7px;font-size:10px;">Clear</button>
          </div>
        </div>

        <div id="perTfPillsGrid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;">
          ${TEMPLATE_TF_LIST.map(sec => `
            <button type="button" class="pertf-pill-btn" data-pertf-sec="${sec}">${TVStore.getTfLabel(sec)}</button>
          `).join('')}
        </div>

        <div style="font-size:11px;color:var(--text-muted);line-height:1.35;">
          Har selected timeframe ke liye ek alag template save hoga (e.g. <strong>Name (5m)</strong>, <strong>Name (15m)</strong>) aur sirf usi timeframe mein dikhega.
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;padding-top:2px;">
          <button type="button" class="obj-btn" id="perTfTplCancelBtn" style="padding:6px 12px;">Cancel</button>
          <button type="button" class="auth-primary-btn" id="confirmSavePerTfTplBtn" style="padding:6px 14px;width:auto;background:#000000;color:#FFFFFF;border:1px solid #262626;">Save Templates</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => {
      modal.classList.remove('open');
      pendingTemplateSnapshot = null;
      pendingTemplateToolType = null;
    };

    document.getElementById('perTfTplCloseBtn')?.addEventListener('click', closeModal);
    document.getElementById('perTfTplCancelBtn')?.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    const grid = document.getElementById('perTfPillsGrid');
    grid?.querySelectorAll('[data-pertf-sec]').forEach(btn => {
      btn.onclick = () => btn.classList.toggle('on');
    });

    document.getElementById('perTfSelectAllBtn')?.addEventListener('click', () => {
      grid?.querySelectorAll('[data-pertf-sec]').forEach(btn => btn.classList.add('on'));
    });

    document.getElementById('perTfSelectIntradayBtn')?.addEventListener('click', () => {
      const intra = new Set(['60', '180', '300', '900', '1800', '3600', '7200', '14400']);
      grid?.querySelectorAll('[data-pertf-sec]').forEach(btn => {
        btn.classList.toggle('on', intra.has(btn.dataset.pertfSec));
      });
    });

    document.getElementById('perTfClearAllBtn')?.addEventListener('click', () => {
      grid?.querySelectorAll('[data-pertf-sec]').forEach(btn => btn.classList.remove('on'));
    });

    document.getElementById('confirmSavePerTfTplBtn')?.addEventListener('click', () => {
      const inp = document.getElementById('perTfTplNameInput');
      const baseName = (inp?.value || '').trim();
      if (!baseName) {
        showToast('Enter template name first');
        inp?.focus();
        return;
      }
      const pickedSecs = [...(grid?.querySelectorAll('[data-pertf-sec].on') || [])].map(b => String(b.dataset.pertfSec));
      if (!pickedSecs.length) {
        showToast('Select at least 1 timeframe');
        return;
      }
      if (!pendingTemplateSnapshot || !pendingTemplateToolType) return;

      pickedSecs.forEach(tfSec => {
        const tfLabel = TVStore.getTfLabel(tfSec);
        const tplName = `${baseName} (${tfLabel})`;
        const snapCopy = JSON.parse(JSON.stringify(pendingTemplateSnapshot));
        snapCopy.visibleAllTfs = false;
        snapCopy.visibleTfs = [tfSec];

        deletedTemplateTombstones.delete(makeTplTombstoneKey(pendingTemplateToolType, tplName));
        TVStore.saveTemplateForTool(pendingTemplateToolType, tplName, snapCopy);
      });

      saveDeletedTombstones(deletedTemplateTombstones);
      syncToolTemplatesStorageDirectly();
      closeModal();
      showToast(`Saved ${pickedSecs.length} timeframe templates`);
    });

    modal._openForActiveTool = (snap, toolType) => {
      pendingTemplateSnapshot = snap;
      pendingTemplateToolType = toolType;
      const inp = document.getElementById('perTfTplNameInput');
      if (inp) inp.value = '';
      const curTf = String(activePane()?.tf || '60');
      const presetSet = (snap.visibleAllTfs === false && Array.isArray(snap.visibleTfs) && snap.visibleTfs.length)
        ? new Set(snap.visibleTfs.map(String))
        : new Set([curTf]);
      grid?.querySelectorAll('[data-pertf-sec]').forEach(btn => {
        btn.classList.toggle('on', presetSet.has(btn.dataset.pertfSec));
      });
      modal.classList.add('open');
      setTimeout(() => inp?.focus(), 40);
    };

    return modal;
  }

  function ensureCompactTemplatePopoverUI() {
    if (!toolTplPopover) return;
    toolTplPopover.style.padding = '4px 0';
    toolTplPopover.style.gap = '0';

    const saveAsBtn = document.getElementById('openSaveToolTplPromptBtn');
    if (saveAsBtn && !document.getElementById('openSavePerTfTplBtn')) {
      const perTfBtn = document.createElement('button');
      perTfBtn.type = 'button';
      perTfBtn.id = 'openSavePerTfTplBtn';
      perTfBtn.className = saveAsBtn.className || 'tpl-action-btn';
      perTfBtn.textContent = 'Save per Timeframe...';
      perTfBtn.onclick = (e) => {
        e.stopPropagation();
        const p = activePane();
        const d = p.drawings.find(x => x.id === p.selectedDrawingId);
        if (!d) return;

        const snap = getToolStyleSnapshot(d);
        const editModal = document.getElementById('drawingEditModal');
        if (editModal && editModal.classList.contains('open')) {
          const visAll = !!document.getElementById('deVisAllChk')?.checked;
          snap.visibleAllTfs = visAll;
          snap.visibleTfs = visAll
            ? null
            : [...editModal.querySelectorAll('#deVisTfGrid input[data-vistf]:checked')].map(cb => String(cb.dataset.vistf));
        }

        toolTplPopover.classList.remove('open');
        const m = ensureSavePerTfTemplateModal();
        m._openForActiveTool?.(snap, d.type);
      };
      saveAsBtn.parentNode?.insertBefore(perTfBtn, saveAsBtn.nextSibling);
    }

    toolTplPopover.querySelectorAll('hr').forEach(hr => {
      hr.style.margin = '3px 0';
    });
    ['openSaveToolTplPromptBtn', 'openSavePerTfTplBtn', 'resetToolToDefaultBtn'].forEach(id => {
      const b = document.getElementById(id);
      if (b) {
        b.style.padding = '5px 10px';
        b.style.margin = '0';
        b.style.minHeight = '28px';
      }
    });
  }

  function moveTemplatePosition(toolType, tplName, delta) {
    purgeDeletedFromStore();
    const map = TVStore.toolTemplates[toolType];
    if (!map || typeof map !== 'object') return;
    const curTf = String(activePane()?.tf || '60');
    const keys = Object.keys(map);
    const visibleKeys = keys.filter(
      k => !deletedTemplateTombstones.has(makeTplTombstoneKey(toolType, k)) && isTemplateVisibleOnTf(map[k], curTf)
    );
    const visIdx = visibleKeys.indexOf(tplName);
    if (visIdx === -1) return;
    const targetVisIdx = visIdx + delta;
    if (targetVisIdx < 0 || targetVisIdx >= visibleKeys.length) return;

    const swapTargetName = visibleKeys[targetVisIdx];
    const fullFromIdx = keys.indexOf(tplName);
    const fullToIdx = keys.indexOf(swapTargetName);
    if (fullFromIdx === -1 || fullToIdx === -1) return;

    const nextKeys = [...keys];
    nextKeys[fullFromIdx] = swapTargetName;
    nextKeys[fullToIdx] = tplName;

    const reordered = {};
    nextKeys.forEach(k => { reordered[k] = map[k]; });
    TVStore.toolTemplates[toolType] = reordered;
    syncToolTemplatesStorageDirectly();
    renderToolTemplatesPopover();
    showToast(delta < 0 ? `Moved "${tplName}" up` : `Moved "${tplName}" down`);
  }

  function deleteTemplateReliable(toolType, tplName) {
    deletedTemplateTombstones.add(makeTplTombstoneKey(toolType, tplName));
    saveDeletedTombstones(deletedTemplateTombstones);

    if (TVStore.toolTemplates[toolType]) {
      const nextTypeMap = {};
      Object.entries(TVStore.toolTemplates[toolType]).forEach(([k, v]) => {
        if (k !== tplName && !deletedTemplateTombstones.has(makeTplTombstoneKey(toolType, k))) {
          nextTypeMap[k] = v;
        }
      });
      TVStore.toolTemplates[toolType] = nextTypeMap;
    }

    syncToolTemplatesStorageDirectly();
    renderToolTemplatesPopover();
    showToast(`Deleted "${tplName}"`);
  }

  function applyTemplateByName(toolType, tplName) {
    purgeDeletedFromStore();
    if (deletedTemplateTombstones.has(makeTplTombstoneKey(toolType, tplName))) return;
    const snap = TVStore.getTemplatesForTool(toolType)[tplName];
    const curP = activePane();
    const curD = curP.drawings.find(x => x.id === curP.selectedDrawingId);
    if (!curD || !snap) return;
    const beforeArr = JSON.parse(JSON.stringify(curP.drawings));
    applyToolStyleSnapshot(curD, snap);
    TVHistory?.saveBefore(curP, beforeArr);
    updateObjectEditBar();
    curP.saveDrawings();
    curP.scheduleOverlayDraw();
    toolTplPopover?.classList.remove('open');
    showToast(`Applied "${tplName}"`);
  }

  function renderToolTemplatesPopover() {
    purgeDeletedFromStore();
    ensureCompactTemplatePopoverUI();
    const listEl = document.getElementById('toolTemplatesList');
    const headEl = document.getElementById('toolTplHeaderTitle');
    if (!listEl) return;
    listEl.style.gap = '1px';
    listEl.style.padding = '2px 0';

    const p = activePane();
    const curTf = String(p?.tf || '60');
    const d = p.drawings.find(x => x.id === p.selectedDrawingId);
    const toolType = d?.type || currentTplMenuToolType || 'trend';
    currentTplMenuToolType = toolType;
    const meta = TVStore.drawingCatalog.find(t => t.id === toolType);
    if (headEl) headEl.textContent = `${meta ? meta.name : toolType} Templates`;

    const tplMap = TVStore.getTemplatesForTool(toolType);
    const allSavedNames = Object.keys(tplMap).filter(
      name => !deletedTemplateTombstones.has(makeTplTombstoneKey(toolType, name))
    );
    const names = allSavedNames.filter(name => isTemplateVisibleOnTf(tplMap[name], curTf));

    if (!names.length) {
      const tfLabel = TVStore.getTfLabel(curTf);
      const emptyMsg = allSavedNames.length
        ? `No ${meta ? meta.name : toolType} templates for ${tfLabel}`
        : `No ${meta ? meta.name : toolType} templates`;
      listEl.innerHTML = `<div style="padding:7px 10px;color:var(--text-muted);text-align:center;font-size:11px;">${emptyMsg}</div>`;
      return;
    }

    listEl.innerHTML = names.map((name, index) => {
      const enc = encodeURIComponent(name);
      const showDot = isTemplateMultiTf(tplMap[name]);
      return `
        <div class="tool-tpl-item" data-tpl-name="${enc}" style="padding:3px 10px;min-height:28px;margin:0;">
          <span class="tpl-tap-name" data-apply-ttpl="${enc}" style="flex:1;display:flex;align-items:center;gap:6px;font-weight:600;overflow:hidden;cursor:pointer;padding:2px 0;min-width:0;">
            ${showDot ? '<span class="tpl-multi-dot" title="3+ Timeframes"></span>' : ''}
            <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${name}</span>
          </span>
          <div style="display:flex;gap:3px;align-items:center;flex-shrink:0;">
            <button type="button" class="obj-btn" data-move-ttpl="${enc}" data-delta="-1" ${index === 0 ? 'disabled style="padding:2px 6px;font-size:11px;opacity:0.35;"' : 'style="padding:2px 6px;font-size:11px;"'} title="Move Up">↑</button>
            <button type="button" class="obj-btn" data-move-ttpl="${enc}" data-delta="1" ${index === names.length - 1 ? 'disabled style="padding:2px 6px;font-size:11px;opacity:0.35;"' : 'style="padding:2px 6px;font-size:11px;"'} title="Move Down">↓</button>
            <button type="button" class="obj-btn" data-del-ttpl="${enc}" style="padding:2px 7px;font-size:11px;color:var(--bear);" title="Delete">✕</button>
          </div>
        </div>`;
    }).join('');
  }

  const tplListContainer = document.getElementById('toolTemplatesList');
  if (tplListContainer) {
    tplListContainer.addEventListener('pointerdown', (e) => {
      if (e.target.closest('[data-del-ttpl], [data-move-ttpl], [data-apply-ttpl]')) {
        e.stopPropagation(); e.stopImmediatePropagation();
      }
    }, true);
    tplListContainer.addEventListener('click', (e) => {
      e.stopPropagation(); e.stopImmediatePropagation();
      const delBtn = e.target.closest('[data-del-ttpl]');
      if (delBtn) { deleteTemplateReliable(currentTplMenuToolType, decodeURIComponent(delBtn.dataset.delTtpl)); return; }
      const moveBtn = e.target.closest('[data-move-ttpl]');
      if (moveBtn) { if (!moveBtn.disabled) moveTemplatePosition(currentTplMenuToolType, decodeURIComponent(moveBtn.dataset.moveTtpl), Number(moveBtn.dataset.delta || 0)); return; }
      const applyTarget = e.target.closest('[data-apply-ttpl]');
      if (applyTarget) applyTemplateByName(currentTplMenuToolType, decodeURIComponent(applyTarget.dataset.applyTtpl));
    });
  }

  if (toolTplPopover) {
    toolTplPopover.addEventListener('pointerdown', (e) => e.stopPropagation());
    toolTplPopover.addEventListener('click', (e) => e.stopPropagation());
  }

  function openTemplatesPopoverNear(anchorEl) {
    if (!toolTplPopover) return;
    closePalettePopoverCleanly();
    toolContextSheet?.classList.remove('open');
    const p = activePane();
    const d = p.drawings.find(x => x.id === p.selectedDrawingId);
    currentTplMenuToolType = d?.type || 'trend';
    const rect = anchorEl ? anchorEl.getBoundingClientRect() : { left: window.innerWidth / 2 - 130, bottom: 52 };
    const left = Math.max(8, Math.min(window.innerWidth - 272, rect.left - 20));
    const top = rect.bottom + 8 + 220 > window.innerHeight ? Math.max(12, rect.top - 220) : rect.bottom + 8;
    toolTplPopover.style.left = left + 'px'; toolTplPopover.style.top = top + 'px';
    toolTplPopover.style.transform = 'none'; toolTplPopover.classList.add('open');
    renderToolTemplatesPopover();
  }

  document.getElementById('objTemplatesBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!toolTplPopover) return;
    if (toolTplPopover.classList.contains('open')) toolTplPopover.classList.remove('open');
    else openTemplatesPopoverNear(e.currentTarget);
  });

  document.getElementById('openSaveToolTplPromptBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const p = activePane();
    const d = p.drawings.find(x => x.id === p.selectedDrawingId);
    if (!d) return;

    const snap = getToolStyleSnapshot(d);
    const editModal = document.getElementById('drawingEditModal');
    if (editModal && editModal.classList.contains('open')) {
      const visAll = !!document.getElementById('deVisAllChk')?.checked;
      snap.visibleAllTfs = visAll;
      snap.visibleTfs = visAll
        ? null
        : [...editModal.querySelectorAll('#deVisTfGrid input[data-vistf]:checked')].map(cb => String(cb.dataset.vistf));
    }

    pendingTemplateSnapshot = snap;
    pendingTemplateToolType = d.type;
    toolTplPopover?.classList.remove('open');
    const inp = document.getElementById('tplSaveInputBox');
    if (inp) inp.value = '';
    saveTplNameModal?.classList.add('open');
    setTimeout(() => inp?.focus(), 40);
  });

  document.getElementById('confirmSaveTplNameBtn')?.addEventListener('click', () => {
    const inp = document.getElementById('tplSaveInputBox');
    const name = (inp?.value || '').trim();
    if (!name || !pendingTemplateSnapshot || !pendingTemplateToolType) return;
    deletedTemplateTombstones.delete(makeTplTombstoneKey(pendingTemplateToolType, name));
    saveDeletedTombstones(deletedTemplateTombstones);
    TVStore.saveTemplateForTool(pendingTemplateToolType, name, pendingTemplateSnapshot);
    syncToolTemplatesStorageDirectly();
    saveTplNameModal?.classList.remove('open');
    pendingTemplateSnapshot = null; pendingTemplateToolType = null;
    showToast(`Saved "${name}"`);
  });

  document.getElementById('resetToolToDefaultBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const p = activePane();
    const d = p.drawings.find(x => x.id === p.selectedDrawingId);
    if (!d) return;
    const beforeArr = JSON.parse(JSON.stringify(p.drawings));
    applyToolStyleSnapshot(d, {
      color: '#2962FF', fillColor: 'rgba(41, 98, 255, 0.2)', fillEnabled: true,
      tpColor: 'rgba(8, 153, 129, 0.25)', slColor: 'rgba(242, 54, 69, 0.25)',
      layerOrder: 'back', compactStats: false, alwaysShowStats: false, midPoint: false, priceLabels: false,
      width: 2, dash: 'solid', extLeft: false, extRight: false, text: '',
      textColor: '#2962FF', fontSize: 12, textBold: true, textItalic: false,
      textVAlign: 'middle', textHAlign: 'center', visibleAllTfs: true, visibleTfs: null
    });
    TVHistory?.saveBefore(p, beforeArr);
    updateObjectEditBar(); p.saveDrawings(); p.scheduleOverlayDraw();
    toolTplPopover?.classList.remove('open'); showToast('Default applied');
  });

  function updateDashButtonPreview(dash) {
    const btn = document.getElementById('objDashQuickBtn');
    if (!btn) return;
    if (dash === 'dashed') btn.innerHTML = `<svg viewBox="0 0 24 24"><line x1="3" y1="12" x2="21" y2="12" stroke-width="2" stroke-dasharray="4 3"/></svg>`;
    else if (dash === 'dotted') btn.innerHTML = `<svg viewBox="0 0 24 24"><line x1="3" y1="12" x2="21" y2="12" stroke-width="2" stroke-dasharray="1.5 3"/></svg>`;
    else btn.innerHTML = `<svg viewBox="0 0 24 24"><line x1="3" y1="12" x2="21" y2="12" stroke-width="2"/></svg>`;
  }

  function updateObjectEditBar() {
    const p = activePane();
    const d = p.drawings.find(x => x.id === p.selectedDrawingId);
    if (!d) {
      objEditBar?.classList.remove('show'); toolTplPopover?.classList.remove('open');
      p.syncOverlayInteractivity(); updateMenuProfileStats(); return;
    }
    objEditBar?.classList.add('show'); p.syncOverlayInteractivity();
    const lockBtn = ensureLockButtonInBar();
    if (lockBtn) {
      const isLocked = !!d.locked;
      lockBtn.classList.toggle('on', isLocked);
      lockBtn.innerHTML = isLocked
        ? `<svg viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`
        : `<svg viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 9.9-1"/></svg>`;
    }
    const angleBtn = ensureLineAngleButtonInBar();
    if (angleBtn) {
      angleBtn.style.display = ANGLE_SNAP_TOOLS.has(d.type) ? 'inline-flex' : 'none';
    }
    const zAlertBtn = document.getElementById('objZoneAlertBtn');
    if (zAlertBtn) {
      const supportsZone = d.type === 'rect' || d.type === 'hline' || d.type === 'hray' || d.type === 'pricerange';
      zAlertBtn.style.display = supportsZone ? 'inline-flex' : 'none';
      zAlertBtn.classList.toggle('on', !!d.zoneAlert);
    }
    const isPos = d.type === 'long' || d.type === 'short';
    const strokeCol = isPos ? (d.tpColor || TVStore.lastPosTpColor) : (d.color || TVStore.lastToolColor);
    const fillCol = isPos ? (d.slColor || TVStore.lastPosSlColor) : (d.fillColor || TVStore.lastToolFill);
    const wVal = d.width || 2; const dashVal = d.dash || 'solid';
    const strokeBar = document.getElementById('objStrokeBar');
    const fillBar = document.getElementById('objFillBar');
    const widthBtn = document.getElementById('objWidthQuickBtn');
    if (strokeBar) strokeBar.style.background = strokeCol;
    if (fillBar) fillBar.style.background = fillCol;
    if (widthBtn) widthBtn.textContent = `${wVal}px`;
    updateDashButtonPreview(dashVal); updateMenuProfileStats();
  }

  const objStrokeColorBtn = document.getElementById('objStrokeColorBtn');
  if (objStrokeColorBtn) {
    objStrokeColorBtn.onclick = (e) => {
      e.stopPropagation();
      const p = activePane(); const d = p.drawings.find(x => x.id === p.selectedDrawingId); if (!d) return;
      const beforeArr = JSON.parse(JSON.stringify(p.drawings));
      const isPos = d.type === 'long' || d.type === 'short';
      openColorPalette(e.currentTarget, isPos ? (d.tpColor || TVStore.lastPosTpColor) : (d.color || TVStore.lastToolColor), (newRgba) => {
        if (isPos) { d.tpColor = newRgba; TVStore.setLastPosColors(newRgba, null); }
        else { d.color = newRgba; d.textColor = newRgba; TVStore.setLastToolColor(newRgba); }
        TVHistory?.saveBefore(p, beforeArr);
        updateObjectEditBar(); p.saveDrawings(); p.scheduleOverlayDraw();
      });
    };
  }

  const objFillColorBtn = document.getElementById('objFillColorBtn');
  if (objFillColorBtn) {
    objFillColorBtn.onclick = (e) => {
      e.stopPropagation();
      const p = activePane(); const d = p.drawings.find(x => x.id === p.selectedDrawingId); if (!d) return;
      const beforeArr = JSON.parse(JSON.stringify(p.drawings));
      const isPos = d.type === 'long' || d.type === 'short';
      openColorPalette(e.currentTarget, isPos ? (d.slColor || TVStore.lastPosSlColor) : (d.fillColor || TVStore.lastToolFill), (newRgba) => {
        if (isPos) { d.slColor = newRgba; TVStore.setLastPosColors(null, newRgba); }
        else { d.fillColor = newRgba; d.fillEnabled = true; TVStore.setLastToolFill(newRgba); }
        TVHistory?.saveBefore(p, beforeArr);
        updateObjectEditBar(); p.saveDrawings(); p.scheduleOverlayDraw();
      });
    };
  }

  const objTextQuickBtn = document.getElementById('objTextQuickBtn');
  if (objTextQuickBtn) objTextQuickBtn.onclick = (e) => { e.stopPropagation(); openDrawingEditModal('text'); };

  const objWidthQuickBtn = document.getElementById('objWidthQuickBtn');
  if (objWidthQuickBtn) {
    objWidthQuickBtn.onclick = (e) => {
      e.stopPropagation();
      const p = activePane(); const d = p.drawings.find(x => x.id === p.selectedDrawingId); if (!d) return;
      const beforeArr = JSON.parse(JSON.stringify(p.drawings));
      const widths = [1, 2, 3, 4];
      d.width = widths[(widths.indexOf(Number(d.width || 2)) + 1) % widths.length];
      TVHistory?.saveBefore(p, beforeArr);
      updateObjectEditBar(); p.saveDrawings(); p.scheduleOverlayDraw();
    };
  }

  const objDashQuickBtn = document.getElementById('objDashQuickBtn');
  if (objDashQuickBtn) {
    objDashQuickBtn.onclick = (e) => {
      e.stopPropagation();
      const p = activePane(); const d = p.drawings.find(x => x.id === p.selectedDrawingId); if (!d) return;
      const beforeArr = JSON.parse(JSON.stringify(p.drawings));
      const styles = ['solid', 'dashed', 'dotted'];
      d.dash = styles[(styles.indexOf(d.dash || 'solid') + 1) % styles.length];
      TVHistory?.saveBefore(p, beforeArr);
      updateObjectEditBar(); p.saveDrawings(); p.scheduleOverlayDraw();
    };
  }

  const objSettingsModalBtn = document.getElementById('objSettingsModalBtn');
  if (objSettingsModalBtn) {
    objSettingsModalBtn.onclick = (e) => {
      e.stopPropagation();
      const p = activePane(); const d = p.drawings.find(x => x.id === p.selectedDrawingId);
      openDrawingEditModal(d && (d.type === 'long' || d.type === 'short') ? 'inputs' : 'style');
    };
  }

  document.getElementById('objMoreActionsBtn')?.addEventListener('click', (e) => {
    e.stopPropagation(); closeAllPopovers();
    const p = activePane(); const d = p.drawings.find(x => x.id === p.selectedDrawingId); if (!d) return;
    document.getElementById('ctxReverseBtn')?.classList.toggle('hidden', !(d.type === 'long' || d.type === 'short'));
    const lockLbl = document.getElementById('ctxLockLabel');
    if (lockLbl) lockLbl.textContent = d.locked ? '🔓 Unlock' : '🔒 Lock';
    clearBackdropShade(toolContextSheet);
    toolContextSheet?.classList.add('open');
  });

  document.getElementById('ctxTemplateBtn')?.addEventListener('click', () => { toolContextSheet?.classList.remove('open'); openTemplatesPopoverNear(document.getElementById('objTemplatesBtn')); });
  document.getElementById('ctxVisibilityBtn')?.addEventListener('click', () => { toolContextSheet?.classList.remove('open'); openDrawingEditModal('visibility'); });
  document.getElementById('ctxCloneBtn')?.addEventListener('click', () => {
    toolContextSheet?.classList.remove('open');
    const p = activePane(); const d = p.drawings.find(x => x.id === p.selectedDrawingId); if (!d) return;
    const beforeArr = JSON.parse(JSON.stringify(p.drawings));
    const cloned = JSON.parse(JSON.stringify(d));
    cloned.id = 'd_' + Date.now(); cloned.locked = false;
    cloned.y1 = Math.min(0.92, (cloned.y1 || 0.5) + 0.04); cloned.y2 = Math.min(0.92, (cloned.y2 || 0.5) + 0.04);
    if (cloned.y3 != null) cloned.y3 = Math.min(0.95, cloned.y3 + 0.04);
    const ptsPx = p.getDrawingPointsPx(cloned);
    const a1 = p.screenToAnchor(ptsPx.x1 + 14, ptsPx.y1 + 16, true);
    const a2 = p.screenToAnchor(ptsPx.x2 + 14, ptsPx.y2 + 16, true);
    cloned.p1 = a1.price; cloned.p2 = a2.price;
    if (cloned.p3 != null) { const a3 = p.screenToAnchor(ptsPx.x2 + 14, ptsPx.y3 + 16, true); cloned.p3 = a3.price; }
    p.drawings.push(cloned);
    TVHistory?.saveBefore(p, beforeArr);
    p.selectedDrawingId = cloned.id;
    p.saveDrawings(); updateObjectEditBar(); p.scheduleOverlayDraw(); showToast('Cloned');
  });

  document.getElementById('ctxReverseBtn')?.addEventListener('click', () => {
    toolContextSheet?.classList.remove('open');
    const p = activePane(); const d = p.drawings.find(x => x.id === p.selectedDrawingId);
    if (!d || (d.type !== 'long' && d.type !== 'short')) return;
    const beforeArr = JSON.parse(JSON.stringify(p.drawings));
    d.type = d.type === 'long' ? 'short' : 'long';
    const entry = Number(d.p1 ?? 0), oldTp = Number(d.p2 ?? entry), oldSl = Number(d.p3 ?? entry);
    const tpDiff = Math.abs(oldTp - entry), slDiff = Math.abs(entry - oldSl);
    if (d.type === 'long') { d.p2 = entry + tpDiff; d.p3 = entry - slDiff; }
    else { d.p2 = entry - tpDiff; d.p3 = entry + slDiff; }
    const tmpY = d.y2; d.y2 = d.y3; d.y3 = tmpY;
    TVHistory?.saveBefore(p, beforeArr);
    p.saveDrawings(); updateObjectEditBar(); p.scheduleOverlayDraw(); showToast(`Reversed to ${d.type.toUpperCase()}`);
  });

  document.getElementById('ctxLockBtn')?.addEventListener('click', () => {
    toolContextSheet?.classList.remove('open');
    const p = activePane(); const d = p.drawings.find(x => x.id === p.selectedDrawingId); if (!d) return;
    d.locked = !d.locked; p.saveDrawings(); updateObjectEditBar(); p.scheduleOverlayDraw(); showToast(d.locked ? 'Locked' : 'Unlocked');
  });

  document.getElementById('ctxHideBtn')?.addEventListener('click', () => {
    toolContextSheet?.classList.remove('open');
    const p = activePane(); const d = p.drawings.find(x => x.id === p.selectedDrawingId); if (!d) return;
    const beforeArr = JSON.parse(JSON.stringify(p.drawings));
    d.hidden = true;
    TVHistory?.saveBefore(p, beforeArr);
    p.selectedDrawingId = null;
    p.saveDrawings(); updateObjectEditBar(); p.scheduleOverlayDraw(); showToast('Hidden (tap Undo to restore)');
  });

  document.getElementById('ctxRemoveBtn')?.addEventListener('click', () => { toolContextSheet?.classList.remove('open'); document.getElementById('objDeleteBtn')?.click(); });
  document.getElementById('ctxSettingsBtn')?.addEventListener('click', () => { toolContextSheet?.classList.remove('open'); document.getElementById('objSettingsModalBtn')?.click(); });

  const objDeleteBtn = document.getElementById('objDeleteBtn');
  if (objDeleteBtn) {
    objDeleteBtn.onclick = (e) => {
      e.stopPropagation();
      const p = activePane();
      if (!p) return;
      const beforeArr = [...p.drawings];
      p.drawings = p.drawings.filter(x => x.id !== p.selectedDrawingId);
      TVHistory?.saveBefore(p, beforeArr);
      p.selectedDrawingId = null;
      updateObjectEditBar();
      p.saveDrawings();
      p.scheduleOverlayDraw();
    };
  }

  const objDoneBtn = document.getElementById('objDoneBtn');
  if (objDoneBtn) {
    objDoneBtn.onclick = (e) => {
      e.stopPropagation();
      const p = activePane(); p.selectedDrawingId = null; setActiveTool('cursor');
      updateObjectEditBar(); p.scheduleOverlayDraw();
    };
  }
  let draftEditLineCol = '#2962FF', draftEditFillCol = 'rgba(41, 98, 255, 0.2)', draftEditTextCol = '#D1D4DC';
  let draftPosTpCol = 'rgba(8, 153, 129, 0.25)', draftPosSlCol = 'rgba(242, 54, 69, 0.25)';
  let draftTextBold = true, draftTextItalic = false;

  const EMOJI_CHOICES = [
    '🚀', '🎯', '💰', '🔥', '✅', '❌', '📈', '📉',
    '⚡', '💎', '🏆', '⭐', '❤️', '🔔', '👑', '🧠',
    '📍', '⚑', '▲', '▼', '💡', '📊', '🎉', '⚠️'
  ];

  function renderToolSpecificSettingsSection(d) {
    const stylePane = document.getElementById('de-style');
    if (!stylePane) return;
    let box = document.getElementById('deToolCustomSettingsBox');
    if (!box) {
      box = document.createElement('div');
      box.id = 'deToolCustomSettingsBox';
      box.style.cssText = 'display:flex;flex-direction:column;gap:10px;margin-top:10px;padding-top:10px;border-top:1px solid var(--border-col);';
      stylePane.appendChild(box);
    }
    box.innerHTML = '';
    box.style.display = 'none';

    if (!d) return;

    if (['emojis', 'stickers', 'icons', 'pin', 'signpost', 'flag', 'arrowup', 'arrowdown'].includes(d.type)) {
      box.style.display = 'flex';
      const curGlyph = d.emojiIcon || (d.type === 'emojis' ? '🚀' : (d.type === 'stickers' ? '🎯' : '💎'));
      box.innerHTML = `
        <div class="sec-cap">SELECT ICON / EMOJI</div>
        <div id="deEmojiPickerGrid" style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px;">
          ${EMOJI_CHOICES.map(em => `
            <button type="button" class="obj-btn de-emoji-btn ${em === curGlyph ? 'on' : ''}" data-pick-emoji="${em}" style="font-size:18px;padding:6px 0;text-align:center;">${em}</button>
          `).join('')}
        </div>
        <div class="form-row">
          <span>Custom Emoji</span>
          <input type="text" id="deCustomEmojiInp" class="modal-input" maxlength="4" value="${curGlyph}" style="width:74px;text-align:center;font-size:16px;" />
        </div>
      `;
      box.querySelectorAll('[data-pick-emoji]').forEach(btn => {
        btn.onclick = () => {
          box.querySelectorAll('[data-pick-emoji]').forEach(b => b.classList.remove('on'));
          btn.classList.add('on');
          const inp = document.getElementById('deCustomEmojiInp');
          if (inp) inp.value = btn.dataset.pickEmoji;
        };
      });
      return;
    }

    if (['fib', 'fibext', 'fibchannel', 'fib_circles'].includes(d.type)) {
      box.style.display = 'flex';
      const defaultLvls = d.type === 'fibext' ? [0, 0.382, 0.5, 0.618, 1, 1.618] : [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618];
      const activeLvls = (Array.isArray(d.fibLevels) && d.fibLevels.length) ? d.fibLevels.map(Number) : defaultLvls;
      const allCandidates = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1, 1.618];
      box.innerHTML = `
        <div class="sec-cap">FIBONACCI LEVELS</div>
        <div id="deFibLevelsGrid" style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;">
          ${allCandidates.map(lvl => `
            <label class="chk-row" style="font-size:11px;">
              <input type="checkbox" data-fib-lvl="${lvl}" ${activeLvls.includes(lvl) ? 'checked' : ''} />
              <span>${lvl}</span>
            </label>
          `).join('')}
        </div>
      `;
      return;
    }

    if (['pitchfork', 'schiff_pitchfork', 'mod_schiff_pitchfork', 'inside_pitchfork'].includes(d.type)) {
      box.style.display = 'flex';
      const curMode = d.pitchforkMode || d.type;
      box.innerHTML = `
        <div class="form-row">
          <span>Pitchfork Type</span>
          <select id="dePitchforkModeSel" class="ticket-inp" style="max-width:165px;padding:5px 8px;font-size:11px;">
            <option value="pitchfork" ${curMode === 'pitchfork' ? 'selected' : ''}>Original</option>
            <option value="schiff_pitchfork" ${curMode === 'schiff_pitchfork' ? 'selected' : ''}>Schiff</option>
            <option value="mod_schiff_pitchfork" ${curMode === 'mod_schiff_pitchfork' ? 'selected' : ''}>Modified Schiff</option>
            <option value="inside_pitchfork" ${curMode === 'inside_pitchfork' ? 'selected' : ''}>Inside</option>
          </select>
        </div>
      `;
      return;
    }

    if (d.type === 'anchored_vwap') {
      box.style.display = 'flex';
      const src = d.vwapSource || 'hlc3';
      box.innerHTML = `
        <div class="form-row">
          <span>VWAP Source</span>
          <select id="deVwapSourceSel" class="ticket-inp" style="max-width:130px;padding:5px 8px;font-size:11px;">
            <option value="hlc3" ${src === 'hlc3' ? 'selected' : ''}>HLC3 (Typical)</option>
            <option value="close" ${src === 'close' ? 'selected' : ''}>Close</option>
            <option value="hl2" ${src === 'hl2' ? 'selected' : ''}>HL2 (Median)</option>
          </select>
        </div>
        <div class="form-row">
          <label class="chk-row"><input type="checkbox" id="deVwapBandsChk" ${d.vwapBands ? 'checked' : ''} /> <span>Show ±1 StdDev Bands</span></label>
        </div>
      `;
      return;
    }

    if (d.type === 'fixed_volume_profile' || d.type === 'anchored_volume_profile') {
      box.style.display = 'flex';
      const rowsVal = Number(d.vpRows) || 14;
      const pocCol = d.vpPocColor || '#FF9800';
      box.innerHTML = `
        <div class="form-row">
          <span>Profile Rows</span>
          <input type="number" id="deVpRowsInp" class="modal-input num" min="6" max="40" value="${rowsVal}" style="width:90px;" />
        </div>
        <div class="form-row">
          <span>POC Highlight Color</span>
          <button type="button" id="deVpPocColorBtn" class="tv-swatch-btn" data-rgba="${pocCol}" style="background:${pocCol};"></button>
        </div>
      `;
      document.getElementById('deVpPocColorBtn')?.addEventListener('click', (e) => {
        e.stopPropagation();
        openColorPalette(e.currentTarget, pocCol, (rgba) => {
          e.currentTarget.dataset.rgba = rgba;
          e.currentTarget.style.background = rgba;
        });
      });
      return;
    }

    if (d.type === 'table') {
      box.style.display = 'flex';
      box.innerHTML = `
        <div class="form-row">
          <span>Rows</span>
          <input type="number" id="deTableRowsInp" class="modal-input num" min="1" max="8" value="${Number(d.tableRows) || 3}" style="width:80px;" />
        </div>
        <div class="form-row">
          <span>Columns</span>
          <input type="number" id="deTableColsInp" class="modal-input num" min="1" max="5" value="${Number(d.tableCols) || 2}" style="width:80px;" />
        </div>
      `;
      return;
    }

    if (d.type === 'image') {
      box.style.display = 'flex';
      box.innerHTML = `
        <div class="form-row">
          <span>Select Chart Image</span>
          <label class="obj-btn on" style="cursor:pointer;">
            Choose Photo
            <input type="file" id="deImageFileInp" accept="image/*" style="display:none;" />
          </label>
        </div>
        <div class="form-row">
          <span>Width (px)</span>
          <input type="number" id="deImgWidthInp" class="modal-input num" min="40" max="420" value="${Number(d.imgWidth) || 120}" style="width:90px;" />
        </div>
      `;
      const fileInp = document.getElementById('deImageFileInp');
      if (fileInp) {
        fileInp.onchange = (ev) => {
          const f = ev.target.files?.[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            d.imageDataUrl = String(reader.result || '');
            activePane()?.saveDrawings();
            activePane()?.scheduleOverlayDraw();
            showToast('Image attached');
          };
          reader.readAsDataURL(f);
        };
      }
      return;
    }

    if (d.type === 'post') {
      box.style.display = 'flex';
      box.innerHTML = `
        <div class="form-row">
          <span>Author Handle</span>
          <input type="text" id="dePostHandleInp" class="modal-input" value="${d.postHandle || '@NoxAlgo'}" style="width:140px;" />
        </div>
      `;
    }
  }

  function syncVisibilityControlsUI(allTfs, tfList) {
    const allChk = document.getElementById('deVisAllChk');
    const tfBoxes = [...document.querySelectorAll('#deVisTfGrid input[data-vistf]')];
    if (allChk) allChk.checked = !!allTfs;
    tfBoxes.forEach(cb => { cb.checked = allTfs ? true : (Array.isArray(tfList) && tfList.includes(cb.dataset.vistf)); cb.disabled = !!allTfs; });
  }

  function switchDrawingEditTab(targetTab) {
    document.querySelectorAll('#drawEditTabs .stab').forEach(t => t.classList.toggle('active', t.dataset.detab === targetTab));
    document.querySelectorAll('.de-pane').forEach(pane => { pane.style.display = pane.id === 'de-' + targetTab ? (targetTab === 'style' ? 'block' : 'flex') : 'none'; });
  }

  function ensurePositionLayerControl() {
    const extraBox = document.getElementById('dePositionExtraBox');
    if (!extraBox || document.getElementById('dePosLayerSelect')) return;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;margin-top:6px;';
    row.innerHTML = `
      <span style="font-size:11px;color:var(--text-muted);">Position Layer</span>
      <select id="dePosLayerSelect" class="ticket-inp" style="max-width:130px;padding:4px 8px;font-size:11px;">
        <option value="back">Back of</option>
        <option value="front">Front of</option>
      </select>
    `;
    extraBox.appendChild(row);
  }

  function injectFontSize6And8() {
    const fsRow =
      document.getElementById('deFontSizeRow') ||
      document.querySelector('.de-fs-btn')?.parentElement ||
      null;
    if (!fsRow) return;

    [6, 8].forEach((sizeVal) => {
      if (fsRow.querySelector(`[data-fs="${sizeVal}"]`)) return;
      const sample = fsRow.querySelector('.de-fs-btn');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = sample ? sample.className.replace(/\bon\b/g, '').trim() : 'obj-btn de-fs-btn';
      btn.dataset.fs = String(sizeVal);
      btn.textContent = String(sizeVal);
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        fsRow.querySelectorAll('.de-fs-btn').forEach(b => b.classList.remove('on'));
        btn.classList.add('on');
      });
      fsRow.prepend(btn);
    });
  }

  function openDrawingEditModal(initialTab = 'style') {
    injectFontSize6And8();
    const p = activePane(); const d = p.drawings.find(x => x.id === p.selectedDrawingId); if (!d) return;
    const meta = TVStore.drawingCatalog.find(t => t.id === d.type);
    const titleEl = document.getElementById('drawEditModalTitle');
    if (titleEl) titleEl.textContent = d.isPriceAlert ? 'Price Alert Line' : (meta ? meta.name : 'Tool Settings');
    const isPos = d.type === 'long' || d.type === 'short';
    const isLineLike = ['trend', 'ray', 'infoline', 'extendedline', 'trendangle', 'forecast', 'channel', 'regression_trend', 'fibchannel'].includes(d.type);
    const isFillable = ['rect', 'rotated_rect', 'circle', 'ellipse', 'triangle', 'triangle_pattern', 'polyline', 'sector', 'channel', 'regression_trend', 'pricerange', 'fixed_volume_profile', 'anchored_volume_profile', 'table'].includes(d.type);
    document.getElementById('deTabInputsBtn')?.classList.toggle('hidden', !isPos);
    const deStrokeRow = document.getElementById('deStrokeRow'), deFillRow = document.getElementById('deFillRow');
    const deExtendRow = document.getElementById('deExtendRow'), deTrendExtrasRow = document.getElementById('deTrendExtrasRow');
    const dePosExtraBox = document.getElementById('dePositionExtraBox');
    if (deStrokeRow) deStrokeRow.style.display = isPos ? 'none' : 'flex';
    if (deFillRow) deFillRow.style.display = isFillable ? 'flex' : 'none';
    if (deExtendRow) deExtendRow.style.display = isLineLike ? 'flex' : 'none';
    if (deTrendExtrasRow) deTrendExtrasRow.style.display = isLineLike ? 'flex' : 'none';
    if (dePosExtraBox) { dePosExtraBox.classList.toggle('hidden', !isPos); dePosExtraBox.style.display = isPos ? 'flex' : 'none'; }
    if (isPos) {
      ensurePositionLayerControl();
      document.getElementById('dePosAccountInp').value = d.accountSize || 1000;
      document.getElementById('dePosLotInp').value = d.lotSize || 1;
      document.getElementById('dePosRiskPctInp').value = d.riskPct || 1;
      document.getElementById('dePosEntryPxInp').value = d.p1 != null ? Number(d.p1) : '';
      document.getElementById('dePosTpPxInp').value = d.p2 != null ? Number(d.p2) : '';
      document.getElementById('dePosSlPxInp').value = d.p3 != null ? Number(d.p3) : '';
      document.getElementById('dePosCompactChk').checked = !!d.compactStats;
      document.getElementById('dePosAlwaysStatsChk').checked = !!d.alwaysShowStats;
      const layerSel = document.getElementById('dePosLayerSelect');
      if (layerSel) layerSel.value = d.layerOrder === 'front' ? 'front' : 'back';
    }
    draftEditLineCol = d.color || TVStore.lastToolColor || '#2962FF';
    draftEditFillCol = d.fillColor || TVStore.lastToolFill || 'rgba(41, 98, 255, 0.2)';
    draftEditTextCol = d.textColor || d.color || '#D1D4DC';
    draftPosTpCol = d.tpColor || TVStore.lastPosTpColor || 'rgba(8, 153, 129, 0.25)';
    draftPosSlCol = d.slColor || TVStore.lastPosSlColor || 'rgba(242, 54, 69, 0.25)';
    draftTextBold = d.textBold !== false; draftTextItalic = !!d.textItalic;

    const lineBtn = document.getElementById('deLineColorBtn');
    const fillBtn = document.getElementById('deFillColorBtn');
    const textBtn = document.getElementById('deTextColorBtn');
    const tpBtn = document.getElementById('dePosTpColorBtn');
    const slBtn = document.getElementById('dePosSlColorBtn');

    if (lineBtn) { lineBtn.style.background = draftEditLineCol; lineBtn.dataset.rgba = draftEditLineCol; }
    if (fillBtn) { fillBtn.style.background = draftEditFillCol; fillBtn.dataset.rgba = draftEditFillCol; }
    if (textBtn) { textBtn.style.background = draftEditTextCol; textBtn.dataset.rgba = draftEditTextCol; }
    if (tpBtn) { tpBtn.style.background = draftPosTpCol; tpBtn.dataset.rgba = draftPosTpCol; }
    if (slBtn) { slBtn.style.background = draftPosSlCol; slBtn.dataset.rgba = draftPosSlCol; }

    document.getElementById('deFillEnabledChk').checked = d.fillEnabled !== false;
    document.querySelectorAll('.de-w-btn').forEach(b => b.classList.toggle('on', b.dataset.w === String(d.width || 2)));
    document.querySelectorAll('.de-d-btn').forEach(b => b.classList.toggle('on', b.dataset.d === (d.dash || 'solid')));
    document.getElementById('deExtLeftChk').checked = !!d.extLeft;
    document.getElementById('deExtRightChk').checked = !!d.extRight;
    document.getElementById('deMidPointChk').checked = !!d.midPoint;
    document.getElementById('dePriceLabelsChk').checked = !!d.priceLabels;
    const fsVal = String(d.fontSize || 12);
    document.querySelectorAll('.de-fs-btn').forEach(b => b.classList.toggle('on', b.dataset.fs === fsVal));
    document.getElementById('deTextInp').value = d.text || '';
    document.getElementById('deTextBoldBtn')?.classList.toggle('on', draftTextBold);
    document.getElementById('deTextItalicBtn')?.classList.toggle('on', draftTextItalic);
    const vaVal = d.textVAlign || 'middle', haVal = d.textHAlign || 'center';
    document.querySelectorAll('.de-va-btn').forEach(b => b.classList.toggle('on', b.dataset.va === vaVal));
    document.querySelectorAll('.de-ha-btn').forEach(b => b.classList.toggle('on', b.dataset.ha === haVal));
    document.getElementById('deCoordP1Inp').value = d.p1 != null ? Number(d.p1) : '';
    document.getElementById('deCoordP2Inp').value = d.p2 != null ? Number(d.p2) : '';
    const p2Row = document.getElementById('deCoordP2Row');
    if (p2Row) p2Row.style.display = d.p2 != null ? 'flex' : 'none';
    const allTfs = d.visibleAllTfs !== false;
    const tfArr = Array.isArray(d.visibleTfs) ? d.visibleTfs : ['60', '300', '900', '3600', '14400', '86400'];
    syncVisibilityControlsUI(allTfs, tfArr);

    renderToolSpecificSettingsSection(d);

    switchDrawingEditTab((initialTab === 'inputs' && !isPos) ? 'style' : initialTab);
    const modalEl = document.getElementById('drawingEditModal');
    const cardEl = modalEl?.querySelector('.tv-modal');
    if (cardEl) {
      makeLongPressFixedMovable(cardEl, 'tvfb_wpos_drawingEditModal', (target) => {
        return Boolean(target && target.closest('button, input, textarea, select, label, .smooth-opacity-slider, .stab, .de-w-btn, .de-d-btn, .de-fs-btn, .de-va-btn, .de-ha-btn, .tv-swatch-btn, .tv-toggle'));
      });
    }
    if (modalEl) {
      modalEl.style.zIndex = '9985';
      modalEl.classList.add('open');
      if (cardEl && typeof cardEl._applySavedLongPressPos === 'function') {
        setTimeout(() => cardEl._applySavedLongPressPos(), 20);
      }
    }
  }

  injectFontSize6And8();

  document.querySelectorAll('.de-fs-btn').forEach(btn => { btn.onclick = () => { document.querySelectorAll('.de-fs-btn').forEach(b => b.classList.remove('on')); btn.classList.add('on'); }; });
  document.querySelectorAll('.de-va-btn').forEach(btn => { btn.onclick = () => { document.querySelectorAll('.de-va-btn').forEach(b => b.classList.remove('on')); btn.classList.add('on'); }; });
  document.querySelectorAll('.de-ha-btn').forEach(btn => { btn.onclick = () => { document.querySelectorAll('.de-ha-btn').forEach(b => b.classList.remove('on')); btn.classList.add('on'); }; });
  document.getElementById('deTextBoldBtn')?.addEventListener('click', () => { draftTextBold = !draftTextBold; document.getElementById('deTextBoldBtn')?.classList.toggle('on', draftTextBold); });
  document.getElementById('deTextItalicBtn')?.addEventListener('click', () => { draftTextItalic = !draftTextItalic; document.getElementById('deTextItalicBtn')?.classList.toggle('on', draftTextItalic); });
  document.getElementById('deVisAllChk')?.addEventListener('change', (e) => {
    const checked = e.target.checked;
    document.querySelectorAll('#deVisTfGrid input[data-vistf]').forEach(cb => { cb.disabled = checked; if (checked) cb.checked = true; });
  });

  document.getElementById('deLineColorBtn').onclick = (e) => {
    e.stopPropagation();
    openColorPalette(e.currentTarget, draftEditLineCol, (rgba) => {
      draftEditLineCol = rgba;
      e.currentTarget.dataset.rgba = rgba;
      e.currentTarget.style.background = rgba;
    });
  };
  document.getElementById('deFillColorBtn').onclick = (e) => {
    e.stopPropagation();
    openColorPalette(e.currentTarget, draftEditFillCol, (rgba) => {
      draftEditFillCol = rgba;
      e.currentTarget.dataset.rgba = rgba;
      e.currentTarget.style.background = rgba;
    });
  };
  document.getElementById('deTextColorBtn').onclick = (e) => {
    e.stopPropagation();
    openColorPalette(e.currentTarget, draftEditTextCol, (rgba) => {
      draftEditTextCol = rgba;
      e.currentTarget.dataset.rgba = rgba;
      e.currentTarget.style.background = rgba;
    });
  };
  document.getElementById('dePosTpColorBtn').onclick = (e) => {
    e.stopPropagation();
    openColorPalette(e.currentTarget, draftPosTpCol, (rgba) => {
      draftPosTpCol = rgba;
      e.currentTarget.dataset.rgba = rgba;
      e.currentTarget.style.background = rgba;
    });
  };
  document.getElementById('dePosSlColorBtn').onclick = (e) => {
    e.stopPropagation();
    openColorPalette(e.currentTarget, draftPosSlCol, (rgba) => {
      draftPosSlCol = rgba;
      e.currentTarget.dataset.rgba = rgba;
      e.currentTarget.style.background = rgba;
    });
  };

  document.querySelectorAll('#drawEditTabs .stab').forEach(tab => { tab.onclick = () => switchDrawingEditTab(tab.dataset.detab); });
  document.querySelectorAll('.de-w-btn').forEach(btn => { btn.onclick = () => { document.querySelectorAll('.de-w-btn').forEach(b => b.classList.remove('on')); btn.classList.add('on'); }; });
  document.querySelectorAll('.de-d-btn').forEach(btn => { btn.onclick = () => { document.querySelectorAll('.de-d-btn').forEach(b => b.classList.remove('on')); btn.classList.add('on'); }; });

  const deDotsBtn = document.getElementById('deBottomDotsBtn');
  if (deDotsBtn) {
    deDotsBtn.style.zIndex = '205';
    deDotsBtn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); openTemplatesPopoverNear(e.currentTarget); };
  }

  function readSwatchColorValue(btnEl, fallbackVal) {
    if (!btnEl) return fallbackVal;
    const ds = (btnEl.dataset && btnEl.dataset.rgba || '').trim();
    if (ds) return ds;
    const bg = (btnEl.style && btnEl.style.background || '').trim();
    if (bg) return bg;
    return fallbackVal;
  }

  function applyFullDrawingModalNow() {
    const editModal = document.getElementById('drawingEditModal');
    if (!editModal) return;
    const p = activePane();
    const d = p?.drawings?.find(x => x.id === p.selectedDrawingId);
    if (d) {
      const beforeArr = JSON.parse(JSON.stringify(p.drawings));
      const isPos = d.type === 'long' || d.type === 'short';

      const lineBtn = document.getElementById('deLineColorBtn');
      const fillBtn = document.getElementById('deFillColorBtn');
      const textBtn = document.getElementById('deTextColorBtn');
      const tpBtn = document.getElementById('dePosTpColorBtn');
      const slBtn = document.getElementById('dePosSlColorBtn');

      const finalLineCol = readSwatchColorValue(lineBtn, draftEditLineCol);
      const finalFillCol = readSwatchColorValue(fillBtn, draftEditFillCol);
      const finalTextCol = readSwatchColorValue(textBtn, draftEditTextCol || finalLineCol);

      draftEditLineCol = finalLineCol;
      draftEditFillCol = finalFillCol;
      draftEditTextCol = finalTextCol;

      if (isPos) {
        d.tpColor = readSwatchColorValue(tpBtn, draftPosTpCol);
        d.slColor = readSwatchColorValue(slBtn, draftPosSlCol);
        d.accountSize = Number(document.getElementById('dePosAccountInp')?.value) || 1000;
        d.lotSize = Number(document.getElementById('dePosLotInp')?.value) || 1;
        d.riskPct = Number(document.getElementById('dePosRiskPctInp')?.value) || 1;
        const newEntry = parseFloat(document.getElementById('dePosEntryPxInp')?.value);
        const newTp = parseFloat(document.getElementById('dePosTpPxInp')?.value);
        const newSl = parseFloat(document.getElementById('dePosSlPxInp')?.value);
        if (isFinite(newEntry)) d.p1 = newEntry;
        if (isFinite(newTp)) d.p2 = newTp;
        if (isFinite(newSl)) d.p3 = newSl;
        d.compactStats = !!document.getElementById('dePosCompactChk')?.checked;
        d.alwaysShowStats = !!document.getElementById('dePosAlwaysStatsChk')?.checked;
        const layerSel = document.getElementById('dePosLayerSelect');
        if (layerSel) d.layerOrder = layerSel.value === 'front' ? 'front' : 'back';
        TVStore.setLastPosColors(d.tpColor, d.slColor);
      } else {
        d.color = finalLineCol;
        d.fillColor = finalFillCol;
        d.textColor = finalTextCol;
        d.fillEnabled = !!document.getElementById('deFillEnabledChk')?.checked;
        const cP1 = parseFloat(document.getElementById('deCoordP1Inp')?.value);
        const cP2 = parseFloat(document.getElementById('deCoordP2Inp')?.value);
        if (isFinite(cP1)) {
          d.p1 = cP1;
          if (d.isPriceAlert) d.alertTriggered = false;
        }
        if (isFinite(cP2) && d.p2 != null) d.p2 = cP2;
        TVStore.setLastToolColor(finalLineCol);
        TVStore.setLastToolFill(finalFillCol);
      }

      const customEmojiInp = document.getElementById('deCustomEmojiInp');
      if (customEmojiInp && customEmojiInp.value.trim()) {
        d.emojiIcon = customEmojiInp.value.trim();
      }
      const fibChecks = [...editModal.querySelectorAll('#deFibLevelsGrid input[data-fib-lvl]')];
      if (fibChecks.length) {
        d.fibLevels = fibChecks.filter(c => c.checked).map(c => Number(c.dataset.fibLvl));
      }
      const pfSel = document.getElementById('dePitchforkModeSel');
      if (pfSel) d.pitchforkMode = pfSel.value;

      const vwapSel = document.getElementById('deVwapSourceSel');
      if (vwapSel) d.vwapSource = vwapSel.value;
      const vwapBandsChk = document.getElementById('deVwapBandsChk');
      if (vwapBandsChk) d.vwapBands = !!vwapBandsChk.checked;

      const vpRowsInp = document.getElementById('deVpRowsInp');
      if (vpRowsInp) d.vpRows = Math.max(6, Math.min(40, Number(vpRowsInp.value) || 14));
      const vpPocBtn = document.getElementById('deVpPocColorBtn');
      if (vpPocBtn) d.vpPocColor = readSwatchColorValue(vpPocBtn, d.vpPocColor || '#FF9800');

      const tblRowsInp = document.getElementById('deTableRowsInp');
      if (tblRowsInp) d.tableRows = Math.max(1, Math.min(8, Number(tblRowsInp.value) || 3));
      const tblColsInp = document.getElementById('deTableColsInp');
      if (tblColsInp) d.tableCols = Math.max(1, Math.min(5, Number(tblColsInp.value) || 2));

      const imgWInp = document.getElementById('deImgWidthInp');
      if (imgWInp) {
        d.imgWidth = Math.max(40, Math.min(420, Number(imgWInp.value) || 120));
        d.imgHeight = Math.round(d.imgWidth * 0.7);
      }

      const postHandleInp = document.getElementById('dePostHandleInp');
      if (postHandleInp) d.postHandle = postHandleInp.value.trim() || '@NoxAlgo';

      const wBtn = editModal.querySelector('.de-w-btn.on');
      if (wBtn) d.width = Number(wBtn.dataset.w) || 2;
      const dBtn = editModal.querySelector('.de-d-btn.on');
      if (dBtn) d.dash = dBtn.dataset.d || 'solid';
      const fsBtn = editModal.querySelector('.de-fs-btn.on');
      const vaBtn = editModal.querySelector('.de-va-btn.on');
      const haBtn = editModal.querySelector('.de-ha-btn.on');

      d.extLeft = !!document.getElementById('deExtLeftChk')?.checked;
      d.extRight = !!document.getElementById('deExtRightChk')?.checked;
      d.midPoint = !!document.getElementById('deMidPointChk')?.checked;
      d.priceLabels = !!document.getElementById('dePriceLabelsChk')?.checked;
      d.text = (document.getElementById('deTextInp')?.value || '').trim();
      d.fontSize = fsBtn ? Number(fsBtn.dataset.fs) : 12;
      d.textBold = draftTextBold;
      d.textItalic = draftTextItalic;
      d.textVAlign = vaBtn ? vaBtn.dataset.va : 'middle';
      d.textHAlign = haBtn ? haBtn.dataset.ha : 'center';

      const visAll = !!document.getElementById('deVisAllChk')?.checked;
      d.visibleAllTfs = visAll;
      d.visibleTfs = visAll ? null : [...editModal.querySelectorAll('#deVisTfGrid input[data-vistf]:checked')].map(cb => cb.dataset.vistf);

      if (!p.isDrawingVisibleOnCurrentTf(d)) {
        p.selectedDrawingId = null;
      }

      TVHistory?.saveBefore(p, beforeArr);
      updateObjectEditBar();
      p.saveDrawings();
      p.scheduleOverlayDraw();
    }
    closeAllPopovers();
    editModal.classList.remove('open');
  }

  const okBtnEl =
    document.getElementById('applyDrawEditBtn') ||
    [...document.querySelectorAll('#drawingEditModal button')].find(b =>
      ['ok', 'apply', 'save'].includes((b.textContent || '').trim().toLowerCase())
    );
  if (okBtnEl) {
    okBtnEl.onclick = (e) => {
      if (palettePopover?.classList.contains('open') || (performance.now() - paletteClosedAt < 350)) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      applyFullDrawingModalNow();
    };
  }

  function ensureSymbolDrawingsManagerModal() {
    let modal = document.getElementById('symbolDrawingsManagerModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'symbolDrawingsManagerModal';
    modal.className = 'modal-backdrop';
    modal.style.zIndex = '9985';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:380px;width:92%;max-height:76vh;display:flex;flex-direction:column;padding:16px;border-radius:14px;background:var(--bg-card, var(--panel-bg, #131313));color:var(--text-primary, #FFFFFF);border:1px solid var(--border-color, #262626);box-shadow:0 12px 32px rgba(0,0,0,0.45);">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;padding-bottom:8px;border-bottom:1px solid var(--border-color, #262626);">
          <strong id="sdmTitle" style="font-size:15px;">Drawings</strong>
          <button type="button" class="obj-btn" id="sdmCloseBtn" style="padding:4px 9px;">✕</button>
        </div>
        <div id="sdmListBody" style="overflow-y:auto;display:flex;flex-direction:column;gap:8px;flex:1;"></div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeSdm = () => modal.classList.remove('open');
    document.getElementById('sdmCloseBtn')?.addEventListener('click', closeSdm);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeSdm(); });
    return modal;
  }

  function renderSymbolDrawingsManager() {
    const modal = ensureSymbolDrawingsManagerModal();
    const p = activePane();
    const titleEl = document.getElementById('sdmTitle');
    const bodyEl = document.getElementById('sdmListBody');
    if (!bodyEl) return;

    if (titleEl) titleEl.textContent = `${p.sym} Drawings (${p.drawings.length})`;

    if (!p.drawings.length) {
      bodyEl.innerHTML = `<div style="padding:18px;text-align:center;color:var(--text-muted);font-size:12px;">No drawings applied on ${p.sym}</div>`;
      return;
    }

    bodyEl.innerHTML = p.drawings.map((d, idx) => {
      const catItem = TVStore.drawingCatalog.find(t => t.id === d.type);
      const toolLabel = d.isPriceAlert ? '🔔 Price Alert' : (catItem ? catItem.name : String(d.type || 'Tool').toUpperCase());
      const isHidden = Boolean(d.hidden);
      return `
        <div class="modal-item" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 11px;border-radius:10px;background:var(--bg-elevated, rgba(255,255,255,0.04));border:1px solid var(--border-color, #262626);">
          <div style="min-width:0;flex:1;">
            <div style="font-weight:700;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">#${idx + 1} · ${toolLabel}${isHidden ? ' (Hidden)' : ''}</div>
            <div style="font-size:10px;color:var(--text-muted);">${p.sym}</div>
          </div>
          <div style="display:flex;align-items:center;gap:5px;flex-shrink:0;">
            <button type="button" class="obj-btn" data-sdm-edit="${d.id}" style="padding:3px 8px;font-size:11px;">Edit</button>
            <button type="button" class="obj-btn" data-sdm-hide="${d.id}" style="padding:3px 8px;font-size:11px;">${isHidden ? 'Show' : 'Hide'}</button>
            <button type="button" class="obj-btn" data-sdm-del="${d.id}" style="padding:3px 8px;font-size:11px;color:var(--bear);">Delete</button>
          </div>
        </div>
      `;
    }).join('');

    bodyEl.querySelectorAll('[data-sdm-edit]').forEach(btn => {
      btn.onclick = () => {
        const targetId = btn.dataset.sdmEdit;
        modal.classList.remove('open');
        p.selectedDrawingId = targetId;
        const targetD = p.drawings.find(x => x.id === targetId);
        if (targetD) targetD.hidden = false;
        updateObjectEditBar();
        p.scheduleOverlayDraw();
        openDrawingEditModal(targetD && (targetD.type === 'long' || targetD.type === 'short') ? 'inputs' : 'style');
      };
    });

    bodyEl.querySelectorAll('[data-sdm-hide]').forEach(btn => {
      btn.onclick = () => {
        const targetId = btn.dataset.sdmHide;
        const targetD = p.drawings.find(x => x.id === targetId);
        if (!targetD) return;
        const beforeArr = JSON.parse(JSON.stringify(p.drawings));
        targetD.hidden = !targetD.hidden;
        TVHistory?.saveBefore(p, beforeArr);
        if (targetD.hidden && p.selectedDrawingId === targetId) p.selectedDrawingId = null;
        p.saveDrawings();
        updateObjectEditBar();
        p.scheduleOverlayDraw();
        renderSymbolDrawingsManager();
      };
    });

    bodyEl.querySelectorAll('[data-sdm-del]').forEach(btn => {
      btn.onclick = () => {
        const targetId = btn.dataset.sdmDel;
        const beforeArr = [...p.drawings];
        p.drawings = p.drawings.filter(x => x.id !== targetId);
        TVHistory?.saveBefore(p, beforeArr);
        if (p.selectedDrawingId === targetId) p.selectedDrawingId = null;
        p.saveDrawings();
        updateObjectEditBar();
        p.scheduleOverlayDraw();
        renderSymbolDrawingsManager();
      };
    });
  }

  function ensureHubDrawingsAndNotificationsRow() {
    const hubDrawer = document.getElementById('slidingHubDrawer');
    if (!hubDrawer) return;

    const gridContainer =
      hubDrawer.querySelector('.hub-grid, .hub-cards-grid, .hub-actions') ||
      hubDrawer.querySelector('.tv-menu-scroll') ||
      hubDrawer;

    let rowWrap = document.getElementById('hubDrawingsNotifRow');
    if (!rowWrap) {
      rowWrap = document.createElement('div');
      rowWrap.id = 'hubDrawingsNotifRow';
      rowWrap.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%;grid-column:1 / -1;margin:4px 0;';

      const drawBtn = document.createElement('button');
      drawBtn.type = 'button';
      drawBtn.id = 'hubDrawingsManagerBtn';
      drawBtn.className = 'hub-card obj-btn';
      drawBtn.style.cssText = 'padding:10px 8px;font-size:12px;font-weight:700;width:100%;text-align:center;';
      drawBtn.textContent = 'Drawings';

      const notifBtn = document.createElement('button');
      notifBtn.type = 'button';
      notifBtn.id = 'hubNotificationsManagerBtn';
      notifBtn.className = 'hub-card obj-btn';
      notifBtn.style.cssText = 'padding:10px 8px;font-size:12px;font-weight:700;width:100%;text-align:center;';
      notifBtn.textContent = '🔔 Notifications';

      rowWrap.appendChild(drawBtn);
      rowWrap.appendChild(notifBtn);

      const syncSection = [...gridContainer.children].find(el =>
        (el.textContent || '').toUpperCase().includes('MULTI-PANE SYNC')
      );
      if (syncSection) {
        gridContainer.insertBefore(rowWrap, syncSection);
      } else {
        gridContainer.appendChild(rowWrap);
      }

      drawBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeSlidingHub();
        renderSymbolDrawingsManager();
        document.getElementById('symbolDrawingsManagerModal')?.classList.add('open');
      };

      notifBtn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeSlidingHub();
        renderNotificationsManagerModal();
      };
    }
  }

  ensureHubDrawingsAndNotificationsRow();

  const replayControlBar = document.getElementById('replayControlBar');
  const replayToggleBtn = document.getElementById('replayToggleBtn');
  const replayPlayPauseBtn = document.getElementById('replayPlayPauseBtn');

  function updateReplayBarUI() {
    const p = activePane();
    replayToggleBtn?.classList.toggle('active', !!p.replayActive);
    replayControlBar?.classList.toggle('hidden', !p.replayActive);
    document.getElementById('replayPracticeBar')?.classList.toggle('hidden', !p.replayActive || !!p.replaySelecting);
    if (p.replaySelecting) {
      if (toolPlaceStepBadge) toolPlaceStepBadge.textContent = 'Replay';
      if (toolPlaceText) toolPlaceText.textContent = 'Move line & tap candle to start';
      toolPlaceBanner?.classList.remove('hidden');
    } else if (TVStore.activeTool === 'cursor') toolPlaceBanner?.classList.add('hidden');
    if (replayPlayPauseBtn) {
      replayPlayPauseBtn.innerHTML = p.replayPlaying
        ? `<svg viewBox="0 0 24 24"><rect x="6" y="4" width="4" height="16" fill="currentColor"/><rect x="14" y="4" width="4" height="16" fill="currentColor"/></svg>`
        : `<svg viewBox="0 0 24 24"><polygon points="5 3 19 12 5 21 5 3" fill="currentColor"/></svg>`;
    }
  }

  function startReplaySelection() {
    const p = activePane();
    if (!p.fullBars.length) { showToast('Chart candles loading...'); return; }
    closeAllPopovers(); closeSlidingHub(); setActiveTool('cursor');
    p.selectedDrawingId = null; updateObjectEditBar(); p.enterReplaySelectMode(); updateReplayBarUI();
  }

  function exitReplayUI() { const p = activePane(); p.exitReplayMode(); updateReplayBarUI(); }

  replayToggleBtn?.addEventListener('click', () => { const p = activePane(); if (p.replayActive) exitReplayUI(); else startReplaySelection(); });
  document.getElementById('hubReplayBtn')?.addEventListener('click', startReplaySelection);
  document.getElementById('replayJumpBtn')?.addEventListener('click', () => { activePane().enterReplaySelectMode(); updateReplayBarUI(); });
  replayPlayPauseBtn?.addEventListener('click', () => activePane().toggleReplayPlay());
  document.getElementById('replayStepBtn')?.addEventListener('click', () => activePane().stepReplayForward());
  document.getElementById('replaySpeedBtn')?.addEventListener('click', (e) => { e.currentTarget.textContent = activePane().cycleReplaySpeed(); });
  document.getElementById('replayExitBtn')?.addEventListener('click', () => { exitReplayUI(); showToast('Bar Replay exited'); });

  const inlineWheelHud = document.getElementById('inlineWheelHud');
  const inlineWheelTrack = document.getElementById('inlineWheelTrack');
  const QUICK_TFS = ['60', '180', '300', '900', '1800', '3600', '7200', '14400', '43200', '86400', '604800', '2592000'];

  let activeSpinnerMode = null, spinnerItems = [], spinnerFloatIdx = 0, spinnerVelocity = 0, spinnerRaf = null, spinnerHideTimer = null, lastHapticSlot = -1;

  function getWheelSymbolsList() {
    return (Array.isArray(TVStore.watchlist) && TVStore.watchlist.length) ? [...TVStore.watchlist] : ['XAUUSD', 'EURUSD', 'BTCUSD'];
  }

  function updateMiniWheelLabels(previewSym = null, previewTf = null) {
    const p = activePane(), syms = getWheelSymbolsList(), targetSym = previewSym || p.sym;
    const sIdx = Math.max(0, syms.indexOf(targetSym));
    const symPrev = syms[(sIdx - 1 + syms.length) % syms.length] || '', symNext = syms[(sIdx + 1) % syms.length] || '';
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('mwSymPrev', symPrev); setT('mwSymCurr', targetSym); setT('mwSymNext', symNext);
    const targetTf = String(previewTf || p.tf), tIdx = Math.max(0, QUICK_TFS.indexOf(targetTf));
    const tfPrev = TVStore.getTfLabel(QUICK_TFS[(tIdx - 1 + QUICK_TFS.length) % QUICK_TFS.length]);
    const tfCurr = TVStore.getTfLabel(targetTf);
    const tfNext = TVStore.getTfLabel(QUICK_TFS[(tIdx + 1) % QUICK_TFS.length]);
    setT('mwTfPrev', tfPrev); setT('mwTfCurr', tfCurr); setT('mwTfNext', tfNext);
    updateFullscreenWheelLabels(symPrev, targetSym, symNext, tfPrev, tfCurr, tfNext);
  }

  function renderInlineSpinnerHUD() {
    if (!spinnerItems.length || !inlineWheelHud || !inlineWheelTrack) return;
    const count = spinnerItems.length, centerIdx = Math.round(spinnerFloatIdx);
    const wrappedCenter = ((centerIdx % count) + count) % count, centerItem = spinnerItems[wrappedCenter];
    if (centerIdx !== lastHapticSlot) {
      lastHapticSlot = centerIdx;
      hapticTick(15);
      if (centerItem) {
        if (activeSpinnerMode === 'symbol') updateMiniWheelLabels(centerItem.value, null);
        else if (activeSpinnerMode === 'tf') updateMiniWheelLabels(null, centerItem.value);
      }
    }
    let html = '';
    for (let offset = -2; offset <= 2; offset++) {
      const virtualIdx = centerIdx + offset, wrappedIdx = ((virtualIdx % count) + count) % count;
      const item = spinnerItems[wrappedIdx], delta = virtualIdx - spinnerFloatIdx;
      const angleDeg = delta * -28, translateY = Math.sin((delta * 28 * Math.PI) / 180) * 66;
      const scale = Math.max(0.76, 1 - Math.abs(delta) * 0.09), opacity = Math.max(0.18, 1 - Math.abs(delta) * 0.34);
      html += `<div class="iwh-item ${Math.abs(delta) < 0.45 ? 'center' : ''}" style="transform: translateY(${translateY.toFixed(1)}px) rotateX(${angleDeg.toFixed(1)}deg) scale(${scale.toFixed(2)}); opacity:${opacity.toFixed(2)};">${item.badge ? `<span class="sym-badge-dot" style="background:${item.badgeCol};width:15px;height:15px;font-size:8px;">${item.badge}</span>` : ''}<span>${item.label}</span></div>`;
    }
    inlineWheelTrack.innerHTML = html;
  }

  function commitInlineSpinnerSelection() {
    const count = spinnerItems.length; if (!count) return;
    const picked = spinnerItems[((Math.round(spinnerFloatIdx) % count) + count) % count]; if (!picked) return;
    hapticTick(18);
    if (activeSpinnerMode === 'symbol' && activePane().sym !== picked.value) switchSymbol(picked.value);
    else if (activeSpinnerMode === 'tf' && String(activePane().tf) !== String(picked.value)) switchTimeframe(picked.value);
    if (spinnerHideTimer) clearTimeout(spinnerHideTimer);
    spinnerHideTimer = setTimeout(() => inlineWheelHud?.classList.remove('open'), 380);
  }

  function runInlineSpinnerMomentum(isDraggingNow) {
    if (spinnerRaf) cancelAnimationFrame(spinnerRaf);
    const step = () => {
      if (isDraggingNow()) return;
      if (Math.abs(spinnerVelocity) > 0.015) {
        spinnerFloatIdx += spinnerVelocity; spinnerVelocity *= 0.91;
        renderInlineSpinnerHUD(); spinnerRaf = requestAnimationFrame(step);
      } else {
        const target = Math.round(spinnerFloatIdx), diff = target - spinnerFloatIdx;
        if (Math.abs(diff) > 0.01) { spinnerFloatIdx += diff * 0.3; renderInlineSpinnerHUD(); spinnerRaf = requestAnimationFrame(step); }
        else { spinnerFloatIdx = target; spinnerVelocity = 0; renderInlineSpinnerHUD(); commitInlineSpinnerSelection(); }
      }
    };
    spinnerRaf = requestAnimationFrame(step);
  }

  function bindDirectTouchSpinner(slotElId, mode, hudLeftPx = 8, hudTopPx = null, hudRightPx = null) {
    const slotEl = document.getElementById(slotElId);
    if (!slotEl || !inlineWheelHud) return;
    let dragging = false, lastY = 0, lastTime = 0, totalDragDist = 0, handledByTouch = false;

    const prepareSpinner = () => {
      if (spinnerRaf) cancelAnimationFrame(spinnerRaf);
      if (spinnerHideTimer) clearTimeout(spinnerHideTimer);
      activeSpinnerMode = mode; spinnerVelocity = 0;
      if (mode === 'symbol') {
        spinnerItems = getWheelSymbolsList().map(s => { const m = TVStore.getSymMeta(s); return { value: s, label: s, badge: m.badge, badgeCol: m.badgeCol }; });
        spinnerFloatIdx = Math.max(0, spinnerItems.findIndex(x => x.value === activePane().sym));
      } else {
        spinnerItems = QUICK_TFS.map(sec => ({ value: sec, label: TVStore.getTfLabel(sec) }));
        spinnerFloatIdx = Math.max(0, spinnerItems.findIndex(x => x.value === String(activePane().tf)));
      }
      if (hudTopPx !== null) {
        inlineWheelHud.style.top = hudTopPx + 'px'; inlineWheelHud.style.bottom = 'auto';
        inlineWheelHud.style.left = 'auto'; inlineWheelHud.style.right = (hudRightPx != null ? hudRightPx : 12) + 'px';
      } else {
        inlineWheelHud.style.top = 'auto'; inlineWheelHud.style.right = 'auto';
        inlineWheelHud.style.bottom = '54px'; inlineWheelHud.style.left = hudLeftPx + 'px';
      }
      lastHapticSlot = Math.round(spinnerFloatIdx);
      hapticTick(14);
      renderInlineSpinnerHUD(); inlineWheelHud.classList.add('open');
    };

    slotEl.addEventListener('touchstart', (e) => {
      e.stopPropagation(); handledByTouch = true; dragging = true; totalDragDist = 0;
      lastY = e.touches[0].clientY; lastTime = performance.now(); prepareSpinner();
    }, { passive: true });
    slotEl.addEventListener('touchmove', (e) => {
      e.preventDefault(); e.stopPropagation(); if (!dragging) return;
      const now = performance.now(), y = e.touches[0].clientY, dy = y - lastY, dt = Math.max(8, now - lastTime);
      totalDragDist += Math.abs(dy);
      const deltaItems = -dy / 18;
      spinnerFloatIdx += deltaItems; spinnerVelocity = (deltaItems / dt) * 16;
      lastY = y; lastTime = now; renderInlineSpinnerHUD();
    }, { passive: false });
    slotEl.addEventListener('touchend', (e) => {
      e.stopPropagation(); dragging = false;
      if (totalDragDist < 6) { spinnerVelocity = 0; spinnerFloatIdx = Math.round(spinnerFloatIdx) + 1; renderInlineSpinnerHUD(); commitInlineSpinnerSelection(); }
      else runInlineSpinnerMomentum(() => dragging);
      setTimeout(() => { handledByTouch = false; }, 350);
    });
    slotEl.addEventListener('click', (e) => {
      e.stopPropagation(); if (handledByTouch) return;
      prepareSpinner(); spinnerVelocity = 0; spinnerFloatIdx = Math.round(spinnerFloatIdx) + 1;
      renderInlineSpinnerHUD(); commitInlineSpinnerSelection();
    });
    slotEl.addEventListener('wheel', (e) => {
      e.preventDefault(); prepareSpinner(); spinnerVelocity = e.deltaY > 0 ? 0.5 : -0.5;
      runInlineSpinnerMomentum(() => false);
    }, { passive: false });
  }

  bindDirectTouchSpinner('cabSymWheelBtn', 'symbol', 8, null, null);
  bindDirectTouchSpinner('cabTfWheelBtn', 'tf', 82, null, null);
  bindDirectTouchSpinner('fsSymWheelBtn', 'symbol', null, 54, 96);
  bindDirectTouchSpinner('fsTfWheelBtn', 'tf', null, 54, 48);

  const slidingHubDrawer = document.getElementById('slidingHubDrawer');
  const slidingHubBackdrop = document.getElementById('slidingHubBackdrop');
  const cabMoreBtn = document.getElementById('cabMoreBtn');

  if (slidingHubBackdrop) {
    slidingHubBackdrop.style.background = 'transparent';
    slidingHubBackdrop.style.backdropFilter = 'none';
    slidingHubBackdrop.style.webkitBackdropFilter = 'none';
  }

  function openSlidingHub() {
    closeAllPopovers();
    ensureHubDrawingsAndNotificationsRow();
    if (slidingHubBackdrop) {
      slidingHubBackdrop.style.background = 'transparent';
      slidingHubBackdrop.style.backdropFilter = 'none';
      slidingHubBackdrop.style.webkitBackdropFilter = 'none';
    }
    if (slidingHubDrawer) {
      slidingHubDrawer.style.transition = '';
      slidingHubDrawer.style.transform = '';
      slidingHubDrawer.style.borderLeft = '1px solid var(--border-col)';
    }
    slidingHubBackdrop?.classList.add('open');
    slidingHubDrawer?.classList.add('open');
    cabMoreBtn?.classList.add('active');
  }
  function closeSlidingHub() {
    if (slidingHubDrawer) {
      slidingHubDrawer.style.transition = '';
      slidingHubDrawer.style.transform = '';
    }
    slidingHubBackdrop?.classList.remove('open');
    slidingHubDrawer?.classList.remove('open');
    cabMoreBtn?.classList.remove('active');
  }

  if (slidingHubDrawer && slidingHubDrawer.dataset.slideCloseBound !== '1') {
    slidingHubDrawer.dataset.slideCloseBound = '1';
    let drawerStartX = 0;
    let drawerStartY = 0;
    let drawerCurDx = 0;
    let drawerLastDx = 0;
    let drawerLastTime = 0;
    let drawerVelX = 0;
    let drawerSwiping = false;
    let drawerLockedVertical = false;

    slidingHubDrawer.addEventListener('touchstart', (e) => {
      if (!e.touches[0] || !slidingHubDrawer.classList.contains('open')) return;
      drawerStartX = e.touches[0].clientX;
      drawerStartY = e.touches[0].clientY;
      drawerCurDx = 0;
      drawerLastDx = 0;
      drawerVelX = 0;
      drawerLastTime = performance.now();
      drawerSwiping = false;
      drawerLockedVertical = false;
    }, { passive: true });

    slidingHubDrawer.addEventListener('touchmove', (e) => {
      if (!e.touches[0] || drawerLockedVertical) return;
      const dx = e.touches[0].clientX - drawerStartX;
      const dy = e.touches[0].clientY - drawerStartY;

      if (!drawerSwiping) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) {
          drawerLockedVertical = true;
          return;
        }
        if (dx > 8 && Math.abs(dx) > Math.abs(dy)) {
          drawerSwiping = true;
          slidingHubDrawer.style.transition = 'none';
        }
      }

      if (drawerSwiping) {
        if (e.cancelable) e.preventDefault();
        const now = performance.now();
        const dt = Math.max(8, now - drawerLastTime);
        drawerCurDx = Math.max(0, dx);
        drawerVelX = (drawerCurDx - drawerLastDx) / dt;
        drawerLastDx = drawerCurDx;
        drawerLastTime = now;
        slidingHubDrawer.style.transform = `translateX(${drawerCurDx}px)`;
      }
    }, { passive: false });

    const finishDrawerSwipe = () => {
      if (!drawerSwiping) {
        slidingHubDrawer.style.transition = '';
        return;
      }
      drawerSwiping = false;
      slidingHubDrawer.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
      if (drawerCurDx > 55 || drawerVelX > 0.45) {
        slidingHubDrawer.style.transform = 'translateX(102%)';
        setTimeout(() => {
          closeSlidingHub();
        }, 260);
      } else {
        slidingHubDrawer.style.transform = 'translateX(0px)';
        setTimeout(() => {
          if (slidingHubDrawer.classList.contains('open')) slidingHubDrawer.style.transform = '';
        }, 280);
      }
      drawerCurDx = 0;
    };

    slidingHubDrawer.addEventListener('touchend', finishDrawerSwipe);
    slidingHubDrawer.addEventListener('touchcancel', finishDrawerSwipe);
  }

  if (cabMoreBtn) cabMoreBtn.onclick = (e) => { e.stopPropagation(); if (slidingHubDrawer?.classList.contains('open')) closeSlidingHub(); else openSlidingHub(); };
  const closeHubBtn = document.getElementById('closeSlidingHubBtn');
  if (closeHubBtn) closeHubBtn.onclick = closeSlidingHub;
  if (slidingHubBackdrop) slidingHubBackdrop.onclick = closeSlidingHub;

  function setGridLayout(gridType) {
    TVStore.layoutGrid = gridType;
    const wrap = document.getElementById('panesWrap');
    if (wrap) {
      wrap.className = 'panes-wrap grid-' + gridType;
      wrap.style.display = 'grid';
      if (gridType === '1x1') {
        wrap.style.gridTemplateColumns = '1fr';
        wrap.style.gridTemplateRows = '1fr';
      } else if (gridType === '1x2') {
        wrap.style.gridTemplateColumns = '1fr 1fr';
        wrap.style.gridTemplateRows = '1fr';
      } else if (gridType === '2x1') {
        wrap.style.gridTemplateColumns = '1fr';
        wrap.style.gridTemplateRows = '1fr 1fr';
      } else if (gridType === '2x2') {
        wrap.style.gridTemplateColumns = '1fr 1fr';
        wrap.style.gridTemplateRows = '1fr 1fr';
      }
    }

    document.querySelectorAll('#slidingHubDrawer .hub-card[data-grid]').forEach(b => {
      b.classList.toggle('active', b.dataset.grid === gridType);
    });

    const visibleCount = gridType === '1x1' ? 1 : (gridType === '2x2' ? 4 : 2);
    panes.forEach((p, idx) => {
      const show = idx < visibleCount;
      p.el.classList.toggle('hidden', !show);
      p.el.style.display = show ? 'block' : 'none';
      p.el.style.position = 'relative';
      p.el.style.width = '100%';
      p.el.style.height = '100%';
      p.el.style.minWidth = '0';
      p.el.style.minHeight = '0';
      if (show) {
        p.applyChartThemeAndGrid();
        if (!p.bars.length) {
          p.startFeed(true).then(() => {
            p.resize(true);
            p.chart?.timeScale()?.fitContent();
          });
        }
      }
    });

    if (TVStore.selectedPaneIdx >= visibleCount) selectPane(0, false);
    persistWorkspaceNow();
    setTimeout(() => {
      panes.forEach((p, idx) => {
        if (idx < visibleCount) {
          p.resize(true);
          p.scheduleOverlayDraw();
        }
      });
    }, 60);
  }

  document.querySelectorAll('#slidingHubDrawer .hub-card[data-grid]').forEach(btn => {
    btn.onclick = () => { setGridLayout(btn.dataset.grid); closeSlidingHub(); showToast(`Layout: ${btn.dataset.grid}`); };
  });

  const hubTemplatesBtn = document.getElementById('hubTemplatesBtn');
  if (hubTemplatesBtn) hubTemplatesBtn.onclick = () => { closeSlidingHub(); renderSavedLayouts(); document.getElementById('layoutModal')?.classList.add('open'); };
  const hubCsvBtn = document.getElementById('hubCsvBtn');
  if (hubCsvBtn) hubCsvBtn.onclick = () => { closeSlidingHub(); exportPaneToCSV(activePane()); showToast('Exported CSV'); };
  const hubClearDrawingsBtn = document.getElementById('hubClearDrawingsBtn');
  if (hubClearDrawingsBtn) {
    hubClearDrawingsBtn.onclick = () => {
      closeSlidingHub(); const p = activePane();
      const beforeArr = [...p.drawings];
      p.drawings = [];
      TVHistory?.saveBefore(p, beforeArr);
      p.selectedDrawingId = null;
      p.saveDrawings(); updateObjectEditBar(); p.scheduleOverlayDraw(); showToast('Drawings cleared');
    };
  }

  const syncSymChk = document.getElementById('syncSymbolChk');
  if (syncSymChk) syncSymChk.onchange = (e) => { TVStore.syncSymbol = e.target.checked; if (TVStore.syncSymbol) switchSymbol(activePane().sym); };
  const syncTfChk = document.getElementById('syncTfChk');
  if (syncTfChk) syncTfChk.onchange = (e) => { TVStore.syncTf = e.target.checked; if (TVStore.syncTf) switchTimeframe(activePane().tf); };

  function renderChartTypeSheet() {
    const grid = document.getElementById('chartTypeGrid'); if (!grid) return;
    const curStyle = activePane().chartStyle;
    grid.innerHTML = `<div class="chart-type-grid">` + TVStore.chartTypesCatalog.map(ct => `<button type="button" class="tool-card ${ct.id === curStyle ? 'active' : ''}" data-pick-ctype="${ct.id}">${ct.svg}<span>${ct.name}</span></button>`).join('') + `</div>`;
    grid.querySelectorAll('[data-pick-ctype]').forEach(btn => {
      btn.onclick = () => { const p = activePane(); p.chartStyle = btn.dataset.pickCtype; p.applySeriesStyle(); persistWorkspaceNow(); document.getElementById('chartTypeSheet')?.classList.remove('open'); };
    });
  }

  const cabChartTypeBtn = document.getElementById('cabChartTypeBtn');
  if (cabChartTypeBtn) {
    cabChartTypeBtn.onclick = () => {
      closeAllPopovers();
      clearBackdropShade(document.getElementById('chartTypeSheet'));
      renderChartTypeSheet();
      document.getElementById('chartTypeSheet')?.classList.add('open');
    };
  }

  function selectPane(idx, notifyUser = false) {
    if (idx < 0 || idx >= panes.length) return;
    TVStore.selectedPaneIdx = idx;
    panes.forEach((p, i) => p.el.classList.toggle('selected', i === idx));
    const p = activePane(), meta = TVStore.getSymMeta(p.sym);
    const dotEl = document.getElementById('topSymDot'), descEl = document.getElementById('topSymDesc');
    if (dotEl) { dotEl.textContent = meta.badge; dotEl.style.background = meta.badgeCol; }
    if (descEl) descEl.textContent = `${meta.desc} · ${meta.tvSym.split(':')[0]}`;
    updateMiniWheelLabels(); updateObjectEditBar(); updateReplayBarUI(); persistWorkspaceNow();
    if (notifyUser) showToast(`Chart #${idx + 1} (${p.sym})`);
  }

  function switchSymbol(sym) {
    const cleanSym = String(sym || '').trim().toUpperCase(); if (!cleanSym) return;
    const targets = TVStore.syncSymbol ? panes.filter(p => !p.el.classList.contains('hidden')) : [activePane()];
    targets.forEach(p => { p.sym = cleanSym; p.startFeed(false); });
    selectPane(TVStore.selectedPaneIdx, false);
  }

  function switchTimeframe(tfSec) {
    const tfStr = String(tfSec);
    const targets = TVStore.syncTf ? panes.filter(p => !p.el.classList.contains('hidden')) : [activePane()];
    targets.forEach(p => {
      p.tf = tfStr;
      if (p.selectedDrawingId) {
        const selD = p.drawings.find(x => x.id === p.selectedDrawingId);
        if (selD && !p.isDrawingVisibleOnCurrentTf(selD)) {
          p.selectedDrawingId = null;
        }
      }
      p.startFeed(true);
    });
    updateObjectEditBar();
    updateMiniWheelLabels();
    persistWorkspaceNow();
  }

  const topSymBtn = document.getElementById('topSymTitleBtn');
  if (topSymBtn) topSymBtn.onclick = () => openSymbolModal('switch');

  const quickTradeFloat = document.getElementById('quickTradeFloat');
  const toggleQtBtn = document.getElementById('toggleQuickTradeBtn');
  if (toggleQtBtn && quickTradeFloat) toggleQtBtn.onclick = (e) => { const shown = quickTradeFloat.classList.toggle('show'); e.currentTarget.classList.toggle('active', shown); };
  const closeQtBtn = document.getElementById('closeQuickTradeBtn');
  if (closeQtBtn && quickTradeFloat) closeQtBtn.onclick = () => { quickTradeFloat.classList.remove('show'); document.getElementById('toggleQuickTradeBtn')?.classList.remove('active'); };

  async function placeQuickMT5Order(side) {
    const p = activePane();
    const px = p.lastBid != null ? p.lastBid : (TVStore.quotes[p.sym]?.last || 0);
    const lot = Math.max(0.01, Number(document.getElementById('qtFloatLotInp')?.value) || 0.01);
    if (!TVStore.mt5.connected && window.NoxPaperTrade) {
      const res = await window.NoxPaperTrade.placeOrder({ symbol: p.sym, side, orderType: 'MARKET', lot, entry: px, drawBox: false });
      if (res?.ok) { renderTradingView(); updateMT5StatusBadges(); }
      else showToast(res?.error || 'Paper order failed');
      return;
    }
    try { await MT5Engine.placeOrder(p.sym, side, 'MARKET', lot, px, null, null); renderTradingView(); updateMT5StatusBadges(); showToast(`MT5 ${side} ${lot} ${p.sym}`); }
    catch (err) { showToast(err.message); switchBottomNav('trading'); }
  }
  const qtBuyBtn = document.getElementById('qtFloatBuyBtn');
  if (qtBuyBtn) qtBuyBtn.onclick = () => runWithPreTradeSmcChecklist('BUY', () => placeQuickMT5Order('BUY'));
  const qtSellBtn = document.getElementById('qtFloatSellBtn');
  if (qtSellBtn) qtSellBtn.onclick = () => runWithPreTradeSmcChecklist('SELL', () => placeQuickMT5Order('SELL'));

  const cabIndBtn = document.getElementById('cabIndicatorsBtn');
  if (cabIndBtn) cabIndBtn.onclick = () => openIndicatorsModal();

  function switchBottomNav(viewName, skipSave = false) {
    if (viewName === 'about') ensureAboutPageView();
    if (viewName === 'settings') ensureCandleColorSettingsUI();
    if (viewName === 'menu') ensureTwelveDataApiKeyMenuUI();
    document.querySelectorAll('.bnav-btn').forEach(b => {
      const isMenuTab = b.dataset.nav === 'menu' && (viewName === 'menu' || viewName === 'settings' || viewName === 'theme-picker' || viewName === 'about');
      b.classList.toggle('active', b.dataset.nav === viewName || isMenuTab);
    });
    document.querySelectorAll('.main-view').forEach(v => v.classList.toggle('active', v.id === 'view-' + viewName));
    toggleExternalNavBarForAbout(viewName === 'about');
    if (!skipSave) persistWorkspaceNow(viewName);
    if (viewName === 'chart') {
      setTimeout(() => {
        clampMovableWidgetsInBounds();
        panes.forEach(p => { if (!p.el.classList.contains('hidden')) { p.resize(true); if (!p.bars.length) p.startFeed(true).then(() => p.chart?.timeScale()?.fitContent()); } });
      }, 40);
    } else if (viewName === 'watchlist') { DataFeed.refreshAllWatchlistQuotes().then(() => renderWatchlist()); renderWatchlist(); }
    else if (viewName === 'trading') renderTradingView();
    else if (viewName === 'menu' || viewName === 'settings' || viewName === 'theme-picker' || viewName === 'about') updateSyncStatusUI(TVStore.currentUser?.isGuest ? 'GUEST' : 'BASIC');
  }

  document.querySelectorAll('.bnav-btn').forEach(btn => { btn.onclick = () => switchBottomNav(btn.dataset.nav); });

  function ensureWatchlistManagerUI() {
    const wlView = document.getElementById('view-watchlist');
    if (!wlView) return;

    let bar = document.getElementById('multiWatchlistSwitcherBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'multiWatchlistSwitcherBar';
      const listContainer = document.getElementById('watchlistContainer');
      if (listContainer && listContainer.parentNode) {
        listContainer.parentNode.insertBefore(bar, listContainer);
      } else {
        wlView.prepend(bar);
      }
    }

    bar.style.cssText = 'display:flex;flex-direction:column;gap:8px;padding:10px 12px;border-bottom:1px solid var(--border-color, #262626);position:relative;z-index:2;background:inherit;';

    const activeObj = getActiveWatchlistObj();
    bar.innerHTML = `
      <div style="display:flex;align-items:center;gap:6px;overflow-x:auto;padding-bottom:2px;">
        ${wlState.lists.map(item => {
          const isCur = item.id === activeObj.id;
          return `<button type="button" class="obj-btn ${isCur ? 'on' : ''}" data-pick-wl="${item.id}" style="white-space:nowrap;padding:5px 10px;">${item.name}</button>`;
        }).join('')}
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <button type="button" class="obj-btn" id="wlOpenCreateModalBtn" style="padding:5px 10px;">+ New Watchlist</button>
        <button type="button" class="obj-btn" id="wlRenameCurrentBtn" style="padding:5px 10px;">Rename</button>
        <button type="button" class="obj-btn" id="wlRemoveCurrentBtn" style="padding:5px 10px;color:var(--bear);">Remove</button>
      </div>
    `;

    const wlCont = document.getElementById('watchlistContainer');
    if (wlCont) {
      wlCont.style.position = 'relative';
      wlCont.style.zIndex = '1';
      wlCont.style.marginTop = '4px';
    }

    bar.querySelectorAll('[data-pick-wl]').forEach(btn => {
      btn.onclick = () => {
        wlState.activeId = btn.dataset.pickWl;
        syncActiveWatchlistToStore();
        renderWatchlist();
        updateMiniWheelLabels();
        updateMT5StatusBadges();
        showToast(`Switched to "${getActiveWatchlistObj().name}"`);
      };
    });

    document.getElementById('wlOpenCreateModalBtn')?.addEventListener('click', () => openWatchlistEditorModal('create'));
    document.getElementById('wlRenameCurrentBtn')?.addEventListener('click', () => openWatchlistEditorModal('rename'));
    document.getElementById('wlRemoveCurrentBtn')?.addEventListener('click', () => {
      if (wlState.lists.length <= 1) {
        showToast('At least one watchlist must stay');
        return;
      }
      const target = getActiveWatchlistObj();
      wlState.lists = wlState.lists.filter(l => l.id !== target.id);
      wlState.activeId = wlState.lists[0].id;
      syncActiveWatchlistToStore();
      renderWatchlist();
      updateMiniWheelLabels();
      updateMT5StatusBadges();
      showToast(`Removed "${target.name}"`);
    });
  }

  let wlEditorMode = 'create';

  function ensureWatchlistEditorModal() {
    let modal = document.getElementById('multiWatchlistModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'multiWatchlistModal';
    modal.className = 'modal-backdrop';
    modal.style.zIndex = '9985';
    modal.innerHTML = `
      <div class="modal-card" style="max-width:340px;width:92%;padding:16px;border-radius:14px;background:var(--bg-card);color:var(--text-primary);border:1px solid var(--border-col);">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <strong id="mwlModalTitle" style="font-size:15px;">New Watchlist</strong>
          <button type="button" class="obj-btn" id="mwlCloseBtn">✕</button>
        </div>
        <input type="text" id="mwlNameInput" class="mt5-input-full" placeholder="Enter watchlist name" style="width:100%;margin-bottom:12px;" />
        <div style="display:flex;justify-content:flex-end;gap:8px;">
          <button type="button" class="obj-btn" id="mwlCancelBtn">Cancel</button>
          <button type="button" class="auth-primary-btn" id="mwlConfirmBtn" style="padding:7px 14px;width:auto;background:#000000;color:#FFFFFF;border:1px solid #262626;">Save</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const closeModal = () => modal.classList.remove('open');
    document.getElementById('mwlCloseBtn')?.addEventListener('click', closeModal);
    document.getElementById('mwlCancelBtn')?.addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

    document.getElementById('mwlConfirmBtn')?.addEventListener('click', () => {
      const inp = document.getElementById('mwlNameInput');
      const cleanName = (inp?.value || '').trim();
      if (!cleanName) {
        showToast('Enter a watchlist name');
        return;
      }

      if (wlEditorMode === 'create') {
        const newId = 'wl_' + Date.now();
        wlState.lists.push({
          id: newId,
          name: cleanName,
          symbols: ['XAUUSD', 'EURUSD', 'BTCUSD']
        });
        wlState.activeId = newId;
        syncActiveWatchlistToStore();
        renderWatchlist();
        updateMiniWheelLabels();
        updateMT5StatusBadges();
        closeModal();
        showToast(`Created "${cleanName}"`);
      } else if (wlEditorMode === 'rename') {
        const cur = getActiveWatchlistObj();
        cur.name = cleanName;
        syncActiveWatchlistToStore();
        renderWatchlist();
        closeModal();
        showToast(`Renamed to "${cleanName}"`);
      }
    });

    return modal;
  }

  function openWatchlistEditorModal(mode = 'create') {
    wlEditorMode = mode;
    const modal = ensureWatchlistEditorModal();
    const titleEl = document.getElementById('mwlModalTitle');
    const inp = document.getElementById('mwlNameInput');
    if (mode === 'create') {
      if (titleEl) titleEl.textContent = 'New Watchlist';
      if (inp) inp.value = '';
    } else {
      const cur = getActiveWatchlistObj();
      if (titleEl) titleEl.textContent = 'Rename Watchlist';
      if (inp) inp.value = cur.name || '';
    }
    modal.classList.add('open');
    setTimeout(() => inp?.focus(), 40);
  }

  function renderWatchlist() {
    ensureWatchlistManagerUI();
    const container = document.getElementById('watchlistContainer'); if (!container) return;
    const activeObj = getActiveWatchlistObj();
    TVStore.watchlist = [...activeObj.symbols];

    const hEl = document.querySelector('.tv-wl-heading');
    if (hEl) hEl.textContent = activeObj.name;

    const curSym = activePane().sym;
    const rowsHtml = TVStore.watchlist.map(s => {
      const m = TVStore.getSymMeta(s), q = TVStore.quotes[m.sym];
      const lastPx = q?.last ? q.last.toFixed(m.prec) : '--';
      const chg = q ? (q.last - q.open) : 0, pct = (q && q.open) ? ((chg / q.open) * 100) : 0;
      const isPos = chg >= 0, col = isPos ? 'var(--bull)' : 'var(--bear)';
      return `
        <div class="tv-swipe-row-wrap" data-wrap-sym="${m.sym}">
          <div class="tv-swipe-del-bg" data-swipe-del="${m.sym}" title="Delete Symbol">🗑</div>
          <div class="tv-wl-item ${m.sym === curSym ? 'active' : ''}" data-wl-sym="${m.sym}">
            <div class="tv-wl-left">
              <span class="tv-wl-circle" style="background:${m.badgeCol};">${m.badge}</span>
              <div style="min-width:0;"><div class="tv-wl-sym">${m.sym} <span style="color:var(--text-muted);font-size:11px;">●</span></div><div class="tv-wl-sub">${m.desc}</div></div>
            </div>
            <div class="tv-wl-right num">
              <div class="tv-wl-px">${lastPx}</div>
              <div class="tv-wl-chg" style="color:${col};">${q ? `${isPos ? '+' : ''}${chg.toFixed(m.prec)} ${isPos ? '+' : ''}${pct.toFixed(2)}%` : '--'}</div>
            </div>
          </div>
        </div>`;
    }).join('');
    container.innerHTML = rowsHtml + `<div class="tv-wl-add-center-wrap"><button type="button" class="tv-wl-add-center-btn" id="wlAddCenterBtn">+ Add Symbol</button></div>`;
    document.getElementById('wlAddCenterBtn')?.addEventListener('click', () => openSymbolModal('watchlist'));
    container.querySelectorAll('.tv-wl-item').forEach(item => {
      const sym = item.dataset.wlSym;
      let startX = 0, currentX = 0, isSwiping = false, didSwipe = false;
      item.addEventListener('touchstart', (e) => { if (!e.touches[0]) return; startX = e.touches[0].clientX; currentX = startX; isSwiping = true; didSwipe = false; }, { passive: true });
      item.addEventListener('touchmove', (e) => { if (!isSwiping || !e.touches[0]) return; currentX = e.touches[0].clientX; const dx = currentX - startX; if (Math.abs(dx) > 10) didSwipe = true; if (dx < -28) item.classList.add('swiped'); else if (dx > 20) item.classList.remove('swiped'); }, { passive: true });
      item.addEventListener('touchend', () => { isSwiping = false; });
      item.onclick = () => { if (didSwipe) { didSwipe = false; return; } if (item.classList.contains('swiped')) { item.classList.remove('swiped'); return; } switchSymbol(sym); switchBottomNav('chart'); };
    });
    container.querySelectorAll('[data-swipe-del]').forEach(delBtn => {
      delBtn.onclick = (e) => {
        e.stopPropagation();
        const targetSym = delBtn.dataset.swipeDel;
        const curWl = getActiveWatchlistObj();
        curWl.symbols = curWl.symbols.filter(x => x !== targetSym);
        syncActiveWatchlistToStore();
        renderWatchlist(); updateMiniWheelLabels(); updateMT5StatusBadges(); showToast(`${targetSym} removed`);
      };
    });
  }

  const wlAddListBtn = document.getElementById('wlAddListBtn');
  if (wlAddListBtn) {
    wlAddListBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      openWatchlistEditorModal('create');
    };
  }
  const wlOpenSearchBtn = document.getElementById('wlOpenSearchBtn');
  if (wlOpenSearchBtn) wlOpenSearchBtn.onclick = () => openSymbolModal('watchlist');
  const wlDrawerBtn = document.getElementById('wlDrawerBtn');
  if (wlDrawerBtn) wlDrawerBtn.onclick = () => openSymbolModal('watchlist');

  function openSymbolModal(mode = 'switch') {
    symbolModalMode = mode; activeSymCat = 'ALL';
    document.querySelectorAll('#symCatPills .sym-cat-pill').forEach(p => p.classList.toggle('active', p.dataset.symcat === 'ALL'));
    const inp = document.getElementById('symSearchInput'); if (inp) inp.value = '';
    renderSymbolModalList(''); document.getElementById('symbolModal')?.classList.add('open');
    setTimeout(() => inp?.focus(), 50);
  }

  function addSymbolToWatchlistOnly(rawSym) {
    const meta = TVStore.addCustomSymbol(rawSym, '', activeSymCat === 'ALL' ? 'Forex' : activeSymCat); if (!meta) return;
    const curWl = getActiveWatchlistObj();
    if (!curWl.symbols.includes(meta.sym)) curWl.symbols.push(meta.sym);
    syncActiveWatchlistToStore();
    renderWatchlist(); updateMiniWheelLabels(); updateMT5StatusBadges();
    renderSymbolModalList(document.getElementById('symSearchInput')?.value || ''); showToast(`${meta.sym} added`);
  }

  function openSymbolOnChartFromModal(rawSym) {
    const meta = TVStore.addCustomSymbol(rawSym, '', activeSymCat === 'ALL' ? 'Forex' : activeSymCat); if (!meta) return;
    const curWl = getActiveWatchlistObj();
    if (!curWl.symbols.includes(meta.sym)) curWl.symbols.push(meta.sym);
    syncActiveWatchlistToStore();
    document.getElementById('symbolModal')?.classList.remove('open');
    renderWatchlist(); updateMiniWheelLabels(); updateMT5StatusBadges();
    switchSymbol(meta.sym); switchBottomNav('chart');
  }

  function renderSymbolModalList(query) {
    const q = query.trim().toUpperCase(), list = document.getElementById('symModalList'); if (!list) return;
    const filtered = TVStore.getAllSymbols().filter(s => (activeSymCat === 'ALL' || s.cat.toUpperCase() === activeSymCat.toUpperCase()) && (!q || s.sym.includes(q) || s.tvSym.includes(q) || s.desc.toUpperCase().includes(q) || s.cat.toUpperCase().includes(q)));
    let html = '';
    if (q.length >= 2) {
      html += `<div class="tv-sym-row" style="background:rgba(120,123,134,0.14);"><div class="tv-sym-row-left" id="addCustomOpenRow"><span class="tv-wl-circle" style="background:#000000;">+</span><div><div class="tv-wl-sym" style="color:var(--text-primary);font-weight:700;">${q}</div><div class="tv-wl-sub">Add &amp; open on Chart</div></div></div><button type="button" class="tv-sym-add-icon" id="addCustomPlusBtn">+</button></div>`;
    }
    html += filtered.map(s => {
      const isAdded = TVStore.watchlist.includes(s.sym), exch = s.tvSym.includes(':') ? s.tvSym.split(':')[0] : 'OANDA';
      return `<div class="tv-sym-row"><div class="tv-sym-row-left" data-open-sym="${s.sym}"><span class="tv-wl-circle" style="background:${s.badgeCol};">${s.badge}</span><div style="min-width:0;"><div class="tv-wl-sym">${s.sym}</div><div class="tv-wl-sub">${s.desc}</div></div></div><div class="tv-sym-row-right"><div><div class="tv-sym-exch">${exch}</div><div class="tv-sym-type">${s.cat.toLowerCase()}</div></div><button type="button" class="tv-sym-add-icon" data-toggle-sym="${s.sym}">${isAdded ? '✓' : '+'}</button></div></div>`;
    }).join('');
    list.innerHTML = html;
    document.getElementById('addCustomOpenRow')?.addEventListener('click', () => openSymbolOnChartFromModal(q));
    document.getElementById('addCustomPlusBtn')?.addEventListener('click', () => addSymbolToWatchlistOnly(q));
    list.querySelectorAll('[data-open-sym]').forEach(row => { row.onclick = () => openSymbolOnChartFromModal(row.dataset.openSym); });
    list.querySelectorAll('[data-toggle-sym]').forEach(btn => { btn.onclick = (e) => { e.stopPropagation(); addSymbolToWatchlistOnly(btn.dataset.toggleSym); }; });
  }

  document.querySelectorAll('#symCatPills .sym-cat-pill').forEach(pill => {
    pill.onclick = () => { activeSymCat = pill.dataset.symcat; document.querySelectorAll('#symCatPills .sym-cat-pill').forEach(p => p.classList.toggle('active', p === pill)); renderSymbolModalList(document.getElementById('symSearchInput')?.value || ''); };
  });

  const symSearchInput = document.getElementById('symSearchInput');
  if (symSearchInput) {
    symSearchInput.oninput = (e) => renderSymbolModalList(e.target.value);
    symSearchInput.onkeydown = (e) => { if (e.key === 'Enter' && e.target.value.trim()) { e.preventDefault(); openSymbolOnChartFromModal(e.target.value.trim()); } };
  }

  const INDICATOR_ICONS_SVG = {
    sessions: `<svg viewBox="0 0 24 24"><rect x="3" y="5" width="5" height="14" rx="1"/><rect x="9.5" y="4" width="5" height="16" rx="1"/><rect x="16" y="6" width="5" height="12" rx="1"/></svg>`,
    killzones: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><polyline points="12 7 12 12 15.5 14"/></svg>`,
    pdhl: `<svg viewBox="0 0 24 24"><line x1="3" y1="6" x2="21" y2="6" stroke-dasharray="3 2"/><line x1="3" y1="18" x2="21" y2="18" stroke-dasharray="3 2"/><polyline points="5 14 10 9 14 13 19 8"/></svg>`,
    supertrend: `<svg viewBox="0 0 24 24"><polyline points="3 17 8 17 11 11 16 11 21 6"/></svg>`,
    ema9: `<svg viewBox="0 0 24 24"><path d="M3 16C7 12 12 9 21 5"/><circle cx="17" cy="7" r="1.5"/></svg>`,
    ichimoku: `<svg viewBox="0 0 24 24"><path d="M3 16Q12 6 21 12"/><path d="M3 19Q12 12 21 16" stroke-dasharray="2 2"/></svg>`,
    pivots: `<svg viewBox="0 0 24 24"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>`,
    donchian: `<svg viewBox="0 0 24 24"><polyline points="3 7 10 7 14 5 21 5"/><polyline points="3 17 10 17 14 19 21 19"/></svg>`,
    keltner: `<svg viewBox="0 0 24 24"><path d="M3 9Q12 5 21 8"/><path d="M3 13Q12 9 21 12"/><path d="M3 17Q12 13 21 16"/></svg>`,
    adx: `<svg viewBox="0 0 24 24"><polyline points="3 18 8 14 13 15 17 7 21 5"/><line x1="3" y1="13" x2="21" y2="13" stroke-dasharray="2 2"/></svg>`,
    stoch: `<svg viewBox="0 0 24 24"><path d="M3 16Q8 6 13 15T21 8"/><path d="M3 18Q8 10 13 17T21 11" stroke-dasharray="2 2"/></svg>`,
    ema20: `<svg viewBox="0 0 24 24"><path d="M3 17C7 15 11 10 21 6"/><circle cx="15" cy="9" r="1.5"/></svg>`,
    ema50: `<svg viewBox="0 0 24 24"><path d="M3 18C8 16 13 12 21 7"/><circle cx="13" cy="12" r="1.5"/></svg>`,
    ema200: `<svg viewBox="0 0 24 24"><path d="M3 19C9 18 15 14 21 10"/><circle cx="11" cy="16" r="1.5"/></svg>`,
    sma20: `<svg viewBox="0 0 24 24"><polyline points="3 16 9 12 15 13 21 7"/></svg>`,
    sma50: `<svg viewBox="0 0 24 24"><polyline points="3 18 10 15 16 13 21 9"/></svg>`,
    bb: `<svg viewBox="0 0 24 24"><path d="M3 7Q12 4 21 8"/><path d="M3 12Q12 10 21 13" stroke-dasharray="2 2"/><path d="M3 17Q12 16 21 18"/></svg>`,
    vwap: `<svg viewBox="0 0 24 24"><path d="M3 15L9 11L15 14L21 6"/><line x1="3" y1="19" x2="21" y2="19" stroke-dasharray="2 2"/></svg>`,
    psar: `<svg viewBox="0 0 24 24"><circle cx="5" cy="17" r="1.3"/><circle cx="10" cy="14" r="1.3"/><circle cx="15" cy="10" r="1.3"/><circle cx="20" cy="6" r="1.3"/></svg>`,
    rsi: `<svg viewBox="0 0 24 24"><line x1="3" y1="7" x2="21" y2="7" stroke-dasharray="2 2"/><polyline points="3 15 8 9 13 16 18 8 21 12"/><line x1="3" y1="17" x2="21" y2="17" stroke-dasharray="2 2"/></svg>`,
    macd: `<svg viewBox="0 0 24 24"><line x1="6" y1="12" x2="6" y2="16"/><line x1="10" y1="9" x2="10" y2="12"/><line x1="14" y1="7" x2="14" y2="12"/><path d="M3 15L10 9L16 13L21 7"/></svg>`,
    atr: `<svg viewBox="0 0 24 24"><polyline points="3 16 8 8 13 14 18 6 21 10"/></svg>`,
    vol: `<svg viewBox="0 0 24 24"><rect x="4" y="12" width="3" height="8"/><rect x="10.5" y="7" width="3" height="13"/><rect x="17" y="10" width="3" height="10"/></svg>`
  };

  function configureIndicatorSheetDefaultHeight(keepCurrentState = false) {
    const backdrop = document.getElementById('indModal');
    const sheet = backdrop?.querySelector('.tv-sheet');
    if (!sheet) return;
    clearBackdropShade(backdrop);
    if (!keepCurrentState) {
      const collapsedH = getSheetCollapsedHeightPx(sheet);
      sheet.classList.remove('expanded');
      sheet.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), height 0.28s cubic-bezier(0.22, 1, 0.36, 1)';
      sheet.style.height = `${collapsedH}px`;
      sheet.style.maxHeight = `${collapsedH}px`;
      sheet.style.transform = 'translateY(0px)';
    }
  }

  initBottomSheetDragGesture('indModal');

  const indModalListEl = document.getElementById('indModalList');
  if (indModalListEl) {
    bindHorizontalTabSwipe(indModalListEl, '#indCatPills', '.stab, .sym-cat-pill', (targetTab) => {
      activeIndCat = targetTab.dataset.indcat;
      document.querySelectorAll('#indCatPills .stab, #indCatPills .sym-cat-pill').forEach(p => p.classList.toggle('active', p === targetTab));
      renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || '');
    });
  }

  function openIndicatorsModal() {
    activeIndCat = 'ALL';
    document.querySelectorAll('#indCatPills .stab, #indCatPills .sym-cat-pill').forEach(p => {
      p.classList.toggle('active', p.dataset.indcat === 'ALL');
    });
    const inp = document.getElementById('indSearchInput');
    if (inp) inp.value = '';
    configureIndicatorSheetDefaultHeight(false);
    renderIndicatorsModalList('');
    document.getElementById('indModal')?.classList.add('open');
  }

  function applyStudiesToVisiblePanes() { panes.forEach(p => { if (!p.el.classList.contains('hidden')) p.syncIndicators(); }); }

  function renderIndicatorsModalList(query = '') {
    const q = query.trim().toLowerCase(), strip = document.getElementById('indActiveStrip'), list = document.getElementById('indModalList'); if (!list) return;
    const activeItems = TVStore.indicatorCatalog.filter(item => TVStore.indicators[item.key]?.enabled);
    if (strip) {
      strip.innerHTML = activeItems.map(item => `<button type="button" class="ind-chip-tag" data-rm-ind="${item.key}"><span>${item.name.split(' (')[0]}</span><span>✕</span></button>`).join('');
      strip.querySelectorAll('[data-rm-ind]').forEach(btn => {
        btn.onclick = (e) => { e.stopPropagation(); TVStore.indicators[btn.dataset.rmInd].enabled = false; TVStore.saveIndicators(); renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || ''); applyStudiesToVisiblePanes(); };
      });
    }
    const filtered = TVStore.indicatorCatalog.filter(item => (activeIndCat === 'ALL' || item.cat.toLowerCase() === activeIndCat.toLowerCase()) && (!q || item.name.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q) || item.cat.toLowerCase().includes(q)));

    if (!filtered.length) {
      list.innerHTML = `<div style="padding:20px;color:var(--text-muted);text-align:center;">No matching indicators.</div>`;
      return;
    }

    list.innerHTML = `<div class="draw-cards-grid">` + filtered.map(item => {
      const enabled = !!TVStore.indicators[item.key]?.enabled;
      const svgIcon = INDICATOR_ICONS_SVG[item.key] || `<svg viewBox="0 0 24 24"><polyline points="3 16 9 10 14 14 21 6"/></svg>`;
      return `
        <div class="tool-card ${enabled ? 'active' : ''}" data-toggle-ind-row="${item.key}" title="${item.name}">
          <span class="star-pin-btn ${enabled ? 'starred' : ''}" style="font-size:12px;font-weight:700;">${enabled ? '✓' : '+'}</span>
          ${svgIcon}
          <span>${item.name}</span>
        </div>`;
    }).join('') + `</div>`;

    list.querySelectorAll('[data-toggle-ind-row]').forEach(row => {
      row.onclick = () => {
        const key = row.dataset.toggleIndRow;
        TVStore.indicators[key].enabled = !TVStore.indicators[key].enabled;
        TVStore.saveIndicators();
        renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || '');
        applyStudiesToVisiblePanes();
      };
    });
  }

  document.querySelectorAll('#indCatPills .stab, #indCatPills .sym-cat-pill').forEach(pill => {
    pill.onclick = () => {
      activeIndCat = pill.dataset.indcat;
      document.querySelectorAll('#indCatPills .stab, #indCatPills .sym-cat-pill').forEach(p => p.classList.toggle('active', p === pill));
      pill.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
      renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || '');
    };
  });
  const clearIndBtn = document.getElementById('clearAllIndBtn');
  if (clearIndBtn) clearIndBtn.onclick = () => { Object.keys(TVStore.indicators).forEach(k => { TVStore.indicators[k].enabled = false; }); TVStore.saveIndicators(); renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || ''); applyStudiesToVisiblePanes(); showToast('All indicators cleared'); };
  const indSearchInput = document.getElementById('indSearchInput');
  if (indSearchInput) indSearchInput.oninput = (e) => renderIndicatorsModalList(e.target.value);

  function persistMT5FormInputs() {
    const setV = (id, k) => { const el = document.getElementById(id); if (el) TVStore.mt5[k] = el.value; };
    setV('mt5ServerInp', 'server'); setV('mt5LoginInp', 'login'); setV('mt5PassInp', 'password');
    setV('mt5TokenInp', 'metaApiToken'); setV('mt5AccIdInp', 'metaApiAccountId'); setV('mt5BridgeInp', 'bridgeUrl');
    TVStore.saveMT5();
  }

  let activeTradingSubTab = TVStore.mt5.connected ? 'mt5' : 'paper';

  function formatTradeTimestamp(ts) {
    if (!ts) return '--';
    try {
      const d = new Date(Number(ts));
      return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) + ' ' +
        d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false });
    } catch (_) { return '--'; }
  }

  function renderTradingView() {
    const body = document.getElementById('tradingViewBody'); if (!body) return;
    updateMT5StatusBadges();
    const p = activePane(), meta = TVStore.getSymMeta(p.sym);
    const curMarketPx = p.lastBid != null ? p.lastBid : (TVStore.quotes[p.sym]?.last || 0);
    const mt5 = TVStore.mt5;
    const paper = window.NoxPaperTrade ? window.NoxPaperTrade.getAccount() : { balance: 10000, equity: 10000, floatingPnL: 0, realizedPnL: 0, wins: 0, losses: 0, winRate: 0, positions: [], pending: [], closed: [] };

    const isPaperTab = activeTradingSubTab === 'paper';
    const pxLabel = curMarketPx > 0 ? curMarketPx.toFixed(meta.prec) : '--';

    const topSwitcherHtml = `
      <div class="mt5-mode-tabs" style="margin-bottom:12px;">
        <button type="button" class="mt5-mode-tab ${isPaperTab ? 'active' : ''}" data-trade-subtab="paper">Paper Trade (${paper.positions.length + paper.pending.length})</button>
        <button type="button" class="mt5-mode-tab ${!isPaperTab ? 'active' : ''}" data-trade-subtab="mt5">MT5 Live ${mt5.connected ? '●' : ''}</button>
      </div>`;

    if (isPaperTab) {
      const openRows = paper.positions.map(pos => {
        const posPrec = TVStore.getSymMeta(pos.sym).prec;
        const curPx = Number(pos.currentPrice || pos.entry || 0);
        const pnl = Number(pos.profit || 0);
        const pnlCol = pnl >= 0 ? 'var(--bull)' : 'var(--bear)';
        const slTxt = pos.sl ? Number(pos.sl).toFixed(posPrec) : '--';
        const tpTxt = pos.tp ? Number(pos.tp).toFixed(posPrec) : '--';
        return `
          <div style="padding:10px;border-bottom:1px solid var(--border-col);display:flex;flex-direction:column;gap:6px;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <div style="display:flex;align-items:center;gap:6px;">
                <strong style="font-size:13px;">${pos.sym}</strong>
                <span style="font-size:10px;font-weight:800;padding:2px 6px;border-radius:4px;background:${pos.side === 'BUY' ? 'rgba(8,153,129,0.18)' : 'rgba(242,54,69,0.18)'};color:${pos.side === 'BUY' ? 'var(--bull)' : 'var(--bear)'};">${pos.side} ${pos.lot}L</span>
                ${pos.source === 'RIYA' ? '<span style="font-size:9px;padding:1px 5px;border-radius:4px;background:rgba(56,189,248,0.15);color:#38BDF8;font-weight:700;">RIYA</span>' : ''}
              </div>
              <strong class="num" style="font-size:14px;color:${pnlCol};">${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}</strong>
            </div>
            <div class="num" style="display:flex;justify-content:space-between;font-size:11px;color:var(--text-muted);">
              <span>Entry: ${Number(pos.entry).toFixed(posPrec)} → ${curPx.toFixed(posPrec)}</span>
              <span>SL: ${slTxt} · TP: ${tpTxt}</span>
            </div>
            <div style="display:flex;gap:6px;justify-content:flex-end;">
              <button type="button" class="obj-btn" data-paper-be="${pos.id}">Breakeven</button>
              <button type="button" class="obj-btn" data-paper-close="${pos.id}" style="color:var(--bear);border-color:var(--bear);">Close Trade</button>
            </div>
          </div>`;
      }).join('');

      const pendingRows = paper.pending.map(ord => {
        const posPrec = TVStore.getSymMeta(ord.sym).prec;
        const slTxt = ord.sl ? Number(ord.sl).toFixed(posPrec) : '--';
        const tpTxt = ord.tp ? Number(ord.tp).toFixed(posPrec) : '--';
        return `
          <div style="padding:9px 10px;border-bottom:1px solid var(--border-col);display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <div style="min-width:0;">
              <div style="display:flex;align-items:center;gap:6px;">
                <strong>${ord.sym}</strong>
                <span style="font-size:10px;font-weight:700;color:${ord.side === 'BUY' ? 'var(--bull)' : 'var(--bear)'};">${ord.side} LIMIT ${ord.lot}L</span>
              </div>
              <div class="num" style="font-size:11px;color:var(--text-muted);margin-top:2px;">Entry: ${Number(ord.entry).toFixed(posPrec)} · SL: ${slTxt} · TP: ${tpTxt}</div>
            </div>
            <button type="button" class="obj-btn" data-paper-close="${ord.id}" style="color:var(--bear);">Cancel</button>
          </div>`;
      }).join('');

      const historyRows = paper.closed.map(tr => {
        const posPrec = TVStore.getSymMeta(tr.sym).prec;
        const pnl = Number(tr.profit || 0);
        const pnlCol = pnl >= 0 ? 'var(--bull)' : 'var(--bear)';
        const reason = String(tr.closeReason || 'CLOSED').replace('_', ' ');
        const tagBg = tr.closeReason === 'TP_HIT' ? 'rgba(8,153,129,0.18)' : (tr.closeReason === 'SL_HIT' ? 'rgba(242,54,69,0.18)' : 'rgba(120,123,134,0.18)');
        const tagCol = tr.closeReason === 'TP_HIT' ? 'var(--bull)' : (tr.closeReason === 'SL_HIT' ? 'var(--bear)' : 'var(--text-muted)');
        return `
          <div style="padding:10px;border-bottom:1px solid var(--border-col);display:flex;flex-direction:column;gap:4px;">
            <div style="display:flex;align-items:center;justify-content:space-between;">
              <div style="display:flex;align-items:center;gap:6px;">
                <strong style="font-size:12px;">${tr.sym}</strong>
                <span style="font-size:10px;font-weight:700;color:${tr.side === 'BUY' ? 'var(--bull)' : 'var(--bear)'};">${tr.side} ${tr.lot}L</span>
                <span style="font-size:9px;font-weight:700;padding:1px 5px;border-radius:4px;background:${tagBg};color:${tagCol};">${reason}</span>
              </div>
              <strong class="num" style="font-size:13px;color:${pnlCol};">${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}</strong>
            </div>
            <div class="num" style="display:flex;justify-content:space-between;font-size:10.5px;color:var(--text-muted);">
              <span>${Number(tr.entry).toFixed(posPrec)} → ${Number(tr.exitPrice || tr.entry).toFixed(posPrec)}</span>
              <span>${formatTradeTimestamp(tr.closedAt)}</span>
            </div>
            ${tr.lessonTag ? `<div style="font-size:10px;color:#F59E0B;">Learned: ${tr.lessonTag}</div>` : ''}
          </div>`;
      }).join('');

      body.innerHTML = `
        ${topSwitcherHtml}
        <div class="mt5-connect-box" style="flex-direction:column;gap:8px;padding:10px 12px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <div>
              <div style="font-weight:700;font-size:13px;">Riya Direct Control · Paper Trading</div>
              <div style="font-size:10px;color:var(--bull);">● Auto-Draw OFF · 100% Riya &amp; Manual Control</div>
            </div>
            <button type="button" class="obj-btn" id="resetPaperAccBtn" style="font-size:10px;">↻ Reset $10k</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="obj-btn ${window.NoxAutoEngine?.getConfig?.().autoAlerts !== false ? 'on' : ''}" id="toggleAutoAlertsBtn" style="font-size:10px;">Trade Alerts: ${window.NoxAutoEngine?.getConfig?.().autoAlerts !== false ? 'ON' : 'OFF'}</button>
          </div>
        </div>

        <div class="stat-grid num">
          <div class="stat-card"><div class="lbl">Balance</div><div class="val">$${paper.balance.toFixed(2)}</div></div>
          <div class="stat-card"><div class="lbl">Equity</div><div class="val">$${paper.equity.toFixed(2)}</div></div>
          <div class="stat-card"><div class="lbl">Floating PnL</div><div class="val" style="color:${paper.floatingPnL >= 0 ? 'var(--bull)' : 'var(--bear)'};">${paper.floatingPnL >= 0 ? '+' : ''}$${paper.floatingPnL.toFixed(2)}</div></div>
          <div class="stat-card"><div class="lbl">Realized PnL</div><div class="val" style="color:${paper.realizedPnL >= 0 ? 'var(--bull)' : 'var(--bear)'};">${paper.realizedPnL >= 0 ? '+' : ''}$${paper.realizedPnL.toFixed(2)}</div></div>
          <div class="stat-card"><div class="lbl">Win Rate</div><div class="val">${paper.winRate}% <span style="font-size:10px;color:var(--text-muted);">(${paper.wins}W/${paper.losses}L)</span></div></div>
          <div class="stat-card"><div class="lbl">Active Trades</div><div class="val">${paper.positions.length} Open · ${paper.pending.length} Limit</div></div>
        </div>

        <div class="order-ticket" style="flex-direction:column;gap:8px;">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="sec-cap">NEW PAPER ORDER · ${p.sym}</span>
            <span class="num" style="font-size:11px;font-weight:700;">Live: ${pxLabel}</span>
          </div>
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;">
            <input type="number" id="paperLotInp" class="ticket-inp num" style="width:100%;" value="0.01" step="0.01" min="0.01" placeholder="Lots" />
            <input type="number" id="paperEntryInp" class="ticket-inp num" style="width:100%;" step="any" placeholder="Entry (Limit)" />
            <input type="number" id="paperSlInp" class="ticket-inp num" style="width:100%;" step="any" placeholder="SL" />
            <input type="number" id="paperTpInp" class="ticket-inp num" style="width:100%;" step="any" placeholder="TP" />
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <button type="button" class="btn-buy" id="paperExecBuyBtn" style="padding:8px;">BUY ${pxLabel}</button>
            <button type="button" class="btn-sell" id="paperExecSellBtn" style="padding:8px;">SELL ${pxLabel}</button>
          </div>
        </div>

        <div class="settings-card" style="margin-bottom:10px;padding:10px 0;">
          <div class="sc-title" style="padding:0 12px;display:flex;justify-content:space-between;align-items:center;">
            <span>Open Positions (${paper.positions.length})</span>
            ${paper.positions.length ? '<button type="button" class="obj-btn" id="closeAllPaperBtn" style="font-size:10px;color:var(--bear);">Close All</button>' : ''}
          </div>
          ${paper.positions.length ? openRows : '<div style="color:var(--text-muted);font-size:11px;padding:6px 12px;">No open paper positions.</div>'}
        </div>

        ${paper.pending.length ? `
          <div class="settings-card" style="margin-bottom:10px;padding:10px 0;">
            <div class="sc-title" style="padding:0 12px;">Pending POI Limit Orders (${paper.pending.length})</div>
            ${pendingRows}
          </div>
        ` : ''}

        <div class="settings-card" style="padding:10px 0;margin-bottom:24px;">
          <div class="sc-title" style="padding:0 12px;display:flex;justify-content:space-between;align-items:center;">
            <span>Trade History (${paper.closed.length})</span>
            ${paper.closed.length ? '<button type="button" class="obj-btn" id="clearPaperHistoryBtn" style="font-size:10px;color:var(--text-muted);">Clear</button>' : ''}
          </div>
          ${paper.closed.length ? historyRows : '<div style="color:var(--text-muted);font-size:11px;padding:6px 12px;">No closed paper trades yet.</div>'}
        </div>`;

      body.querySelectorAll('[data-trade-subtab]').forEach(btn => {
        btn.onclick = () => { activeTradingSubTab = btn.dataset.tradeSubtab; renderTradingView(); };
      });

      const submitPaper = async (side) => {
        if (!window.NoxPaperTrade) return;
        const lot = Number(document.getElementById('paperLotInp')?.value) || 0.01;
        const entryVal = parseFloat(document.getElementById('paperEntryInp')?.value);
        const slVal = parseFloat(document.getElementById('paperSlInp')?.value);
        const tpVal = parseFloat(document.getElementById('paperTpInp')?.value);
        const isLimit = isFinite(entryVal) && entryVal > 0;
        const res = await window.NoxPaperTrade.placeOrder({
          symbol: p.sym,
          side,
          orderType: isLimit ? 'LIMIT' : 'MARKET',
          lot,
          entry: isLimit ? entryVal : curMarketPx,
          sl: isFinite(slVal) ? slVal : null,
          tp: isFinite(tpVal) ? tpVal : null,
          drawBox: isFinite(slVal) && isFinite(tpVal)
        });
        if (!res?.ok) showToast(res?.error || 'Order failed');
        renderTradingView();
      };

      document.getElementById('paperExecBuyBtn')?.addEventListener('click', () => runWithPreTradeSmcChecklist('BUY', () => submitPaper('BUY')));
      document.getElementById('paperExecSellBtn')?.addEventListener('click', () => runWithPreTradeSmcChecklist('SELL', () => submitPaper('SELL')));
      document.getElementById('toggleAutoAlertsBtn')?.addEventListener('click', () => {
        const cur = window.NoxAutoEngine?.getConfig?.();
        window.NoxAutoEngine?.updateConfig?.({ autoAlerts: !(cur?.autoAlerts !== false) });
        renderTradingView();
      });
      document.getElementById('resetPaperAccBtn')?.addEventListener('click', () => {
        if (confirm('Reset Paper Trading account back to $10,000?')) {
          window.NoxPaperTrade?.resetAccount(10000);
          renderTradingView();
        }
      });
      document.getElementById('closeAllPaperBtn')?.addEventListener('click', async () => {
        await window.NoxPaperTrade?.closeOrder('');
        renderTradingView();
      });
      document.getElementById('clearPaperHistoryBtn')?.addEventListener('click', () => {
        window.NoxPaperTrade?.clearHistory();
        renderTradingView();
      });
      body.querySelectorAll('[data-paper-be]').forEach(btn => {
        btn.onclick = async () => { await window.NoxPaperTrade?.modifyOrder(btn.dataset.paperBe, { breakeven: true }); renderTradingView(); };
      });
      body.querySelectorAll('[data-paper-close]').forEach(btn => {
        btn.onclick = async () => { await window.NoxPaperTrade?.closeOrder(btn.dataset.paperClose); renderTradingView(); };
      });
      return;
    }

    if (!mt5.connected) {
      const isMetaApi = (mt5.mode || 'metaapi') === 'metaapi';
      body.innerHTML = `
        ${topSwitcherHtml}
        <div class="mt5-connect-box">
          <div style="display:flex;align-items:center;justify-content:space-between;"><strong style="font-size:15px;">MetaTrader 5 Account</strong><span style="font-size:11px;color:var(--text-muted);">All MT5 Servers</span></div>
          <div class="mt5-mode-tabs">
            <button type="button" class="mt5-mode-tab ${isMetaApi ? 'active' : ''}" data-mt5-mode="metaapi">MetaApi Cloud</button>
            <button type="button" class="mt5-mode-tab ${!isMetaApi ? 'active' : ''}" data-mt5-mode="bridge">MT5 Bridge</button>
          </div>
          <div>
            <div class="sec-cap" style="margin-bottom:4px;">SERVER</div>
            <input type="text" id="mt5ServerInp" class="mt5-input-full" value="${mt5.server || ''}" placeholder="e.g. Exness-MT5Real9, ICMarketsSC-MT5-2" />
            <div class="mt5-server-chips" style="margin-top:6px;">${TVStore.mt5ServersList.map(s => `<button type="button" class="mt5-chip" data-srv-pick="${s}">${s}</button>`).join('')}</div>
          </div>
          <div class="mt5-two-col">
            <div><div class="sec-cap" style="margin-bottom:4px;">LOGIN</div><input type="text" inputmode="numeric" id="mt5LoginInp" class="mt5-input-full num" value="${mt5.login || ''}" placeholder="Account ID" /></div>
            <div><div class="sec-cap" style="margin-bottom:4px;">PASSWORD</div><input type="password" id="mt5PassInp" class="mt5-input-full" value="${mt5.password || ''}" placeholder="Password" /></div>
          </div>
          ${isMetaApi ? `
            <div><div class="sec-cap" style="margin-bottom:4px;">METAAPI TOKEN</div><input type="password" id="mt5TokenInp" class="mt5-input-full" value="${mt5.metaApiToken || ''}" placeholder="Paste MetaApi Auth Token" /></div>
            <div><div class="sec-cap" style="margin-bottom:4px;">METAAPI ACCOUNT ID (OPTIONAL)</div><input type="text" id="mt5AccIdInp" class="mt5-input-full" value="${mt5.metaApiAccountId || ''}" placeholder="Auto-linked on connect" /></div>
          ` : `
            <div><div class="sec-cap" style="margin-bottom:4px;">BRIDGE URL</div><input type="url" id="mt5BridgeInp" class="mt5-input-full" value="${mt5.bridgeUrl || ''}" placeholder="http://192.168.1.10:8000" /></div>
          `}
          <div class="auth-error hidden" id="mt5ConnectErr"></div>
          <button type="button" class="auth-primary-btn" id="connectMt5Btn">Connect</button>
        </div>`;

      body.querySelectorAll('[data-trade-subtab]').forEach(btn => {
        btn.onclick = () => { activeTradingSubTab = btn.dataset.tradeSubtab; renderTradingView(); };
      });
      body.querySelectorAll('.mt5-input-full').forEach(inp => inp.addEventListener('input', persistMT5FormInputs));
      body.querySelectorAll('[data-mt5-mode]').forEach(tab => { tab.onclick = () => { persistMT5FormInputs(); TVStore.mt5.mode = tab.dataset.mt5Mode; TVStore.saveMT5(); renderTradingView(); }; });
      body.querySelectorAll('[data-srv-pick]').forEach(chip => { chip.onclick = () => { const srvInp = document.getElementById('mt5ServerInp'); if (srvInp) { srvInp.value = chip.dataset.srvPick; persistMT5FormInputs(); } }; });

      const connectBtn = document.getElementById('connectMt5Btn');
      if (connectBtn) {
        connectBtn.onclick = async () => {
          persistMT5FormInputs();
          const errEl = document.getElementById('mt5ConnectErr'); errEl?.classList.add('hidden');
          connectBtn.disabled = true; connectBtn.textContent = 'Connecting...';
          try {
            await MT5Engine.connectAccount({
              mode: TVStore.mt5.mode, server: document.getElementById('mt5ServerInp')?.value,
              login: document.getElementById('mt5LoginInp')?.value, password: document.getElementById('mt5PassInp')?.value,
              metaApiToken: document.getElementById('mt5TokenInp')?.value, metaApiAccountId: document.getElementById('mt5AccIdInp')?.value,
              bridgeUrl: document.getElementById('mt5BridgeInp')?.value
            });
            updateMT5StatusBadges(); renderTradingView(); showToast(`Connected #${TVStore.mt5.login}`);
          } catch (err) {
            if (errEl) { errEl.textContent = err.message; errEl.classList.remove('hidden'); }
            connectBtn.disabled = false; connectBtn.textContent = 'Connect';
          }
        };
      }
      return;
    }

    let floatingPnL = 0;
    const openRows = (mt5.positions || []).map(pos => {
      const px = TVStore.quotes[pos.sym]?.last || pos.entry, posPrec = TVStore.getSymMeta(pos.sym).prec;
      const pnl = typeof pos.profit === 'number' && pos.profit !== 0 ? pos.profit : ((pos.side === 'BUY' ? (px - pos.entry) : (pos.entry - px)) * pos.lot * TVStore.getSymMeta(pos.sym).contractSize);
      floatingPnL += pnl;
      return `<tr><td><strong>${pos.sym}</strong></td><td style="color:${pos.side === 'BUY' ? 'var(--bull)' : 'var(--bear)'};font-weight:700;">${pos.side}</td><td class="num">${pos.lot}</td><td class="num">${pos.entry.toFixed(posPrec)}</td><td class="num" style="color:${pnl >= 0 ? 'var(--bull)' : 'var(--bear)'};font-weight:700;">${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}</td><td><button type="button" class="obj-btn" data-close-ord="${pos.id}">Close</button></td></tr>`;
    }).join('');

    const bal = Number(mt5.account.balance || 0), eq = bal + floatingPnL;
    body.innerHTML = `
      ${topSwitcherHtml}
      <div class="mt5-connect-box" style="flex-direction:row;align-items:center;justify-content:space-between;">
        <div><div style="font-weight:700;font-size:13px;">${mt5.server} · #${mt5.login}</div><div style="font-size:10px;color:var(--bull);">● Connected</div></div>
        <div style="display:flex;gap:5px;"><button type="button" class="obj-btn" id="refreshMt5Btn">↻ Sync</button><button type="button" class="obj-btn" id="disconnectMt5Btn" style="color:var(--bear);border-color:var(--bear);">Disconnect</button></div>
      </div>
      <div class="stat-grid num">
        <div class="stat-card"><div class="lbl">Balance</div><div class="val">$${bal.toFixed(2)}</div></div>
        <div class="stat-card"><div class="lbl">Equity</div><div class="val">$${eq.toFixed(2)}</div></div>
        <div class="stat-card"><div class="lbl">Floating PnL</div><div class="val" style="color:${floatingPnL >= 0 ? 'var(--bull)' : 'var(--bear)'};">${floatingPnL >= 0 ? '+' : ''}$${floatingPnL.toFixed(2)}</div></div>
        <div class="stat-card"><div class="lbl">Positions</div><div class="val">${mt5.positions.length}</div></div>
      </div>
      <div class="order-ticket">
        <input type="number" id="ordLotInp" class="ticket-inp num" value="0.01" step="0.01" min="0.01" placeholder="Lots" />
        <input type="number" id="ordSlInp" class="ticket-inp num" step="any" placeholder="SL" />
        <input type="number" id="ordTpInp" class="ticket-inp num" step="any" placeholder="TP" />
        <button type="button" class="btn-buy" id="execBuyBtn">BUY ${pxLabel}</button>
        <button type="button" class="btn-sell" id="execSellBtn">SELL ${pxLabel}</button>
      </div>
      <div class="settings-card"><div class="sc-title">Open Positions (${mt5.positions.length})</div>${mt5.positions.length ? `<table class="tv-table"><thead><tr><th>Symbol</th><th>Side</th><th>Lots</th><th>Entry</th><th>PnL</th><th>Close</th></tr></thead><tbody>${openRows}</tbody></table>` : `<div style="color:var(--text-muted);font-size:11px;padding:6px 0;">No open positions.</div>`}</div>`;

    body.querySelectorAll('[data-trade-subtab]').forEach(btn => {
      btn.onclick = () => { activeTradingSubTab = btn.dataset.tradeSubtab; renderTradingView(); };
    });

    const submit = async (side) => {
      const lot = Number(document.getElementById('ordLotInp')?.value) || 0.01;
      const sl = Number(document.getElementById('ordSlInp')?.value) || null;
      const tp = Number(document.getElementById('ordTpInp')?.value) || null;
      try { await MT5Engine.placeOrder(p.sym, side, 'MARKET', lot, curMarketPx, sl, tp); renderTradingView(); updateMT5StatusBadges(); showToast(`MT5 ${side} ${lot} ${p.sym}`); }
      catch (err) { showToast(err.message); }
    };

    const execBuyBtn = document.getElementById('execBuyBtn');
    if (execBuyBtn) execBuyBtn.onclick = () => submit('BUY');
    const execSellBtn = document.getElementById('execSellBtn');
    if (execSellBtn) execSellBtn.onclick = () => submit('SELL');
    const refreshMt5Btn = document.getElementById('refreshMt5Btn');
    if (refreshMt5Btn) refreshMt5Btn.onclick = async () => { await MT5Engine.refreshAccountData(); renderTradingView(); showToast('Synced'); };
    const disconnectMt5Btn = document.getElementById('disconnectMt5Btn');
    if (disconnectMt5Btn) disconnectMt5Btn.onclick = () => { MT5Engine.disconnectAccount(); updateMT5StatusBadges(); renderTradingView(); showToast('Disconnected'); };
    body.querySelectorAll('[data-close-ord]').forEach(btn => {
      btn.onclick = async () => { await MT5Engine.closeOrder(btn.dataset.closeOrd); renderTradingView(); updateMT5StatusBadges(); showToast('Position closed'); };
    });
  }

  function renderSavedLayouts() {
    const box = document.getElementById('savedLayoutsList'); if (!box) return;
    const names = Object.keys(TVStore.templates);
    if (!names.length) { box.innerHTML = `<div style="padding:12px;color:var(--text-muted);text-align:center;">No saved layouts yet.</div>`; return; }
    box.innerHTML = names.map(name => `<div class="modal-item"><span style="font-weight:600;">${name}</span><div style="display:flex;gap:4px;"><button type="button" class="obj-btn on" data-load-tpl="${name}">Load</button><button type="button" class="obj-btn" data-del-tpl="${name}" style="color:var(--bear);">✕</button></div></div>`).join('');
    box.querySelectorAll('[data-load-tpl]').forEach(b => {
      b.onclick = () => {
        const tpl = TVStore.templates[b.dataset.loadTpl]; if (!tpl) return;
        TVStore.indicators = JSON.parse(JSON.stringify(tpl.indicators)); TVStore.settings = JSON.parse(JSON.stringify(tpl.settings));
        TVStore.saveIndicators(); TVStore.saveSettings();
        const p = activePane(); p.drawings = JSON.parse(JSON.stringify(tpl.drawings || []));
        p.saveDrawings(); p.syncIndicators(); p.scheduleOverlayDraw();
        document.getElementById('layoutModal')?.classList.remove('open'); showToast(`Loaded "${b.dataset.loadTpl}"`);
      };
    });
    box.querySelectorAll('[data-del-tpl]').forEach(b => { b.onclick = () => { delete TVStore.templates[b.dataset.delTpl]; TVStore.saveTemplates(); renderSavedLayouts(); }; });
  }

  const saveLayoutBtn = document.getElementById('saveLayoutTemplateBtn');
  if (saveLayoutBtn) {
    saveLayoutBtn.onclick = () => {
      const inp = document.getElementById('newLayoutNameInput'), name = (inp?.value || '').trim(); if (!name) return;
      const p = activePane();
      TVStore.templates[name] = { indicators: JSON.parse(JSON.stringify(TVStore.indicators)), settings: JSON.parse(JSON.stringify(TVStore.settings)), drawings: JSON.parse(JSON.stringify(p.drawings)) };
      TVStore.saveTemplates(); if (inp) inp.value = ''; renderSavedLayouts(); showToast(`Saved "${name}"`);
    };
  }

  document.querySelectorAll('[data-close]').forEach(btn => { btn.onclick = () => { closeAllPopovers(); document.getElementById(btn.dataset.close)?.classList.remove('open'); }; });
  document.querySelectorAll('[data-close-sheet]').forEach(btn => { btn.onclick = () => document.getElementById(btn.dataset.closeSheet)?.classList.remove('open'); });
  document.querySelectorAll('.modal-backdrop, .sheet-backdrop').forEach(bg => { bg.onclick = (e) => { if (e.target === bg) { closeAllPopovers(); bg.classList.remove('open'); } }; });

  window.addEventListener('click', (e) => {
    if (!e.target.closest('#tvColorPalettePopover, .cp-cell, .smooth-opacity-slider, .tv-swatch-btn, #objStrokeColorBtn, #objFillColorBtn, #deLineColorBtn, #deFillColorBtn, #deTextColorBtn, #dePosTpColorBtn, #dePosSlColorBtn, #deVpPocColorBtn, #stgBullCandleColorBtn, #stgBearCandleColorBtn, #stgBullWickColorBtn, #stgBearWickColorBtn, #stgChartBgColorBtn')) {
      if (palettePopover?.classList.contains('open')) closePalettePopoverCleanly();
    }
    if (!e.target.closest('#toolTemplatesPopover, #objTemplatesBtn, #deBottomDotsBtn, [data-del-ttpl], [data-move-ttpl], .tool-tpl-item, #openSavePerTfTplBtn')) toolTplPopover?.classList.remove('open');
  });

  window.addEventListener('keydown', (e) => {
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) { if (e.key === 'Escape') document.activeElement.blur(); return; }
    if (e.key === 'Escape') {
      if (palettePopover?.classList.contains('open')) { closePalettePopoverCleanly(); return; }
      if (document.body.classList.contains('zen-fullscreen')) { exitFullscreen(); return; }
      if (activePane().replayActive) { exitReplayUI(); return; }
      closeAllSheetsAndModals(); activePane().resetActivePlacement(); setActiveTool('cursor');
      const p = activePane(); p.selectedDrawingId = null; updateObjectEditBar(); p.scheduleOverlayDraw();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (TVHistory?.undo(activePane())) showToast('Undo');
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      if (TVHistory?.redo(activePane())) showToast('Redo');
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      if (activePane().selectedDrawingId) {
        e.preventDefault();
        document.getElementById('objDeleteBtn')?.click();
      }
    }
  });

  setInterval(async () => {
    if (!appBooted) return;
    await DataFeed.refreshAllWatchlistQuotes();
    if (document.getElementById('view-watchlist')?.classList.contains('active')) renderWatchlist();
  }, 3000);

  setInterval(async () => {
    if (!appBooted) return;
    const isTyping = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
    if (TVStore.mt5.connected) {
      await MT5Engine.refreshAccountData();
      if (!isTyping && document.getElementById('view-trading')?.classList.contains('active')) renderTradingView();
    } else if (!isTyping && activeTradingSubTab === 'paper' && document.getElementById('view-trading')?.classList.contains('active')) {
      renderTradingView();
    }
  }, 2500);

  function bringElementFrontmost(el, layerLevel = 9999) {
    if (!el) return;
    el.style.position = el.style.position || 'fixed';
    el.style.zIndex = String(layerLevel);
    el.style.opacity = '1';
    el.style.visibility = 'visible';
  }

  function enforceFrontOfScreenForActiveOverlays() {
    applyNoxAlgoMonogramLogo();
    const colorPop = document.getElementById('tvColorPalettePopover');
    const tplPop = document.getElementById('toolTemplatesPopover');
    const hubDrawer = document.getElementById('slidingHubDrawer');
    const hubBackdrop = document.getElementById('slidingHubBackdrop');

    if (hubDrawer?.classList.contains('open')) {
      if (hubBackdrop) {
        hubBackdrop.style.zIndex = '9950';
        hubBackdrop.style.background = 'transparent';
        hubBackdrop.style.backdropFilter = 'none';
      }
      bringElementFrontmost(hubDrawer, 9960);
    }

    document.querySelectorAll('.sheet-backdrop.open').forEach((sheet, i) => {
      if (sheet.id === 'drawingsSheet' || sheet.id === 'indModal' || sheet.id === 'chartTypeSheet' || sheet.id === 'toolContextSheet') {
        clearBackdropShade(sheet);
      }
      bringElementFrontmost(sheet, 9970 + i);
      const innerCard = sheet.querySelector('.tv-sheet, .sheet-card, .sheet-panel, .modal-card, .sh-card');
      if (innerCard) bringElementFrontmost(innerCard, 9975 + i);
    });

    document.querySelectorAll('.modal-backdrop.open').forEach((modal, i) => {
      bringElementFrontmost(modal, 9985 + i);
      const innerCard = modal.querySelector('.modal-card, .sheet-card, .modal-content');
      if (innerCard) {
        innerCard.style.zIndex = String(9990 + i);
        innerCard.style.opacity = '1';
        innerCard.style.visibility = 'visible';
      }
    });

    if (tplPop?.classList.contains('open')) {
      bringElementFrontmost(tplPop, 10002);
    }

    if (colorPop?.classList.contains('open')) {
      removeOkButtonFromColorPalettePopover();
      bringElementFrontmost(colorPop, 10040);
    }

    injectFontSize6And8();
  }

  const overlayObserver = new MutationObserver(() => {
    enforceFrontOfScreenForActiveOverlays();
  });

  overlayObserver.observe(document.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class']
  });

  document.addEventListener('click', () => {
    setTimeout(enforceFrontOfScreenForActiveOverlays, 0);
  }, true);

  window.TVUI = {
    toast: showToast, applyTheme, updateSyncStatusUI, updateMenuProfileStats, renderFavToolbar,
    selectPane, closeAllPopovers, setActiveTool, updateObjectEditBar, updateReplayBarUI,
    openDrawingEditModal, renderWatchlist, renderIndicatorsModalList, renderTradingView,
    registerLatestAlertFromPane, checkAndTriggerPriceAlerts, syncFromBackgroundAlerts,
    activePane, switchSymbol, switchTimeframe, applyStudiesToVisiblePanes, updateMT5StatusBadges, switchBottomNav,
    notify: dispatchMobileNotification, playAlertSound, syncBackgroundAlerts: syncActiveAlertsToAndroidBackground
  };

  const uBtn = document.getElementById('undoBtn');
  const rBtn = document.getElementById('redoBtn');
  if (uBtn) {
    uBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const ok = TVHistory ? TVHistory.undo(activePane()) : false;
      showToast(ok ? 'Undo' : 'Nothing to undo');
    };
  }
  if (rBtn) {
    rBtn.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const ok = TVHistory ? TVHistory.redo(activePane()) : false;
      showToast(ok ? 'Redo' : 'Nothing to redo');
    };
  }

  const panesWrapEl = document.getElementById('panesWrap');
  if (panesWrapEl && typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => { if (appBooted) { clampMovableWidgetsInBounds(); panes.forEach(p => p.resize()); } }).observe(panesWrapEl);
  }

  purgeDeletedFromStore();
  applyTheme(TVStore.theme, true, false);
  initFirstTimeGmailGate();

  /* ==========================================================================
     NOXALGO PRO SUITE:
     1) Auto Lot Size & 1% Risk Calculator (NoxRiskCalc)
     2) Red News Countdown Topbar Warning (Forex Factory IST)
     3) Auto-Screenshot Visual Trade Journal (SL/TP/Manual + Nox AI Bridge)
     4) Biometric Unlock & Risk % Settings Wiring
     ========================================================================== */
  const RISK_PCT_KEY = 'nox_auto_risk_pct_v1';
  const VISUAL_JOURNAL_KEY = 'nox_visual_journal_v1';

  function getSavedRiskPct() {
    try {
      const v = parseFloat(localStorage.getItem(RISK_PCT_KEY) || '');
      if (isFinite(v) && v >= 0.1 && v <= 10) return v;
    } catch (_) {}
    return 1.0;
  }

  window.NoxRiskCalc = function (sym, entryPx, slPx, tpPx) {
    const riskDist = Math.abs(Number(entryPx) - Number(slPx));
    if (!isFinite(riskDist) || riskDist <= 0) return null;
    const rewardDist = Math.abs(Number(tpPx) - Number(entryPx));
    const mt5Bal = Number(TVStore?.mt5?.balance || 0);
    const paperBal = Number(window.NoxPaperTrade?.getAccount?.()?.balance || 0);
    const balance = mt5Bal > 0 ? mt5Bal : (paperBal > 0 ? paperBal : 10000);
    const riskPct = getSavedRiskPct();
    const riskUsd = balance * (riskPct / 100);
    const s = String(sym || 'XAUUSD').toUpperCase();
    let contractSize = 100000;
    if (s.includes('XAU') || s.includes('GOLD')) contractSize = 100;
    else if (s.includes('XAG') || s.includes('SILVER')) contractSize = 5000;
    else if (s.includes('OIL') || s.includes('WTI') || s.includes('BRENT')) contractSize = 1000;
    else if (s.includes('BTC') || s.includes('ETH') || s.includes('SOL') || s.includes('XRP') || s.includes('BNB')) contractSize = 1;
    else if (s.includes('US30') || s.includes('NAS') || s.includes('SPX') || s.includes('NDX') || s.includes('GER')) contractSize = 1;
    else if (s.endsWith('JPY')) contractSize = entryPx > 0 ? (100000 / Number(entryPx)) : 660;

    const rawLot = riskUsd / (riskDist * contractSize);
    const lot = Math.max(0.01, Math.min(50, Math.floor(rawLot * 100) / 100));
    const actualRiskUsd = lot * riskDist * contractSize;
    const rewardUsd = lot * rewardDist * contractSize;
    return { balance, riskPct, lot, riskUsd: actualRiskUsd, rewardUsd };
  };

  (function initProSettingsControls() {
    const bioToggle = document.getElementById('biometricUnlockToggle');
    if (bioToggle) {
      try { bioToggle.checked = localStorage.getItem('nox_bio_enabled_v1') !== '0'; } catch (_) { bioToggle.checked = true; }
      bioToggle.onchange = () => {
        try { localStorage.setItem('nox_bio_enabled_v1', bioToggle.checked ? '1' : '0'); } catch (_) {}
        showToast(bioToggle.checked ? 'Fingerprint unlock ON' : 'Fingerprint unlock OFF');
      };
    }

    const riskRow = document.getElementById('settingRiskPctRow');
    const riskValEl = document.getElementById('settingRiskPctValue');
    const syncRiskLabel = () => { if (riskValEl) riskValEl.textContent = getSavedRiskPct().toFixed(1) + '%'; };
    syncRiskLabel();
    if (riskRow) {
      riskRow.onclick = () => {
        const presets = [0.5, 1.0, 1.5, 2.0, 3.0];
        const cur = getSavedRiskPct();
        const nextIdx = (presets.findIndex(x => Math.abs(x - cur) < 0.05) + 1) % presets.length;
        const nextVal = presets[nextIdx];
        try { localStorage.setItem(RISK_PCT_KEY, String(nextVal)); } catch (_) {}
        syncRiskLabel();
        panes.forEach(p => p.scheduleOverlayDraw?.());
        showToast(`Auto Lot Risk set to ${nextVal.toFixed(1)}%`);
      };
    }
  })();

  let cachedNewsEvents = [];
  let lastNewsFetchMs = 0;

  async function fetchRedNewsCalendar(force = false) {
    const now = Date.now();
    if (!force && cachedNewsEvents.length && (now - lastNewsFetchMs) < 15 * 60 * 1000) {
      updateRedNewsPill();
      return;
    }
    const urls = [
      'https://nfs.faireconomy.media/ff_calendar_thisweek.json',
      'https://cdn-nfs.faireconomy.media/ff_calendar_thisweek.json'
    ];
    for (const u of urls) {
      try {
        const res = await fetch(u, { cache: 'no-store' });
        if (!res.ok) continue;
        const arr = await res.json();
        if (Array.isArray(arr)) {
          cachedNewsEvents = arr
            .filter(e => e && (e.impact === 'High' || e.impact === 'Medium') && e.date)
            .map(e => ({
              title: String(e.title || ''),
              country: String(e.country || '').toUpperCase(),
              impact: String(e.impact || ''),
              ts: Date.parse(e.date),
              forecast: String(e.forecast || ''),
              previous: String(e.previous || '')
            }))
            .filter(e => isFinite(e.ts))
            .sort((a, b) => a.ts - b.ts);
          lastNewsFetchMs = now;
          break;
        }
      } catch (_) {}
    }
    updateRedNewsPill();
  }

  function updateRedNewsPill() {
    const pill = document.getElementById('redNewsPill');
    const txt = document.getElementById('redNewsPillText');
    if (!pill || !txt) return;
    const now = Date.now();
    const upcomingRed = cachedNewsEvents.find(e => e.impact === 'High' && e.ts >= now - 10 * 60 * 1000 && e.ts <= now + 4 * 3600 * 1000);
    if (!upcomingRed) {
      pill.classList.add('hidden');
      return;
    }
    const diffMin = Math.round((upcomingRed.ts - now) / 60000);
    const shortTitle = upcomingRed.title.split(' ').slice(0, 2).join(' ').slice(0, 12);
    const timeTag = diffMin <= 0 ? 'NOW' : (diffMin < 60 ? `${diffMin}m` : `${Math.floor(diffMin / 60)}h${diffMin % 60}m`);
    txt.textContent = `${upcomingRed.country} ${shortTitle} ${timeTag}`;
    pill.classList.toggle('danger', diffMin <= 30);
    pill.classList.remove('hidden');
  }

  function openRedNewsModal() {
    const now = Date.now();
    const windowEvts = cachedNewsEvents.filter(e => e.ts >= now - 3 * 3600 * 1000 && e.ts <= now + 36 * 3600 * 1000).slice(0, 16);
    const rowsHtml = windowEvts.length ? windowEvts.map(e => {
      const dt = new Date(e.ts).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', hour: '2-digit', minute: '2-digit' });
      const badgeCol = e.impact === 'High' ? '#EF5E3C' : '#F59E0B';
      const meta = [e.forecast ? `F: ${e.forecast}` : '', e.previous ? `P: ${e.previous}` : ''].filter(Boolean).join(' · ');
      return `<div class="journal-shot-card" style="padding:10px 12px;margin-bottom:8px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong style="font-size:12.5px;color:var(--text-primary);">${e.country} · ${e.title}</strong>
          <span style="font-size:10px;font-weight:700;color:${badgeCol};">${e.impact.toUpperCase()}</span>
        </div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${dt} IST${meta ? ' • ' + meta : ''}</div>
      </div>`;
    }).join('') : '<div style="text-align:center;color:var(--text-muted);padding:20px;">No High/Medium news in the next 36 hours.</div>';

    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop open';
    wrap.style.zIndex = '9600';
    wrap.innerHTML = `<div class="modal-card" style="max-width:390px;width:93%;max-height:78vh;display:flex;flex-direction:column;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <strong style="font-size:15px;">Economic News (IST)</strong>
        <button type="button" class="tv-top-icon" id="closeNewsModalBtn" style="width:30px;height:30px;">✕</button>
      </div>
      <div style="overflow-y:auto;flex:1;">${rowsHtml}</div>
    </div>`;
    wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
    document.body.appendChild(wrap);
    wrap.querySelector('#closeNewsModalBtn')?.addEventListener('click', () => wrap.remove());
  }

  document.getElementById('redNewsPill')?.addEventListener('click', openRedNewsModal);
  setTimeout(() => fetchRedNewsCalendar(true), 2500);
  setInterval(() => fetchRedNewsCalendar(false), 15 * 60 * 1000);
  setInterval(updateRedNewsPill, 30 * 1000);

  function loadVisualJournal() {
    try {
      const arr = JSON.parse(localStorage.getItem(VISUAL_JOURNAL_KEY) || '[]');
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }

  function saveVisualJournal(arr) {
    try {
      const trimmed = arr.slice(0, 30);
      localStorage.setItem(VISUAL_JOURNAL_KEY, JSON.stringify(trimmed));
      const cntEl = document.getElementById('menuJournalCount');
      if (cntEl) cntEl.textContent = String(trimmed.length);
      window.CloudSyncEngine?.scheduleBasicSync?.();
    } catch (_) {}
  }

  function captureChartCompositeJpeg(pane) {
    try {
      const targetPane = pane || panes[selectedPaneIdx] || panes[0];
      if (!targetPane || !targetPane.el) return '';
      const rect = targetPane.el.getBoundingClientRect();
      if (!rect.width || !rect.height) return '';
      const scale = Math.min(1, 720 / Math.max(rect.width, rect.height));
      const outW = Math.max(240, Math.round(rect.width * scale));
      const outH = Math.max(160, Math.round(rect.height * scale));
      const off = document.createElement('canvas');
      off.width = outW; off.height = outH;
      const octx = off.getContext('2d');
      octx.fillStyle = TVStore.theme === 'light' ? '#EFECE7' : '#17181C';
      octx.fillRect(0, 0, outW, outH);
      const canvases = targetPane.el.querySelectorAll('canvas');
      canvases.forEach((c) => {
        try {
          if (c.width > 0 && c.height > 0) {
            const cr = c.getBoundingClientRect();
            const dx = (cr.left - rect.left) * scale;
            const dy = (cr.top - rect.top) * scale;
            const dw = cr.width * scale;
            const dh = cr.height * scale;
            if (dw > 2 && dh > 2) octx.drawImage(c, dx, dy, dw, dh);
          }
        } catch (_) {}
      });
      return off.toDataURL('image/jpeg', 0.70);
    } catch (_) {
      return '';
    }
  }

  window.NoxTradeJournal = {
    captureClosedTrade(pos, pane, note = '') {
      if (!pos) return;
      const list = loadVisualJournal();
      if (list.some(x => x.id === pos.id)) return;
      const shot = captureChartCompositeJpeg(pane);
      const entryObj = {
        id: String(pos.id || ('j_' + Date.now())),
        sym: String(pos.sym || pane?.sym || 'XAUUSD'),
        tf: String(pane?.tf || ''),
        side: String(pos.side || 'BUY'),
        lot: Number(pos.lot || 0.01),
        entry: Number(pos.entry || 0),
        exit: Number(pos.exitPrice || pos.currentPrice || 0),
        sl: pos.sl != null ? Number(pos.sl) : null,
        tp: pos.tp != null ? Number(pos.tp) : null,
        profit: Number(pos.profit || 0),
        reason: String(pos.closeReason || 'CLOSED'),
        note: String(note || '').slice(0, 180),
        ts: Date.now(),
        screenshot: shot
      };
      list.unshift(entryObj);
      saveVisualJournal(list);
    },
    getSummaryForAi() {
      const list = loadVisualJournal();
      const wins = list.filter(x => x.profit > 0).length;
      const losses = list.filter(x => x.profit < 0).length;
      const net = list.reduce((a, b) => a + (Number(b.profit) || 0), 0);
      return {
        ok: true,
        totalLogged: list.length,
        wins, losses,
        winRatePct: (wins + losses) ? Number(((wins / (wins + losses)) * 100).toFixed(1)) : 0,
        netPnL: Number(net.toFixed(2)),
        trades: list.slice(0, 15).map(t => ({
          sym: t.sym, side: t.side, lot: t.lot, entry: t.entry, exit: t.exit,
          sl: t.sl, tp: t.tp, profit: t.profit, reason: t.reason, note: t.note,
          time: new Date(t.ts).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
          hasScreenshot: Boolean(t.screenshot)
        }))
      };
    }
  };

  function openTradeJournalModal() {
    const list = loadVisualJournal();
    const wins = list.filter(x => x.profit > 0).length;
    const losses = list.filter(x => x.profit < 0).length;
    const net = list.reduce((a, b) => a + (Number(b.profit) || 0), 0);
    const wr = (wins + losses) ? ((wins / (wins + losses)) * 100).toFixed(0) : '0';

    const bodyHtml = list.length ? list.map(t => {
      const isWin = t.profit >= 0;
      const pnlCol = isWin ? '#089981' : '#F23645';
      const dt = new Date(t.ts).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
      const imgTag = t.screenshot ? `<img class="journal-shot-img" src="${t.screenshot}" alt="Trade chart snapshot" />` : '';
      return `<div class="journal-shot-card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:13px;">${t.side} ${t.sym} (${t.lot}L)</strong>
          <strong style="font-size:13px;color:${pnlCol};">${isWin ? '+' : ''}$${t.profit.toFixed(2)}</strong>
        </div>
        <div style="font-size:11px;color:var(--text-muted);margin-top:4px;">
          ${t.reason} · Entry ${t.entry} → Exit ${t.exit} · ${dt}
        </div>
        ${t.note ? `<div style="font-size:11px;color:var(--text-primary);margin-top:4px;">${t.note}</div>` : ''}
        ${imgTag}
      </div>`;
    }).join('') : '<div style="text-align:center;color:var(--text-muted);padding:26px 10px;">No closed trades logged yet. Whenever an SL or TP hits, NoxAlgo automatically captures a chart screenshot here!</div>';

    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop open';
    wrap.style.zIndex = '9600';
    wrap.innerHTML = `<div class="modal-card" style="max-width:400px;width:94%;max-height:82vh;display:flex;flex-direction:column;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div>
          <strong style="font-size:15px;">Visual Trade Journal</strong>
          <div style="font-size:11px;color:var(--text-muted);">Win Rate: ${wr}% (${wins}W / ${losses}L) · Net: ${net >= 0 ? '+' : ''}$${net.toFixed(2)}</div>
        </div>
        <button type="button" class="tv-top-icon" id="closeJournalModalBtn" style="width:30px;height:30px;">✕</button>
      </div>
      <div style="overflow-y:auto;flex:1;padding-right:2px;">${bodyHtml}</div>
    </div>`;
    wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
    document.body.appendChild(wrap);
    wrap.querySelector('#closeJournalModalBtn')?.addEventListener('click', () => wrap.remove());
  }

  document.getElementById('menuTradeJournalBtn')?.addEventListener('click', openTradeJournalModal);
  const initJCount = document.getElementById('menuJournalCount');
  if (initJCount) initJCount.textContent = String(loadVisualJournal().length);


  /* ==========================================================================
     NOXALGO ULTIMATE V11:
     1) Drawn Zone Alerts (OB / FVG / Box / Line Touch Alerts)
     2) Live Discipline Guardian & Daily Cooldown Lock (2 SL / Max Loss %)
     3) Bar Replay Practice Scorecard (Win Rate, PnL, Max Drawdown)
     ========================================================================== */
  document.getElementById('objZoneAlertBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const p = activePane();
    const d = p.drawings.find(x => x.id === p.selectedDrawingId);
    if (!d) return;
    d.zoneAlert = !d.zoneAlert;
    d.zoneAlertTriggered = false;
    p.saveDrawings();
    p.scheduleOverlayDraw();
    updateObjectEditBar();
    const lbl = (d.text || d.type.toUpperCase()).slice(0, 24);
    showToast(d.zoneAlert ? `🔔 Zone Alert ON: ${lbl}` : `Zone Alert OFF: ${lbl}`);
  });

  window.NoxZoneAlerts = {
    enableOnLatestZone(pane, matchText = '') {
      const p = pane || activePane();
      if (!p || !Array.isArray(p.drawings)) return { ok: false, error: 'No chart drawings.' };
      const q = String(matchText || '').trim().toLowerCase();
      const target = [...p.drawings].reverse().find(d => {
        const okType = d.type === 'rect' || d.type === 'hline' || d.type === 'hray' || d.type === 'pricerange';
        if (!okType) return false;
        return !q || String(d.text || '').toLowerCase().includes(q);
      });
      if (!target) return { ok: false, error: 'No drawn OB/FVG/line zone found to alert.' };
      target.zoneAlert = true;
      target.zoneAlertTriggered = false;
      p.saveDrawings();
      p.scheduleOverlayDraw();
      return { ok: true, zone: target.text || target.type, p1: target.p1, p2: target.p2 };
    }
  };

  function checkDrawnZoneAlerts() {
    panes.forEach((p) => {
      if (!p || p.replayActive || !Array.isArray(p.drawings) || !p.drawings.length) return;
      const lastBar = p.bars?.[p.bars.length - 1];
      const livePx = Number(DataFeed?.liveQuotes?.[p.sym]?.price || lastBar?.close || 0);
      if (!livePx || !isFinite(livePx)) return;
      let changed = false;
      p.drawings.forEach((d) => {
        if (!d.zoneAlert || d.zoneAlertTriggered) return;
        let hit = false;
        const zoneDesc = d.text || d.type.toUpperCase();
        if ((d.type === 'rect' || d.type === 'pricerange') && d.p1 != null && d.p2 != null) {
          const hi = Math.max(Number(d.p1), Number(d.p2));
          const lo = Math.min(Number(d.p1), Number(d.p2));
          if (livePx >= lo && livePx <= hi) hit = true;
        } else if ((d.type === 'hline' || d.type === 'hray') && d.p1 != null) {
          const target = Number(d.p1);
          const prev = Number(d._lastCheckedPx || livePx);
          if ((prev < target && livePx >= target) || (prev > target && livePx <= target) || Math.abs(livePx - target) <= target * 0.00025) {
            hit = true;
          }
          d._lastCheckedPx = livePx;
        }
        if (hit) {
          d.zoneAlertTriggered = true;
          changed = true;
          const title = `🔔 Zone Touched: ${p.sym}`;
          const body = `${p.sym} reached ${zoneDesc} @ ${livePx}`;
          showToast(body);
          try { window.NoxAndroid?.showNotification?.(title, body); } catch (_) {}
          try { navigator.vibrate?.([140, 80, 140]); } catch (_) {}
        }
      });
      if (changed) {
        p.saveDrawings();
        p.scheduleOverlayDraw();
      }
    });
  }
  setInterval(() => { try { checkDrawnZoneAlerts(); } catch (_) {} }, 2000);

  const DG_KEY = 'nox_discipline_guardian_v1';
  const DG_ENABLED_KEY = 'nox_dg_enabled_v1';
  const DG_MAX_LOSS_KEY = 'nox_dg_max_loss_pct_v1';

  function getTodayKeyIST() {
    try { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); }
    catch (_) { return new Date().toISOString().slice(0, 10); }
  }

  function loadDisciplineData() {
    const today = getTodayKeyIST();
    try {
      const o = JSON.parse(localStorage.getItem(DG_KEY) || '{}');
      if (o && o.day === today) return o;
    } catch (_) {}
    return { day: today, consecutiveSl: 0, dailyPnL: 0, lockedUntil: 0, reason: '' };
  }

  function saveDisciplineData(d) {
    try { localStorage.setItem(DG_KEY, JSON.stringify(d)); } catch (_) {}
    window.CloudSyncEngine?.scheduleBasicSync?.();
  }

  function isDisciplineEnabled() {
    try { return localStorage.getItem(DG_ENABLED_KEY) !== '0'; } catch (_) { return true; }
  }

  function getMaxDailyLossPct() {
    try {
      const v = parseFloat(localStorage.getItem(DG_MAX_LOSS_KEY) || '');
      if (isFinite(v) && v >= 1 && v <= 20) return v;
    } catch (_) {}
    return 3.0;
  }

  window.NoxDisciplineGuardian = {
    getState() {
      const d = loadDisciplineData();
      const enabled = isDisciplineEnabled();
      const now = Date.now();
      const isLocked = enabled && d.lockedUntil > now;
      const remainingMin = isLocked ? Math.max(1, Math.ceil((d.lockedUntil - now) / 60000)) : 0;
      return {
        ok: true,
        enabled,
        day: d.day,
        consecutiveSl: d.consecutiveSl || 0,
        dailyPnL: Number((d.dailyPnL || 0).toFixed(2)),
        maxDailyLossPct: getMaxDailyLossPct(),
        isLocked,
        lockedUntil: d.lockedUntil || 0,
        remainingMin,
        reason: d.reason || ''
      };
    },
    recordTradeOutcome(profit, wasSl, balanceRef = 10000) {
      const d = loadDisciplineData();
      const pnl = Number(profit) || 0;
      d.dailyPnL = Number(((d.dailyPnL || 0) + pnl).toFixed(2));
      if (wasSl || pnl < 0) d.consecutiveSl = (d.consecutiveSl || 0) + 1;
      else if (pnl > 0) d.consecutiveSl = 0;

      let lockedNow = false;
      const enabled = isDisciplineEnabled();
      const bal = Math.max(100, Number(balanceRef) || 10000);
      const maxLossUsd = bal * (getMaxDailyLossPct() / 100);

      if (enabled && d.consecutiveSl >= 2) {
        d.lockedUntil = Date.now() + 2 * 60 * 60 * 1000;
        d.reason = `${d.consecutiveSl} consecutive SL hits today — 2h Cooldown Lock!`;
        lockedNow = true;
      } else if (enabled && d.dailyPnL <= -maxLossUsd) {
        d.lockedUntil = Date.now() + 4 * 60 * 60 * 1000;
        d.reason = `Daily max loss (-$${Math.abs(d.dailyPnL).toFixed(0)} / ${getMaxDailyLossPct()}%) reached — Cooldown Lock!`;
        lockedNow = true;
      }
      saveDisciplineData(d);
      updateDisciplinePillUI();
      return { lockedNow, reason: d.reason, lockedUntil: d.lockedUntil };
    },
    unlockNow() {
      const d = loadDisciplineData();
      d.lockedUntil = 0;
      d.consecutiveSl = 0;
      d.reason = '';
      saveDisciplineData(d);
      updateDisciplinePillUI();
    }
  };

  function updateDisciplinePillUI() {
    const pill = document.getElementById('disciplineLockPill');
    const txt = document.getElementById('disciplineLockText');
    if (!pill || !txt) return;
    const st = window.NoxDisciplineGuardian.getState();
    if (!st.isLocked) {
      pill.classList.add('hidden');
      return;
    }
    txt.textContent = `LOCK ${st.remainingMin}m`;
    pill.classList.remove('hidden');
  }

  document.getElementById('disciplineLockPill')?.addEventListener('click', () => {
    const st = window.NoxDisciplineGuardian.getState();
    if (!st.isLocked) return;
    if (confirm(`Discipline Guardian Active:\n${st.reason}\nRemaining: ${st.remainingMin} min\n\nUnlock early?`)) {
      window.NoxDisciplineGuardian.unlockNow();
      showToast('Discipline Lock unlocked');
    }
  });

  (function initDisciplineSettingsUI() {
    const tog = document.getElementById('disciplineGuardToggle');
    if (tog) {
      tog.checked = isDisciplineEnabled();
      tog.onchange = () => {
        try { localStorage.setItem(DG_ENABLED_KEY, tog.checked ? '1' : '0'); } catch (_) {}
        updateDisciplinePillUI();
        showToast(tog.checked ? 'Discipline Guardian ON' : 'Discipline Guardian OFF');
      };
    }
    const row = document.getElementById('settingMaxLossRow');
    const valEl = document.getElementById('settingMaxLossValue');
    const syncLbl = () => { if (valEl) valEl.textContent = getMaxDailyLossPct().toFixed(1) + '%'; };
    syncLbl();
    if (row) {
      row.onclick = () => {
        const presets = [2.0, 3.0, 5.0, 8.0];
        const cur = getMaxDailyLossPct();
        const nextVal = presets[(presets.findIndex(x => Math.abs(x - cur) < 0.1) + 1) % presets.length];
        try { localStorage.setItem(DG_MAX_LOSS_KEY, String(nextVal)); } catch (_) {}
        syncLbl();
        showToast(`Daily Max Loss limit set to ${nextVal.toFixed(1)}%`);
      };
    }
    updateDisciplinePillUI();
    setInterval(updateDisciplinePillUI, 30 * 1000);
  })();

  const replayPractice = {
    startBal: 10000,
    bal: 10000,
    peakBal: 10000,
    maxDdPct: 0,
    wins: 0,
    losses: 0,
    openPos: null
  };

  function getReplayContractMult(sym, entryPx) {
    const s = String(sym || 'XAUUSD').toUpperCase();
    if (s.includes('XAU') || s.includes('GOLD')) return 100;
    if (s.includes('XAG')) return 5000;
    if (s.includes('OIL')) return 1000;
    if (s.includes('BTC') || s.includes('ETH') || s.includes('SOL') || s.includes('US30') || s.includes('NAS')) return 1;
    if (s.endsWith('JPY')) return entryPx > 0 ? (100000 / entryPx) : 660;
    return 100000;
  }

  function renderReplayScoreUI(curPrice = null) {
    const el = document.getElementById('rpStatsText');
    const closeBtn = document.getElementById('rpCloseBtn');
    if (!el) return;
    let floatPnl = 0;
    if (replayPractice.openPos && curPrice) {
      const op = replayPractice.openPos;
      const mult = getReplayContractMult(op.sym, op.entry);
      const diff = op.side === 'BUY' ? (curPrice - op.entry) : (op.entry - curPrice);
      floatPnl = diff * op.lot * mult;
    }
    const eq = replayPractice.bal + floatPnl;
    if (eq > replayPractice.peakBal) replayPractice.peakBal = eq;
    const ddPct = replayPractice.peakBal > 0 ? ((replayPractice.peakBal - eq) / replayPractice.peakBal) * 100 : 0;
    if (ddPct > replayPractice.maxDdPct) replayPractice.maxDdPct = ddPct;

    const totalT = replayPractice.wins + replayPractice.losses;
    const wr = totalT > 0 ? ((replayPractice.wins / totalT) * 100).toFixed(0) : '0';
    const net = (eq - replayPractice.startBal);
    const openTag = replayPractice.openPos ? ` · ${replayPractice.openPos.side} ${floatPnl >= 0 ? '+' : ''}$${floatPnl.toFixed(0)}` : '';
    el.textContent = `WR ${wr}% · ${replayPractice.wins}W/${replayPractice.losses}L · ${net >= 0 ? '+' : ''}$${net.toFixed(0)} · DD ${replayPractice.maxDdPct.toFixed(1)}%${openTag}`;
    closeBtn?.classList.toggle('hidden', !replayPractice.openPos);
  }

  function openReplayTrade(side) {
    const p = activePane();
    const lastBar = p.bars?.[p.bars.length - 1];
    if (!p.replayActive || !lastBar) { showToast('Start Bar Replay first'); return; }
    if (replayPractice.openPos) closeReplayTrade();
    const lot = 0.10;
    replayPractice.openPos = { side, entry: Number(lastBar.close), lot, sym: p.sym };
    renderReplayScoreUI(lastBar.close);
    showToast(`Replay ${side} 0.10L @ ${lastBar.close}`);
  }

  function closeReplayTrade() {
    const p = activePane();
    const lastBar = p.bars?.[p.bars.length - 1];
    if (!replayPractice.openPos || !lastBar) return;
    const op = replayPractice.openPos;
    const exitPx = Number(lastBar.close);
    const mult = getReplayContractMult(op.sym, op.entry);
    const diff = op.side === 'BUY' ? (exitPx - op.entry) : (op.entry - exitPx);
    const pnl = diff * op.lot * mult;
    replayPractice.bal += pnl;
    if (pnl >= 0) replayPractice.wins++; else replayPractice.losses++;
    replayPractice.openPos = null;
    renderReplayScoreUI(exitPx);
    showToast(`Replay Closed: ${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)}`);
  }

  window.NoxReplayScore = {
    onReplayBar(bar) {
      if (bar && isFinite(Number(bar.close))) renderReplayScoreUI(Number(bar.close));
    }
  };

  document.getElementById('rpBuyBtn')?.addEventListener('click', () => openReplayTrade('BUY'));
  document.getElementById('rpSellBtn')?.addEventListener('click', () => openReplayTrade('SELL'));
  document.getElementById('rpCloseBtn')?.addEventListener('click', () => closeReplayTrade());
  document.getElementById('rpResetBtn')?.addEventListener('click', () => {
    replayPractice.bal = replayPractice.startBal;
    replayPractice.peakBal = replayPractice.startBal;
    replayPractice.maxDdPct = 0;
    replayPractice.wins = 0;
    replayPractice.losses = 0;
    replayPractice.openPos = null;
    renderReplayScoreUI();
    showToast('Replay Scorecard reset');
  });


  /* ==========================================================================
     NOXALGO MASTER V12:
     1) Pre-Trade 3-Second SMC Checklist
     2) 1-Tap Auto Asia/London/NY Session Boxes + PDH/PDL Toggle
     3) 1-Tap In-App Auto-Updater (GitHub Releases)
     4) System Health Diagnostics
     ========================================================================== */
  const SMC_CHECKLIST_KEY = 'nox_pretrade_checklist_v1';

  function isPreTradeChecklistEnabled() {
    try { return localStorage.getItem(SMC_CHECKLIST_KEY) !== '0'; } catch (_) { return true; }
  }

  function runWithPreTradeSmcChecklist(side, onProceed) {
    if (!isPreTradeChecklistEnabled()) {
      onProceed();
      return;
    }
    const p = activePane();
    const now = Date.now();
    const redSoon = (typeof cachedNewsEvents !== 'undefined' && Array.isArray(cachedNewsEvents))
      ? cachedNewsEvents.find(e => e.impact === 'High' && e.ts >= now - 10 * 60 * 1000 && e.ts <= now + 35 * 60 * 1000)
      : null;
    const newsLabel = redSoon
      ? `Red News Imminent: ${redSoon.country} ${redSoon.title} (${Math.max(0, Math.round((redSoon.ts - now) / 60000))}m)!`
      : 'Red News Clear (No high-impact news in next 35m)';

    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop open';
    wrap.style.zIndex = '9700';
    wrap.innerHTML = `<div class="modal-card" style="max-width:380px;width:93%;padding:18px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <div>
          <strong style="font-size:15px;">Pre-Trade SMC Checklist</strong>
          <div style="font-size:11px;color:var(--text-muted);">${side} ${p?.sym || 'XAUUSD'} — verify before entry</div>
        </div>
        <button type="button" class="tv-top-icon" id="smcCloseBtn" style="width:30px;height:30px;">✕</button>
      </div>
      <label class="smc-check-item"><input type="checkbox" class="smc-chk" /> <span>HTF Bias Aligned (15m / 1H / 4H structure)</span></label>
      <label class="smc-check-item"><input type="checkbox" class="smc-chk" /> <span>Liquidity Sweep / IDM Confirmed</span></label>
      <label class="smc-check-item" style="${redSoon ? 'border-color:#EF5E3C;' : ''}"><input type="checkbox" class="smc-chk" ${redSoon ? '' : 'checked'} /> <span style="${redSoon ? 'color:#EF5E3C;font-weight:600;' : ''}">${newsLabel}</span></label>
      <label class="smc-check-item"><input type="checkbox" class="smc-chk" /> <span>Minimum 1:2 R:R &amp; Risk ≤ ${getSavedRiskPct().toFixed(1)}%</span></label>
      <div style="display:flex;gap:8px;margin-top:14px;">
        <button type="button" id="smcConfirmBtn" class="soft-pill-action primary" style="margin-top:0;opacity:0.45;" disabled>Confirm ${side}</button>
      </div>
      <button type="button" id="smcSkipOnceBtn" class="soft-aux-link" style="display:block;margin:10px auto 0;">Skip checklist once</button>
    </div>`;
    wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
    document.body.appendChild(wrap);

    const chks = Array.from(wrap.querySelectorAll('.smc-chk'));
    const confirmBtn = wrap.querySelector('#smcConfirmBtn');
    const syncBtn = () => {
      const allOk = chks.every(c => c.checked);
      if (confirmBtn) {
        confirmBtn.disabled = !allOk;
        confirmBtn.style.opacity = allOk ? '1' : '0.45';
      }
    };
    chks.forEach(c => c.addEventListener('change', syncBtn));
    syncBtn();

    wrap.querySelector('#smcCloseBtn')?.addEventListener('click', () => wrap.remove());
    wrap.querySelector('#smcSkipOnceBtn')?.addEventListener('click', () => { wrap.remove(); onProceed(); });
    confirmBtn?.addEventListener('click', () => { wrap.remove(); onProceed(); });
  }

  // -------------------- AUTO ASIA/LONDON/NY SESSION BOXES + PDH/PDL TOGGLE --------------------
  function syncAutoSessionsUi() {
    const on = Boolean(TVStore.indicators?.sessions?.enabled || TVStore.indicators?.pdhl?.enabled);
    const pill = document.getElementById('quickSessionsToggleBtn');
    const tog = document.getElementById('autoSessionsToggle');
    pill?.classList.toggle('active', on);
    if (tog) tog.checked = on;
  }

  function setAutoSessionsEnabled(enable) {
    if (TVStore.indicators?.sessions) TVStore.indicators.sessions.enabled = enable;
    if (TVStore.indicators?.pdhl) TVStore.indicators.pdhl.enabled = enable;
    TVStore.saveIndicators?.();
    if (typeof applyStudiesToVisiblePanes === 'function') applyStudiesToVisiblePanes();
    else panes.forEach(p => p.scheduleOverlayDraw?.());
    syncAutoSessionsUi();
    showToast(enable ? 'Auto Session Boxes + PDH/PDL ON' : 'Auto Session Boxes + PDH/PDL OFF');
  }

  (function initV12Toggles() {
    const smcTog = document.getElementById('preTradeChecklistToggle');
    if (smcTog) {
      smcTog.checked = isPreTradeChecklistEnabled();
      smcTog.onchange = () => {
        try { localStorage.setItem(SMC_CHECKLIST_KEY, smcTog.checked ? '1' : '0'); } catch (_) {}
        showToast(smcTog.checked ? 'Pre-Trade SMC Checklist ON' : 'Pre-Trade SMC Checklist OFF');
      };
    }
    const sessTog = document.getElementById('autoSessionsToggle');
    if (sessTog) {
      sessTog.onchange = () => setAutoSessionsEnabled(sessTog.checked);
    }
    document.getElementById('quickSessionsToggleBtn')?.addEventListener('click', () => {
      const cur = Boolean(TVStore.indicators?.sessions?.enabled || TVStore.indicators?.pdhl?.enabled);
      setAutoSessionsEnabled(!cur);
    });
    syncAutoSessionsUi();
  })();

  // -------------------- 1-TAP IN-APP AUTO-UPDATER (GITHUB RELEASES) --------------------
  async function checkNoxAlgoUpdates() {
    showToast('Checking GitHub Releases...');
    const curVer = window.NoxAndroid?.getAppVersion?.() || '12.0';
    try {
      const res = await fetch('https://api.github.com/repos/noxalgo1-art/Nox/releases/latest', { cache: 'no-store' });
      if (!res.ok) {
        const actionsUrl = 'https://github.com/noxalgo1-art/Nox/actions';
        if (confirm(`Installed: NoxAlgo V${curVer}\nNo GitHub Release published yet (HTTP ${res.status}). Open GitHub Actions?`)) {
          window.open(actionsUrl, '_blank');
        }
        return;
      }
      const rel = await res.json();
      const title = rel.name || rel.tag_name || 'Latest Release';
      const published = String(rel.published_at || '').slice(0, 16).replace('T', ' ');
      const apkAsset = (rel.assets || []).find(a => String(a.name || '').toLowerCase().endsWith('.apk'));
      const dlUrl = apkAsset?.browser_download_url || rel.html_url;

      const wrap = document.createElement('div');
      wrap.className = 'modal-backdrop open';
      wrap.style.zIndex = '9700';
      wrap.innerHTML = `<div class="modal-card" style="max-width:370px;width:92%;padding:18px;">
        <strong style="font-size:16px;">NoxAlgo Update Check</strong>
        <p style="font-size:12.5px;color:var(--text-muted);margin:10px 0 14px;line-height:1.5;">
          Installed: <strong style="color:var(--text-primary);">V${curVer}</strong><br>
          Latest Release: <strong style="color:var(--text-primary);">${title}</strong><br>
          Published: ${published || 'Recent'} UTC
        </p>
        <button type="button" id="btnInstallLatestApk" class="soft-pill-action primary" style="margin-top:0;">⬇ Download &amp; Install APK</button>
        <button type="button" id="btnCloseUpdModal" class="soft-pill-action">Close</button>
      </div>`;
      wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
      document.body.appendChild(wrap);
      wrap.querySelector('#btnCloseUpdModal')?.addEventListener('click', () => wrap.remove());
      wrap.querySelector('#btnInstallLatestApk')?.addEventListener('click', () => {
        wrap.remove();
        if (apkAsset && window.NoxAndroid?.downloadAndInstallApk) {
          window.NoxAndroid.downloadAndInstallApk(dlUrl, apkAsset.name || 'NoxAlgo.apk');
          showToast('Downloading APK — installer will open automatically!');
        } else {
          window.open(dlUrl, '_blank');
        }
      });
    } catch (e) {
      showToast('Update check failed: ' + (e?.message || 'offline'));
    }
  }

  // -------------------- SYSTEM HEALTH DIAGNOSTICS --------------------
  async function openNoxAlgoHealthModal() {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop open';
    wrap.style.zIndex = '9700';
    wrap.innerHTML = `<div class="modal-card" style="max-width:390px;width:93%;padding:18px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <strong style="font-size:15px;">System Health Diagnostics</strong>
        <button type="button" class="tv-top-icon" id="closeHealthBtn" style="width:30px;height:30px;">✕</button>
      </div>
      <div id="healthRowsBox" style="font-size:12px;color:var(--text-muted);">Running live checks...</div>
    </div>`;
    wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
    document.body.appendChild(wrap);
    wrap.querySelector('#closeHealthBtn')?.addEventListener('click', () => wrap.remove());

    const checks = [];
    const curUser = TVFirebase?.auth?.currentUser;
    checks.push(['Firebase Cloud Sync', curUser ? `OK (${curUser.email})` : 'Guest (Local only)', Boolean(curUser)]);
    checks.push(['Biometric Sensor', window.NoxAndroid?.isBiometricAvailable?.() ? 'READY' : 'Unavailable / Web', Boolean(window.NoxAndroid?.isBiometricAvailable?.())]);
    checks.push(['Notifications', window.NoxAndroid?.isNotificationAllowed?.() ? 'ALLOWED' : 'Not granted', Boolean(window.NoxAndroid?.isNotificationAllowed?.())]);
    checks.push(['Visual Trade Journal', `${loadVisualJournal().length} trades saved`, true]);
    const dg = window.NoxDisciplineGuardian?.getState?.();
    checks.push(['Discipline Guardian', dg?.isLocked ? `LOCKED (${dg.remainingMin}m)` : `Active (${dg?.consecutiveSl || 0} SL today)`, !dg?.isLocked]);
    checks.push(['Red News Feed', cachedNewsEvents.length ? `${cachedNewsEvents.length} events loaded` : 'Checking...', cachedNewsEvents.length > 0]);

    const t0 = performance.now();
    let bridgeOk = false;
    try {
      const br = await fetch('http://127.0.0.1:8765/ping', { cache: 'no-store' });
      bridgeOk = br.ok;
    } catch (_) {}
    checks.push(['Nox AI Local Bridge (:8765)', bridgeOk ? `ONLINE (${Math.round(performance.now() - t0)}ms)` : 'Standby / Web mode', bridgeOk]);

    const box = wrap.querySelector('#healthRowsBox');
    if (box) {
      box.innerHTML = checks.map(([lbl, val, ok]) => `
        <div class="health-row">
          <span style="color:var(--text-primary);font-weight:600;">${lbl}</span>
          <span style="color:${ok ? '#089981' : '#EF5E3C'};font-weight:700;">${ok ? '● ' : '○ '}${val}</span>
        </div>`).join('');
    }
  }

  document.getElementById('menuCheckUpdatesBtn')?.addEventListener('click', checkNoxAlgoUpdates);
  document.getElementById('menuHealthCheckBtn')?.addEventListener('click', openNoxAlgoHealthModal);
  const verBadge = document.getElementById('menuAppVersionBadge');
  if (verBadge) verBadge.textContent = 'V' + (window.NoxAndroid?.getAppVersion?.() || '12.0');

})();
