function isRecommendationLink(value) {
  try {
    const url = new URL(value);
    if (url.origin === 'https://books.google.com') {
      return !url.username && !url.password && !url.hash && url.pathname === '/books' &&
        /^\?id=[\w-]+$/.test(url.search);
    }
    if (url.username || url.password || url.search || url.hash) return false;
    if (url.origin === 'https://bookmeter.com') {
      return url.pathname === '/rankings/latest/read_book/bunko' || /^\/books\/\d+\/?$/.test(url.pathname);
    }
    if (url.origin === 'https://filmarks.com') {
      return url.pathname === '/list/trend' ||
        /^\/(?:movies\/\d+|(?:dramas|animes)\/\d+(?:\/\d+)?)\/?$/.test(url.pathname);
    }
    if (url.origin === 'https://ja.wikipedia.org') return /^\/wiki\/[^/]+$/.test(url.pathname);
    if (url.origin === 'https://commons.wikimedia.org') return /^\/wiki\/File:[^/]+$/.test(url.pathname);
  } catch {
    return false;
  }
  return false;
}

module.exports = { isRecommendationLink };
