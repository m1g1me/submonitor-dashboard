const santaFlightFrames = 48;

function drawSantaFlight(block, frame) {
  const x = -34 + frame * 2.6;
  const y = 23 - Math.round(Math.sin(frame / santaFlightFrames * Math.PI) * 8);
  const red = '#d6545b';
  const gold = '#eac47c';
  const deer = '#b89980';

  // Santa, his sleigh, and a reindeer leading the way.
  block(red, x + 2, y - 5, 5, 5);
  block(red, x + 3, y - 8, 3, 2);
  block('#fff1d8', x + 2, y - 6, 5);
  block('#fff1d8', x + 5, y - 4, 3, 2);
  block('#a83d53', x, y, 13, 3);
  block(red, x + 11, y - 1, 3, 3);
  block(gold, x + 1, y + 4, 13);
  block(gold, x + 13, y + 3, 2);
  block('#d4b38d', x + 14, y, 7);

  block(deer, x + 21, y - 2, 7, 3);
  block(deer, x + 26, y - 5, 4, 4);
  block(deer, x + 28, y - 4, 4, 2);
  block(gold, x + 27, y - 8, 1, 3);
  block(gold, x + 25, y - 7, 3);
  block('#ff7c77', x + 32, y - 4, 1);
  const stride = Math.floor(frame / 2) % 2;
  block(deer, x + 22 + stride, y + 1, 1, 2);
  block(deer, x + 26 - stride, y + 1, 1, 2);
}

function drawSeasonalWindow(block, season, period, weather, tick) {
  switch (season) {
    case 'setsubun':
      block('#ba4754', 70, 36, 12, 9);
      block('#e3bf83', 71, 34, 2, 3);
      block('#e3bf83', 79, 34, 2, 3);
      block('#452932', 72, 38, 2, 2);
      block('#452932', 78, 38, 2, 2);
      block('#f3dfba', 75, 42, 3);
      block('#9b683e', 7, 46, 12, 5);
      block('#e2bf8a', 8, 45, 10, 2);
      for (const x of [9, 13, 16]) block('#f3d9a8', x, 44, 2);
      break;

    case 'rapeseed':
      for (const [x, y] of [[9, 35], [13, 31], [17, 36]]) {
        block('#648448', x + 1, y + 2, 1, 11);
        block('#eac857', x - 1, y + 1, 5, 2);
        block('#ffdf77', x, y, 3, 4);
      }
      block('#8aabb2', 11, 42, 6, 3);
      block('#a4c4c6', 9, 45, 10, 5);
      break;

    case 'cherry-blossom':
    case 'autumn-leaves': {
      const spring = season === 'cherry-blossom';
      const colors = spring ? ['#ffd5e3', '#f2a8c2', '#e58baa'] : ['#e18749', '#b25040', '#e6b65b'];
      const speed = spring ? .65 : .9;
      for (let i = 0; i < 11; i++) {
        const x = 4 + (i * 23 + Math.floor(tick * speed)) % 78;
        const y = 6 + (i * 13 + Math.floor(tick / (2 + i % 3))) % 36;
        if (x >= 42 && x <= 45) continue;
        const tilt = (Math.floor(tick / 4) + i) % 2;
        block(colors[i % colors.length], x, y, spring ? 2 : 3, 2);
        block(colors[(i + 1) % colors.length], x + tilt, y + 2, spring ? 1 : 2);
      }
      break;
    }

    case 'carp-streamers': {
      block('#8b7255', 7, 8, 1, 24);
      block('#ebc473', 6, 7, 3, 2);
      const wave = Math.round(Math.sin(tick / 3));
      for (const [y, length, color] of [[13, 25, '#52658c'], [20, 21, '#b85657'], [27, 16, '#648874']]) {
        block('#d7ba89', 8, y + 1, 4);
        block(color, 12, y, length - 7, 4);
        block(color, 12 + length - 8, y + wave, 7, 3);
        block(color, 12 + length - 2, y + wave - 1, 3);
        block(color, 12 + length - 2, y + wave + 3, 3);
        block('#fff1d7', 14, y + 1, 2, 2);
        block('#302d3e', 15, y + 1, 1);
        block('#d6c7b8', 20, y + 2, 4);
      }
      break;
    }

    case 'hydrangea':
      for (const [x, y, color] of [[8, 38, '#8692c4'], [16, 36, '#ab92bd'], [23, 41, '#6b91bc']]) {
        block('#506c57', x + 2, y + 3, 2, 8);
        block('#608869', x - 2, y + 7, 9, 3);
        block(color, x - 1, y + 1, 8, 4);
        block(color, x + 1, y, 4, 6);
        block('#d2c6e2', x + 2, y + 1, 2);
        block('#d2c6e2', x + 4, y + 3, 2);
      }
      if (weather === 'rain') {
        for (const [i, x] of [11, 36, 51, 77].entries()) {
          const y = 12 + (tick + i * 7) % 28;
          block('#bed6df', x, y, 1, 4);
          block('#e0edf3', x, y + 4, 2, 2);
        }
      }
      break;

    case 'tanabata': {
      const sway = Math.round(Math.sin(tick / 4));
      block('#577f55', 74, 19, 2, 31);
      block('#72935a', 71 + sway, 22, 5, 2);
      block('#72935a', 75, 28, 7 + sway, 2);
      block('#72935a', 68 + sway, 34, 7, 2);
      for (const [x, y, color] of [[69 + sway, 23, '#d56f88'], [81 + sway, 29, '#e5c568'], [68 + sway, 35, '#90b9df']]) {
        block('#f0ddb7', x + 1, y, 1, 2);
        block(color, x, y + 2, 3, 7);
      }
      break;
    }

    case 'summer-festival': {
      const sway = Math.round(Math.sin(tick / 4) * 2);
      block('#c0d8d2', 74, 1, 1, 7);
      block('#6d9fa6', 71, 8, 7, 5);
      block('#bce6dd', 72, 8, 2, 3);
      block('#ecce91', 73 + sway, 15, 3, 9);
      block('#a35963', 73 + sway, 21, 3, 2);
      const phase = tick % 45;
      if (period === 'night' && phase < 16) {
        const radius = 1 + Math.floor(phase / 2);
        const centerX = 19 + Math.floor(tick / 45) % 2 * 10;
        for (const [dx, dy] of [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]]) {
          block(phase < 9 ? '#ffe19b' : '#de9caa', centerX + dx * radius, 16 + dy * radius, 2, 2);
        }
      }
      break;
    }

    case 'moon-viewing':
      block('#886856', 6, 48, 15, 3);
      for (const [x, y] of [[8, 44], [12, 44], [16, 44], [10, 40], [14, 40], [12, 36]]) {
        block('#f6e8ce', x, y, 4, 4);
      }
      for (const [x, y] of [[75, 30], [79, 33], [82, 29]]) {
        block('#9b8b65', x, y + 3, 1, 47 - y);
        block('#ddc290', x - 2, y, 3, 4);
      }
      break;

    case 'halloween':
      block('#a54c2f', 70, 42, 12, 7);
      block('#d47136', 72, 40, 8, 10);
      block('#647e48', 75, 38, 2, 3);
      {
        const light = period === 'night' ? (tick % 9 < 3 ? '#ffe7a6' : '#f5bb63') : '#572d29';
        block(light, 72, 43, 2, 2);
        block(light, 78, 43, 2, 2);
        block(light, 74, 46, 4, 2);
      }
      break;
  }
}
