// Ads on the website: Google's H5 Games Ads (adBreak) for the video between puzzles and the optional videos
// (hint, 2x points), and one AdSense display unit for the banner. ads.js decides when; this file only talks to Google.
// - Google's script loads only when ads are on (ads-config.js) and only after the game is up, so start-up stays fast.
// - Blocked or not filled: nothing waits and nothing is offered ("Watch" buttons appear only once Google has a video).
// - Consent (EEA, UK, Switzerland, US states) is Google's own message from AdSense > Privacy & messaging, shown by
//   the same script; Settings > Privacy choices opens it again.
const SRC = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js';
const OFFER_WAIT = 2500;  // ms to wait for Google to say whether it has a rewarded video
const BREAK_WAIT = 120000; // give up on an ad break that never finishes

/** [cfg] = WEB_ADS; [hooks.event](name, info) for the log. [win] is the window (tests pass their own). */
export function createWebAds(cfg, hooks = {}, win = window) {
  const doc = win.document;
  const event = (name, info) => { try { hooks.event?.(name, info); } catch (e) { /* logging never breaks ads */ } };
  let loaded = false, ready = false, blocked = false, bar = null, gdpr = false;

  function start() {
    if (loaded) return;
    loaded = true;
    win.adsbygoogle = win.adsbygoogle || [];
    win.adBreak = win.adConfig = o => win.adsbygoogle.push(o);
    const s = doc.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = `${SRC}?client=${encodeURIComponent(cfg.client)}`;
    s.setAttribute('data-ad-frequency-hint', '30s');
    if (cfg.test) s.setAttribute('data-adbreak-test', 'on');
    s.onerror = () => { blocked = true; event('ad_blocked'); hideBar(); };
    doc.head.append(s);
    win.adConfig({ preloadAdBreaks: 'on', sound: hooks.soundOn?.() === false ? 'off' : 'on', onReady: () => { ready = true; event('ad_ready'); } });
  }
  const usable = () => { start(); return ready && !blocked; };

  /** One adBreak; resolves with what happened. */
  function adBreak(opts) {
    return new Promise(resolve => {
      let done = false, shown = false, earned = false;
      const finish = status => { if (done) return; done = true; clearTimeout(t); resolve({ shown, earned, status }); };
      const t = setTimeout(() => finish('timeout'), BREAK_WAIT);
      win.adBreak({
        ...opts,
        beforeAd: () => { shown = true; hooks.pause?.(true); },
        afterAd: () => hooks.pause?.(false),
        ...(opts.type === 'reward' ? { adViewed: () => { earned = true; }, adDismissed: () => { earned = false; } } : {}),
        adBreakDone: info => { hooks.pause?.(false); finish(info?.breakStatus || 'other'); },
      });
    });
  }

  return {
    name: 'web',
    start,
    /** Reward videos are only known once asked for (offer); the video between puzzles just tries. */
    ready: kind => kind === 'video' ? usable() : false,
    async interstitial() {
      if (!usable()) return { shown: false };
      const r = await adBreak({ type: 'next', name: 'between-puzzles' });
      event(r.shown ? 'ad_interstitial_shown' : 'ad_no_fill', { status: r.status });
      return r;
    },
    /** Asks Google for a rewarded video. Resolves an offer {show()} when one is ready, else null. */
    offer(name) {
      if (!usable()) return Promise.resolve(null);
      return new Promise(resolve => {
        let answered = false, showFn = null, result = null;
        const answer = v => { if (!answered) { answered = true; clearTimeout(t); resolve(v); } };
        const t = setTimeout(() => answer(null), OFFER_WAIT);
        const offer = {
          show: () => {
            if (!showFn) return Promise.resolve({ shown: false, earned: false });
            const f = showFn; showFn = null; f();
            return result;
          },
        };
        let shown = false, earned = false, settle;
        result = new Promise(r => { settle = r; });
        win.adBreak({
          type: 'reward', name,
          beforeReward: fn => { showFn = fn; answer(offer); },
          beforeAd: () => { shown = true; hooks.pause?.(true); },
          afterAd: () => hooks.pause?.(false),
          adViewed: () => { earned = true; },
          adDismissed: () => { earned = false; },
          adBreakDone: info => {
            hooks.pause?.(false);
            const status = info?.breakStatus || 'other';
            if (!answered) event('ad_no_fill', { status, name });
            answer(null);
            settle({ shown, earned, status });
          },
        });
      });
    },
    banner(on) {
      if (!on || !cfg.bannerSlot || blocked) { hideBar(); return; }
      start();
      if (bar) return;
      const ins = doc.createElement('ins');
      ins.className = 'adsbygoogle';
      ins.style.cssText = 'display:block;width:100%;height:var(--adbar)';
      ins.setAttribute('data-ad-client', cfg.client);
      ins.setAttribute('data-ad-slot', cfg.bannerSlot);
      ins.setAttribute('data-ad-format', 'horizontal');
      ins.setAttribute('data-full-width-responsive', 'false');
      bar = doc.createElement('div');
      bar.id = 'adbar';
      bar.setAttribute('aria-label', 'Advertisement');
      bar.append(ins);
      doc.body.append(bar);
      doc.body.classList.add('hasadbar');
      // Google marks a slot it couldn't fill; then the bar goes away so the board gets the room back.
      const watch = new win.MutationObserver(() => { if (ins.getAttribute('data-ad-status') === 'unfilled') { event('ad_no_fill', { name: 'banner' }); hideBar(); } });
      watch.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
      bar._watch = watch;
      try { win.adsbygoogle.push({}); event('ad_banner'); } catch (e) { hideBar(); }
    },
    sound(on) { if (loaded) win.adConfig({ sound: on ? 'on' : 'off' }); },
    /** Google's consent message applies here (EEA, UK, Switzerland): Settings shows Privacy choices. */
    privacyNeeded() {
      // The CMP answers a moment later, so this returns what it said last time (Settings is built again often).
      try { win.__tcfapi?.('getTCData', 2, (d, ok) => { if (ok !== false) gdpr = !!(d && d.gdprApplies); }); } catch (e) { /* no CMP */ }
      return gdpr && !!win.googlefc;
    },
    privacyOptions() {
      const fc = win.googlefc = win.googlefc || {};
      fc.callbackQueue = fc.callbackQueue || [];
      fc.callbackQueue.push(() => { try { fc.showRevocationMessage?.(); } catch (e) { /* nothing to open */ } });
    },
  };

  function hideBar() {
    if (!bar) { doc.body.classList.remove('hasadbar'); return; }
    bar._watch?.disconnect();
    bar.remove(); bar = null;
    doc.body.classList.remove('hasadbar');
  }
}
