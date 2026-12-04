import { writeFile } from 'node:fs/promises';

const response = await fetch('https://data.komiyoso.com/forecast.json', {
  redirect: 'error',
  signal: AbortSignal.timeout(15_000)
});
if (!response.ok) throw new Error('Feed returned HTTP ' + response.status);

const { forecasts, latest } = await response.json();
if (!Array.isArray(forecasts) || !forecasts.length) throw new Error('Forecast is missing');

const output = {
  fetchedAt: new Date().toISOString(),
  latest: {
    observed_at: latest?.observed_at,
    entrance_wait: latest?.entrance_wait,
    shop_wait: latest?.shop_wait
  },
  forecasts: forecasts.map(day => ({
    date: day.date,
    is_closed: day.is_closed,
    is_past: day.is_past,
    day_type: day.day_type,
    hourly: Array.isArray(day.hourly) ? day.hourly.map(slot => ({
      hour: slot.hour,
      entrance: slot.entrance,
      entrance_min: slot.entrance_min,
      entrance_max: slot.entrance_max,
      is_actual: slot.is_actual
    })) : []
  }))
};
await writeFile(process.argv[2] ?? 'forecast.json', JSON.stringify(output));
