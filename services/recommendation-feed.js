const WIKIPEDIA = 'https://ja.wikipedia.org';
const COMMONS = 'https://commons.wikimedia.org';
const HEADERS = { 'User-Agent': 'SubmonitorDashboard/1.0 (https://github.com/m1g1me/submonitor-dashboard)' };
const WORKS = {
  books: ['銀河鉄道の夜', '吾輩は猫である', '坊っちゃん', 'こゝろ', '人間失格'],
  films: ['七人の侍', '東京物語', '隠し砦の三悪人', 'ゴジラ (1954年の映画)', '生きる (映画)']
};

function publicUrl(value, origin, prefix) {
  try {
    const url = new URL(value);
    if (url.origin === origin && url.pathname.startsWith(prefix) &&
        !url.username && !url.password && !url.search && !url.hash) return url.href;
  } catch { /* Ignore missing or invalid links. */ }
  return '';
}

async function wikiQuery(origin, parameters, fetcher) {
  const url = new URL('/w/api.php', origin);
  url.search = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', ...parameters });
  const response = await fetcher(url.href, {
    headers: HEADERS, redirect: 'error', signal: AbortSignal.timeout(8_000)
  });
  if (!response.ok) throw new Error('Wikimedia request failed');
  const result = await response.json();
  if (!Array.isArray(result.query?.pages)) throw new Error('Wikimedia returned no pages');
  return result.query.pages;
}

function textValue(entry) {
  return (entry?.value ?? '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').trim();
}

function commonsThumbnail(value) {
  if (!value) return '';
  try {
    const url = new URL(value);
    url.search = '';
    for (const origin of ['https://upload.wikimedia.org', 'https://thumb.wikimedia.org']) {
      const image = publicUrl(url.href, origin, '/wikipedia/commons/');
      if (image) return image;
    }
  } catch { /* A missing thumbnail does not hide the work. */ }
  return '';
}

async function loadRecommendations(fetcher = fetch, worksByKind = WORKS) {
  const rankedTitles = worksByKind !== WORKS;
  const groups = Object.entries(worksByKind).filter(([, titles]) => titles.length);
  const results = await Promise.allSettled(groups.map(async ([kind, titles]) => {
    const pages = await wikiQuery(WIKIPEDIA, {
      titles: titles.join('|'), redirects: '1', prop: 'extracts|pageimages|info',
      exintro: '1', explaintext: '1', exchars: '240', piprop: 'thumbnail|name',
      pithumbsize: '240', pilicense: 'free', inprop: 'url',
      ...(rankedTitles ? { prop: 'extracts|pageimages|info|categories', cllimit: 'max', clshow: '!hidden' } : {})
    }, fetcher);
    return pages.flatMap(page => {
      const url = publicUrl(page.fullurl, WIKIPEDIA, '/wiki/');
      const description = page.extract?.trim().replace(/\s+/g, ' ');
      if (!url || !description || !page.title || page.missing) return [];
      if (rankedTitles) {
        const typed = kind === 'films' ? /映画作品|映画$/ : /小説|書籍|文庫/;
        if (!page.categories?.some(category => typed.test(category.title))) return [];
      }
      return [{
        kind, title: page.title.replace(/ \([^)]*\)$/, ''), url, description,
        file: page.pageimage, thumbnail: commonsThumbnail(page.thumbnail?.source)
      }];
    });
  }));

  const works = results.flatMap(result => result.status === 'fulfilled' ? result.value : []);
  const files = [...new Set(works.filter(work => work.thumbnail && work.file).map(work => 'File:' + work.file))];
  const credits = new Map();
  if (files.length) {
    try {
      const pages = await wikiQuery(COMMONS, {
        titles: files.join('|'), prop: 'imageinfo', iiprop: 'url|extmetadata',
        iiextmetadatafilter: 'Artist|LicenseShortName'
      }, fetcher);
      for (const page of pages) {
        const data = page.imageinfo?.[0];
        const url = publicUrl(data?.descriptionurl, COMMONS, '/wiki/File:');
        const license = textValue(data?.extmetadata?.LicenseShortName);
        if (url && license) {
          credits.set(page.title.replace(/^File:/, '').replaceAll('_', ' '), {
            url, license, artist: textValue(data.extmetadata.Artist).slice(0, 180)
          });
        }
      }
    } catch { /* Keep the work descriptions when image attribution is unavailable. */ }
  }

  return works.map(({ file, thumbnail, ...work }) => {
    const credit = file && credits.get(file.replaceAll('_', ' '));
    return thumbnail && credit ? { ...work, image: { thumbnail, ...credit } } : work;
  });
}

module.exports = { loadRecommendations };
