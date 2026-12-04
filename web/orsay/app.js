import { summarizeOrsayCrowd } from './orsay-crowd.js';
import { createOrsayCrowdView } from './view.js';

const panel = document.querySelector('#orsay-panel');
const update = panel.querySelector('.feed-update');
const dateTime = new Intl.DateTimeFormat('ja-JP', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Tokyo'
});

async function loadCrowd() {
  const response = await fetch('./forecast.json', {
    cache: 'no-cache',
    signal: AbortSignal.timeout(8000)
  });
  if (!response.ok) throw new Error('Forecast unavailable');

  const { fetchedAt, forecasts, latest } = await response.json();
  const fetched = new Date(fetchedAt);
  if (!Array.isArray(forecasts) || !Number.isFinite(fetched.getTime())) {
    throw new Error('Invalid forecast');
  }
  update.textContent = 'フィード取得日時 ' + dateTime.format(fetched) + ' JST';
  return summarizeOrsayCrowd({ forecasts, latest });
}

createOrsayCrowdView(panel, loadCrowd)(true);
