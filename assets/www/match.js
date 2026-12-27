// Pure Unicode book-title & author matching, refusal checks, candidate scoring, and safe HTML-to-text.
// Zero browser/network dependencies so Node tests and all modules share the exact same rules.

const EXT_RE = /\.(pdf|epub|txt|md)$/i;
const ARTICLES = /^(the|a|an)$/;
const HONORIFIC = /^(dr|prof|mr|mrs|ms|miss|sir|lady|rev|st|jr|sr|ii|iii|iv|phd|md)$/;
const ROLE_RE = /\((?:author|translator|trans|editor|ed|foreword|introduction|intro|illustrator|illus|afterword|compiled|retold|abridged|narrator)\b[^)]*\)/gi;
const VAGUE = /^(one|two|three|four|five|six|seven|eight|nine|ten|first|second|third|notes?|chapter|document|untitled|file|scan|copy|draft|final|report|test|part|unit|module|lecture|page|paper|download|new|book|guide|manual|summary|vol|volume|index|\d+)$/;

const ABOUT_RE = /\b(?:summary|summaries|study\s+guide|reading\s+guide|workbook|analysis|companion|cliff'?s?\s*notes|spark\s*notes|book\s+notes|key\s+takeaways|takeaways|action\s+plan|review\s+and\s+analysis|unofficial\s+guide|teacher'?s?\s+guide|instructor'?s?\s+manual|solutions?\s+manual|discussion\s+guide|lit\s*charts?|cheat\s*sheet|quick\s+read|minute\s+read|instaread|blinkist|bookrags|shmoop|enotes|gradesaver|supersummary|novel\s+guide|reading\s+notes)\b/i;
const ABOUT_LEAD_RE = /^\s*(?:summary|guide|notes|analysis|review|commentary)\s+(?:of|to|on|for)\b/i;

const COLLECT_RE = /\s\/\s|\band\s+other\s+(?:stories|novels|works|essays|poems|tales|writings|plays|pieces|fables|sketches|novellas)\b|\b(?:omnibus|box(?:ed)?\s*set|antholog(?:y|ies)|trilog(?:y|ies)|tetralog(?:y|ies)|compendium|bundle|multi[- ]?pack|saga\s+collection|collection)\b|\b(?:collected|complete|selected)\s+(?:works|writings|novels|stories|essays|poems|plays|tales|series|fiction|non[- ]?fiction|books|editions)\b|\b\d+\s*[-–]?\s*in\s*[-–]?\s*\d+\b|\b(?:books?|vols?\.?|volumes?|parts?|pts?\.?)\s*\d+\s*[-–—&]\s*\d+\b|\b(?:two|three|four|five|six|seven|eight|nine|ten|\d+)\s+(?:classic\s+|great\s+|complete\s+)?(?:novels|books|stories|works|tales|plays|novellas)\b/i;

const EDITION_NOISE_RE = /\b(?:red\s+classics|penguin\s+classics|wordsworth|modern\s+library|oxford\s+world'?s?|everyman'?s?|signet\s+classics|annotated|illustrated|enhanced(?:\s+edition)?|unabridged|abridged|large\s+print|bilingual|reprint|special\s+edition|deluxe(?:\s+edition)?|translated(?:\s+by)?|translation|introduction\s+by|foreword\s+by|with\s+notes|hardcover|paperback|kindle(?:\s+edition)?|ebook|revised(?:\s+edition)?|new\s+translation|edition|reissue|centenary|anniversary)\b/i;
const MINOR_WORD = /^(a|an|and|as|at|but|by|for|from|in|into|nor|of|on|or|the|to|up|with|vs\.?)$/;

const ROMAN = { i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12, xiii: 13, xiv: 14, xv: 15, xvi: 16, xvii: 17, xviii: 18, xix: 19, xx: 20 };
const WORD_NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const VOL_RE = /\b(?:volume|vol\.?|book|bk\.?|part|pt\.?|tome|no\.?)\s*\(?\s*(\d{1,3}|xx|xix|xviii|xvii|xvi|xv|xiv|xiii|xii|xi|ix|x|viii|vii|vi|iv|v|iii|ii|i)\s*\)?(?=$|[\s:,.;)\]\-–—])/i;
const VOL_WORD_RE = /\b(?:volume|vol\.?|book|bk\.?|part|pt\.?|tome)\s+(one|two|three|four|five|six|seven|eight|nine|ten)(?=$|[\s:,.;)\]\-–—])/i;

