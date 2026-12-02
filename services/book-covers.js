const BOOKS_ORIGIN = 'https://books.google.com';

function readIsbn10(html) {
  const match = /<div class="group__image">\s*<a href="https:\/\/www\.amazon\.co\.jp\/dp\/(\d{9}[\dX])(?:[/?"])/i.exec(html);
  if (!match) return '';
  const isbn = match[1].toUpperCase();
  const checksum = [...isbn].reduce((sum, digit, i) => sum + (digit === 'X' ? 10 : Number(digit)) * (10 - i), 0);
  return checksum % 11 === 0 ? isbn : '';
}

async function loadBookCover(bookUrl, fetcher) {
  if (!/^https:\/\/bookmeter\.com\/books\/\d+$/.test(bookUrl)) return null;
  const options = { redirect: 'error', signal: AbortSignal.timeout(8_000) };
  try {
    const book = await fetcher(bookUrl, options);
    if (!book.ok) return null;
    const isbn = readIsbn10(await book.text());
    if (!isbn) return null;

    const query = new URL('/books', BOOKS_ORIGIN);
    const key = 'ISBN:' + isbn;
    query.search = new URLSearchParams({ jscmd: 'viewapi', bibkeys: key });
    const response = await fetcher(query.href, options);
    if (!response.ok) return null;
    const data = /^\s*var _GBSBookInfo = (\{[\s\S]*\});\s*$/.exec(await response.text());
    const thumbnail = new URL(data ? JSON.parse(data[1])[key]?.thumbnail_url : '');
    const id = thumbnail.searchParams.get('id');
    if (thumbnail.origin !== BOOKS_ORIGIN || thumbnail.pathname !== '/books/content' ||
        thumbnail.username || thumbnail.password || !/^[\w-]+$/.test(id ?? '')) return null;

    const cover = new URL('/books/content', BOOKS_ORIGIN);
    cover.search = new URLSearchParams({ id, printsec: 'frontcover', img: '1', zoom: '5' });
    return { thumbnail: cover.href, url: BOOKS_ORIGIN + '/books?id=' + id, source: 'Google Books' };
  } catch {
    return null;
  }
}

module.exports = { loadBookCover };
