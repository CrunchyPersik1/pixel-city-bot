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
    oddshop:   { wall: '#6b4a9a', wall2: '#573a82', roof: '#2f1f4f', sign: '#7ef0ff', awning: ['#7f6bd6', '#e9fffb'] },
    apartment: { wall: '#9aa7c7', wall2: '#8291b4', roof: '#3f4a68', sign: '#ffd166', awning: null },
    office:    { wall: '#7fa7c9', wall2: '#6a92b5', roof: '#2f4a68', sign: '#7ec8ff', awning: null },
    house:     { wall: '#c99a67', wall2: '#b8895a', roof: '#a4503f', sign: '#ffcc66', awning: null }
  };

  const BUILDINGS = [
    { type: 'cafe', x: 11, y: 10, w: 4, h: 3, name: 'Пиксель-Кафе' },
    { type: 'bakery', x: 16, y: 10, w: 4, h: 3, name: 'Пекарня' },
    { type: 'shop', x: 21, y: 10, w: 2, h: 3, name: 'Маркет' },
    { type: 'oddshop', x: 23, y: 10, w: 4, h: 3, name: 'Лавка чудес' },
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

  // ---------- Странные питомцы: 16 существ из референса (продаются в «Лавке чудес» за радужные монеты) ----------
  const STRANGE_SPRITES = {
    duck: [
      '.......111..2222.........',
      '......12221120332........',
      '.....1222212000032.......',
      '....11111220000002.......',
      '..2110000100000002.......',
      '.22000000000000022.......',
      '22330000000200022........',
      '2333300011002211.........',
      '2333300011000111111......',
      '23333000112001144411.....',
      '233330000000014444411....',
      '.13300000000144440041....',
      '..11200000002444444411...',
      '....111222000114444141...',
      '......12200000411440021..',
      '......12333000000000001..',
      '......13333300000000001..',
      '.....113333320003330001..',
      '.....102333020002330001..',
      '.....100211100001100001..',
      '.....100221100021100021..'
    ],
    ram: [
      '...............00.........',
      '..............023.........',
      '......00...33321133..22...',
      '......020.3123111233212...',
      '..000.02232112211122112...',
      '.0000002231112221121112...',
      '00330021121111111111123...',
      '03330022221111111111203...',
      '033000222111120331110000..',
      '.000032232222000112033330.',
      '..002222100201001103333330',
      '...00222100111002100333330',
      '....0022233333111100333330',
      '....021120333011110003330.',
      '...331122200021111200000..',
      '...32223222111112122000...',
      '....0000222211112222200...',
      '....300002232222322230....',
      '.....0330033222200030.....',
      '.....0033000023000000.....',
      '....033330011000033300....',
      '....033300011111003330....'
    ],
    dino: [
      '........0000000.............',
      '......00333333011...........',
      '.....1333333333011..........',
      '....100333333000011.........',
      '....102000000000002.........',
      '....1000000002000011........',
      '....1000000000000112........',
      '....21000000001001121.......',
      '.....2211111110001111.......',
      '.....2000000000001112.......',
      '....21100000000000112.......',
      '..2210000000011000012..2211.',
      '..20000100110000000122.20331',
      '..20001200100001001222210031',
      '...2222000100011012222100002',
      '....100000122200012222100012',
      '....210000000000112222111122',
      '....21100000001111122211122.',
      '....2211111111111122211122..',
      '.....2211222221112222222....',
      '....20000022200000222.......'
    ],
    star: [
      '.............22.........',
      '............212.........',
      '...........2112.....000.',
      '........22211122...03301',
      '...00002111111122.233301',
      '..0333302111133222233001',
      '..1033330211322312030001',
      '..1000000011322312000002',
      '.12210000011133112000012',
      '100011222211111122100122',
      '10000000211111122211122.',
      '11000000222222111211222.',
      '.110000122221111102222..',
      '...22222222011110002....',
      '..........2000000002....',
      '..........2000000012....',
      '..........2100000112....',
      '.......1122211111122....',
      '.....11330022111122.....',
      '....10000000112222......',
      '....10000000122.........',
      '.....10000012...........'
    ],
    bush: [
      '.................022.....',
      '......2200.1111.00112....',
      '.....2111202444102212....',
      '....211120011144022303...',
      '....2442331100014332113..',
      '...20443311200001111113..',
      '...02141222111300111200..',
      '..0022212144111002202200.',
      '.200000114400012014022123',
      '2311122000000002311421113',
      '2111222044014403301421113',
      '2113300044040400000112132',
      '011200000004410033001200.',
      '02111120000000033330000..',
      '.001122211120003333020...',
      '..300221441122033330112..',
      '.33112014200000033001112.',
      '.31110011000211000021112.',
      '.31100121110021112002122.',
      '.333.011221200011100000..',
      '.....02111000002112......',
      '......0000333300222......',
      '.........0333300.........'
    ],
    sand: [
      '.............0000022...........',
      '...........0033333302..........',
      '..........003133133312.........',
      '..........200122133001.........',
      '..........112211000001.........',
      '.........1000221000001.........',
      '.........10002220002222........',
      '.........1222222023333022......',
      '.......0002111101110011122.....',
      '......003332220111300311211....',
      '.....1133110222111111111021....',
      '.....1100110022001022100002....',
      '....12221110021022222220002....',
      '....12202100001022222220002....',
      '....22222100001002111200002....',
      '....21111000001000000000002....',
      '.....1000000001000000000022....',
      '.....2000011021200000000111....',
      '.....2000122111112200221222....',
      '.....11211200111222122111212...',
      '....2211111221121111121111212..',
      '...22212221111222111212111122..'
    ],
    grin: [
      '........333333300.......',
      '......3322222233300.....',
      '....3322200012223300....',
      '...302220322012222201...',
      '...0003331222122322210..',
      '..10220331222322333231..',
      '..022132212222233333310.',
      '.0322122222223333333001.',
      '.0222122220111111110031.',
      '.1222211100000001111101.',
      '.1221000001111000101111.',
      '.1300011133221000010111.',
      '.1000132233220000001111.',
      '.1000232233000000010111.',
      '.1000000000000000011111.',
      '.000000000000000001111..',
      '..10000000000000001111..',
      '..1100001001110001111...',
      '...11010000001101111....',
      '....111100001111111.....'
    ],
    sunfox: [
      '...22....................',
      '...222.....1.1...........',
      '...2222....111...11411...',
      '...2222.....1....11111...',
      '...23112.........4111....',
      '...211132.........11.....',
      '...211112331111..........',
      '...231113100001331.......',
      '...3233100000000133222222',
      '....331000000000100002222',
      '....21000000000000041222.',
      '....2000211112000311322..',
      '....103321111233013222...',
      '...3003330000333002......',
      '...30000000000000432.....',
      '...30000000000000332.3333',
      '...3000001004001033220003',
      '...3403003003003004211143',
      '...3143013443143433311113',
      '...211122211222113333322.',
      '...2311111111111112322...',
      '....2311111111113222.....',
      '.....2331111113322.......'
    ],
    frog: [
      '.......00000................',
      '......0333300....0000.......',
      '....000003330..0....00......',
      '...0222103330.0......000....',
      '..1433341333300.....11421...',
      '.1233332213330......133221..',
      '.1233332213330.....1333321..',
      '.1233322213330....133333221.',
      '.1222222213330....133333221.',
      '.14222241033300...023332221.',
      '..1222210000000000022222221.',
      '...000000011111110022222221.',
      '......023304111111002222210.',
      '.....012200021440021000000..',
      '..11101000222100044110......',
      '.112101440421142000110011...',
      '.1222001111111140441011221..',
      '.12222001111111111100122211.',
      '.11222100111111110001222241.',
      '..0022001000000011000222200.',
      '....000011003301100000000...'
    ],
    bubbles: [
      '................2..........',
      '..............00002........',
      '............02121100.......',
      '...........02111111000.....',
      '..........22111111110......',
      '..........211111112120.....',
      '.........20111112112200....',
      '..........011111112120.....',
      '..........021212122220.....',
      '....2.....20211122120......',
      '..200002...3321222203......',
      '.2211120....33232233...2...',
      '.21121120..3322333...22002.',
      '.2111122033000333...2211102',
      '.01112123300000033.02111110',
      '202222230011000003301121120',
      '..0212000011001100311112120',
      '...003000000001100021121220',
      '...2.3300000330000031222200',
      '......333300000000030222002',
      '......30023000333003.0000..',
      '......30003003000303.2.....',
      '......3300000300033........',
      '.......33300000033.........'
    ],
    worm: [
      '..........000000.............',
      '.........03333311............',
      '........1323323011...........',
      '.......11020020001...........',
      '.......10020020002...........',
      '.......10000000002...........',
      '.......10000000002...........',
      '........1000000012...........',
      '.........11000012............',
      '..........1110002............',
      '...........100002............',
      '...........10000222..........',
      '...........1000023322........',
      '.........2221001333121.......',
      '........121122333311121......',
      '........211111111111112......',
      '.......1233111111111112......',
      '....001223331113333311221....',
      '...00330103311333333322011...',
      '...033000133110221001220012..',
      '...100000211111200000020002..',
      '...200022221112210000022002..'
    ],
    stump: [
      '...........001..111..........',
      '..........0220110001.........',
      '..........0200010001.........',
      '..........1110000011.........',
      '.............10001...........',
      '............110011...........',
      '...........10000001..........',
      '..........1100000001.........',
      '..........1000000001.........',
      '...22200.11000010001100......',
      '..2333300100100100112200.....',
      '..23332021001000001232200001.',
      '..022222210000000122222033201',
      '.0002220210000010102222332221',
      '03332100110011110011100222221',
      '03322200000000000000000000221',
      '0222221000000022010000122201.',
      '0222201100100022011111332221.',
      '.11111..11122022011..0332221.',
      '.........1022000011..0222221.',
      '.......1110000001111..02221..',
      '......10000001100001...111...',
      '......10001111000001.........',
      '.....11000011110001..........',
      '.....100001133100001.........'
    ],
    leaf: [
      '............222211.........',
      '..........1220002221.......',
      '.........122002211221......',
      '.........1221112222221.222.',
      '.........11212222222211002.',
      '..........1222211112211001.',
      '........001121111111210221.',
      '.......0033330111111222211.',
      '......2333333301..1122221..',
      '......02133332102..112211..',
      '.....203100003102...2111...',
      '.....203100003101..........',
      '.....2000000100012.........',
      '.....1000000000221..2222...',
      '....212200022002211110002..',
      '....232100321001100212002..',
      '....201100011000000021211..',
      '...100000000000000000221...',
      '...10000000002000000021....',
      '...10002200020000200221....',
      '...12000011120002112221....',
      '....1233111113311113301....'
    ],
    spiky: [
      '........0.....0.........',
      '........00...00.........',
      '.....00.020.020..00.....',
      '.....00022202212000..000',
      '.....02022202211020.0000',
      '......22022222102220000.',
      '.....00222222200222211..',
      '..0000002020220222011...',
      '...02200020000022011....',
      '....00000220002200201110',
      '.....1111100000000222200',
      '....1111111000000222201.',
      '...1111111111111000111..',
      '..1111114220111110001...',
      '..111111222211111101100.',
      '..11111120421111111000..',
      '..111114212211111000....',
      '..111112242211110222....',
      '..0111122220111122220...',
      '...111222002201122220...',
      '...112220022221102220...',
      '...122200133301110330...'
    ],
    snapper: [
      '.......222..0000...........',
      '......20002203330..........',
      '.....2022000331102.........',
      '.....2000000331302.........',
      '.....2000000331102111......',
      '.....2311310000000122......',
      '......111111112000121......',
      '........11111100001111.....',
      '....221111221100013331.....',
      '....200212222100223302.....',
      '....20001222210020002......',
      '.....20012221032000121.....',
      '......1211113330001221.....',
      '.......133033300001211111..',
      '.......133033320021111221..',
      '......1203033200002112221..',
      '......1200000200000110011..',
      '......1020000200000100001..',
      '......101200012000210001...',
      '.....133011111113330121....'
    ],
    ghost: [
      '............1...........',
      '............11..........',
      '...........111..........',
      '..........11111.........',
      '..........11111.........',
      '...........121..........',
      '.......222222222222.....',
      '.....121100000011222....',
      '....22100000000001122...',
      '....20000000000000113...',
      '...100000000100000103...',
      '..1100000000200000103...',
      '..1000000000210001003...',
      '..1000000000221110013...',
      '..1000010002122111113...',
      '..1100020011113211123...',
      '...11112111131133333....',
      '....333311113211133.....',
      '...21211313111101012....',
      '...21101333111002002....',
      '...21200000000002002....',
      '....2300000000011222....',
      '.....32000000001112.....',
      '....310012000210023.....'
    ]
  };

  const STRANGE_COLORS = {
    duck: { 0: '#eccc59', 1: '#7c4132', 2: '#da8171', 3: '#f6f3ed', 4: '#86ab32' },
    ram: { 0: '#6a423b', 1: '#f6f3f0', 2: '#d8ac9b', 3: '#a2624e' },
    dino: { 0: '#89c6dc', 1: '#299264', 2: '#2a4d26', 3: '#f0f5f3' },
    star: { 0: '#ada9e6', 1: '#d4527a', 2: '#733164', 3: '#f5f2f5' },
    bush: { 0: '#3c5227', 1: '#6dd5c0', 2: '#3f9043', 3: '#975749', 4: '#ecf7f0' },
    sand: { 0: '#dba663', 1: '#6c3e3a', 2: '#a4645a', 3: '#f9f3ec' },
    grin: { 0: '#d44e4f', 1: '#7e3745', 2: '#f8f1f1', 3: '#e6acb6' },
    sunfox: { 0: '#f6f4ec', 1: '#e5ca5c', 2: '#594932', 3: '#ab7d14', 4: '#fcf4d5' },
    frog: { 0: '#166541', 1: '#319b94', 2: '#d3e364', 3: '#f2f5ef', 4: '#c7e67a' },
    bubbles: { 0: '#535dd0', 1: '#f5f2f5', 2: '#dfade9', 3: '#4d3982' },
    worm: { 0: '#f1c75c', 1: '#d24855', 2: '#893936', 3: '#f9f2ed' },
    stump: { 0: '#a87944', 1: '#6b4017', 2: '#a6ce5a', 3: '#f3f5e9' },
    leaf: { 0: '#e9bc69', 1: '#4a5a39', 2: '#65993e', 3: '#f4f4eb' },
    spiky: { 0: '#cc4b53', 1: '#6a3f42', 2: '#f4cc29', 3: '#f6f4e9', 4: '#6e4421' },
    snapper: { 0: '#5ca8d5', 1: '#5e3b65', 2: '#a85280', 3: '#f1f4f4' },
    ghost: { 0: '#f4f3f3', 1: '#b2a1ea', 2: '#7e3ca8', 3: '#443c78' }
  };

  // Готовый спрайт странного питомца в натуральном размере (кэш, чтобы не перерисовывать по пикселям каждый кадр)
  const STRANGE_CANVAS = {};
  function strangeSpriteCanvas(type) {
    const sprite = STRANGE_SPRITES[type];
    if (!sprite) return null;
    if (STRANGE_CANVAS[type]) return STRANGE_CANVAS[type];
    const colors = STRANGE_COLORS[type] || {};
    const w = sprite[0].length;
    const h = sprite.length;
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d');
    for (let y = 0; y < h; y++) {
      const line = sprite[y];
      for (let x = 0; x < w; x++) {
        const key = line[x];
        if (key === '.' || !colors[key]) continue;
        c.fillStyle = colors[key];
        c.fillRect(x, y, 1, 1);
      }
    }
    STRANGE_CANVAS[type] = cv;
    return cv;
  }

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
      this.scene = 'city';
      this.house = null;
      this.houseMap = null;
      this.roomCanvas = null;
      this.housePets = [];
      this.housePrompt = null;
      this.pendingInteract = null;
      this.cityPos = null;
      this.parentRoom = null;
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
      if (this.scene !== 'city') {
        this.houseCamera();
      } else {
        this.zoom = clamp(this.viewW / 1000, 1.05, 2.4);
        this.clampCamera(true);
      }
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
          this.pendingInteract = null;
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
        const wx = this.cam.x + sx / this.zoom;
        const wy = this.cam.y + sy / this.zoom;
        if (this.scene !== 'city') this.handleClickHouse(wx, wy);
        else this.handleClick(wx, wy);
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
        this.pendingInteract = null;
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
        this.pendingInteract = null;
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

    followerTypes() {
      if (!this.self) return [];
      const list = (this.self.pets || []).map((p) => p.type);
      for (const id of this.self.strangePets || []) list.push(id);
      return list;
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
        this.petPos = this.followerTypes().map((_, i) => ({ x: this.pos.x - 20 * (i + 1), y: this.pos.y + 6 }));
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

    // Идти к зданию (кнопка «Идти» в задании): герой дойдёт до двери и войдёт внутрь
    walkToBuilding(id) {
      if (!this.city || !this.self || this.scene !== 'city') return false;
      const b = (this.city.buildings || []).find((x) => x.id === id);
      if (!b) return false;
      const g = this.grid;
      if (distToBuilding(b, g.x, g.y) <= 1) {
        this.autoTarget = null;
        this.path = null;
        this.pendingBuilding = null;
        this.cb.onEnterBuilding?.(id);
        return true;
      }
      const doorX = (b.x + b.w / 2) * TILE;
      const doorY = (b.y + b.h) * TILE + TILE / 2;
      const doorTx = clamp(Math.floor(doorX / TILE), 0, COLS - 1);
      const doorTy = clamp(b.y + b.h, 0, ROWS - 1);
      const path = this.findPath(g.x, g.y, doorTx, doorTy);
      if (path) {
        this.path = path.concat([{ x: doorX, y: doorY }]);
        this.autoTarget = null;
      } else {
        this.path = null;
        this.autoTarget = { x: doorX, y: doorY };
      }
      this.pendingBuilding = b.id;
      this.pendingSecret = null;
      this.pendingHouse = null;
      return true;
    }

    // Идти к дому игрока (кнопка «Идти» в меню «Дома»): герой дойдёт до двери и войдёт
    walkToHouse(plotIdx) {
      if (!this.city || !this.self || this.scene !== 'city') return false;
      const p = (this.city.plots || [])[plotIdx];
      if (!p) return false;
      const g = this.grid;
      if (distToBuilding({ x: p.x, y: p.y, w: 2, h: 2 }, g.x, g.y) <= 1) {
        this.autoTarget = null;
        this.path = null;
        this.pendingHouse = null;
        this.cb.onEnterHouse?.(plotIdx);
        return true;
      }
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
      return true;
    }

    updateFacing(dx, dy) {
      if (Math.abs(dx) > Math.abs(dy) * 1.1) this.facing = dx > 0 ? 'right' : 'left';
      else if (Math.abs(dy) > 0.001) this.facing = dy > 0 ? 'down' : 'up';
    }

    update(dt) {
      if (!this.ready) return;
      this.anim += dt;
      if (this.scene !== 'city') {
        this.updateHouse(dt);
        return;
      }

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
      const pets = this.followerTypes();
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
      if (this.scene !== 'city') {
        this.drawHouse(ctx);
        return;
      }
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

      // задание: маяк над зданием, где спрятан следующий тайник
      const quest = this.city.quest;
      if (quest && quest.current) {
        const qb = (this.city.buildings || []).find((b) => b.id === quest.current.id);
        if (qb) {
          const px = qb.x * TILE;
          const py = qb.y * TILE;
          const pw = qb.w * TILE;
          const ph = qb.h * TILE;
          if (visible(px + pw / 2, py + ph / 2, 160)) {
            const pulse = 0.5 + 0.5 * Math.sin(this.anim * 4);
            ctx.save();
            // столб света над зданием
            const grad = ctx.createLinearGradient(0, py - 78, 0, py);
            grad.addColorStop(0, 'rgba(255,209,102,0)');
            grad.addColorStop(1, `rgba(255,209,102,${(0.16 + 0.1 * pulse).toFixed(3)})`);
            ctx.fillStyle = grad;
            ctx.fillRect(px + 4, py - 78, pw - 8, 78);
            // пульсирующая рамка вокруг здания
            ctx.strokeStyle = `rgba(255,209,102,${(0.4 + 0.45 * pulse).toFixed(3)})`;
            ctx.lineWidth = 2;
            ctx.strokeRect(px - 3, py - 3, pw + 6, ph + 6);
            // парящая стрелка
            const bob = Math.round(Math.sin(this.anim * 4) * 3);
            const ax = px + pw / 2;
            const ay = py - 24 + bob;
            ctx.fillStyle = '#2a1c06';
            ctx.beginPath();
            ctx.moveTo(ax - 12, ay - 12);
            ctx.lineTo(ax + 12, ay - 12);
            ctx.lineTo(ax, ay + 4);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffd166';
            ctx.beginPath();
            ctx.moveTo(ax - 9, ay - 10);
            ctx.lineTo(ax + 9, ay - 10);
            ctx.lineTo(ax, ay);
            ctx.closePath();
            ctx.fill();
            // плашка «ЗАГАДКА»
            ctx.font = 'bold 11px monospace';
            ctx.textAlign = 'center';
            const label = 'ЗАГАДКА';
            const tw = ctx.measureText(label).width + 14;
            const ly = ay - 34;
            ctx.fillStyle = 'rgba(11,17,30,.9)';
            ctx.fillRect(ax - tw / 2, ly, tw, 16);
            ctx.strokeStyle = '#ffd166';
            ctx.lineWidth = 1;
            ctx.strokeRect(ax - tw / 2 + 0.5, ly + 0.5, tw - 1, 15);
            ctx.fillStyle = '#ffd166';
            ctx.fillText(label, ax, ly + 12);
            ctx.textAlign = 'left';
            ctx.restore();
          }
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
        this.drawCityHouse(ctx, px, py, resident.level || 1, resident.id === this.self.id, resident.name);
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

    // Дом игрока на карте города (отдельно от drawHouse(ctx) — отрисовки комнаты)
    drawCityHouse(ctx, px, py, level, isOwn, name) {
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
      } else {
        // Подпись с именем хозяина над домом соседа
        const label = String(name || 'Сосед').trim().slice(0, 12) || 'Сосед';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(label).width + 10;
        ctx.fillStyle = 'rgba(11,17,30,.78)';
        ctx.fillRect(x + w / 2 - tw / 2, y - 18, tw, 14);
        ctx.fillStyle = '#bfe3ff';
        ctx.fillText(label, x + w / 2, y - 7);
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

      const pets = this.followerTypes();
      for (let i = 0; i < pets.length; i++) {
        const p = this.petPos[i];
        if (!p) continue;
        this.drawPet(ctx, pets[i], p.x, p.y, i);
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
      const strange = !SPRITES[type] && STRANGE_SPRITES[type];
      if (strange) {
        const sprite = STRANGE_SPRITES[type];
        const w = sprite[0].length;
        const h = sprite.length;
        const px = Math.round(x) - w / 2;
        const py = Math.round(y) - h + 5 + bob;
        ctx.fillStyle = 'rgba(0,0,0,.22)';
        ctx.fillRect(px + 5, Math.round(y) + 1 + bob, w - 10, 4);
        ctx.imageSmoothingEnabled = false;
        const cv = strangeSpriteCanvas(type);
        if (cv) ctx.drawImage(cv, px, py);
        return;
      }
      const sprite = SPRITES[type] || SPRITES.cat;
      const colors = PET_COLORS[type] || PET_COLORS.cat;
      const scale = 2.5;
      const size = 20;
      const px = Math.round(x) - size / 2;
      const py = Math.round(y) - 14 + bob;
      ctx.fillStyle = 'rgba(0,0,0,.22)';
      ctx.fillRect(px + 4, py + size - 2, size - 7, 4);
      drawPattern(ctx, sprite, colors, px, py, scale);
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

    drawPetTag(ctx, cx, y, name) {
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      const text = String(name || '').slice(0, 12);
      if (!text) { ctx.textAlign = 'left'; return; }
      const width = ctx.measureText(text).width + 8;
      ctx.fillStyle = 'rgba(11,17,30,.72)';
      ctx.fillRect(cx - width / 2, y - 11, width, 12);
      ctx.fillStyle = '#ffd9a0';
      ctx.fillText(text, cx, y - 2);
      ctx.textAlign = 'left';
    }

    // ---------- Сцены-комнаты: дом, потайная комната и внутренности зданий ----------
    roomDoorLabel() {
      if (this.scene === 'secret') return this.parentRoom && this.parentRoom.scene === 'building' ? '🚪 Назад в здание' : '🚪 Назад в дом';
      return '🚪 Выйти на улицу';
    }

    resetRoomInput() {
      this.keys.clear();
      this.dpad.x = 0;
      this.dpad.y = 0;
      this.path = null;
      this.autoTarget = null;
      this.pendingSecret = null;
      this.pendingBuilding = null;
      this.pendingHouse = null;
      this.pendingInteract = null;
      this.housePrompt = null;
      this.nearEntranceKey = null;
    }

    enterHouse(house) {
      if (!house) return;
      if (this.scene === 'city') this.cityPos = { x: this.pos.x, y: this.pos.y };
      this.parentRoom = null;
      this.house = {
        ...house,
        kind: 'house',
        pets: (house.pets || []).slice(),
        petNames: (house.petNames || []).slice()
      };
      this.houseMap = buildHouseMap(this.house, this.city);
      this.roomCanvas = renderHouseStatic(this.houseMap);
      this.scene = 'house';
      this.resetRoomInput();
      const m = this.houseMap;
      this.pos.x = m.spawn.x;
      this.pos.y = m.spawn.y;
      this.facing = 'up';
      this.moving = false;
      this.walkPhase = 0;
      this.housePets = (this.house.pets || []).slice(0, 8).map((type, i) => this.spawnHousePet(type, i));
      this.houseCamera();
      this.cb.onSceneChange?.('house');
      this.cb.onHousePrompt?.(null);
    }

    enterSecretRoom() {
      const fromHouse = this.scene === 'house' && this.house && this.house.kind === 'house';
      const fromBuilding = this.scene === 'building' && this.house && this.house.kind === 'building';
      if (!fromHouse && !fromBuilding) return;
      this.parentRoom = {
        scene: this.scene,
        house: this.house,
        houseMap: this.houseMap,
        roomCanvas: this.roomCanvas,
        housePets: this.housePets,
        pos: { x: this.pos.x, y: this.pos.y },
        facing: this.facing
      };
      const bTheme = fromBuilding ? (BUILDING_THEMES[this.house.type] || BUILDING_THEMES.cafe) : null;
      const ctx = {
        kind: 'secret',
        building: fromBuilding ? this.house.id : null,
        buildingType: fromBuilding ? this.house.type : null,
        buildingName: fromBuilding ? this.house.name : null,
        plot: this.house.plot,
        level: (this.house.puzzle && this.house.puzzle.level) || 1,
        isOwn: true,
        ownerName: null,
        emoji: '🔐',
        title: fromBuilding ? `Тайник · ${this.house.title || this.house.name}` : 'Потайная комната',
        puzzle: this.house.puzzle || null,
        accent: bTheme ? bTheme.accents[0] : '#c9a2ff'
      };
      const map = buildSecretMap(ctx);
      this.house = ctx;
      this.houseMap = map;
      this.roomCanvas = renderHouseStatic(map);
      this.scene = 'secret';
      this.resetRoomInput();
      this.pos.x = map.spawn.x;
      this.pos.y = map.spawn.y;
      this.facing = 'up';
      this.moving = false;
      this.walkPhase = 0;
      this.housePets = [];
      this.houseCamera();
      this.cb.onSceneChange?.('secret');
      this.cb.onHousePrompt?.(null);
    }

    exitSecretRoom() {
      if (this.scene !== 'secret' || !this.parentRoom) return;
      const p = this.parentRoom;
      this.parentRoom = null;
      this.house = p.house;
      this.houseMap = p.houseMap;
      this.roomCanvas = p.roomCanvas;
      this.housePets = p.housePets;
      this.scene = p.scene || 'house';
      this.resetRoomInput();
      this.pos.x = p.pos.x;
      this.pos.y = p.pos.y;
      this.facing = p.facing || 'up';
      this.moving = false;
      this.houseCamera();
      this.cb.onSceneChange?.(this.scene);
      this.cb.onHousePrompt?.(null);
    }

    enterBuildingRoom(building, interior) {
      if (!building || !interior) return;
      if (this.scene === 'city') this.cityPos = { x: this.pos.x, y: this.pos.y };
      this.parentRoom = null;
      this.house = {
        kind: 'building',
        id: building.id,
        type: building.type,
        name: building.name,
        emoji: interior.emoji || '🏠',
        title: interior.title || building.name,
        desc: interior.desc || '',
        action: interior.action || {},
        shop: interior.shop || null,
        puzzle: interior.puzzle || null,
        isQuest: Boolean(interior.isQuest),
        isOwn: true,
        level: (interior.puzzle && interior.puzzle.level) || 1
      };
      this.houseMap = buildBuildingMap(this.house, this.city);
      this.roomCanvas = renderHouseStatic(this.houseMap);
      this.scene = 'building';
      this.resetRoomInput();
      const m = this.houseMap;
      this.pos.x = m.spawn.x;
      this.pos.y = m.spawn.y;
      this.facing = 'up';
      this.moving = false;
      this.walkPhase = 0;
      this.housePets = (m.pets || []).map((type, i) => this.spawnHousePet(type, i));
      this.houseCamera();
      this.cb.onSceneChange?.('building');
      this.cb.onHousePrompt?.(null);
    }

    exitBuildingRoom() {
      if (this.scene !== 'building') return;
      this.leaveRoomToCity();
    }

    exitHouse() {
      if (this.scene !== 'house') return;
      this.leaveRoomToCity();
    }

    leaveRoomToCity() {
      this.scene = 'city';
      this.house = null;
      this.houseMap = null;
      this.roomCanvas = null;
      this.housePets = [];
      this.parentRoom = null;
      this.housePrompt = null;
      this.pendingInteract = null;
      this.path = null;
      this.autoTarget = null;
      this.keys.clear();
      this.dpad.x = 0;
      this.dpad.y = 0;
      if (this.cityPos) {
        this.pos.x = this.cityPos.x;
        this.pos.y = this.cityPos.y;
        this.cityPos = null;
      }
      this.zoom = clamp(this.viewW / 1000, 1.05, 2.4);
      this.clampCamera(true);
      this.nearEntranceKey = null;
      this.cb.onHousePrompt?.(null);
      this.cb.onSceneChange?.('city');
    }

    houseCamera() {
      const m = this.houseMap;
      if (!m) return;
      const compact = this.viewW <= 900;
      const topPad = compact ? 150 : 122;
      const bottomPad = compact ? 190 : 86;
      const availW = this.viewW;
      const availH = Math.max(160, this.viewH - topPad - bottomPad);
      if (compact) {
        // на телефоне комната крупнее экрана: камера следует за игроком
        this.zoom = clamp(Math.min(availW / (m.W * 0.62), availH / m.H), 1.0, 1.7);
      } else {
        // на компьютере комната целиком помещается на экране
        this.zoom = clamp(Math.min(availW / m.W, availH / m.H), 0.62, 3.2);
      }
      const vw = this.viewW / this.zoom;
      const vh = this.viewH / this.zoom;
      const padT = topPad / this.zoom;
      const padB = bottomPad / this.zoom;
      const regionH = Math.max(40, vh - padT - padB);
      if (vw >= m.W) this.cam.x = (m.W - vw) / 2;
      else this.cam.x = clamp(this.pos.x - vw / 2, 0, m.W - vw);
      if (m.H <= regionH) {
        const regionCenterY = padT + regionH / 2;
        this.cam.y = m.H / 2 - regionCenterY;
      } else {
        this.cam.y = clamp(this.pos.y - padT - regionH / 2, -padT, m.H - regionH - padT);
      }
    }

    get houseGrid() {
      const m = this.houseMap;
      if (!m) return { x: 0, y: 0 };
      return {
        x: clamp(Math.floor(this.pos.x / TILE), 0, m.C - 1),
        y: clamp(Math.floor(this.pos.y / TILE), 0, m.R - 1)
      };
    }

    canWalkHouse(px, py, rw, rh) {
      const m = this.houseMap;
      if (!m) return false;
      const hw = rw === undefined ? 7 : rw;
      const hh = rh === undefined ? 5 : rh;
      if (px < hw || py < hh || px > m.W - hw || py > m.H - hh) return false;
      const pts = [[px - hw, py - hh], [px + hw, py - hh], [px - hw, py + hh], [px + hw, py + hh]];
      for (const [qx, qy] of pts) {
        const tx = Math.floor(qx / TILE);
        const ty = Math.floor(qy / TILE);
        if (m.solid.has(`${tx},${ty}`)) return false;
      }
      return true;
    }

    tryMoveHouse(dx, dy) {
      let moved = false;
      if (dx !== 0) {
        const nx = this.pos.x + dx;
        if (this.canWalkHouse(nx, this.pos.y)) { this.pos.x = nx; moved = true; }
      }
      if (dy !== 0) {
        const ny = this.pos.y + dy;
        if (this.canWalkHouse(this.pos.x, ny)) { this.pos.y = ny; moved = true; }
      }
      return moved;
    }

    findHousePath(sx, sy, gx, gy) {
      const m = this.houseMap;
      if (!m) return null;
      if (sx === gx && sy === gy) return [];
      const total = m.C * m.R;
      const prev = new Int32Array(total).fill(-1);
      const seen = new Uint8Array(total);
      const start = sy * m.C + sx;
      const goal = gy * m.C + gx;
      const queue = [start];
      seen[start] = 1;
      let head = 0;
      let found = false;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      while (head < queue.length) {
        const cur = queue[head++];
        if (cur === goal) { found = true; break; }
        const cx = cur % m.C;
        const cy = (cur - cx) / m.C;
        for (const [dx, dy] of dirs) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx < 1 || nx > m.C - 2 || ny < 2 || ny > m.R - 1) continue;
          const nk = ny * m.C + nx;
          if (seen[nk]) continue;
          if (nk !== goal && m.solid.has(`${nx},${ny}`)) continue;
          seen[nk] = 1;
          prev[nk] = cur;
          queue.push(nk);
        }
      }
      if (!found) return null;
      const points = [];
      let cur = goal;
      while (cur !== start && cur !== -1) {
        const cx = cur % m.C;
        const cy = (cur - cx) / m.C;
        points.push({ x: (cx + 0.5) * TILE, y: (cy + 0.5) * TILE });
        cur = prev[cur];
      }
      points.reverse();
      return points;
    }

    houseDistToObj(obj) {
      const m = this.houseMap;
      if (!m || !obj) return Infinity;
      const x0 = obj.tx * TILE;
      const y0 = obj.ty * TILE;
      const x1 = x0 + obj.tw * TILE;
      const y1 = y0 + obj.th * TILE;
      const dx = Math.max(x0 - this.pos.x, 0, this.pos.x - x1);
      const dy = Math.max(y0 - this.pos.y, 0, this.pos.y - y1);
      return Math.hypot(dx, dy);
    }

    walkToHouseInteract(kind, obj) {
      const m = this.houseMap;
      if (!m) return;
      const g = this.houseGrid;
      if (kind === 'exit') {
        const path = this.findHousePath(g.x, g.y, m.doorX, m.R - 1);
        this.path = path && path.length ? path : null;
        this.autoTarget = path && path.length ? null : { x: m.door.x, y: m.door.y + 10 };
        this.pendingInteract = 'exit';
        return;
      }
      if (!obj) return;
      const candidates = [];
      for (let x = obj.tx; x < obj.tx + obj.tw; x++) {
        candidates.push([x, obj.ty - 1], [x, obj.ty + obj.th]);
      }
      for (let y = obj.ty; y < obj.ty + obj.th; y++) {
        candidates.push([obj.tx - 1, y], [obj.tx + obj.tw, y]);
      }
      let best = null;
      for (const [cx, cy] of candidates) {
        if (cx < 1 || cx > m.C - 2 || cy < 2 || cy > m.R - 2) continue;
        if (m.solid.has(`${cx},${cy}`)) continue;
        const path = this.findHousePath(g.x, g.y, cx, cy);
        if (path && (!best || path.length < best.length)) best = path;
      }
      if (best) {
        this.path = best.length ? best : null;
        this.autoTarget = null;
      } else {
        this.path = null;
        this.autoTarget = { x: (obj.tx + obj.tw / 2) * TILE, y: (obj.ty + obj.th) * TILE + 12 };
      }
      this.pendingInteract = kind;
    }

    handleClickHouse(wx, wy) {
      const m = this.houseMap;
      if (!m || !this.inputEnabled) return;
      const h = this.house;
      const kind = h ? h.kind : 'house';
      const tx = Math.floor(wx / TILE);
      const ty = Math.floor(wy / TILE);
      const hit = (obj, pad) => {
        if (!obj) return false;
        const p = pad || 0;
        const x0 = obj.tx * TILE - p;
        const y0 = obj.ty * TILE - p;
        const x1 = (obj.tx + obj.tw) * TILE + p;
        const y1 = (obj.ty + obj.th) * TILE + p;
        return wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1;
      };

      // дверь
      if ((tx === m.doorX && ty === m.R - 1) || (ty === m.R - 2 && Math.abs(wx - m.door.x) <= 18)) {
        this.walkToHouseInteract('exit');
        return;
      }

      if (kind === 'house') {
        // свой дом: стол с чертежами → улучшение
        if (h.isOwn && hit(m.upgradeObj, 6)) {
          this.walkToHouseInteract('upgrade', m.upgradeObj);
          return;
        }
        // свой дом: место поиска монет
        if (h.isOwn && hit(m.searchObj, 6)) {
          this.walkToHouseInteract('search', m.searchObj);
          return;
        }
        // в гостях: питомцы
        if (!h.isOwn) {
          let petHit = null;
          for (const p of this.housePets) {
            if (Math.hypot(wx - p.x, wy - (p.y - 8)) <= 22) { petHit = p; break; }
          }
          if (petHit) {
            this.pendingInteract = 'pets';
            this.path = null;
            this.autoTarget = { x: petHit.x, y: petHit.y };
            return;
          }
          const visitObjs = [m.table, m.searchObj].filter(Boolean);
          for (const vo of visitObjs) {
            if (hit(vo, 6)) {
              this.walkToHouseInteract('pets', vo);
              return;
            }
          }
        }
      } else if (kind === 'secret') {
        if (hit(m.altarObj, 8)) {
          this.walkToHouseInteract('puzzle', m.altarObj);
          return;
        }
      } else if (kind === 'building') {
        // потайной люк в полу — в тайник с головоломкой
        if (hit(m.secretObj, 6)) {
          this.walkToHouseInteract('secret', m.secretObj);
          return;
        }
        if (hit(m.counterObj, 8) || hit(m.npcObj, 8)) {
          this.walkToHouseInteract('action', m.counterObj);
          return;
        }
      }

      // клик по полу — идём в клетку (или ближайшую свободную рядом)
      const g = this.houseGrid;
      const ok = (x, y) => x >= 1 && x <= m.C - 2 && y >= 2 && y <= m.R - 1 && !m.solid.has(`${x},${y}`);
      let gx = tx;
      let gy = ty;
      if (!ok(gx, gy)) {
        let found = null;
        for (let r = 1; r <= 3 && !found; r++) {
          for (let dy = -r; dy <= r && !found; dy++) {
            for (let dx = -r; dx <= r && !found; dx++) {
              if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
              if (ok(tx + dx, ty + dy)) found = { x: tx + dx, y: ty + dy };
            }
          }
        }
        if (!found) return;
        gx = found.x;
        gy = found.y;
      }
      this.pendingInteract = null;
      this.autoTarget = null;
      const path = this.findHousePath(g.x, g.y, gx, gy);
      this.path = path && path.length ? path : null;
      if (!this.path) this.autoTarget = { x: (gx + 0.5) * TILE, y: (gy + 0.5) * TILE };
    }

    spawnHousePet(type, i) {
      const m = this.houseMap;
      const t = this.randomHouseTile();
      return {
        type,
        name: (this.house && this.house.petNames && this.house.petNames[i]) || '',
        x: t ? (t.x + 0.5) * TILE : m.spawn.x - 24,
        y: t ? (t.y + 0.5) * TILE + 2 : m.spawn.y - 24,
        tx: null,
        ty: null,
        wait: 0.6 + i * 0.9,
        phase: i,
        facing: 'down',
        moving: false,
        walkPhase: i * 0.37
      };
    }

    randomHouseTile() {
      const m = this.houseMap;
      if (!m) return null;
      for (let i = 0; i < 30; i++) {
        const x = 1 + Math.floor(Math.random() * (m.C - 2));
        const y = 2 + Math.floor(Math.random() * (m.R - 3));
        if (!m.solid.has(`${x},${y}`)) return { x, y };
      }
      return null;
    }

    updateHousePets(dt) {
      for (const p of this.housePets) {
        p.wait -= dt;
        if (p.wait > 0) { p.moving = false; continue; }
        if (p.tx === null || p.ty === null) {
          const t = this.randomHouseTile();
          if (t) {
            p.tx = (t.x + 0.5) * TILE;
            p.ty = (t.y + 0.5) * TILE + 2;
          }
          p.wait = 0.3;
          continue;
        }
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 4) {
          p.tx = null;
          p.ty = null;
          p.moving = false;
          p.wait = 1.4 + Math.random() * 2.4;
          continue;
        }
        const step = Math.min(dist, 36 * dt);
        const nx = p.x + (dx / dist) * step;
        const ny = p.y + (dy / dist) * step;
        if (this.canWalkHouse(nx, ny, 5, 4)) {
          p.x = nx;
          p.y = ny;
          p.moving = true;
          p.walkPhase += dt;
          if (Math.abs(dx) > Math.abs(dy) * 1.1) p.facing = dx > 0 ? 'right' : 'left';
          else p.facing = dy > 0 ? 'down' : 'up';
        } else {
          p.tx = null;
          p.ty = null;
          p.wait = 0.5;
        }
      }
    }

    computeHousePrompt() {
      const m = this.houseMap;
      const h = this.house;
      if (!m || !h) return null;
      const kind = h.kind || 'house';
      const opts = [];
      const doorD = Math.hypot(this.pos.x - m.door.x, this.pos.y - (m.door.y - 6));
      if (doorD <= 54) opts.push({ d: doorD + 14, prompt: { kind: 'exit', key: 'exit', label: this.roomDoorLabel() } });

      if (kind === 'house') {
        if (h.isOwn) {
          if (m.searchObj) {
            const d = this.houseDistToObj(m.searchObj);
            if (d <= 44) {
              opts.push({
                d,
                prompt: { kind: 'search', key: 'search', label: (h.action && h.action.label) || '🔍 Поискать монеты' }
              });
            }
          }
          if (m.upgradeObj) {
            const d = this.houseDistToObj(m.upgradeObj);
            if (d <= 44) {
              const costs = (this.city && this.city.houseCosts) || [0, 60, 120, 180];
              const cost = costs[m.level] || 180;
              const affordable = ((this.self && this.self.coins) || 0) >= cost;
              opts.push({
                d,
                prompt: {
                  kind: 'upgrade',
                  key: `upgrade:${cost}:${affordable ? 1 : 0}`,
                  label: `⬆ Улучшить дом за ${cost} ◆`,
                  sub: affordable ? '' : '· мало монет',
                  cost,
                  affordable
                }
              });
            }
          }
        } else {
          const label = (h.action && h.action.label) || '🐾 Погладить питомцев';
          for (const p of this.housePets) {
            const d = Math.hypot(this.pos.x - p.x, this.pos.y - (p.y - 4));
            if (d <= 50) opts.push({ d, prompt: { kind: 'pets', key: 'pets', label } });
          }
          for (const obj of [m.table, m.searchObj]) {
            if (!obj) continue;
            const d = this.houseDistToObj(obj);
            if (d <= 44) opts.push({ d, prompt: { kind: 'pets', key: 'pets', label } });
          }
        }
      } else if (kind === 'secret') {
        if (m.altarObj) {
          const d = this.houseDistToObj(m.altarObj);
          if (d <= 48) {
            const pz = h.puzzle || { available: true, nextIn: 0, size: 3, reward: 1 };
            const available = pz.available !== false && !(pz.nextIn > 0);
            opts.push({
              d,
              prompt: {
                kind: 'puzzle',
                key: `puzzle:${available ? 1 : 0}`,
                label: available ? '🧩 Решить головоломку' : '⏳ Головоломка',
                sub: available
                  ? `Поле ${pz.size}×${pz.size} · награда 1 🌈`
                  : '· уже разгадана, возвращайся позже',
                available,
                until: available ? 0 : Date.now() + (pz.nextIn || 0) * 1000,
                nextIn: pz.nextIn || 0
              }
            });
          }
        }
      } else if (kind === 'building') {
        const action = h.action || {};
        if (m.counterObj) {
          const d = this.houseDistToObj(m.counterObj);
          if (d <= 52) {
            opts.push({
              d,
              prompt: {
                kind: 'action',
                key: `action:${action.kind || 'none'}`,
                label: action.label || (action.kind === 'shop'
                  ? '🐾 Выбрать питомца'
                  : action.kind === 'strange'
                    ? '🔮 Купить странного питомца'
                    : 'Осмотреться'),
                sub: action.kind === 'shop'
                  ? '· питомцы за монеты ◆'
                  : action.kind === 'strange'
                    ? '· странные питомцы за 🌈'
                    : `· кулдаун ${action.cooldown || 15} сек.`,
                actionKind: action.kind || '',
                isShop: action.kind === 'shop' || action.kind === 'strange'
              }
            });
          }
        }
        if (m.secretObj) {
          const d = this.houseDistToObj(m.secretObj);
          if (d <= 46) {
            const pz = h.puzzle || {};
            opts.push({
              d: d - 2,
              prompt: {
                kind: 'secret',
                key: 'secret',
                label: '🔐 Спуститься в тайник',
                sub: pz.available === false
                  ? '· головоломка уже разгадана'
                  : `· головоломка ${pz.size || 3}×${pz.size || 3} · награда 1 🌈`
              }
            });
          }
        }
      }

      if (!opts.length) return null;
      opts.sort((a, b) => a.d - b.d);
      return opts[0].prompt;
    }

    updateHouse(dt) {
      const m = this.houseMap;
      if (!m) return;
      const beforeX = this.pos.x;
      const beforeY = this.pos.y;
      const SPEED_H = 165;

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
          this.path = null;
          this.autoTarget = null;
          this.pendingInteract = null;
          this.updateFacing(dx, dy);
          const len = Math.hypot(dx, dy) || 1;
          this.tryMoveHouse(dx / len * SPEED_H * dt, dy / len * SPEED_H * dt);
        } else if (this.path && this.path.length) {
          const pt = this.path[0];
          const ddx = pt.x - this.pos.x;
          const ddy = pt.y - this.pos.y;
          const dist = Math.hypot(ddx, ddy);
          if (dist < 5) {
            this.path.shift();
            if (!this.path.length) this.path = null;
          } else {
            this.updateFacing(ddx, ddy);
            const step = Math.min(dist, SPEED_H * dt);
            const moved = this.tryMoveHouse(ddx / dist * step, ddy / dist * step);
            if (!moved) {
              const mx = this.tryMoveHouse(ddx / dist * step, 0);
              const my = this.tryMoveHouse(0, ddy / dist * step);
              if (!mx && !my) {
                this.path = null;
                this.pendingInteract = null;
              }
            }
          }
        } else if (this.autoTarget) {
          const ddx = this.autoTarget.x - this.pos.x;
          const ddy = this.autoTarget.y - this.pos.y;
          const dist = Math.hypot(ddx, ddy);
          if (dist < 5) {
            this.autoTarget = null;
          } else {
            this.updateFacing(ddx, ddy);
            const step = Math.min(dist, SPEED_H * dt);
            const moved = this.tryMoveHouse(ddx / dist * step, ddy / dist * step);
            if (!moved) {
              this.autoTarget = null;
              this.pendingInteract = null;
            }
          }
        }
      }

      this.moving = Math.hypot(this.pos.x - beforeX, this.pos.y - beforeY) > 0.3;
      if (this.moving) this.walkPhase += dt;
      this.houseCamera();

      this.updateHousePets(dt);

      const g = this.houseGrid;

      // шагнул в дверной проём — выходим из комнаты
      if (g.y === m.R - 1 && g.x === m.doorX) {
        this.cb.onHouseInteract?.('exit');
        return;
      }

      // автодействие после клика по предмету
      if (this.pendingInteract) {
        const kind = this.pendingInteract;
        let reached = false;
        if (kind === 'search') reached = this.houseDistToObj(m.searchObj) <= 40;
        else if (kind === 'upgrade') reached = this.houseDistToObj(m.upgradeObj) <= 40;
        else if (kind === 'secret') reached = this.houseDistToObj(m.secretObj) <= 40;
        else if (kind === 'puzzle') reached = this.houseDistToObj(m.altarObj) <= 46;
        else if (kind === 'action') reached = this.houseDistToObj(m.counterObj) <= 48;
        else if (kind === 'pets') {
          const objs = [m.table, m.searchObj].filter(Boolean);
          reached = this.housePets.some((p) => Math.hypot(this.pos.x - p.x, this.pos.y - (p.y - 4)) <= 50)
            || (objs.length ? objs.some((o) => this.houseDistToObj(o) <= 40) : true);
        }
        if (reached) {
          this.pendingInteract = null;
          this.path = null;
          this.autoTarget = null;
          this.cb.onHouseInteract?.(kind);
          if (this.scene === 'city') return;
        } else if (!this.path && !this.autoTarget) {
          // цель ушла (например, питомец убежал) — сбрасываем автодействие
          this.pendingInteract = null;
        }
      }

      const prompt = this.computeHousePrompt();
      const key = prompt ? prompt.key : null;
      if (key !== (this.housePrompt && this.housePrompt.key)) {
        this.housePrompt = prompt;
        this.cb.onHousePrompt?.(prompt);
      }
    }

    drawHouse(ctx) {
      const m = this.houseMap;
      if (!m || !this.roomCanvas) return;
      const z = this.zoom * this.dpr;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = this.scene === 'secret' ? '#0b0818' : '#080d18';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

      // звёздочки на фоне вокруг комнаты
      const bw = this.viewW / this.zoom;
      const bh = this.viewH / this.zoom;
      ctx.fillStyle = this.scene === 'secret' ? 'rgba(201,162,255,.12)' : 'rgba(126,200,255,.10)';
      const step = 48;
      for (let sy = Math.floor(this.cam.y / step) * step; sy < this.cam.y + bh + step; sy += step) {
        for (let sx = Math.floor(this.cam.x / step) * step; sx < this.cam.x + bw + step; sx += step) {
          const n = hash(Math.round(sx / step), Math.round(sy / step));
          if (n % 3 === 0) ctx.fillRect(sx + (n % 30), sy + ((n >> 4) % 30), 2, 2);
        }
      }

      ctx.setTransform(z, 0, 0, z, -this.cam.x * z, -this.cam.y * z);
      ctx.imageSmoothingEnabled = false;
      // тень под комнатой
      ctx.fillStyle = 'rgba(0,0,0,.45)';
      ctx.fillRect(-10, 10, m.W + 20, m.H + 6);
      ctx.drawImage(this.roomCanvas, 0, 0);

      const t = this.anim;

      // окна (облака плывут)
      for (const w of m.windows || []) drawHouseWindow(ctx, w.x, w.y, w.w, w.h, m.th, t, m.level, m.accent);

      // люстра
      if (m.chandelier) drawRoomChandelier(ctx, m.chandelier.x, 0, t);

      // огонь в печи/камине
      if (m.fire) {
        drawRoomFire(ctx, m.fire.x, m.fire.y, t);
        ctx.save();
        ctx.globalAlpha = 0.1 + 0.04 * Math.sin(t * 6);
        ctx.fillStyle = '#ffb347';
        if (m.fire.kind === 'stove') ctx.fillRect(m.fire.x - 46, m.fire.y - 34, 92, 66);
        else ctx.fillRect(m.fire.x - 62, m.fire.y - 52, 124, 80);
        ctx.restore();
      }

      // искры над интерактивными предметами
      const h = this.house;
      if (h) {
        const kind = h.kind || 'house';
        if (kind === 'house') {
          if (h.isOwn && m.searchObj) {
            const cx = (m.searchObj.tx + m.searchObj.tw / 2) * TILE;
            const cy = m.searchObj.ty * TILE - 2;
            drawHouseSparkle(ctx, cx - 16, cy + 4, t, 0, '#ffe08a');
            drawHouseSparkle(ctx, cx + 14, cy - 2, t, 1.7, '#ffd166');
          }
          if (h.isOwn && m.upgradeObj) {
            const cx = (m.upgradeObj.tx + 0.5) * TILE;
            const cy = m.upgradeObj.ty * TILE - 4;
            drawHouseSparkle(ctx, cx, cy, t, 0.6, '#7ec8ff');
            drawHouseSparkle(ctx, cx + 12, cy + 8, t, 2.2, '#c9e8ff');
          }
        } else if (kind === 'secret' && m.altarObj) {
          const cx = (m.altarObj.tx + m.altarObj.tw / 2) * TILE;
          const cy = m.altarObj.ty * TILE - 6;
          drawHouseSparkle(ctx, cx - 16, cy, t, 0.3, '#c9a2ff');
          drawHouseSparkle(ctx, cx + 14, cy + 4, t, 1.5, '#7ef0ff');
          drawHouseSparkle(ctx, cx, cy - 12, t, 2.6, '#ffd166');
        } else if (kind === 'building') {
          if (m.counterObj) {
            const cx = (m.counterObj.tx + m.counterObj.tw / 2) * TILE;
            const cy = m.counterObj.ty * TILE - 10;
            drawHouseSparkle(ctx, cx - 18, cy, t, 0.2, '#ffcc66');
            drawHouseSparkle(ctx, cx + 16, cy + 2, t, 1.6, h.action && h.action.kind === 'strange' ? '#c9a2ff' : '#7ec8ff');
          }
          if (m.secretObj) {
            const cx = (m.secretObj.tx + 0.5) * TILE;
            const cy = m.secretObj.ty * TILE + 4;
            drawHouseSparkle(ctx, cx - 10, cy, t, 0.4, '#c9a2ff');
            drawHouseSparkle(ctx, cx + 9, cy + 8, t, 1.9, '#7ef0ff');
          }
        }
        if (kind !== 'secret') {
          for (const p of this.housePets) drawHouseSparkle(ctx, p.x + 8, p.y - 30, t, p.phase * 1.3, '#ff92b3');
        }
      }
      // огонёк у двери
      drawHouseSparkle(ctx, m.door.x, (m.R - 1) * TILE - 12, t, 0.9, this.scene === 'secret' ? '#c9a2ff' : '#7ec8ff');

      // питомцы и игрок — сортировка по y
      const actors = [];
      for (const p of this.housePets) actors.push({ y: p.y, kind: 'pet', p });
      actors.push({ y: this.pos.y, kind: 'self' });
      actors.sort((a, b) => a.y - b.y);
      for (const a of actors) {
        if (a.kind === 'pet') {
          this.drawPet(ctx, a.p.type, a.p.x, a.p.y, a.p.phase);
          if (a.p.name) this.drawPetTag(ctx, a.p.x, a.p.y - 16, a.p.name);
        } else {
          const shirt = SHIRTS[hashStr(this.self.id) % SHIRTS.length];
          this.drawCharacter(ctx, this.pos.x, this.pos.y, shirt, this.facing, this.moving, this.walkPhase);
        }
      }
    }
  }

  // ---------- Дома игроков: у каждого участка своя карта-комната ----------
  const ROOM_THEMES = {
    1: {
      wall: '#8a5a3a', wallDark: '#6f452b', wallLight: '#9c6a47',
      floor: '#7a4f33', floorLine: '#643f28', floorAlt: '#82563a', trim: '#5a3b28',
      rugBase: '#b5462f', rugAccent: '#e3b25c', rugEdge: '#7a2f22',
      blanket2: '#e3b25c', wood: '#6b4a30', woodDark: '#4f3420', woodLight: '#8a6444',
      accents: ['#3fa0a8', '#7f6bd6', '#e08a3a', '#7ee29a']
    },
    2: {
      wall: '#dcb98a', wallDark: '#c49f70', wallLight: '#ecd0a6',
      floor: '#a06b42', floorLine: '#855634', floorAlt: '#aa7449', trim: '#6b4a30',
      rugBase: '#3fa0a8', rugAccent: '#e9fffb', rugEdge: '#2a7078',
      blanket2: '#e9fffb', wood: '#7a563a', woodDark: '#5a3c26', woodLight: '#9a7048',
      accents: ['#b5462f', '#5a8fd6', '#e0a13a', '#7f6bd6']
    },
    3: {
      wall: '#e8d6b4', wallDark: '#d0bb95', wallLight: '#f5e8cd',
      floor: '#b07a4a', floorLine: '#97653a', floorAlt: '#ba8452', trim: '#7a5a3f',
      rugBase: '#7f6bd6', rugAccent: '#f3ecff', rugEdge: '#55449a',
      blanket2: '#bcdcff', wood: '#8a6444', woodDark: '#654628', woodLight: '#a87b55',
      accents: ['#3fa0a8', '#c9556a', '#d99a3a', '#4a8fd6']
    },
    4: {
      wall: '#5e4a7a', wallDark: '#4a3963', wallLight: '#705a92',
      floor: '#6b4a3a', floorLine: '#573a2e', floorAlt: '#755241', trim: '#ffcc66',
      rugBase: '#a8324a', rugAccent: '#ffd166', rugEdge: '#ffcc66',
      blanket2: '#ffd166', wood: '#6b4a30', woodDark: '#4a3020', woodLight: '#8a6444',
      accents: ['#3f6fd6', '#2f9a7a', '#c97a2a', '#8a5ad6']
    }
  };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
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

  // Генератор планировки дома: сид из номера участка (+ уровень), поэтому у каждого дома своя карта
  function buildHouseMap(house, city) {
    const level = clamp(house.level || 1, 1, 4);
    const plot = Math.max(0, Number(house.plot) || 0);
    const rng = mulberry32((Math.imul(plot + 1, 2654435761) ^ Math.imul(level, 40503) ^ 0x9e3779b9) >>> 0);
    const C = 14 + (level >= 2 ? 1 : 0) + (level >= 3 ? 1 : 0) + (level >= 4 ? 1 : 0);
    const R = level >= 3 ? 11 : 10;
    const W = C * TILE;
    const H = R * TILE;
    const WALL_H = 64;
    const th = ROOM_THEMES[level];
    const accent = th.accents[Math.floor(rng() * th.accents.length)];
    const doorX = clamp(1 + Math.floor((C - 2) / 2) + (Math.floor(rng() * 3) - 1), 1, C - 2);
    const k = (x, y) => `${x},${y}`;
    const solid = new Set();
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < C; x++) {
        if (x === 0 || x === C - 1 || y <= 1 || y === R - 1) solid.add(k(x, y));
      }
    }
    solid.delete(k(doorX, R - 1));

    const occ = new Set();
    occ.add(k(doorX, R - 2));
    occ.add(k(doorX, R - 3));
    const objects = [];
    const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
    const shuffle = (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const free = (x, y, w, h) => {
      if (x < 1 || y < 2 || x + w - 1 > C - 2 || y + h - 1 > R - 2) return false;
      for (let yy = y; yy < y + h; yy++) {
        for (let xx = x; xx < x + w; xx++) {
          if (occ.has(k(xx, yy)) || solid.has(k(xx, yy))) return false;
        }
      }
      return true;
    };
    const addObj = (type, tx, ty, tw, thh, extra) => {
      const o = Object.assign({ type, tx, ty, tw, th: thh }, extra || {});
      objects.push(o);
      for (let yy = ty; yy < ty + thh; yy++) {
        for (let xx = tx; xx < tx + tw; xx++) {
          occ.add(k(xx, yy));
          solid.add(k(xx, yy));
        }
      }
      return o;
    };
    const placeSomewhere = (type, tw, thh, ys, extra) => {
      const xs = shuffle(range(1, C - 1 - tw));
      for (const ty of ys) {
        for (const tx of xs) {
          if (free(tx, ty, tw, thh)) return addObj(type, tx, ty, tw, thh, extra);
        }
      }
      return null;
    };

    // Кровать — у стены, слева или справа
    const bedLeft = rng() < 0.5;
    const bed = addObj('bed', bedLeft ? 1 : C - 3, 2, 2, 2);

    // Печь или камин — у стены
    let fireObj = null;
    for (const tx of shuffle(range(1, C - 3))) {
      if (free(tx, 2, 2, 2)) {
        fireObj = addObj(level === 1 ? 'stove' : 'fireplace', tx, 2, 2, 2);
        break;
      }
    }
    if (!fireObj) fireObj = placeSomewhere(level === 1 ? 'stove' : 'fireplace', 2, 2, range(2, R - 3));

    // Лестница на второй этаж (3+ уровень)
    let stairs = null;
    if (level >= 3) {
      for (const tx of shuffle(range(1, C - 3))) {
        if (free(tx, 2, 2, 2)) {
          stairs = addObj('stairs', tx, 2, 2, 2);
          break;
        }
      }
      if (!stairs) stairs = placeSomewhere('stairs', 2, 2, range(2, R - 3));
    }

    // Место, где ищем монеты (зависит от уровня)
    let searchObj = bed;
    if (level === 2) {
      const sofa = placeSomewhere('sofa', 2, 1, shuffle(range(4, R - 3)).concat(shuffle(range(3, R - 3))));
      searchObj = sofa || bed;
    } else if (level === 3) {
      searchObj = stairs || bed;
    } else if (level === 4) {
      let trophy = null;
      for (const ty of [2, 3, 4]) {
        for (const tx of shuffle(range(1, C - 2))) {
          if (free(tx, ty, 1, 1)) {
            trophy = addObj('trophy', tx, ty, 1, 1);
            break;
          }
        }
        if (trophy) break;
      }
      searchObj = trophy || bed;
    }

    // Стол
    const table = placeSomewhere('table', 2, 1, shuffle(range(3, R - 3))) || placeSomewhere('table', 2, 1, range(2, R - 3));

    // Стол с чертежами для улучшения (только в своём доме и не на максимуме)
    // Ставим подальше от места поиска монет, чтобы подсказки не перекрывались
    let upgradeObj = null;
    if (house.isOwn && level < 4) {
      const cornerYs = shuffle([R - 2, R - 3, 3, 4, 2]);
      const cornerXs = shuffle([1, C - 2, 2, C - 3]);
      const nearSearch = (tx, ty) => searchObj
        && tx >= searchObj.tx - 2 && tx <= searchObj.tx + searchObj.tw + 1
        && ty >= searchObj.ty - 2 && ty <= searchObj.ty + searchObj.th + 1;
      for (let pass = 0; pass < 2 && !upgradeObj; pass++) {
        for (const ty of cornerYs) {
          for (const tx of cornerXs) {
            if (upgradeObj || !free(tx, ty, 1, 1)) continue;
            if (pass === 0 && nearSearch(tx, ty)) continue;
            upgradeObj = addObj('upgrade', tx, ty, 1, 1);
          }
        }
      }
    }

    // Доп. мебель — своя для каждого дома
    const pool = shuffle(['plant', 'chest', 'wardrobe', 'bookshelf', 'sofa', 'plant', 'chest']);
    const wantExtras = level;
    let extras = 0;
    for (const type of pool) {
      if (extras >= wantExtras) break;
      if (type === 'sofa' && searchObj && searchObj.type === 'sofa') continue;
      let o = null;
      if (type === 'bookshelf') o = placeSomewhere('bookshelf', 2, 1, [2, 3, 4]);
      else if (type === 'wardrobe') o = placeSomewhere('wardrobe', 1, 2, shuffle(range(2, R - 3)));
      else o = placeSomewhere(type, 1, 1, shuffle(range(2, R - 3)));
      if (o) extras++;
    }

    // Миски питомцев (декор, ходить можно)
    const bowls = [];
    for (const ty of [2, 3]) {
      for (const tx of shuffle(range(1, C - 2))) {
        if (bowls.length >= (level >= 3 ? 2 : 1)) break;
        if (!occ.has(k(tx, ty)) && !solid.has(k(tx, ty))) {
          bowls.push({ tx, ty });
          occ.add(k(tx, ty));
        }
      }
    }

    // Ковёр в центре комнаты
    const rugW = level >= 3 ? 128 : 104;
    const rugH = level >= 3 ? 64 : 56;
    const rug = {
      x: Math.round((W - rugW) / 2),
      y: Math.round((R - 1) * TILE - 14 - rugH),
      w: rugW,
      h: rugH,
      variant: Math.floor(rng() * 3)
    };

    // В домах игроков потайных комнат нет: тайники с головоломками спрятаны в зданиях города

    // Окна на задней стене
    const slotXs = [26, Math.round(W / 2 - 26), W - 80];
    const featureCenters = [];
    for (const o of objects) {
      if (o.ty === 2 && (o.type === 'stove' || o.type === 'fireplace' || o.type === 'stairs')) {
        featureCenters.push(o.tx * TILE + (o.tw * TILE) / 2);
      }
    }
    const wantWindows = level === 1 ? 1 : 2;
    const windows = [];
    for (const sx of shuffle(slotXs)) {
      if (windows.length >= wantWindows) break;
      const cx = sx + 26;
      if (featureCenters.some((fx) => Math.abs(fx - cx) < 42)) continue;
      if (level >= 4 && Math.abs(W / 2 - cx) < 42) continue;
      if (windows.some((w) => Math.abs(w.x - sx) < 60)) continue;
      windows.push({ x: sx, y: 10, w: 52, h: 40 });
    }
    windows.sort((a, b) => a.x - b.x);

    // Декор на стене: картины, часы, трофеи
    const wallDecor = [];
    const wallBusy = windows.map((w) => [w.x - 6, w.x + w.w + 6]);
    if (level >= 4) wallBusy.push([W / 2 - 30, W / 2 + 30]);
    const decorSlots = shuffle([92, 128, 164, 200, 236, 272, 308, 344, 380, 416].filter((x) => x + 42 < W - 10));
    const addWall = (type, w, h, extra) => {
      for (const x of decorSlots) {
        if (x + w > W - 12) continue;
        if (wallBusy.some(([a, b]) => x < b + 6 && x + w > a - 6)) continue;
        wallDecor.push(Object.assign({ type, x, y: type === 'clock' ? 14 : 16, w, h }, extra || {}));
        wallBusy.push([x, x + w]);
        return true;
      }
      return false;
    };
    if (level === 2) {
      addWall('picture', 32, 24, { variant: Math.floor(rng() * 3) });
    } else if (level === 3) {
      addWall('picture', 32, 24, { variant: Math.floor(rng() * 3) });
      if (rng() < 0.6) addWall('clock', 22, 22);
    } else if (level === 4) {
      addWall('trophies', 42, 26);
      addWall('picture', 30, 22, { variant: Math.floor(rng() * 3) });
      addWall('picture', 26, 20, { variant: Math.floor(rng() * 3) });
    }
    const chandelier = level >= 4 ? { x: Math.round(W / 2), y: 0 } : null;

    // Точка огня
    let fire = null;
    if (fireObj) {
      if (fireObj.type === 'stove') fire = { x: fireObj.tx * TILE + 32, y: fireObj.ty * TILE + 45, kind: 'stove' };
      else fire = { x: fireObj.tx * TILE + 32, y: fireObj.ty * TILE + 58, kind: 'fireplace' };
    }

    return {
      plot, level, C, R, W, H, WALL_H, th, accent, doorX, solid, objects, wallDecor, windows, rug, bowls,
      chandelier, fire, searchObj, upgradeObj, table, secretObj: null,
      spawn: { x: (doorX + 0.5) * TILE, y: (R - 2) * TILE + 22 },
      door: { x: (doorX + 0.5) * TILE, y: (R - 1) * TILE + 16 }
    };
  }

  // ---------- Потайная комната: тёмный склеп с алтарём-головоломкой ----------
  const SECRET_THEME = {
    wall: '#2f2a4a', wallDark: '#241f3a', wallLight: '#3d3760',
    floor: '#2a2440', floorLine: '#1f1a31', floorAlt: '#302a49', trim: '#6b5a9a',
    rugBase: '#4a2f7a', rugAccent: '#c9a2ff', rugEdge: '#2f1f4f',
    blanket2: '#7ef0ff', wood: '#4a3a5a', woodDark: '#2f2440', woodLight: '#6a5680',
    accents: ['#c9a2ff', '#7ef0ff', '#ff92b3', '#ffcc66']
  };

  function buildSecretMap(ctx) {
    const C = 11;
    const R = 8;
    const W = C * TILE;
    const H = R * TILE;
    const WALL_H = 64;
    const th = SECRET_THEME;
    const accent = ctx.accent || '#c9a2ff';
    const doorX = Math.floor(C / 2);
    const k = (x, y) => `${x},${y}`;
    const solid = new Set();
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < C; x++) {
        if (x === 0 || x === C - 1 || y <= 1 || y === R - 1) solid.add(k(x, y));
      }
    }
    solid.delete(k(doorX, R - 1));
    const objects = [];
    const addSolid = (type, tx, ty, tw, thh, extra) => {
      const o = Object.assign({ type, tx, ty, tw, th: thh }, extra || {});
      objects.push(o);
      for (let yy = ty; yy < ty + thh; yy++) {
        for (let xx = tx; xx < tx + tw; xx++) solid.add(k(xx, yy));
      }
      return o;
    };
    const addDecor = (type, tx, ty) => {
      const o = { type, tx, ty, tw: 1, th: 1 };
      objects.push(o);
      return o;
    };
    // алтарь с головоломкой — в центре у стены
    const altarObj = addSolid('altar', doorX - 1, 2, 2, 1);
    addSolid('chest', 1, 2, 1, 1);
    addSolid('chest', C - 2, 2, 1, 1);
    addDecor('candles', 2, 2);
    addDecor('candles', C - 3, 2);
    addDecor('candles', 1, R - 3);
    addDecor('candles', C - 2, R - 3);
    const rugW = 112;
    const rugH = 52;
    const rug = {
      x: Math.round((W - rugW) / 2),
      y: Math.round((R - 1) * TILE - 16 - rugH),
      w: rugW,
      h: rugH,
      variant: 0
    };
    const wallDecor = [
      { type: 'cobweb', x: 6, y: 6, w: 34, h: 28 },
      { type: 'cobweb', x: W - 40, y: 6, w: 34, h: 28 },
      { type: 'runes', x: Math.round(W / 2) - 34, y: 12, w: 68, h: 26 }
    ];
    return {
      kind: 'secret', building: ctx.building || null, plot: ctx.plot || 0, level: ctx.level || 1, wallStyle: 0, C, R, W, H, WALL_H, th, accent, doorX, solid,
      objects, wallDecor, windows: [], rug, bowls: [], chandelier: null, fire: null,
      searchObj: null, upgradeObj: null, table: null, altarObj, secretObj: null,
      spawn: { x: (doorX + 0.5) * TILE, y: (R - 2) * TILE + 22 },
      door: { x: (doorX + 0.5) * TILE, y: (R - 1) * TILE + 16 }
    };
  }

  // ---------- Внутренности зданий: у каждого заведения своя комната ----------
  const BUILDING_THEMES = {
    cafe:    { wall: '#8a4b3a', wallDark: '#6f3a2c', wallLight: '#a35c48', floor: '#c98f5e', floorLine: '#b07a4c', floorAlt: '#d39a68', trim: '#5a3426', rugBase: '#b5462f', rugAccent: '#ffcc66', rugEdge: '#7a2f22', blanket2: '#ffcc66', wood: '#6b4a30', woodDark: '#4f3420', woodLight: '#8a6444', accents: ['#ffcc66', '#ff6b6b', '#7ee29a'] },
    bakery:  { wall: '#9c6b4a', wallDark: '#82573a', wallLight: '#b57f5c', floor: '#e0b98a', floorLine: '#c9a172', floorAlt: '#e8c496', trim: '#6b4630', rugBase: '#c96a4a', rugAccent: '#fff3c4', rugEdge: '#8a3f2a', blanket2: '#fff3c4', wood: '#8a6444', woodDark: '#654628', woodLight: '#a87b55', accents: ['#ffcc66', '#ff9f6b', '#ffd166'] },
    shop:    { wall: '#7a4a5a', wallDark: '#633a48', wallLight: '#91596b', floor: '#d9c7cf', floorLine: '#c2aeb7', floorAlt: '#e2d2d9', trim: '#4f2f3a', rugBase: '#ff8fa3', rugAccent: '#ffffff', rugEdge: '#c95a72', blanket2: '#ffffff', wood: '#8a6a5a', woodDark: '#5f463a', woodLight: '#a8856f', accents: ['#ff92b3', '#7ec8ff', '#ffcc66'] },
    library: { wall: '#4b3f6b', wallDark: '#3b3156', wallLight: '#5e5182', floor: '#b08a55', floorLine: '#987447', floorAlt: '#bb9560', trim: '#3a2a4f', rugBase: '#7f6bd6', rugAccent: '#f3ecff', rugEdge: '#55449a', blanket2: '#f3ecff', wood: '#6b4a30', woodDark: '#4a3020', woodLight: '#8a6444', accents: ['#c39bff', '#ffcc66', '#7ec8ff'] },
    school:  { wall: '#5a6b4a', wallDark: '#48573b', wallLight: '#6f825c', floor: '#c9b27a', floorLine: '#b29b66', floorAlt: '#d4bd86', trim: '#3f4a33', rugBase: '#3f8f6a', rugAccent: '#ffd166', rugEdge: '#2a5f47', blanket2: '#ffd166', wood: '#8a6444', woodDark: '#654628', woodLight: '#a87b55', accents: ['#ffd166', '#7ee29a', '#ff92b3'] },
    petshop: { wall: '#2f6f7f', wallDark: '#255a67', wallLight: '#3f8697', floor: '#8fd3c7', floorLine: '#79bcb0', floorAlt: '#9ddcd1', trim: '#1f4650', rugBase: '#3fa0a8', rugAccent: '#e9fffb', rugEdge: '#2a7078', blanket2: '#e9fffb', wood: '#7a5a44', woodDark: '#563c2c', woodLight: '#9a775c', accents: ['#7ee29a', '#ffcc66', '#ff92b3'] },
    clinic:  { wall: '#4a7f8f', wallDark: '#3c6875', wallLight: '#5d95a6', floor: '#dfe9ec', floorLine: '#c8d5d9', floorAlt: '#e8f1f4', trim: '#2f4f59', rugBase: '#7ec8ff', rugAccent: '#ffffff', rugEdge: '#4a8fc9', blanket2: '#ffffff', wood: '#8a9aa8', woodDark: '#5f6f7d', woodLight: '#a9b8c5', accents: ['#ff8fa3', '#7ec8ff', '#7ee29a'] },
    cinema:  { wall: '#3b2f7a', wallDark: '#2d245f', wallLight: '#4d3f95', floor: '#8a2f3a', floorLine: '#722530', floorAlt: '#963744', trim: '#241a4a', rugBase: '#b5462f', rugAccent: '#ffd166', rugEdge: '#7a2f22', blanket2: '#ffd166', wood: '#5a3a44', woodDark: '#3a242c', woodLight: '#7a5260', accents: ['#ffd166', '#ff6b6b', '#7ec8ff'] },
    mall:    { wall: '#5e3a6e', wallDark: '#4a2d58', wallLight: '#734a86', floor: '#d6c7dd', floorLine: '#bfaec8', floorAlt: '#e0d3e6', trim: '#3a2447', rugBase: '#bf8fbf', rugAccent: '#ffffff', rugEdge: '#8a5f9a', blanket2: '#ffffff', wood: '#7a5a6e', woodDark: '#553c4c', woodLight: '#9a7790', accents: ['#ffe0ff', '#ffcc66', '#7ec8ff'] },
    bank:    { wall: '#4a4a52', wallDark: '#3a3a42', wallLight: '#5e5e68', floor: '#d8d2c4', floorLine: '#c0baac', floorAlt: '#e1dbce', trim: '#2f2f36', rugBase: '#a8324a', rugAccent: '#ffd166', rugEdge: '#7a2033', blanket2: '#ffd166', wood: '#6b5a4a', woodDark: '#4a3c30', woodLight: '#8a7764', accents: ['#ffcc66', '#ffd166', '#7ee29a'] },
    post:    { wall: '#3a5a8a', wallDark: '#2c466d', wallLight: '#4b6fa3', floor: '#b9cde0', floorLine: '#a2b8ce', floorAlt: '#c5d7e8', trim: '#223a5c', rugBase: '#3a5a8a', rugAccent: '#ffd166', rugEdge: '#223a5c', blanket2: '#ffd166', wood: '#6b5a44', woodDark: '#4a3c2c', woodLight: '#8a765c', accents: ['#ffd166', '#ff6b6b', '#7ec8ff'] },
    oddshop: { wall: '#3a2a5e', wallDark: '#2b1f47', wallLight: '#4d3a7a', floor: '#3f3260', floorLine: '#2f254a', floorAlt: '#463a6a', trim: '#7ef0ff', rugBase: '#5a3a9a', rugAccent: '#7ef0ff', rugEdge: '#2f1f4f', blanket2: '#ff92b3', wood: '#4a3a6a', woodDark: '#2f2447', woodLight: '#6a5690', accents: ['#c9a2ff', '#7ef0ff', '#ff92b3', '#ffcc66'] }
  };

  const NPC_LOOKS = {
    cafe:    { hair: '#5a3b28', shirt: '#b5462f', apron: '#f3ead8' },
    bakery:  { hair: '#8a5a3a', shirt: '#ffcc66', apron: '#fff3e0', hat: '#ffffff' },
    shop:    { hair: '#3b2c22', shirt: '#ff8fa3', apron: '#ffe0e0' },
    library: { hair: '#6b5a8a', shirt: '#7f6bd6', apron: '#f3ecff' },
    school:  { hair: '#5a4a3a', shirt: '#3f8f6a', apron: null },
    petshop: { hair: '#3b2c22', shirt: '#3fa0a8', apron: '#e9fffb' },
    clinic:  { hair: '#4a4a52', shirt: '#ffffff', apron: '#dfe9ec' },
    cinema:  { hair: '#2a1b3a', shirt: '#b5462f', apron: '#ffd166' },
    mall:    { hair: '#6b3a6b', shirt: '#bf8fbf', apron: '#ffe0ff' },
    bank:    { hair: '#3a3a42', shirt: '#4a4a52', apron: '#ffcc66' },
    post:    { hair: '#3a2c22', shirt: '#3a5a8a', apron: '#ffd166', hat: '#3a5a8a' },
    oddshop: { hair: '#c9a2ff', shirt: '#5a3a9a', apron: '#7ef0ff', hat: '#2f1f4f' }
  };

  const BUILDING_LAYOUTS = {
    cafe:    { C: 15, R: 10, wallStyle: 1, windows: 2, items: [['cafeTable', 1, 1, 3, 'floor'], ['plant', 1, 1, 2, 'any'], ['sofa', 2, 1, 1, 'any']] },
    bakery:  { C: 14, R: 10, wallStyle: 1, windows: 2, items: [['stove', 2, 2, 1, 'back'], ['cafeTable', 1, 1, 2, 'floor'], ['shelf', 2, 1, 1, 'any'], ['plant', 1, 1, 1, 'any']] },
    shop:    { C: 14, R: 10, wallStyle: 2, windows: 2, items: [['shelf', 2, 1, 3, 'any'], ['plant', 1, 1, 1, 'any'], ['chest', 1, 1, 1, 'floor']] },
    library: { C: 16, R: 10, wallStyle: 3, windows: 2, items: [['bookshelf', 2, 1, 4, 'back'], ['table', 2, 1, 2, 'floor'], ['plant', 1, 1, 1, 'any']] },
    school:  { C: 16, R: 11, wallStyle: 3, windows: 2, counterTw: 2, decor: [{ type: 'board', y: 12, w: 108, h: 42, center: true }], items: [['desk', 1, 1, 6, 'floor'], ['bookshelf', 2, 1, 1, 'any'], ['plant', 1, 1, 1, 'any']] },
    petshop: { C: 15, R: 10, wallStyle: 3, windows: 2, pets: ['cat', 'dog'], items: [['cage', 1, 1, 3, 'any'], ['shelf', 2, 1, 2, 'any'], ['plant', 1, 1, 1, 'any']] },
    clinic:  { C: 14, R: 10, wallStyle: 2, windows: 2, pets: ['cat'], items: [['bed', 2, 2, 1, 'back'], ['shelf', 2, 1, 1, 'any'], ['cage', 1, 1, 1, 'any'], ['plant', 1, 1, 1, 'any']] },
    cinema:  { C: 15, R: 11, wallStyle: 4, windows: 0, decor: [{ type: 'screen', y: 10, w: 140, h: 44, center: true }], items: [['seat', 1, 1, 8, 'floor'], ['plant', 1, 1, 2, 'any']] },
    mall:    { C: 16, R: 11, wallStyle: 2, windows: 2, items: [['shelf', 2, 1, 3, 'any'], ['sofa', 2, 1, 1, 'floor'], ['plant', 1, 1, 3, 'any']] },
    bank:    { C: 15, R: 10, wallStyle: 2, windows: 2, items: [['chest', 1, 1, 2, 'any'], ['desk', 1, 1, 2, 'floor'], ['plant', 1, 1, 2, 'any']] },
    post:    { C: 14, R: 10, wallStyle: 2, windows: 2, items: [['shelf', 2, 1, 2, 'any'], ['chest', 1, 1, 2, 'any'], ['desk', 1, 1, 1, 'floor']] },
    oddshop: { C: 14, R: 10, wallStyle: 0, windows: 0, pets: ['__strange__'], decor: [{ type: 'jars', y: 14, w: 76, h: 30, center: true }], items: [['shelf', 2, 1, 2, 'any'], ['cage', 1, 1, 2, 'any'], ['candles', 1, 1, 2, 'decor']] }
  };

  function buildBuildingMap(ctx) {
    const type = ctx.type || 'cafe';
    const spec = BUILDING_LAYOUTS[type] || BUILDING_LAYOUTS.cafe;
    const C = spec.C;
    const R = spec.R;
    const W = C * TILE;
    const H = R * TILE;
    const WALL_H = 64;
    const th = BUILDING_THEMES[type] || BUILDING_THEMES.cafe;
    const accent = th.accents[0];
    const rng = mulberry32((hashStr(`${type}:${ctx.id || type}`) ^ 0x51ed270b) >>> 0);
    const doorX = Math.floor(C / 2);
    const k = (x, y) => `${x},${y}`;
    const solid = new Set();
    for (let y = 0; y < R; y++) {
      for (let x = 0; x < C; x++) {
        if (x === 0 || x === C - 1 || y <= 1 || y === R - 1) solid.add(k(x, y));
      }
    }
    solid.delete(k(doorX, R - 1));

    const occ = new Set();
    // коридор от двери к стойке — всегда свободен
    for (let y = 2; y <= R - 2; y++) occ.add(k(doorX, y));
    occ.add(k(doorX - 1, 4));
    occ.add(k(doorX + 1, 4));

    const objects = [];
    const range = (a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
    const shuffle = (arr) => {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const free = (x, y, w, h) => {
      if (x < 1 || y < 2 || x + w - 1 > C - 2 || y + h - 1 > R - 2) return false;
      for (let yy = y; yy < y + h; yy++) {
        for (let xx = x; xx < x + w; xx++) {
          if (occ.has(k(xx, yy)) || solid.has(k(xx, yy))) return false;
        }
      }
      return true;
    };
    const addObj = (type2, tx, ty, tw, thh, extra, isDecor) => {
      const o = Object.assign({ type: type2, tx, ty, tw, th: thh }, extra || {});
      objects.push(o);
      for (let yy = ty; yy < ty + thh; yy++) {
        for (let xx = tx; xx < tx + tw; xx++) {
          occ.add(k(xx, yy));
          if (!isDecor) solid.add(k(xx, yy));
        }
      }
      return o;
    };
    const placeSomewhere = (type2, tw, thh, ys, extra, isDecor) => {
      const xs = shuffle(range(1, C - 1 - tw));
      for (const ty of ys) {
        for (const tx of xs) {
          if (free(tx, ty, tw, thh)) return addObj(type2, tx, ty, tw, thh, extra, isDecor);
        }
      }
      return null;
    };

    // Стойка (или стол) в центре, за ней — NPC
    const counterTw = spec.counterTw || 3;
    const counterTx = doorX - Math.floor(counterTw / 2);
    const counterObj = addObj('counter', counterTx, 3, counterTw, 1, { role: type });
    const npcObj = addObj('npc', doorX, 2, 1, 1, { role: type });

    // Мебель по типу заведения
    const floorRows = shuffle(range(5, R - 2));
    const backRows = shuffle([2, 3, 4].filter((y) => y <= R - 2)).concat(shuffle(range(5, R - 2)));
    const anyRows = shuffle(range(2, R - 2));
    let fire = null;
    for (const [type2, tw, thh, count, zone] of spec.items || []) {
      for (let i = 0; i < count; i++) {
        const rows = zone === 'floor' ? floorRows : zone === 'back' ? backRows : anyRows;
        const o = placeSomewhere(type2, tw, thh, rows, null, zone === 'decor');
        if (o && type2 === 'stove') {
          fire = { x: o.tx * TILE + 32, y: o.ty * TILE + 45, kind: 'stove' };
        }
      }
    }

    // Питомцы, которые гуляют по заведению (зоомагазин, ветклиника, лавка чудес)
    const pets = [];
    if (spec.pets) {
      for (const p of spec.pets) {
        if (p === '__strange__') {
          const ids = shuffle(Object.keys(STRANGE_SPRITES)).slice(0, 4);
          pets.push(...ids);
        } else {
          pets.push(p);
        }
      }
    }

    // Декор на стене (доска, экран, полка с банками) и окна
    const wallDecor = [];
    const wallBusy = [];
    for (const d of spec.decor || []) {
      const x = d.center ? Math.round((W - d.w) / 2) : d.x;
      wallDecor.push({ type: d.type, x, y: d.y, w: d.w, h: d.h, variant: Math.floor(rng() * 3) });
      wallBusy.push([x - 8, x + d.w + 8]);
    }
    const slotXs = [26, Math.round(W / 2 - 26), W - 80];
    const windows = [];
    const wantWindows = spec.windows === undefined ? 2 : spec.windows;
    for (const sx of shuffle(slotXs)) {
      if (windows.length >= wantWindows) break;
      if (wallBusy.some(([a, b]) => sx < b && sx + 52 > a)) continue;
      if (windows.some((w) => Math.abs(w.x - sx) < 60)) continue;
      windows.push({ x: sx, y: 10, w: 52, h: 40 });
    }
    windows.sort((a, b) => a.x - b.x);

    const rugW = 112;
    const rugH = 48;
    const rug = {
      x: Math.round((W - rugW) / 2),
      y: Math.round((R - 1) * TILE - 16 - rugH),
      w: rugW,
      h: rugH,
      variant: Math.floor(rng() * 3)
    };

    // Клетки, до которых можно дойти от входа: люк ставим только туда, куда реально подойти
    const reach = new Set();
    {
      const startKey = k(doorX, R - 2);
      if (!solid.has(startKey)) {
        const queue = [[doorX, R - 2]];
        reach.add(startKey);
        for (let head = 0; head < queue.length; head++) {
          const [cx, cy] = queue[head];
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = cx + dx;
            const ny = cy + dy;
            if (nx < 1 || nx > C - 2 || ny < 2 || ny > R - 2) continue;
            const nk = k(nx, ny);
            if (solid.has(nk) || reach.has(nk)) continue;
            reach.add(nk);
            queue.push([nx, ny]);
          }
        }
      }
    }

    // Потайной люк в полу: в каждом здании свой тайник с головоломкой
    let secretObj = null;
    const onRug = (tx, ty) => {
      const cx = (tx + 0.5) * TILE;
      const cy = (ty + 0.5) * TILE;
      return cx >= rug.x - 10 && cx <= rug.x + rug.w + 10 && cy >= rug.y - 10 && cy <= rug.y + rug.h + 10;
    };
    const nearDoor = (tx, ty) => Math.abs(tx - doorX) <= 1 && ty >= R - 4;
    const nearObj = (o, tx, ty) => o && tx >= o.tx - 1 && tx <= o.tx + o.tw && ty >= o.ty - 1 && ty <= o.ty + o.th;
    const adjReachable = (tx, ty) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => reach.has(k(tx + dx, ty + dy)));
    const hatchSpots = shuffle([1, C - 2, 2, C - 3]).flatMap((tx) => shuffle([2, 3, R - 3, 4, R - 4, R - 5]).map((ty) => [tx, ty]));
    for (const [tx, ty] of hatchSpots) {
      if (secretObj) break;
      if (!free(tx, ty, 1, 1)) continue;
      if (onRug(tx, ty) || nearDoor(tx, ty)) continue;
      if (nearObj(counterObj, tx, ty) || nearObj(npcObj, tx, ty)) continue;
      if (!adjReachable(tx, ty)) continue;
      secretObj = addObj('hatch', tx, ty, 1, 1);
    }
    if (!secretObj) {
      for (const ty of shuffle(range(2, R - 3))) {
        for (const tx of shuffle(range(1, C - 2))) {
          if (secretObj) break;
          if (free(tx, ty, 1, 1) && !nearDoor(tx, ty) && adjReachable(tx, ty)) secretObj = addObj('hatch', tx, ty, 1, 1);
        }
      }
    }

    return {
      kind: 'building', buildingType: type, plot: (hashStr(type) % 89) + 1, level: 1, wallStyle: spec.wallStyle || 1,
      C, R, W, H, WALL_H, th, accent, doorX, solid, objects, wallDecor, windows, rug, bowls: [],
      chandelier: type === 'mall' ? { x: Math.round(W / 2), y: 0 } : null,
      fire, searchObj: null, upgradeObj: null, table: null, secretObj, counterObj, npcObj, pets,
      spawn: { x: (doorX + 0.5) * TILE, y: (R - 2) * TILE + 22 },
      door: { x: (doorX + 0.5) * TILE, y: (R - 1) * TILE + 16 }
    };
  }

  function drawHouseRug(ctx, rug, th, accent, variant) {
    const { x, y, w, h } = rug;
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    r(x, y, w, h, th.rugBase);
    r(x, y, w, 2, 'rgba(255,255,255,.18)');
    r(x, y + h - 2, w, 2, 'rgba(0,0,0,.25)');
    r(x + 4, y + 4, w - 8, 3, th.rugAccent);
    r(x + 4, y + h - 7, w - 8, 3, th.rugAccent);
    r(x + 4, y + 4, 3, h - 8, th.rugAccent);
    r(x + w - 7, y + 4, 3, h - 8, th.rugAccent);
    if (variant === 0) {
      const cx = x + w / 2;
      const cy = y + h / 2;
      for (let i = 0; i < 3; i++) {
        const s = 20 - i * 6;
        const col = i % 2 ? th.rugAccent : accent;
        r(cx - s, cy - 2, s * 2, 4, col);
        r(cx - 2, cy - s * 0.6, 4, s * 1.2, col);
      }
    } else if (variant === 1) {
      for (let sx = x + 16; sx < x + w - 12; sx += 16) r(sx, y + 11, 5, h - 22, th.rugAccent);
    } else {
      for (let yy = y + 12; yy < y + h - 8; yy += 12) {
        for (let xx = x + 14; xx < x + w - 10; xx += 14) {
          if ((((xx + yy) / 2) | 0) % 2 === 0) r(xx, yy, 6, 6, accent);
        }
      }
    }
    for (let fx = x + 6; fx < x + w - 4; fx += 8) {
      r(fx, y - 3, 3, 3, th.rugAccent);
      r(fx, y + h, 3, 3, th.rugAccent);
    }
  }

  function drawHouseWallDecor(ctx, d, th, accent) {
    const r = (a, b, c, d2, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d2); };
    const x = d.x;
    const y = d.y;
    if (d.type === 'picture') {
      const frame = th === ROOM_THEMES[4] ? '#ffd166' : th.woodDark;
      const inner = ['#3fa0a8', '#2f6f55', '#7a2f3a'][d.variant % 3];
      r(x, y, d.w, d.h, frame);
      r(x + 3, y + 3, d.w - 6, d.h - 6, inner);
      r(x + 5, y + d.h - 9, d.w - 10, 4, 'rgba(0,0,0,.28)');
      r(x + d.w - 11, y + 5, 4, 4, 'rgba(255,255,255,.5)');
      r(x + 7, y + 6, 5, 5, accent);
    } else if (d.type === 'clock') {
      r(x, y, d.w, d.h, th.woodDark);
      r(x + 3, y + 3, d.w - 6, d.h - 6, '#f3ead8');
      r(x + Math.floor(d.w / 2) - 1, y + 5, 2, Math.floor(d.h / 2) - 4, '#3b2c22');
      r(x + Math.floor(d.w / 2) - 1, y + Math.floor(d.h / 2) - 1, 7, 2, '#3b2c22');
      r(x + Math.floor(d.w / 2) - 1, y + Math.floor(d.h / 2) - 1, 2, 2, '#c94a3a');
    } else if (d.type === 'trophies') {
      r(x, y + 20, 42, 3, th.woodDark);
      r(x, y + 20, 42, 1, th.woodLight);
      r(x + 4, y + 22, 3, 4, th.woodDark);
      r(x + 35, y + 22, 3, 4, th.woodDark);
      r(x + 6, y + 8, 9, 12, '#ffd166');
      r(x + 8, y + 4, 5, 4, '#ffd166');
      r(x + 4, y + 11, 2, 5, '#ffd166');
      r(x + 15, y + 11, 2, 5, '#ffd166');
      r(x + 7, y + 19, 7, 2, '#c9a24a');
      r(x + 22, y + 10, 9, 10, '#c9cfdb');
      r(x + 24, y + 6, 5, 4, '#c9cfdb');
      r(x + 23, y + 19, 7, 2, '#9aa3b5');
    } else if (d.type === 'cobweb') {
      ctx.save();
      ctx.strokeStyle = 'rgba(220,225,240,.42)';
      ctx.lineWidth = 1;
      for (const a of [0.32, 0.62, 0.92]) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + d.w * a, y + d.h * a);
        ctx.stroke();
      }
      for (const kk of [0.34, 0.64, 0.94]) {
        ctx.beginPath();
        ctx.moveTo(x + d.w * kk, y);
        ctx.lineTo(x + d.w * kk * 0.72, y + d.h * kk * 0.72);
        ctx.lineTo(x, y + d.h * kk);
        ctx.stroke();
      }
      ctx.restore();
    } else if (d.type === 'runes') {
      r(x, y, d.w, d.h, '#241a3a');
      r(x + 2, y + 2, d.w - 4, d.h - 4, '#3a2f5e');
      const glyphs = ['#7ef0ff', '#c9a2ff', '#ff92b3', '#ffcc66', '#7ef0ff'];
      for (let i = 0; i < 5; i++) {
        const gx = x + 8 + i * 11;
        const col = glyphs[i];
        r(gx, y + 7, 2, 12, col);
        r(gx + 3, y + 9, 4, 2, col);
        r(gx + 3, y + 15, 4, 2, col);
        r(gx, y + 11, 5, 2, col);
      }
    } else if (d.type === 'board') {
      r(x - 4, y - 4, d.w + 8, d.h + 8, '#6b4a30');
      r(x - 4, y - 4, d.w + 8, 3, '#8a6444');
      r(x, y, d.w, d.h, '#2f4a3a');
      r(x + 2, y + 2, d.w - 4, d.h - 4, '#355445');
      r(x + 8, y + 9, 14, 2, '#e9efff');
      r(x + 8, y + 15, 8, 2, '#e9efff');
      r(x + 20, y + 15, 8, 2, '#e9efff');
      r(x + 34, y + 9, 10, 2, '#ffd166');
      r(x + 34, y + 15, 10, 2, '#ffd166');
      r(x + 50, y + 12, 12, 2, '#e9efff');
      r(x + 8, y + 25, 30, 2, '#93a5c6');
      r(x + 8, y + 30, 20, 2, '#93a5c6');
      r(x + 70, y + 26, 18, 2, '#ff92b3');
      r(x + d.w - 16, y + d.h - 8, 10, 3, '#e9efff');
    } else if (d.type === 'screen') {
      r(x - 5, y - 5, d.w + 10, d.h + 10, '#1a1428');
      r(x - 2, y - 2, d.w + 4, d.h + 4, '#2a2233');
      r(x, y, d.w, d.h, '#7ec8ff');
      r(x, y, d.w, 12, '#9ad6ff');
      r(x, y + d.h - 16, d.w, 16, '#2f6f55');
      r(x, y + d.h - 22, d.w, 6, '#3f8f62');
      r(x + d.w - 26, y + 7, 11, 11, '#ffe08a');
      r(x + 18, y + d.h - 34, 12, 18, '#ff92b3');
      r(x + 21, y + d.h - 40, 6, 6, '#f0c39a');
      r(x + 54, y + d.h - 30, 10, 14, '#7f6bd6');
      r(x + 57, y + d.h - 35, 4, 5, '#f0c39a');
      r(x + 92, y + d.h - 28, 9, 12, '#7ee29a');
      for (let yy = y + 3; yy < y + d.h; yy += 6) r(x, yy, d.w, 1, 'rgba(0,0,0,.12)');
    } else if (d.type === 'jars') {
      r(x, y + d.h - 4, d.w, 4, th.woodDark);
      r(x, y + d.h - 4, d.w, 1, th.woodLight);
      const cols = ['#c9a2ff', '#7ef0ff', '#ff92b3', '#ffcc66'];
      for (let i = 0; i < 4; i++) {
        const jx = x + 5 + i * 18;
        r(jx, y + 9, 12, 16, '#2a2244');
        r(jx + 1, y + 10, 10, 14, cols[i]);
        r(jx + 3, y + 13, 3, 4, 'rgba(255,255,255,.5)');
        r(jx + 2, y + 6, 8, 4, '#9aa3b5');
        r(jx + 4, y + 3, 4, 3, '#c9cfdb');
      }
    }
  }

  function drawHouseObject(ctx, o, map) {
    const x = o.tx * TILE;
    const y = o.ty * TILE;
    const w = o.tw * TILE;
    const h = o.th * TILE;
    const th = map.th;
    const accent = map.accent;
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };

    if (o.type === 'bed') {
      r(x + 6, y + h - 8, w - 10, 7, 'rgba(0,0,0,.22)');
      r(x + 4, y + 2, w - 8, 22, th.woodDark);
      r(x + 4, y + 2, w - 8, 3, th.woodLight);
      r(x + 2, y + 18, 6, 10, th.woodDark);
      r(x + w - 8, y + 18, 6, 10, th.woodDark);
      r(x + 6, y + 24, w - 12, h - 32, '#f3ead8');
      r(x + 9, y + 26, 20, 10, '#ffffff');
      r(x + 10, y + 27, 18, 2, '#e3dccb');
      if (map.level >= 3) {
        r(x + 33, y + 26, 20, 10, '#ffffff');
        r(x + 34, y + 27, 18, 2, '#e3dccb');
      }
      const by = y + 36;
      r(x + 8, by, w - 16, h - 44, accent);
      r(x + 8, by, w - 16, 4, th.blanket2);
      r(x + 8, by + 4, w - 16, 2, 'rgba(0,0,0,.14)');
      r(x + 8, by, 4, h - 44, shadeHex(accent, -0.22));
      r(x + w - 12, by, 4, h - 44, shadeHex(accent, -0.22));
      r(x + 8, y + h - 8, 5, 6, th.woodDark);
      r(x + w - 13, y + h - 8, 5, 6, th.woodDark);
    } else if (o.type === 'stove') {
      const x0 = x + 12;
      r(x + 6, y + h - 6, 52, 5, 'rgba(0,0,0,.22)');
      r(x0 + 14, y - 16, 12, 32, '#9aa3b5');
      r(x0 + 12, y - 18, 16, 4, '#7d8699');
      r(x0 + 14, y - 14, 3, 28, 'rgba(255,255,255,.22)');
      r(x0, y + 14, 40, 44, '#c9cfdb');
      r(x0, y + 14, 40, 5, '#e6ebf3');
      r(x0 + 30, y + 19, 10, 39, '#aab2c2');
      r(x0, y + 54, 40, 6, '#7d8699');
      r(x0 + 6, y + 22, 26, 26, '#241a1e');
      r(x0 + 6, y + 22, 26, 3, '#3a2a2e');
      r(x0 + 32, y + 30, 4, 4, '#ffcc66');
      r(x0 + 2, y + 18, 3, 36, 'rgba(255,255,255,.18)');
    } else if (o.type === 'fireplace') {
      const x0 = x + 4;
      r(x0 + 2, y + h - 5, 56, 5, 'rgba(0,0,0,.22)');
      r(x0, y + 4, 56, 58, '#8a4a3a');
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 5; col++) {
          const bx = x0 + col * 12 - (row % 2) * 6;
          const by = y + 8 + row * 8;
          const bx2 = Math.max(x0, bx);
          const bw = Math.min(11, x0 + 56 - bx2);
          if (bw > 0) r(bx2, by, bw, 6, (row + col) % 2 ? '#8a4a3a' : '#7c4033');
        }
      }
      r(x0 - 4, y, 64, 6, th.woodDark);
      r(x0 - 4, y, 64, 2, th.woodLight);
      if (map.level >= 4) r(x0 - 4, y + 4, 64, 2, '#ffcc66');
      r(x0 + 14, y + 22, 28, 38, '#241a1e');
      r(x0 + 14, y + 22, 28, 4, '#3a2a2e');
      r(x0 + 14, y + 56, 28, 4, '#3a2a2e');
      if (map.level >= 3) {
        r(x0 + 6, y - 12, 11, 12, '#5a3b28');
        r(x0 + 8, y - 10, 7, 6, '#f3ead8');
      }
      if (map.level >= 4) {
        r(x0 + 44, y - 12, 8, 11, '#ffd166');
        r(x0 + 46, y - 17, 4, 5, '#ffd166');
        r(x0 + 43, y - 9, 2, 4, '#ffd166');
        r(x0 + 51, y - 9, 2, 4, '#ffd166');
      }
    } else if (o.type === 'table') {
      r(x + 10, y + 22, 44, 4, 'rgba(0,0,0,.2)');
      r(x + 8, y + 18, 5, 10, th.woodDark);
      r(x + 51, y + 18, 5, 10, th.woodDark);
      r(x + 6, y + 6, 52, 14, th.wood);
      r(x + 6, y + 6, 52, 3, th.woodLight);
      r(x + 6, y + 17, 52, 3, th.woodDark);
      if (map.level <= 2) {
        r(x + 28, y + 2, 8, 4, '#3b4a6b');
        r(x + 23, y - 6, 18, 8, '#ffcc66');
        r(x + 25, y - 4, 14, 4, '#fff3c4');
      } else {
        r(x + 26, y - 2, 12, 8, '#c96a4a');
        r(x + 30, y - 9, 2, 8, '#3f8f52');
        r(x + 25, y - 8, 6, 6, map.level >= 4 ? '#ff92b3' : '#ffcc66');
        r(x + 33, y - 10, 6, 6, map.level >= 4 ? '#c9a2ff' : '#ff8fa3');
      }
    } else if (o.type === 'sofa') {
      const dk = shadeHex(accent, -0.28);
      r(x + 6, y + h - 5, 52, 4, 'rgba(0,0,0,.22)');
      r(x + 4, y + 2, 56, 16, dk);
      r(x + 4, y + 2, 56, 3, 'rgba(255,255,255,.18)');
      r(x + 6, y + 15, 52, 12, accent);
      r(x + 6, y + 15, 52, 3, 'rgba(255,255,255,.16)');
      r(x + 32, y + 16, 2, 10, dk);
      r(x, y + 8, 9, 20, dk);
      r(x + 55, y + 8, 9, 20, dk);
      r(x, y + 8, 9, 3, 'rgba(255,255,255,.15)');
      r(x + 55, y + 8, 9, 3, 'rgba(255,255,255,.15)');
      r(x + 8, y + 27, 4, 4, th.woodDark);
      r(x + 52, y + 27, 4, 4, th.woodDark);
    } else if (o.type === 'bookshelf') {
      r(x + 4, y + h - 4, 56, 4, 'rgba(0,0,0,.2)');
      r(x + 6, y - 12, 52, 40, th.woodDark);
      r(x + 6, y - 12, 52, 3, th.woodLight);
      r(x + 9, y - 9, 46, 34, '#3a2a22');
      r(x + 9, y + 7, 46, 3, th.woodDark);
      const cols = ['#ff6b6b', '#ffcc66', '#7ee29a', '#7ec8ff', '#c9a2ff', '#ff9f6b', '#ff92b3'];
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 8; i++) {
          const bh = 9 + (hash(i + row * 9, map.plot + 3) % 4);
          r(x + 11 + i * 5, y - 9 + row * 16 + (12 - bh), 4, bh, cols[(i + row * 3 + map.plot) % cols.length]);
        }
      }
      r(x + 12, y + 26, 4, 4, th.woodDark);
      r(x + 48, y + 26, 4, 4, th.woodDark);
    } else if (o.type === 'wardrobe') {
      r(x + 4, y + h - 5, 26, 4, 'rgba(0,0,0,.22)');
      r(x + 3, y + 4, 26, 54, th.wood);
      r(x + 1, y + 1, 30, 6, th.woodDark);
      r(x + 3, y + 4, 26, 3, th.woodLight);
      r(x + 16, y + 8, 1, 46, th.woodDark);
      r(x + 12, y + 30, 3, 6, '#ffcc66');
      r(x + 18, y + 30, 3, 6, '#ffcc66');
      r(x + 3, y + 54, 26, 4, th.woodDark);
    } else if (o.type === 'plant') {
      r(x + 8, y + 27, 18, 4, 'rgba(0,0,0,.2)');
      r(x + 10, y + 18, 12, 11, '#c96a4a');
      r(x + 8, y + 16, 16, 4, '#a8503a');
      r(x + 14, y + 6, 4, 12, '#2f7a4f');
      r(x + 8, y + 10, 6, 6, '#3f9a62');
      r(x + 18, y + 8, 6, 6, '#3f9a62');
      r(x + 12, y + 2, 8, 6, '#57b878');
      r(x + 10, y + 4, 4, 3, '#6fd08f');
    } else if (o.type === 'chest') {
      r(x + 3, y + 27, 28, 3, 'rgba(0,0,0,.2)');
      r(x + 3, y + 12, 26, 15, th.wood);
      r(x + 2, y + 7, 28, 8, th.woodLight);
      r(x + 2, y + 7, 28, 2, 'rgba(255,255,255,.25)');
      r(x + 3, y + 12, 3, 15, '#ffcc66');
      r(x + 26, y + 12, 3, 15, '#ffcc66');
      r(x + 14, y + 12, 4, 6, '#ffd166');
    } else if (o.type === 'stairs') {
      r(x + 38, y + 2, 22, 28, '#2a1b14');
      r(x + 36, y, 26, 4, th.trim);
      r(x + 36, y, 4, 30, th.trim);
      r(x + 58, y, 4, 30, th.trim);
      const steps = 6;
      for (let i = 0; i < steps; i++) {
        const sx = x + 4 + i * 5;
        const sy = y + 56 - (i + 1) * 8;
        const sw = 46 - i * 5;
        r(sx, sy, sw, 8, i % 2 ? th.woodLight : th.wood);
        r(sx, sy, sw, 2, th.woodLight);
        r(sx, sy + 6, sw, 2, 'rgba(0,0,0,.22)');
      }
      for (let i = 0; i < steps; i++) {
        const px = x + 6 + i * 5;
        const py = y + 56 - (i + 1) * 8 - 10;
        r(px, py, 2, 10, th.trim);
        r(px, py, 5, 2, th.trim);
      }
    } else if (o.type === 'trophy') {
      r(x + 4, y + 28, 24, 3, 'rgba(0,0,0,.22)');
      r(x + 8, y + 16, 16, 13, '#c9cfdb');
      r(x + 8, y + 16, 16, 3, '#e9eef5');
      r(x + 8, y + 26, 16, 3, '#9aa3b5');
      r(x + 10, y + 4, 12, 10, '#ffd166');
      r(x + 12, y + 2, 8, 3, '#ffd166');
      r(x + 7, y + 6, 3, 5, '#ffd166');
      r(x + 22, y + 6, 3, 5, '#ffd166');
      r(x + 13, y + 14, 6, 2, '#c9a24a');
      r(x + 12, y + 6, 2, 5, 'rgba(255,255,255,.5)');
    } else if (o.type === 'upgrade') {
      r(x + 4, y + 28, 24, 3, 'rgba(0,0,0,.22)');
      r(x + 4, y + 14, 24, 10, th.wood);
      r(x + 4, y + 14, 24, 3, th.woodLight);
      r(x + 6, y + 24, 4, 7, th.woodDark);
      r(x + 22, y + 24, 4, 7, th.woodDark);
      r(x + 8, y + 9, 15, 8, '#7ec8ff');
      r(x + 10, y + 11, 8, 1, '#e9f6ff');
      r(x + 10, y + 13, 10, 1, '#e9f6ff');
      r(x + 19, y + 8, 4, 10, '#f3ead8');
      r(x + 20, y + 8, 2, 10, '#d9cdb4');
      r(x + 5, y + 6, 2, 9, th.woodDark);
      r(x + 3, y + 4, 7, 4, '#c9cfdb');
    } else if (o.type === 'hatch') {
      // потайной люк в полу
      r(x + 2, y + 28, 28, 3, 'rgba(0,0,0,.28)');
      r(x + 2, y + 6, 28, 24, '#3a2a22');
      r(x + 2, y + 6, 28, 2, '#6b5140');
      r(x + 4, y + 9, 24, 19, '#120c1e');
      r(x + 5, y + 10, 22, 2, '#0a0712');
      r(x + 6, y + 13, 20, 2, '#3a2463');
      r(x + 6, y + 17, 20, 2, '#4a2f7a');
      r(x + 6, y + 21, 20, 2, '#2f1f4f');
      // лесенка вниз
      r(x + 8, y + 10, 2, 18, '#6b5a9a');
      r(x + 22, y + 10, 2, 18, '#6b5a9a');
      r(x + 10, y + 14, 12, 2, '#8a76b8');
      r(x + 10, y + 20, 12, 2, '#8a76b8');
      r(x + 10, y + 25, 12, 2, '#6b5a9a');
      // ручка-кольцо
      r(x + 14, y + 5, 5, 3, '#c9a24a');
      r(x + 13, y + 3, 7, 2, '#ffd166');
      r(x + 15, y + 6, 3, 2, '#8a6a2a');
      // заклёпки
      r(x + 4, y + 8, 2, 2, '#9aa3b5'); r(x + 26, y + 8, 2, 2, '#9aa3b5');
      r(x + 4, y + 26, 2, 2, '#9aa3b5'); r(x + 26, y + 26, 2, 2, '#9aa3b5');
      // фиолетовое свечение из щели
      r(x + 12, y + 15, 4, 3, 'rgba(201,162,255,.55)');
      r(x + 17, y + 22, 3, 2, 'rgba(126,240,255,.45)');
    } else if (o.type === 'altar') {
      // алтарь с головоломкой в потайной комнате (2×1)
      const cx = x + w / 2;
      r(x + 6, y + 28, w - 12, 4, 'rgba(0,0,0,.3)');
      r(x + 4, y + 11, w - 8, 19, '#3b3156');
      r(x + 4, y + 11, w - 8, 3, '#5e5182');
      r(x + 8, y + 16, w - 16, 11, '#241d3d');
      // огоньки на передней панели
      const lights = ['#c9a2ff', '#7ef0ff', '#ff92b3', '#ffcc66'];
      for (let i = 0; i < 6; i++) {
        const lx = x + 11 + i * 7;
        const col = lights[(i + (o.tx || 0)) % lights.length];
        r(lx, y + 18, 5, 5, col);
        r(lx + 1, y + 19, 2, 2, 'rgba(255,255,255,.6)');
      }
      // столешница
      r(x + 2, y + 5, w - 4, 8, '#4a3f6e');
      r(x + 2, y + 5, w - 4, 2, '#6b5a9a');
      r(x + 2, y + 11, w - 4, 2, '#2a2244');
      // два шара-оракула
      r(x + 11, y - 1, 9, 9, '#c9a2ff');
      r(x + 13, y, 3, 3, '#f3ecff');
      r(x + 11, y + 7, 9, 2, '#7a5ab8');
      r(x + w - 20, y - 1, 9, 9, '#7ef0ff');
      r(x + w - 18, y, 3, 3, '#e9fffb');
      r(x + w - 20, y + 7, 9, 2, '#3fa0b8');
      // руны на основании
      r(cx - 10, y + 14, 4, 2, '#ffcc66');
      r(cx - 4, y + 13, 2, 4, '#ffcc66');
      r(cx + 1, y + 14, 4, 2, '#ffcc66');
      r(cx + 7, y + 13, 2, 4, '#ffcc66');
    } else if (o.type === 'counter') {
      // стойка заведения (3×1)
      const role = o.role || 'shop';
      r(x + 2, y + 28, w - 4, 4, 'rgba(0,0,0,.26)');
      r(x + 2, y + 11, w - 4, 17, th.wood);
      r(x + 2, y + 11, w - 4, 3, th.woodLight);
      r(x + 2, y + 25, w - 4, 3, th.woodDark);
      for (let px = x + 10; px < x + w - 8; px += 16) r(px, y + 15, 2, 9, th.woodDark);
      r(x, y + 4, w, 8, th.woodLight);
      r(x, y + 4, w, 2, 'rgba(255,255,255,.28)');
      r(x, y + 11, w, 2, th.woodDark);
      // касса
      r(x + w - 24, y - 2, 15, 8, '#c9cfdb');
      r(x + w - 22, y, 11, 3, '#7ec8ff');
      r(x + w - 20, y + 4, 7, 2, '#7d8699');
      r(x + w - 18, y - 5, 3, 3, '#9aa3b5');
      // тематические предметы на стойке
      const ix = x + 10;
      if (role === 'cafe') {
        r(ix, y - 3, 9, 7, '#9aa3b5'); r(ix + 1, y - 1, 7, 4, '#3a2a22'); r(ix + 2, y + 4, 5, 2, '#7d8699'); r(ix + 11, y, 5, 4, '#f3ead8'); r(ix + 12, y + 1, 3, 2, '#6b4a30');
      } else if (role === 'bakery') {
        r(ix, y - 1, 8, 5, '#d99a3a'); r(ix + 1, y - 3, 6, 3, '#f0b85a'); r(ix + 10, y - 1, 10, 5, '#c97a2a'); r(ix + 12, y - 2, 2, 1, '#f3ead8'); r(ix + 15, y - 2, 2, 1, '#f3ead8');
      } else if (role === 'shop') {
        r(ix, y - 4, 8, 8, '#ff8fa3'); r(ix + 2, y - 6, 4, 3, '#ffd166'); r(ix + 11, y - 2, 9, 6, '#7ec8ff'); r(ix + 14, y - 2, 2, 6, '#f3ead8');
      } else if (role === 'library') {
        r(ix, y - 3, 12, 3, '#b5462f'); r(ix + 1, y - 6, 11, 3, '#3fa0a8'); r(ix + 2, y - 8, 8, 2, '#ffcc66'); r(ix + 15, y - 5, 5, 9, '#ffd166'); r(ix + 16, y - 2, 3, 4, '#fff3c4');
      } else if (role === 'school') {
        r(ix, y - 2, 7, 6, '#c94a4a'); r(ix + 2, y - 4, 3, 2, '#3f8f52'); r(ix + 10, y - 2, 12, 3, '#f3ead8'); r(ix + 10, y - 5, 12, 3, '#7ec8ff');
      } else if (role === 'petshop') {
        r(ix, y - 1, 10, 5, '#e9fffb'); r(ix + 1, y, 8, 3, '#7ec8ff'); r(ix + 3, y + 1, 2, 2, '#ff8fa3'); r(ix + 12, y - 4, 7, 8, '#ffcc66'); r(ix + 14, y - 1, 3, 3, '#8a5a3a');
      } else if (role === 'clinic') {
        r(ix, y - 4, 11, 9, '#ffffff'); r(ix + 4, y - 2, 3, 5, '#e05a5a'); r(ix + 3, y - 1, 5, 3, '#e05a5a');
      } else if (role === 'cinema') {
        r(ix, y - 5, 8, 9, '#f3ead8'); r(ix, y - 5, 8, 2, '#ff6b6b'); r(ix + 2, y - 3, 2, 2, '#ffcc66'); r(ix + 4, y - 3, 2, 2, '#ffcc66'); r(ix + 11, y - 2, 6, 6, '#ffcc66'); r(ix + 12, y - 1, 4, 2, '#fff3c4');
      } else if (role === 'mall') {
        r(ix, y - 2, 8, 7, '#bf8fbf'); r(ix + 2, y - 5, 4, 3, '#bf8fbf'); r(ix + 11, y - 3, 7, 8, '#ffcc66'); r(ix + 13, y - 6, 3, 3, '#ffcc66');
      } else if (role === 'bank') {
        r(ix, y - 1, 6, 5, '#ffd166'); r(ix + 1, y - 4, 6, 4, '#ffd166'); r(ix + 9, y - 2, 6, 6, '#c9a24a'); r(ix + 11, y - 5, 2, 3, '#ffd166'); r(ix + 15, y - 1, 8, 5, '#f3ead8'); r(ix + 17, y, 4, 3, '#7ee29a');
      } else if (role === 'post') {
        r(ix, y - 2, 11, 7, '#f3ead8'); r(ix + 1, y - 1, 9, 1, '#c9b27a'); r(ix + 5, y - 2, 1, 3, '#c9b27a'); r(ix + 14, y - 3, 9, 8, '#c9a26a'); r(ix + 16, y - 3, 5, 1, '#8a6a3a');
      } else if (role === 'oddshop') {
        r(ix, y - 6, 9, 10, '#2a2244'); r(ix + 1, y - 5, 7, 8, '#c9a2ff'); r(ix + 2, y - 4, 2, 3, 'rgba(255,255,255,.55)'); r(ix + 3, y + 2, 3, 2, '#6b5a9a');
        r(ix + 12, y - 2, 5, 7, '#7ef0ff'); r(ix + 13, y - 5, 3, 3, '#e9fffb'); r(ix + 19, y - 1, 5, 6, '#ff92b3'); r(ix + 21, y - 4, 2, 3, '#ffcc66');
      }
    } else if (o.type === 'npc') {
      // житель за стойкой
      const look = NPC_LOOKS[o.role] || NPC_LOOKS.cafe;
      const cx = x + 16;
      const skin = '#f0c39a';
      r(cx - 9, y + 29, 18, 3, 'rgba(0,0,0,.25)');
      r(cx - 6, y + 23, 5, 8, '#3b3350');
      r(cx + 1, y + 23, 5, 8, '#3b3350');
      r(cx - 8, y + 11, 16, 13, look.shirt);
      r(cx - 8, y + 11, 16, 2, 'rgba(255,255,255,.22)');
      r(cx - 8, y + 21, 16, 3, 'rgba(0,0,0,.18)');
      if (look.apron) {
        r(cx - 5, y + 15, 10, 9, look.apron);
        r(cx - 5, y + 15, 10, 2, 'rgba(0,0,0,.12)');
      }
      r(cx - 11, y + 12, 4, 9, look.shirt);
      r(cx + 7, y + 12, 4, 9, look.shirt);
      r(cx - 11, y + 20, 4, 3, skin);
      r(cx + 7, y + 20, 4, 3, skin);
      r(cx - 7, y + 1, 14, 11, skin);
      r(cx - 7, y + 10, 14, 2, '#d9a377');
      r(cx - 7, y, 14, 4, look.hair);
      r(cx - 8, y + 1, 2, 6, look.hair);
      r(cx + 6, y + 1, 2, 6, look.hair);
      r(cx - 4, y + 5, 2, 2, '#2a2233');
      r(cx + 2, y + 5, 2, 2, '#2a2233');
      r(cx - 2, y + 8, 4, 1, '#b06a5a');
      if (look.hat) {
        r(cx - 8, y - 3, 16, 4, look.hat);
        r(cx - 5, y - 6, 10, 3, look.hat);
        r(cx - 5, y - 6, 10, 1, 'rgba(255,255,255,.25)');
      }
    } else if (o.type === 'cafeTable') {
      r(x + 6, y + 28, 20, 3, 'rgba(0,0,0,.22)');
      r(x + 15, y + 19, 3, 10, th.woodDark);
      r(x + 10, y + 26, 12, 3, th.woodDark);
      r(x + 4, y + 9, 24, 11, th.wood);
      r(x + 6, y + 6, 20, 4, th.woodLight);
      r(x + 4, y + 9, 24, 2, 'rgba(255,255,255,.22)');
      r(x + 4, y + 18, 24, 2, th.woodDark);
      r(x + 8, y + 2, 6, 6, '#f3ead8');
      r(x + 9, y + 3, 4, 2, '#6b4a30');
      r(x + 14, y + 4, 2, 3, '#f3ead8');
      r(x + 19, y + 3, 5, 5, accent);
      r(x + 20, y + 4, 3, 1, 'rgba(255,255,255,.45)');
      r(x + 10, y - 2, 2, 2, 'rgba(255,255,255,.35)');
    } else if (o.type === 'shelf') {
      r(x + 4, y + 28, 56, 4, 'rgba(0,0,0,.22)');
      r(x + 4, y + 2, 56, 27, th.woodDark);
      r(x + 4, y + 2, 56, 3, th.woodLight);
      r(x + 7, y + 5, 50, 21, '#3a2a22');
      r(x + 7, y + 15, 50, 2, th.woodDark);
      const cols = ['#ff6b6b', '#ffcc66', '#7ee29a', '#7ec8ff', '#c9a2ff', '#ff9f6b', '#ff92b3'];
      for (let row = 0; row < 2; row++) {
        for (let i = 0; i < 7; i++) {
          const bh = 6 + (hash(i * 3 + row * 5, map.plot + 5) % 4);
          const bw = 4 + (hash(i + row * 7, 9) % 2);
          const bx = x + 9 + i * 7;
          const by = y + 5 + row * 10 + (9 - bh);
          r(bx, by, bw, bh, cols[(i + row * 2 + map.plot) % cols.length]);
          r(bx, by, bw, 1, 'rgba(255,255,255,.32)');
        }
      }
      r(x + 5, y + 26, 4, 4, th.woodDark);
      r(x + 55, y + 26, 4, 4, th.woodDark);
    } else if (o.type === 'desk') {
      r(x + 4, y + 27, 24, 3, 'rgba(0,0,0,.22)');
      r(x + 4, y + 13, 24, 5, th.woodLight);
      r(x + 4, y + 13, 24, 2, 'rgba(255,255,255,.25)');
      r(x + 5, y + 18, 4, 10, th.woodDark);
      r(x + 23, y + 18, 4, 10, th.woodDark);
      r(x + 5, y + 18, 22, 6, th.wood);
      r(x + 9, y + 8, 15, 5, '#f3ead8');
      r(x + 9, y + 8, 15, 1, '#ffffff');
      r(x + 11, y + 10, 5, 1, '#c9b27a');
      r(x + 17, y + 10, 5, 1, '#c9b27a');
      r(x + 20, y + 5, 3, 8, accent);
      r(x + 21, y + 3, 1, 3, '#3a2a22');
    } else if (o.type === 'seat') {
      r(x + 5, y + 28, 22, 3, 'rgba(0,0,0,.25)');
      r(x + 6, y + 2, 20, 18, '#8a2f3a');
      r(x + 6, y + 2, 20, 3, '#b5462f');
      r(x + 8, y + 4, 16, 2, 'rgba(255,255,255,.14)');
      r(x + 4, y + 18, 24, 8, '#b5462f');
      r(x + 4, y + 18, 24, 2, '#d96a5a');
      r(x + 4, y + 24, 24, 2, '#7a2530');
      r(x + 3, y + 12, 4, 11, '#5a1c26');
      r(x + 25, y + 12, 4, 11, '#5a1c26');
      r(x + 7, y + 27, 3, 4, '#3a141c');
      r(x + 22, y + 27, 3, 4, '#3a141c');
    } else if (o.type === 'cage') {
      r(x + 4, y + 28, 24, 3, 'rgba(0,0,0,.22)');
      r(x + 4, y + 24, 24, 4, '#7d8699');
      r(x + 5, y + 22, 22, 3, '#aab2c2');
      r(x + 7, y + 14, 9, 7, '#e0a13a');
      r(x + 8, y + 11, 3, 3, '#e0a13a');
      r(x + 12, y + 11, 3, 3, '#e0a13a');
      r(x + 9, y + 16, 2, 2, '#3a2a22');
      r(x + 13, y + 16, 2, 2, '#3a2a22');
      r(x + 19, y + 17, 6, 4, '#f3ead8');
      r(x + 20, y + 18, 4, 2, '#7ec8ff');
      r(x + 5, y + 6, 2, 18, '#c9cfdb');
      r(x + 25, y + 6, 2, 18, '#c9cfdb');
      for (let i = 0; i < 5; i++) r(x + 9 + i * 4, y + 6, 2, 18, '#9aa3b5');
      r(x + 4, y + 4, 24, 4, '#c9cfdb');
      r(x + 4, y + 4, 24, 1, '#e9eef5');
      r(x + 13, y, 6, 4, '#9aa3b5');
    } else if (o.type === 'candles') {
      r(x + 7, y + 27, 18, 3, 'rgba(0,0,0,.25)');
      r(x + 8, y + 15, 5, 12, '#e9dcc2');
      r(x + 8, y + 15, 5, 2, '#fff7e0');
      r(x + 8, y + 19, 2, 3, '#fff7e0');
      r(x + 10, y + 8, 2, 6, '#ffcc66');
      r(x + 9, y + 5, 4, 4, '#ffe08a');
      r(x + 15, y + 11, 5, 16, '#f3ead8');
      r(x + 15, y + 11, 5, 2, '#ffffff');
      r(x + 15, y + 16, 2, 3, '#ffffff');
      r(x + 17, y + 4, 2, 6, '#ffcc66');
      r(x + 16, y + 1, 4, 4, '#ffe08a');
      r(x + 21, y + 19, 4, 8, '#c9a2ff');
      r(x + 21, y + 19, 4, 1, '#e6d4ff');
      r(x + 23, y + 14, 2, 4, '#ffcc66');
      r(x + 22, y + 11, 4, 4, '#ffe08a');
    }
  }

  function drawHouseWindow(ctx, x, y, w, h, th, t, level, accent) {
    const r = (a, b, c, d, col) => { ctx.fillStyle = col; ctx.fillRect(a, b, c, d); };
    r(x - 4, y - 4, w + 8, h + 8, th.trim);
    r(x - 2, y - 2, w + 4, h + 4, '#e9dcc2');
    r(x, y, w, h, '#5aa7e0');
    r(x, y, w, 14, '#7ec8ff');
    r(x, y + 14, w, 10, '#8fd0f5');
    const span = Math.max(1, w - 8);
    const cloud = ((Math.floor(t * 2) % span) + span) % span;
    r(x + cloud, y + 15, 12, 3, 'rgba(255,255,255,.85)');
    r(x + ((cloud + 18) % span), y + 21, 9, 3, 'rgba(255,255,255,.65)');
    r(x + w - 16, y + 5, 7, 7, '#ffe08a');
    r(x + w - 19, y + 7, 2, 3, '#ffe08a');
    r(x + w - 8, y + 7, 2, 3, '#ffe08a');
    r(x, y + h - 12, w, 12, '#3f6f55');
    r(x + 6, y + h - 17, 11, 7, '#2f5a45');
    r(x + 26, y + h - 21, 14, 10, '#356350');
    r(x + Math.floor(w / 2) - 1, y, 2, h, th.trim);
    r(x, y + Math.floor(h / 2) - 1, w, 2, th.trim);
    r(x - 6, y + h + 4, w + 12, 4, th.trim);
    r(x - 6, y + h + 4, w + 12, 1, 'rgba(255,255,255,.25)');
    if (level >= 2) {
      r(x + 7, y + h - 2, 8, 6, '#c96a4a');
      r(x + 9, y + h - 9, 2, 7, '#3f8f52');
      r(x + 6, y + h - 11, 6, 5, level >= 4 ? accent : '#ffcc66');
      r(x + 13, y + h - 10, 5, 4, level >= 4 ? '#ff92b3' : '#ffd166');
    }
  }

  function drawHouseSparkle(ctx, cx, cy, t, phase, color) {
    const p = 0.5 + 0.5 * Math.sin(t * 3.4 + phase);
    if (p < 0.35) return;
    const s = 2 + Math.round(p * 2);
    const x = Math.round(cx);
    const y = Math.round(cy);
    ctx.fillStyle = color;
    ctx.fillRect(x - s, y - 1, s * 2, 2);
    ctx.fillRect(x - 1, y - s, 2, s * 2);
    ctx.fillStyle = '#fff7d6';
    ctx.fillRect(x - 1, y - 1, 2, 2);
  }

  function drawHouseBowl(ctx, tx, ty, th, accent) {
    const x = tx * TILE + 8;
    const y = ty * TILE + 18;
    ctx.fillStyle = accent;
    ctx.fillRect(x, y + 4, 16, 6);
    ctx.fillStyle = th.trim;
    ctx.fillRect(x + 1, y + 3, 14, 2);
    ctx.fillStyle = '#f3ead8';
    ctx.fillRect(x + 3, y + 6, 10, 2);
    ctx.fillRect(x + 6, y, 4, 3);
  }

  // Статичная часть комнаты: стены, пол, ковёр, мебель
  function renderHouseStatic(map) {
    const { W, H, C, R, WALL_H, th, accent, doorX } = map;
    const level = map.level;
    const wallStyle = map.wallStyle !== undefined ? map.wallStyle : level;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const r = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };

    // ---- задняя стена ----
    r(0, 0, W, WALL_H, th.wall);
    if (wallStyle === 0) {
      // тёмная каменная кладка (потайная комната, лавка чудес)
      for (let y = 0, row = 0; y < WALL_H - 16; y += 13, row++) {
        r(0, y, W, 1, th.wallDark);
        r(0, y + 1, W, 2, th.wallLight);
        r(0, y + 12, W, 1, th.wallDark);
        for (let x = -((row % 2) * 18); x < W; x += 36) r(x + 17, y, 2, 12, th.wallDark);
      }
      r(0, WALL_H - 16, W, 16, th.wallDark);
      r(0, WALL_H - 17, W, 1, th.wallLight);
      for (let x = 10; x < W; x += 28) {
        const n = hash(x, map.plot + 7) % 4;
        if (n === 0) r(x, 9 + (hash(x, 3) % 20), 3, 3, th.wallLight);
      }
    } else if (wallStyle === 1) {
      for (let y = 0; y < WALL_H; y += 12) {
        r(0, y, W, 2, th.wallDark);
        r(0, y + 2, W, 1, th.wallLight);
        for (let x = 10 + (((y / 12) | 0) % 2) * 14; x < W; x += 44) r(x, y + 4, 2, 5, th.wallDark);
      }
    } else if (wallStyle === 2) {
      for (let i = 0; i < 44; i++) {
        const hx = hash(i * 7 + 3, 11) % W;
        const hy = hash(i * 13 + 5, 29) % (WALL_H - 20);
        r(hx, hy, 2, 2, th.wallDark);
      }
      r(0, WALL_H - 16, W, 16, th.wallDark);
      r(0, WALL_H - 17, W, 1, th.wallLight);
      for (let x = 12; x < W; x += 24) r(x, WALL_H - 14, 2, 12, 'rgba(255,255,255,.08)');
    } else if (wallStyle === 3) {
      for (let x = 0; x < W; x += 16) r(x, 0, 2, WALL_H - 16, th.wallLight);
      r(0, WALL_H - 16, W, 16, th.wallDark);
      r(0, WALL_H - 17, W, 1, th.wallLight);
    } else {
      for (let x = 8; x < W; x += 24) {
        r(x, 8, 2, WALL_H - 24, th.wallLight);
        for (let y = 20; y < WALL_H - 22; y += 18) r(x + 10, y, 2, 2, '#c9a24a');
      }
      r(0, 0, W, 6, th.trim);
      r(0, 6, W, 1, '#8a6a2a');
      r(0, WALL_H - 14, W, 14, '#4a3963');
      r(0, WALL_H - 15, W, 1, th.trim);
    }
    // плинтус задней стены
    r(0, WALL_H - 5, W, 5, th.trim);
    r(0, WALL_H - 5, W, 1, 'rgba(255,255,255,.22)');

    // ---- пол ----
    const floorY = WALL_H;
    const floorH = (R - 1) * TILE - floorY;
    r(0, floorY, W, floorH, th.floor);
    const seed = hash(map.plot + 1, level * 17);
    for (let row = 0, y = floorY + 3; y < floorY + floorH; y += 10, row++) {
      if ((row + seed) % 3 === 0) r(0, y, W, 7, th.floorAlt);
      r(0, y + 7, W, 1, th.floorLine);
      const off = ((seed >> (row % 8)) + row * 13) % 40;
      for (let x = off; x < W; x += 40) r(x, y, 1, 7, th.floorLine);
    }
    r(0, floorY, W, 6, 'rgba(0,0,0,.22)');
    r(0, floorY, 8, floorH, 'rgba(0,0,0,.18)');
    r(W - 8, floorY, 8, floorH, 'rgba(0,0,0,.18)');

    // ковёр
    drawHouseRug(ctx, map.rug, th, accent, map.rug.variant);

    // ---- боковые стены ----
    r(0, floorY, 32, H - floorY, th.wallDark);
    r(W - 32, floorY, 32, H - floorY, th.wallDark);
    for (let y = floorY; y < H; y += 16) {
      r(0, y, 32, 1, 'rgba(0,0,0,.18)');
      r(W - 32, y, 32, 1, 'rgba(0,0,0,.18)');
    }
    r(26, floorY, 6, H - floorY, th.trim);
    r(26, floorY, 1, H - floorY, 'rgba(255,255,255,.2)');
    r(W - 32, floorY, 6, H - floorY, th.trim);
    r(W - 27, floorY, 1, H - floorY, 'rgba(255,255,255,.2)');

    // ---- нижняя стена и дверь ----
    const bottomY = H - 20;
    r(0, bottomY, W, 20, th.wallDark);
    r(0, bottomY, W, 2, th.wallLight);
    r(0, bottomY - 4, W, 4, th.trim);
    const dx = doorX * TILE;
    r(dx + 1, H - 46, 30, 46, '#2a1b14');
    r(dx + 1, H - 46, 30, 4, th.trim);
    r(dx - 2, H - 48, 4, 48, th.trim);
    r(dx + 30, H - 48, 4, 48, th.trim);
    r(dx + 5, H - 42, 22, 30, 'rgba(126,200,255,.16)');
    r(dx + 8, H - 40, 16, 6, 'rgba(255,255,255,.12)');
    r(dx + 3, bottomY - 14, 26, 10, '#c9a24a');
    r(dx + 5, bottomY - 12, 22, 2, '#8a6a2a');
    r(dx + 5, bottomY - 8, 22, 2, '#8a6a2a');

    // ---- декор на стене ----
    for (const d of map.wallDecor) drawHouseWallDecor(ctx, d, th, accent);

    // ---- миски питомцев ----
    for (const b of map.bowls) drawHouseBowl(ctx, b.tx, b.ty, th, accent);

    // ---- мебель (сортировка по глубине) ----
    const sorted = map.objects.slice().sort((a, b) => (a.ty - b.ty) || (a.tx - b.tx));
    for (const o of sorted) drawHouseObject(ctx, o, map);

    return canvas;
  }

  // Картинка странного питомца для интерфейса (магазин, вкладка «Питомцы», список домов)
  const STRANGE_URL_CACHE = {};
  PixelGame.petSpriteUrl = function (type, scale) {
    const s = Math.max(1, Math.round(scale || 3));
    const key = `${type}:${s}`;
    if (STRANGE_URL_CACHE[key] !== undefined) return STRANGE_URL_CACHE[key];
    const sprite = STRANGE_SPRITES[type];
    if (!sprite) {
      STRANGE_URL_CACHE[key] = '';
      return '';
    }
    const colors = STRANGE_COLORS[type] || {};
    const w = sprite[0].length;
    const h = sprite.length;
    const cv = document.createElement('canvas');
    cv.width = w * s;
    cv.height = h * s;
    const c = cv.getContext('2d');
    for (let y = 0; y < h; y++) {
      const line = sprite[y];
      for (let x = 0; x < w; x++) {
        const k = line[x];
        if (k === '.' || !colors[k]) continue;
        c.fillStyle = colors[k];
        c.fillRect(x * s, y * s, s, s);
      }
    }
    STRANGE_URL_CACHE[key] = cv.toDataURL('image/png');
    return STRANGE_URL_CACHE[key];
  };
  PixelGame.strangeSpriteSize = function (type) {
    const sprite = STRANGE_SPRITES[type];
    return sprite ? { w: sprite[0].length, h: sprite.length } : null;
  };

  window.PixelGame = PixelGame;
})();
