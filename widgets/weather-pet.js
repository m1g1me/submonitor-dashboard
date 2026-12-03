function isSnowWeatherCode(code) {
  return [71, 73, 75, 77, 85, 86].includes(code);
}

function createPixelCatScene(canvas) {
  const context = canvas.getContext('2d');
  const palette = {
    o: '#211a1b', h: '#292123', d: '#392c30', r: '#b52140', e: '#bba2a5', m: '#170d11'
  };
  const face = [
    '..o..o...',
    '..oo.oo..',
    '.oodohho.',
    '.ohhhhho.',
    'ohhehhho.',
    'ohhehhho.',
    '.ohhhhro.',
    '..oooorr.'
  ];
  const seated = [
    '......oooooo......',
    '....oohhhhhho.....',
    '...ohhhhhhhhhoo...',
    '..ohhhhhhhhhhhho..',
    '..ohhhhhhhhhhhho..',
    '.ohhhhhhhdhhhhho..',
    '.odhhhhhdhhhhddo..',
    '.odhhhhhhhhhddoo..',
    '.ooddhhhhhhdddoo..',
    '...oooooooooooo...'
  ];
  const curled = [
    '.....oooooooooo.....',
    '...oodhhhhhhhddoo...',
    '..odhhhhhhhhhhhddo..',
    '.odhhhhhhhhhhhddhdo.',
    '.odhhhhhhhhhddhhhdo.',
    '.odhhhhhhhhddhhhdoo.',
    '..odhhhhhhddhhddoo.',
    '...ooooooooooooooo..'
  ];
  const raisedTail = [
    '......oooo.',
    '....ooddooo',
    '...odoo..oo',
    '..odo....o.',
    '.ohho......',
    'ohho.......',
    'ooo........'
  ];
  const stretched = [
    '.............oooo...',
    '............ohhhho..',
    '..........oohhhhho..',
    '.........ohhhhhhho..',
    '......ooohhhhhhhho..',
    '...ooohhhhhhhhhoho..',
    '..ohhhhhhhhhhoo.ho..',
    '..ohhhhhhoooo...ho..',
    '.oohhhooo......oho..',
    'oohho..........oho..',
    'oooo...........ooo..'
  ];
  const skies = {
    morning: ['#88aabd', '#d8c2be', '#f6dcb4', '#ffe8b8', '#c9bcb9', '#657f8d'],
    day: ['#6b9ea4', '#a7c4aa', '#f4da9c', '#fff0b0', '#c4d2c5', '#557581'],
    evening: ['#716d98', '#c18483', '#f0ab75', '#ffce83', '#a97f91', '#625f78'],
    night: ['#1b2947', '#293d5d', '#536779', '#eee4ba', '#3b4b66', '#394a61']
  };
  let catScale = 1;
  const pixelRatio = canvas.width / 88;

  function pixel(value, center) {
    return Math.round((center + (value - center) * catScale) * pixelRatio);
  }

  function block(color, x, y, width = 1, height = 1) {
    context.fillStyle = color;
    const left = pixel(x, 44);
    const top = pixel(y, 50);
    context.fillRect(left, top, pixel(x + width, 44) - left, pixel(y + height, 50) - top);
  }

  function sprite(rows, x, y, scale = 2, blinking = false, flip = false) {
    const filled = (row, column) => Boolean(palette[rows[row]?.[column]]);
    rows.forEach((row, rowIndex) => [...row].forEach((color, column) => {
      if (!palette[color]) return;
      const px = x + (flip ? row.length - 1 - column : column) * scale;
      const py = y + rowIndex * scale;
      if (color === 'e' && blinking) {
        block(palette.h, px, py, scale, scale);
        if (rowIndex === 5) block(palette.e, px, py, scale, .65);
        return;
      }

      const left = pixel(px, 44);
      const top = pixel(py, 50);
      const width = pixel(px + scale, 44) - left;
      const height = pixel(py + scale, 50) - top;
      const openLeft = !filled(rowIndex, column + (flip ? 1 : -1));
      const openRight = !filled(rowIndex, column + (flip ? -1 : 1));
      context.fillStyle = palette[color];
      // Trim one physical pixel from the exposed corners of the silhouette.
      for (let line = 0; line < height; line++) {
        const outerEdge = (line === 0 && !filled(rowIndex - 1, column))
          || (line === height - 1 && !filled(rowIndex + 1, column));
        const insetLeft = Number(outerEdge && openLeft && width > 2);
        const insetRight = Number(outerEdge && openRight && width > 2);
        context.fillRect(left + insetLeft, top + line, width - insetLeft - insetRight, 1);
      }
    }));
  }

  function cloud(x, y, color) {
    block(color, x, y + 4, 28, 5);
    block(color, x + 6, y + 1, 18, 9);
    block(color, x + 12, y - 2, 8, 5);
  }

  const backOfHead = face.map((row, index) => index === 4 || index === 5 ? row.replace('e', 'h') : row);
  const yawningFace = face.map((row, index) => {
    if (index === 5) return 'ohmmhhho.';
    return index === 6 ? 'oommhhro.' : row;
  });

  function decorateForChristmas(tick) {
    block('#374f37', 3, 3, 82, 2);
    const lights = ['#d94c59', '#f2cc79', '#a9c884'];
    for (let i = 0; i < 13; i++) {
      const x = 7 + i * 6;
      const y = i % 2 === 0 ? 4 : 5;
      block('#354831', x + 1, y - 1, 1, 2);
      block(lights[i % lights.length], x, y, 3, 3);
      if ((i + Math.floor(tick / 5)) % 4 === 0) block('#fff0bb', x + 1, y, 1, 1);
    }

    block('#7c503f', 11, 46, 3, 5);
    block('#274334', 11, 32, 3, 14);
    block('#385c42', 9, 35, 7, 5);
    block('#35563e', 7, 39, 11, 5);
    block('#2d4d39', 5, 43, 15, 5);
    block('#f3cf77', 11, 30, 3, 3);
    block('#f3cf77', 12, 29, 1, 5);
    block('#d94c59', 9, 39, 2, 2);
    block('#eaca81', 15, 42, 2, 2);
    block('#d94c59', 7, 45, 2, 2);
    block('#d94c59', 16, 45, 2, 2);
  }

  function decorateForNewYear() {
    for (const [x, y] of [[7, 35], [11, 30], [15, 37]]) {
      block('#426341', x, y, 3, 46 - y);
      block('#a7b46a', x, y, 2, 2);
      block('#c4a574', x, y + 5, 3, 1);
    }
    block('#304b36', 5, 41, 15, 5);
    block('#4d6844', 7, 40, 11, 4);
    block('#ac7f4f', 8, 45, 9, 6);
    block('#e0b47d', 8, 46, 9, 1);
    block('#a53e4d', 10, 47, 5, 2);

    block('#9c384b', 72, 48, 10, 3);
    block('#e4caba', 72, 45, 10, 3);
    block('#f8ebd9', 73, 44, 8, 2);
    block('#fff3e2', 74, 42, 6, 3);
    block('#df914b', 76, 40, 3, 2);
    block('#6c824e', 78, 39, 2, 1);
  }

  function draw(weather, period, reaction, tick, elapsed, season, santaFrame) {
    catScale = 1;
    const [top, mid, bottom, light, clouds, horizon] = skies[period];
    block(top, 0, 0, 88, 57);
    block(mid, 0, 19, 88, 38);
    block(bottom, 0, 34, 88, 23);

    if (weather === 'sun') {
      const x = period === 'morning' ? 20 : 61;
      const y = period === 'evening' ? 29 : period === 'morning' ? 22 : 11;
      block(light, x, y, 14, 8);
      block(light, x + 3, y - 3, 8, 14);
      if (period === 'night') {
        if (season !== 'moon-viewing') block(top, x + 7, y - 4, 9, 10);
        for (const [x, y] of [[12, 9], [26, 14], [51, 6], [79, 26]]) {
          block((x + tick) % 7 === 0 ? '#efead0' : '#b6bdb7', x, y, 2, 2);
        }
      }
    }
    if (weather !== 'sun') {
      cloud(7, 11, clouds);
      cloud(52, 13, clouds);
    }
    if (weather === 'rain' || weather === 'snow') {
      context.globalAlpha = .32;
      block(weather === 'snow' ? '#778cac' : '#233a53', 0, 0, 88, 50);
      context.globalAlpha = 1;
    }
    if (weather === 'rain') {
      for (let i = 0; i < 10; i++) {
        const y = 22 + (i * 5 + tick * 4) % 26;
        block(period === 'night' ? '#829cb6' : '#b4ccd1', (7 + i * 9) % 86, y, 1, 4);
      }
    }

    for (const [x, y, width, height] of [[0, 42, 15, 7], [12, 39, 13, 10], [20, 42, 12, 9],
      [57, 38, 18, 13], [73, 41, 15, 10]]) {
      block(horizon, x, y, width, height);
      if (weather === 'snow') block(period === 'night' ? '#a2b4cc' : '#dbe5ef', x, y, width, 2);
    }
    if (weather === 'snow') {
      for (let i = 0; i < 20; i++) {
        const y = 7 + (i * 9 + Math.floor(tick * (i % 3 + 1) / 3)) % 41;
        const x = 3 + (i * 19 + 82 + Math.round(Math.sin(tick / 6 + i) * 3)) % 82;
        const size = i % 4 === 0 ? 2 : 1;
        block(period === 'night' ? '#c3d8ea' : '#f4f7fb', x, y, size, size);
      }
      block(period === 'night' ? '#a2b4cc' : '#e3ebf5', 3, 46, 82, 2);
    }
    if (season === 'christmas' && period === 'night' && santaFrame >= 0 && santaFrame < santaFlightFrames) {
      drawSantaFlight(block, santaFrame);
    }
    block('#735947', 0, 0, 3, 57);
    block('#735947', 85, 0, 3, 57);
    block('#a98a68', 43, 0, 2, 51);
    block('#a98a68', 0, 48, 88, 2);
    block('#b99069', 0, 50, 88, 4);
    block('#735947', 0, 54, 88, 3);
    block('#82674e', 12, 51, 64, 2);
    if (season === 'christmas') decorateForChristmas(tick);
    if (season === 'new-year') decorateForNewYear();
    drawSeasonalWindow(block, season, period, weather, tick);

    catScale = .76;
    const clickReaction = reaction === 'look' || reaction === 'stretch';
    if (period === 'night' && !reaction) {
      sprite(curled, 24, 34);
      sprite(face, 23, 36, 2, true);
      const z = tick % 12 < 6 ? 31 : 27;
      block('#e1dbc1', 58, z, 6);
      block('#e1dbc1', 61, z + 1, 2);
      block('#e1dbc1', 60, z + 2, 2);
      block('#e1dbc1', 58, z + 3, 6);
      return;
    }

    if (reaction === 'walk') {
      const step = elapsed % 2;
      const towardRight = elapsed < 12;
      const x = 20 + (towardRight ? elapsed : Math.max(0, 24 - elapsed)) * 2;
      const flip = !towardRight;
      sprite(raisedTail, x + (flip ? 37 : -5), 35 - step, 1, false, towardRight);
      sprite(curled, x, 34, 2, false, flip);
      for (const paw of [6 + step * 3, 15 - step * 2, 25 - step * 3, 32 + step * 2]) {
        block(palette.o, x + paw, 46, 4, 4);
      }
      sprite(face, x + (flip ? -6 : 30), 33 - step, 2, false, towardRight);
      return;
    }

    const raised = clickReaction || reaction === 'tail' || tick % 32 === 11 || tick % 32 === 12;
    const tailY = raised ? 36 : 41;
    const stretching = reaction === 'stretch';
    sprite(raisedTail, 58, tailY - 3, 2);
    sprite(stretching ? stretched : seated, stretching ? 18 : 28, stretching ? 28 : 30);
    const faceY = reaction === 'look' || reaction === 'gaze' ? 23 : stretching ? 34 : 26;
    const head = reaction === 'gaze' ? backOfHead : reaction === 'yawn' ? yawningFace : face;
    sprite(head, stretching ? 21 : reaction === 'gaze' ? 30 : 25, faceY, 2,
      reaction === 'blink' || reaction === 'yawn' || (!reaction && tick % 31 === 0), reaction === 'gaze');
  }

  return draw;
}

