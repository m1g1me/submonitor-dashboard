const NEWS_ORIGIN = 'https://news.web.nhk';
const NEWS_FEED = NEWS_ORIGIN + '/n-data/conf/na/rss/cat0.xml';

async function getTopNewsFeed(fetcher = fetch) {
  try {
    const response = await fetcher(NEWS_FEED, {
      redirect: 'error',
      signal: AbortSignal.timeout(8_000)
    });
    if (!response.ok) return null;
    const xml = await response.text();
    return xml.length <= 128_000 ? xml : null;
  } catch {
    return null;
  }
}

function isNewsArticle(url) {
  try {
    const article = new URL(url);
    return article.origin === NEWS_ORIGIN && !article.username && !article.password &&
      /^\/newsweb\/na\/nd-[\w-]+\/?$/.test(article.pathname);
  } catch {
    return false;
  }
}

module.exports = { getTopNewsFeed, isNewsArticle };
