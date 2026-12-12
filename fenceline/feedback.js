// Settings' foot (Michael, 2026-12-12, audit 6 l1): a quiet "Send feedback" link that opens Michael's Google Form in the
// browser with the game's version already filled in, and the version itself in small grey under it, so a player with a
// problem can reach him and he can tell which release they have. The form's address is Remote Config `feedback_url`, so
// it can be swapped with no release: the form's own pre-filled link (Forms: ⋮ > Get pre-filled link) with {version}
// typed into its version question. No address set: no link, only the version.
import { platform, isApp } from './native.js';
import { tune } from './config.js';

/** The game's version as players see it: '2.18.5' in the app (its platform line), 'website' in a browser. */
export function gameVersion() {
  if (!isApp) return 'website';
  const v = /(\d+(?:\.\d+)+)/.exec(platform());
  return v ? v[1] : 'app';
}

/** The form's address for this phone, its {version} filled in, or '' (none set, or not an https link). */
export function feedbackUrl(raw = tune('feedback_url'), version = gameVersion()) {
  const url = String(raw || '').trim();
  if (!/^https:\/\/[^\s/]+\.[^\s/]+\//.test(url)) return '';
  return url.replace(/\{version\}|%7Bversion%7D/gi, encodeURIComponent(version));
}
