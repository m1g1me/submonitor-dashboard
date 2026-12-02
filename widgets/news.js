function createNewsWidget() {
  const element = document.createElement('section');
  element.className = 'news';
  element.setAttribute('aria-labelledby', 'news-heading');
  element.innerHTML = `
    <header class="news-header">
      <h2 id="news-heading">トップニュース</h2>
      <span>NHK</span>
    </header>
    <ul class="news-headlines" aria-label="ニュース見出し" hidden></ul>
    <p class="news-status" role="status">取得中</p>
  `;

  const list = element.querySelector('.news-headlines');
  const status = element.querySelector('.news-status');
  let timer;
  let disposed = false;

  function readHeadlines(xml) {
    if (!xml || /<!DOCTYPE/i.test(xml)) throw new Error('Invalid news feed');
    const feed = new DOMParser().parseFromString(xml, 'application/xml');
    if (feed.documentElement.localName !== 'rss') throw new Error('Invalid news feed');

    const headlines = [];
    const seen = new Set();
    for (const item of feed.querySelectorAll('channel > item')) {
      const title = item.querySelector('title')?.textContent.trim();
      const href = item.querySelector('link')?.textContent.trim();
      if (!title || !href || seen.has(href)) continue;
      const url = URL.parse(href);
      if (url?.origin !== 'https://news.web.nhk' || url.username || url.password ||
          !/^\/newsweb\/na\/nd-[\w-]+\/?$/.test(url.pathname)) continue;
      seen.add(href);
      headlines.push({ title, href: url.href });
      if (headlines.length === 3) break;
    }
    return headlines;
  }

  async function refresh() {
    try {
      const headlines = readHeadlines(await window.dashboard.topNewsFeed());
      if (disposed) return;
      list.replaceChildren(...headlines.map(({ title, href }) => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.className = 'ellipsis';
        link.href = href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = link.title = title;
        item.append(link);
        return item;
      }));
      list.hidden = !headlines.length;
      status.textContent = headlines.length ? '' : '見出しがありません';
    } catch {
      if (disposed) return;
      status.textContent = list.hidden ? 'ニュースを取得できません' : '更新できませんでした';
    }
    timer = setTimeout(refresh, 15 * 60_000);
  }

  refresh();
  return {
    element,
    dispose() {
      disposed = true;
      clearTimeout(timer);
    }
  };
}
