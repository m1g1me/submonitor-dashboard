const frame = document.querySelector('.dashboard-frame');
updateEveryMinute(now => {
  const root = document.documentElement;
  const season = dashboardSeason(now);
  if (root.dataset.season === season) return;
  root.dataset.season = season;
  window.dispatchEvent(new Event('seasonchange'));
});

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
const clockSlot = document.querySelector('#clock-slot');
const setClock = createWidgetLayout(clockSlot, new Map([['clock', createClockWidget]]));
const setGridWidgets = createWidgetLayout(document.querySelector('#widgets'), widgetRegistry);
function setVisibleWidgets(ids) {
  setClock(ids);
  setGridWidgets(ids);
}
setVisibleWidgets(['clock', ...widgetRegistry.keys()]);

const viewMenu = document.querySelector('.view-menu');
const menuToggle = viewMenu.querySelector('summary');
const viewTabs = [...viewMenu.querySelectorAll('button[aria-controls]')];
const primaryViews = [...viewMenu.querySelectorAll('[aria-labelledby="primary-views"] button')];
const edgeArrows = [...document.querySelectorAll('.edge-view-arrow')];
const edgeRevealDistance = 52;
const catPanel = document.querySelector('#cat-panel');
const setOrsayVisible = createOrsayCrowdView(document.querySelector('#orsay-panel'));
const weatherWidget = document.querySelector('#widgets > .weather');
const musicWidget = document.querySelector('#widgets > .music');
const preferredViewKey = 'dashboard.primaryView';

function adjacentTab(tab, step) {
  const index = primaryViews.indexOf(tab);
  return primaryViews[(index + step + primaryViews.length) % primaryViews.length];
}

function selectView(tab) {
  const catMode = tab.id === 'cat-tab';
  if (catMode && !catPanel.contains(weatherWidget)) {
    catPanel.append(clockSlot, weatherWidget, musicWidget);
  } else if (!catMode && catPanel.contains(weatherWidget)) {
    viewMenu.after(clockSlot);
    setGridWidgets([...widgetRegistry.keys()]);
  }
  const primary = primaryViews.includes(tab);
  if (primary) localStorage.setItem(preferredViewKey, tab.id);

  for (const item of viewTabs) {
    const active = item === tab;
    if (active) item.setAttribute('aria-current', 'true');
    else item.removeAttribute('aria-current');
    document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
  }
  setOrsayVisible(tab.id === 'orsay-tab');
  for (const arrow of edgeArrows) {
    arrow.hidden = !primary;
    if (!primary) continue;
    const destination = adjacentTab(tab, Number(arrow.dataset.step));
    arrow.dataset.viewTarget = destination.id;
    arrow.title = destination.textContent.trim() + 'へ切り替え';
    arrow.setAttribute('aria-label', arrow.title);
  }
}

function setPointerEdge(edge) {
  document.documentElement.dataset.pointerEdge = edge;
}

document.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
  const edge = event.clientX < edgeRevealDistance ? 'left'
    : window.innerWidth - event.clientX <= edgeRevealDistance ? 'right' : '';
  setPointerEdge(edge);
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => setPointerEdge(''));
window.addEventListener('blur', () => setPointerEdge(''));

for (const arrow of edgeArrows) {
  arrow.addEventListener('click', () => {
    const tab = document.getElementById(arrow.dataset.viewTarget);
    viewMenu.open = false;
    selectView(tab);
  });
}

for (const tab of viewTabs) {
  tab.addEventListener('click', () => {
    selectView(tab);
    viewMenu.open = false;
    menuToggle.focus({ preventScroll: true });
  });
}

document.addEventListener('click', event => {
  if (viewMenu.open && !viewMenu.contains(event.target)) viewMenu.open = false;
});
viewMenu.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !viewMenu.open) return;
  viewMenu.open = false;
  menuToggle.focus({ preventScroll: true });
});

const refresh = document.querySelector('#refresh-dashboard');
const reloadTab = sessionStorage.getItem('dashboard.reloadTab');
const restoredTab = viewTabs.find(tab => tab.id === (reloadTab ?? localStorage.getItem(preferredViewKey)));
sessionStorage.removeItem('dashboard.reloadTab');
selectView(restoredTab ?? viewTabs[0]);

refresh.addEventListener('click', () => {
  const selected = viewMenu.querySelector('[aria-current="true"]');
  if (selected) sessionStorage.setItem('dashboard.reloadTab', selected.id);
  window.location.reload();
});
