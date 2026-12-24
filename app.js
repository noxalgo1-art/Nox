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

    // Make Tool Settings Bar (#objectEditBar) Long-Press Movable from ANYWHERE on the bar (zero horizontal slide!)
    const objBarEl = document.getElementById('objectEditBar');
    if (objBarEl && !objBarEl.dataset.barLongPressBound) {
      objBarEl.dataset.barLongPressBound = '1';
      const storageKey = 'tvfb_wpos_objectEditBar';
      let lpTimer = null;
      let lpActive = false;
      let lpStartX = 0, lpStartY = 0;
      let lpOrigLeft = 0, lpOrigTop = 0;
      let suppressClickUntil = 0;

      const cancelLp = () => {
        if (lpTimer) { clearTimeout(lpTimer); lpTimer = null; }
      };

      const startLpDrag = (cx, cy) => {
        const parent = objBarEl.offsetParent || document.getElementById('chartStage') || document.body;
        const elRect = objBarEl.getBoundingClientRect();
        const pRect = parent.getBoundingClientRect();
        lpOrigLeft = elRect.left - pRect.left;
        lpOrigTop = elRect.top - pRect.top;
        objBarEl.style.left = lpOrigLeft + 'px';
        objBarEl.style.top = lpOrigTop + 'px';
        objBarEl.style.right = 'auto';
        objBarEl.style.bottom = 'auto';
        objBarEl.style.transform = 'none';
        objBarEl.classList.add('lp-dragging');
        lpActive = true;
        lpStartX = cx;
        lpStartY = cy;
        hapticTick(25);
      };

      const moveLpDrag = (cx, cy, e) => {
        if (lpActive) {
          if (e && e.cancelable) e.preventDefault();
          const parent = objBarEl.offsetParent || document.getElementById('chartStage') || document.body;
          const maxX = Math.max(0, (parent.clientWidth || window.innerWidth) - objBarEl.offsetWidth);
          const maxY = Math.max(0, (parent.clientHeight || window.innerHeight) - objBarEl.offsetHeight);
          const nx = Math.max(0, Math.min(maxX, lpOrigLeft + (cx - lpStartX)));
          const ny = Math.max(0, Math.min(maxY, lpOrigTop + (cy - lpStartY)));
          objBarEl.style.left = nx + 'px';
          objBarEl.style.top = ny + 'px';
          return;
        }
        if (lpTimer && Math.hypot(cx - lpStartX, cy - lpStartY) > 10) {
          cancelLp();
        }
      };

      const finishLpDrag = () => {
        cancelLp();
        if (!lpActive) return;
        lpActive = false;
        suppressClickUntil = Date.now() + 380;
        objBarEl.classList.remove('lp-dragging');
        try {
          const mode = getOrientationMode();
          const existing = JSON.parse(localStorage.getItem(storageKey) || 'null') || {};
          const map = (existing && typeof existing === 'object' && !Array.isArray(existing)) ? existing : {};
          map[mode] = { left: parseFloat(objBarEl.style.left) || 0, top: parseFloat(objBarEl.style.top) || 0 };
          localStorage.setItem(storageKey, JSON.stringify(map));
        } catch (_) {}
      };

      objBarEl.addEventListener('touchstart', (e) => {
        if (!e.touches[0] || e.target.closest('.drag-grip')) return;
        lpStartX = e.touches[0].clientX;
        lpStartY = e.touches[0].clientY;
        cancelLp();
        lpTimer = setTimeout(() => startLpDrag(lpStartX, lpStartY), 320);
      }, { passive: true });

      objBarEl.addEventListener('touchmove', (e) => {
        if (!e.touches[0]) return;
        moveLpDrag(e.touches[0].clientX, e.touches[0].clientY, e);
      }, { passive: false });

      objBarEl.addEventListener('touchend', finishLpDrag);
      objBarEl.addEventListener('touchcancel', finishLpDrag);

      objBarEl.addEventListener('mousedown', (e) => {
        if (e.button !== 0 || e.target.closest('.drag-grip')) return;
        lpStartX = e.clientX;
        lpStartY = e.clientY;
        cancelLp();
        lpTimer = setTimeout(() => startLpDrag(lpStartX, lpStartY), 320);
      });
      window.addEventListener('mousemove', (e) => {
        if (lpActive || lpTimer) moveLpDrag(e.clientX, e.clientY, e);
      });
      window.addEventListener('mouseup', finishLpDrag);

      objBarEl.addEventListener('click', (e) => {
        if (lpActive || Date.now() < suppressClickUntil) {
          e.preventDefault();
          e.stopPropagation();
        }
      }, true);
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
    const execBtn = document.getElementById('objExecTradeBtn');
    if (execBtn) {
      execBtn.classList.toggle('hidden', !isPos);
      if (isPos) {
        const paperAcc = window.NoxPaperTrade?.getAccount?.();
        const linkedOpen = d.linkedTradeId && (
          (paperAcc?.positions || []).some(x => x.id === d.linkedTradeId) ||
          (paperAcc?.pending || []).some(x => x.id === d.linkedTradeId)
        );
        if (!linkedOpen && d.linkedTradeId) delete d.linkedTradeId;
        execBtn.classList.toggle('is-live', Boolean(linkedOpen));
        execBtn.classList.toggle('sell-mode', !linkedOpen && d.type === 'short');
        execBtn.textContent = linkedOpen ? '● LIVE' : (d.type === 'long' ? '▶ Buy' : '▶ Sell');
      }
    }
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
      fibLevelsCfg: Array.isArray(d.fibLevelsCfg) ? d.fibLevelsCfg.map(x => ({ ...x })) : null,
      fibTrendline: d.fibTrendline !== false,
      fibBgFill: d.fibBgFill !== false,
      fibBgOpacity: d.fibBgOpacity ?? 0.10,
      fibShowPrices: d.fibShowPrices !== false,
      fibShowLevels: d.fibShowLevels !== false,
      fibReverse: !!d.fibReverse,
      fibLabelPos: d.fibLabelPos || 'left',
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
    if (Array.isArray(snap.fibLevelsCfg)) d.fibLevelsCfg = snap.fibLevelsCfg.map(x => ({ ...x }));
    if (snap.fibTrendline !== undefined) d.fibTrendline = snap.fibTrendline !== false;
    if (snap.fibBgFill !== undefined) d.fibBgFill = snap.fibBgFill !== false;
    if (snap.fibBgOpacity !== undefined) d.fibBgOpacity = Number(snap.fibBgOpacity);
    if (snap.fibShowPrices !== undefined) d.fibShowPrices = snap.fibShowPrices !== false;
    if (snap.fibShowLevels !== undefined) d.fibShowLevels = snap.fibShowLevels !== false;
    if (snap.fibReverse !== undefined) d.fibReverse = !!snap.fibReverse;
    if (snap.fibLabelPos) d.fibLabelPos = snap.fibLabelPos;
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
    objEditBar?.classList.add('show'); p.syncOverlayInteractivity(); setTimeout(clampMovableWidgetsInBounds, 15);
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
      const isRetrace = d.type === 'fib';
      const fibHelper = window.TVFibHelper;
      let workingLvls = fibHelper
        ? fibHelper.normalizeFibLevelsCfg(d, d.color)
        : [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1].map(v => ({ v, on: true, color: '#787B86' }));

      const renderRows = () => {
        const listEl = box.querySelector('#deFibRowsList');
        if (!listEl) return;
        listEl.innerHTML = workingLvls.map((item, idx) => `
          <div class="fib-edit-row" data-fib-row="${idx}">
            <input type="checkbox" class="fib-r-on" ${item.on ? 'checked' : ''} />
            <input type="number" class="fib-r-val" value="${item.v}" step="any" placeholder="0.618" />
            <input type="color" class="fib-r-col" value="${item.color && item.color.startsWith('#') ? item.color : '#787B86'}" />
            <button type="button" class="fib-r-del" data-del-fib="${idx}" title="Remove Level">✕</button>
          </div>
        `).join('');

        const pushLiveFibPreview = () => {
          d.fibLevelsCfg = workingLvls.map(x => ({ ...x }));
          d.fibLevels = workingLvls.filter(x => x.on).map(x => x.v);
          if (isRetrace) {
            const tC = box.querySelector('#deFibTrendChk');
            const bgC = box.querySelector('#deFibBgChk');
            const prC = box.querySelector('#deFibPricesChk');
            const lvC = box.querySelector('#deFibLevelsChk');
            const rvC = box.querySelector('#deFibRevChk');
            const lkC = box.querySelector('#deFibLockChk');
            const opR = box.querySelector('#deFibOpRange');
            const lpS = box.querySelector('#deFibLblPosSel');
            if (tC) d.fibTrendline = !!tC.checked;
            if (bgC) d.fibBgFill = !!bgC.checked;
            if (prC) d.fibShowPrices = !!prC.checked;
            if (lvC) d.fibShowLevels = !!lvC.checked;
            if (rvC) d.fibReverse = !!rvC.checked;
            if (lkC) d.locked = !!lkC.checked;
            if (opR) d.fibBgOpacity = Math.max(0, Math.min(0.42, (Number(opR.value) || 0) / 100));
            if (lpS) d.fibLabelPos = lpS.value || 'left';
            d.cleanFibLabels = false;
          }
          const paneCur = activePane();
          paneCur?.saveDrawings?.();
          paneCur?.scheduleOverlayDraw?.();
        };
        box._pushLiveFibPreview = pushLiveFibPreview;

        listEl.querySelectorAll('.fib-edit-row').forEach((row) => {
          const i = Number(row.dataset.fibRow);
          row.querySelector('.fib-r-on')?.addEventListener('change', (e) => {
            workingLvls[i].on = !!e.target.checked;
            pushLiveFibPreview();
          });
          row.querySelector('.fib-r-val')?.addEventListener('input', (e) => {
            const n = parseFloat(e.target.value);
            if (isFinite(n)) { workingLvls[i].v = n; pushLiveFibPreview(); }
          });
          row.querySelector('.fib-r-col')?.addEventListener('input', (e) => {
            workingLvls[i].color = e.target.value;
            pushLiveFibPreview();
          });
          row.querySelector('.fib-r-del')?.addEventListener('click', () => {
            if (workingLvls.length <= 1) { showToast('Keep at least 1 level'); return; }
            workingLvls.splice(i, 1);
            renderRows();
            pushLiveFibPreview();
          });
        });
        box._getWorkingFibLevels = () => {
          const out = [];
          listEl.querySelectorAll('.fib-edit-row').forEach((row) => {
            const on = !!row.querySelector('.fib-r-on')?.checked;
            const v = parseFloat(row.querySelector('.fib-r-val')?.value);
            const color = row.querySelector('.fib-r-col')?.value || '#787B86';
            if (isFinite(v)) out.push({ v, on, color });
          });
          return out;
        };
      };

      const bgOpPct = Math.round((d.fibBgOpacity != null ? Number(d.fibBgOpacity) : 0.10) * 100);
      box.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;">
          <div class="sec-cap" style="margin:0;">FIBONACCI LEVELS (EDIT / ADD)</div>
          <div style="display:flex;gap:5px;">
            <button type="button" class="obj-btn on" id="deFibAddLvlBtn" style="height:24px;padding:0 9px;font-size:11px;">+ Add Level</button>
            <button type="button" class="obj-btn" id="deFibResetBtn" style="height:24px;padding:0 8px;font-size:11px;">Reset</button>
          </div>
        </div>
        <div id="deFibRowsList" class="fib-rows-list"></div>
        ${isRetrace ? `
          <div class="fib-opts-grid">
            <label class="chk-row" style="font-size:11px;"><input type="checkbox" id="deFibTrendChk" ${d.fibTrendline !== false ? 'checked' : ''} /> <span>Trend Line</span></label>
            <label class="chk-row" style="font-size:11px;"><input type="checkbox" id="deFibBgChk" ${d.fibBgFill !== false ? 'checked' : ''} /> <span>Background</span></label>
            <label class="chk-row" style="font-size:11px;"><input type="checkbox" id="deFibPricesChk" ${d.fibShowPrices !== false ? 'checked' : ''} /> <span>Show Prices</span></label>
            <label class="chk-row" style="font-size:11px;"><input type="checkbox" id="deFibLevelsChk" ${d.fibShowLevels !== false ? 'checked' : ''} /> <span>Show Levels</span></label>
            <label class="chk-row" style="font-size:11px;"><input type="checkbox" id="deFibRevChk" ${d.fibReverse ? 'checked' : ''} /> <span>Reverse</span></label>
            <label class="chk-row" style="font-size:11px;"><input type="checkbox" id="deFibLockChk" ${d.locked ? 'checked' : ''} /> <span>Lock Endpoints</span></label>
          </div>
          <div class="form-row" style="margin-top:4px;">
            <span style="font-size:11px;">Bg Opacity (<strong id="deFibOpVal">${bgOpPct}%</strong>)</span>
            <input type="range" id="deFibOpRange" min="0" max="35" value="${bgOpPct}" style="width:120px;" />
          </div>
          <div class="form-row" style="margin-top:4px;">
            <span style="font-size:11px;">Labels Position</span>
            <select id="deFibLblPosSel" class="ticket-inp" style="max-width:110px;padding:4px 8px;font-size:11px;">
              <option value="left" ${(d.fibLabelPos || 'left') === 'left' ? 'selected' : ''}>Left</option>
              <option value="center" ${d.fibLabelPos === 'center' ? 'selected' : ''}>Center</option>
              <option value="right" ${d.fibLabelPos === 'right' ? 'selected' : ''}>Right</option>
            </select>
          </div>
          <label class="chk-row" style="font-size:11px;margin-top:4px;"><input type="checkbox" id="deFibSaveDefChk" /> <span>Save as default for all new Fibs</span></label>
        ` : ''}
      `;
      renderRows();

      ['#deFibTrendChk', '#deFibBgChk', '#deFibPricesChk', '#deFibLevelsChk', '#deFibRevChk', '#deFibLockChk', '#deFibLblPosSel'].forEach(sel => {
        box.querySelector(sel)?.addEventListener('change', () => box._pushLiveFibPreview?.());
      });
      box.querySelector('#deFibOpRange')?.addEventListener('input', (e) => {
        const lbl = box.querySelector('#deFibOpVal');
        if (lbl) lbl.textContent = `${e.target.value}%`;
        box._pushLiveFibPreview?.();
      });
      box.querySelector('#deFibAddLvlBtn')?.addEventListener('click', () => {
        const palette = ['#2962FF', '#F59E0B', '#9C27B0', '#009688', '#F44336', '#06B6D4'];
        workingLvls.push({ v: 0.705, on: true, color: palette[workingLvls.length % palette.length] });
        renderRows();
        box._pushLiveFibPreview?.();
        const inputs = box.querySelectorAll('.fib-r-val');
        const lastInp = inputs[inputs.length - 1];
        if (lastInp) { lastInp.focus(); lastInp.select(); }
      });
      box.querySelector('#deFibResetBtn')?.addEventListener('click', () => {
        workingLvls = (fibHelper?.DEFAULT_LEVELS || []).map(x => ({ ...x }));
        renderRows();
        box._pushLiveFibPreview?.();
        showToast('Reset to TradingView Fib defaults');
      });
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
    const isExtendable = isLineLike || d.type === 'fib' || d.type === 'fibext';
    const isFillable = ['rect', 'rotated_rect', 'circle', 'ellipse', 'triangle', 'triangle_pattern', 'polyline', 'sector', 'channel', 'regression_trend', 'pricerange', 'fixed_volume_profile', 'anchored_volume_profile', 'table'].includes(d.type);
    document.getElementById('deTabInputsBtn')?.classList.toggle('hidden', !isPos);
    const deStrokeRow = document.getElementById('deStrokeRow'), deFillRow = document.getElementById('deFillRow');
    const deExtendRow = document.getElementById('deExtendRow'), deTrendExtrasRow = document.getElementById('deTrendExtrasRow');
    const dePosExtraBox = document.getElementById('dePositionExtraBox');
    if (deStrokeRow) deStrokeRow.style.display = isPos ? 'none' : 'flex';
    if (deFillRow) deFillRow.style.display = isFillable ? 'flex' : 'none';
    if (deExtendRow) deExtendRow.style.display = isExtendable ? 'flex' : 'none';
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
      const toolSpecBox = document.getElementById('deToolCustomSettingsBox');
      if (toolSpecBox && typeof toolSpecBox._getWorkingFibLevels === 'function' && ['fib', 'fibext', 'fibchannel', 'fib_circles'].includes(d.type)) {
        const editedLvls = toolSpecBox._getWorkingFibLevels();
        if (editedLvls.length) {
          d.fibLevelsCfg = editedLvls;
          d.fibLevels = editedLvls.filter(x => x.on).map(x => x.v);
        }
        if (d.type === 'fib') {
          const tChk = document.getElementById('deFibTrendChk');
          const bgChk = document.getElementById('deFibBgChk');
          const prChk = document.getElementById('deFibPricesChk');
          const lvChk = document.getElementById('deFibLevelsChk');
          const rvChk = document.getElementById('deFibRevChk');
          const lkChk = document.getElementById('deFibLockChk');
          const opRng = document.getElementById('deFibOpRange');
          const lpSel = document.getElementById('deFibLblPosSel');
          const sdChk = document.getElementById('deFibSaveDefChk');
          if (tChk) d.fibTrendline = !!tChk.checked;
          if (bgChk) d.fibBgFill = !!bgChk.checked;
          if (prChk) d.fibShowPrices = !!prChk.checked;
          if (lvChk) d.fibShowLevels = !!lvChk.checked;
          if (rvChk) d.fibReverse = !!rvChk.checked;
          if (lkChk) d.locked = !!lkChk.checked;
          if (opRng) d.fibBgOpacity = Math.max(0, Math.min(0.42, (Number(opRng.value) || 0) / 100));
          if (lpSel) d.fibLabelPos = lpSel.value || 'left';
          d.cleanFibLabels = false;
          if (sdChk && sdChk.checked) {
            try {
              localStorage.setItem('nox_tv_fib_default_v1', JSON.stringify({
                levels: d.fibLevelsCfg,
                fibTrendline: d.fibTrendline,
                fibBgFill: d.fibBgFill,
                fibBgOpacity: d.fibBgOpacity,
                fibShowPrices: d.fibShowPrices,
                fibShowLevels: d.fibShowLevels,
                fibReverse: d.fibReverse,
                fibLabelPos: d.fibLabelPos,
                extLeft: !!d.extLeft,
                extRight: !!d.extRight
              }));
            } catch (_) {}
          }
        }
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
      d.fontSize = fsBtn ? Number(fsBtn.dataset.fs) : (d.type === 'fib' ? 8.5 : 12);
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

  function getIndicatorPrimaryColor(key, cfg) {
    if (!cfg) return '#2962FF';
    return cfg.color || cfg.bullColor || cfg.upperColor || cfg.pdhColor || cfg.tenkanColor || cfg.pColor || cfg.macdColor || cfg.kColor || cfg.upColor || cfg.london?.color || cfg.londonKz?.color || '#EF5E3C';
  }

  function formatIndicatorDisplayTitle(item, cfg) {
    const k = item.key;
    if (k === 'sessions') return `Sessions (${cfg.tz || 'IST'})`;
    if (k === 'killzones') return `Killzones (${cfg.tz || 'IST'})`;
    if (k === 'pdhl') return 'PDH / PDL';
    if (k === 'dol') return 'DOL Liquidity';
    if (k.startsWith('custom_ema_') || k.startsWith('custom_sma_') || k.startsWith('custom_wma_')) {
      const knd = String(cfg.kind || (k.startsWith('custom_sma_') ? 'SMA' : (k.startsWith('custom_wma_') ? 'WMA' : 'EMA'))).toUpperCase();
      return `${knd} (${cfg.period || 21})`;
    }
    if (k.startsWith('ema')) return `EMA (${cfg.period || 20})`;
    if (k.startsWith('sma')) return `SMA (${cfg.period || 20})`;
    if (k === 'supertrend') return `Supertrend (${cfg.period || 10}, ${cfg.mult || 3})`;
    if (k === 'bb') return `BB (${cfg.period || 20}, ${cfg.mult || 2})`;
    if (k === 'donchian') return `Donchian (${cfg.period || 20})`;
    if (k === 'keltner') return `Keltner (${cfg.period || 20}, ${cfg.mult || 2})`;
    if (k === 'ichimoku') return `Ichimoku (${cfg.conv || 9}, ${cfg.base || 26})`;
    if (k === 'rsi') return `RSI (${cfg.period || 14})`;
    if (k === 'macd') return `MACD (${cfg.fast || 12}, ${cfg.slow || 26}, ${cfg.signal || 9})`;
    if (k === 'stoch') return `Stoch (${cfg.kPeriod || 14}, ${cfg.dPeriod || 3})`;
    if (k === 'atr') return `ATR (${cfg.period || 14})`;
    if (k === 'adx') return `ADX (${cfg.period || 14})`;
    if (k === 'vwap') return cfg.resetDaily === false ? 'VWAP (All)' : 'VWAP';
    return item.name.split(' (')[0];
  }

  function renderChartIndicatorLegend() {
    const box = document.getElementById('chartIndLegend');
    if (!box) return;
    const p = activePane();
    const vals = p?.latestIndicatorValues || {};
    const getAllIndicatorItems = () => {
      const base = [...TVStore.indicatorCatalog];
      Object.keys(TVStore.indicators || {}).forEach(k => {
        if (k.startsWith('custom_ema_') || k.startsWith('custom_sma_') || k.startsWith('custom_wma_')) {
          const c = TVStore.indicators[k];
          const knd = String(c?.kind || 'EMA').toUpperCase();
          base.push({ key: k, name: `${knd} (${c?.period || 21})`, cat: 'Trend', desc: `Custom ${knd} Moving Average`, custom: true });
        }
      });
      return base;
    };
    const activeItems = getAllIndicatorItems().filter(item => TVStore.indicators[item.key]?.enabled);
    if (!activeItems.length) {
      box.innerHTML = '';
      return;
    }
    box.innerHTML = activeItems.map(item => {
      const cfg = TVStore.indicators[item.key];
      const title = formatIndicatorDisplayTitle(item, cfg);
      const col = getIndicatorPrimaryColor(item.key, cfg);
      const valStr = (!cfg.hidden && vals[item.key]) ? vals[item.key] : '';
      return `<div class="ind-leg-pill ${cfg.hidden ? 'is-hidden' : ''}" data-leg-key="${item.key}">
        <span class="ind-leg-dot" style="background:${col};"></span>
        <span class="ind-leg-name">${title}</span>
        ${valStr ? `<span class="ind-leg-val">${valStr}</span>` : ''}
        <button type="button" class="ind-leg-btn" data-leg-edit="${item.key}" title="Edit Settings">⚙</button>
        <button type="button" class="ind-leg-btn" data-leg-eye="${item.key}" title="${cfg.hidden ? 'Show' : 'Hide'}">${cfg.hidden ? '◌' : '◉'}</button>
        <button type="button" class="ind-leg-btn" data-leg-del="${item.key}" title="Remove">✕</button>
      </div>`;
    }).join('');

    box.querySelectorAll('[data-leg-edit]').forEach(btn => {
      btn.onclick = (e) => { e.stopPropagation(); openIndicatorSettingsModal(btn.dataset.legEdit); };
    });
    box.querySelectorAll('[data-leg-eye]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const k = btn.dataset.legEye;
        if (!TVStore.indicators[k]) return;
        TVStore.indicators[k].hidden = !TVStore.indicators[k].hidden;
        TVStore.saveIndicators();
        applyStudiesToVisiblePanes();
      };
    });
    box.querySelectorAll('[data-leg-del]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const k = btn.dataset.legDel;
        if (!TVStore.indicators[k]) return;
        if (k.startsWith('custom_')) TVStore.deleteCustomMA(k);
        else { TVStore.indicators[k].enabled = false; TVStore.indicators[k].hidden = false; }
        TVStore.saveIndicators();
        applyStudiesToVisiblePanes();
        renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || '');
        if (typeof syncAutoSessionsUi === 'function') syncAutoSessionsUi();
      };
    });
  }

  function applyStudiesToVisiblePanes() {
    panes.forEach(p => { if (!p.el.classList.contains('hidden')) p.syncIndicators(); });
    renderChartIndicatorLegend();
  }

  function openIndicatorSettingsModal(key) {
    const isCustomMa = key.startsWith('custom_ema_') || key.startsWith('custom_sma_') || key.startsWith('custom_wma_');
    const cfg = TVStore.indicators[key];
    if (!cfg) return;
    const item = TVStore.indicatorCatalog.find(x => x.key === key) || (isCustomMa
      ? { key, name: `${cfg.kind || 'EMA'} (${cfg.period || 21})`, desc: `Custom ${cfg.kind || 'EMA'} Moving Average` }
      : null);
    if (!item) return;

    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop open';
    wrap.style.zIndex = '9760';

    const numRow = (id, label, val, min, max, step = 1) => `
      <div class="ind-stg-row">
        <span>${label}</span>
        <input type="number" id="${id}" value="${val}" min="${min}" max="${max}" step="${step}" />
      </div>`;
    const colorRow = (id, label, val) => `
      <div class="ind-stg-row">
        <span>${label}</span>
        <input type="color" id="${id}" value="${val || '#2962FF'}" />
      </div>`;
    const toggleRow = (id, label, checked) => `
      <div class="ind-stg-row">
        <span>${label}</span>
        <label class="tv-toggle"><input type="checkbox" id="${id}" ${checked ? 'checked' : ''} /><span class="tv-toggle-slider"></span></label>
      </div>`;
    const sourceRow = (id, val) => `
      <div class="ind-stg-row">
        <span>Source</span>
        <select id="${id}">
          ${['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4'].map(s => `<option value="${s}" ${val === s ? 'selected' : ''}>${s.toUpperCase()}</option>`).join('')}
        </select>
      </div>`;
    const sessCard = (sk, obj) => `
      <div class="ind-sess-card">
        <div class="ind-sess-top">
          <label style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:13px;">
            <input type="checkbox" id="is_${sk}_on" ${obj.on !== false ? 'checked' : ''} style="width:16px;height:16px;accent-color:var(--soft-accent);" />
            <span>${obj.label}</span>
          </label>
          <input type="color" id="is_${sk}_col" value="${obj.color || '#6366F1'}" style="width:32px;height:24px;border-radius:7px;border:1px solid var(--soft-border);background:transparent;" />
        </div>
        <div class="ind-sess-times">
          <label>Start Time <input type="time" id="is_${sk}_start" value="${obj.start || '05:30'}" /></label>
          <label>End Time <input type="time" id="is_${sk}_end" value="${obj.end || '13:30'}" /></label>
        </div>
      </div>`;

    let fieldsHtml = '';

    if (key === 'sessions') {
      fieldsHtml = `
        <div class="ind-stg-row">
          <span>Session Timezone</span>
          <select id="is_tz">
            <option value="IST" ${(cfg.tz || 'IST') === 'IST' ? 'selected' : ''}>IST (+05:30 India)</option>
            <option value="UTC" ${cfg.tz === 'UTC' ? 'selected' : ''}>UTC (+00:00)</option>
            <option value="NY" ${cfg.tz === 'NY' ? 'selected' : ''}>New York (EST)</option>
          </select>
        </div>
        ${numRow('is_opacity', 'Box Opacity (0.04–0.45)', cfg.opacity ?? 0.14, 0.04, 0.45, 0.02)}
        ${toggleRow('is_labels', 'Show Session Names', cfg.showLabels !== false)}
        ${toggleRow('is_hl', 'Show High / Low Prices', cfg.showHighLow !== false)}
        ${toggleRow('is_mid', 'Show 50% Midline', !!cfg.showMidline)}
        ${toggleRow('is_ext', 'Extend Latest High/Low Right', !!cfg.extendRight)}
        ${sessCard('asia', cfg.asia)}
        ${sessCard('london', cfg.london)}
        ${sessCard('ny', cfg.ny)}
        ${sessCard('sydney', cfg.sydney)}
      `;
    } else if (key === 'killzones') {
      fieldsHtml = `
        <div class="ind-stg-row">
          <span>Killzone Timezone</span>
          <select id="is_tz">
            <option value="IST" ${(cfg.tz || 'IST') === 'IST' ? 'selected' : ''}>IST (+05:30 India)</option>
            <option value="UTC" ${cfg.tz === 'UTC' ? 'selected' : ''}>UTC (+00:00)</option>
            <option value="NY" ${cfg.tz === 'NY' ? 'selected' : ''}>New York (EST)</option>
          </select>
        </div>
        ${numRow('is_opacity', 'Shade Opacity (0.03–0.40)', cfg.opacity ?? 0.10, 0.03, 0.40, 0.02)}
        ${toggleRow('is_labels', 'Show Killzone Labels', cfg.showLabels !== false)}
        ${sessCard('asiaKz', cfg.asiaKz)}
        ${sessCard('londonKz', cfg.londonKz)}
        ${sessCard('nyAmKz', cfg.nyAmKz)}
        ${sessCard('nyPmKz', cfg.nyPmKz)}
      `;
    } else if (key === 'dol') {
      fieldsHtml = `
        ${toggleRow('is_dolClear', 'Auto-Clear Swept Liquidity', cfg.autoClearSwept !== false)}
        ${toggleRow('is_dolWk', 'Prev Week High/Low (PWH/PWL)', cfg.showWeekly !== false)}
        ${toggleRow('is_dolWo', 'Weekly Open (WO)', cfg.showWeeklyOpen !== false)}
        ${toggleRow('is_dolNy', 'NY Midnight Open (NY MO)', cfg.showNyOpen !== false)}
        ${toggleRow('is_dolAsia', 'Asia High / Low', cfg.showAsiaHL !== false)}
        ${toggleRow('is_dolLdn', 'London High / Low', cfg.showLondonHL !== false)}
        ${colorRow('is_color', 'Ray Color', cfg.color || '#F59E0B')}
        ${numRow('is_lw', 'Line Width (1–3)', cfg.lineWidth || 1.15, 0.8, 3, 0.15)}
      `;
    } else if (key === 'pdhl') {
      fieldsHtml = `
        ${toggleRow('is_pdh', 'Show Prev Day High (PDH)', cfg.showPdh !== false)}
        ${toggleRow('is_pdl', 'Show Prev Day Low (PDL)', cfg.showPdl !== false)}
        ${toggleRow('is_mid', 'Show Prev Day 50% Midline', !!cfg.showMid)}
        ${toggleRow('is_dash', 'Dashed Lines', cfg.dash !== false)}
        ${colorRow('is_pdhCol', 'PDH Color', cfg.pdhColor || '#F23645')}
        ${colorRow('is_pdlCol', 'PDL Color', cfg.pdlColor || '#089981')}
        ${colorRow('is_midCol', '50% Mid Color', cfg.midColor || '#F59E0B')}
        ${numRow('is_lw', 'Line Width (1–4)', cfg.lineWidth || 1.5, 1, 4, 0.5)}
      `;
    } else if (key.startsWith('ema') || key.startsWith('sma') || isCustomMa) {
      fieldsHtml = `
        ${numRow('is_period', 'Length / Period', cfg.period || 20, 1, 500, 1)}
        ${sourceRow('is_source', cfg.source || 'close')}
        ${colorRow('is_color', 'Line Color', cfg.color || '#2962FF')}
        ${numRow('is_lw', 'Line Width (1–4)', cfg.lineWidth || 1.6, 1, 4, 0.2)}
      `;
    } else if (key === 'supertrend') {
      fieldsHtml = `
        ${numRow('is_period', 'ATR Period', cfg.period || 10, 2, 100, 1)}
        ${numRow('is_mult', 'Factor / Multiplier', cfg.mult || 3, 0.5, 10, 0.2)}
        ${colorRow('is_bullCol', 'Bullish Color', cfg.bullColor || '#089981')}
        ${colorRow('is_bearCol', 'Bearish Color', cfg.bearColor || '#F23645')}
        ${numRow('is_lw', 'Line Width (1–4)', cfg.lineWidth || 2, 1, 4, 0.2)}
      `;
    } else if (key === 'bb' || key === 'keltner') {
      fieldsHtml = `
        ${numRow('is_period', 'Period', cfg.period || 20, 2, 200, 1)}
        ${numRow('is_mult', 'Multiplier', cfg.mult || 2, 0.5, 6, 0.2)}
        ${key === 'bb' ? sourceRow('is_source', cfg.source || 'close') : ''}
        ${colorRow('is_uCol', 'Upper Band Color', cfg.upperColor || '#2962FF')}
        ${colorRow('is_mCol', 'Middle Line Color', cfg.midColor || '#FF9800')}
        ${colorRow('is_lCol', 'Lower Band Color', cfg.lowerColor || '#2962FF')}
        ${numRow('is_lw', 'Line Width (1–4)', cfg.lineWidth || 1.3, 1, 4, 0.2)}
      `;
    } else if (key === 'donchian') {
      fieldsHtml = `
        ${numRow('is_period', 'Lookback Period', cfg.period || 20, 2, 200, 1)}
        ${colorRow('is_uCol', 'Upper Color', cfg.upperColor || '#10B981')}
        ${colorRow('is_mCol', 'Middle Color', cfg.midColor || '#94A3B8')}
        ${colorRow('is_lCol', 'Lower Color', cfg.lowerColor || '#F23645')}
        ${numRow('is_lw', 'Line Width (1–4)', cfg.lineWidth || 1.3, 1, 4, 0.2)}
      `;
    } else if (key === 'ichimoku') {
      fieldsHtml = `
        ${numRow('is_conv', 'Tenkan-sen Period', cfg.conv || 9, 2, 100, 1)}
        ${numRow('is_base', 'Kijun-sen Period', cfg.base || 26, 2, 150, 1)}
        ${numRow('is_spanB', 'Senkou Span B Period', cfg.spanB || 52, 4, 200, 1)}
        ${toggleRow('is_cloud', 'Show Span A & B Lines', cfg.showCloudLines !== false)}
        ${colorRow('is_tCol', 'Tenkan Color', cfg.tenkanColor || '#2962FF')}
        ${colorRow('is_kCol', 'Kijun Color', cfg.kijunColor || '#F23645')}
        ${numRow('is_lw', 'Line Width (1–4)', cfg.lineWidth || 1.4, 1, 4, 0.2)}
      `;
    } else if (key === 'pivots') {
      fieldsHtml = `
        ${toggleRow('is_r2s2', 'Show R2 & S2 Levels', cfg.showR2S2 !== false)}
        ${colorRow('is_pCol', 'Pivot (P) Color', cfg.pColor || '#F59E0B')}
        ${colorRow('is_rCol', 'Resistance (R1/R2) Color', cfg.rColor || '#F23645')}
        ${colorRow('is_sCol', 'Support (S1/S2) Color', cfg.sColor || '#089981')}
        ${numRow('is_lw', 'Line Width (1–4)', cfg.lineWidth || 1.3, 1, 4, 0.2)}
      `;
    } else if (key === 'vwap') {
      fieldsHtml = `
        ${toggleRow('is_reset', 'Reset Daily (Standard Session VWAP)', cfg.resetDaily !== false)}
        ${toggleRow('is_bands', 'Show StdDev Bands', !!cfg.showBands)}
        ${numRow('is_bmult', 'Band Multiplier', cfg.bandMult || 1.5, 0.5, 4, 0.25)}
        ${colorRow('is_color', 'VWAP Color', cfg.color || '#F59E0B')}
        ${colorRow('is_bCol', 'Bands Color', cfg.bandColor || '#38BDF8')}
        ${numRow('is_lw', 'Line Width (1–4)', cfg.lineWidth || 1.8, 1, 4, 0.2)}
      `;
    } else if (key === 'psar') {
      fieldsHtml = `
        ${numRow('is_step', 'Acceleration Step', cfg.step || 0.02, 0.005, 0.2, 0.005)}
        ${numRow('is_maxStep', 'Max Acceleration', cfg.maxStep || 0.2, 0.05, 0.5, 0.02)}
        ${colorRow('is_color', 'Dot Color', cfg.color || '#10B981')}
        ${numRow('is_dot', 'Dot Size (1.5–5)', cfg.dotSize || 2.5, 1.5, 5, 0.5)}
      `;
    } else if (key === 'rsi') {
      fieldsHtml = `
        ${numRow('is_period', 'RSI Length', cfg.period || 14, 2, 100, 1)}
        ${sourceRow('is_source', cfg.source || 'close')}
        ${numRow('is_ob', 'Overbought Level', cfg.overbought || 70, 50, 95, 1)}
        ${numRow('is_os', 'Oversold Level', cfg.oversold || 30, 5, 50, 1)}
        ${colorRow('is_color', 'RSI Line Color', cfg.color || '#8B5CF6')}
        ${numRow('is_lw', 'Line Width (1–4)', cfg.lineWidth || 1.7, 1, 4, 0.2)}
      `;
    } else if (key === 'macd') {
      fieldsHtml = `
        ${numRow('is_fast', 'Fast Length', cfg.fast || 12, 2, 100, 1)}
        ${numRow('is_slow', 'Slow Length', cfg.slow || 26, 3, 200, 1)}
        ${numRow('is_sig', 'Signal Smoothing', cfg.signal || 9, 2, 50, 1)}
        ${colorRow('is_mCol', 'MACD Line Color', cfg.macdColor || '#2962FF')}
        ${colorRow('is_sCol', 'Signal Line Color', cfg.signalColor || '#FF9800')}
        ${colorRow('is_huCol', 'Histogram Up Color', cfg.histUpColor || '#089981')}
        ${colorRow('is_hdCol', 'Histogram Down Color', cfg.histDownColor || '#F23645')}
      `;
    } else if (key === 'stoch') {
      fieldsHtml = `
        ${numRow('is_kp', '%K Length', cfg.kPeriod || 14, 2, 100, 1)}
        ${numRow('is_sm', '%K Smoothing', cfg.smooth || 3, 1, 20, 1)}
        ${numRow('is_dp', '%D Smoothing', cfg.dPeriod || 3, 1, 20, 1)}
        ${numRow('is_ob', 'Overbought Level', cfg.overbought || 80, 50, 95, 1)}
        ${numRow('is_os', 'Oversold Level', cfg.oversold || 20, 5, 50, 1)}
        ${colorRow('is_kCol', '%K Color', cfg.kColor || '#06B6D4')}
        ${colorRow('is_dCol', '%D Color', cfg.dColor || '#F97316')}
      `;
    } else if (key === 'adx') {
      fieldsHtml = `
        ${numRow('is_period', 'ADX Length', cfg.period || 14, 2, 100, 1)}
        ${toggleRow('is_di', 'Show +DI & -DI Lines', !!cfg.showDI)}
        ${colorRow('is_color', 'ADX Color', cfg.color || '#EC4899')}
        ${colorRow('is_dip', '+DI Color', cfg.diPlusColor || '#089981')}
        ${colorRow('is_dim', '-DI Color', cfg.diMinusColor || '#F23645')}
        ${numRow('is_lw', 'Line Width (1–4)', cfg.lineWidth || 1.6, 1, 4, 0.2)}
      `;
    } else if (key === 'atr') {
      fieldsHtml = `
        ${numRow('is_period', 'ATR Length', cfg.period || 14, 1, 100, 1)}
        ${colorRow('is_color', 'ATR Color', cfg.color || '#F23645')}
        ${numRow('is_lw', 'Line Width (1–4)', cfg.lineWidth || 1.6, 1, 4, 0.2)}
      `;
    } else if (key === 'vol') {
      fieldsHtml = `
        ${colorRow('is_upCol', 'Bull Volume Color', cfg.upColor || '#089981')}
        ${colorRow('is_dnCol', 'Bear Volume Color', cfg.downColor || '#F23645')}
        ${numRow('is_opacity', 'Bar Opacity (0.15–0.95)', cfg.opacity ?? 0.48, 0.15, 0.95, 0.05)}
      `;
    }

    wrap.innerHTML = `<div class="modal-card" style="max-width:400px;width:94%;max-height:84vh;display:flex;flex-direction:column;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <strong style="font-size:15.5px;">⚙ ${item.name.split(' (')[0]} Settings</strong>
          <div style="font-size:11px;color:var(--text-muted);">${item.desc}</div>
        </div>
        <button type="button" class="tv-top-icon" id="closeIndStgBtn" style="width:30px;height:30px;">✕</button>
      </div>
      <div style="overflow-y:auto;flex:1;padding-right:2px;">${fieldsHtml}</div>
      <div style="display:flex;gap:8px;margin-top:12px;">
        <button type="button" id="resetIndStgBtn" class="soft-pill-action" style="margin-top:0;flex:0.8;height:40px;font-size:12px;">Reset</button>
        <button type="button" id="saveIndStgBtn" class="soft-pill-action primary" style="margin-top:0;flex:1.4;height:40px;font-size:13px;">Apply &amp; Save</button>
      </div>
    </div>`;

    wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
    document.body.appendChild(wrap);
    wrap.querySelector('#closeIndStgBtn')?.addEventListener('click', () => wrap.remove());

    const resetBtnEl = wrap.querySelector('#resetIndStgBtn');
    if (resetBtnEl && isCustomMa) resetBtnEl.textContent = 'Delete MA';
    resetBtnEl?.addEventListener('click', () => {
      if (isCustomMa) {
        TVStore.deleteCustomMA(key);
        showToast('Custom MA deleted');
      } else {
        TVStore.resetIndicatorConfig(key, true);
        showToast(`${item.name.split(' (')[0]} reset to defaults`);
      }
      applyStudiesToVisiblePanes();
      renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || '');
      wrap.remove();
    });

    wrap.querySelector('#saveIndStgBtn')?.addEventListener('click', () => {
      const qVal = (id) => wrap.querySelector('#' + id)?.value;
      const qNum = (id, fb) => { const n = parseFloat(qVal(id)); return isFinite(n) ? n : fb; };
      const qChk = (id) => !!wrap.querySelector('#' + id)?.checked;

      cfg.enabled = true;
      cfg.hidden = false;

      if (key === 'sessions') {
        cfg.tz = qVal('is_tz') || 'IST';
        cfg.opacity = qNum('is_opacity', 0.14);
        cfg.showLabels = qChk('is_labels');
        cfg.showHighLow = qChk('is_hl');
        cfg.showMidline = qChk('is_mid');
        cfg.extendRight = qChk('is_ext');
        ['asia', 'london', 'ny', 'sydney'].forEach(sk => {
          cfg[sk] = Object.assign({}, cfg[sk], {
            on: qChk(`is_${sk}_on`),
            color: qVal(`is_${sk}_col`) || cfg[sk].color,
            start: qVal(`is_${sk}_start`) || cfg[sk].start,
            end: qVal(`is_${sk}_end`) || cfg[sk].end
          });
        });
      } else if (key === 'killzones') {
        cfg.tz = qVal('is_tz') || 'IST';
        cfg.opacity = qNum('is_opacity', 0.10);
        cfg.showLabels = qChk('is_labels');
        ['asiaKz', 'londonKz', 'nyAmKz', 'nyPmKz'].forEach(sk => {
          cfg[sk] = Object.assign({}, cfg[sk], {
            on: qChk(`is_${sk}_on`),
            color: qVal(`is_${sk}_col`) || cfg[sk].color,
            start: qVal(`is_${sk}_start`) || cfg[sk].start,
            end: qVal(`is_${sk}_end`) || cfg[sk].end
          });
        });
      } else if (key === 'dol') {
        cfg.autoClearSwept = qChk('is_dolClear');
        cfg.showWeekly = qChk('is_dolWk');
        cfg.showWeeklyOpen = qChk('is_dolWo');
        cfg.showNyOpen = qChk('is_dolNy');
        cfg.showAsiaHL = qChk('is_dolAsia');
        cfg.showLondonHL = qChk('is_dolLdn');
        cfg.color = qVal('is_color') || '#F59E0B';
        cfg.lineWidth = qNum('is_lw', 1.15);
      } else if (key === 'pdhl') {
        cfg.showPdh = qChk('is_pdh'); cfg.showPdl = qChk('is_pdl'); cfg.showMid = qChk('is_mid'); cfg.dash = qChk('is_dash');
        cfg.pdhColor = qVal('is_pdhCol'); cfg.pdlColor = qVal('is_pdlCol'); cfg.midColor = qVal('is_midCol');
        cfg.lineWidth = qNum('is_lw', 1.5);
      } else if (key.startsWith('ema') || key.startsWith('sma') || isCustomMa) {
        cfg.period = Math.round(qNum('is_period', cfg.period));
        cfg.source = qVal('is_source') || 'close';
        cfg.color = qVal('is_color');
        cfg.lineWidth = qNum('is_lw', 1.6);
      } else if (key === 'supertrend') {
        cfg.period = Math.round(qNum('is_period', 10)); cfg.mult = qNum('is_mult', 3);
        cfg.bullColor = qVal('is_bullCol'); cfg.bearColor = qVal('is_bearCol'); cfg.lineWidth = qNum('is_lw', 2);
      } else if (key === 'bb' || key === 'keltner') {
        cfg.period = Math.round(qNum('is_period', 20)); cfg.mult = qNum('is_mult', 2);
        if (key === 'bb') cfg.source = qVal('is_source') || 'close';
        cfg.upperColor = qVal('is_uCol'); cfg.midColor = qVal('is_mCol'); cfg.lowerColor = qVal('is_lCol');
        cfg.lineWidth = qNum('is_lw', 1.3);
      } else if (key === 'donchian') {
        cfg.period = Math.round(qNum('is_period', 20));
        cfg.upperColor = qVal('is_uCol'); cfg.midColor = qVal('is_mCol'); cfg.lowerColor = qVal('is_lCol');
        cfg.lineWidth = qNum('is_lw', 1.3);
      } else if (key === 'ichimoku') {
        cfg.conv = Math.round(qNum('is_conv', 9)); cfg.base = Math.round(qNum('is_base', 26)); cfg.spanB = Math.round(qNum('is_spanB', 52));
        cfg.showCloudLines = qChk('is_cloud'); cfg.tenkanColor = qVal('is_tCol'); cfg.kijunColor = qVal('is_kCol'); cfg.lineWidth = qNum('is_lw', 1.4);
      } else if (key === 'pivots') {
        cfg.showR2S2 = qChk('is_r2s2'); cfg.pColor = qVal('is_pCol'); cfg.rColor = qVal('is_rCol'); cfg.sColor = qVal('is_sCol'); cfg.lineWidth = qNum('is_lw', 1.3);
      } else if (key === 'vwap') {
        cfg.resetDaily = qChk('is_reset'); cfg.showBands = qChk('is_bands'); cfg.bandMult = qNum('is_bmult', 1.5);
        cfg.color = qVal('is_color'); cfg.bandColor = qVal('is_bCol'); cfg.lineWidth = qNum('is_lw', 1.8);
      } else if (key === 'psar') {
        cfg.step = qNum('is_step', 0.02); cfg.maxStep = qNum('is_maxStep', 0.2); cfg.color = qVal('is_color'); cfg.dotSize = qNum('is_dot', 2.5);
      } else if (key === 'rsi') {
        cfg.period = Math.round(qNum('is_period', 14)); cfg.source = qVal('is_source') || 'close';
        cfg.overbought = Math.round(qNum('is_ob', 70)); cfg.oversold = Math.round(qNum('is_os', 30));
        cfg.color = qVal('is_color'); cfg.lineWidth = qNum('is_lw', 1.7);
      } else if (key === 'macd') {
        cfg.fast = Math.round(qNum('is_fast', 12)); cfg.slow = Math.round(qNum('is_slow', 26)); cfg.signal = Math.round(qNum('is_sig', 9));
        cfg.macdColor = qVal('is_mCol'); cfg.signalColor = qVal('is_sCol'); cfg.histUpColor = qVal('is_huCol'); cfg.histDownColor = qVal('is_hdCol');
      } else if (key === 'stoch') {
        cfg.kPeriod = Math.round(qNum('is_kp', 14)); cfg.smooth = Math.round(qNum('is_sm', 3)); cfg.dPeriod = Math.round(qNum('is_dp', 3));
        cfg.overbought = Math.round(qNum('is_ob', 80)); cfg.oversold = Math.round(qNum('is_os', 20));
        cfg.kColor = qVal('is_kCol'); cfg.dColor = qVal('is_dCol');
      } else if (key === 'adx') {
        cfg.period = Math.round(qNum('is_period', 14)); cfg.showDI = qChk('is_di');
        cfg.color = qVal('is_color'); cfg.diPlusColor = qVal('is_dip'); cfg.diMinusColor = qVal('is_dim'); cfg.lineWidth = qNum('is_lw', 1.6);
      } else if (key === 'atr') {
        cfg.period = Math.round(qNum('is_period', 14)); cfg.color = qVal('is_color'); cfg.lineWidth = qNum('is_lw', 1.6);
      } else if (key === 'vol') {
        cfg.upColor = qVal('is_upCol'); cfg.downColor = qVal('is_dnCol'); cfg.opacity = qNum('is_opacity', 0.48);
      }

      TVStore.saveIndicators();
      applyStudiesToVisiblePanes();
      renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || '');
      if (typeof syncAutoSessionsUi === 'function') syncAutoSessionsUi();
      wrap.remove();
      showToast(`${formatIndicatorDisplayTitle(item, cfg)} saved`);
    });
  }

  function renderIndicatorsModalList(query = '') {
    const q = query.trim().toLowerCase(), strip = document.getElementById('indActiveStrip'), list = document.getElementById('indModalList'); if (!list) return;
    const allIndItems = [...TVStore.indicatorCatalog];
    Object.keys(TVStore.indicators || {}).forEach(k => {
      if (k.startsWith('custom_ema_') || k.startsWith('custom_sma_') || k.startsWith('custom_wma_')) {
        const c = TVStore.indicators[k];
        const knd = String(c?.kind || 'EMA').toUpperCase();
        allIndItems.unshift({ key: k, name: `${knd} (${c?.period || 21})`, cat: 'Trend', desc: `Custom ${knd} Moving Average`, custom: true });
      }
    });
    if (typeof renderIndicatorPresetsBar === 'function') renderIndicatorPresetsBar();
    const activeItems = allIndItems.filter(item => TVStore.indicators[item.key]?.enabled);
    if (strip) {
      strip.innerHTML = activeItems.map(item => {
        const lbl = formatIndicatorDisplayTitle(item, TVStore.indicators[item.key]);
        return `<div class="ind-chip-tag">
          <span data-edit-ind="${item.key}" style="cursor:pointer;">⚙ ${lbl}</span>
          <span data-rm-ind="${item.key}" style="cursor:pointer;margin-left:4px;font-weight:700;">✕</span>
        </div>`;
      }).join('');
      strip.querySelectorAll('[data-edit-ind]').forEach(el => {
        el.onclick = (e) => { e.stopPropagation(); openIndicatorSettingsModal(el.dataset.editInd); };
      });
      strip.querySelectorAll('[data-rm-ind]').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          if (btn.dataset.rmInd.startsWith('custom_')) TVStore.deleteCustomMA(btn.dataset.rmInd); else TVStore.indicators[btn.dataset.rmInd].enabled = false;
          TVStore.saveIndicators();
          renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || '');
          applyStudiesToVisiblePanes();
          if (typeof syncAutoSessionsUi === 'function') syncAutoSessionsUi();
        };
      });
    }
    const filtered = allIndItems.filter(item => (activeIndCat === 'ALL' || item.cat.toLowerCase() === activeIndCat.toLowerCase()) && (!q || item.name.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q) || item.cat.toLowerCase().includes(q)));

    if (!filtered.length) {
      list.innerHTML = `<div style="padding:20px;color:var(--text-muted);text-align:center;">No matching indicators.</div>`;
      return;
    }

    list.innerHTML = `<div class="draw-cards-grid">` + filtered.map(item => {
      const cfg = TVStore.indicators[item.key];
      const enabled = !!cfg?.enabled;
      const svgIcon = INDICATOR_ICONS_SVG[item.key] || `<svg viewBox="0 0 24 24"><polyline points="3 16 9 10 14 14 21 6"/></svg>`;
      const dispName = formatIndicatorDisplayTitle(item, cfg);
      return `
        <div class="tool-card ${enabled ? 'active' : ''}" data-toggle-ind-row="${item.key}" title="${item.name}">
          <button type="button" class="ind-card-gear" data-gear-ind="${item.key}" title="Settings">⚙</button>
          <span class="star-pin-btn ${enabled ? 'starred' : ''}" style="font-size:12px;font-weight:700;">${enabled ? '✓' : '+'}</span>
          ${svgIcon}
          <span>${dispName}</span>
        </div>`;
    }).join('') + `</div>`;

    list.querySelectorAll('[data-gear-ind]').forEach(g => {
      g.onclick = (e) => {
        e.stopPropagation();
        openIndicatorSettingsModal(g.dataset.gearInd);
      };
    });

    list.querySelectorAll('[data-toggle-ind-row]').forEach(row => {
      row.onclick = () => {
        const key = row.dataset.toggleIndRow;
        TVStore.indicators[key].enabled = !TVStore.indicators[key].enabled;
        TVStore.indicators[key].hidden = false;
        TVStore.saveIndicators();
        renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || '');
        applyStudiesToVisiblePanes();
        if (typeof syncAutoSessionsUi === 'function') syncAutoSessionsUi();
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
  if (clearIndBtn) clearIndBtn.onclick = () => { Object.keys(TVStore.indicators).forEach(k => { if (k.startsWith('custom_')) delete TVStore.indicators[k]; else { TVStore.indicators[k].enabled = false; TVStore.indicators[k].hidden = false; } }); TVStore.saveIndicators(); renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || ''); applyStudiesToVisiblePanes(); showToast('All indicators cleared'); };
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
            <button type="button" class="obj-btn ${window.NoxProRisk?.getConfig?.().autoPartialBe ? 'on' : ''}" id="togglePartialBeQuickBtn" style="font-size:10px;">Auto 50% TP + BE @ 1R: ${window.NoxProRisk?.getConfig?.().autoPartialBe ? 'ON' : 'OFF'}</button>
          </div>
        </div>
        ${typeof buildPropDrawdownMeterHtml === 'function' ? buildPropDrawdownMeterHtml(paper) : ''}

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
      document.getElementById('togglePartialBeQuickBtn')?.addEventListener('click', () => {
        const c = window.NoxProRisk?.getConfig?.();
        if (c) {
          window.NoxProRisk.updateConfig({ autoPartialBe: !c.autoPartialBe });
          renderTradingView();
          showToast(!c.autoPartialBe ? 'Auto Partial 50% + BE @ 1R ON' : 'Auto Partial + BE OFF');
        }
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
    openDrawingEditModal, renderWatchlist, renderIndicatorsModalList, renderChartIndicatorLegend, openIndicatorSettingsModal, renderTradingView,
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
      octx.fillStyle = TVStore.theme === 'light' ? '#FFFFFF' : '#131313';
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
        session: typeof detectIstTradingSession === 'function' ? detectIstTradingSession(Date.now()) : 'London',
        setupTag: String(pos.setupTag || 'A+ Setup'),
        mistakeTag: Number(pos.profit || 0) >= 0 ? 'Clean' : 'Review',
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

  function detectIstTradingSession(tsMs = Date.now()) {
    const d = new Date((Number(tsMs) || Date.now()) + 19800 * 1000);
    const h = d.getUTCHours() + d.getUTCMinutes() / 60;
    if (h >= 17.5 || h < 2.5) return 'New York';
    if (h >= 12.5 && h < 17.5) return 'London';
    if (h >= 5.5 && h < 12.5) return 'Asia';
    return 'Off-Hours';
  }

  function openTradeJournalModal() {
    const SETUP_TAGS = ['A+ Setup', 'HTF Sweep', 'OB/FVG', 'Fractal BOS', 'Breakout'];
    const MISTAKE_TAGS = ['Clean', 'FOMO', 'Early Exit', 'Counter-Trend', 'Moved SL', 'Revenge'];
    let activeTab = 'trades';

    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop open';
    wrap.style.zIndex = '9600';
    wrap.innerHTML = `<div class="modal-card" style="max-width:420px;width:94%;max-height:85vh;display:flex;flex-direction:column;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <div>
          <strong style="font-size:15.5px;">Pro Trade Journal &amp; Analytics</strong>
          <div id="tjHeaderSub" style="font-size:11px;color:var(--text-muted);">Loading stats...</div>
        </div>
        <button type="button" class="tv-top-icon" id="closeJournalModalBtn" style="width:30px;height:30px;">✕</button>
      </div>
      <div class="tj-tabs">
        <button type="button" class="tj-tab active" data-tj-tab="trades">📸 Trades &amp; Tags</button>
        <button type="button" class="tj-tab" data-tj-tab="analytics">📊 Edge &amp; Leaks</button>
      </div>
      <div id="tjModalBody" style="overflow-y:auto;flex:1;padding-right:2px;"></div>
    </div>`;

    wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
    document.body.appendChild(wrap);
    wrap.querySelector('#closeJournalModalBtn')?.addEventListener('click', () => wrap.remove());

    const renderBody = () => {
      const list = loadVisualJournal();
      const wins = list.filter(x => Number(x.profit) > 0);
      const losses = list.filter(x => Number(x.profit) < 0);
      const net = list.reduce((a, b) => a + (Number(b.profit) || 0), 0);
      const wr = (wins.length + losses.length) ? ((wins.length / (wins.length + losses.length)) * 100).toFixed(0) : '0';
      const subEl = wrap.querySelector('#tjHeaderSub');
      if (subEl) subEl.textContent = `WR ${wr}% (${wins.length}W/${losses.length}L) · Net ${net >= 0 ? '+' : ''}$${net.toFixed(2)}`;

      wrap.querySelectorAll('.tj-tab').forEach(b => b.classList.toggle('active', b.dataset.tjTab === activeTab));
      const body = wrap.querySelector('#tjModalBody');
      if (!body) return;

      if (activeTab === 'analytics') {
        if (!list.length) {
          body.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:26px 10px;">Close at least 1 trade to unlock Session, Setup &amp; Mistake Leak analytics!</div>';
          return;
        }
        const grossW = wins.reduce((a, b) => a + Number(b.profit || 0), 0);
        const grossL = Math.abs(losses.reduce((a, b) => a + Number(b.profit || 0), 0));
        const pf = grossL > 0 ? (grossW / grossL).toFixed(2) : (grossW > 0 ? '∞' : '0.00');

        const groupBy = (keyFn) => {
          const map = {};
          list.forEach(t => {
            const k = keyFn(t);
            if (!map[k]) map[k] = { n: 0, w: 0, pnl: 0 };
            map[k].n++;
            if (Number(t.profit) > 0) map[k].w++;
            map[k].pnl += Number(t.profit || 0);
          });
          return Object.entries(map).sort((a, b) => b[1].pnl - a[1].pnl);
        };

        const bySess = groupBy(t => t.session || detectIstTradingSession(t.ts));
        const bySetup = groupBy(t => t.setupTag || 'Untagged');
        const mistakesOnly = list.filter(t => t.mistakeTag && t.mistakeTag !== 'Clean' && t.mistakeTag !== 'Review');
        const leakCost = mistakesOnly.reduce((a, b) => a + Math.min(0, Number(b.profit || 0)), 0);
        const byMistake = groupBy(t => t.mistakeTag || 'Clean').filter(([k]) => k !== 'Clean' && k !== 'Review');
        const cleanNet = net - leakCost;

        const renderRows = (arr) => arr.map(([k, v]) => {
          const rWr = v.n ? Math.round((v.w / v.n) * 100) : 0;
          const col = v.pnl >= 0 ? '#089981' : '#F23645';
          return `<div class="health-row" style="margin-bottom:6px;padding:8px 10px;">
            <span><strong>${k}</strong> <small style="color:var(--text-muted);">(${v.n} · ${rWr}% WR)</small></span>
            <strong class="num" style="color:${col};">${v.pnl >= 0 ? '+' : ''}$${v.pnl.toFixed(0)}</strong>
          </div>`;
        }).join('') || '<div style="font-size:11px;color:var(--text-muted);padding:6px 2px;">Tag trades to see breakdown.</div>';

        body.innerHTML = `
          <div class="tj-stat-grid">
            <div class="tj-stat-box"><span>Profit Factor</span><strong>${pf}</strong></div>
            <div class="tj-stat-box"><span>Cost of Mistakes</span><strong style="color:${leakCost < 0 ? '#F23645' : '#089981'};">$${Math.abs(leakCost).toFixed(0)}</strong></div>
            <div class="tj-stat-box"><span>Best Session</span><strong>${bySess[0]?.[0] || '--'}</strong></div>
            <div class="tj-stat-box"><span>PnL Without Leaks</span><strong style="color:${cleanNet >= 0 ? '#089981' : '#F23645'};">${cleanNet >= 0 ? '+' : ''}$${cleanNet.toFixed(0)}</strong></div>
          </div>
          <div class="sec-cap" style="margin:6px 0;">SESSION PERFORMANCE</div>
          ${renderRows(bySess)}
          <div class="sec-cap" style="margin:10px 0 6px;">SETUP EDGE</div>
          ${renderRows(bySetup)}
          <div class="sec-cap" style="margin:10px 0 6px;">MISTAKE LEAKS</div>
          ${byMistake.length ? renderRows(byMistake) : '<div style="font-size:11px;color:var(--text-muted);padding:6px 2px;">No mistake leaks tagged yet — tag losses under Trades tab to track leaks.</div>'}
        `;
        return;
      }

      if (!list.length) {
        body.innerHTML = '<div style="text-align:center;color:var(--text-muted);padding:26px 10px;">No closed trades logged yet. Whenever an SL or TP hits, NoxAlgo automatically captures a chart screenshot &amp; session tag here!</div>';
        return;
      }

      body.innerHTML = list.map((t, idx) => {
        const isWin = Number(t.profit) >= 0;
        const pnlCol = isWin ? '#089981' : '#F23645';
        const sess = t.session || detectIstTradingSession(t.ts);
        const dt = new Date(t.ts).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
        const imgTag = t.screenshot ? `<img class="journal-shot-img" src="${t.screenshot}" alt="Trade chart snapshot" />` : '';
        return `<div class="journal-shot-card">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <strong style="font-size:13px;">${t.side} ${t.sym} (${t.lot}L) <span style="font-size:10px;color:var(--text-muted);font-weight:600;">· ${sess}</span></strong>
            <strong style="font-size:13px;color:${pnlCol};">${isWin ? '+' : ''}$${Number(t.profit).toFixed(2)}</strong>
          </div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:3px;">${t.reason} · ${t.entry} → ${t.exit} · ${dt}</div>
          ${t.note ? `<div style="font-size:11px;color:var(--text-primary);margin-top:3px;">${t.note}</div>` : ''}
          <div class="tj-tag-row">
            ${SETUP_TAGS.map(st => `<button type="button" class="tj-tag-pill ${t.setupTag === st ? 'active-setup' : ''}" data-set-setup="${idx}" data-tag="${st}">${st}</button>`).join('')}
          </div>
          <div class="tj-tag-row">
            ${MISTAKE_TAGS.map(mt => `<button type="button" class="tj-tag-pill ${t.mistakeTag === mt ? (mt === 'Clean' ? 'active-clean' : 'active-mistake') : ''}" data-set-mistake="${idx}" data-tag="${mt}">${mt}</button>`).join('')}
          </div>
          ${imgTag}
        </div>`;
      }).join('');

      body.querySelectorAll('[data-set-setup]').forEach(btn => {
        btn.onclick = () => {
          const arr = loadVisualJournal();
          const i = Number(btn.dataset.setSetup);
          if (arr[i]) { arr[i].setupTag = btn.dataset.tag; saveVisualJournal(arr); renderBody(); }
        };
      });
      body.querySelectorAll('[data-set-mistake]').forEach(btn => {
        btn.onclick = () => {
          const arr = loadVisualJournal();
          const i = Number(btn.dataset.setMistake);
          if (arr[i]) { arr[i].mistakeTag = btn.dataset.tag; saveVisualJournal(arr); renderBody(); }
        };
      });
    };

    wrap.querySelectorAll('.tj-tab').forEach(t => {
      t.onclick = () => { activeTab = t.dataset.tjTab; renderBody(); };
    });
    renderBody();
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
      ${typeof buildPreTradeSpreadAndKillzoneRows === 'function' ? buildPreTradeSpreadAndKillzoneRows(p) : ''}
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


  /* ==========================================================================
     PWA INSTALL SUPPORT & DIRECT APK DOWNLOAD (CLOUDFLARE PAGES / WEB READY)
     ========================================================================== */
  (function initNoxAlgoPwaAndWebDownload() {
    const APK_RELEASE_URL = 'https://github.com/noxalgo1-art/Nox/releases/latest/download/NoxAlgo.apk';
    const isNativeApk = Boolean(window.NoxAndroid) || window.location.protocol === 'file:';
    const isStandalonePwa = Boolean(
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      window.navigator.standalone === true
    );

    const webActionsRow = document.getElementById('webInstallActions');
    const loginInstallBtn = document.getElementById('btnWebInstallPwa');
    const menuInstallBtn = document.getElementById('menuInstallPwaBtn');
    const menuApkBtn = document.getElementById('menuDownloadApkBtn');

    if (isNativeApk) {
      webActionsRow?.classList.add('hidden');
      menuInstallBtn?.classList.add('hidden');
      menuApkBtn?.classList.add('hidden');
      return;
    }

    // Running on Web (Cloudflare Pages / GitHub Pages / Browser)
    webActionsRow?.classList.remove('hidden');
    menuApkBtn?.classList.remove('hidden');
    if (!isStandalonePwa) {
      loginInstallBtn?.classList.remove('hidden');
      menuInstallBtn?.classList.remove('hidden');
    }

    let deferredPwaPrompt = null;

    if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
      });
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPwaPrompt = e;
      if (!isStandalonePwa) {
        loginInstallBtn?.classList.remove('hidden');
        menuInstallBtn?.classList.remove('hidden');
      }
    });

    window.addEventListener('appinstalled', () => {
      deferredPwaPrompt = null;
      loginInstallBtn?.classList.add('hidden');
      menuInstallBtn?.classList.add('hidden');
      showToast('NoxAlgo installed to Home Screen!');
    });

    function showManualInstallGuide() {
      const ua = navigator.userAgent || '';
      const isIos = /iPhone|iPad|iPod/i.test(ua);
      const stepsHtml = isIos
        ? '1. Tap the <strong>Share</strong> icon (⎋) at the bottom of Safari.<br>2. Scroll down and tap <strong>Add to Home Screen</strong>.<br>3. Tap <strong>Add</strong> — NoxAlgo opens full-screen like a native app!'
        : '1. Tap the browser menu (<strong>⋮</strong>) at the top-right.<br>2. Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.<br>3. Or download the full native <strong>Android APK</strong> below for Fingerprint Unlock &amp; Background Alerts.';

      const wrap = document.createElement('div');
      wrap.className = 'modal-backdrop open';
      wrap.style.zIndex = '9750';
      wrap.innerHTML = `<div class="modal-card" style="max-width:360px;width:92%;padding:18px;">
        <strong style="font-size:15.5px;">Install NoxAlgo App</strong>
        <p style="font-size:12.5px;color:var(--text-muted);margin:10px 0 16px;line-height:1.55;">${stepsHtml}</p>
        <a href="${APK_RELEASE_URL}" target="_blank" rel="noopener" class="soft-pill-action primary" style="display:flex;align-items:center;justify-content:center;text-decoration:none;margin-top:0;">⬇ Download Android APK</a>
        <button type="button" id="closePwaGuideBtn" class="soft-pill-action">Close</button>
      </div>`;
      wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
      document.body.appendChild(wrap);
      wrap.querySelector('#closePwaGuideBtn')?.addEventListener('click', () => wrap.remove());
    }

    async function handleInstallClick() {
      if (deferredPwaPrompt) {
        try {
          deferredPwaPrompt.prompt();
          const choice = await deferredPwaPrompt.userChoice;
          if (choice?.outcome === 'accepted') {
            showToast('Installing NoxAlgo...');
            loginInstallBtn?.classList.add('hidden');
            menuInstallBtn?.classList.add('hidden');
          }
          deferredPwaPrompt = null;
          return;
        } catch (_) {}
      }
      showManualInstallGuide();
    }

    loginInstallBtn?.addEventListener('click', handleInstallClick);
    menuInstallBtn?.addEventListener('click', handleInstallClick);
    menuApkBtn?.addEventListener('click', () => {
      window.open(APK_RELEASE_URL, '_blank', 'noopener');
    });
  })();


  /* ==========================================================================
     NOXALGO V12.3 PRO CLEAN SUITE:
     1) Unlimited Custom MA Creator (+ Custom EMA / SMA / WMA)
     2) 1-Tap Indicator Presets / Templates (Built-in + Save Custom + Cloud Sync)
     3) Live Feed Health Dot, Spread Monitor, Session Clock & Auto-Reconnect Watchdog
     4) 1-Tap HD Chart Snapshot (PNG Download / Share) & Hide/Show All Tools
     ========================================================================== */

  // -------------------- 1. + CUSTOM MA MODAL --------------------
  function openAddCustomMaModal() {
    const palette = ['#2962FF', '#F59E0B', '#089981', '#F23645', '#A855F7', '#06B6D4', '#EC4899'];
    const customCnt = Object.keys(TVStore.indicators || {}).filter(k => k.startsWith('custom_')).length;
    const defColor = palette[customCnt % palette.length];

    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop open';
    wrap.style.zIndex = '9770';
    wrap.innerHTML = `<div class="modal-card" style="max-width:360px;width:92%;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <strong style="font-size:15px;">+ Add Custom Moving Average</strong>
        <button type="button" class="tv-top-icon" id="closeCmaBtn" style="width:30px;height:30px;">✕</button>
      </div>
      <div class="ind-stg-row">
        <span>Type</span>
        <select id="cmaKind">
          <option value="EMA" selected>EMA (Exponential)</option>
          <option value="SMA">SMA (Simple)</option>
          <option value="WMA">WMA (Weighted)</option>
        </select>
      </div>
      <div class="ind-stg-row">
        <span>Length / Period</span>
        <input type="number" id="cmaPeriod" value="21" min="1" max="500" step="1" />
      </div>
      <div class="ind-stg-row">
        <span>Source</span>
        <select id="cmaSource">
          <option value="close" selected>CLOSE</option>
          <option value="hl2">HL2</option>
          <option value="hlc3">HLC3</option>
          <option value="ohlc4">OHLC4</option>
          <option value="open">OPEN</option>
          <option value="high">HIGH</option>
          <option value="low">LOW</option>
        </select>
      </div>
      <div class="ind-stg-row">
        <span>Color</span>
        <input type="color" id="cmaColor" value="${defColor}" />
      </div>
      <div class="ind-stg-row">
        <span>Line Width</span>
        <input type="number" id="cmaWidth" value="1.7" min="1" max="4" step="0.2" />
      </div>
      <button type="button" id="confirmAddCmaBtn" class="soft-pill-action primary" style="margin-top:10px;height:40px;font-size:13px;">Add to Chart</button>
    </div>`;
    wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
    document.body.appendChild(wrap);
    wrap.querySelector('#closeCmaBtn')?.addEventListener('click', () => wrap.remove());
    wrap.querySelector('#confirmAddCmaBtn')?.addEventListener('click', () => {
      const kind = wrap.querySelector('#cmaKind')?.value || 'EMA';
      const period = Math.max(1, Math.min(500, parseInt(wrap.querySelector('#cmaPeriod')?.value || '21', 10) || 21));
      const src = wrap.querySelector('#cmaSource')?.value || 'close';
      const col = wrap.querySelector('#cmaColor')?.value || defColor;
      const lw = parseFloat(wrap.querySelector('#cmaWidth')?.value || '1.7') || 1.7;
      TVStore.addCustomMA(kind, period, col, src, lw);
      applyStudiesToVisiblePanes();
      renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || '');
      wrap.remove();
      showToast(`Added ${kind} (${period})`);
    });
  }
  document.getElementById('addCustomMaBtn')?.addEventListener('click', openAddCustomMaModal);

  // -------------------- 2. 1-TAP INDICATOR PRESETS / TEMPLATES --------------------
  const IND_PRESETS_KEY = 'nox_ind_presets_v1';
  const BUILTIN_IND_PRESETS = [
    { id: '_gold_scalp', name: '⚡ Gold Scalping', enable: ['sessions', 'pdhl', 'ema20', 'ema50', 'vwap'] },
    { id: '_clean_smc',  name: '🎯 Clean SMC',     enable: ['sessions', 'killzones', 'pdhl'] },
    { id: '_trend_swg',  name: '📈 Trend Swing',   enable: ['supertrend', 'ema50', 'ema200', 'rsi'] },
    { id: '_momentum',   name: '🌊 Momentum',      enable: ['bb', 'macd', 'rsi', 'vol'] }
  ];

  function loadCustomIndPresets() {
    try {
      const o = JSON.parse(localStorage.getItem(IND_PRESETS_KEY) || '{}');
      return (o && typeof o === 'object') ? o : {};
    } catch (_) { return {}; }
  }
  function saveCustomIndPresets(obj) {
    try { localStorage.setItem(IND_PRESETS_KEY, JSON.stringify(obj)); } catch (_) {}
    window.CloudSyncEngine?.scheduleBasicSync?.();
  }

  function applyBuiltInPreset(preset) {
    Object.keys(TVStore.indicators).forEach(k => {
      if (k.startsWith('custom_')) delete TVStore.indicators[k];
      else { TVStore.indicators[k].enabled = preset.enable.includes(k); TVStore.indicators[k].hidden = false; }
    });
    TVStore.saveIndicators();
    applyStudiesToVisiblePanes();
    renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || '');
    if (typeof syncAutoSessionsUi === 'function') syncAutoSessionsUi();
    showToast(`Applied preset: ${preset.name}`);
  }

  function applyCustomPreset(name, snapshot) {
    if (!snapshot || typeof snapshot !== 'object') return;
    Object.keys(TVStore.indicators).forEach(k => {
      if (k.startsWith('custom_')) delete TVStore.indicators[k];
      else { TVStore.indicators[k].enabled = false; TVStore.indicators[k].hidden = false; }
    });
    Object.keys(snapshot).forEach(k => {
      const sv = snapshot[k];
      if (!sv || typeof sv !== 'object') return;
      if (k.startsWith('custom_')) {
        TVStore.indicators[k] = JSON.parse(JSON.stringify(sv));
      } else if (TVStore.indicators[k]) {
        TVStore.indicators[k] = Object.assign({}, TVStore.indicators[k], JSON.parse(JSON.stringify(sv)));
      }
    });
    TVStore.saveIndicators();
    applyStudiesToVisiblePanes();
    renderIndicatorsModalList(document.getElementById('indSearchInput')?.value || '');
    if (typeof syncAutoSessionsUi === 'function') syncAutoSessionsUi();
    showToast(`Loaded preset: ${name}`);
  }

  function renderIndicatorPresetsBar() {
    const bar = document.getElementById('indPresetsBar');
    if (!bar) return;
    const customMap = loadCustomIndPresets();
    const customNames = Object.keys(customMap);

    let htmlStr = `<button type="button" class="ind-preset-pill save-btn" id="saveIndPresetBtn">+ Save Preset</button>`;
    BUILTIN_IND_PRESETS.forEach(pr => {
      htmlStr += `<button type="button" class="ind-preset-pill" data-bi-preset="${pr.id}">${pr.name}</button>`;
    });
    customNames.forEach(nm => {
      const safeNm = nm.split('"').join('&quot;');
      htmlStr += `<div class="ind-preset-pill" data-cu-preset="${safeNm}"><span>⭐ ${nm}</span><span class="ind-preset-del" data-del-preset="${safeNm}" title="Delete">✕</span></div>`;
    });
    bar.innerHTML = htmlStr;

    bar.querySelector('#saveIndPresetBtn')?.addEventListener('click', () => {
      const activeSnap = {};
      Object.keys(TVStore.indicators || {}).forEach(k => {
        if (TVStore.indicators[k]?.enabled) activeSnap[k] = JSON.parse(JSON.stringify(TVStore.indicators[k]));
      });
      if (!Object.keys(activeSnap).length) {
        showToast('Enable at least 1 indicator first');
        return;
      }
      const nm = (prompt('Save current indicators as Preset name (e.g. My XAU Setup):') || '').trim();
      if (!nm) return;
      const map = loadCustomIndPresets();
      map[nm.slice(0, 26)] = activeSnap;
      saveCustomIndPresets(map);
      renderIndicatorPresetsBar();
      showToast(`Saved preset "${nm.slice(0, 26)}"`);
    });

    bar.querySelectorAll('[data-bi-preset]').forEach(btn => {
      btn.onclick = () => {
        const pr = BUILTIN_IND_PRESETS.find(x => x.id === btn.dataset.biPreset);
        if (pr) applyBuiltInPreset(pr);
      };
    });

    bar.querySelectorAll('[data-cu-preset]').forEach(el => {
      el.onclick = () => {
        const nm = el.dataset.cuPreset;
        const map = loadCustomIndPresets();
        if (map[nm]) applyCustomPreset(nm, map[nm]);
      };
    });

    bar.querySelectorAll('[data-del-preset]').forEach(del => {
      del.onclick = (e) => {
        e.stopPropagation();
        const nm = del.dataset.delPreset;
        const map = loadCustomIndPresets();
        delete map[nm];
        saveCustomIndPresets(map);
        renderIndicatorPresetsBar();
        showToast(`Deleted preset "${nm}"`);
      };
    });
  }

  // -------------------- 3. LIVE FEED HEALTH, SPREAD MONITOR & SILENT AUTO-RECONNECT --------------------
  let lastAutoReconnectMs = 0;

  function getIstSessionClockInfo() {
    const now = new Date();
    const istDate = new Date(now.getTime() + 19800 * 1000);
    const h = istDate.getUTCHours() + istDate.getUTCMinutes() / 60;
    const hhmm = `${String(istDate.getUTCHours()).padStart(2, '0')}:${String(istDate.getUTCMinutes()).padStart(2, '0')} IST`;
    const active = [];
    if (h >= 5.5 && h < 13.5) active.push('Asia');
    if (h >= 12.5 && h < 21.5) active.push('London');
    if (h >= 17.5 || h < 2.5) active.push('New York');

    // Next session start in IST
    const starts = [
      { name: 'Asia', hr: 5.5 },
      { name: 'London', hr: 12.5 },
      { name: 'New York', hr: 17.5 }
    ];
    let bestName = 'Asia', minDiffH = 24;
    starts.forEach(s => {
      let d = s.hr - h;
      if (d <= 0) d += 24;
      if (d < minDiffH) { minDiffH = d; bestName = s.name; }
    });
    const remMin = Math.round(minDiffH * 60);
    const nextStr = `${bestName} in ${Math.floor(remMin / 60)}h ${remMin % 60}m`;
    return { hhmm, activeLabel: active.length ? active.join(' + ') : 'Off-Hours', nextStr };
  }

  function updateFeedHealthAndWatchdog() {
    const pill = document.getElementById('feedHealthPill');
    const txt = document.getElementById('feedHealthText');
    if (!pill || !txt) return;
    const p = activePane();
    if (!p) return;

    if (!navigator.onLine) {
      pill.classList.remove('feed-live', 'feed-warn');
      pill.classList.add('feed-down');
      txt.textContent = 'OFF';
      return;
    }
    if (p.replayActive) {
      pill.classList.remove('feed-down', 'feed-warn');
      pill.classList.add('feed-live');
      txt.textContent = 'RPL';
      return;
    }

    const ageSec = p.lastTickAtMs ? Math.floor((Date.now() - p.lastTickAtMs) / 1000) : 999;
    const nowSec = Math.floor(Date.now() / 1000);
    const isWeekendClosed = window.DataFeed?.isWeekendTimestamp?.(nowSec, p.sym, 60);

    if (isWeekendClosed) {
      pill.classList.remove('feed-down', 'feed-warn');
      pill.classList.add('feed-live');
      txt.textContent = 'CLSD';
      return;
    }

    if (ageSec <= 16) {
      pill.classList.remove('feed-down', 'feed-warn');
      pill.classList.add('feed-live');
      txt.textContent = 'LIVE';
    } else if (ageSec <= 38) {
      pill.classList.remove('feed-down', 'feed-live');
      pill.classList.add('feed-warn');
      txt.textContent = 'SYNC';
    } else {
      pill.classList.remove('feed-live', 'feed-warn');
      pill.classList.add('feed-down');
      txt.textContent = 'WAIT';
      const nowMs = Date.now();
      if (nowMs - lastAutoReconnectMs > 45000 && p.bars?.length) {
        lastAutoReconnectMs = nowMs;
        try { p.startFeed(true); } catch (_) {}
      }
    }
  }

  function openFeedHealthModal() {
    const p = activePane();
    if (!p) return;
    const meta = TVStore.getSymMeta(p.sym);
    const ageSec = p.lastTickAtMs ? Math.max(0, Math.floor((Date.now() - p.lastTickAtMs) / 1000)) : null;
    const bid = p.lastBid ?? p.bars?.slice(-1)?.[0]?.close ?? 0;
    const ask = (p.lastAsk && p.lastAsk > bid) ? p.lastAsk : (bid ? bid + Math.pow(10, -meta.prec) * 2 : 0);
    const spreadVal = (bid && ask) ? (ask - bid) : 0;
    const spreadPts = Math.round(spreadVal * Math.pow(10, meta.prec));
    const sessInfo = getIstSessionClockInfo();

    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop open';
    wrap.style.zIndex = '9760';
    wrap.innerHTML = `<div class="modal-card" style="max-width:375px;width:92%;padding:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <div>
          <strong style="font-size:15px;">Live Feed &amp; Session Clock</strong>
          <div style="font-size:11px;color:var(--text-muted);">${p.sym} · ${sessInfo.hhmm}</div>
        </div>
        <button type="button" class="tv-top-icon" id="closeFeedModalBtn" style="width:30px;height:30px;">✕</button>
      </div>
      <div class="health-row"><span>Feed Status</span><strong style="color:${ageSec != null && ageSec <= 16 ? '#089981' : '#F59E0B'};">${ageSec == null ? 'Connecting...' : (ageSec <= 16 ? `● LIVE (${ageSec}s ago)` : `○ Delayed (${ageSec}s)`)}</strong></div>
      <div class="health-row"><span>Live Bid / Ask</span><strong class="num">${bid ? bid.toFixed(meta.prec) : '--'} / ${ask ? ask.toFixed(meta.prec) : '--'}</strong></div>
      <div class="health-row"><span>Spread</span><strong class="num">${spreadVal.toFixed(meta.prec)} (${spreadPts} pts)</strong></div>
      <div class="health-row"><span>Active Session</span><strong style="color:var(--soft-accent);">${sessInfo.activeLabel}</strong></div>
      <div class="health-row"><span>Next Session Open</span><strong>${sessInfo.nextStr}</strong></div>
      <div class="health-row"><span>Loaded Candles</span><strong>${p.bars?.length || 0} bars</strong></div>
      <button type="button" id="forceReconnectFeedBtn" class="soft-pill-action primary" style="margin-top:10px;height:40px;font-size:13px;">↻ Force Reconnect Live Feed</button>
    </div>`;
    wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
    document.body.appendChild(wrap);
    wrap.querySelector('#closeFeedModalBtn')?.addEventListener('click', () => wrap.remove());
    wrap.querySelector('#forceReconnectFeedBtn')?.addEventListener('click', () => {
      wrap.remove();
      lastAutoReconnectMs = Date.now();
      p.startFeed(true);
      showToast(`Reconnecting ${p.sym} live feed...`);
    });
  }

  document.getElementById('feedHealthPill')?.addEventListener('click', openFeedHealthModal);
  setInterval(updateFeedHealthAndWatchdog, 2500);
  setTimeout(updateFeedHealthAndWatchdog, 1500);

  // -------------------- 4. 1-TAP HD CHART SNAPSHOT (PNG DOWNLOAD / SHARE) & HIDE TOOLS --------------------
  async function exportHdChartSnapshot() {
    const p = activePane();
    if (!p || !p.el) { showToast('Chart not ready'); return; }
    try {
      const rect = p.el.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 2);
      const headH = Math.round(36 * dpr);
      const outW = Math.max(480, Math.round(rect.width * dpr));
      const outH = Math.max(320, Math.round(rect.height * dpr)) + headH;

      const off = document.createElement('canvas');
      off.width = outW; off.height = outH;
      const ctx = off.getContext('2d');
      const isLight = TVStore.theme === 'light';
      ctx.fillStyle = isLight ? '#FFFFFF' : '#131313';
      ctx.fillRect(0, 0, outW, outH);

      // Clean top brand header strip
      ctx.fillStyle = isLight ? '#F2F2F2' : '#1C1C1E';
      ctx.fillRect(0, 0, outW, headH);
      const tfMap = { '60': '1m', '180': '3m', '300': '5m', '900': '15m', '1800': '30m', '3600': '1H', '7200': '2H', '14400': '4H', '43200': '12H', '86400': '1D', '604800': '1W', '2592000': '1M' };
      const tfStr = tfMap[String(p.tf)] || `${p.tf}s`;
      const lastPx = p.lastBid ?? p.bars?.slice(-1)?.[0]?.close ?? 0;
      const meta = TVStore.getSymMeta(p.sym);
      const istTime = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

      ctx.fillStyle = isLight ? '#131722' : '#D1D4DC';
      ctx.font = `bold ${Math.round(13 * dpr)}px sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(`${p.sym} · ${tfStr} · ${lastPx ? Number(lastPx).toFixed(meta.prec) : ''}`, Math.round(12 * dpr), headH / 2);

      ctx.fillStyle = isLight ? '#000000' : '#FFFFFF';
      ctx.textAlign = 'right';
      ctx.font = `bold ${Math.round(11.5 * dpr)}px sans-serif`;
      ctx.fillText(`NoxAlgo · ${istTime} IST`, outW - Math.round(12 * dpr), headH / 2);

      // Composite all chart canvases (Lightweight Charts + Drawing/Session Overlay)
      const canvases = p.el.querySelectorAll('canvas');
      canvases.forEach(c => {
        try {
          if (c.width > 0 && c.height > 0) {
            const cr = c.getBoundingClientRect();
            const dx = (cr.left - rect.left) * dpr;
            const dy = (cr.top - rect.top) * dpr + headH;
            const dw = cr.width * dpr;
            const dh = cr.height * dpr;
            if (dw > 2 && dh > 2) ctx.drawImage(c, dx, dy, dw, dh);
          }
        } catch (_) {}
      });

      const fileName = `NoxAlgo_${p.sym}_${tfStr}_${Date.now()}.png`;
      const blob = await new Promise(resolve => off.toBlob(resolve, 'image/png', 1.0));
      if (blob && navigator.canShare && navigator.share) {
        const file = new File([blob], fileName, { type: 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title: `${p.sym} (${tfStr}) — NoxAlgo` });
            showToast('Snapshot shared!');
            return;
          } catch (_) {}
        }
      }
      const url = off.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('HD Chart Snapshot saved!');
    } catch (e) {
      showToast('Snapshot error: ' + (e?.message || 'failed'));
    }
  }

  document.getElementById('hubSnapshotBtn')?.addEventListener('click', () => {
    closeSlidingHub();
    setTimeout(exportHdChartSnapshot, 180);
  });

  document.getElementById('hubHideDrawingsBtn')?.addEventListener('click', () => {
    TVStore.allDrawingsHidden = !TVStore.allDrawingsHidden;
    const lbl = document.getElementById('hubHideDrawingsLbl');
    if (lbl) lbl.textContent = TVStore.allDrawingsHidden ? '👁 Show Tools' : '👁 Hide Tools';
    panes.forEach(p => p.scheduleOverlayDraw?.());
    showToast(TVStore.allDrawingsHidden ? 'Drawings hidden (Clean Chart)' : 'Drawings visible');
  });


  /* ==========================================================================
     NOXALGO V12.11 PRO TRADER SUITE:
     1) Prop Firm Drawdown Guard (Daily + Max Trailing DD) + Auto Partial 50% + BE
     2) Spread Spike & Killzone Pre-Trade Guard
     3) Auto HTF -> LTF Drawing Projection Toggle Sync
     4) DXY / XAGUSD Correlation & SMT Divergence Live Strip
     ========================================================================== */
  const PRO_RISK_KEY = 'nox_pro_risk_cfg_v1';

  function loadProRiskCfg() {
    const def = {
      autoPartialBe: true,
      partialTriggerR: 1.0,
      partialClosePct: 50,
      maxOverallDdPct: 8.0,
      maxSpreadPts: 45,
      killzoneGuard: false,
      hardSlLock: true,
      hardNewsLock: true
    };
    try { return Object.assign(def, JSON.parse(localStorage.getItem(PRO_RISK_KEY) || '{}')); }
    catch (_) { return def; }
  }

  function saveProRiskCfg(patch) {
    const next = Object.assign(loadProRiskCfg(), patch || {});
    try { localStorage.setItem(PRO_RISK_KEY, JSON.stringify(next)); } catch (_) {}
    window.CloudSyncEngine?.scheduleBasicSync?.();
    return next;
  }

  window.NoxProRisk = {
    getConfig: loadProRiskCfg,
    updateConfig: saveProRiskCfg
  };

  function buildPropDrawdownMeterHtml(paperAcc) {
    if (!paperAcc) return '';
    const cfg = loadProRiskCfg();
    const dg = window.NoxDisciplineGuardian?.getState?.() || { dailyPnL: 0, maxDailyLossPct: 3.0 };
    const startBal = 10000;
    const peakBal = Math.max(startBal, Number(paperAcc.peakBalance || paperAcc.balance || startBal));
    const equity = Number(paperAcc.equity ?? paperAcc.balance ?? startBal);

    const dailyLossUsd = Math.max(0, -(Number(dg.dailyPnL) || 0));
    const dailyDdPct = (dailyLossUsd / Math.max(100, startBal)) * 100;
    const dailyCap = Math.max(0.5, Number(dg.maxDailyLossPct) || 3.0);
    const dailyFill = Math.min(100, (dailyDdPct / dailyCap) * 100);

    const overallDdPct = Math.max(0, ((peakBal - equity) / Math.max(100, peakBal)) * 100);
    const overallCap = Math.max(1.0, Number(cfg.maxOverallDdPct) || 8.0);
    const overallFill = Math.min(100, (overallDdPct / overallCap) * 100);

    const clsOf = (pct) => pct >= 80 ? 'danger' : (pct >= 50 ? 'warn' : '');

    return `<div class="prop-dd-card">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span class="sec-cap" style="margin:0;">PROP CAPITAL &amp; DRAWDOWN GUARD</span>
        <span style="font-size:10px;color:var(--text-muted);">Peak $${peakBal.toFixed(0)}</span>
      </div>
      <div class="prop-dd-row">
        <div class="prop-dd-head"><span>Daily Drawdown</span><strong class="num">${dailyDdPct.toFixed(2)}% / ${dailyCap.toFixed(1)}%</strong></div>
        <div class="prop-dd-bar"><div class="prop-dd-fill ${clsOf(dailyFill)}" style="width:${dailyFill.toFixed(1)}%;"></div></div>
      </div>
      <div class="prop-dd-row">
        <div class="prop-dd-head"><span>Max Trailing Drawdown</span><strong class="num">${overallDdPct.toFixed(2)}% / ${overallCap.toFixed(1)}%</strong></div>
        <div class="prop-dd-bar"><div class="prop-dd-fill ${clsOf(overallFill)}" style="width:${overallFill.toFixed(1)}%;"></div></div>
      </div>
    </div>`;
  }

  function isInsideActiveKillzoneIST() {
    const d = new Date(Date.now() + 19800 * 1000);
    const h = d.getUTCHours() + d.getUTCMinutes() / 60;
    // London Open KZ (12:30-16:30 IST) or NY AM/PM KZ (17:30-01:30 IST)
    return (h >= 12.5 && h <= 16.5) || (h >= 17.5 || h <= 1.5);
  }

  function buildPreTradeSpreadAndKillzoneRows(pane) {
    const cfg = loadProRiskCfg();
    const sym = pane?.sym || 'XAUUSD';
    const meta = TVStore.getSymMeta(sym);
    const bid = pane?.lastBid ?? pane?.bars?.slice(-1)?.[0]?.close ?? 0;
    const ask = (pane?.lastAsk && pane.lastAsk > bid) ? pane.lastAsk : (bid ? bid + Math.pow(10, -meta.prec) * 2 : 0);
    const spreadPts = (bid && ask) ? Math.round((ask - bid) * Math.pow(10, meta.prec)) : 0;
    const spreadSpike = spreadPts > (Number(cfg.maxSpreadPts) || 45);
    const spreadRow = `<label class="smc-check-item" style="${spreadSpike ? 'border-color:#F23645;' : ''}">
      <input type="checkbox" class="smc-chk" ${spreadSpike ? '' : 'checked'} />
      <span style="${spreadSpike ? 'color:#F23645;font-weight:700;' : ''}">${spreadSpike ? `⚠ Spread Spike: ${spreadPts} pts (Limit ${cfg.maxSpreadPts} pts)!` : `Spread Normal: ${spreadPts} pts (≤ ${cfg.maxSpreadPts} pts)`}</span>
    </label>`;

    let kzRow = '';
    if (cfg.killzoneGuard) {
      const inKz = isInsideActiveKillzoneIST();
      const sess = detectIstTradingSession(Date.now());
      kzRow = `<label class="smc-check-item" style="${inKz ? '' : 'border-color:#F59E0B;'}">
        <input type="checkbox" class="smc-chk" ${inKz ? 'checked' : ''} />
        <span style="${inKz ? '' : 'color:#F59E0B;font-weight:600;'}">${inKz ? `Active Killzone Window (${sess})` : `⚠ Outside Killzone (${sess} — Chop Risk)`}</span>
      </label>`;
    }
    return spreadRow + kzRow;
  }

  // -------------------- AUTO HTF -> LTF PROJECTION + PRO RISK SETTINGS WIRING --------------------
  (function initProTraderSettingsUI() {
    const syncHtfProjToggles = () => {
      const on = TVStore.settings?.htfToLtfProjection !== false;
      const t1 = document.getElementById('htfProjectionToggle');
      const t2 = document.getElementById('hubHtfProjChk');
      if (t1) t1.checked = on;
      if (t2) t2.checked = on;
    };
    const setHtfProj = (val) => {
      TVStore.settings.htfToLtfProjection = !!val;
      TVStore.saveSettings();
      syncHtfProjToggles();
      panes.forEach(p => p.scheduleOverlayDraw?.());
      showToast(val ? 'HTF → LTF Projection ON (LTF clutter hidden on HTF)' : 'HTF → LTF Projection OFF');
    };
    document.getElementById('htfProjectionToggle')?.addEventListener('change', (e) => setHtfProj(e.target.checked));
    document.getElementById('hubHtfProjChk')?.addEventListener('change', (e) => setHtfProj(e.target.checked));
    syncHtfProjToggles();

    const cfg = loadProRiskCfg();
    const pbeTog = document.getElementById('autoPartialBeToggle');
    if (pbeTog) {
      pbeTog.checked = cfg.autoPartialBe !== false;
      pbeTog.onchange = () => {
        saveProRiskCfg({ autoPartialBe: pbeTog.checked });
        showToast(pbeTog.checked ? 'Auto Partial 50% + BE @ +1R ON' : 'Auto Partial + BE OFF');
      };
    }

    const kzTog = document.getElementById('killzoneGuardToggle');
    if (kzTog) {
      kzTog.checked = !!cfg.killzoneGuard;
      kzTog.onchange = () => {
        saveProRiskCfg({ killzoneGuard: kzTog.checked });
        showToast(kzTog.checked ? 'Killzone Warning ON' : 'Killzone Warning OFF');
      };
    }

    const ddValEl = document.getElementById('settingMaxDdValue');
    if (ddValEl) ddValEl.textContent = `${Number(cfg.maxOverallDdPct || 8).toFixed(1)}%`;
    document.getElementById('settingMaxDdRow')?.addEventListener('click', () => {
      const cur = loadProRiskCfg().maxOverallDdPct || 8.0;
      const next = parseFloat(prompt('Prop Firm Max Trailing Drawdown % (e.g. 6, 8, 10):', String(cur)) || '');
      if (isFinite(next) && next >= 2 && next <= 25) {
        saveProRiskCfg({ maxOverallDdPct: next });
        if (ddValEl) ddValEl.textContent = `${next.toFixed(1)}%`;
        showToast(`Max Trailing DD limit set to ${next.toFixed(1)}%`);
      }
    });

    const spValEl = document.getElementById('settingMaxSpreadValue');
    if (spValEl) spValEl.textContent = `${Number(cfg.maxSpreadPts || 45)} pts`;
    document.getElementById('settingMaxSpreadRow')?.addEventListener('click', () => {
      const cur = loadProRiskCfg().maxSpreadPts || 45;
      const next = parseInt(prompt('Spread Spike Warning Limit in points (e.g. 30, 45, 60):', String(cur)) || '', 10);
      if (isFinite(next) && next >= 5 && next <= 500) {
        saveProRiskCfg({ maxSpreadPts: next });
        if (spValEl) spValEl.textContent = `${next} pts`;
        showToast(`Spread Spike Guard set to ${next} pts`);
      }
    });
  })();

  // -------------------- DXY / XAGUSD CORRELATION & SMT DIVERGENCE ENGINE --------------------
  let smtTimer = null;

  async function refreshSmtCorrelationStrip() {
    const strip = document.getElementById('smtCorrStrip');
    const badge = document.getElementById('smtStatusBadge');
    const txt = document.getElementById('smtCorrText');
    if (!strip || strip.classList.contains('hidden') || !txt) return;

    const p = activePane();
    const curSym = String(p?.sym || 'XAUUSD').toUpperCase();
    const bars = p?.bars || [];
    if (bars.length < 15) {
      txt.textContent = 'Waiting for chart bars...';
      return;
    }

    // Compare current asset against correlated peer (XAUUSD <-> XAGUSD & EURUSD/DXY; BTCUSD <-> ETHUSD)
    const isCrypto = curSym.includes('BTC') || curSym.includes('ETH') || curSym.includes('SOL');
    const peerSym = isCrypto ? (curSym.includes('BTC') ? 'ETHUSD' : 'BTCUSD') : 'XAGUSD';
    const dxyProxySym = 'EURUSD';

    const calcDirFromBars = (arr) => {
      if (!arr || arr.length < 12) return null;
      const recent = arr.slice(-16);
      const half = Math.floor(recent.length / 2);
      const firstHi = Math.max(...recent.slice(0, half).map(b => b.high));
      const secHi = Math.max(...recent.slice(half).map(b => b.high));
      const firstLo = Math.min(...recent.slice(0, half).map(b => b.low));
      const secLo = Math.min(...recent.slice(half).map(b => b.low));
      const chg = ((recent[recent.length - 1].close - recent[0].open) / Math.max(1e-6, recent[0].open)) * 100;
      return { madeHH: secHi > firstHi, madeLL: secLo < firstLo, chg };
    };

    const mainDir = calcDirFromBars(bars);
    let peerDir = null;
    let dxyChg = null;

    // Pull peer data via existing DataFeed or live quotes (zero extra backend needed!)
    try {
      const peerPane = panes.find(x => String(x.sym || '').toUpperCase() === peerSym && x.bars?.length >= 15);
      if (peerPane) {
        peerDir = calcDirFromBars(peerPane.bars);
      } else if (window.DataFeed?.loadLatestBars) {
        const pb = await window.DataFeed.loadLatestBars(peerSym, Number(p.tf) || 900, 18);
        if (pb && pb.length >= 12) peerDir = calcDirFromBars(pb);
      }
    } catch (_) {}

    const qEur = TVStore.quotes?.[dxyProxySym];
    if (qEur && qEur.open > 0 && qEur.last > 0) {
      dxyChg = -(((qEur.last - qEur.open) / qEur.open) * 100); // Inverse EURUSD = live DXY proxy
    }

    let smtState = 'ALIGNED';
    let smtCls = '';
    if (mainDir && peerDir) {
      if (mainDir.madeHH && !peerDir.madeHH) { smtState = 'BEAR SMT'; smtCls = 'bear'; }
      else if (mainDir.madeLL && !peerDir.madeLL) { smtState = 'BULL SMT'; smtCls = 'bull'; }
      else if (mainDir.chg > 0 && peerDir.chg > 0) { smtState = 'BULL SYNC'; smtCls = 'bull'; }
      else if (mainDir.chg < 0 && peerDir.chg < 0) { smtState = 'BEAR SYNC'; smtCls = 'bear'; }
    }

    if (badge) {
      badge.textContent = smtState;
      badge.className = 'smt-badge ' + smtCls;
    }

    const peerStr = peerDir ? `${peerSym} ${peerDir.chg >= 0 ? '▲' : '▼'}${Math.abs(peerDir.chg).toFixed(2)}%` : `${peerSym} --`;
    const dxyStr = dxyChg != null ? ` · DXY ${dxyChg >= 0 ? '▲' : '▼'}${Math.abs(dxyChg).toFixed(2)}%` : '';
    txt.textContent = `${curSym} ${mainDir?.chg >= 0 ? '▲' : '▼'}${Math.abs(mainDir?.chg || 0).toFixed(2)}% vs ${peerStr}${dxyStr}`;
  }

  function setSmtStripVisible(show) {
    const strip = document.getElementById('smtCorrStrip');
    const hubBtn = document.getElementById('hubSmtStripBtn');
    if (!strip) return;
    strip.classList.toggle('hidden', !show);
    hubBtn?.classList.toggle('active', show);
    if (smtTimer) { clearInterval(smtTimer); smtTimer = null; }
    if (show) {
      refreshSmtCorrelationStrip();
      smtTimer = setInterval(refreshSmtCorrelationStrip, 25000);
    }
  }

  document.getElementById('hubSmtStripBtn')?.addEventListener('click', () => {
    const strip = document.getElementById('smtCorrStrip');
    const willShow = strip?.classList.contains('hidden');
    setSmtStripVisible(!!willShow);
    closeSlidingHub();
    showToast(willShow ? 'SMT / DXY Correlation Strip ON' : 'SMT Strip Hidden');
  });
  document.getElementById('smtRefreshBtn')?.addEventListener('click', () => { refreshSmtCorrelationStrip(); showToast('SMT refreshed'); });
  document.getElementById('smtCloseBtn')?.addEventListener('click', () => setSmtStripVisible(false));


  /* ==========================================================================
     NOXALGO V12.12 PRO EXECUTION & LIQUIDITY ENGINE:
     1) Hard Red-News Guard Helper (±5m) + Hard SL / News Lock Settings Wiring
     2) Direct Chart-to-Order (`▶ Buy` / `▶ Sell` / `● LIVE`) on Position Boxes
     3) 1-Tap Auto-Clearing DOL Liquidity Toggle in Layout Hub
     4) 2-Second Top-Down MTF Bias (1D/4H/1H/15m) + Premium/Discount + ADR % Strip
     ========================================================================== */
  window.NoxNewsGuard = {
    getImminentRedNews(windowMin = 5) {
      if (typeof cachedNewsEvents === 'undefined' || !Array.isArray(cachedNewsEvents)) return null;
      const now = Date.now();
      const winMs = Math.max(1, Number(windowMin) || 5) * 60 * 1000;
      const hit = cachedNewsEvents.find(e => e.impact === 'High' && e.ts >= now - winMs && e.ts <= now + winMs);
      if (!hit) return null;
      const diffMin = Math.round((hit.ts - now) / 60000);
      const minsStr = diffMin === 0 ? 'NOW' : (diffMin > 0 ? `in ${diffMin}m` : `${Math.abs(diffMin)}m ago`);
      return Object.assign({}, hit, { diffMin, minsStr });
    }
  };

  // Wire Hard SL Lock & Hard Red-News Lock toggles in Settings
  (function initV12_12HardLockSettings() {
    const cfg = loadProRiskCfg();
    const slTog = document.getElementById('hardSlLockToggle');
    if (slTog) {
      slTog.checked = cfg.hardSlLock !== false;
      slTog.onchange = () => {
        saveProRiskCfg({ hardSlLock: slTog.checked });
        showToast(slTog.checked ? 'Hard SL Lock ON (Widening SL blocked)' : 'Hard SL Lock OFF');
      };
    }
    const nwTog = document.getElementById('hardNewsLockToggle');
    if (nwTog) {
      nwTog.checked = cfg.hardNewsLock !== false;
      nwTog.onchange = () => {
        saveProRiskCfg({ hardNewsLock: nwTog.checked });
        showToast(nwTog.checked ? 'Hard Red-News Lock (±5m) ON' : 'Hard Red-News Lock OFF');
      };
    }
  })();

  // Direct Chart-to-Order Button (`#objExecTradeBtn`) on Selected Long/Short Position Box!
  document.getElementById('objExecTradeBtn')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const p = activePane();
    const d = p?.drawings?.find(x => x.id === p.selectedDrawingId);
    if (!p || !d || (d.type !== 'long' && d.type !== 'short')) return;

    const side = d.type === 'long' ? 'BUY' : 'SELL';
    const meta = TVStore.getSymMeta(p.sym);

    // If already linked to a LIVE trade, open quick Live Manage Modal (BE / Close / Drag info)!
    if (d.linkedTradeId) {
      const acc = window.NoxPaperTrade?.getAccount?.();
      const pos = (acc?.positions || []).find(x => x.id === d.linkedTradeId) || (acc?.pending || []).find(x => x.id === d.linkedTradeId);
      if (pos) {
        const pnl = Number(pos.profit || 0);
        const wrap = document.createElement('div');
        wrap.className = 'modal-backdrop open';
        wrap.style.zIndex = '9790';
        wrap.innerHTML = `<div class="modal-card" style="max-width:350px;width:92%;padding:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <strong style="font-size:15px;">● LIVE ${pos.side} ${pos.sym} (${pos.lot}L)</strong>
            <button type="button" class="tv-top-icon" id="closeLmBtn" style="width:28px;height:28px;">✕</button>
          </div>
          <div class="health-row"><span>Entry / Live PnL</span><strong class="num" style="color:${pnl >= 0 ? '#089981' : '#F23645'};">${Number(pos.entry).toFixed(meta.prec)} (${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)})</strong></div>
          <div class="health-row"><span>SL / TP</span><strong class="num">${pos.sl ? Number(pos.sl).toFixed(meta.prec) : '--'} / ${pos.tp ? Number(pos.tp).toFixed(meta.prec) : '--'}</strong></div>
          <div style="font-size:11px;color:var(--text-muted);margin:6px 0 12px;">Tip: Drag the TP or SL handles on this box directly on the chart to trail your live trade!</div>
          <div style="display:flex;gap:8px;">
            <button type="button" id="lmBeBtn" class="soft-pill-action" style="margin-top:0;height:38px;font-size:12px;">Move SL → BE</button>
            <button type="button" id="lmCloseTradeBtn" class="soft-pill-action" style="margin-top:0;height:38px;font-size:12px;color:#F23645;">Close Trade</button>
          </div>
        </div>`;
        wrap.onclick = (ev) => { if (ev.target === wrap) wrap.remove(); };
        document.body.appendChild(wrap);
        wrap.querySelector('#closeLmBtn')?.addEventListener('click', () => wrap.remove());
        wrap.querySelector('#lmBeBtn')?.addEventListener('click', async () => {
          const r = await window.NoxPaperTrade?.modifyOrder?.(pos.id, { breakeven: true });
          if (r?.ok) {
            d.p3 = pos.entry;
            p.saveDrawings(); p.scheduleOverlayDraw();
            showToast(`SL moved to Breakeven (${pos.entry})`);
          }
          wrap.remove();
        });
        wrap.querySelector('#lmCloseTradeBtn')?.addEventListener('click', async () => {
          await window.NoxPaperTrade?.closeOrder?.(pos.id);
          delete d.linkedTradeId;
          p.saveDrawings(); p.scheduleOverlayDraw(); updateObjectEditBar();
          showToast('Live trade closed');
          wrap.remove();
        });
        return;
      }
      delete d.linkedTradeId;
    }

    const entryPx = Number(d.p1);
    const tpPx = Number(d.p2);
    const slPx = Number(d.p3);
    if (!isFinite(entryPx) || !isFinite(slPx) || !isFinite(tpPx) || entryPx <= 0) {
      showToast('Invalid position box prices');
      return;
    }

    const rk = typeof window.NoxRiskCalc === 'function' ? window.NoxRiskCalc(p.sym, entryPx, slPx, tpPx) : { lot: 0.10, riskPct: 1, riskUsd: 100 };
    const livePx = p.lastBid ?? p.bars?.slice(-1)?.[0]?.close ?? entryPx;
    const isBuy = side === 'BUY';
    const orderType = (isBuy && entryPx < livePx - livePx * 0.0005) || (!isBuy && entryPx > livePx + livePx * 0.0005) ? 'LIMIT' : 'MARKET';

    runWithPreTradeSmcChecklist(side, async () => {
      if (!window.NoxPaperTrade?.placeOrder) return;
      const res = await window.NoxPaperTrade.placeOrder({
        symbol: p.sym,
        side,
        orderType,
        lot: rk.lot,
        entry: orderType === 'LIMIT' ? entryPx : livePx,
        sl: slPx,
        tp: tpPx,
        drawBox: false,
        note: `Direct Chart Box (${rk.riskPct}% risk)`
      });
      if (res?.ok) {
        d.linkedTradeId = res.tradeId;
        d.p1 = res.entry;
        d.p2 = res.tp;
        d.p3 = res.sl;
        p.saveDrawings();
        p.scheduleOverlayDraw();
        updateObjectEditBar();
        renderTradingView();
        updateMT5StatusBadges();
        showToast(`✓ ${side} ${res.orderType} ${rk.lot.toFixed(2)}L live! Drag box handles to trail SL/TP.`);
      } else {
        showToast(res?.error || 'Order blocked');
      }
    });
  });

  // 1-Tap Auto-Clearing DOL Liquidity Toggle in Layout Hub
  function syncDolHubBtnUI() {
    const btn = document.getElementById('hubDolToggleBtn');
    if (btn) btn.classList.toggle('active', !!TVStore.indicators?.dol?.enabled);
  }
  document.getElementById('hubDolToggleBtn')?.addEventListener('click', () => {
    if (!TVStore.indicators?.dol) return;
    TVStore.indicators.dol.enabled = !TVStore.indicators.dol.enabled;
    TVStore.indicators.dol.hidden = false;
    TVStore.saveIndicators();
    applyStudiesToVisiblePanes();
    syncDolHubBtnUI();
    closeSlidingHub();
    showToast(TVStore.indicators.dol.enabled ? 'Auto-Clearing Unswept DOL Liquidity ON' : 'DOL Liquidity OFF');
  });
  syncDolHubBtnUI();

  // -------------------- 2-SECOND TOP-DOWN MTF BIAS + ADR EXHAUSTION STRIP --------------------
  let mtfAdrTimer = null;

  function resampleBarsLocal(bars, targetSec) {
    if (!bars || bars.length < 4) return [];
    const out = [];
    let cur = null;
    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];
      const bkt = Math.floor(b.time / targetSec) * targetSec;
      if (!cur || cur.time !== bkt) {
        if (cur) out.push(cur);
        cur = { time: bkt, open: b.open, high: b.high, low: b.low, close: b.close };
      } else {
        if (b.high > cur.high) cur.high = b.high;
        if (b.low < cur.low) cur.low = b.low;
        cur.close = b.close;
      }
    }
    if (cur) out.push(cur);
    return out;
  }

  function quickTrendDir(bars) {
    if (!bars || bars.length < 5) return 0;
    const n = bars.length;
    const fLen = Math.min(9, Math.max(3, Math.floor(n / 3)));
    const sLen = Math.min(21, Math.max(5, Math.floor(n / 2)));
    const ef = window.IndicatorsMath?.calcEMA?.(bars, fLen) || [];
    const es = window.IndicatorsMath?.calcEMA?.(bars, sLen) || [];
    const c = bars[n - 1].close;
    const fv = ef.length ? ef[ef.length - 1].value : c;
    const sv = es.length ? es[es.length - 1].value : c;
    let sc = 0;
    if (fv > sv) sc++; else if (fv < sv) sc--;
    if (c > sv) sc++; else if (c < sv) sc--;
    return sc > 0 ? 1 : (sc < 0 ? -1 : 0);
  }

  function refreshMtfAndAdrStrip() {
    const strip = document.getElementById('mtfAdrStrip');
    const pillsEl = document.getElementById('mtfBiasPills');
    const adrEl = document.getElementById('adrMeterBadge');
    if (!strip || strip.classList.contains('hidden') || !pillsEl || !adrEl) return;

    const p = activePane();
    const bars = p?.bars || [];
    if (bars.length < 20) {
      pillsEl.textContent = 'Loading MTF...';
      adrEl.textContent = 'ADR --%';
      return;
    }

    const curTf = Math.max(60, Number(p.tf) || 300);
    const tfChecks = [
      { lbl: '1D', sec: 86400 },
      { lbl: '4H', sec: 14400 },
      { lbl: '1H', sec: 3600 },
      { lbl: '15m', sec: 900 }
    ];

    const chips = tfChecks.map(t => {
      const src = t.sec > curTf ? resampleBarsLocal(bars, t.sec) : bars;
      const dir = quickTrendDir(src.length >= 6 ? src : bars);
      const cls = dir > 0 ? 'mtf-chip-b' : (dir < 0 ? 'mtf-chip-s' : 'mtf-chip-n');
      const arr = dir > 0 ? '▲' : (dir < 0 ? '▼' : '•');
      return `<span class="${cls}">${t.lbl}${arr}</span>`;
    });

    // Macro Premium / Discount % of loaded window
    const slice = bars.slice(-Math.min(bars.length, 200));
    let hi = -Infinity, lo = Infinity;
    slice.forEach(b => { if (b.high > hi) hi = b.high; if (b.low < lo) lo = b.low; });
    const lastC = bars[bars.length - 1].close;
    const pdPct = hi > lo ? Math.round(((lastC - lo) / (hi - lo)) * 100) : 50;
    const pdTag = pdPct >= 60 ? `PREM ${pdPct}%` : (pdPct <= 40 ? `DISC ${pdPct}%` : `EQ ${pdPct}%`);
    pillsEl.innerHTML = `${chips.join(' ')} <span style="color:var(--text-muted);font-weight:600;">${pdTag}</span>`;

    // 14-Day ADR Exhaustion Meter (Today High-Low / 14D Avg Daily Range)
    const dailyBars = curTf >= 86400 ? bars : resampleBarsLocal(bars, 86400);
    if (dailyBars.length >= 2) {
      const todayBar = dailyBars[dailyBars.length - 1];
      const pastDays = dailyBars.slice(Math.max(0, dailyBars.length - 15), dailyBars.length - 1);
      const avgDailyRange = pastDays.reduce((a, b) => a + Math.max(0, b.high - b.low), 0) / Math.max(1, pastDays.length);
      const todayRange = Math.max(0, todayBar.high - todayBar.low);
      const adrPct = avgDailyRange > 0 ? Math.round((todayRange / avgDailyRange) * 100) : 0;
      adrEl.textContent = adrPct >= 95 ? `ADR ${adrPct}% !` : `ADR ${adrPct}%`;
      adrEl.className = 'adr-pill' + (adrPct >= 92 ? ' exhausted' : (adrPct >= 75 ? ' warn' : ''));
    } else {
      // Fallback: 14-bar ATR expansion estimate on high-frequency chart with <2 days loaded
      const atr14 = window.IndicatorsMath?.calcATR?.(bars, 14)?.slice(-1)?.[0]?.value || 0;
      const dayBars = bars.slice(-Math.min(bars.length, Math.max(8, Math.round(86400 / curTf))));
      const dRng = Math.max(...dayBars.map(x => x.high)) - Math.min(...dayBars.map(x => x.low));
      const estAdr = atr14 > 0 ? Math.round((dRng / (atr14 * 12)) * 100) : 50;
      adrEl.textContent = `ADR ~${Math.min(180, estAdr)}%`;
      adrEl.className = 'adr-pill' + (estAdr >= 92 ? ' exhausted' : (estAdr >= 75 ? ' warn' : ''));
    }
  }

  function setMtfAdrStripVisible(show) {
    const strip = document.getElementById('mtfAdrStrip');
    const hubBtn = document.getElementById('hubMtfAdrBtn');
    if (!strip) return;
    strip.classList.toggle('hidden', !show);
    hubBtn?.classList.toggle('active', show);
    if (mtfAdrTimer) { clearInterval(mtfAdrTimer); mtfAdrTimer = null; }
    if (show) {
      refreshMtfAndAdrStrip();
      mtfAdrTimer = setInterval(refreshMtfAndAdrStrip, 10000);
    }
  }

  document.getElementById('hubMtfAdrBtn')?.addEventListener('click', () => {
    const strip = document.getElementById('mtfAdrStrip');
    const willShow = strip?.classList.contains('hidden');
    setMtfAdrStripVisible(!!willShow);
    closeSlidingHub();
    showToast(willShow ? '2s Top-Down MTF + ADR Strip ON' : 'MTF + ADR Strip Hidden');
  });
  document.getElementById('mtfAdrRefreshBtn')?.addEventListener('click', () => { refreshMtfAndAdrStrip(); showToast('MTF & ADR updated'); });
  document.getElementById('mtfAdrCloseBtn')?.addEventListener('click', () => setMtfAdrStripVisible(false));

})();
