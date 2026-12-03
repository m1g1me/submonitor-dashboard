const fs = require('node:fs');
const { orsayPredictionVersion } = require('./orsay-prediction');

const retentionDays = 21;
const forecastDays = 7;
const dayMs = 86_400_000;

function shiftDate(date, days) {
  return new Date(Date.parse(date) + days * dayMs).toISOString().slice(0, 10);
}

function capture(data, now) {
  const lastDay = shiftDate(data.date, forecastDays);
  const forecasts = [];
  for (const day of data.schedule) {
    if (day.closed || day.date <= data.date || day.date > lastDay) continue;
    const provider = new Map(day.hourly.filter(slot => !slot.actual).map(slot => [slot.hour, slot.minutes]));
    const local = new Map(day.predictions.map(slot => [slot.hour, slot.minutes]));
    for (const hour of new Set([...provider.keys(), ...local.keys()])) {
      forecasts.push({ date: day.date, hour, provider: provider.get(hour) ?? null, local: local.get(hour) ?? null });
    }
  }
  return { date: data.date, capturedAt: now.toISOString(), model: orsayPredictionVersion, forecasts };
}

function compare(snapshots, data) {
  const paired = new Map();
  // Keep the last usable pre-visit snapshot for each date and hour.
  for (const snapshot of snapshots) {
    if (snapshot.model !== orsayPredictionVersion) continue;
    for (const slot of snapshot.forecasts) {
      if (!slot || slot.date <= snapshot.date || !Number.isFinite(slot.provider) || !Number.isFinite(slot.local)) continue;
      paired.set(slot.date + ' ' + slot.hour, slot);
    }
  }
  let scored = 0;
  let localError = 0;
  let providerError = 0;
  for (const day of data.schedule) {
    if (day.closed || day.date > data.date) continue;
    for (const slot of day.hourly) {
      const prediction = paired.get(day.date + ' ' + slot.hour);
      if (!slot.actual || !prediction) continue;
      scored++;
      localError += Math.abs(slot.minutes - prediction.local);
      providerError += Math.abs(slot.minutes - prediction.provider);
    }
  }
  return {
    days: snapshots.length,
    scored,
    localError: scored ? localError / scored : null,
    providerError: scored ? providerError / scored : null
  };
}

function updateOrsaySnapshots(file, data, now = new Date()) {
  let saved = [];
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (parsed?.version === 1 && Array.isArray(parsed.snapshots)) saved = parsed.snapshots;
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw error;
  }

  const firstDay = shiftDate(data.date, 1 - retentionDays);
  const snapshots = saved.filter(snapshot => snapshot?.date >= firstDay && snapshot.date <= data.date &&
    Array.isArray(snapshot.forecasts)).sort((a, b) => a.date.localeCompare(b.date)).slice(-retentionDays);
  let changed = snapshots.length !== saved.length;
  if (data.status !== 'outside' && !snapshots.some(snapshot => snapshot.date === data.date)) {
    const snapshot = capture(data, now);
    if (snapshot.forecasts.length) {
      snapshots.push(snapshot);
      changed = true;
    }
  }
  if (changed) {
    const temporary = file + '.tmp';
    fs.writeFileSync(temporary, JSON.stringify({ version: 1, snapshots }));
    fs.renameSync(temporary, file);
  }
  return compare(snapshots, data);
}

module.exports = { updateOrsaySnapshots };
