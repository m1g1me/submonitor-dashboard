const weather = createWeatherWidget();
document.querySelector('main').append(weather.element);
updateEveryMinute(() => window.dispatchEvent(new Event('seasonchange')));
