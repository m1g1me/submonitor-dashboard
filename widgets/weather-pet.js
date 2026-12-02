function createPixelCatScene(canvas) {
  const context = canvas.getContext('2d');
  const palette = {
    o: '#392827', f: '#de9559', h: '#f8c17a', d: '#a95d46', c: '#ffe0a8', e: '#29262a', p: '#c67870'
  };
  const face = [
    'oo........oo',
    'ofo......ofo',
    'ofho....ohfo',
    'ofhooooohhfo',
    'ofhhhhhhhhfo',
    'ohdhhhhhdhho',
    'ohhehhhehhho',
    'ohhehhhehhho',
    'ofhccpccchfo',
    '.ofccccccfo.',
    '..oooooooo..'
  ];
  const seated = [
    '......oooooo......',
    '....oofhhhhhfo....',
    '...ofhhhhhhhhfo...',
    '..ofhhhhhdhhhhfo..',
    '..ofhhhhdhhhhffo..',
    '.ofhhhhdhhhhfffo..',
    '.ofhccccchhffffo..',
    '.ofccccccfdddffo..',
    '.oofccffddddffoo..',
    '...oooooooooooo...'
  ];
  const curled = [
    '.....oooooooooo.....',
    '...oofhhhhhhhddoo...',
    '..ofhhhhhhhhdddddo..',
    '.ofhhhdhhhhhddddddo.',
    '.ofhhdhhcccchddffdo.',
    '.ofhhhccccchffddfdo.',
    '..ofhccchhddffffffo.',
    '...ooooooooooooooo..'
  ];
  const skies = {
    sun: ['#6b9ea4', '#a7c4aa', '#f4da9c'],
    cloud: ['#78939d', '#9db3ae', '#d4d5bd'],
    rain: ['#435d75', '#557781', '#849b97'],
    night: ['#1b2947', '#293d5d', '#536779']
  };

  function block(color, x, y, width = 1, height = 1) {
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
  }

  function sprite(rows, x, y, scale = 2, blinking = false) {
    rows.forEach((row, rowIndex) => [...row].forEach((pixel, column) => {
      if (pixel === 'e' && blinking) {
        if (rowIndex === 7) block(palette.e, x + column * scale, y + rowIndex * scale, scale, 1);
      } else if (palette[pixel]) {
        block(palette[pixel], x + column * scale, y + rowIndex * scale, scale, scale);
      }
    }));
  }

  function cloud(x, y, color) {
    block(color, x, y + 4, 28, 5);
    block(color, x + 6, y + 1, 18, 9);
    block(color, x + 12, y - 2, 8, 5);
  }

  function draw(state, reaction, tick) {
    const [top, mid, bottom] = skies[state];
    block(top, 0, 0, 88, 57);
    block(mid, 0, 19, 88, 38);
    block(bottom, 0, 34, 88, 23);

    if (state === 'sun' || state === 'night') {
      block('#ffe6a3', 61, 11, 14, 8);
      block('#ffe6a3', 64, 8, 8, 14);
      if (state === 'night') {
        block(top, 68, 7, 9, 10);
        for (const [x, y] of [[12, 9], [26, 14], [51, 6], [79, 26]]) {
          block((x + tick) % 7 === 0 ? '#efead0' : '#b6bdb7', x, y, 2, 2);
        }
      }
    }
    if (state === 'rain' || state === 'cloud') {
      cloud(7, 11, state === 'rain' ? '#6d838e' : '#d4dfce');
      cloud(52, 13, state === 'rain' ? '#718892' : '#c4d2c5');
    }
    if (state === 'rain') {
      for (let i = 0; i < 10; i++) {
        const y = 22 + (i * 5 + tick * 4) % 26;
        block('#b4ccd1', (7 + i * 9) % 86, y, 1, 4);
      }
    }

    block('#557581', 0, 42, 15, 7);
    block('#557581', 12, 39, 13, 10);
    block('#557581', 20, 42, 12, 9);
    block('#557581', 57, 38, 18, 13);
    block('#557581', 73, 41, 15, 10);
    block('#735947', 0, 0, 3, 57);
    block('#735947', 85, 0, 3, 57);
    block('#a98a68', 43, 0, 2, 51);
    block('#a98a68', 0, 48, 88, 2);
    block('#b99069', 0, 50, 88, 4);
    block('#735947', 0, 54, 88, 3);
    block('#82674e', 22, 51, 46, 2);

    if (state === 'night' && !reaction) {
      sprite(curled, 24, 34);
      sprite(face, 25, 39, 1, true);
      const z = tick % 12 < 6 ? 31 : 27;
      block('#e1dbc1', 58, z, 6);
      block('#e1dbc1', 61, z + 1, 2);
      block('#e1dbc1', 60, z + 2, 2);
      block('#e1dbc1', 58, z + 3, 6);
      return;
    }

    const raised = reaction || tick % 32 === 11 || tick % 32 === 12;
    const tailY = raised ? 36 : 41;
    block(palette.o, 58, tailY + 2, 9, 5);
    block(palette.o, 65, tailY - 2, 5, 6);
    block(palette.d, 59, tailY + 3, 9, 3);
    block(palette.h, 66, tailY - 1, 3, 4);
    sprite(seated, reaction === 'stretch' ? 31 : 28, 30);
    const faceY = reaction === 'look' ? 23 : reaction === 'stretch' ? 30 : 26;
    sprite(face, state === 'rain' ? 19 : 22, faceY, 2, !reaction && tick % 31 === 0);
  }

  return draw;
}

