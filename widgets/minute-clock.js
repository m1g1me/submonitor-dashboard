const dashboardTimeFormat = new Intl.DateTimeFormat('ja-JP', {
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
});

function updateEveryMinute(update) {
  let timer;
  function tick() {
    update(new Date());
    timer = setTimeout(tick, 60_000 - (Date.now() % 60_000));
  }

  tick();
  return () => clearTimeout(timer);
}
