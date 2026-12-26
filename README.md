# Nightstand
A Kindle-style reader for Android. It opens PDF, EPUB and text files, and Word, Google Docs, slides and sheets as PDFs. Files come from Google Drive or the device. Highlights, underlines, notes and drawings are saved inside the same PDF or EPUB.

Your place, bookmarks, notes, shelves and reading days are the same on every device. They travel in one private file in your own Google Drive. There is no server.

A book you open from the device is copied into the `Nightstand` folder in your Drive at once (or when the internet is back). To switch this off, tap the sync line under *Library*.

New books go on a shelf by subject (Finance, Philosophy, Research papers…), worked out on the device from the title, the folder and the first pages. The copies in Drive sit in folders of the same names. Change a shelf in the book's menu.

**Online lookups & Discover:** the compass icon in the Library header opens *Discover* (book search, research papers, *For you* recommendations computed on the device, and a synced *Read later* list). When you search, open *For you*, look up a book's rating, or ask for a messy book's real name, Nightstand sends only search words, titles, author names, subjects or ISBNs — never your files, notes, Google account or device — to:
- **Apple Books search** (`itunes.apple.com`, pictures from `mzstatic.com`) for covers: only the book's title and author are sent,
- **Open Library** (`openlibrary.org`, `covers.openlibrary.org`) for book search, covers, descriptions, ratings and messy-name lookup,
- **Google Books** (`www.googleapis.com/books/v1/volumes`) only when Open Library is missing a description or rating,
- **arXiv** (`export.arxiv.org`) and **OpenAlex** (`api.openalex.org`) when searching research papers or paper recommendations.
All of these use HTTPS without cookies or API keys, and one switch in the Drive sheet (*Online lookups*) turns all of them off. Goodreads is never scraped; *See on Goodreads* simply opens its search page in your browser.

**Background sync (Android):** *Keep running in the background* in the Drive sheet (off by default) runs a quiet foreground service with a low-importance notification so Android does not stop Nightstand and your library checks Drive about every 5 minutes when online (and when the network returns). No wake locks are held between checks.

**Articles:** in your browser, tap Share and choose Nightstand. **Many books at once:** *Open > A whole folder*, or open a zip. **What you read:** the bars icon under Library's title row. **Paper turns, Bookshelf, Real covers & Understand this page:** switch between Covers and Shelf in Library (real covers from Open Library/Google Books when online lookups are on, or change any cover in the book menu), choose Paper/Slide/None page turns in Display settings, and tap the bulb icon in the reader for offline key sentences, hard words and opt-in *Ask Gemini* / Share.

On an iPhone (no sharing of articles there), open the website in Safari and choose *Share > Add to Home Screen*.

## One-time Google setup (about 10 minutes, free)
Google only lets an app into your Drive after you register it. Do this in the Google account that owns the Drive.

1. Open [console.cloud.google.com](https://console.cloud.google.com) and create a project called `Nightstand`.
2. Open **APIs & Services > Library**, find **Google Drive API** and press **Enable**.
3. Open **Google Auth Platform** and press **Get started**. App name `Nightstand`, your own email, audience **External**.
4. Under **Audience**, press **Publish app**. If you leave it in "Testing", Google ends your sign-in every 7 days.
5. Under **Clients**, press **Create client** and choose **Android**:
   - Package name: `in.prateek.nightstand`
   - SHA-1: `0F:BA:94:3E:18:17:68:38:7C:37:4E:47:7D:8C:06:56:B3:5E:72:02`
6. Wait a few minutes. In the app press **Connect Drive**. Google says it has not verified the app, because it is your own: choose **Advanced**, then continue, and tick every box.

For the website, also create a client of type **Web application**. Use the site's address without the path under *JavaScript origins* and the full address, ending in `/`, under *Redirect URIs*. Put its client ID in `assets/www/config.js`, or paste it on the site.

## How it is built
- `assets/www`: the reader. `src`: the Android shell (files, Google sign-in, reading aloud).
- `cloud.js`: how devices are kept in step. For each thing the newest change wins, and a deletion counts as a change.
- Every push to `main` runs `test/drive.mjs` (Chrome with a pretend Google Drive) and `test/phone.py` (a virtual phone). Only if both pass, a new APK appears under **Releases**.
- The app is always signed with the same key, kept in the repository's Actions secrets `SIGNING_KEY` and `SIGNING_PASSWORD`. Without that key, updates cannot be installed over the app.

## Limits
- Reading scans works for English print.
- EPUB books with copy protection do not open.
- Google can turn a document into a PDF only up to 10 MB.
- Notes on text, read-only, signed and password-protected files stay in the library file, not in the document.

Dictionary: WordNet 3.0, Princeton University (`assets/www/dict/license.txt`). PDF engine: PDF.js (Apache-2.0). PDF writer: pdf-lib (MIT). Scans: Tesseract.js (Apache-2.0). Articles: Readability by Mozilla (Apache-2.0). Fonts: SIL Open Font License.
