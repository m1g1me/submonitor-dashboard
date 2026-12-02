function createMusicWidget() {
  const element = document.createElement('section');
  element.className = 'music';
  element.setAttribute('aria-labelledby', 'music-heading');
  element.innerHTML = `
    <div class="music-now">
      <div class="music-track" aria-live="polite"></div>
      <div class="music-equalizer" aria-hidden="true" hidden>
        <span></span><span></span><span></span><span></span><span></span>
      </div>
    </div>
    <div class="music-history">
      <h2 id="music-heading">最近再生した曲</h2>
      <ol class="music-recent"></ol>
      <p class="music-empty">再生した曲がここに表示されます</p>
    </div>
  `;

  const current = element.querySelector('.music-track');
  const equalizer = element.querySelector('.music-equalizer');
  const recent = element.querySelector('.music-recent');
  const empty = element.querySelector('.music-empty');
  const storageKey = 'dashboard.music.recent';
  const maxRecent = 3;
  const messages = {
    idle: '再生中の音楽はありません',
    closed: 'Chrome は起動していません',
    unavailable: '再生情報を取得できません'
  };
  let history = [];
  let previousStatus;
  let previousTrack;
  let timer;
  let disposed = false;

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) {
      history = saved.filter(item => typeof item?.title === 'string' && typeof item.artist === 'string')
        .slice(0, maxRecent + 1);
    }
  } catch {
    // Playback still works with an empty local history.
  }

  function sameTrack(a, b) {
    return a && b && a.title === b.title && a.artist === b.artist;
  }

  function createTrack(track, label) {
    const fragment = document.createDocumentFragment();
    const cover = document.createElement('span');
    cover.className = 'music-cover';
    cover.setAttribute('aria-hidden', 'true');
    cover.textContent = '♫';
    if (typeof track.artwork === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(track.artwork)) {
      const image = document.createElement('img');
      image.alt = '';
      image.src = track.artwork;
      image.addEventListener('error', () => image.remove(), { once: true });
      cover.append(image);
    }
    const copy = document.createElement('span');
    copy.className = 'music-copy';
    if (label) {
      const heading = document.createElement('span');
      heading.className = 'music-label';
      heading.textContent = label;
      copy.append(heading);
    }
    const title = document.createElement('strong');
    title.className = 'music-title ellipsis';
    title.textContent = title.title = track.title;
    copy.append(title);
    if (track.artist) {
      const artist = document.createElement('span');
      artist.className = 'music-artist ellipsis';
      artist.textContent = artist.title = track.artist;
      copy.append(artist);
    }
    fragment.append(cover, copy);
    return fragment;
  }

  function render(status, playing) {
    current.replaceChildren(createTrack(playing ?? { title: messages[status] ?? '取得中' },
      playing ? 'Chrome · 再生中' : 'Chrome の音楽'));
    current.classList.toggle('is-playing', Boolean(playing));
    equalizer.hidden = !playing;

    const tracks = history.filter(track => !sameTrack(track, playing)).slice(0, maxRecent);
    recent.replaceChildren(...tracks.map(track => {
      const row = document.createElement('li');
      row.append(createTrack(track));
      return row;
    }));
    recent.hidden = tracks.length === 0;
    empty.hidden = tracks.length > 0;
  }

  async function refresh() {
    let media;
    try {
      media = await window.dashboard.chromeMedia();
    } catch {
      media = { status: 'unavailable' };
    }
    if (disposed) return;
    const status = media?.status ?? 'unavailable';
    let track;
    if (status === 'playing' && media.title) {
      track = { title: media.title, artist: media.artist ?? '', artwork: media.artwork };
      const saved = history.find(entry => sameTrack(entry, track));
      track.artwork ||= saved?.artwork;
      if (!sameTrack(history[0], track) || history[0].artwork !== track.artwork) {
        history = [track, ...history.filter(entry => !sameTrack(entry, track))].slice(0, maxRecent + 1);
        try {
          localStorage.setItem(storageKey, JSON.stringify(history));
        } catch {
          // Keep the current session's history even if storage is unavailable.
        }
      }
    }
    if (previousStatus !== status || (track && (!sameTrack(track, previousTrack) || track.artwork !== previousTrack.artwork))) {
      render(status, track);
      previousStatus = status;
      previousTrack = track;
    }
    timer = setTimeout(refresh, 5000);
  }

  render();
  refresh();
  return {
    element,
    dispose() {
      disposed = true;
      clearTimeout(timer);
    }
  };
}