function createWeatherPet({ preview = false } = {}) {
  const element = document.createElement('div');
  element.className = 'weather-pet';
  element.innerHTML = `
    <button class="pet-window" type="button">
      <canvas class="pet-pixels" width="176" height="114" aria-hidden="true"></canvas>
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
  rename.hidden = preview;
  const dialog = element.querySelector('dialog');
  const input = dialog.querySelector('input');
  const key = 'dashboard.weather.petName';
  const moods = {
    sun: '日向ぼっこ', rain: '雨模様', snow: '雪の窓辺', cloud: 'ひと休み', night: 'おやすみ',
    walk: 'お散歩', yawn: 'あくび', gaze: '窓の外を観察中'
  };
  const idleActions = ['walk', 'yawn', 'gaze'];
  const durations = { walk: 4250, yawn: 1100, gaze: 3000 };
  let name = localStorage.getItem(key) || '';
  let reaction;
  let reactionStart = 0;
  let previewSeason;
  let santaPreviewStart;
  let santaPreviewTimer;
  const santaOffset = preview ? 0 : 700 + Math.floor(Math.random() * 650);
  let taps = 0;
  let nextIdle = 0;

  function scheduleIdle() {
    nextIdle = tick + 110 + Math.floor(Math.random() * 125);
  }
  scheduleIdle();

  function namePet() {
    scene.setAttribute('aria-label', (!preview && name ? name : '窓辺の猫') + 'に声をかける');
    rename.textContent = name || '名前';
    rename.title = name ? name + 'の名前を変更' : '猫に名前をつける';
  }

  function timeOfDay() {
    const hour = new Date().getHours();
    if (hour < 5 || hour >= 19) return 'night';
    if (hour < 10) return 'morning';
    return hour < 16 ? 'day' : 'evening';
  }

  function update(weather, period = timeOfDay()) {
    const code = weather?.weather_code;
    scene.dataset.weather = (code === 0 || code === 1) ? 'sun'
      : isSnowWeatherCode(code) ? 'snow'
      : [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(code) ? 'rain' : 'cloud';
    scene.dataset.period = period;
    if (preview) clearReaction();
    paint();
  }

  function paint() {
    const { weather, reaction: pose } = scene.dataset;
    const period = preview ? scene.dataset.period : timeOfDay();
    const caption = moods[pose] ?? moods[period === 'night' ? 'night' : weather];
    if (mood.textContent !== caption) mood.textContent = caption;
    const santaFrame = santaPreviewStart === undefined
      ? (preview || motion.matches || tick < santaOffset ? -1 : (tick - santaOffset) % 1500)
      : (motion.matches ? 23 : tick - santaPreviewStart);
    draw(weather, period, pose, motion.matches ? 0 : tick, motion.matches ? 6 : tick - reactionStart,
      previewSeason ?? dashboardSeason(), santaFrame);
  }

  const animation = setInterval(() => {
    if (motion.matches || document.hidden || !scene.getClientRects().length) return;
    tick++;
    const period = preview ? scene.dataset.period : timeOfDay();
    if (tick >= nextIdle && !scene.dataset.reaction && period !== 'night') {
      react(idleActions[Math.floor(Math.random() * idleActions.length)]);
      return;
    }
    paint();
  }, 170);
  motion.addEventListener('change', paint);
  window.addEventListener('seasonchange', paint);

  function clearReaction() {
    clearTimeout(reaction);
    delete scene.dataset.reaction;
  }

  function react(pose) {
    clearReaction();
    scene.dataset.reaction = pose;
    reactionStart = tick;
    scheduleIdle();
    paint();
    reaction = setTimeout(() => {
      clearReaction();
      paint();
    }, durations[pose] ?? 750);
  }

  scene.addEventListener('click', () => react(++taps % 3 === 0 ? 'stretch' : 'look'));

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
    element, update, react,
    setPreviewSeason(season) {
      previewSeason = season;
      paint();
    },
    playSantaPreview() {
      clearTimeout(santaPreviewTimer);
      santaPreviewStart = tick;
      paint();
      santaPreviewTimer = setTimeout(() => {
        santaPreviewStart = undefined;
        paint();
      }, santaFlightFrames * 170);
    },
    dispose() {
      clearTimeout(reaction);
      clearTimeout(santaPreviewTimer);
      clearInterval(animation);
      motion.removeEventListener('change', paint);
      window.removeEventListener('seasonchange', paint);
    }
  };
}
