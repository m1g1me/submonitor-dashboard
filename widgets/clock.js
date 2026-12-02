function createClockWidget() {
  const element = document.createElement('section');
  element.className = 'clock';
  element.setAttribute('aria-label', '現在日時');
  element.innerHTML = '<time class="clock-date"></time><time class="clock-time"></time>';
  const date = element.querySelector('.clock-date');
  const clock = element.querySelector('.clock-time');
  const dateFormat = new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric', month: 'long', day: 'numeric', weekday: 'short'
  });

  const dispose = updateEveryMinute(now => {
    date.textContent = dateFormat.format(now);
    clock.textContent = dashboardTimeFormat.format(now);
  });
  return { element, dispose };
}
