function setupWeatherPetDebug() {
  const panel = document.querySelector('#pet-debug');
  const pet = createWeatherPet({ preview: true });
  const weather = {
    sun: { weather_code: 0 },
    cloud: { weather_code: 3 },
    rain: { weather_code: 61 },
    snow: { weather_code: 73 }
  };
  let selectedWeather = 'sun';
  let selectedPeriod = 'day';
  const monthSelect = panel.querySelector('#pet-debug-month');
  for (let month = 1; month <= 12; month++) {
    monthSelect.add(new Option(month + '月', String(month)));
  }
  monthSelect.addEventListener('change', () => {
    const month = monthSelect.value;
    pet.setPreviewSeason(month ? dashboardSeason(new Date(2000, Number(month) - 1, 1)) : undefined);
  });

  for (const group of ['weather', 'period']) {
    const buttons = panel.querySelectorAll('[data-' + group + ']');
    for (const button of buttons) {
      button.addEventListener('click', () => {
        if (group === 'weather') selectedWeather = button.dataset.weather;
        else selectedPeriod = button.dataset.period;
        for (const option of buttons) {
          option.setAttribute('aria-pressed', String(option === button));
        }
        pet.update(weather[selectedWeather], selectedPeriod);
      });
    }
  }
  for (const button of panel.querySelectorAll('[data-pose]')) {
    button.addEventListener('click', () => pet.react(button.dataset.pose));
  }
  panel.querySelector('#pet-debug-santa').addEventListener('click', () => {
    monthSelect.value = '12';
    monthSelect.dispatchEvent(new Event('change'));
    panel.querySelector('[data-period="night"]').click();
    pet.playSantaPreview();
  });

  pet.update(weather[selectedWeather], selectedPeriod);
  panel.querySelector('#pet-debug-preview').append(pet.element);
}

setupWeatherPetDebug();