const SCRIPTS = [
  ['Latin', /\p{Script=Latin}/u],
  ['Cyrillic', /\p{Script=Cyrillic}/u],
  ['Devanagari', /\p{Script=Devanagari}/u],
  ['Arabic', /\p{Script=Arabic}/u],
  ['Han', /\p{Script=Han}/u],
  ['Hiragana', /\p{Script=Hiragana}/u],
  ['Katakana', /\p{Script=Katakana}/u],
  ['Hangul', /\p{Script=Hangul}/u],
  ['Greek', /\p{Script=Greek}/u],
  ['Hebrew', /\p{Script=Hebrew}/u],
  ['Bengali', /\p{Script=Bengali}/u],
  ['Tamil', /\p{Script=Tamil}/u],
  ['Telugu', /\p{Script=Telugu}/u],
  ['Kannada', /\p{Script=Kannada}/u],
  ['Malayalam', /\p{Script=Malayalam}/u],
  ['Gujarati', /\p{Script=Gujarati}/u],
  ['Gurmukhi', /\p{Script=Gurmukhi}/u],
  ['Oriya', /\p{Script=Oriya}/u],
  ['Thai', /\p{Script=Thai}/u],
];

const FIRST_ALIAS = {
  feodor: 'fyodor', fiodor: 'fyodor', theodor: 'fyodor',
  lev: 'leo', leon: 'leo',
  nikolai: 'nicholas', nikolay: 'nicholas', nicolas: 'nicholas',
  alexei: 'alexey', aleksandr: 'alexander', alexandre: 'alexander',
  sergei: 'sergey', mikhail: 'michael', pyotr: 'peter',
  ivan: 'ivan', vladimir: 'vladimir', dmitry: 'dmitri', dmitrii: 'dmitri',
  yevgeny: 'eugene', evgeny: 'eugene',
};

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  rsquo: '\u2019', lsquo: '\u2018', rdquo: '\u201d', ldquo: '\u201c',
  mdash: '\u2014', ndash: '\u2013', hellip: '\u2026', middot: '\u00b7',
  bull: '\u2022', copy: '\u00a9', reg: '\u00ae', trade: '\u2122',
};

/** Safe plain-text conversion for Apple HTML descriptions and entities (no innerHTML). */
export function cleanText(raw, max = 1800) {
  if (!raw) return '';
  let s = typeof raw === 'string' ? raw : (typeof raw.value === 'string' ? raw.value : '');
  if (!s) return '';
  s = s.replace(/<(?:script|style)[^>]*>[\s\S]*?<\/(?:script|style)>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|li|h[1-6]|tr)>/gi, '\n')
    .replace(/<li[^>]*>/gi, '- ')
    .replace(/<[^>]*>/g, '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const cp = parseInt(h, 16);
      return cp > 0 && cp <= 0x10ffff ? (cp === 0xa0 ? ' ' : String.fromCodePoint(cp)) : '';
    })
    .replace(/&#([0-9]+);/g, (_, d) => {
      const cp = parseInt(d, 10);
      return cp > 0 && cp <= 0x10ffff ? (cp === 0xa0 ? ' ' : String.fromCodePoint(cp)) : '';
    })
    .replace(/&([a-z]+);/gi, (m, k) => ENTITIES[k.toLowerCase()] ?? m)
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t\f\v\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return max && s.length > max ? s.slice(0, max).trim() : s;
}

