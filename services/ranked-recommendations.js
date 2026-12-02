const { readFile, writeFile, rename } = require('node:fs/promises');
const { loadRecommendations } = require('./recommendation-feed');
const { loadBookCover } = require('./book-covers');

const BOOKS = 'https://bookmeter.com/rankings/latest/read_book/bunko';
const FILMS = 'https://filmarks.com/list/trend';
const HEADERS = { 'User-Agent': 'SubmonitorDashboard/1.0 (https://github.com/m1g1me/submonitor-dashboard)' };
const MAX_ENTRIES = 5;
const CACHE_AGE = 6 * 60 * 60_000;
const RETRY_DELAY = 10 * 60_000;

function decodeTitle(text) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return text.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (entity, name) => {
    if (name[0] !== '#') return named[name.toLowerCase()] ?? entity;
    const hex = name[1].toLowerCase() === 'x';
    const code = Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : entity;
  }).replace(/\s+/g, ' ').trim();
}

function parseBooks(html) {
  const links = html.matchAll(/<div class="detail__title">\s*<a href="(\/books\/\d+)">([^<]+)<\/a>/g);
  const books = [];
  for (const [, link, title] of links) {
    const url = new URL(link, BOOKS).href;
    if (books.some(book => book.url === url)) continue;
    const name = decodeTitle(title);
    if (!name) continue;
    books.push({ kind: 'books', source: '読書メーター', rank: books.length + 1, title: name, url });
    if (books.length === MAX_ENTRIES) break;
  }
  return books;
}

function parseFilms(html) {
  const scripts = html.matchAll(/<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const [, json] of scripts) {
    let data;
    try { data = JSON.parse(json); } catch { continue; }
    if (data?.['@type'] !== 'ItemList' || !Array.isArray(data.itemListElement)) continue;
    return data.itemListElement.flatMap(entry => {
      if (!/^https:\/\/filmarks\.com\/movies\/\d+$/.test(entry?.url) ||
          typeof entry.name !== 'string' || !entry.name.trim() ||
          !Number.isInteger(entry.position) || entry.position < 1) return [];
      return [{
        kind: 'films', source: 'Filmarks', rank: entry.position, title: entry.name.trim(), url: entry.url
      }];
    }).sort((a, b) => a.rank - b.rank).slice(0, MAX_ENTRIES);
  }
  return [];
}

async function fetchRanking(url, parse, fetcher) {
  try {
    const response = await fetcher(url, { headers: HEADERS, redirect: 'error', signal: AbortSignal.timeout(8_000) });
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) return [];
    const html = await response.text();
    return html.length <= 1_000_000 ? parse(html) : [];
  } catch {
    return [];
  }
}

function lookupTitle(title) {
  return title.normalize('NFKC').replace(/\s+\([^)]*\).*$/, '').trim();
}

function createRankedRecommendations({ cacheFile, fetcher = fetch, now = Date.now } = {}) {
  const sources = {
    books: { url: BOOKS, parse: parseBooks, name: '読書メーター', path: /^https:\/\/bookmeter\.com\/books\/\d+$/ },
    films: { url: FILMS, parse: parseFilms, name: 'Filmarks', path: /^https:\/\/filmarks\.com\/movies\/\d+$/ }
  };
  const cache = {};
  const retryAfter = {};
  const detailCache = new Map();
  let initialization;
  let pending;
  let fallback = [];

  function initialize() {
    if (!initialization) initialization = readCache();
    return initialization;
  }

  async function readCache() {
    if (!cacheFile) return;
    try {
      const saved = JSON.parse(await readFile(cacheFile, 'utf8'));
      for (const [kind, source] of Object.entries(sources)) {
        const entry = saved?.[kind];
        if (!Number.isFinite(entry?.updatedAt) || !Array.isArray(entry.items)) continue;
        const items = entry.items.filter(item => Number.isInteger(item?.rank) &&
          item.rank >= 1 && item.rank <= MAX_ENTRIES && typeof item.title === 'string' &&
          source.path.test(item.url)).slice(0, MAX_ENTRIES)
          .map(({ title, rank, url }) => ({ kind, title, rank, url, source: source.name }));
        if (items.length) cache[kind] = { updatedAt: entry.updatedAt, items };
      }
    } catch { /* Missing or unreadable cache is rebuilt from the ranking pages. */ }
  }

  function rankedItems() {
    return ['books', 'films'].flatMap(kind => cache[kind]?.items ?? []);
  }

  async function refresh() {
    const groups = await Promise.all(Object.entries(sources).map(async ([kind, source]) => {
      if (now() < (retryAfter[kind] ?? 0) || now() - (cache[kind]?.updatedAt ?? -Infinity) < CACHE_AGE) {
        return false;
      }
      const items = await fetchRanking(source.url, source.parse, fetcher);
      if (!items.length) {
        retryAfter[kind] = now() + RETRY_DELAY;
        return false;
      }
      cache[kind] = { updatedAt: now(), items };
      return true;
    }));
    if (cacheFile && groups.some(Boolean)) {
      try {
        await writeFile(cacheFile + '.tmp', JSON.stringify(cache));
        await rename(cacheFile + '.tmp', cacheFile);
      } catch { /* Keep showing the in-memory cache. */ }
    }
    const ranked = rankedItems();
    if (ranked.length) {
      fallback = [];
      return ranked;
    }
    if (!fallback.length) fallback = await loadRecommendations(fetcher);
    return fallback;
  }

  async function getDetails(url) {
    await initialize();
    const item = rankedItems().find(candidate => candidate.url === url);
    if (!item) return null;
    const previous = detailCache.get(url);
    if (previous && now() < previous.expires) return previous.result;

    const title = lookupTitle(item.title);
    if (!title || title.length > 150 || title.includes('|')) return null;
    const entry = { expires: now() + CACHE_AGE };
    entry.result = Promise.all([
      loadRecommendations(fetcher, { [item.kind]: [title] }),
      item.kind === 'books' ? loadBookCover(item.url, fetcher) : null
    ]).then(([works, cover]) => {
      const work = works.find(candidate => lookupTitle(candidate.title) === title);
      if (work || cover) {
        return { description: work?.description, image: cover ?? work?.image, detailsUrl: work?.url };
      }
      entry.expires = now() + RETRY_DELAY;
      return null;
    });
    if (detailCache.size >= 32) detailCache.delete(detailCache.keys().next().value);
    detailCache.set(url, entry);
    return entry.result;
  }

  return {
    async cached() {
      await initialize();
      return rankedItems();
    },
    async list() {
      await initialize();
      if (!pending) pending = refresh().finally(() => { pending = undefined; });
      return pending;
    },
    getDetails
  };
}

module.exports = { createRankedRecommendations };
