function createScheduleWidget() {
  const element = document.createElement('section');
  element.className = 'schedule';
  element.setAttribute('aria-labelledby', 'schedule-heading');
  element.innerHTML = `
    <h1 id="schedule-heading">次の予定 <span>（仮）</span></h1>
    <div class="event">
      <time class="event-time"></time>
      <span class="event-title"></span>
    </div>
  `;
  const eventTime = element.querySelector('.event-time');
  const eventTitle = element.querySelector('.event-title');
  const events = [
    { hour: 9, minute: 30, title: '朝の打ち合わせ' },
    { hour: 13, minute: 0, title: '資料レビュー' },
    { hour: 17, minute: 30, title: '作業の振り返り' }
  ];

  function nextEvent(now) {
    for (const event of events) {
      const start = new Date(now);
      start.setHours(event.hour, event.minute, 0, 0);
      if (start > now) return { start, title: event.title, tomorrow: false };
    }
    const first = events[0];
    const start = new Date(now);
    start.setDate(start.getDate() + 1);
    start.setHours(first.hour, first.minute, 0, 0);
    return { start, title: first.title, tomorrow: true };
  }

  const dispose = updateEveryMinute(now => {
    const next = nextEvent(now);
    eventTime.textContent = (next.tomorrow ? '明日 ' : '') + dashboardTimeFormat.format(next.start);
    eventTitle.textContent = next.title;
  });
  return { element, dispose };
}
