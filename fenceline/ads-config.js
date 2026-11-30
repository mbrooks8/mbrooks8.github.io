// The website's ads (Google AdSense / H5 Games Ads). Empty = no ads on the web, which is how it ships until
// Michael's AdSense account is approved. See docs/web-ads.md for where each value comes from.
// The Android app never reads this: it keeps AdMob (android/app/build.gradle.kts) so ads never double up.
export const WEB_ADS = {
  /** AdSense publisher id, "ca-pub-" and 16 digits. Empty turns every web ad off. */
  client: '',
  /** A display ad unit's slot number for the banner under the game screen. Empty: no banner (the videos can still run). */
  bannerSlot: '',
  /** true: Google's test ads only (data-adbreak-test), for trying it out before going live. */
  test: false,
};
