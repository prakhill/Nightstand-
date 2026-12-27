// Where the books live: Google Drive itself (drive:… addresses), or Android's own file access for this device and other apps.
import { android, ask2 } from './android.js';
import * as gdrive from './gdrive.js'; import * as local from './local.js';
export const web = !window.Native;
if (web) window.Native = {
  ready() {},
  deviceInfo() { const ua = navigator.userAgent || '', os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad/i.test(ua) ? 'iOS' : /Mac/i.test(ua) ? 'Mac' : /Win/i.test(ua) ? 'Windows' : /Linux/i.test(ua) ? 'Linux' : 'Web', br = /Edg/i.test(ua) ? 'Edge' : /Chrome/i.test(ua) ? 'Chrome' : /Firefox/i.test(ua) ? 'Firefox' : /Safari/i.test(ua) ? 'Safari' : 'Browser'; return JSON.stringify({ name: `${br} on ${os}`, model: os, ver: 'web' }); },
  bars(c) { let m = document.querySelector('meta[name=theme-color]'); if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.append(m); } m.content = c; },
  copy(t) { navigator.clipboard?.writeText(t).catch(() => {}); },
  share(title, text) { navigator.share ? navigator.share({ title, text }).catch(() => {}) : navigator.clipboard?.writeText(text); },
  awake() {},
  speak(id, text, rate) { const s = window.speechSynthesis; if (!s) return setTimeout(() => window.__spoke?.(id, false), 0); s.cancel(); const u = new SpeechSynthesisUtterance(text); u.rate = rate; u.onend = () => window.__spoke?.(id, true); u.onerror = (e) => window.__spoke?.(id, e.error === 'interrupted' || e.error === 'canceled'); s.speak(u); },
  hush() { window.speechSynthesis?.cancel(); },
};
else gdrive.bridge(ask2);
export const cloud = gdrive, isDrive = (u) => /^drive:/.test(u || '');
const on = (u) => local.isLocal(u) ? local : isDrive(u) ? gdrive : /^content:/.test(u || '') ? android : web ? gdrive : android;
export const hold = local.hold, isLocal = local.isLocal;
export const pick = (f) => (web ? local : android).pick(f), list = (t) => on(t).list(t), info = (u) => on(u).info(u), read = (u) => on(u).read(u), write = (u, b, k) => on(u).write(u, b, k);
export const rename = (u, name) => on(u).rename ? on(u).rename(u, name) : Promise.reject({ code: 'norename' });
export const why = (e) => ({
  play: 'Google Drive sign-in needs Google Play services, which are not installed on this device. Everything else works without it.',
  boxes: 'Tick every Google Drive box on Google\'s page, then try again.',
  setup: 'Google does not know this app yet. Do the one-time setup in the project\'s README on GitHub, wait a few minutes, then try again.',
  auth: 'Google Drive needs you to connect again.',
  offline: 'Google Drive or the internet could not be reached.',
  permission: 'Android no longer lets the app open this file. Open it again from its folder.',
  read: 'The file could not be read. If it is in Drive or OneDrive, check your internet connection.',
  gone: 'This file is no longer in Google Drive, or it is no longer shared with you.',
  full: 'Your Google Drive is full.',
  export: 'This document is too long for Google to turn into a PDF (its limit is 10 MB).',
  api: 'Turn on “Google Drive API” in your Google project, wait a few minutes, then try again.',
  readonly: 'You may read this file but not change it.',
  norename: 'The file could not be renamed where it sits, so only its title in Nightstand was changed.',
  signed: 'This PDF is digitally signed, and editing it would break the signature.',
  locked: 'This PDF is protected, so nothing can be written into it.',
  text: 'A plain text file has no place for notes inside it.',
  drm: 'This book has copy protection (DRM), so it only opens in its own shop\'s app.',
  app: 'It is kept inside Nightstand.',
  web: 'This page could not be reached. Check the internet connection and the link.',
  site: 'The website refused to hand over this page. Some sites only allow their own app or a browser, or the link is no longer right.',
  article: 'No article was found on this page. It may need a sign-in, or it only appears inside its own app or browser.',
  zip: 'This zip is locked with a password.',
  big: 'This file is over 100 MB, so it was skipped.',
  empty: 'There are no books in it.',
  zero: 'This file is empty.',
  damaged: 'This PDF is damaged or incomplete. Try downloading it again.',
  password: 'It needs a password. Open it by itself.',
  notbook: 'This file is not a PDF, EPUB or text file that can be read.',
}[e?.code] || e?.code || e?.message || 'Something went wrong');
