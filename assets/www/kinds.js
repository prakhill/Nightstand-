// Shared kind helper: one source of truth for book | paper | article | document
// across library UI, book sheet, covers, ratings, renaming, sync and Drive folders.

export const KINDS = ['book', 'paper', 'article', 'document'];
export const KIND_LABEL = { book: 'Books', paper: 'Papers', article: 'Articles', document: 'Documents' };
export const KIND_SINGULAR = { book: 'Book', paper: 'Research paper', article: 'Article', document: 'Document' };

export function kindOf(b) {
  if (!b) return 'book';
  if (b.web) return 'article';
  if (b.kind && KIND_LABEL[b.kind]) return b.kind;
  if (b.shelf === 'Research papers') return 'paper';
  return 'book';
}

export function isBook(b) {
  return !!b && kindOf(b) === 'book';
}

export function categoryOf(b) {
  if (!b) return '';
  const k = kindOf(b);
  if (k === 'paper') return b.field || '';
  return b.shelf && b.shelf !== 'Research papers' ? b.shelf : '';
}

export function topicOf(b) {
  return b?.topic || '';
}
