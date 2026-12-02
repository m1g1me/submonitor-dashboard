const pin = document.querySelector('#pin');
const widgetRegistry = new Map([
  ['clock', createClockWidget],
  ['schedule', createScheduleWidget],
  ['weather', createWeatherWidget]
]);
const setVisibleWidgets = createWidgetLayout(document.querySelector('#widgets'), widgetRegistry);
setVisibleWidgets(['clock', 'schedule', 'weather']);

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
updatePin();
