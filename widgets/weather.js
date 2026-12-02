function createWeatherWidget() {
  const element = document.createElement('section');
  element.className = 'weather';
  element.setAttribute('aria-label', '現在の天気');
  element.innerHTML = `
      <div class="weather-location">
        <select class="weather-city" aria-label="天気の表示地域"></select>
        <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a>
      </div>
      <div class="weather-reading" role="status">
        <span class="weather-conditions">取得中</span>
        <span class="weather-temperature"></span>
      </div>
  `;

  const cities = [
    ['東京', 35.68, 139.76],
    ['札幌', 43.06, 141.35],
    ['仙台', 38.27, 140.87],
    ['新潟', 37.92, 139.04],
    ['金沢', 36.56, 136.65],
    ['名古屋', 35.18, 136.91],
    ['大阪', 34.69, 135.50],
    ['広島', 34.39, 132.46],
    ['高松', 34.34, 134.04],
    ['福岡', 33.59, 130.40],
    ['鹿児島', 31.60, 130.56],
    ['那覇', 26.21, 127.68]
  ];

  const citySelect = element.querySelector('.weather-city');
  const conditions = element.querySelector('.weather-conditions');
  const temperature = element.querySelector('.weather-temperature');
  const cityKey = 'dashboard.weather.city';
  let request;
  let refreshTimer;

  for (const [name] of cities) citySelect.add(new Option(name, name));
  const savedCity = localStorage.getItem(cityKey);
  citySelect.value = cities.some(([name]) => name === savedCity) ? savedCity : cities[0][0];

  function describeWeather(code) {
    if (code === 0) return '快晴';
    if (code === 1) return '晴れ';
    if (code === 2 || code === 3) return 'くもり';
    if ([45, 48].includes(code)) return '霧';
    if ([51, 53, 55, 56, 57].includes(code)) return '霧雨';
    if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return '雨';
    if ([71, 73, 75, 77, 85, 86].includes(code)) return '雪';
    if ([95, 96, 99].includes(code)) return '雷雨';
    return '天気不明';
  }

  async function refreshWeather() {
    clearTimeout(refreshTimer);
    request?.abort();
    const controller = new AbortController();
    request = controller;
    const [, latitude, longitude] = cities.find(([name]) => name === citySelect.value);
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({
      latitude, longitude, current: 'temperature_2m,weather_code', forecast_days: '1'
    });
    try {
      const response = await fetch(url, {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)])
      });
      if (!response.ok) throw new Error('Weather API HTTP ' + response.status);
      const { current } = await response.json();
      if (!Number.isFinite(current?.temperature_2m) || !Number.isInteger(current?.weather_code)) {
        throw new Error('Invalid weather data');
      }
      if (controller.signal.aborted) return;
      conditions.textContent = describeWeather(current.weather_code);
      temperature.textContent = Math.round(current.temperature_2m) + ' °C';
    } catch {
      if (controller.signal.aborted) return;
      conditions.textContent = '天気を取得できません';
      temperature.textContent = '';
    } finally {
      if (!controller.signal.aborted) refreshTimer = setTimeout(refreshWeather, 15 * 60_000);
    }
  }

  function changeCity() {
    localStorage.setItem(cityKey, citySelect.value);
    conditions.textContent = '取得中';
    temperature.textContent = '';
    refreshWeather();
  }

  citySelect.addEventListener('change', changeCity);
  refreshWeather();

  function dispose() {
    citySelect.removeEventListener('change', changeCity);
    clearTimeout(refreshTimer);
    request?.abort();
  }

  return { element, dispose };
}
