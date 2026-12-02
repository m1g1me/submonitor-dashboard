function createScheduleWidget() {
  const element = document.createElement('section');
  element.className = 'schedule';
  element.setAttribute('aria-labelledby', 'schedule-heading');
  element.innerHTML = `
    <h1 id="schedule-heading">直近の予定</h1>
    <ul class="schedule-events" aria-live="polite" hidden></ul>
    <p class="schedule-status" role="status">取得中</p>
    <button type="button" class="schedule-connect" hidden>Google カレンダーに接続</button>
  `;

  const events = element.querySelector('.schedule-events');
  const status = element.querySelector('.schedule-status');
  const button = element.querySelector('.schedule-connect');
  const shortDate = new Intl.DateTimeFormat('ja-JP', {
    month: 'numeric', day: 'numeric', weekday: 'short'
  });
  const messages = {
    unconfigured: 'Google カレンダーの設定が必要です',
    'invalid-config': 'デスクトップ用の認証ファイルを確認してください',
    disconnected: '',
    reauthorize: '再接続してください',
    empty: '予定はありません',
    denied: '接続が承認されませんでした',
    expired: '認証の時間が切れました',
    'consent-required': '予定の読み取りを許可してください',
    'connect-error': 'Google に接続できませんでした',
    'storage-error': '認証情報を保存できません',
    error: '予定を取得できません'
  };
  let disposed = false;
  let timer;

  function render(result) {
    const upcoming = result.events ?? [];
    events.hidden = upcoming.length === 0;
    status.textContent = upcoming.length ? '' : messages[result.status] ?? messages.error;
    button.hidden = !['disconnected', 'reauthorize', 'denied', 'expired', 'consent-required',
      'connect-error', 'storage-error'].includes(result.status);
    button.disabled = false;

    events.replaceChildren(...upcoming.map(item => {
      const row = document.createElement('li');
      row.className = 'event';
      const time = document.createElement('time');
      time.className = 'event-time';
      const title = document.createElement('span');
      title.className = 'event-title ellipsis';
      const date = new Date(item.allDay ? item.start + 'T00:00:00' : item.start);
      const dateLabel = date.toDateString() === new Date().toDateString() ? '' : shortDate.format(date) + ' ';
      time.dateTime = item.start;
      time.textContent = dateLabel + (item.allDay ? '終日' : dashboardTimeFormat.format(date));
      title.textContent = title.title = item.title;
      row.append(time, title);
      return row;
    }));
  }

  async function refresh(connect = false) {
    clearTimeout(timer);
    button.disabled = true;
    if (connect) status.textContent = 'ブラウザーで認証してください';
    let result;
    try {
      result = await (connect ? window.dashboard.connectCalendar() : window.dashboard.upcomingCalendarEvents());
    } catch {
      result = { status: connect ? 'connect-error' : 'error' };
    }
    if (disposed) return;
    render(result);
    if (['ok', 'empty', 'error', 'unconfigured', 'invalid-config'].includes(result.status)) {
      timer = setTimeout(refresh, 60_000);
    }
  }

  const connect = () => refresh(true);
  button.addEventListener('click', connect);
  refresh();
  return {
    element,
    dispose() {
      disposed = true;
      clearTimeout(timer);
      button.removeEventListener('click', connect);
    }
  };
}
