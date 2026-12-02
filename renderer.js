const date = document.querySelector('#date');
const clock = document.querySelector('#clock');
const eventTime = document.querySelector('#event-time');
const eventTitle = document.querySelector('#event-title');
const pin = document.querySelector('#pin');

const dateFormat = new Intl.DateTimeFormat('ja-JP', {
  year: 'numeric', month: 'long', day: 'numeric', weekday: 'short'
});
const timeFormat = new Intl.DateTimeFormat('ja-JP', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});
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

function updateClock() {
  const now = new Date();
  const next = nextEvent(now);
  date.textContent = dateFormat.format(now);
  clock.textContent = timeFormat.format(now);
  eventTime.textContent = (next.tomorrow ? '明日 ' : '') + timeFormat.format(next.start);
  eventTitle.textContent = next.title;
  window.setTimeout(updateClock, 60_000 - (Date.now() % 60_000));
}

async function updatePin(enabled) {
  pin.disabled = true;
  try {
    const active = await window.dashboard.alwaysOnTop(enabled);
    pin.setAttribute('aria-pressed', String(active));
    pin.textContent = active ? '最前面 オン' : '最前面 オフ';
  } catch (error) {
    console.error(error);
  } finally {
    pin.disabled = false;
  }
}

pin.addEventListener('click', () => updatePin(pin.getAttribute('aria-pressed') !== 'true'));
updateClock();
updatePin();