function createWeatherPet() {
  const element = document.createElement('div');
  element.className = 'weather-pet';
  element.innerHTML = `
    <button class="pet-window" type="button">
      <canvas class="pet-pixels" width="88" height="57" aria-hidden="true"></canvas>
    </button>
    <div class="pet-caption">
      <span class="pet-mood ellipsis"></span>
      <button class="pet-rename ellipsis" type="button" aria-label="猫の名前を変更">名前</button>
    </div>
    <dialog class="pet-dialog">
      <form method="dialog">
        <label>猫の名前 <input maxlength="16" required></label>
        <footer><button value="cancel" formnovalidate>キャンセル</button><button value="save">保存</button></footer>
      </form>
    </dialog>
  `;

  const scene = element.querySelector('.pet-window');
  const draw = createPixelCatScene(element.querySelector('.pet-pixels'));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let tick = 0;
  const mood = element.querySelector('.pet-mood');
  const rename = element.querySelector('.pet-rename');
  const dialog = element.querySelector('dialog');
  const input = dialog.querySelector('input');
  const key = 'dashboard.weather.petName';
  const moods = { sun: '日向ぼっこ', rain: '雨を眺める', night: 'おやすみ', cloud: 'ひと休み' };
  let name = localStorage.getItem(key) || '';
  let reaction;
  let taps = 0;

  function namePet() {
    scene.setAttribute('aria-label', (name || '窓辺の猫') + 'に声をかける');
    rename.textContent = name || '名前';
    rename.title = name ? name + 'の名前を変更' : '猫に名前をつける';
  }

  function update(weather) {
    const hour = new Date().getHours();
    const night = weather?.is_day === 0 || (weather?.is_day == null && (hour < 6 || hour >= 19));
    const code = weather?.weather_code;
    const state = night ? 'night' : (code === 0 || code === 1) ? 'sun'
      : [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code) ? 'rain' : 'cloud';
    scene.dataset.mood = state;
    mood.textContent = moods[state];
    paint();
  }

  function paint() {
    draw(scene.dataset.mood, scene.dataset.reaction, motion.matches ? 0 : tick);
  }

  const animation = setInterval(() => {
    if (motion.matches || document.hidden || !scene.getClientRects().length) return;
    tick++;
    paint();
  }, 170);
  motion.addEventListener('change', paint);

  scene.addEventListener('click', () => {
    clearTimeout(reaction);
    const stretch = ++taps % 3 === 0;
    scene.dataset.reaction = stretch ? 'stretch' : 'look';
    paint();
    reaction = setTimeout(() => {
      delete scene.dataset.reaction;
      paint();
    }, 750);
  });

  rename.addEventListener('click', () => {
    input.value = name;
    dialog.returnValue = '';
    dialog.showModal();
  });

  dialog.addEventListener('close', () => {
    const value = input.value.trim();
    if (dialog.returnValue !== 'save' || !value) return;
    name = value;
    localStorage.setItem(key, name);
    namePet();
  });

  namePet();
  update();
  return {
    element, update,
    dispose() {
      clearTimeout(reaction);
      clearInterval(animation);
      motion.removeEventListener('change', paint);
    }
  };
}
