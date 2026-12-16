(function () {
  'use strict';

  const TILE = 32;
  const COLS = 60;
  const ROWS = 40;
  const WORLD_W = COLS * TILE;
  const WORLD_H = ROWS * TILE;
  const SPEED = 190;

  const ROAD_V = [[8, 9], [24, 25], [40, 41], [56, 57]];
  const ROAD_H = [[7, 8], [20, 21], [33, 34]];
  const BLOCK_X = [[0, 7], [10, 23], [26, 39], [42, 55], [58, 59]];
  const BLOCK_Y = [[0, 6], [9, 19], [22, 32], [35, 39]];

  const inRanges = (v, ranges) => ranges.some(([a, b]) => v >= a && v <= b);
  const isRoad = (x, y) => inRanges(x, ROAD_V) || inRanges(y, ROAD_H);
  const isRoadV = (x, y) => inRanges(x, ROAD_V) && !inRanges(y, ROAD_H);
  const isRoadH = (x, y) => inRanges(y, ROAD_H) && !inRanges(x, ROAD_V);
  const isSidewalk = (x, y) => {
    for (const [x0, x1] of BLOCK_X) {
      for (const [y0, y1] of BLOCK_Y) {
        if (x1 - x0 < 4 || y1 - y0 < 4) continue;
        if (x < x0 || x > x1 || y < y0 || y > y1) continue;
        if (x === x0 || x === x1 || y === y0 || y === y1) return true;
      }
    }
    return false;
  };

  const STYLES = {
    cafe:      { wall: '#f2c14e', wall2: '#d9a53a', roof: '#b5462f', sign: '#ff6b6b', awning: ['#ff6b6b', '#fff3e0'] },
    bakery:    { wall: '#f0b98a', wall2: '#d99e6f', roof: '#9c4a2f', sign: '#ffcc66', awning: ['#ffcc66', '#fff3e0'] },
    shop:      { wall: '#e58f8f', wall2: '#cf7575', roof: '#7a2f3a', sign: '#ffe0e0', awning: ['#ff8fa3', '#ffffff'] },
    library:   { wall: '#c9a26b', wall2: '#b08a55', roof: '#6b4a8a', sign: '#c39bff', awning: ['#7f6bd6', '#f3ecff'] },
    petshop:   { wall: '#8fd3c7', wall2: '#74bcae', roof: '#2f7f8f', sign: '#7ee29a', awning: ['#3fa0a8', '#e9fffb'] },
    clinic:    { wall: '#e8f0f2', wall2: '#d2dde0', roof: '#4a8f8f', sign: '#ff8fa3', awning: ['#ff8fa3', '#ffffff'] },
    cinema:    { wall: '#7f6bd6', wall2: '#6957bd', roof: '#3b2f7a', sign: '#ffd166', awning: ['#ffd166', '#3b2f7a'] },
    mall:      { wall: '#d6a7d6', wall2: '#bf8fbf', roof: '#5e3a6e', sign: '#ffe0ff', awning: ['#bf8fbf', '#ffffff'] },
    bank:      { wall: '#d8d2c4', wall2: '#c2bcae', roof: '#5c5a52', sign: '#ffcc66', awning: null },
    post:      { wall: '#a9c9e8', wall2: '#8fb3d6', roof: '#3a5a8a', sign: '#ffd166', awning: ['#3a5a8a', '#ffffff'] },
    school:    { wall: '#e2c07a', wall2: '#cba962', roof: '#7a5a2f', sign: '#ffcc66', awning: null },
    apartment: { wall: '#9aa7c7', wall2: '#8291b4', roof: '#3f4a68', sign: '#ffd166', awning: null },
    office:    { wall: '#7fa7c9', wall2: '#6a92b5', roof: '#2f4a68', sign: '#7ec8ff', awning: null },
    house:     { wall: '#c99a67', wall2: '#b8895a', roof: '#a4503f', sign: '#ffcc66', awning: null }
  };

  const BUILDINGS = [
    { type: 'cafe', x: 11, y: 10, w: 4, h: 3, name: 'Пиксель-Кафе' },
    { type: 'bakery', x: 16, y: 10, w: 4, h: 3, name: 'Пекарня' },
    { type: 'shop', x: 21, y: 10, w: 2, h: 3, name: 'Маркет' },
    { type: 'apartment', x: 11, y: 14, w: 5, h: 4, name: 'Дом №1' },
    { type: 'office', x: 17, y: 14, w: 5, h: 4, name: 'Бизнес-центр' },

    { type: 'library', x: 27, y: 10, w: 4, h: 3, name: 'Библиотека' },
    { type: 'school', x: 32, y: 10, w: 5, h: 3, name: 'Школа' },
    { type: 'apartment', x: 27, y: 14, w: 5, h: 4, name: 'Дом №2' },
    { type: 'apartment', x: 33, y: 14, w: 5, h: 4, name: 'Дом №3' },

    { type: 'petshop', x: 43, y: 10, w: 4, h: 3, name: 'Зоомагазин' },
    { type: 'clinic', x: 48, y: 10, w: 4, h: 3, name: 'Ветклиника' },
    { type: 'apartment', x: 43, y: 14, w: 5, h: 4, name: 'Дом №4' },
    { type: 'office', x: 49, y: 14, w: 5, h: 4, name: 'Офис-Тауэр' },

    { type: 'apartment', x: 1, y: 10, w: 5, h: 4, name: 'Дом №5' },
    { type: 'shop', x: 2, y: 15, w: 4, h: 3, name: 'Цветы' },

    { type: 'cinema', x: 11, y: 23, w: 5, h: 3, name: 'Кинотеатр' },
    { type: 'mall', x: 17, y: 23, w: 4, h: 3, name: 'ТЦ «Пиксель»' },
    { type: 'apartment', x: 11, y: 28, w: 5, h: 3, name: 'Дом №6' },
    { type: 'apartment', x: 17, y: 28, w: 5, h: 3, name: 'Дом №7' },
    { type: 'apartment', x: 1, y: 23, w: 5, h: 4, name: 'Дом №8' },

    { type: 'bank', x: 43, y: 23, w: 4, h: 3, name: 'Банк' },
    { type: 'post', x: 49, y: 23, w: 4, h: 3, name: 'Почта' },

    { type: 'house', x: 11, y: 36, w: 3, h: 2 },
    { type: 'house', x: 15, y: 36, w: 3, h: 2 },
    { type: 'house', x: 19, y: 36, w: 3, h: 2 },
    { type: 'house', x: 27, y: 36, w: 3, h: 2 },
    { type: 'house', x: 31, y: 36, w: 3, h: 2 },
    { type: 'house', x: 35, y: 36, w: 3, h: 2 },
    { type: 'house', x: 43, y: 36, w: 3, h: 2 },
    { type: 'house', x: 47, y: 36, w: 3, h: 2 },
    { type: 'house', x: 51, y: 36, w: 3, h: 2 }
  ];

  const TREES = [
    [1, 1], [3, 2], [5, 1], [2, 4], [6, 4], [1, 5], [4, 5],
    [6, 11], [6, 16], [1, 18],
    [6, 24], [2, 28], [5, 29], [1, 31], [6, 31],
    [1, 36], [4, 37], [6, 38],
    [13, 4], [16, 4], [19, 4], [22, 4], [29, 4], [32, 4], [35, 4], [38, 4],
    [45, 4], [48, 4], [51, 4], [54, 4],
    [58, 1], [59, 3], [58, 5], [58, 10], [59, 13], [58, 16], [59, 24], [58, 28], [59, 31], [58, 36], [59, 38],
    [27, 23], [28, 23], [37, 23], [38, 23], [27, 26], [27, 27], [28, 28], [38, 26], [38, 27], [37, 28],
    [27, 31], [28, 31], [37, 31], [38, 31],
    [43, 28], [43, 31], [54, 27], [54, 31], [46, 31], [50, 31],
    [14, 37], [18, 37], [22, 37], [30, 37], [34, 37], [38, 37], [46, 37], [50, 37], [54, 37]
  ];

  const WATER = new Set();
  for (let x = 31; x <= 34; x++) for (let y = 25; y <= 28; y++) WATER.add(`${x},${y}`);

  const FOUNTAIN = new Set(['47,27', '48,27', '47,28', '48,28']);

  const PARK_PATHS = new Set();
  for (let y = 23; y <= 31; y++) { PARK_PATHS.add(`29,${y}`); PARK_PATHS.add(`36,${y}`); }
  for (let x = 27; x <= 38; x++) { PARK_PATHS.add(`${x},24`); PARK_PATHS.add(`${x},30`); }

  const BLOCKED = new Set();
  TREES.forEach(([x, y]) => BLOCKED.add(`${x},${y}`));
  WATER.forEach((k) => BLOCKED.add(k));
  FOUNTAIN.forEach((k) => BLOCKED.add(k));
  BUILDINGS.forEach((b) => {
    for (let x = b.x; x < b.x + b.w; x++) for (let y = b.y; y < b.y + b.h; y++) BLOCKED.add(`${x},${y}`);
  });

  const SPRITES = {
    player: [
      '..0000..',
      '.000000.',
      '..1111..',
      '.121121.',
      '..1111..',
      '..1221..',
      '.111111.',
      '.00..00.'
    ],
    cat: [
      '0......0',
      '00....00',
      '01111110',
      '01211210',
      '01111110',
      '01122110',
      '01111110',
      '0.0..0.0'
    ],
    dog: [
      '00....00',
      '01111110',
      '01111110',
      '01211210',
      '01111110',
      '01111110',
      '01111110',
      '0.0..0.0'
    ],
    fox: [
      '0......0',
      '00....00',
      '01111110',
      '01211210',
      '01111110',
      '01122110',
      '01111110',
      '0.0..0.0'
    ],
    slime: [
      '........',
      '..0000..',
      '.011110.',
      '01111110',
      '01211210',
      '01111110',
      '01111110',
      '........'
    ],
    dragon: [
      '......00',
      '.....000',
      '..000000',
      '.0111110',
      '01211110',
      '01111110',
      '01111110',
      '.0.00.00'
    ]
  };

  const PET_COLORS = {
    cat:    { 0: '#5b4a3f', 1: '#d9d3c7', 2: '#ff9fbf' },
    dog:    { 0: '#6b4a2f', 1: '#e0a95e', 2: '#27313f' },
    fox:    { 0: '#8a3f22', 1: '#ff8c42', 2: '#27313f' },
    slime:  { 0: '#3fa0a8', 1: '#6fe0d0', 2: '#173e48' },
    dragon: { 0: '#3e7f52', 1: '#79c987', 2: '#ffd166' }
  };

  const SHIRTS = ['#7ec8ff', '#ffcc66', '#ff92b3', '#7ee29a', '#c9a2ff', '#ff9f6b'];

  // ---------- Персонаж игрока: 14×18 пикселей, 3 ракурса и 2 кадра шага ----------
  const CHAR_SCALE = 2;
  const CHAR_TOP = {
    down: [
      '....hhhhhh....',
      '...hhhhhhhh...',
      '..hhhhhhhhhh..',
      '..hhsssssshh..',
      '..hssssssssh..',
      '..hssessessh..',
      '..hsrsmmsrsh..',
      '....ssssss....',
      '.sttttsstttts.',
      '.sTttttttttTs.',
      '.sTttllllttTs.',
      '.sTttttttttTs.',
      '.dTTTTTTTTTTd.'
    ],
    up: [
      '....hhhhhh....',
      '...hhhhhhhh...',
      '..hhhhhhhhhh..',
      '..hhhhHHhhhh..',
      '..hhhHHHHhhh..',
      '..hhhhhhhhhh..',
      '..hhhhhhhhhh..',
      '....ssssss....',
      '.sttttsstttts.',
      '.sTtkkkkkkTts.',
      '.sTtkkllkkTts.',
      '.sTtkkkkkkTts.',
      '.dTTTkkkkTTTd.'
    ],
    left: [
      '....hhhhhh....',
      '...hhhhhhhh...',
      '..hhhhhhhhhh..',
      '..hssssssshh..',
      '..hssssssshh..',
      '..hseesssshh..',
      '..hsdssssshh..',
      '...sssssshh...',
      '...tttttttt...',
      '...sTtttttt...',
      '...sTtllttt...',
      '...sTtttttt...',
      '...dTTTTTTT...'
    ]
  };
  const CHAR_LEGS = {
    front: {
      idle: ['..pppp..pppp..', '..pppp..pppp..', '..PPPP..PPPP..', '..oooo..oooo..', '..oooo..oooo..'],
      a:    ['..pppp..pppp..', '..pppp..PPPP..', '..PPPP..oooo..', '..oooo........', '..oooo........'],
      b:    ['..pppp..pppp..', '..PPPP..pppp..', '..oooo..PPPP..', '........oooo..', '........oooo..']
    },
    side: {
      idle: ['....pppppp....', '....pppppp....', '....PPPPPP....', '....oooooo....', '...ooooooo....'],
      a:    ['....pppppp....', '...ppp..ppp...', '..ppp....ppp..', '..ooo....ooo..', '..ooo....ooo..'],
      b:    ['....pppppp....', '....pppppp....', '....pppppp....', '....oooooo....', '...ooooooo....']
    }
  };

  function shadeHex(hex, amount) {
    const n = parseInt(hex.slice(1), 16);
    const t = amount < 0 ? 0 : 255;
    const p = Math.abs(amount);
    const ch = (v) => Math.round(v + (t - v) * p).toString(16).padStart(2, '0');
    return `#${ch((n >> 16) & 255)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
  }

  function playerPalette(shirt) {
    return {
      h: '#4b3327', H: '#6d4c39',
      s: '#f4c9a0', d: '#d7a077',
      e: '#20233a', r: '#ff9fbf', m: '#b06a52',
      t: shirt, T: shadeHex(shirt, -0.3), l: shadeHex(shirt, 0.45),
      p: '#3c4a72', P: '#2c3658',
      o: '#252136',
      k: '#ff8c42'
    };
  }

  function distToBuilding(b, tx, ty) {
    const dx = Math.max(b.x - tx, 0, tx - (b.x + b.w - 1));
    const dy = Math.max(b.y - ty, 0, ty - (b.y + b.h - 1));
    return Math.max(dx, dy);
  }

  function hash(x, y) {
    let h = Math.imul(x + 31, 374761393) + Math.imul(y + 17, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return Math.abs(h);
  }

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function drawPattern(ctx, pattern, palette, px, py, scale, flip) {
    for (let row = 0; row < pattern.length; row++) {
      const line = pattern[row];
      const width = line.length;
      for (let col = 0; col < width; col++) {
        const key = line[col];
        if (key === '.' || !palette[key]) continue;
        const x = flip ? px + (width - 1 - col) * scale : px + col * scale;
        ctx.fillStyle = palette[key];
        ctx.fillRect(x, py + row * scale, scale, scale);
      }
    }
  }

  // ---------- Статичный слой города ----------
  function renderStatic() {
    const canvas = document.createElement('canvas');
    canvas.width = WORLD_W;
    canvas.height = WORLD_H;
    const ctx = canvas.getContext('2d');

    // трава
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const n = hash(x, y);
        ctx.fillStyle = ['#2f6f55', '#2c6a50', '#337659'][n % 3];
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        ctx.fillStyle = 'rgba(255,255,255,.05)';
        ctx.fillRect(x * TILE + (n % 20) + 4, y * TILE + ((n >> 4) % 20) + 4, 3, 3);
        ctx.fillStyle = 'rgba(0,0,0,.08)';
        ctx.fillRect(x * TILE + ((n >> 8) % 24) + 3, y * TILE + ((n >> 12) % 24) + 3, 3, 3);
      }
    }

    // тротуары
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!isSidewalk(x, y) || isRoad(x, y)) continue;
        ctx.fillStyle = '#9aa3b5';
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        ctx.fillStyle = '#8791a5';
        ctx.fillRect(x * TILE, y * TILE, TILE, 2);
        ctx.fillRect(x * TILE, y * TILE, 2, TILE);
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        ctx.fillRect(x * TILE + 6, y * TILE + 6, 2, 2);
        ctx.fillRect(x * TILE + 20, y * TILE + 18, 2, 2);
      }
    }

    // дороги
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (!isRoad(x, y)) continue;
        const n = hash(x, y);
        ctx.fillStyle = ['#3b4254', '#394052', '#3d4457'][n % 3];
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        ctx.fillStyle = 'rgba(255,255,255,.035)';
        ctx.fillRect(x * TILE + (n % 22) + 2, y * TILE + ((n >> 6) % 22) + 2, 3, 3);
      }
    }

    // разметка
    ctx.fillStyle = '#e3c96b';
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (isRoadV(x, y) && ROAD_V.some(([a, b]) => x === b)) {
          ctx.fillRect(x * TILE + TILE - 2, y * TILE + 6, 4, 14);
        }
        if (isRoadH(x, y) && ROAD_H.some(([a, b]) => y === b)) {
          ctx.fillRect(x * TILE + 6, y * TILE + TILE - 2, 14, 4);
        }
      }
    }

    // зебры на перекрёстках
    ctx.fillStyle = 'rgba(240,240,245,.55)';
    for (const [vx0, vx1] of ROAD_V) {
      for (const [hy0, hy1] of ROAD_H) {
        for (let k = 0; k < 4; k++) {
          const px = (vx0 * TILE) + k * 16 + 4;
          ctx.fillRect(px, hy0 * TILE - 12, 8, 8);
          ctx.fillRect(px, (hy1 + 1) * TILE + 4, 8, 8);
          const py = (hy0 * TILE) + k * 16 + 4;
          ctx.fillRect(vx0 * TILE - 12, py, 8, 8);
          ctx.fillRect((vx1 + 1) * TILE + 4, py, 8, 8);
        }
      }
    }

    // парк: дорожки
    for (const key of PARK_PATHS) {
      const [x, y] = key.split(',').map(Number);
      ctx.fillStyle = '#c7b088';
      ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
      ctx.fillStyle = 'rgba(255,255,255,.14)';
      ctx.fillRect(x * TILE + 5, y * TILE + 7, 4, 3);
      ctx.fillRect(x * TILE + 18, y * TILE + 21, 4, 3);
    }

    // площадь (клетчатая плитка)
    for (let y = 26; y <= 31; y++) {
      for (let x = 43; x <= 54; x++) {
        const dark = (x + y) % 2 === 0;
        ctx.fillStyle = dark ? '#b7b1c7' : '#c7c1d7';
        ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
        ctx.fillStyle = 'rgba(255,255,255,.12)';
        ctx.fillRect(x * TILE + 4, y * TILE + 4, 2, 2);
      }
    }

    // пруд
    for (const key of WATER) {
      const [x, y] = key.split(',').map(Number);
      const px = x * TILE;
      const py = y * TILE;
      ctx.fillStyle = '#2b6ea8';
      ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = '#255f93';
      ctx.fillRect(px, py, TILE, 4);
      ctx.fillStyle = 'rgba(180,230,255,.32)';
      ctx.fillRect(px + 6, py + 9, 12, 3);
      ctx.fillRect(px + 16, py + 20, 9, 3);
      ctx.fillStyle = 'rgba(214,190,130,.55)';
      if (!WATER.has(`${x},${y - 1}`)) ctx.fillRect(px, py, TILE, 3);
      if (!WATER.has(`${x},${y + 1}`)) ctx.fillRect(px, py + TILE - 3, TILE, 3);
      if (!WATER.has(`${x - 1},${y}`)) ctx.fillRect(px, py, 3, TILE);
      if (!WATER.has(`${x + 1},${y}`)) ctx.fillRect(px + TILE - 3, py, 3, TILE);
    }

    // фонтан на площади
    drawFountain(ctx, 47 * TILE, 27 * TILE);

    // скамейки на площади
    for (const [bx, by] of [[45, 26], [50, 26], [45, 30], [51, 30]]) {
      const px = bx * TILE + 4;
      const py = by * TILE + 10;
      ctx.fillStyle = '#6b4a30';
      ctx.fillRect(px, py, 24, 4);
      ctx.fillRect(px, py + 8, 24, 4);
      ctx.fillRect(px + 2, py + 4, 3, 10);
      ctx.fillRect(px + 19, py + 4, 3, 10);
    }

    // здания
    for (const b of BUILDINGS) drawBuilding(ctx, b);

    // деревья
    for (const [x, y] of TREES) drawTree(ctx, x * TILE, y * TILE);

    // клумбы у домов игроков
    for (const [px, py] of [[11, 1], [14, 1], [17, 1], [20, 1], [27, 1], [30, 1], [33, 1], [36, 1], [43, 1], [46, 1], [49, 1], [52, 1]]) {
      const fx = px * TILE;
      const fy = (py + 2) * TILE + 10;
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = ['#ff92b3', '#ffcc66', '#c9a2ff', '#7ec8ff'][i];
        ctx.fillRect(fx + 6 + i * 9, fy + (i % 2) * 5, 4, 4);
      }
    }

    return canvas;
  }

  function drawTree(ctx, px, py) {
    const x = px + 5;
    const y = py + 2;
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.fillRect(x + 4, y + 24, 18, 5);
    ctx.fillStyle = '#6b4a30';
    ctx.fillRect(x + 12, y + 17, 6, 11);
    ctx.fillStyle = '#1f5b40';
    ctx.fillRect(x + 7, y + 5, 16, 15);
    ctx.fillStyle = '#2b7a52';
    ctx.fillRect(x + 3, y + 8, 24, 10);
    ctx.fillStyle = '#399668';
    ctx.fillRect(x + 8, y + 3, 13, 8);
    ctx.fillStyle = 'rgba(190,255,210,.28)';
    ctx.fillRect(x + 10, y + 4, 6, 3);
  }

  function drawFountain(ctx, px, py) {
    ctx.fillStyle = 'rgba(0,0,0,.2)';
    ctx.fillRect(px + 4, py + 56, 56, 8);
    ctx.fillStyle = '#b8b2c9';
    ctx.fillRect(px + 2, py + 10, 60, 46);
    ctx.fillStyle = '#8f89a3';
    ctx.fillRect(px + 2, py + 50, 60, 6);
    ctx.fillStyle = '#3f8fc9';
    ctx.fillRect(px + 8, py + 16, 48, 34);
    ctx.fillStyle = 'rgba(180,230,255,.5)';
    ctx.fillRect(px + 14, py + 22, 14, 4);
    ctx.fillRect(px + 34, py + 34, 16, 4);
    ctx.fillStyle = '#cfc9dd';
    ctx.fillRect(px + 28, py + 8, 8, 34);
    ctx.fillStyle = '#e9f6ff';
    ctx.fillRect(px + 26, py + 4, 12, 6);
    ctx.fillRect(px + 18, py + 12, 4, 4);
    ctx.fillRect(px + 42, py + 12, 4, 4);
    ctx.fillRect(px + 30, py + 2, 4, 8);
  }

  function drawBuilding(ctx, b) {
    const st = STYLES[b.type] || STYLES.house;
    const px = b.x * TILE;
    const py = b.y * TILE;
    const w = b.w * TILE;
    const h = b.h * TILE;
    const isHouse = b.type === 'house';

    ctx.fillStyle = 'rgba(0,0,0,.24)';
    ctx.fillRect(px + 6, py + h - 5, w - 2, 9);

    // стены
    ctx.fillStyle = st.wall;
    ctx.fillRect(px + 3, py + 9, w - 6, h - 9);
    ctx.fillStyle = st.wall2;
    ctx.fillRect(px + w - 15, py + 9, 12, h - 9);
    ctx.fillStyle = 'rgba(0,0,0,.12)';
    ctx.fillRect(px + 3, py + h - 6, w - 6, 6);

    // крыша
    ctx.fillStyle = st.roof;
    ctx.fillRect(px + 1, py + 3, w - 2, 9);
    ctx.fillRect(px + 7, py, w - 14, 5);
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.fillRect(px + 7, py, w - 14, 2);
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.fillRect(px + 1, py + 10, w - 2, 2);

    if (isHouse) {
      ctx.fillStyle = '#5a3b28';
      ctx.fillRect(px + w / 2 - 6, py + h - 22, 12, 22);
      ctx.fillStyle = '#ffcc66';
      ctx.fillRect(px + w / 2 + 2, py + h - 12, 2, 2);
      ctx.fillStyle = '#ffe6a3';
      ctx.fillRect(px + 12, py + 18, 10, 10);
      ctx.fillStyle = '#6b4a30';
      ctx.fillRect(px + 16, py + 18, 2, 10);
      ctx.fillRect(px + 12, py + 22, 10, 2);
      ctx.fillStyle = '#6f4234';
      ctx.fillRect(px + w - 22, py - 2, 8, 10);
      return;
    }

    // окна
    const cols = Math.max(1, Math.floor((w - 22) / 16));
    const rows = Math.max(1, b.h - 1);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = px + 11 + c * 16 + Math.floor((w - 22 - cols * 16) / 2);
        const wy = py + 16 + r * 15;
        if (wy + 10 > py + h - 10) continue;
        const lit = hash(b.x * 7 + c, b.y * 5 + r + b.w) % 3 === 0;
        ctx.fillStyle = lit ? '#ffe6a3' : '#8fb7dd';
        ctx.fillRect(wx, wy, 10, 10);
        ctx.fillStyle = 'rgba(0,0,0,.18)';
        ctx.fillRect(wx + 4, wy, 2, 10);
        ctx.fillRect(wx, wy + 4, 10, 2);
      }
    }

    // витрина первого этажа
    const groundY = py + h - 20;
    ctx.fillStyle = 'rgba(15,25,45,.55)';
    ctx.fillRect(px + 8, groundY, w - 16, 16);
    ctx.fillStyle = '#ffe6a3';
    ctx.fillRect(px + 12, groundY + 3, Math.max(6, w - 44), 9);

    // дверь
    ctx.fillStyle = '#3b2c22';
    ctx.fillRect(px + w - 26, groundY, 14, 20);
    ctx.fillStyle = '#ffcc66';
    ctx.fillRect(px + w - 15, groundY + 10, 2, 2);

    // козырёк
    if (st.awning) {
      const stripes = Math.max(4, Math.floor((w - 12) / 8));
      for (let i = 0; i < stripes; i++) {
        ctx.fillStyle = st.awning[i % 2];
        ctx.fillRect(px + 6 + i * ((w - 12) / stripes), py + h - 26, (w - 12) / stripes + 0.5, 6);
      }
    }
    ctx.fillStyle = st.sign;
    ctx.fillRect(px + 8, py + 13, Math.min(34, w - 16), 5);
  }

  // ---------- Игровой движок ----------
  class PixelGame {
    constructor(canvas, stage, callbacks) {
      this.canvas = canvas;
      this.stage = stage;
      this.ctx = canvas.getContext('2d');
      this.cb = callbacks || {};
      this.city = null;
      this.self = null;
      this.ready = false;
      this.keys = new Set();
      this.dpad = { x: 0, y: 0 };
      this.pos = { x: 0, y: 0 };
      this.cam = { x: 0, y: 0 };
      this.autoTarget = null;
      this.path = null;
      this.pendingSecret = null;
      this.pendingBuilding = null;
      this.pendingHouse = null;
      this.nearEntranceKey = null;
      this.inputEnabled = true;
      this.facing = 'down';
      this.moving = false;
      this.walkPhase = 0;
      this.trail = [];
      this.trailTimer = 0;
      this.petPos = [];
      this.others = new Map();
      this.anim = 0;
      this.last = 0;
      this.lastTile = { x: -1, y: -1 };
      this.zoom = 1.4;
      this.dpr = 1;
      this.viewW = 1000;
      this.viewH = 600;
      this.staticCanvas = renderStatic();
      this.bindInput();
      this.resize();
      window.addEventListener('resize', () => this.resize());
    }

    resize() {
      const rect = this.stage.getBoundingClientRect();
      this.viewW = Math.max(320, rect.width);
      this.viewH = Math.max(240, rect.height);
      this.dpr = Math.min(2, window.devicePixelRatio || 1);
      this.canvas.width = Math.round(this.viewW * this.dpr);
      this.canvas.height = Math.round(this.viewH * this.dpr);
      this.zoom = clamp(this.viewW / 1000, 1.05, 2.4);
      this.clampCamera(true);
    }

    bindInput() {
      const directions = {
        ArrowUp: [0, -1], KeyW: [0, -1],
        ArrowDown: [0, 1], KeyS: [0, 1],
        ArrowLeft: [-1, 0], KeyA: [-1, 0],
        ArrowRight: [1, 0], KeyD: [1, 0]
      };
      this.directions = directions;

      document.addEventListener('keydown', (e) => {
        if (!this.inputEnabled) return;
        if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
        if (directions[e.code]) {
          e.preventDefault();
          this.keys.add(e.code);
          this.autoTarget = null;
          this.path = null;
          this.pendingSecret = null;
          this.pendingBuilding = null;
          this.pendingHouse = null;
        }
      });
      document.addEventListener('keyup', (e) => this.keys.delete(e.code));
      window.addEventListener('blur', () => { this.keys.clear(); this.dpad.x = 0; this.dpad.y = 0; });

      this.canvas.addEventListener('pointerdown', (e) => {
        if (!this.inputEnabled) return;
        if (e.button !== undefined && e.button !== 0) return;
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        this.handleClick(this.cam.x + sx / this.zoom, this.cam.y + sy / this.zoom);
      });
    }

    setInputEnabled(enabled) {
      this.inputEnabled = Boolean(enabled);
      if (!this.inputEnabled) {
        this.keys.clear();
        this.dpad.x = 0;
        this.dpad.y = 0;
        this.autoTarget = null;
        this.path = null;
        this.pendingSecret = null;
        this.pendingBuilding = null;
        this.pendingHouse = null;
      }
    }

    setDpad(x, y) {
      this.dpad.x = x;
      this.dpad.y = y;
      if (x || y) {
        this.autoTarget = null;
        this.path = null;
        this.pendingSecret = null;
        this.pendingBuilding = null;
        this.pendingHouse = null;
      }
    }

    // Поиск пути по клеткам (BFS) — чтобы обходить здания и деревья
    findPath(sx, sy, gx, gy) {
      if (sx === gx && sy === gy) return [];
      const total = COLS * ROWS;
      const prev = new Int32Array(total).fill(-1);
      const seen = new Uint8Array(total);
      const start = sy * COLS + sx;
      const goal = gy * COLS + gx;
      const queue = [start];
      seen[start] = 1;
      let head = 0;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      let found = false;
      while (head < queue.length) {
        const cur = queue[head++];
        if (cur === goal) { found = true; break; }
        const cx = cur % COLS;
        const cy = (cur - cx) / COLS;
        for (const [dx, dy] of dirs) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 1 || ny < 1 || nx >= COLS - 1 || ny >= ROWS - 1) continue;
          const nk = ny * COLS + nx;
          if (seen[nk]) continue;
          if (nk !== goal && BLOCKED.has(`${nx},${ny}`)) continue;
          seen[nk] = 1;
          prev[nk] = cur;
          queue.push(nk);
        }
      }
      if (!found) return null;
      const points = [];
      let cur = goal;
      while (cur !== start && cur !== -1) {
        const cx = cur % COLS;
        const cy = (cur - cx) / COLS;
        points.push({ x: (cx + 0.5) * TILE, y: (cy + 0.5) * TILE });
        cur = prev[cur];
      }
      points.reverse();
      return points;
    }

    setState(city, self) {
      const first = !this.ready || !this.self || this.self.id !== self.id;
      this.city = city;
      this.self = self;
      this.syncPlotBlocking();
      if (first) {
        this.pos.x = (self.x + 0.5) * TILE;
        this.pos.y = (self.y + 0.5) * TILE;
        if (!this.canWalk(this.pos.x, this.pos.y)) {
          const free = this.nearestFreeTile(self.x, self.y);
          if (free) {
            this.pos.x = (free.x + 0.5) * TILE;
            this.pos.y = (free.y + 0.5) * TILE;
            this.lastTile = { x: free.x, y: free.y };
          }
        }
        this.trail = [{ x: this.pos.x, y: this.pos.y }];
        this.petPos = (self.pets || []).map((_, i) => ({ x: this.pos.x - 20 * (i + 1), y: this.pos.y + 6 }));
        this.lastTile = this.grid;
        this.clampCamera(true);
        this.ready = true;
      }
    }

    nearestFreeTile(tx, ty) {
      for (let r = 0; r <= 8; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const nx = tx + dx;
            const ny = ty + dy;
            if (nx < 1 || ny < 1 || nx >= COLS - 1 || ny >= ROWS - 1) continue;
            if (!BLOCKED.has(`${nx},${ny}`)) return { x: nx, y: ny };
          }
        }
      }
      return null;
    }

    syncPlotBlocking() {
      if (!this.city) return;
      for (const plot of this.city.plots) {
        for (let x = plot.x; x <= plot.x + 1; x++) {
          for (let y = plot.y; y <= plot.y + 1; y++) BLOCKED.add(`${x},${y}`);
        }
      }
    }

    setPlayers(players) {
      const alive = new Set();
      for (const p of players || []) {
        if (this.self && p.id === this.self.id) continue;
        alive.add(p.id);
        const wx = (p.x + 0.5) * TILE;
        const wy = (p.y + 0.5) * TILE;
        const cur = this.others.get(p.id);
        if (cur) {
          cur.data = p;
          cur.tx = wx;
          cur.ty = wy;
        } else {
          this.others.set(p.id, { data: p, x: wx, y: wy, tx: wx, ty: wy, facing: 'down', moving: false, walkPhase: 0 });
        }
      }
      for (const id of [...this.others.keys()]) {
        if (!alive.has(id)) this.others.delete(id);
      }
    }

    get grid() {
      return {
        x: clamp(Math.floor(this.pos.x / TILE), 0, COLS - 1),
        y: clamp(Math.floor(this.pos.y / TILE), 0, ROWS - 1)
      };
    }

    canWalk(px, py) {
      const hw = 7;
      const hh = 5;
      if (px < hw + 4 || py < hh + 4 || px > WORLD_W - hw - 4 || py > WORLD_H - hh - 4) return false;
      const pts = [[px - hw, py - hh], [px + hw, py - hh], [px - hw, py + hh], [px + hw, py + hh]];
      for (const [qx, qy] of pts) {
        const tx = Math.floor(qx / TILE);
        const ty = Math.floor(qy / TILE);
        if (BLOCKED.has(`${tx},${ty}`)) return false;
      }
      return true;
    }

    tryMove(dx, dy) {
      let moved = false;
      if (dx !== 0) {
        const nx = this.pos.x + dx;
        if (this.canWalk(nx, this.pos.y)) { this.pos.x = nx; moved = true; }
      }
      if (dy !== 0) {
        const ny = this.pos.y + dy;
        if (this.canWalk(this.pos.x, ny)) { this.pos.y = ny; moved = true; }
      }
      return moved;
    }

    handleClick(wx, wy) {
      if (!this.city || !this.self || !this.inputEnabled) return;
      const tx = Math.floor(wx / TILE);
      const ty = Math.floor(wy / TILE);

      const g = this.grid;
      const secret = this.city.secrets.find((s) => !s.claimed && Math.abs(s.x - tx) <= 1 && Math.abs(s.y - ty) <= 1);
      if (secret) {
        const sx = (secret.x + 0.5) * TILE;
        const sy = (secret.y + 0.5) * TILE;
        if (Math.hypot(this.pos.x - sx, this.pos.y - sy) <= 56) {
          this.cb.onSecret?.(secret.id);
        } else {
          const path = this.findPath(g.x, g.y, secret.x, secret.y);
          this.path = path && path.length ? path : null;
          this.autoTarget = this.path ? null : { x: sx, y: sy };
          this.pendingSecret = secret.id;
          this.pendingBuilding = null;
          this.pendingHouse = null;
        }
        return;
      }

      // клик по зданию — идём к двери и входим
      const building = (this.city.buildings || []).find((b) => tx >= b.x && tx < b.x + b.w && ty >= b.y && ty < b.y + b.h);
      if (building) {
        if (distToBuilding(building, g.x, g.y) <= 1) {
          this.autoTarget = null;
          this.path = null;
          this.cb.onEnterBuilding?.(building.id);
        } else {
          const doorX = (building.x + building.w / 2) * TILE;
          const doorY = (building.y + building.h) * TILE + TILE / 2;
          const doorTx = clamp(Math.floor(doorX / TILE), 0, COLS - 1);
          const doorTy = clamp(building.y + building.h, 0, ROWS - 1);
          const path = this.findPath(g.x, g.y, doorTx, doorTy);
          if (path) {
            this.path = path.concat([{ x: doorX, y: doorY }]);
            this.autoTarget = null;
          } else {
            this.path = null;
            this.autoTarget = { x: doorX, y: doorY };
          }
          this.pendingBuilding = building.id;
          this.pendingSecret = null;
          this.pendingHouse = null;
        }
        return;
      }

      // клик по дому игрока — идём к двери и входим (свой дом или в гости)
      const plotIdx = (this.city.plots || []).findIndex((p) => tx >= p.x && tx <= p.x + 1 && ty >= p.y && ty <= p.y + 1);
      if (plotIdx >= 0) {
        const p = this.city.plots[plotIdx];
        if (distToBuilding({ x: p.x, y: p.y, w: 2, h: 2 }, g.x, g.y) <= 1) {
          this.autoTarget = null;
          this.path = null;
          this.cb.onEnterHouse?.(plotIdx);
        } else {
          const doorX = (p.x + 1) * TILE;
          const doorY = (p.y + 2) * TILE + TILE / 2;
          const doorTx = clamp(p.x + 1, 0, COLS - 1);
          const doorTy = clamp(p.y + 2, 0, ROWS - 1);
          const path = this.findPath(g.x, g.y, doorTx, doorTy);
          if (path) {
            this.path = path.concat([{ x: doorX, y: doorY }]);
            this.autoTarget = null;
          } else {
            this.path = null;
            this.autoTarget = { x: doorX, y: doorY };
          }
          this.pendingHouse = plotIdx;
          this.pendingBuilding = null;
          this.pendingSecret = null;
        }
        return;
      }

      this.autoTarget = { x: clamp(wx, TILE, WORLD_W - TILE), y: clamp(wy, TILE, WORLD_H - TILE) };
      this.path = null;
      this.pendingSecret = null;
      this.pendingBuilding = null;
      this.pendingHouse = null;
    }

    updateFacing(dx, dy) {
      if (Math.abs(dx) > Math.abs(dy) * 1.1) this.facing = dx > 0 ? 'right' : 'left';
      else if (Math.abs(dy) > 0.001) this.facing = dy > 0 ? 'down' : 'up';
    }

    update(dt) {
      if (!this.ready) return;
      this.anim += dt;

      const beforeX = this.pos.x;
      const beforeY = this.pos.y;

      if (this.inputEnabled) {
        let dx = 0;
        let dy = 0;
        for (const code of this.keys) {
          const dir = this.directions[code];
          if (dir) { dx += dir[0]; dy += dir[1]; }
        }
        dx += this.dpad.x;
        dy += this.dpad.y;

        if (dx || dy) {
          this.autoTarget = null;
          this.path = null;
          this.pendingSecret = null;
          this.pendingBuilding = null;
          this.pendingHouse = null;
          this.updateFacing(dx, dy);
          const len = Math.hypot(dx, dy) || 1;
          this.tryMove(dx / len * SPEED * dt, dy / len * SPEED * dt);
        } else if (this.path && this.path.length) {
          const pt = this.path[0];
          const ddx = pt.x - this.pos.x;
          const ddy = pt.y - this.pos.y;
          const dist = Math.hypot(ddx, ddy);
          if (dist < 6) {
            this.path.shift();
            if (!this.path.length) this.path = null;
          } else {
            this.updateFacing(ddx, ddy);
            const step = Math.min(dist, SPEED * dt);
            const moved = this.tryMove(ddx / dist * step, ddy / dist * step);
            if (!moved) {
              this.path = null;
              this.autoTarget = null;
              this.pendingBuilding = null;
              this.pendingHouse = null;
            }
          }
        } else if (this.autoTarget) {
          const tx = this.autoTarget.x;
          const ty = this.autoTarget.y;
          const ddx = tx - this.pos.x;
          const ddy = ty - this.pos.y;
          const dist = Math.hypot(ddx, ddy);
          if (dist < 5) {
            this.autoTarget = null;
          } else {
            this.updateFacing(ddx, ddy);
            const step = Math.min(dist, SPEED * dt);
            const moved = this.tryMove(ddx / dist * step, ddy / dist * step);
            if (!moved) {
              this.autoTarget = null;
              this.pendingBuilding = null;
              this.pendingHouse = null;
            }
          }
        }
      }

      this.moving = Math.hypot(this.pos.x - beforeX, this.pos.y - beforeY) > 0.35;
      if (this.moving) this.walkPhase += dt;

      // автоподбор секрета, к которому шли
      if (this.pendingSecret) {
        const secret = this.city.secrets.find((s) => s.id === this.pendingSecret);
        if (!secret) {
          this.pendingSecret = null;
        } else {
          const sx = (secret.x + 0.5) * TILE;
          const sy = (secret.y + 0.5) * TILE;
          if (Math.hypot(this.pos.x - sx, this.pos.y - sy) <= 52) {
            const id = this.pendingSecret;
            this.pendingSecret = null;
            this.autoTarget = null;
            this.cb.onSecret?.(id);
          }
        }
      }

      const tile = this.grid;

      // вход в здание, к которому шли
      if (this.pendingBuilding) {
        const b = (this.city.buildings || []).find((x) => x.id === this.pendingBuilding);
        if (!b) {
          this.pendingBuilding = null;
        } else if (distToBuilding(b, tile.x, tile.y) <= 1) {
          const id = this.pendingBuilding;
          this.pendingBuilding = null;
          this.autoTarget = null;
          this.path = null;
          this.cb.onEnterBuilding?.(id);
        }
      }

      // вход в дом, к которому шли
      if (this.pendingHouse !== null) {
        const p = (this.city.plots || [])[this.pendingHouse];
        if (!p) {
          this.pendingHouse = null;
        } else if (distToBuilding({ x: p.x, y: p.y, w: 2, h: 2 }, tile.x, tile.y) <= 1) {
          const idx = this.pendingHouse;
          this.pendingHouse = null;
          this.autoTarget = null;
          this.path = null;
          this.cb.onEnterHouse?.(idx);
        }
      }

      // ближайший вход (здание или дом): показываем кнопку «Войти»
      let near = null;
      let best = 99;
      for (const b of this.city.buildings || []) {
        const d = distToBuilding(b, tile.x, tile.y);
        if (d <= 1 && d < best) {
          best = d;
          near = { kind: 'building', key: `b:${b.id}`, id: b.id, name: b.name };
        }
      }
      const plots = this.city.plots || [];
      for (let i = 0; i < plots.length; i++) {
        const p = plots[i];
        const d = distToBuilding({ x: p.x, y: p.y, w: 2, h: 2 }, tile.x, tile.y);
        if (d <= 1 && d < best) {
          best = d;
          const isOwn = this.self && this.self.plot === i;
          const owner = (this.city.residents || []).find((r) => r.plot === i && (!this.self || r.id !== this.self.id));
          near = {
            kind: 'house',
            key: `h:${i}`,
            plot: i,
            own: isOwn,
            name: isOwn ? 'Мой дом' : `Дом: ${owner ? owner.name : 'сосед'}`
          };
        }
      }
      const nearKey = near ? near.key : null;
      if (nearKey !== this.nearEntranceKey) {
        this.nearEntranceKey = nearKey;
        this.cb.onNearEntrance?.(near);
      }

      // след для питомцев
      this.trailTimer += dt;
      if (this.trailTimer >= 0.05) {
        this.trailTimer = 0;
        const head = this.trail[0];
        if (!head || Math.hypot(head.x - this.pos.x, head.y - this.pos.y) > 3) {
          this.trail.unshift({ x: this.pos.x, y: this.pos.y });
          if (this.trail.length > 90) this.trail.pop();
        }
      }

      // питомцы плавно тянутся к точкам следа
      const pets = this.self.pets || [];
      while (this.petPos.length < pets.length) {
        this.petPos.push({ x: this.pos.x, y: this.pos.y });
      }
      this.petPos.length = pets.length;
      for (let i = 0; i < pets.length; i++) {
        const idx = Math.min((i + 1) * 7, this.trail.length - 1);
        const pt = this.trail[idx] || this.pos;
        const k = 1 - Math.exp(-9 * dt);
        this.petPos[i].x += (pt.x - this.petPos[i].x) * k;
        this.petPos[i].y += (pt.y - 4 - this.petPos[i].y) * k;
      }

      // интерполяция других игроков
      const ko = 1 - Math.exp(-10 * dt);
      for (const o of this.others.values()) {
        const px0 = o.x;
        const py0 = o.y;
        o.x += (o.tx - o.x) * ko;
        o.y += (o.ty - o.y) * ko;
        const ddx = o.x - px0;
        const ddy = o.y - py0;
        o.moving = Math.hypot(ddx, ddy) > 0.08;
        if (o.moving) {
          o.walkPhase += dt;
          if (Math.abs(ddx) > Math.abs(ddy) * 1.1) o.facing = ddx > 0 ? 'right' : 'left';
          else if (Math.abs(ddy) > 0.001) o.facing = ddy > 0 ? 'down' : 'up';
        }
      }

      this.clampCamera(false, dt);

      if (tile.x !== this.lastTile.x || tile.y !== this.lastTile.y) {
        this.lastTile = tile;
        this.cb.onMove?.(tile.x, tile.y);
      }
      this.cb.onCoords?.(tile.x, tile.y);
    }

    clampCamera(instant, dt) {
      const vw = this.viewW / this.zoom;
      const vh = this.viewH / this.zoom;
      let tx;
      let ty;
      if (vw >= WORLD_W) tx = (WORLD_W - vw) / 2;
      else tx = clamp(this.pos.x - vw / 2, 0, WORLD_W - vw);
      if (vh >= WORLD_H) ty = (WORLD_H - vh) / 2;
      else ty = clamp(this.pos.y - vh * 0.56, -64 / this.zoom, WORLD_H - vh);
      if (instant) {
        this.cam.x = tx;
        this.cam.y = ty;
      } else {
        const k = 1 - Math.exp(-9 * (dt || 0.016));
        this.cam.x += (tx - this.cam.x) * k;
        this.cam.y += (ty - this.cam.y) * k;
      }
    }

    start() {
      const loop = (timestamp) => {
        const dt = Math.min(0.05, (timestamp - (this.last || timestamp)) / 1000);
        this.last = timestamp;
        this.update(dt);
        this.draw();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    draw() {
      const ctx = this.ctx;
      if (!ctx) return;
      const z = this.zoom * this.dpr;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0d1424';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(z, 0, 0, z, -this.cam.x * z, -this.cam.y * z);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.staticCanvas, 0, 0);

      if (!this.ready) return;
      const vw = this.viewW / this.zoom;
      const vh = this.viewH / this.zoom;
      const left = this.cam.x - 80;
      const right = this.cam.x + vw + 80;
      const top = this.cam.y - 100;
      const bottom = this.cam.y + vh + 100;
      const visible = (x, y, m) => x >= left - m && x <= right + m && y >= top - m && y <= bottom + m;

      // вода: блики
      for (const key of WATER) {
        const [x, y] = key.split(',').map(Number);
        const px = x * TILE;
        const py = y * TILE;
        if (!visible(px, py, 40)) continue;
        const wave = (Math.floor(this.anim * 2) + x + y) % 4;
        ctx.fillStyle = 'rgba(190,235,255,.4)';
        ctx.fillRect(px + 5 + wave * 5, py + 12, 10, 3);
        ctx.fillRect(px + 15 - wave * 3, py + 23, 8, 3);
      }

      // секреты
      for (const s of this.city.secrets) {
        const cx = (s.x + 0.5) * TILE;
        const cy = (s.y + 0.5) * TILE;
        if (!visible(cx, cy, 40)) continue;
        if (s.claimed) {
          ctx.fillStyle = 'rgba(255,146,179,.35)';
          ctx.fillRect(cx - 12, cy - 12, 24, 24);
          ctx.fillStyle = 'rgba(255,146,179,.8)';
          ctx.fillRect(cx - 2, cy - 7, 4, 14);
          ctx.fillRect(cx - 7, cy - 2, 14, 4);
        } else {
          const pulse = 0.55 + 0.45 * Math.sin(this.anim * 3.2 + s.x);
          ctx.save();
          ctx.globalAlpha = 0.22 * pulse;
          ctx.fillStyle = '#ff92b3';
          ctx.fillRect(cx - 16, cy - 16, 32, 32);
          ctx.globalAlpha = pulse;
          ctx.fillStyle = '#ff92b3';
          ctx.fillRect(cx - 3, cy - 9, 6, 18);
          ctx.fillRect(cx - 9, cy - 3, 18, 6);
          ctx.fillStyle = '#fff0f6';
          ctx.fillRect(cx - 2, cy - 5, 4, 10);
          ctx.fillRect(cx - 5, cy - 2, 10, 4);
          ctx.restore();
        }
      }

      // дома жителей (на один участок — один дом; свой дом в приоритете)
      const plotOwners = new Map();
      for (const resident of this.city.residents || []) {
        const cur = plotOwners.get(resident.plot);
        const isSelf = this.self && resident.id === this.self.id;
        const curSelf = cur && this.self && cur.id === this.self.id;
        if (!cur || isSelf || (!curSelf && (resident.level || 1) > (cur.level || 1))) {
          plotOwners.set(resident.plot, resident);
        }
      }
      for (const [plotIndex, resident] of plotOwners) {
        const plot = this.city.plots[plotIndex];
        if (!plot) continue;
        const px = plot.x * TILE;
        const py = plot.y * TILE;
        if (!visible(px + 32, py + 32, 120)) continue;
        this.drawHouse(ctx, px, py, resident.level || 1, resident.id === this.self.id);
      }

      // актёры (игроки и питомцы) — сортировка по y
      const actors = [];
      for (const o of this.others.values()) {
        if (!visible(o.x, o.y, 60)) continue;
        actors.push({ y: o.y, kind: 'other', o });
      }
      actors.push({ y: this.pos.y, kind: 'self' });
      actors.sort((a, b) => a.y - b.y);

      for (const actor of actors) {
        if (actor.kind === 'self') this.drawSelf(ctx);
        else this.drawOther(ctx, actor.o);
      }
    }

    drawHouse(ctx, px, py, level, isOwn) {
      const w = 64;
      const x = px;
      const y = py;
      if (isOwn) {
        const glow = 0.22 + 0.08 * Math.sin(this.anim * 2.5);
        ctx.fillStyle = `rgba(255,204,102,${glow})`;
        ctx.fillRect(x - 6, y - 6, w + 12, w + 12);
      }
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.fillRect(x + 4, y + 56, w - 6, 8);

      // стены
      ctx.fillStyle = ['#c99a67', '#d8ab77', '#e3bd8b', '#f0d0a4'][Math.min(3, level - 1)];
      ctx.fillRect(x + 8, y + 26, w - 16, 32);
      ctx.fillStyle = 'rgba(0,0,0,.14)';
      ctx.fillRect(x + 8, y + 52, w - 16, 6);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.fillRect(x + 8, y + 26, w - 16, 3);

      // крыша
      ctx.fillStyle = ['#8f4a3f', '#a4503f', '#b9543c', '#c95e40'][Math.min(3, level - 1)];
      ctx.fillRect(x + 4, y + 18, w - 8, 10);
      ctx.fillRect(x + 12, y + 11, w - 24, 8);
      if (level >= 3) ctx.fillRect(x + 22, y + 5, w - 44, 7);

      // труба
      if (level >= 2) {
        ctx.fillStyle = '#6f4234';
        ctx.fillRect(x + 44, y + 3, 9, 14);
        ctx.fillStyle = '#8f5a46';
        ctx.fillRect(x + 42, y + 1, 13, 4);
        if (level === 4) {
          ctx.fillStyle = '#ffd166';
          ctx.fillRect(x + 46, y, 5, 3);
        }
      }

      // окна
      ctx.fillStyle = '#ffe6a3';
      ctx.fillRect(x + 14, y + 32, 11, 11);
      ctx.fillRect(x + 40, y + 32, 11, 11);
      if (level >= 3) ctx.fillRect(x + 26, y + 20, 12, 7);
      ctx.fillStyle = '#6b4a30';
      ctx.fillRect(x + 19, y + 32, 2, 11);
      ctx.fillRect(x + 14, y + 37, 11, 2);
      ctx.fillRect(x + 45, y + 32, 2, 11);
      ctx.fillRect(x + 40, y + 37, 11, 2);

      // дверь
      ctx.fillStyle = '#5a3b28';
      ctx.fillRect(x + 26, y + 43, 12, 15);
      ctx.fillStyle = '#ffcc66';
      ctx.fillRect(x + 34, y + 51, 2, 2);

      // уровень 4: башенка и кусты
      if (level >= 4) {
        ctx.fillStyle = '#e3bd8b';
        ctx.fillRect(x + 4, y + 22, 10, 26);
        ctx.fillStyle = '#c95e40';
        ctx.fillRect(x + 2, y + 16, 14, 7);
        ctx.fillRect(x + 5, y + 11, 8, 6);
        ctx.fillStyle = '#7ee29a';
        ctx.fillRect(x + 2, y + 50, 6, 8);
        ctx.fillRect(x + 56, y + 50, 6, 8);
      }

      if (isOwn) {
        ctx.font = 'bold 11px monospace';
        ctx.textAlign = 'center';
        const label = '▼ ВАШ ДОМ';
        const tw = ctx.measureText(label).width + 12;
        ctx.fillStyle = 'rgba(11,17,30,.85)';
        ctx.fillRect(x + w / 2 - tw / 2, y - 20, tw, 15);
        ctx.fillStyle = '#ffcc66';
        ctx.fillText(label, x + w / 2, y - 9);
        ctx.textAlign = 'left';
      }
    }

    drawCharacter(ctx, cx, cy, shirt, facing, moving, walkPhase) {
      const base = facing === 'right' || facing === 'left' ? 'left' : (facing === 'up' ? 'up' : 'down');
      const legsKind = base === 'left' ? 'side' : 'front';
      const frame = moving ? (Math.floor((walkPhase || 0) * 9) % 2 === 0 ? 'a' : 'b') : 'idle';
      const pattern = CHAR_TOP[base].concat(CHAR_LEGS[legsKind][frame]);
      const w = 14 * CHAR_SCALE;
      const h = pattern.length * CHAR_SCALE;
      const px = Math.round(cx) - w / 2;
      const py = Math.round(cy) - h;
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      ctx.fillRect(px + 4, Math.round(cy) - 4, w - 8, 6);
      drawPattern(ctx, pattern, playerPalette(shirt), px, py, CHAR_SCALE, facing === 'right');
      return py;
    }

    drawSelf(ctx) {
      const shirt = SHIRTS[hashStr(this.self.id) % SHIRTS.length];
      const topY = this.drawCharacter(ctx, this.pos.x, this.pos.y, shirt, this.facing, this.moving, this.walkPhase);

      const pets = this.self.pets || [];
      for (let i = 0; i < pets.length; i++) {
        const p = this.petPos[i];
        if (!p) continue;
        this.drawPet(ctx, pets[i].type, p.x, p.y, i);
      }
      this.drawNameTag(ctx, this.pos.x, topY - 4, this.self.name, '#ffcc66');
    }

    drawOther(ctx, o) {
      const p = o.data;
      const shirt = SHIRTS[hashStr(p.id) % SHIRTS.length];
      const topY = this.drawCharacter(ctx, o.x, o.y, shirt, o.facing || 'down', o.moving, o.walkPhase || 0);

      (p.pets || []).forEach((type, i) => {
        const bobP = Math.round(Math.sin(this.anim * 6 + i * 1.7) * 1.5);
        this.drawPet(ctx, type, o.x - 18 * (i + 1), o.y + 6 + bobP, i);
      });
      this.drawNameTag(ctx, o.x, topY - 4, p.name, '#7ec8ff');
    }

    drawPet(ctx, type, x, y, i) {
      const bob = Math.round(Math.sin(this.anim * 6 + i) * 1);
      const px = Math.round(x) - 10;
      const py = Math.round(y) - 14 + bob;
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.fillRect(px + 4, py + 20, 13, 4);
      drawPattern(ctx, SPRITES[type] || SPRITES.cat, PET_COLORS[type] || PET_COLORS.cat, px, py, 2.5);
    }

    drawNameTag(ctx, cx, y, name, color) {
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      const text = String(name || 'Житель').slice(0, 16);
      const width = ctx.measureText(text).width + 12;
      ctx.fillStyle = 'rgba(11,17,30,.85)';
      ctx.fillRect(cx - width / 2, y - 15, width, 15);
      ctx.fillStyle = color || '#e9efff';
      ctx.fillText(text, cx, y - 4);
      ctx.textAlign = 'left';
    }
  }

  // ---------- Пиксельная комната дома игрока (для модалки интерьера) ----------
  const HOUSE_THEMES = {
    1: {
      wall: '#8a5a3a', wallDark: '#6f452b', wallLight: '#9c6a47',
      floor: '#7a4f33', floorLine: '#643f28', trim: '#5a3b28',
      rugA: '#b5462f', rugB: '#e3b25c', blanket: '#b5462f', blanket2: '#e3b25c', bed: '#6b4a30'
    },
    2: {
      wall: '#dcb98a', wallDark: '#c49f70', wallLight: '#ecd0a6',
      floor: '#a06b42', floorLine: '#855634', trim: '#6b4a30',
      rugA: '#3fa0a8', rugB: '#e9fffb', blanket: '#3fa0a8', blanket2: '#e9fffb', bed: '#7a563a'
    },
    3: {
      wall: '#e8d6b4', wallDark: '#d0bb95', wallLight: '#f5e8cd',
      floor: '#b07a4a', floorLine: '#97653a', trim: '#7a5a3f',
      rugA: '#7f6bd6', rugB: '#f3ecff', blanket: '#4a7fd6', blanket2: '#bcdcff', bed: '#8a6444'
    },
    4: {
      wall: '#5e4a7a', wallDark: '#4a3963', wallLight: '#705a92',
      floor: '#6b4a3a', floorLine: '#573a2e', trim: '#ffcc66',
      rugA: '#a8324a', rugB: '#ffd166', blanket: '#8a3a5a', blanket2: '#ffd166', bed: '#c9a24a'
    }
  };

  function drawRoomWindow(ctx, x, y, w, h, th, t, level) {
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    r(x - 3, y - 3, w + 6, h + 6, th.trim);
    r(x, y, w, h, '#5aa7e0');
    r(x, y, w, 12, '#7ec8ff');
    const cloud = ((Math.floor(t * 2) % (w - 8)) + (w - 8)) % (w - 8);
    r(x + cloud, y + 12, 12, 3, 'rgba(255,255,255,.85)');
    r(x + ((cloud + 18) % (w - 12)), y + 18, 9, 3, 'rgba(255,255,255,.7)');
    r(x + 32, y + 5, 6, 6, '#ffe08a');
    r(x, y + h - 10, w, 10, '#3f6f55');
    r(x + 7, y + h - 14, 10, 6, '#2f5a45');
    r(x + 26, y + h - 17, 13, 9, '#356350');
    r(x + Math.floor(w / 2) - 1, y, 2, h, th.trim);
    r(x, y + Math.floor(h / 2) - 1, w, 2, th.trim);
    r(x - 5, y + h + 3, w + 10, 4, th.trim);
    r(x - 5, y + h + 3, w + 10, 1, 'rgba(255,255,255,.25)');
    if (level >= 2) {
      r(x + 6, y + h - 2, 8, 5, '#c96a4a');
      r(x + 8, y + h - 8, 2, 6, '#3f8f52');
      r(x + 6, y + h - 10, 5, 4, level >= 4 ? '#ff92b3' : '#ffcc66');
    }
  }

  function drawRoomFire(ctx, cx, baseY, t) {
    const f = ((Math.floor(t * 9) % 3) + 3) % 3;
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    r(cx - 9, baseY - 4, 18, 4, '#5a3b28');
    r(cx - 7, baseY - 6, 14, 3, '#6f4a30');
    const shapes = [
      [[-6, -14, 12, 10], [-3, -20, 6, 8], [-8, -10, 16, 8]],
      [[-5, -16, 10, 12], [-8, -12, 6, 10], [2, -22, 6, 10]],
      [[-7, -12, 14, 8], [-2, -18, 6, 8], [3, -14, 5, 8]]
    ];
    const sh = shapes[f];
    ctx.fillStyle = '#ff6b3a';
    sh.forEach(([dx, dy, w, h]) => ctx.fillRect(cx + dx, baseY + dy, w, h));
    ctx.fillStyle = '#ffb347';
    sh.forEach(([dx, dy, w, h]) => ctx.fillRect(cx + dx + 2, baseY + dy + 3, Math.max(2, w - 4), Math.max(2, h - 3)));
    ctx.fillStyle = '#ffe08a';
    ctx.fillRect(cx - 2, baseY - 8, 4, 5);
  }

  function drawRoomStove(ctx, x, y, t) {
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    r(x + 14, y - 18, 12, 26, '#9aa3b5');
    r(x + 12, y - 20, 16, 4, '#7d8699');
    r(x, y + 8, 40, 48, '#c9cfdb');
    r(x, y + 8, 40, 5, '#e6ebf3');
    r(x + 30, y + 13, 10, 43, '#aab2c2');
    r(x, y + 50, 40, 6, '#7d8699');
    r(x + 6, y + 16, 24, 26, '#241a1e');
    drawRoomFire(ctx, x + 18, y + 40, t);
    r(x + 32, y + 24, 4, 4, '#ffcc66');
    ctx.save();
    ctx.globalAlpha = 0.10 + 0.04 * Math.sin(t * 6);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(x - 16, y + 12, 72, 56);
    ctx.restore();
  }

  function drawRoomFireplace(ctx, x, y, th, t, level) {
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    const w = 50;
    const h = 70;
    r(x + 12, y - 14, 26, 18, '#7a4a3a');
    r(x + 12, y - 14, 26, 3, '#8f5a46');
    r(x, y, w, h, '#8a4a3a');
    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 5; col++) {
        const bx = x + col * 12 - (row % 2) * 6;
        const by = y + 8 + row * 8;
        ctx.fillStyle = (row + col) % 2 ? '#8a4a3a' : '#7c4033';
        ctx.fillRect(Math.max(x, bx), by, Math.min(11, x + w - Math.max(x, bx)), 7);
      }
    }
    r(x - 4, y, w + 8, 6, '#5a3b28');
    r(x - 4, y, w + 8, 2, '#7a563a');
    r(x + 12, y + 28, 26, 38, '#241a1e');
    r(x + 12, y + 28, 26, 3, '#3a2a2e');
    drawRoomFire(ctx, x + 25, y + 66, t);
    if (level >= 3) {
      r(x + 6, y - 12, 10, 12, '#5a3b28');
      r(x + 8, y - 10, 6, 6, '#f3ead8');
    }
    if (level >= 4) {
      r(x + 34, y - 10, 8, 10, '#ffd166');
      r(x + 36, y - 16, 4, 6, '#7ee29a');
    }
    ctx.save();
    ctx.globalAlpha = 0.12 + 0.05 * Math.sin(t * 7);
    ctx.fillStyle = '#ff9f43';
    ctx.fillRect(x - 20, y + 12, w + 40, h - 8);
    ctx.restore();
  }

  function drawRoomStairs(ctx, x, yBase, th) {
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    const steps = 7;
    for (let i = 0; i < steps; i++) {
      const sx = x + i * 4;
      const sy = yBase - (i + 1) * 8;
      const w = 36 - i * 4;
      r(sx, sy, w, 8, i % 2 ? '#8a6444' : '#7a563a');
      r(sx, sy, w, 2, '#a87b55');
      r(sx, sy + 6, w, 2, 'rgba(0,0,0,.22)');
    }
    for (let i = 0; i < steps; i++) {
      const px = x + i * 4 + 2;
      const py = yBase - (i + 1) * 8 - 12;
      r(px, py, 2, 12, th.trim);
      r(px, py, 6, 2, th.trim);
    }
  }

  function drawRoomBed(ctx, x, y, th, level) {
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    const w = level >= 3 ? 76 : 66;
    const headH = level >= 4 ? 34 : level === 3 ? 28 : level === 2 ? 22 : 16;
    r(x + 4, y + 40, w - 2, 5, 'rgba(0,0,0,.25)');
    r(x, y + 12 - headH, 8, headH + 8, th.bed);
    r(x + 1, y + 13 - headH, 6, 2, 'rgba(255,255,255,.18)');
    if (level >= 4) {
      r(x + w - 6, y + 6 - headH, 5, headH + 22, th.trim);
      r(x, y + 4 - headH, w, 6, '#8a3a5a');
      r(x, y + 10 - headH, w, 2, th.trim);
    }
    r(x + 4, y + 26, w - 8, 10, th.bed);
    r(x + 4, y + 26, w - 8, 2, 'rgba(255,255,255,.16)');
    r(x + 6, y + 14, w - 12, 14, '#f3ead8');
    r(x + 8, y + 10, 16, 8, '#ffffff');
    r(x + 9, y + 11, 14, 2, '#e3dccb');
    if (level >= 3) r(x + 26, y + 10, 14, 8, '#ffffff');
    const bx = level >= 3 ? x + 34 : x + 24;
    r(bx, y + 14, x + w - 6 - bx, 16, th.blanket);
    r(bx, y + 14, x + w - 6 - bx, 3, th.blanket2);
    r(bx, y + 26, x + w - 6 - bx, 2, 'rgba(0,0,0,.2)');
    r(x + 6, y + 36, 4, 6, th.bed);
    r(x + w - 10, y + 36, 4, 6, th.bed);
  }

  function drawRoomTable(ctx, x, y, th, level, t) {
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    r(x, y, 42, 6, th.bed);
    r(x, y, 42, 2, 'rgba(255,255,255,.18)');
    if (level >= 2) r(x + 8, y + 2, 26, 5, level >= 4 ? '#ffd166' : '#f3ead8');
    r(x + 4, y + 6, 4, 16, th.bed);
    r(x + 34, y + 6, 4, 16, th.bed);
    r(x + 4, y + 20, 34, 2, 'rgba(0,0,0,.2)');
    if (level <= 2) {
      r(x + 18, y - 10, 6, 10, '#3b4a6b');
      r(x + 14, y - 18, 14, 8, '#ffcc66');
      r(x + 16, y - 16, 10, 4, '#fff3c4');
      ctx.save();
      ctx.globalAlpha = 0.18 + 0.05 * Math.sin(t * 5);
      ctx.fillStyle = '#ffe6a3';
      ctx.fillRect(x + 6, y - 24, 30, 22);
      ctx.restore();
    } else {
      r(x + 18, y - 8, 8, 8, '#c96a4a');
      r(x + 21, y - 16, 2, 8, '#3f8f52');
      r(x + 16, y - 14, 5, 5, level >= 4 ? '#ff92b3' : '#ffcc66');
      r(x + 24, y - 17, 5, 5, level >= 4 ? '#c9a2ff' : '#ff8fa3');
    }
  }

  function drawRoomPicture(ctx, x, y, w, h, frame, inner) {
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    r(x, y, w, h, frame);
    r(x + 3, y + 3, w - 6, h - 6, inner);
    r(x + 5, y + h - 9, w - 10, 4, 'rgba(0,0,0,.25)');
    r(x + w - 10, y + 5, 4, 4, 'rgba(255,255,255,.45)');
  }

  function drawRoomTrophies(ctx, x, y) {
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    r(x, y + 20, 36, 3, '#6b4a30');
    r(x, y + 23, 4, 4, '#5a3b28');
    r(x + 32, y + 23, 4, 4, '#5a3b28');
    r(x + 4, y + 8, 9, 12, '#ffd166');
    r(x + 6, y + 4, 5, 4, '#ffd166');
    r(x + 2, y + 11, 2, 5, '#ffd166');
    r(x + 13, y + 11, 2, 5, '#ffd166');
    r(x + 5, y + 19, 7, 2, '#c9a24a');
    r(x + 20, y + 10, 9, 10, '#c9cfdb');
    r(x + 22, y + 6, 5, 4, '#c9cfdb');
    r(x + 21, y + 19, 7, 2, '#9aa3b5');
    r(x + 31, y + 12, 3, 8, '#ffd166');
    r(x + 29, y + 14, 7, 3, '#ffd166');
  }

  function drawRoomChandelier(ctx, cx, y, t) {
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    r(cx - 1, y, 2, 10, '#c9a24a');
    r(cx - 14, y + 10, 28, 4, '#ffd166');
    r(cx - 10, y + 14, 20, 3, '#c9a24a');
    [-12, -4, 4, 12].forEach((dx, i) => {
      r(cx + dx - 1, y + 6, 3, 5, '#f3ead8');
      const flick = (Math.floor(t * 7) + i) % 2;
      r(cx + dx, y + 3 + flick, 2, 3, '#ffe08a');
    });
    r(cx - 16, y + 14, 3, 5, '#ffe08a');
    r(cx + 13, y + 14, 3, 5, '#ffe08a');
    r(cx - 2, y + 17, 4, 5, '#ffe08a');
    ctx.save();
    ctx.globalAlpha = 0.12 + 0.04 * Math.sin(t * 4);
    ctx.fillStyle = '#ffe6a3';
    ctx.fillRect(cx - 34, y + 4, 68, 46);
    ctx.restore();
  }

  function drawRoomBowl(ctx, x, y, th) {
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    r(x, y + 4, 16, 6, th.rugA);
    r(x + 1, y + 3, 14, 2, th.trim);
    r(x + 3, y + 6, 10, 2, th.rugB);
    r(x + 6, y, 4, 3, '#f3ead8');
  }

  function renderHouseRoom(canvas, opts) {
    const o = opts || {};
    const level = Math.max(1, Math.min(4, o.level || 1));
    const pets = Array.isArray(o.pets) ? o.pets.slice(0, 5) : [];
    const t = Number(o.t) || 0;
    const W = 288;
    const H = 162;
    const WALL_H = 104;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;
    const ctx = canvas.getContext('2d');
    const th = HOUSE_THEMES[level];
    const r = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };

    // стена
    r(0, 0, W, WALL_H, th.wall);
    if (level === 1) {
      for (let y = 0; y < WALL_H; y += 12) {
        r(0, y, W, 2, th.wallDark);
        r(0, y + 2, W, 1, th.wallLight);
        for (let x = 10 + ((y / 12) % 2) * 14; x < W; x += 44) r(x, y + 4, 2, 5, th.wallDark);
      }
    } else if (level === 2) {
      for (let i = 0; i < 30; i++) {
        const hx = hash(i * 7 + 3, 11) % W;
        const hy = hash(i * 13 + 5, 29) % (WALL_H - 18);
        r(hx, hy, 2, 2, th.wallDark);
      }
      r(0, WALL_H - 14, W, 14, th.wallDark);
      r(0, WALL_H - 15, W, 1, th.wallLight);
    } else if (level === 3) {
      for (let x = 0; x < W; x += 16) r(x, 0, 2, WALL_H - 14, th.wallLight);
      r(0, WALL_H - 14, W, 14, th.wallDark);
      r(0, WALL_H - 15, W, 1, th.wallLight);
    } else {
      for (let x = 8; x < W; x += 24) {
        r(x, 8, 2, WALL_H - 24, th.wallLight);
        for (let y = 20; y < WALL_H - 22; y += 18) r(x + 10, y, 2, 2, '#c9a24a');
      }
      r(0, 0, W, 6, th.trim);
      r(0, 6, W, 1, '#8a6a2a');
      r(0, WALL_H - 12, W, 12, '#4a3963');
      r(0, WALL_H - 13, W, 1, th.trim);
    }

    // пол
    r(0, WALL_H, W, H - WALL_H, th.floor);
    r(0, WALL_H, W, 3, 'rgba(0,0,0,.25)');
    for (let y = WALL_H + 10; y < H; y += 10) r(0, y, W, 1, th.floorLine);
    for (let row = 0, y = WALL_H + 3; y < H; y += 10, row++) {
      for (let x = (row % 2) * 20 + 6; x < W; x += 40) r(x, y, 1, 7, th.floorLine);
    }

    // окно
    drawRoomWindow(ctx, 24, 16, 48, 40, th, t, level);

    // ковёр
    r(92, 128, 124, 26, th.rugA);
    r(96, 131, 116, 20, th.rugB);
    r(102, 135, 104, 12, th.rugA);
    r(92, 128, 124, 2, 'rgba(255,255,255,.18)');

    // печь / камин
    if (level === 1) drawRoomStove(ctx, 240, 46, t);
    else drawRoomFireplace(ctx, 232, 34, th, t, level);

    // лестница на второй этаж
    if (level >= 3) drawRoomStairs(ctx, 94, 102, th);

    // кровать
    drawRoomBed(ctx, 12, 88, th, level);

    // столик
    drawRoomTable(ctx, 128, 106, th, level, t);

    // декор стен
    if (level === 2) drawRoomPicture(ctx, 134, 24, 30, 22, '#ffcc66', '#3fa0a8');
    if (level === 3) drawRoomPicture(ctx, 132, 24, 30, 22, '#7ec8ff', '#2f6f55');
    if (level === 4) {
      drawRoomPicture(ctx, 128, 22, 28, 20, '#ffd166', '#7a2f3a');
      drawRoomPicture(ctx, 160, 26, 24, 18, '#ff92b3', '#3b2f7a');
      drawRoomTrophies(ctx, 190, 20);
      drawRoomChandelier(ctx, 144, 0, t);
    }

    // миска питомца
    drawRoomBowl(ctx, 222, 116, th);

    // питомцы хозяина
    if (pets.length) {
      pets.forEach((type, i) => {
        const bob = Math.round(Math.sin(t * 3 + i * 1.4) * 1);
        const px = 108 + i * 21;
        const py = 134 + bob;
        ctx.fillStyle = 'rgba(0,0,0,.22)';
        ctx.fillRect(px + 2, 150, 12, 3);
        drawPattern(ctx, SPRITES[type] || SPRITES.cat, PET_COLORS[type] || PET_COLORS.cat, px, py, 2);
      });
    }

    // тёплый отсвет от огня
    ctx.save();
    ctx.globalAlpha = 0.08 + 0.03 * Math.sin(t * 6);
    ctx.fillStyle = '#ffb347';
    ctx.fillRect(0, WALL_H - 26, W, 26);
    ctx.restore();
  }

  window.PixelArt = { renderHouseRoom };
  window.PixelGame = PixelGame;
})();
