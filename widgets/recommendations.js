function setupRecommendations() {
  const panel = document.querySelector('#recommendations');
  const dialog = panel.querySelector('dialog');
  const form = dialog.querySelector('form');
  const titleInput = form.elements.title;
  const urlInput = form.elements.url;
  const status = form.querySelector('[role="alert"]');
  const spotlight = document.querySelector('.recommend-spotlight');
  const spotlightLink = spotlight.querySelector('.spotlight-link');
  const spotlightKind = spotlight.querySelector('.spotlight-kind');
  const spotlightNext = spotlight.querySelector('.spotlight-next');
  const spotlightImage = spotlight.querySelector('.spotlight-image');
  const imageLink = spotlight.querySelector('.spotlight-image-link');
  const placeholder = spotlight.querySelector('.spotlight-placeholder');
  const spotlightDescription = spotlight.querySelector('.spotlight-description');
  const spotlightCredit = spotlight.querySelector('.spotlight-credit');
  const spotlightDetails = spotlight.querySelector('.spotlight-details');
  const discover = [
    { kind: 'books', title: '読書メーターの人気本を見る', url: 'https://bookmeter.com/rankings/latest/read_book/bunko' },
    { kind: 'films', title: 'Filmarks の話題の映画を見る', url: 'https://filmarks.com/list/trend' }
  ];
  let selectedUrl;
  let catalog = [];
  let detailTimer;

  function showSpotlight(rotate = false, preferCatalog = false) {
    const rankedUrls = new Set(catalog.map(entry => entry.url));
    const available = preferCatalog && catalog.length
      ? catalog : [...items.filter(item => !rankedUrls.has(item.url)), ...catalog];
    const choices = available.length ? available : discover;
    const current = choices.find(item => item.url === selectedUrl);
    const alternatives = choices.filter(item => item.url !== selectedUrl);
    const pool = alternatives.length ? alternatives : choices;
    const pick = !rotate && current ? current : pool[Math.floor(Math.random() * pool.length)];
    const changed = pick.url !== selectedUrl;
    selectedUrl = pick.url;
    const kind = pick.kind === 'books' ? '本' : pick.source || pick.description ? '映画' : '映画・ドラマ・アニメ';
    spotlightKind.textContent = pick.rank ? `${pick.source} · ${pick.rank}位`
      : pick.description ? kind + ' · Wikipedia' : kind;
    spotlightLink.textContent = spotlightLink.title = pick.title;
    spotlightLink.href = pick.url;
    spotlightNext.hidden = choices.length < 2;
    if (!changed) return;

    clearTimeout(detailTimer);
    placeholder.textContent = pick.kind === 'books' ? '📖' : '🎬';
    showDetails(pick);
    if (pick.rank) {
      detailTimer = setTimeout(async () => {
        try {
          const details = await window.dashboard.recommendationDetails(pick.url);
          if (selectedUrl === pick.url && details) showDetails(details);
        } catch { /* The ranked title and official link remain usable. */ }
      }, 180);
    }
  }

  function showDetails(details) {
    spotlightDescription.textContent = spotlightDescription.title = details.description ?? '';
    spotlightDescription.hidden = !details.description;
    spotlightDetails.hidden = !details.detailsUrl;
    if (details.detailsUrl) spotlightDetails.href = details.detailsUrl;
    else spotlightDetails.removeAttribute('href');
    imageLink.hidden = !details.image;
    placeholder.hidden = Boolean(details.image);
    spotlightCredit.hidden = !details.image;
    if (details.image) {
      spotlightImage.src = details.image.thumbnail;
      imageLink.href = details.image.url;
      imageLink.setAttribute('aria-label', details.image.source ?? '画像の出典');
      spotlightCredit.href = details.image.url;
      spotlightCredit.textContent = '画像 · ' + (details.image.source ?? details.image.license);
      spotlightCredit.title = [details.image.artist, details.image.license].filter(Boolean).join(' · ');
    } else {
      spotlightImage.removeAttribute('src');
      imageLink.removeAttribute('href');
      spotlightCredit.removeAttribute('href');
    }
  }

  spotlightNext.addEventListener('click', () => showSpotlight(true));
  spotlightImage.addEventListener('error', () => {
    if (!spotlightImage.getAttribute('src')) return;
    imageLink.hidden = true;
    placeholder.hidden = false;
    spotlightCredit.hidden = true;
  });

  const storageKey = 'dashboard.recommendations';
  const patterns = {
    books: /^https:\/\/bookmeter\.com\/books\/\d+\/?$/,
    films: /^https:\/\/filmarks\.com\/(?:movies\/\d+|(?:dramas|animes)\/\d+(?:\/\d+)?)\/?$/
  };
  let items = [];
  let category;

  function normalize(raw, kind) {
    const url = URL.parse(raw.trim());
    if (!url || url.username || url.password) return null;
    url.search = '';
    url.hash = '';
    const normalized = url.href.replace(/\/$/, '');
    return patterns[kind].test(normalized) ? normalized : null;
  }

  try {
    const value = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(value)) {
      items = value.filter(item => typeof item?.title === 'string' && typeof item?.url === 'string' &&
        Object.hasOwn(patterns, item.kind) && normalize(item.url, item.kind) === item.url);
    }
  } catch {
    // A new list is available if saved entries cannot be read.
  }

  const cards = [...panel.querySelectorAll('[data-kind]')].map(card => {
    const kind = card.dataset.kind;
    const empty = card.querySelector('.recommend-empty');
    const showItems = createPagedList(card, item => {
      const row = document.createElement('li');
      const link = document.createElement('a');
      link.className = 'ellipsis';
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = link.title = item.title;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '削除';
      remove.setAttribute('aria-label', item.title + ' を削除');
      remove.addEventListener('click', () => {
        if (save(items.filter(entry => entry.url !== item.url))) {
          render();
          card.querySelector('.recommend-add').focus();
        }
      });
      row.append(link, remove);
      return row;
    });

    card.querySelector('.recommend-add').addEventListener('click', () => {
      category = kind;
      dialog.querySelector('h3').textContent = kind === 'books' ? '読みたい本を追加' : '観たい作品を追加';
      urlInput.placeholder = kind === 'books' ? 'https://bookmeter.com/books/…' : 'https://filmarks.com/movies/…';
      urlInput.setCustomValidity('');
      status.textContent = '';
      form.reset();
      dialog.showModal();
    });
    return { kind, empty, showItems };
  });

  function render() {
    showSpotlight();
    for (const { kind, empty, showItems } of cards) {
      const entries = items.filter(item => item.kind === kind);
      showItems(entries);
      empty.hidden = entries.length > 0;
    }
  }

  function save(next) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
      items = next;
      return true;
    } catch {
      panel.querySelector('.recommend-status').textContent = 'リストを保存できませんでした';
      return false;
    }
  }

  urlInput.addEventListener('input', () => urlInput.setCustomValidity(''));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const url = normalize(urlInput.value, category);
    if (!url) {
      urlInput.setCustomValidity('このサービスの作品詳細ページの URL を入力してください');
      urlInput.reportValidity();
      return;
    }
    const title = titleInput.value.trim();
    if (!title) {
      status.textContent = '作品名を入力してください';
      titleInput.focus();
      return;
    }
    if (items.some(item => item.url === url)) {
      status.textContent = 'この作品は登録済みです';
      return;
    }
    if (!save([{ kind: category, title, url }, ...items])) {
      status.textContent = 'リストを保存できませんでした';
      return;
    }
    render();
    dialog.close();
  });
  render();
  async function refreshCatalog(read = window.dashboard.recommendations) {
    try {
      const works = await read();
      if (!Array.isArray(works) || !works.length) return;
      const firstLoad = catalog.length === 0;
      catalog = works;
      showSpotlight(firstLoad, firstLoad);
    } catch { /* Saved works and official site links remain available. */ }
  }

  refreshCatalog(window.dashboard.cachedRecommendations).then(() => refreshCatalog());
  setInterval(refreshCatalog, 10 * 60_000);
}

setupRecommendations();
