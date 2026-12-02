const pin = document.querySelector('#pin');
const frame = document.querySelector('.dashboard-frame');
window.dashboard.onLayoutMode(({ maximized, width, height }) => {
  frame.style.setProperty('--reference-width', width + 'px');
  frame.style.setProperty('--reference-height', height + 'px');
  document.documentElement.classList.toggle('dashboard-maximized', maximized);
});

const widgetRegistry = new Map([
  ['schedule', createScheduleWidget],
  ['weather', createWeatherWidget],
  ['tasks', createTasksWidget],
  ['music', createMusicWidget],
  ['news', createNewsWidget]
]);
const setClock = createWidgetLayout(document.querySelector('#clock-slot'), new Map([['clock', createClockWidget]]));
const setGridWidgets = createWidgetLayout(document.querySelector('#widgets'), widgetRegistry);
function setVisibleWidgets(ids) {
  setClock(ids);
  setGridWidgets(ids);
}
setVisibleWidgets(['clock', ...widgetRegistry.keys()]);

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

const viewTabs = [...document.querySelectorAll('.view-tabs [role="tab"]')];

function selectView(tab) {
  for (const item of viewTabs) {
    const active = item === tab;
    item.setAttribute('aria-selected', String(active));
    item.tabIndex = active ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
  }
}

for (const tab of viewTabs) {
  tab.addEventListener('click', () => selectView(tab));
  tab.addEventListener('keydown', event => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? viewTabs.length - 1
      : (viewTabs.indexOf(tab) + (event.key === 'ArrowRight' ? 1 : -1) + viewTabs.length) % viewTabs.length;
    selectView(viewTabs[index]);
    viewTabs[index].focus();
  });
}
