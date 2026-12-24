// Where the PDFs live: Android's file access inside the app, Google Drive itself on the website.
import { android } from './android.js';
import * as gdrive from './gdrive.js';
export const web = !window.Native;
if (web) window.Native = { ready() {}, bars(c) { let m = document.querySelector('meta[name=theme-color]'); if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.append(m); } m.content = c; }, copy(t) { navigator.clipboard?.writeText(t).catch(() => {}); }, share(title, text) { navigator.share ? navigator.share({ title, text }).catch(() => {}) : navigator.clipboard?.writeText(text); } };
export const cloud = web ? gdrive : null;
const on = web ? gdrive : android;
export const pick = (f) => on.pick(f), list = (t) => on.list(t), info = (u) => on.info(u), read = (u) => on.read(u), write = (u, b, k) => on.write(u, b, k);
export const why = (e) => ({ auth: 'Google Drive needs you to connect again.', offline: 'There is no internet right now.', permission: 'Android no longer lets the app open this file. Open it again with the button below.', read: 'The file could not be read. If it is in Drive or OneDrive, check your internet connection.', readonly: 'This PDF is read-only for the app. Open it through “Open PDF” and choose it from its own folder.', signed: 'This PDF is digitally signed, and editing it would break the signature.', locked: 'This PDF is protected, so nothing can be written into it.' }[e?.code] || e?.code || e?.message || 'Something went wrong');