/** Unicode lowercase words (letters + digits), accents stripped, file extension removed. */
export function words(s) {
  const clean = String(s || '')
    .replace(EXT_RE, '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[\u2018\u2019'`]/g, '');
  return clean.match(/[\p{L}\p{N}]+/gu) || [];
}

export const norm = (s) => words(s).join(' ');

export function coreTitle(s) {
  const t = String(s || '').replace(EXT_RE, '').trim();
  const m = t.split(/\s*[:(\u2013\u2014]|\s+-\s+/);
  const head = (m[0] || '').replace(/^["'\u201c\u201d\u2018\u2019]+|["'\u201c\u201d\u2018\u2019]+$/g, '').trim();
  return head || t;
}

export function titleWords(s) {
  const pre = String(s || '')
    .replace(/\b(?:volume|vol\.?)\s*\(?\s*(\d{1,3}|xx|xix|xviii|xvii|xvi|xv|xiv|xiii|xii|xi|ix|x|viii|vii|vi|iv|v|iii|ii|i)\s*\)?(?=$|[\s:,.;)\]\-–—])/gi, (_, v) => `volume ${/^\d+$/.test(v) ? +v : ROMAN[v.toLowerCase()]}`)
    .replace(/\b(?:part|pt\.?)\s*\(?\s*(\d{1,3}|xx|xix|xviii|xvii|xvi|xv|xiv|xiii|xii|xi|ix|x|viii|vii|vi|iv|v|iii|ii|i)\s*\)?(?=$|[\s:,.;)\]\-–—])/gi, (_, v) => `part ${/^\d+$/.test(v) ? +v : ROMAN[v.toLowerCase()]}`)
    .replace(/\b(?:book|bk\.?)\s*\(?\s*(\d{1,3}|xx|xix|xviii|xvii|xvi|xv|xiv|xiii|xii|xi|ix|x|viii|vii|vi|iv|v|iii|ii|i)\s*\)?(?=$|[\s:,.;)\]\-–—])/gi, (_, v) => `book ${/^\d+$/.test(v) ? +v : ROMAN[v.toLowerCase()]}`)
    .replace(/\b(volume|vol\.?|part|pt\.?|book|bk\.?|tome)\s+(one|two|three|four|five|six|seven|eight|nine|ten)\b/gi, (_, k, w) => `${k.toLowerCase().startsWith('v') ? 'volume' : k.toLowerCase().startsWith('p') ? 'part' : k.toLowerCase().startsWith('b') ? 'book' : 'tome'} ${WORD_NUM[w.toLowerCase()]}`);
  const w = words(pre);
  const out = [];
  for (let i = 0; i < w.length; i++) {
    // Leading the/a/an ignored, and internal the/a/an ignored so "Notes from Underground" = "Notes from the Underground"
    if (ARTICLES.test(w[i])) continue;
    out.push(w[i]);
  }
  return out.length ? out : w;
}

export function scriptsOf(s) {
  const txt = String(s || ''), set = new Set();
  for (const [name, re] of SCRIPTS) if (re.test(txt)) set.add(name);
  return set;
}

export const hasNonLatin = (s) => {
  for (const k of scriptsOf(s)) if (k !== 'Latin') return true;
  return false;
};

export function scriptMismatch(want, cand) {
  const ws = want instanceof Set ? want : scriptsOf(want);
  const cs = cand instanceof Set ? cand : scriptsOf(cand);
  if (!ws.size || !cs.size) return false;
  for (const k of cs) if (!ws.has(k)) return true;
  return false;
}

export const isCollection = (s) => COLLECT_RE.test(String(s || ''));
export const isAboutBook = (s) => {
  const t = String(s || '');
  return ABOUT_RE.test(t) || ABOUT_LEAD_RE.test(t);
};

export function volumeOf(s) {
  const t = String(s || '').replace(/\b(?:books?|vols?\.?|volumes?|parts?|pts?\.?)\s*\d+\s*[-–—&]\s*\d+\b/gi, '');
  const m = t.match(VOL_RE);
  if (m) {
    const v = m[1].toLowerCase();
    if (/^\d+$/.test(v)) return parseInt(v, 10);
    return ROMAN[v] ?? null;
  }
  const mw = t.match(VOL_WORD_RE);
  return mw ? WORD_NUM[mw[1].toLowerCase()] ?? null : null;
}

function editDist1(a, b) {
  if (a === b) return true;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1 || Math.min(la, lb) < 4) return false;
  let i = 0, j = 0, d = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++d > 1) return false;
    if (la > lb) i++;
    else if (lb > la) j++;
    else { i++; j++; }
  }
  return d + (la - i) + (lb - j) <= 1;
}

/** Transliteration-aware surname folding (Dostoevsky/Dostoyevsky/Dostoievski/Dostoevskii, Tolstoy/Tolstoi). */
export function foldName(raw) {
  let s = words(raw).join('');
  if (s.length <= 2) return s;
  s = s.replace(/^(?:al|el)(?=[a-z]{4})/, '')
    .replace(/(?:skiy|skii|skoy|skoi|sky|ski)$/g, 'ski')
    .replace(/(?:iy|ii|yi|y)$/g, 'i')
    .replace(/oy$/g, 'oi')
    .replace(/yev|iev/g, 'ev')
    .replace(/ye/g, 'e')
    .replace(/ie/g, 'e')
    .replace(/oe/g, 'o')
    .replace(/ae/g, 'e')
    .replace(/ph/g, 'f')
    .replace(/ck/g, 'k')
    .replace(/([a-z])\1+/g, '$1');
  return s;
}

function foldFirst(w) {
  const f = FIRST_ALIAS[w] || w;
  return foldName(f);
}

function splitAuthorList(input) {
  if (!input) return [];
  const arr = Array.isArray(input) ? input : [String(input)];
  const out = [];
  for (const raw of arr) {
    const cleaned = String(raw || '').replace(ROLE_RE, ' ').replace(/\s+/g, ' ').trim();
    if (!cleaned || /^(unknown|anonymous|unspecified|various|editor|n\/a)$/i.test(cleaned)) continue;
    const chunks = cleaned.split(/\s*(?:;|\/|\||&|\band\b|\bwith\b|\b(?:trans(?:lated)?\.?|edited|ed\.?|foreword|introduction|illustrations?|illus\.?)\s+by\b)\s*/i);
    for (const ch of chunks) {
      const p = ch.trim().replace(/^[.,;:]+|[.,;:]+$/g, '');
      if (!p) continue;
      if (p.includes(',')) {
        const parts = p.split(',').map((x) => x.trim()).filter(Boolean);
        // "Dostoevsky, Fyodor" or "Tolstoy, L. N." -> single author
        if (parts.length === 2 && parts[0].split(/\s+/).length <= 2 && parts[1].split(/\s+/).length <= 2) {
          out.push(`${parts[1]} ${parts[0]}`);
        } else {
          for (const sub of parts) out.push(sub);
        }
      } else out.push(p);
    }
  }
  return out;
}

function parseAuthor(name) {
  const rawToks = words(name).filter((w) => !HONORIFIC.test(w));
  if (!rawToks.length) return null;
  const last = foldName(rawToks[rawToks.length - 1]);
  const first = rawToks.length >= 2 ? rawToks[0] : '';
  return { raw: name, first, firstFold: first ? foldFirst(first) : '', isInit: first.length === 1, last, tokens: rawToks };
}

/** Returns 'match' | 'conflict' | 'none'. Handles initials, "Surname, First", transliterations, co-author lists. */
export function authorsAgree(wantAuthor, candAuthor) {
  const wa = splitAuthorList(wantAuthor).map(parseAuthor).filter(Boolean);
  const ca = splitAuthorList(candAuthor).map(parseAuthor).filter(Boolean);
  if (!wa.length || !ca.length) return 'none';
  for (const w of wa) {
    for (const c of ca) {
      if (!w.last || !c.last) continue;
      const lastOk = w.last === c.last || (w.last.length >= 5 && c.last.length >= 5 && editDist1(w.last, c.last));
      if (!lastOk) continue;
      if (w.first && c.first) {
        const firstOk = w.first === c.first
          || w.firstFold === c.firstFold
          || ((w.isInit || c.isInit) && w.first[0] === c.first[0])
          || (w.first.length >= 5 && c.first.length >= 5 && editDist1(w.first, c.first));
        if (firstOk) return 'match';
      } else {
        return 'match';
      }
    }
  }
  return 'conflict';
}

const sameSeq = (a, b) => a.length > 0 && a.length === b.length && a.every((x, i) => x === b[i]);
const fuzzySameSeq = (a, b) => a.length > 0 && a.length === b.length && a.every((x, i) => x === b[i] || editDist1(x, b[i]));
const sameSet = (a, b) => {
  if (!a.length || a.length !== b.length) return false;
  const sb = new Set(b);
  return a.every((x) => sb.has(x));
};

function isVagueCore(wtc, authRes) {
  return authRes !== 'match' && wtc.length === 1 && VAGUE.test(wtc[0]);
}

function titleCleanPenalty(title, wantTitle) {
  const t = String(title || '').trim();
  const wt = String(wantTitle || '').trim();
  let p = 0;
  if (t.length > 4 && t === t.toUpperCase() && /\p{L}/u.test(t)) p -= 15;
  else if (t.length > 4 && t === t.toLowerCase() && /\p{L}/u.test(t)) p -= 12;
  if (/^['"\u2018\u2019\u201c\u201d]|['"\u2018\u2019\u201c\u201d]$/.test(t)) p -= 10;
  if (EDITION_NOISE_RE.test(t) && !EDITION_NOISE_RE.test(wt)) p -= 10;
  if ((/\([^)]+\)|\[[^\]]+\]/.test(t)) && !(/\([^)]+\)|\[[^\]]+\]/.test(wt))) p -= 10;
  if (/^[A-Z][\p{L}'-]{2,20}\.\s+\S/u.test(t) && !/^(Dr|Mr|Ms|St|No|Vol)\./i.test(t)) p -= 8;
  // Prefer proper title casing ("Malgudi Days" > "Malgudi days", "Notes from the Underground" > "Notes From The Underground")
  const rawW = t.split(/\s+/);
  if (rawW.length >= 2) {
    let lowerContent = 0;
    for (let i = 1; i < rawW.length; i++) {
      const tok = rawW[i].replace(/^[^a-zA-Z\p{L}]+|[^a-zA-Z\p{L}]+$/gu, '');
      if (tok.length >= 2 && !MINOR_WORD.test(tok.toLowerCase()) && /^\p{Ll}/u.test(tok)) lowerContent++;
    }
    if (lowerContent) p -= Math.min(4, lowerContent * 1.5);
  }
  if (rawW.length >= 3) {
    const innerMinor = rawW.slice(1).filter((x) => MINOR_WORD.test(x.toLowerCase()));
    if (innerMinor.length) {
      const lowerOk = innerMinor.every((x) => x === x.toLowerCase());
      p += lowerOk ? 2 : -2;
    }
  }
  return p;
}

/**
 * Scores a candidate against { title, author, scripts?, allowCollection? }.
 * Returns 0 when refused, positive number (> 0) when acceptable; higher is better/cleaner.
 */
export function score(want, cand) {
  const wtRaw = String(want?.title || '').trim();
  const ctRaw = String(cand?.title || '').trim();
  if (!wtRaw || !ctRaw) return 0;

  const wScripts = want.scripts instanceof Set ? want.scripts : scriptsOf(want.scripts || wtRaw);
  if (scriptMismatch(wScripts, ctRaw)) return 0;

  const allowCol = !!want.allowCollection || isCollection(wtRaw);
  if (isCollection(ctRaw) && !allowCol) return 0;
  if (isAboutBook(ctRaw) && !isAboutBook(wtRaw)) return 0;
  if (volumeOf(ctRaw) !== volumeOf(wtRaw)) return 0;

  const authRes = authorsAgree(want.author, cand.author);
  if (authRes === 'conflict') return 0;

  const wt = titleWords(wtRaw), ct = titleWords(ctRaw);
  const wtc = titleWords(coreTitle(wtRaw)), ctc = titleWords(coreTitle(ctRaw));
  if (!wt.length || !ct.length || !wtc.length || !ctc.length) return 0;
  if (isVagueCore(wtc, authRes)) return 0;

  const wHasSub = wt.length > wtc.length;
  const cHasSub = ct.length > ctc.length;
  let base = 0;

  if (sameSeq(wt, ct)) base = 92;
  else if (sameSeq(wtc, ctc)) {
    if (!cHasSub && !wHasSub) base = 88;
    else if (cHasSub && !wHasSub) base = 78;
    else if (!cHasSub && wHasSub) base = 76;
    else base = 74;
  } else if (sameSeq(wt, ctc)) base = 78;
  else if (sameSeq(wtc, ct)) base = 80;
  else if (authRes === 'match' && sameSet(wtc, ctc) && wtc.length >= 2) base = 70;
  else if (authRes === 'match' && fuzzySameSeq(wtc, ctc) && wtc.length >= 2) base = 66;
  else return 0;

  // Reject bare comma-separated extra titles even if core stripped weirdly
  if (authRes !== 'match' && wtRaw.indexOf(',') < 0 && ctRaw.indexOf(',') >= 0 && !sameSeq(wt, ct)) {
    const segs = ctRaw.split(',').map((s) => s.trim()).filter(Boolean);
    if (segs.length >= 2 && words(segs[1]).length >= 2 && /^[A-Z\p{Lu}]/u.test(segs[1])) return 0;
  }

  let total = base;
  if (authRes === 'match') {
    total += 15;
    // Slight preference for single clean Latin author over Cyrillic/multi-author clutter
    const caStr = Array.isArray(cand.author) ? cand.author.join(', ') : String(cand.author || '');
    if (scriptMismatch(wScripts, caStr)) total -= 10;
    const cList = splitAuthorList(cand.author), wList = splitAuthorList(want.author);
    if (cList.length > Math.max(1, wList.length)) total -= 2;
  } else if (Array.isArray(cand.author) ? cand.author.length : cand.author) {
    const caStr = Array.isArray(cand.author) ? cand.author.join(', ') : String(cand.author || '');
    if (scriptMismatch(wScripts, caStr)) total -= 10;
  }

  total += titleCleanPenalty(ctRaw, wtRaw);
  // Prefer exact wording (including articles) when two editions of the same work match equally well
  if (norm(ctRaw) === norm(wtRaw)) total += 1;
  // Subtle preference for cleaner shorter titles and slightly richer edition counts (never overrides cleanliness)
  if (!cHasSub && wHasSub === false) total += 1;
  if (cand.editionCount > 0) total += Math.min(3, Math.log10(1 + cand.editionCount));
  if (cand.src === 'ap') total += 1.5;
  if (cand.hasCover) total += 0.5;
  return total > 0 ? Math.round(total * 100) / 100 : 1;
}

/**
 * Returns the single best candidate matching `want`, or null if none pass or two DIFFERENT works tie.
 * Several editions of the SAME work are never treated as a tie: picks the cleanest usual title.
 */
export function best(cands, want, minScore = 60) {
  if (!Array.isArray(cands) || !cands.length || !want?.title) return null;
  const scored = [];
  for (const c of cands) {
    const s = score(want, c);
    if (s >= minScore) scored.push({ c, s, core: titleWords(coreTitle(c.title)).join(' ') });
  }
  if (!scored.length) return null;
  scored.sort((a, b) => b.s - a.s || String(a.c.title || '').length - String(b.c.title || '').length);
  const top = scored[0];
  // If a DIFFERENT work ties at the exact top score, refuse (unsure)
  const diffTie = scored.find((x, i) => i > 0 && x.s === top.s && x.core !== top.core);
  if (diffTie) return null;
  return top.c;
}

/** True when two catalog items represent the same book work (for deduplicating search results). */
export function sameWork(a, b) {
  if (!a?.title || !b?.title) return false;
  if (a.kind && b.kind && a.kind !== b.kind) return false;
  if (scriptMismatch(a.title, b.title) || scriptMismatch(b.title, a.title)) return false;
  if (volumeOf(a.title) !== volumeOf(b.title)) return false;
  if (isCollection(a.title) !== isCollection(b.title)) return false;
  if (isAboutBook(a.title) !== isAboutBook(b.title)) return false;
  const ac = titleWords(coreTitle(a.title)), bc = titleWords(coreTitle(b.title));
  if (!sameSeq(ac, bc)) return false;
  const ar = authorsAgree(a.author, b.author);
  if (ar === 'match') return true;
  if (ar === 'conflict') return false;
  return sameSeq(titleWords(a.title), titleWords(b.title));
}

/** True if two titles+authors represent the same right book name (used to avoid redundant renames). */
export function sameRightName(curTitle, bestTitle, bestAuthor) {
  if (!curTitle || !bestTitle) return false;
  const sp = String(curTitle).match(/^(.+?)\s+[-–—]\s+(.+)$/);
  const curT = sp ? sp[1].trim() : String(curTitle).trim();
  const curA = sp ? sp[2].trim() : '';
  if (isCollection(curT) !== isCollection(bestTitle)) return false;
  if (isAboutBook(curT) !== isAboutBook(bestTitle)) return false;
  if (volumeOf(curT) !== volumeOf(bestTitle)) return false;
  if (scriptMismatch(curT, bestTitle) || scriptMismatch(bestTitle, curT)) return false;
  if (!sameSeq(titleWords(curT), titleWords(bestTitle))) return false;
  if (bestAuthor) {
    if (!curA) return false; // current name is missing author, so adding author IS better
    return authorsAgree(curA, bestAuthor) === 'match';
  }
  return true;
}

export function splitTitleAuthor(raw) {
  const s = String(raw || '').replace(/\.(pdf|epub|txt|md)$/i, '').trim();
  const m = s.match(/^(.+?)\s+[-–—]\s+([A-Z][\p{L}.'\s-]{2,50})$/u);
  return m ? { title: m[1].trim(), author: m[2].trim() } : { title: s, author: '' };
}

/** Two books can only be the same work (sameWork) when these agree: a quick first look before the full comparison. */
export const workKey = (title) => titleWords(coreTitle(title)).join(' ');
/** A lookup over many books: has({title, author}) is true when the same work is among them. */
export function workIndex(list) {
  const m = new Map();
  for (const x of list) { const k = workKey(x.title); if (k) (m.get(k) || m.set(k, []).get(k)).push({ title: x.title, author: x.author || '' }); }
  return { has: (w) => (m.get(workKey(w.title)) || []).some((x) => sameWork(x, { title: w.title, author: w.author || '' })) };
}
