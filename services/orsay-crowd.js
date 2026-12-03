const orsayLinks = new Set([
  'https://www.tobikan.jp/exhibition/2026_orsay.html',
  'https://x.com/orsay_annai',
  'https://orsay.komiyoso.com/',
  'https://orsay.komiyoso.com/map'
]);

function waitMinutes(value) {
  if (!/^\d{1,3}$/.test(String(value))) return null;
  return Number(value);
}

function summarizeSchedule(forecasts) {
  if (!Array.isArray(forecasts)) return [];
  return forecasts.flatMap(day => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day?.date) || day.date < '2026-11-14' || day.date > '2027-03-28') return [];
    const hourly = Array.isArray(day.hourly) ? day.hourly : [];
    return [{
      date: day.date,
      closed: day.is_closed === true,
      holiday: day.day_type === 'holiday' || day.day_type === 'weekend_holiday',
      hourly: hourly.flatMap(slot => {
        if (!/^(1[0-9]):00$/.test(slot?.hour)) return [];
        const minutes = waitMinutes(slot.entrance);
        if (minutes === null) return [];
        return [{
          hour: slot.hour,
          minutes,
          minimum: waitMinutes(slot.entrance_min),
          maximum: waitMinutes(slot.entrance_max),
          actual: typeof slot.is_actual === 'boolean' ? slot.is_actual : day.is_past === true
        }];
      })
    }];
  }).sort((a, b) => a.date.localeCompare(b.date));
}

function summarizeOrsayCrowd(data, now = Date.now()) {
  const jst = new Date(now + 9 * 60 * 60_000);
  const date = jst.toISOString().slice(0, 10);
  const day = Array.isArray(data?.forecasts) ? data.forecasts.find(entry => entry?.date === date) : null;
  const latest = data?.latest;
  const reported = typeof latest?.observed_at === 'string' &&
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(latest.observed_at) ? latest.observed_at : '';
  const observed = Date.parse(reported.replace(' ', 'T') + ':00+09:00');
  const minutes = jst.getUTCHours() * 60 + jst.getUTCMinutes();
  const closing = jst.getUTCDay() === 5 ? 20 * 60 : 17 * 60 + 30;
  const status = date < '2026-11-14' || date > '2027-03-28' ? 'outside'
    : day?.is_closed === true ? 'closed'
    : minutes < 570 || minutes >= closing ? 'hours'
    : observed <= now && now - observed <= 90 * 60_000 && reported.startsWith(date)
      ? 'current' : 'stale';
  return {
    status,
    date,
    ...predictOrsaySchedule(summarizeSchedule(data?.forecasts), date),
    reported: Number.isFinite(observed) ? reported : null,
    entrance: waitMinutes(latest?.entrance_wait),
    shop: waitMinutes(latest?.shop_wait)
  };
}

async function getOrsayCrowd() {
  const response = await fetch('https://data.komiyoso.com/forecast.json', {
    signal: AbortSignal.timeout(8000),
    redirect: 'error'
  });
  if (!response.ok) throw new Error('Orsay crowd feed unavailable');
  return summarizeOrsayCrowd(await response.json());
}

module.exports = { getOrsayCrowd, orsayLinks, summarizeOrsayCrowd };
const { predictOrsaySchedule } = require('./orsay-prediction');
