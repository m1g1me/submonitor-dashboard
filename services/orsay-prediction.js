const minimumSamples = 3;
const maximumSamples = 8;

function percentile(sorted, position) {
  const index = (sorted.length - 1) * position;
  const lower = Math.floor(index);
  return Math.round(sorted[lower] + (sorted[Math.ceil(index)] - sorted[lower]) * (index - lower));
}

function predictOrsaySchedule(schedule, today) {
  const history = new Map();
  let observed = 0;
  let scored = 0;
  let totalError = 0;

  const predictedSchedule = schedule.map(day => {
    if (day.closed) return { ...day, predictions: [] };
    const weekday = new Date(day.date).getUTCDay();
    const group = weekday === 5 ? 'friday'
      : weekday === 0 || weekday === 6 || day.holiday ? 'weekend' : 'weekday';
    const actualByHour = new Map(day.hourly.filter(slot => slot.actual).map(slot => [slot.hour, slot.minutes]));
    const predictions = [];

    for (let h = 10; h <= (weekday === 5 ? 19 : 17); h++) {
      const hour = h + ':00';
      const key = group + ':' + hour;
      const samples = history.get(key) ?? [];
      const sameWeekday = samples.filter(sample => sample.weekday === weekday);
      const exact = sameWeekday.length >= minimumSamples;
      const values = (exact ? sameWeekday : samples).slice(-maximumSamples)
        .map(sample => sample.minutes).sort((a, b) => a - b);
      const actual = actualByHour.get(hour);
      if (actual !== undefined && day.date <= today) observed++;

      if (values.length >= minimumSamples) {
        const minutes = percentile(values, .5);
        predictions.push({
          hour, minutes, minimum: percentile(values, .25), maximum: percentile(values, .75),
          sampleCount: values.length, exact
        });
        if (actual !== undefined && day.date <= today) {
          totalError += Math.abs(minutes - actual);
          scored++;
        }
      }

      // Add this day's reading only after predicting this slot.
      if (actual !== undefined && day.date <= today) {
        samples.push({ weekday, minutes: actual });
        history.set(key, samples);
      }
    }
    return { ...day, predictions };
  });

  return {
    schedule: predictedSchedule,
    backtest: { observed, scored, meanAbsoluteError: scored ? totalError / scored : null }
  };
}

module.exports = { predictOrsaySchedule, orsayPredictionVersion: 'median-v1' };
