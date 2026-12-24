# Nightstand
A Kindle-style PDF reader for Android. Reads PDFs from any app in Android's file picker (Google Drive, OneDrive, phone storage) and saves highlights, underlines, notes and drawings into the same PDF.

- `assets/www`: the reader. `src`: the Android shell with file access.
- Every push to `main` builds an APK and puts it under **Releases**.
- The signing key is kept in the repository's Actions secrets, never in the code.
- Dictionary: WordNet 3.0, Princeton University (`assets/www/dict/license.txt`). PDF engine: PDF.js (Apache-2.0). PDF writer: pdf-lib (MIT). Fonts: SIL Open Font License.
- Before each save, the previous version of the PDF is kept in the app's private storage.
