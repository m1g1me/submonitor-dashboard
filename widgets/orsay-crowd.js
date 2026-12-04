function createOrsayCrowdView(panel, loadCrowd = () => window.dashboard.orsayCrowd()) {
  const status = panel.querySelector('.orsay-status');
  const table = panel.querySelector('.orsay-table');
  const tableContainer = panel.querySelector('.table-scroll') ?? table;
  const mode = panel.querySelector('#orsay-prediction-mode');
  const chartMode = panel.querySelector('#orsay-chart-mode');
  const alternativeChart = panel.querySelector('#orsay-alternative-chart');
  const chartDate = panel.querySelector('#orsay-chart-date');
  const chartDateLabel = chartDate.parentElement;
  const chartRows = panel.querySelector('.orsay-chart-rows');
  const chartSummary = panel.querySelector('.orsay-chart-summary');
  const backtestNote = panel.querySelector('.orsay-backtest');
  const snapshotNote = panel.querySelector('.orsay-snapshots');
  const controls = [...panel.querySelectorAll('[data-week]')];
  const hours = Array.from({ length: 10 }, (_, index) => (10 + index) + ':00');
  const dateLabel = new Intl.DateTimeFormat('ja-JP', {
    month: 'numeric', day: 'numeric', weekday: 'short', timeZone: 'UTC'
  });
  const labels = {
    current: '最新の公式投稿',
    stale: '直近の参考値',
    hours: '開室時間外 · 最終報告',
    closed: '休室日',
    outside: '会期外'
  };
  let timer;
  let pending = false;
  let schedule = [];
  let today;
  let startDate;
  let backtest;
  let snapshots;
  let selectedDate;

  const header = table.tHead.insertRow();
  for (const label of ['日付', ...hours]) {
    const column = document.createElement('th');
    column.scope = 'col';
    column.textContent = label;
    header.append(column);
  }

  function waitLevel(minutes) {
    return minutes < 15 ? 'low' : minutes < 45 ? 'medium' : 'high';
  }

  function indexFor(date) {
    const index = schedule.findIndex(day => day.date >= date);
    return index < 0 ? Math.max(0, schedule.length - 7) : index;
  }

  function waitLabel(slot) {
    return (slot.actual ? '' : '~') + slot.minutes;
  }

  function renderAlternative(days, independent) {
    const daily = chartMode.value === 'daily';
    chartDateLabel.hidden = !daily;
    let rows;
    if (daily) {
      if (!days.some(day => day.date === selectedDate)) selectedDate = days[0]?.date;
      chartDate.replaceChildren(...days.map(day =>
        new Option(dateLabel.format(new Date(day.date)), day.date, false, day.date === selectedDate)));
      const day = days.find(entry => entry.date === selectedDate);
      const slots = day?.[independent ? 'predictions' : 'hourly'] ?? [];
      const byHour = new Map(slots.map(slot => [slot.hour, slot]));
      rows = day?.closed ? [] : hours.map(hour => ({ label: hour, slot: byHour.get(hour) }));
      chartSummary.textContent = day?.closed ? '休室日' : '選んだ日の時間帯別待ち時間';
    } else {
      rows = days.flatMap(day => {
        if (day.closed) return [];
        const slots = day[independent ? 'predictions' : 'hourly'];
        if (!slots.length) return [];
        const minimum = Math.min(...slots.map(slot => slot.minutes));
        const tied = slots.filter(slot => slot.minutes === minimum);
        const slot = tied[0];
        const date = dateLabel.format(new Date(day.date));
        return [{ label: date + ' ' + slot.hour + (tied.length > 1 ? ' ほか' : ''), slot, count: slots.length }];
      }).sort((a, b) => a.slot.minutes - b.slot.minutes);
      chartSummary.textContent = '各日の最短の時間帯を、待ち時間が短い順に表示（データのある時間帯のみ）';
    }
    if (!rows.length && (!daily || !days.some(day => day.date === selectedDate && day.closed))) {
      chartSummary.textContent = '表示できるデータがありません';
    }
    const scale = Math.max(90, ...rows.map(row => row.slot?.minutes ?? 0));
    chartRows.replaceChildren(...rows.map(({ label, slot, count }) => {
      const item = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = label;
      const track = document.createElement('span');
      track.className = 'orsay-wait-track';
      track.setAttribute('aria-hidden', 'true');
      const value = document.createElement('span');
      value.className = 'orsay-wait-value';
      value.textContent = slot ? waitLabel(slot) + '分' : '—';
      if (slot) {
        const bar = document.createElement('span');
        bar.dataset.level = waitLevel(slot.minutes);
        bar.style.setProperty('--wait-width', (slot.minutes / scale * 100) + '%');
        track.append(bar);
      }
      if (count != null) {
        const coverage = document.createElement('small');
        coverage.textContent = count + '時間帯';
        value.append(' ', coverage);
      }
      item.append(name, track, value);
      return item;
    }));
  }

  function renderHeatmap(index) {
    const independent = mode.value === 'local';
    backtestNote.hidden = !independent;
    backtestNote.textContent = backtest?.scored
      ? '過去データでの平均誤差：' + backtest.meanAbsoluteError.toFixed(1)
        + '分（検証 ' + backtest.scored + ' / 実測 ' + backtest.observed + ' 枠）'
      : '過去データでの検証は、実測が集まり次第表示します。';
    if (snapshotNote) {
      snapshotNote.hidden = !independent;
      snapshotNote.textContent = snapshots
        ? '保存済み ' + snapshots.days + '日分' + (snapshots.scored
          ? ' · 保存時の予測を比較（' + snapshots.scored + '枠）：独自 ' + snapshots.localError.toFixed(1)
            + '分 ／ 配信元 ' + snapshots.providerError.toFixed(1) + '分の平均誤差'
          : ' · 予測に対応する実測を待っています。')
        : (snapshots === null ? '予測履歴を保存できませんでした。' : '');
    }
    const body = table.tBodies[0];
    body.replaceChildren();
    const state = schedule[index];
    if (state) startDate = state.date;
    for (const button of controls) {
      const direction = Number(button.dataset.week);
      button.disabled = !state || (direction < 0 && index === 0) || (direction > 0 && index + 7 >= schedule.length);
    }
    const heatmap = chartMode.value === 'heatmap';
    tableContainer.hidden = !heatmap;
    alternativeChart.hidden = heatmap;
    if (!heatmap && state) renderAlternative(schedule.slice(index, index + 7), independent);
    if (!state) {
      const cell = body.insertRow().insertCell();
      cell.colSpan = hours.length + 1;
      cell.textContent = '日付・時刻別データを取得中';
      chartRows.replaceChildren();
      chartSummary.textContent = cell.textContent;
      return;
    }
    if (!heatmap) return;
    for (const day of schedule.slice(index, index + 7)) {
      const row = body.insertRow();
      const date = document.createElement('th');
      date.scope = 'row';
      date.textContent = dateLabel.format(new Date(day.date));
      if (day.date === today) date.setAttribute('aria-current', 'date');
      row.append(date);
      if (day.closed) {
        const cell = row.insertCell();
        cell.colSpan = hours.length;
        cell.textContent = '休室';
        continue;
      }
      const slots = new Map((independent ? day.predictions : day.hourly).map(slot => [slot.hour, slot]));
      for (const hour of hours) {
        const cell = row.insertCell();
        const slot = slots.get(hour);
        if (!slot) {
          cell.textContent = '—';
          continue;
        }
        cell.dataset.level = waitLevel(slot.minutes);
        cell.textContent = waitLabel(slot);
        let detail = '実測 ' + slot.minutes + '分';
        if (independent) {
          const basis = slot.exact ? '同じ曜日' : '近い曜日区分';
          detail = '独自予測 ' + slot.minutes + '分 · ' + basis + 'の実測 ' + slot.sampleCount
            + '件 · 過去の中央50% ' + slot.minimum + '〜' + slot.maximum + '分';
        } else if (!slot.actual) {
          detail = '予測 ' + slot.minutes + '分';
          if (slot.minimum != null && slot.maximum != null) detail += '（' + slot.minimum + '〜' + slot.maximum + '分）';
        }
        cell.title = date.textContent + ' ' + hour + ' · ' + detail;
        cell.setAttribute('aria-label', cell.title);
      }
    }
  }

  mode.addEventListener('change', () => renderHeatmap(indexFor(startDate ?? today)));
  chartMode.addEventListener('change', () => renderHeatmap(indexFor(startDate ?? today)));
  chartDate.addEventListener('change', () => {
    selectedDate = chartDate.value;
    renderHeatmap(indexFor(startDate ?? today));
  });
  for (const button of controls) {
    button.addEventListener('click', () => {
      const direction = Number(button.dataset.week);
      renderHeatmap(direction ? Math.max(0, indexFor(startDate) + 7 * direction) : indexFor(today));
    });
  }
  renderHeatmap(0);

  function showWait(spot, minutes, current) {
    const marker = panel.querySelector('[data-spot="' + spot + '"]');
    marker.querySelector('output').textContent = minutes == null ? '報告なし'
      : minutes === 0 ? '待ちなし' : '約 ' + minutes + ' 分';
    marker.dataset.level = current && minutes != null ? waitLevel(minutes) : '';
  }

  async function refresh() {
    if (pending) return;
    pending = true;
    try {
      const data = await loadCrowd();
      schedule = data.schedule;
      backtest = data.backtest;
      snapshots = data.snapshots;
      today = data.date;
      renderHeatmap(indexFor(startDate ?? today));
      if (!schedule.length) {
        table.tBodies[0].rows[0].cells[0].textContent = '日付・時刻別データはありません';
        chartSummary.textContent = '日付・時刻別データはありません';
      }
      const showValues = data.status !== 'closed' && data.status !== 'outside';
      const timestamp = data.reported && showValues ? ' · ' + data.reported + ' JST' : '';
      status.textContent = labels[data.status] + timestamp;
      showWait('entrance', showValues ? data.entrance : null, data.status === 'current');
      showWait('shop', showValues ? data.shop : null, data.status === 'current');
    } catch {
      status.textContent = '混雑情報を取得できません。公式混雑案内をご確認ください。';
      if (!schedule.length) {
        table.tBodies[0].rows[0].cells[0].textContent = '日付・時刻別データを取得できません';
        chartSummary.textContent = '日付・時刻別データを取得できません';
      }
      showWait('entrance', null, false);
      showWait('shop', null, false);
    } finally {
      pending = false;
    }
  }

  return function setVisible(visible) {
    if (visible === Boolean(timer)) return;
    if (visible) {
      refresh();
      timer = setInterval(refresh, 5 * 60_000);
    } else {
      clearInterval(timer);
      timer = undefined;
    }
  };
}
