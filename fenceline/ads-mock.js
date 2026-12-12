// Pretend ads for tests and local play: the same calls as ads-web.js, with a plain card instead of Google.
// On with localStorage 'fenceline.adsMock' = 'fill' (every ad loads), 'none' (nothing ever loads) or 'skip'
// (videos load but are closed before the end, so nothing is earned). Never on unless that key is set.
const SHOW_MS = 400;

export function mockMode() {
  try { return localStorage.getItem('fenceline.adsMock') || ''; } catch (e) { return ''; }
}

export function createMockAds(mode, hooks = {}, doc = document) {
  const log = (typeof window !== 'undefined' && (window.adLog = window.adLog || [])) || [];
  const event = (name, info) => { log.push(name); try { hooks.event?.(name, info); } catch (e) { /* ignore */ } };
  const fill = mode !== 'none';
  const playAd = (kind) => new Promise(resolve => {
    hooks.pause?.(true);
    const card = doc.createElement('div');
    card.className = 'mockad';
    card.textContent = kind === 'reward' ? 'Test video (reward)' : 'Test video';
    doc.body.append(card);
    // A test can keep the video on screen: window.mockAdHold, a promise, ends it when it settles.
    setTimeout(() => Promise.resolve(typeof window !== 'undefined' && window.mockAdHold).then(() => {
      card.remove(); hooks.pause?.(false);
      resolve({ shown: true, earned: kind === 'reward' && mode !== 'skip' });
    }), SHOW_MS);
  });
  return {
    name: 'mock',
    start() {},
    ready: kind => kind === 'video' && fill,
    async interstitial() {
      if (!fill) { event('ad_no_fill'); return { shown: false }; }
      const r = await playAd('video'); event('ad_interstitial_shown'); return r;
    },
    async offer(name) {
      if (!fill) { event('ad_no_fill'); return null; }
      event('ad_offer ' + name);
      return { show: async () => { const r = await playAd('reward'); event(r.earned ? 'ad_reward_earned' : 'ad_reward_dismissed'); return r; } };
    },
    sound() {},
    privacyNeeded: () => false,
    privacyOptions() {},
  };
}
