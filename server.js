import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Bot, webhookCallback } from 'grammy';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const BOT_TOKEN = (process.env.BOT_TOKEN || '').trim();
const WEBAPP_URL = (process.env.WEBAPP_URL || process.env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'state.json');

const CITY_WIDTH = 60;
const CITY_HEIGHT = 40;
const ONLINE_WINDOW_MS = 15000;

// 12 участков под дома игроков (верхний жилой квартал)
const PLOTS = [
  { x: 11, y: 1 }, { x: 14, y: 1 }, { x: 17, y: 1 }, { x: 20, y: 1 },
  { x: 27, y: 1 }, { x: 30, y: 1 }, { x: 33, y: 1 }, { x: 36, y: 1 },
  { x: 43, y: 1 }, { x: 46, y: 1 }, { x: 49, y: 1 }, { x: 52, y: 1 }
];

const SECRETS = [
  { id: 's1', x: 5, y: 3, hint: 'Северо-западный сквер, у старых деревьев', text: 'Под старым дубом лежала карта сокровищ. Но это оказалось меню пекарни — и в нём были написаны настоящие сокровища: круассан и какао.' },
  { id: 's2', x: 22, y: 5, hint: 'Верхний жилой квартал, во дворе первого дома', text: 'Кто-то выцарапал на заборе: «Если нашёл это — значит, ты тоже житель этого города». Почерк удивительно знакомый.' },
  { id: 's3', x: 38, y: 5, hint: 'Верхний квартал, между домами с синими крышами', text: 'В траве блестит старинный ключ. От чего он — неизвестно, но он точно никуда не ведёт. Просто красивый.' },
  { id: 's4', x: 54, y: 5, hint: 'Северо-восток, дальний двор жилого квартала', text: 'Здесь кто-то прятал письма в бутылке. Все письма начинаются со слов: «Привет, сосед!»' },
  { id: 's5', x: 6, y: 12, hint: 'Западная окраина, в переулке у дома №5', text: 'За изгородью живёт очень важная улитка. Она медленно, но обязательно обходит весь город каждые сто лет.' },
  { id: 's6', x: 22, y: 17, hint: 'Узкий переулок за бизнес-центром', text: 'На перекрёстке нарисована стрелка. Куда бы ты ни пошёл, она всегда будет показывать домой.' },
  { id: 's7', x: 38, y: 17, hint: 'Переулок между домами №2 и №3', text: 'Из подземного окна доносится запах корицы. Говорят, там живёт пекарь, который печёт пироги для всех жителей сразу.' },
  { id: 's8', x: 54, y: 17, hint: 'Восточный переулок за Офис-Тауэром', text: 'Здесь кто-то оставил зонтик на случай дождя. Под зонтиком записка: «Возьми, если идёшь в кино».' },
  { id: 's9', x: 32, y: 30, hint: 'Центральный парк, южная аллея у пруда', text: 'У самого пруда стоит пустая скамейка. Говорят, если подождать семь минут, на ней появится кот-философ.' },
  { id: 's10', x: 47, y: 25, hint: 'Городская площадь, между банком и почтой', text: 'На площади нарисован мелом круг. Если встать в него и загадать желание — оно обязательно исполнится. Наверное.' },
  { id: 's11', x: 13, y: 31, hint: 'Южнее кинотеатра, в тихом проходе', text: 'Тропинка ведёт к маленькому домику, где живёт старый пиксель. Он помнит всех, кто здесь был, даже если они ушли.' },
  { id: 's12', x: 52, y: 38, hint: 'Юго-восточный угол, за последними домиками', text: 'За последним домом стоит почтовый ящик. Он пуст. Но если заглянуть внутрь — там всегда лежит записка: «Спасибо, что заглянул».' }
];

const PET_TYPES = {
  cat: { label: 'Кот', cost: 40, names: ['Мурка', 'Барсик', 'Симба', 'Снежок'] },
  dog: { label: 'Пёс', cost: 55, names: ['Джек', 'Лаки', 'Рекс', 'Бим'] },
  fox: { label: 'Лис', cost: 75, names: ['Рыжик', 'Лиза', 'Фокс', 'Искра'] },
  slime: { label: 'Слайм', cost: 95, names: ['Пузырь', 'Желе', 'Капля', 'Булька'] },
  dragon: { label: 'Дракончик', cost: 140, names: ['Спиро', 'Рики', 'Драко', 'Уголёк'] }
};

// Странные питомцы: их не купить за обычные монеты — только в «Лавке чудес» за радужные монеты
const STRANGE_PETS = {
  duck:    { label: 'Кряк-Росток', cost: 1, desc: 'Утёнок, который носит на спине собственный огород.' },
  ram:     { label: 'Кудрявый Рогалик', cost: 1, desc: 'Пушистый баран-пекарь. Пахнет корицей и булками.' },
  dino:    { label: 'Бирюзовый Топотун', cost: 2, desc: 'Маленький динозаврик, который топает как целый отряд.' },
  star:    { label: 'Звёздный Осьминожек', cost: 2, desc: 'Морская звезда, так и не решившая, сколько у неё ног.' },
  bush:    { label: 'Кустик-Шуршун', cost: 2, desc: 'В его листьях живут три жука и одна очень важная улитка.' },
  sand:    { label: 'Песочный Холмик', cost: 1, desc: 'Просыпается по ночам и тихо шуршит в углу.' },
  grin:    { label: 'Гриб-Хохотун', cost: 2, desc: 'Смеётся над любой шуткой, даже если она не смешная.' },
  sunfox:  { label: 'Сердечный Лисёнок', cost: 2, desc: 'Дарит сердечки всем, кто проходит мимо.' },
  frog:    { label: 'Квакун-Глазастик', cost: 1, desc: 'Смотрит на мир огромными жёлтыми глазами.' },
  bubbles: { label: 'Пузырьковый Дух', cost: 2, desc: 'Три пузыря, один характер. Иногда улетает.' },
  worm:    { label: 'Червячок-Свистулька', cost: 1, desc: 'Свистит мелодии, которых никто не знает.' },
  stump:   { label: 'Пень-Лесовик', cost: 3, desc: 'Самый старый житель города. Помнит всех.' },
  leaf:    { label: 'Листик-Непоседа', cost: 2, desc: 'Прыгает с места на место, как осенний лист на ветру.' },
  spiky:   { label: 'Солнышко-Колючка', cost: 2, desc: 'Колючий, но очень тёплый.' },
  snapper: { label: 'Зубастик-Крикун', cost: 3, desc: 'Кричит от радости при виде каждого прохожего.' },
  ghost:   { label: 'Свечка-Призрак', cost: 3, desc: 'Горит фиолетовым огоньком и совсем не страшный.' }
};

// Тайники с головоломками: в каждом здании свой тайник, сложность зависит от заведения
// 1 — 3×3 / 3 нажатия, 2 — 3×3 / 5, 3 — 4×4 / 6, 4 — 4×4 / 8
const PUZZLE_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const PUZZLE_CONFIG = {
  1: { size: 3, presses: 3 },
  2: { size: 3, presses: 5 },
  3: { size: 4, presses: 6 },
  4: { size: 4, presses: 8 }
};
const BUILDING_PUZZLE_LEVEL = {
  cafe: 1, bakery: 1, post: 1,
  market: 2, library: 2, petshop: 2,
  school: 3, clinic: 3, cinema: 3,
  mall: 4, bank: 4, oddshop: 4
};
// Порядок задания: от простых тайников к сложным
const QUEST_ORDER = ['cafe', 'bakery', 'post', 'market', 'library', 'petshop', 'school', 'clinic', 'cinema', 'mall', 'bank', 'oddshop'];

const EXPLORE_SPOTS = {
  cafe: {
    label: 'Кафе', emoji: '☕', title: 'Пиксель-Кафе',
    lines: ['Пахнет корицей и свежим кофе. За стойкой мурлычет кот-бариста.', 'В кафе сегодня уютно: играет тихая музыка, а на подоконнике кто-то греется на солнце.'],
    pets: ['cat', 'cat', 'dog'], coins: [8, 22]
  },
  park: {
    label: 'Парк', emoji: '🌳', title: 'Центральный парк',
    lines: ['Ты гуляешь по аллеям вокруг пруда. В кустах кто-то шуршит.', 'В парке пахнет травой и летом. На скамейке греется чей-то хвост.'],
    pets: ['fox', 'cat', 'slime', 'dog'], coins: [5, 18]
  },
  library: {
    label: 'Библиотека', emoji: '📚', title: 'Городская библиотека',
    lines: ['В библиотеке тихо, только шелест страниц. Между стеллажами кто-то прячется.', 'Хранительница библиотеки улыбается и кивает на дальний стеллаж.'],
    pets: ['dragon', 'cat', 'slime'], coins: [10, 25]
  },
  petshop: {
    label: 'Зоомагазин', emoji: '🐾', title: 'Зоомагазин',
    lines: ['В зоомагазине тебя встречает хор весёлых голосов и виляющих хвостов.', 'На полках — корм, игрушки и маленькие домики. Кто-то явно хочет пойти с тобой.'],
    pets: ['dog', 'cat', 'fox'], coins: [5, 15]
  },
  cinema: {
    label: 'Кинотеатр', emoji: '🎬', title: 'Кинотеатр',
    lines: ['На большом экране идёт пиксельный фильм. В полутьме зала кто-то сопит рядом.', 'После сеанса в фойе ты замечаешь маленького зрителя, который не хочет уходить домой.'],
    pets: ['slime', 'fox', 'dragon'], coins: [8, 20]
  },
  plaza: {
    label: 'Площадь', emoji: '⛲', title: 'Городская площадь',
    lines: ['На площади шумит фонтан, кружатся голуби и кто-то играет на гитаре.', 'Ты обходишь фонтан и замечаешь, что за тобой кто-то увязался.'],
    pets: ['cat', 'dog', 'slime'], coins: [12, 30]
  }
};

// Здания, в которые можно войти (координаты совпадают с картой в public/game.js)
const ENTERABLE_BUILDINGS = [
  { id: 'cafe', type: 'cafe', name: 'Пиксель-Кафе', x: 11, y: 10, w: 4, h: 3 },
  { id: 'bakery', type: 'bakery', name: 'Пекарня «Крошка»', x: 16, y: 10, w: 4, h: 3 },
  { id: 'market', type: 'shop', name: 'Маркет', x: 21, y: 10, w: 2, h: 3 },
  { id: 'oddshop', type: 'oddshop', name: 'Лавка чудес', x: 23, y: 10, w: 4, h: 3 },
  { id: 'library', type: 'library', name: 'Библиотека', x: 27, y: 10, w: 4, h: 3 },
  { id: 'school', type: 'school', name: 'Школа', x: 32, y: 10, w: 5, h: 3 },
  { id: 'petshop', type: 'petshop', name: 'Зоомагазин', x: 43, y: 10, w: 4, h: 3 },
  { id: 'clinic', type: 'clinic', name: 'Ветклиника', x: 48, y: 10, w: 4, h: 3 },
  { id: 'cinema', type: 'cinema', name: 'Кинотеатр', x: 11, y: 23, w: 5, h: 3 },
  { id: 'mall', type: 'mall', name: 'ТЦ «Пиксель»', x: 17, y: 23, w: 4, h: 3 },
  { id: 'bank', type: 'bank', name: 'Банк', x: 43, y: 23, w: 4, h: 3 },
  { id: 'post', type: 'post', name: 'Почта', x: 49, y: 23, w: 4, h: 3 }
];

const INTERIORS = {
  cafe: {
    emoji: '☕', title: 'Пиксель-Кафе',
    desc: 'Тёплый свет, запах корицы и приглушённый джаз. За стойкой — кот-бариста.',
    action: { label: '☕ Взять кофе и послушать сплетни', kind: 'hint', cooldown: 15 }
  },
  bakery: {
    emoji: '🥐', title: 'Пекарня «Крошка»',
    desc: 'Свежие круассаны остывают на решётке, а пекарь как раз замешивает новое тесто.',
    action: { label: '🥐 Помочь пекарю за прилавком', kind: 'coins', min: 10, max: 20, cooldown: 15 }
  },
  shop: {
    emoji: '🛒', title: 'Маркет',
    desc: 'Полки ломятся от пиксельных товаров, а на кассе скучает продавец.',
    action: { label: '📦 Разобрать коробки с товаром', kind: 'coins', min: 8, max: 16, cooldown: 15 }
  },
  library: {
    emoji: '📚', title: 'Библиотека',
    desc: 'Высокие стеллажи уходят под потолок. Пахнет старыми книгами и тайнами.',
    action: { label: '📖 Пролистать старый архив', kind: 'hint', cooldown: 15 }
  },
  school: {
    emoji: '🎒', title: 'Школа',
    desc: 'На доске — пример по пиксельной арифметике. В коридоре тихо, идёт урок.',
    action: { label: '🔎 Найти записку на доске', kind: 'hint', cooldown: 15 }
  },
  petshop: {
    emoji: '🐾', title: 'Зоомагазин',
    desc: 'В клетках и вольерах — будущие друзья. Кто-то радостно виляет хвостом.',
    action: { label: '', kind: 'shop' }
  },
  clinic: {
    emoji: '🩺', title: 'Ветклиника',
    desc: 'Чистые кабинеты и заботливый доктор. Здесь всегда рады помочь питомцам.',
    action: { label: '💊 Помочь доктору с осмотром', kind: 'coins', min: 8, max: 18, cooldown: 15 }
  },
  cinema: {
    emoji: '🎬', title: 'Кинотеатр',
    desc: 'На большом экране — пиксельный блокбастер, в зале пахнет попкорном.',
    action: { label: '🍿 Помочь с попкорном перед сеансом', kind: 'coins', min: 10, max: 22, cooldown: 15 }
  },
  mall: {
    emoji: '🛍️', title: 'ТЦ «Пиксель»',
    desc: 'Несколько этажей магазинов, фонтанчик и музыка из динамиков.',
    action: { label: '🎁 Поучаствовать в розыгрыше ТЦ', kind: 'coins', min: 12, max: 28, cooldown: 15 }
  },
  bank: {
    emoji: '🏦', title: 'Банк',
    desc: 'Мраморные колонны, строгий клерк и очередь из одного очень важного кота.',
    action: { label: '💰 Снять начисленные проценты', kind: 'coins', min: 6, max: 14, cooldown: 15 }
  },
  post: {
    emoji: '📮', title: 'Почта',
    desc: 'Стопки конвертов, марки и старый почтовый ящик. Пахнет бумагой.',
    action: { label: '✉️ Разобрать старые письма', kind: 'hint', cooldown: 15 }
  },
  oddshop: {
    emoji: '🔮', title: 'Лавка чудес',
    desc: 'Тёмная лавка между маркетом и библиотекой: на полках светятся банки, а в воздухе пахнет радугой и загадками. Здесь продают странных питомцев за радужные монеты.',
    action: { label: '🔮 Позвать хозяина лавки', kind: 'strange' }
  }
};

// Ключ админа: из env ADMIN_KEY, иначе секретный ключ, производный от BOT_TOKEN
const ADMIN_KEY = (process.env.ADMIN_KEY || (BOT_TOKEN
  ? `pxl-${crypto.createHash('sha256').update(`pixel-admin:${BOT_TOKEN}`).digest('hex').slice(0, 12)}`
  : 'pixel-admin-dev')).trim();

// Интерьеры домов игроков: описание и награда зависят от уровня дома
const HOUSE_LEVELS = {
  1: {
    title: 'Деревянная избушка', emoji: '🛖',
    desc: 'Тёплая избушка: скрипучий пол, печка и любимый плед. Пахнет деревом и чаем.',
    action: {
      label: '🛏 Поискать монеты по дому', min: 5, max: 12, cooldown: 30,
      lines: ['Ты заглянул под подушку и нашёл', 'В кармане старого пальто нашлось', 'За печкой блеснуло']
    }
  },
  2: {
    title: 'Дом с трубой', emoji: '🏠',
    desc: 'Появился камин, уютная кухня и уголок для питомцев. Дымок из трубы виден с улицы.',
    action: {
      label: '🛋 Поискать монеты в диване', min: 8, max: 18, cooldown: 30,
      lines: ['В диване между подушками нашлось', 'На каминной полке стояла копилка — ты достал', 'На кухне в банке обнаружилось']
    }
  },
  3: {
    title: 'Двухэтажный дом', emoji: '🏡',
    desc: 'Второй этаж, лестница и просторная спальня. Комнат стало больше — и монет тоже.',
    action: {
      label: '🗄 Проверить ящики на втором этаже', min: 11, max: 24, cooldown: 30,
      lines: ['В старом сундуке на чердаке нашлось', 'В ящике письменного стола лежало', 'Под лестницей ты обнаружил']
    }
  },
  4: {
    title: 'Особняк с башенкой', emoji: '🏰',
    desc: 'Люстра, камин, картины и трофейная полка. Настоящий особняк — гордость всего квартала!',
    action: {
      label: '💎 Протереть трофеи в зале', min: 14, max: 30, cooldown: 30,
      lines: ['В трофейном зале нашлось', 'В бархатной шкатулке лежало', 'За картиной ты обнаружил']
    }
  }
};

const HOUSE_VISIT_LINES = [
  'Питомцы хозяина рады гостям и кружатся вокруг тебя.',
  'Ты осмотрелся: здесь уютно и пахнет выпечкой.',
  'Хозяин оставил записку: «Заходи ещё!»',
  'Питомцы показывают тебе свои любимые игрушки.'
];

const DEFAULT_PROMOS = [
  { code: 'PIXELSTART', coins: 100, pet: null, maxUses: 0, used: 0, active: true, createdAt: Date.now() },
  { code: 'MIRFOX', coins: 0, pet: 'fox', maxUses: 25, used: 0, active: true, createdAt: Date.now() }
];

function seedPromos() {
  return DEFAULT_PROMOS.map((p) => ({ ...p }));
}

function loadDb() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (parsed && typeof parsed === 'object' && parsed.users && parsed.feed) {
      if (!Array.isArray(parsed.promos)) parsed.promos = seedPromos();
      return parsed;
    }
  } catch { /* fresh database */ }
  return { users: {}, feed: [], promos: seedPromos() };
}

let db = loadDb();
const sessions = new Map();
let saveTimer = null;

function saveDb() {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    // Атомарная запись: сначала во временный файл, потом переименование
    const tmp = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db));
    fs.renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.error('Failed to save data:', err.message);
  }
}

function scheduleSave() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    saveDb();
  }, 800);
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function verifyInitData(initData, token) {
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash) return null;
    params.delete('hash');
    const checkString = Array.from(params.entries())
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');
    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
    const computed = crypto.createHmac('sha256', secretKey).update(checkString).digest('hex');
    if (computed.length !== hash.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(computed), Buffer.from(hash))) return null;
    const raw = params.get('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function ensureUser(tgUser) {
  const id = String(tgUser.id);
  let user = db.users[id];
  if (!user) {
    const plot = hashString(id) % PLOTS.length;
    const home = PLOTS[plot];
    user = {
      id,
      name: String(tgUser.first_name || tgUser.username || 'Житель').slice(0, 32),
      coins: 60,
      rainbow: 0,
      houseLevel: 1,
      pets: [{ id: 'p1', type: 'cat', name: 'Мурка' }],
      strangePets: [],
      secrets: [],
      x: home.x,
      y: home.y + 2,
      plot,
      redeemed: [],
      lastInterior: 0,
      puzzleDone: {},
      puzzle: null,
      rev: 0,
      updatedAt: Date.now(),
      createdAt: Date.now(),
      lastSeen: Date.now()
    };
    db.users[id] = user;
    saveDb();
  }
  if (!Array.isArray(user.redeemed)) user.redeemed = [];
  if (typeof user.rainbow !== 'number') user.rainbow = 0;
  if (!Array.isArray(user.strangePets)) user.strangePets = [];
  if (!user.puzzleDone || typeof user.puzzleDone !== 'object') user.puzzleDone = {};
  if (user.puzzle === undefined) user.puzzle = null;
  if (typeof user.rev !== 'number') user.rev = 0;
  user.lastSeen = Date.now();
  return user;
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    coins: user.coins,
    rainbow: user.rainbow || 0,
    houseLevel: user.houseLevel,
    pets: user.pets,
    strangePets: user.strangePets || [],
    puzzles: Object.keys(user.puzzleDone || {}),
    secrets: user.secrets.length,
    x: user.x,
    y: user.y,
    plot: user.plot,
    redeemed: user.redeemed || []
  };
}

function allPetTypes(user) {
  return user.pets.map((p) => p.type).concat(user.strangePets || []);
}

function residentsList() {
  return Object.values(db.users).map((u) => ({
    id: u.id,
    name: u.name,
    plot: u.plot,
    level: u.houseLevel,
    pets: allPetTypes(u)
  }));
}

// ---------- Облачные сохранения ----------
// На бесплатном Render диск эфемерный: после перезапуска/засыпания data/state.json пропадает.
// Поэтому каждый игрок хранит подписанный снимок своего прогресса на клиенте
// (Telegram CloudStorage + localStorage) и при входе присылает его серверу.
// Сервер проверяет подпись и, если снимок новее серверной записи, восстанавливает прогресс.
const SAVE_VERSION = 1;
const SAVE_SECRET = crypto.createHash('sha256')
  .update(`pixel-city-save-v${SAVE_VERSION}:${BOT_TOKEN || 'pixel-city-dev'}`)
  .digest();
const MAX_COINS = 10000000;
const MAX_RAINBOW = 100000;

function clampInt(value, min, max, fallback) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function saveSnapshot(user) {
  return {
    v: SAVE_VERSION,
    id: String(user.id),
    rev: user.rev || 0,
    updatedAt: user.updatedAt || 0,
    name: user.name,
    coins: user.coins,
    rainbow: user.rainbow || 0,
    houseLevel: user.houseLevel,
    pets: user.pets || [],
    strangePets: user.strangePets || [],
    secrets: user.secrets || [],
    plot: user.plot,
    redeemed: user.redeemed || [],
    puzzleDone: user.puzzleDone || {},
    lastHouse: user.lastHouse || 0,
    lastInterior: user.lastInterior || 0
  };
}

function signSnapshot(data) {
  return crypto.createHmac('sha256', SAVE_SECRET).update(JSON.stringify(data)).digest('hex');
}

function saveFor(user) {
  const data = saveSnapshot(user);
  return { data, sig: signSnapshot(data) };
}

// Каждое изменение постоянных данных игрока увеличивает rev — по нему сравниваются снимки
function touchUser(user) {
  user.rev = (user.rev || 0) + 1;
  user.updatedAt = Date.now();
  return user;
}

function applySnapshot(user, save) {
  if (!save || typeof save !== 'object') return false;
  const data = save.data;
  const sig = save.sig;
  if (!data || typeof data !== 'object' || typeof sig !== 'string') return false;
  if (data.v !== SAVE_VERSION || String(data.id) !== String(user.id)) return false;
  const expected = signSnapshot(data);
  if (expected.length !== sig.length) return false;
  if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) return false;
  const rev = clampInt(data.rev, 0, Number.MAX_SAFE_INTEGER, 0);
  if (rev <= (user.rev || 0)) return false;

  if (typeof data.name === 'string' && data.name.trim()) user.name = data.name.trim().slice(0, 32);
  user.coins = clampInt(data.coins, 0, MAX_COINS, user.coins);
  user.rainbow = clampInt(data.rainbow, 0, MAX_RAINBOW, 0);
  user.houseLevel = clampInt(data.houseLevel, 1, 4, 1);

  if (Array.isArray(data.pets)) {
    const pets = [];
    for (const raw of data.pets.slice(0, 5)) {
      if (!raw || typeof raw !== 'object') continue;
      if (!PET_TYPES[raw.type]) continue;
      const type = raw.type;
      pets.push({
        id: typeof raw.id === 'string' && raw.id ? raw.id.slice(0, 32) : `p${Date.now().toString(36)}${pets.length}`,
        type,
        name: (typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : PET_TYPES[type].names[0]).slice(0, 20)
      });
    }
    if (pets.length) user.pets = pets;
  }
  if (Array.isArray(data.strangePets)) {
    user.strangePets = [...new Set(data.strangePets.filter((id) => typeof id === 'string' && STRANGE_PETS[id]))];
  }
  if (Array.isArray(data.secrets)) {
    user.secrets = [...new Set(data.secrets.filter((id) => SECRETS.some((s) => s.id === id)))];
  }
  const plot = Number(data.plot);
  if (Number.isInteger(plot) && plot >= 0 && plot < PLOTS.length) user.plot = plot;
  if (Array.isArray(data.redeemed)) {
    user.redeemed = [...new Set(data.redeemed.filter((c) => typeof c === 'string').map((c) => c.slice(0, 20)))];
  }
  if (data.puzzleDone && typeof data.puzzleDone === 'object' && !Array.isArray(data.puzzleDone)) {
    const done = {};
    for (const [id, ts] of Object.entries(data.puzzleDone)) {
      if (!ENTERABLE_BUILDINGS.some((b) => b.id === id)) continue;
      done[id] = Math.max(0, Number(ts) || 0);
    }
    user.puzzleDone = done;
  }
  user.lastHouse = Math.max(0, Number(data.lastHouse) || 0);
  user.lastInterior = Math.max(0, Number(data.lastInterior) || 0);
  user.rev = rev;
  user.updatedAt = Math.max(0, Number(data.updatedAt) || 0);

  // Возвращаем игрока к родному дому, чтобы он не оказался в стене после восстановления
  const home = PLOTS[user.plot];
  if (home) {
    user.x = home.x;
    user.y = home.y + 2;
  }
  return true;
}

function cityFor(user) {
  return {
    width: CITY_WIDTH,
    height: CITY_HEIGHT,
    shop: PET_TYPES,
    strange: STRANGE_PETS,
    puzzle: { cooldown: PUZZLE_COOLDOWN_MS / 1000, config: PUZZLE_CONFIG },
    puzzleLevels: BUILDING_PUZZLE_LEVEL,
    questOrder: QUEST_ORDER,
    quest: questFor(user),
    houseCosts: [0, 60, 120, 180],
    plots: PLOTS.map((p, index) => ({ ...p, index })),
    secrets: SECRETS.map((s) => ({
      id: s.id, x: s.x, y: s.y, hint: s.hint,
      text: user.secrets.includes(s.id) ? s.text : null
    })),
    buildings: ENTERABLE_BUILDINGS,
    residents: residentsList()
  };
}

function isAdmin(req) {
  const key = String(req.headers['x-admin-key'] || '');
  if (!key || key.length !== ADMIN_KEY.length) return false;
  return crypto.timingSafeEqual(Buffer.from(key), Buffer.from(ADMIN_KEY));
}

function distanceToBuilding(user, b) {
  const dx = Math.max(b.x - user.x, 0, user.x - (b.x + b.w - 1));
  const dy = Math.max(b.y - user.y, 0, user.y - (b.y + b.h - 1));
  return Math.max(dx, dy);
}

function randomUnfoundSecret(user) {
  const pool = SECRETS.filter((s) => !user.secrets.includes(s.id));
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

function addPetToUser(user, type) {
  if (user.pets.length >= 5) return null;
  const spec = PET_TYPES[type] || PET_TYPES.cat;
  const name = spec.names[user.pets.length % spec.names.length];
  const pet = { id: `p${Date.now().toString(36)}${Math.floor(Math.random() * 100)}`, type: PET_TYPES[type] ? type : 'cat', name };
  user.pets.push(pet);
  return pet;
}

function plotRect(plot) {
  return { x: plot.x, y: plot.y, w: 2, h: 2 };
}

function houseOwnerFor(plotIndex, viewer) {
  if (viewer && viewer.plot === plotIndex) return viewer;
  const residents = Object.values(db.users).filter((u) => u.plot === plotIndex);
  if (!residents.length) return null;
  residents.sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0));
  return residents[0];
}

function houseInfo(plotIndex, owner, viewer) {
  const level = Math.max(1, Math.min(4, owner.houseLevel || 1));
  const spec = HOUSE_LEVELS[level];
  const isOwn = owner.id === viewer.id;
  return {
    plot: plotIndex,
    mapSeed: plotIndex * 131 + 17,
    level,
    isOwn,
    ownerId: owner.id,
    ownerName: owner.name,
    emoji: spec.emoji,
    title: isOwn ? 'Мой дом' : `Дом: ${owner.name}`,
    levelTitle: spec.title,
    desc: spec.desc,
    pets: allPetTypes(owner),
    petNames: owner.pets.map((p) => p.name).concat((owner.strangePets || []).map((id) => (STRANGE_PETS[id] && STRANGE_PETS[id].label) || 'Странный питомец')),
    action: isOwn
      ? { label: spec.action.label, kind: 'house', cooldown: spec.action.cooldown }
      : { label: '🐾 Погладить питомцев', kind: 'visit', cooldown: 0 }
  };
}

// ---------- Головоломка «Погаси огоньки» (Lights Out) ----------
function toggleLights(board, size, idx) {
  const x = idx % size;
  const y = Math.floor(idx / size);
  const flip = (xx, yy) => {
    if (xx >= 0 && yy >= 0 && xx < size && yy < size) board[yy * size + xx] ^= 1;
  };
  flip(x, y);
  flip(x - 1, y);
  flip(x + 1, y);
  flip(x, y - 1);
  flip(x, y + 1);
}

function generatePuzzle(size, presses) {
  const total = size * size;
  let board = new Array(total).fill(0);
  for (let attempt = 0; attempt < 12; attempt++) {
    board = new Array(total).fill(0);
    const cells = Array.from({ length: total }, (_, i) => i);
    for (let i = cells.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [cells[i], cells[j]] = [cells[j], cells[i]];
    }
    for (const idx of cells.slice(0, Math.min(presses, total))) toggleLights(board, size, idx);
    if (board.some((v) => v === 1)) break;
  }
  return board;
}

// Ключ в puzzleDone — id здания (например, 'school'), кулдаун 24 часа для каждого здания
function puzzleStatus(user, buildingId) {
  const last = (user.puzzleDone && user.puzzleDone[buildingId]) || 0;
  const nextIn = Math.max(0, Math.ceil((PUZZLE_COOLDOWN_MS - (Date.now() - last)) / 1000));
  return { nextIn, available: nextIn <= 0 };
}

function buildingEmoji(building) {
  const interior = INTERIORS[building.type];
  return (interior && interior.emoji) || '🏠';
}

// Задание: ведёт игрока к следующему зданию, где ещё не разгадан тайник
function questFor(user) {
  const buildings = QUEST_ORDER
    .map((id) => ENTERABLE_BUILDINGS.find((b) => b.id === id))
    .filter(Boolean);
  const total = buildings.length;
  const solved = user.puzzleDone || {};
  const solvedCount = buildings.filter((b) => solved[b.id]).length;
  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    if (!puzzleStatus(user, b.id).available) continue;
    const level = BUILDING_PUZZLE_LEVEL[b.id] || 1;
    const cfg = PUZZLE_CONFIG[level];
    return {
      total,
      solvedCount,
      done: false,
      step: i + 1,
      nextIn: 0,
      current: {
        id: b.id,
        name: b.name,
        emoji: buildingEmoji(b),
        x: b.x, y: b.y, w: b.w, h: b.h,
        level,
        size: cfg.size,
        presses: cfg.presses,
        reward: 1
      }
    };
  }
  let soonest = null;
  for (const b of buildings) {
    const st = puzzleStatus(user, b.id);
    if (!soonest || st.nextIn < soonest.nextIn) soonest = { b, nextIn: st.nextIn };
  }
  return {
    total,
    solvedCount,
    done: true,
    step: 0,
    nextIn: soonest ? soonest.nextIn : 0,
    current: null,
    next: soonest ? { id: soonest.b.id, name: soonest.b.name, emoji: buildingEmoji(soonest.b) } : null
  };
}

function formatDuration(sec) {
  const s = Math.max(0, Math.round(sec));
  if (s < 60) return `${s} сек.`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} мин.`;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return mm ? `${h} ч ${mm} мин` : `${h} ч`;
}

function getUserFromRequest(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ')
    ? auth.slice(7)
    : String(req.query.token || req.body?.token || '');
  const id = sessions.get(token);
  return id ? db.users[id] : null;
}

const app = express();
app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.post('/api/auth', (req, res) => {
  const { initData, devName, save } = req.body || {};
  let tgUser;
  let token;

  if (BOT_TOKEN && initData) {
    tgUser = verifyInitData(initData, BOT_TOKEN);
    if (!tgUser || !tgUser.id) return res.status(401).json({ error: 'Invalid Telegram data' });
    token = crypto.randomUUID();
  } else {
    // Гостевой режим для обычного браузера (в Telegram initData передаётся всегда)
    const name = String(devName || 'Гость').slice(0, 32);
    tgUser = { id: `dev-${hashString(name)}`, first_name: name };
    token = `dev:${tgUser.id}`;
  }

  const user = ensureUser(tgUser);
  // Если сервер потерял данные (перезапуск на Render) — восстанавливаем прогресс из облачного снимка
  const restored = applySnapshot(user, save);
  if (restored) saveDb();
  sessions.set(token, user.id);
  saveDb();
  res.json({ token, self: publicUser(user), city: cityFor(user), feed: db.feed.slice(0, 20), save: saveFor(user), restored });
});

app.get('/api/state', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  res.json({ self: publicUser(user), city: cityFor(user), feed: db.feed.slice(0, 20), save: saveFor(user) });
});

app.post('/api/move', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const x = Math.max(0, Math.min(CITY_WIDTH - 1, Math.round(Number(req.body?.x)) || 0));
  const y = Math.max(0, Math.min(CITY_HEIGHT - 1, Math.round(Number(req.body?.y)) || 0));
  user.x = x;
  user.y = y;
  user.lastSeen = Date.now();
  scheduleSave();
  res.json({ ok: true, x, y });
});

// Мультиплеер: кто сейчас в городе и где
app.get('/api/players', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const now = Date.now();
  user.lastSeen = now;
  const all = Object.values(db.users);
  const online = all.filter((u) => now - (u.lastSeen || 0) < ONLINE_WINDOW_MS);
  res.json({
    online: online.length,
    players: online
      .filter((u) => u.id !== user.id)
      .map((u) => ({
        id: u.id, name: u.name, x: u.x, y: u.y, plot: u.plot,
        houseLevel: u.houseLevel, pets: allPetTypes(u)
      })),
    residents: residentsList(),
    feed: db.feed.slice(0, 20)
  });
});

app.post('/api/secret', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const id = String(req.body?.id || '');
  const secret = SECRETS.find((s) => s.id === id);
  if (!secret) return res.status(404).json({ error: 'Secret not found' });
  if (user.secrets.includes(id)) return res.json({ already: true, coins: user.coins });

  const distance = Math.abs(user.x - secret.x) + Math.abs(user.y - secret.y);
  if (distance > 4) return res.status(400).json({ error: 'Too far away' });

  const reward = 30;
  user.coins += reward;
  user.secrets.push(id);
  db.feed.unshift({ name: user.name, secretId: id, text: secret.text, at: Date.now() });
  db.feed = db.feed.slice(0, 50);
  touchUser(user);
  saveDb();
  res.json({ ok: true, text: secret.text, reward, coins: user.coins, save: saveFor(user) });
});

app.post('/api/house', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  if (user.houseLevel >= 4) return res.status(400).json({ error: 'Дом уже максимальный' });
  const cost = user.houseLevel * 60;
  if (user.coins < cost) return res.status(400).json({ error: `Нужно ${cost} монет` });
  user.coins -= cost;
  user.houseLevel += 1;
  touchUser(user);
  saveDb();
  res.json({ ok: true, level: user.houseLevel, coins: user.coins, cost, save: saveFor(user) });
});

// ---------- Дома игроков: вход внутрь и действие ----------
app.post('/api/house/enter', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const plotIndex = Number(req.body?.plot);
  const plot = Number.isInteger(plotIndex) ? PLOTS[plotIndex] : null;
  if (!plot) return res.status(404).json({ error: 'Участок не найден' });
  if (distanceToBuilding(user, plotRect(plot)) > 2) {
    return res.status(400).json({ error: 'Слишком далеко — подойди к двери дома' });
  }
  const owner = houseOwnerFor(plotIndex, user);
  if (!owner) return res.status(404).json({ error: 'Этот дом пока пустует' });
  res.json({ ok: true, house: houseInfo(plotIndex, owner, user) });
});

app.post('/api/house/action', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const plotIndex = Number(req.body?.plot);
  const plot = Number.isInteger(plotIndex) ? PLOTS[plotIndex] : null;
  if (!plot) return res.status(404).json({ error: 'Участок не найден' });
  if (distanceToBuilding(user, plotRect(plot)) > 2) {
    return res.status(400).json({ error: 'Ты уже не у двери' });
  }
  const owner = houseOwnerFor(plotIndex, user);
  if (!owner) return res.status(404).json({ error: 'Этот дом пока пустует' });

  // В гостях у соседа — только осматриваемся, без награды
  if (owner.id !== user.id) {
    const line = HOUSE_VISIT_LINES[Math.floor(Math.random() * HOUSE_VISIT_LINES.length)];
    return res.json({ ok: true, kind: 'visit', text: line, coins: user.coins, save: saveFor(user) });
  }

  const level = Math.max(1, Math.min(4, user.houseLevel || 1));
  const spec = HOUSE_LEVELS[level];
  const cooldownSec = spec.action.cooldown;
  const now = Date.now();
  const cooldownLeft = Math.ceil((cooldownSec * 1000 - (now - (user.lastHouse || 0))) / 1000);
  if (cooldownLeft > 0) return res.status(429).json({ error: `Подожди ${cooldownLeft} сек.` });
  user.lastHouse = now;

  const amount = spec.action.min + Math.floor(Math.random() * (spec.action.max - spec.action.min + 1));
  user.coins += amount;
  touchUser(user);
  saveDb();
  const line = spec.action.lines[Math.floor(Math.random() * spec.action.lines.length)];
  res.json({
    ok: true,
    kind: 'coins',
    amount,
    coins: user.coins,
    cooldown: cooldownSec,
    text: `${line} ${amount} монет! Всего: ${user.coins}.`,
    save: saveFor(user)
  });
});

// ---------- Тайники в зданиях: головоломка за радужную монету ----------
function puzzleContext(req, res) {
  const user = getUserFromRequest(req);
  if (!user) { res.status(401).json({ error: 'Unauthorized' }); return null; }
  const building = ENTERABLE_BUILDINGS.find((b) => b.id === String(req.body?.id || ''));
  if (!building) { res.status(404).json({ error: 'Здание не найдено' }); return null; }
  if (distanceToBuilding(user, building) > 2) {
    res.status(400).json({ error: 'Ты уже не у двери здания' });
    return null;
  }
  const level = BUILDING_PUZZLE_LEVEL[building.id] || 1;
  const cfg = PUZZLE_CONFIG[level];
  return { user, building, level, cfg };
}

app.post('/api/building/puzzle/start', (req, res) => {
  const ctx = puzzleContext(req, res);
  if (!ctx) return;
  const { user, building, level, cfg } = ctx;
  const ps = puzzleStatus(user, building.id);
  if (!ps.available) {
    return res.status(429).json({
      error: `Тайник уже разгадан. Возвращайся через ${formatDuration(ps.nextIn)}.`,
      cooldown: ps.nextIn,
      quest: questFor(user)
    });
  }
  const board = generatePuzzle(cfg.size, cfg.presses);
  const id = `pz-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  user.puzzle = { id, building: building.id, size: cfg.size, board };
  saveDb();
  res.json({
    ok: true,
    puzzle: {
      id, building: building.id, name: building.name, level,
      size: cfg.size, board, reward: 1, presses: cfg.presses
    },
    quest: questFor(user),
    save: saveFor(user)
  });
});

app.post('/api/building/puzzle/solve', (req, res) => {
  const ctx = puzzleContext(req, res);
  if (!ctx) return;
  const { user, building } = ctx;
  const active = user.puzzle;
  if (!active || active.id !== String(req.body?.puzzle || '') || active.building !== building.id) {
    return res.status(400).json({ error: 'Головоломка устарела — открой её заново' });
  }
  const ps = puzzleStatus(user, building.id);
  if (!ps.available) {
    return res.status(429).json({
      error: `Тайник уже разгадан. Возвращайся через ${formatDuration(ps.nextIn)}.`,
      cooldown: ps.nextIn,
      quest: questFor(user)
    });
  }
  const moves = Array.isArray(req.body?.moves) ? req.body.moves.slice(0, 64) : [];
  const board = active.board.slice();
  for (const raw of moves) {
    const idx = Number(raw);
    if (!Number.isInteger(idx) || idx < 0 || idx >= board.length) continue;
    toggleLights(board, active.size, idx);
  }
  if (board.some((v) => v !== 0)) {
    return res.status(400).json({ error: 'Пока не все огоньки погашены', board });
  }
  user.rainbow = (user.rainbow || 0) + 1;
  user.puzzleDone[building.id] = Date.now();
  user.puzzle = null;
  db.feed.unshift({
    kind: 'puzzle',
    name: user.name,
    text: `разгадал(а) тайник в «${building.name}» и получил(а) 🌈 радужную монету!`,
    at: Date.now()
  });
  db.feed = db.feed.slice(0, 50);
  touchUser(user);
  saveDb();
  res.json({
    ok: true,
    reward: 1,
    rainbow: user.rainbow,
    puzzles: Object.keys(user.puzzleDone),
    quest: questFor(user),
    building: { id: building.id, name: building.name },
    text: 'Все огоньки погасли! Ты получаешь 🌈 радужную монету!',
    save: saveFor(user)
  });
});

// ---------- Лавка чудес: покупка странных питомцев за радужные монеты ----------
app.post('/api/strange/buy', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const id = String(req.body?.id || '');
  const spec = STRANGE_PETS[id];
  if (!spec) return res.status(404).json({ error: 'Такого странного питомца нет' });
  if ((user.strangePets || []).includes(id)) return res.status(400).json({ error: 'Этот питомец уже живёт у тебя' });
  const rainbow = user.rainbow || 0;
  if (rainbow < spec.cost) {
    return res.status(400).json({ error: `Нужно ${spec.cost} 🌈 радужных монет`, rainbow });
  }
  user.rainbow = rainbow - spec.cost;
  user.strangePets.push(id);
  touchUser(user);
  saveDb();
  res.json({
    ok: true,
    pet: { id, type: id, name: spec.label },
    rainbow: user.rainbow,
    strangePets: user.strangePets,
    save: saveFor(user)
  });
});

app.post('/api/pet', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const action = req.body?.action;

  if (action === 'buy') {
    const type = String(req.body?.type || '');
    const spec = PET_TYPES[type];
    if (!spec) return res.status(400).json({ error: 'Неизвестный питомец' });
    if (user.pets.length >= 5) return res.status(400).json({ error: 'Максимум 5 питомцев' });
    if (user.coins < spec.cost) return res.status(400).json({ error: `Нужно ${spec.cost} монет` });
    user.coins -= spec.cost;
    const name = spec.names[user.pets.length % spec.names.length];
    const pet = { id: `p${Date.now().toString(36)}`, type, name };
    user.pets.push(pet);
    touchUser(user);
    saveDb();
    return res.json({ ok: true, pet, coins: user.coins, save: saveFor(user) });
  }

  if (action === 'rename') {
    const pet = user.pets.find((p) => p.id === String(req.body?.id || ''));
    if (!pet) return res.status(404).json({ error: 'Питомец не найден' });
    pet.name = String(req.body?.name || '').trim().slice(0, 20) || pet.name;
    touchUser(user);
    saveDb();
    return res.json({ ok: true, pet, save: saveFor(user) });
  }

  res.status(400).json({ error: 'Unknown action' });
});

// ---------- Здания: вход и действия внутри ----------
app.post('/api/enter', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const building = ENTERABLE_BUILDINGS.find((b) => b.id === String(req.body?.id || ''));
  if (!building) return res.status(404).json({ error: 'Здание не найдено' });
  if (distanceToBuilding(user, building) > 2) return res.status(400).json({ error: 'Слишком далеко — подойди к двери' });
  const interior = INTERIORS[building.type] || INTERIORS.cafe;
  const level = BUILDING_PUZZLE_LEVEL[building.id] || 1;
  const cfg = PUZZLE_CONFIG[level];
  const ps = puzzleStatus(user, building.id);
  const quest = questFor(user);
  res.json({
    ok: true,
    building,
    quest,
    interior: {
      emoji: interior.emoji,
      title: interior.title,
      desc: interior.desc,
      action: interior.action,
      shop: building.type === 'petshop' ? PET_TYPES : null,
      isQuest: Boolean(quest.current && quest.current.id === building.id),
      puzzle: {
        level,
        size: cfg.size,
        presses: cfg.presses,
        reward: 1,
        cooldown: Math.round(PUZZLE_COOLDOWN_MS / 1000),
        available: ps.available,
        nextIn: ps.nextIn
      }
    },
    save: saveFor(user)
  });
});

app.post('/api/interior/action', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const building = ENTERABLE_BUILDINGS.find((b) => b.id === String(req.body?.id || ''));
  if (!building) return res.status(404).json({ error: 'Здание не найдено' });
  if (distanceToBuilding(user, building) > 2) return res.status(400).json({ error: 'Ты уже не у двери' });
  const interior = INTERIORS[building.type] || INTERIORS.cafe;
  const action = interior.action;
  if (!action || action.kind === 'shop' || action.kind === 'strange') {
    return res.status(400).json({ error: 'Здесь нечего делать' });
  }

  const now = Date.now();
  const cooldownLeft = Math.ceil(((action.cooldown || 15) * 1000 - (now - (user.lastInterior || 0))) / 1000);
  if (cooldownLeft > 0) return res.status(429).json({ error: `Подожди ${cooldownLeft} сек.` });
  user.lastInterior = now;

  if (action.kind === 'hint') {
    const secret = randomUnfoundSecret(user);
    if (!secret) {
      const bonus = 15;
      user.coins += bonus;
      touchUser(user);
      saveDb();
      return res.json({ ok: true, kind: 'coins', amount: bonus, coins: user.coins, text: `Все секреты уже найдены! Вот тебе ${bonus} монет за старание.`, save: saveFor(user) });
    }
    touchUser(user);
    saveDb();
    return res.json({ ok: true, kind: 'hint', secretId: secret.id, text: `Подсказка: ${secret.hint}`, save: saveFor(user) });
  }

  const amount = action.min + Math.floor(Math.random() * (action.max - action.min + 1));
  user.coins += amount;
  touchUser(user);
  saveDb();
  res.json({ ok: true, kind: 'coins', amount, coins: user.coins, text: `Ты получил ${amount} монет! Всего: ${user.coins}.`, save: saveFor(user) });
});

// ---------- Промокоды ----------
app.post('/api/promo', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!code) return res.status(400).json({ error: 'Введи промокод' });
  const promo = db.promos.find((p) => p.code === code);
  if (!promo) return res.status(404).json({ error: 'Такого промокода не существует' });
  if (!promo.active) return res.status(400).json({ error: 'Промокод больше не активен' });
  if (promo.maxUses > 0 && promo.used >= promo.maxUses) return res.status(400).json({ error: 'Лимит активаций исчерпан' });
  if (user.redeemed.includes(code)) return res.status(400).json({ error: 'Ты уже активировал этот промокод' });

  let text = `Промокод ${code} активирован!`;
  const parts = [];
  if (promo.coins > 0) {
    user.coins += promo.coins;
    parts.push(`+${promo.coins} монет`);
  }
  let pet = null;
  if (promo.pet && PET_TYPES[promo.pet]) {
    pet = addPetToUser(user, promo.pet);
    if (pet) {
      parts.push(`питомец ${pet.name} (${PET_TYPES[pet.type].label})`);
    } else {
      user.coins += 50;
      parts.push('+50 монет (все питомцы уже с тобой)');
    }
  }
  user.redeemed.push(code);
  promo.used = (promo.used || 0) + 1;
  touchUser(user);
  saveDb();
  res.json({ ok: true, text: `${text} ${parts.join(', ')}!`, coins: user.coins, pet, redeemed: user.redeemed, save: saveFor(user) });
});

// ---------- Админ-панель (только по ключу) ----------
app.post('/api/admin/login', (req, res) => {
  const key = String(req.body?.key || '').trim();
  if (!key || key.length !== ADMIN_KEY.length || !crypto.timingSafeEqual(Buffer.from(key), Buffer.from(ADMIN_KEY))) {
    return res.status(401).json({ error: 'Неверный ключ админа' });
  }
  res.json({ ok: true });
});

app.get('/api/admin/overview', (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Admin only' });
  const now = Date.now();
  const users = Object.values(db.users)
    .sort((a, b) => (b.lastSeen || 0) - (a.lastSeen || 0))
    .map((u) => ({
      id: u.id,
      name: u.name,
      coins: u.coins,
      rainbow: u.rainbow || 0,
      houseLevel: u.houseLevel,
      pets: u.pets.length,
      petTypes: u.pets.map((p) => p.type),
      strange: (u.strangePets || []).length,
      puzzles: Object.keys(u.puzzleDone || {}).length,
      secrets: u.secrets.length,
      redeemed: (u.redeemed || []).length,
      plot: u.plot,
      lastSeen: u.lastSeen || 0,
      online: now - (u.lastSeen || 0) < ONLINE_WINDOW_MS
    }));
  res.json({
    stats: {
      users: users.length,
      online: users.filter((u) => u.online).length,
      coins: users.reduce((s, u) => s + u.coins, 0),
      rainbow: users.reduce((s, u) => s + u.rainbow, 0),
      puzzles: users.reduce((s, u) => s + u.puzzles, 0),
      secrets: users.reduce((s, u) => s + u.secrets, 0),
      promos: db.promos.length
    },
    users,
    promos: db.promos,
    feed: db.feed.slice(0, 20)
  });
});

app.post('/api/admin/promo', (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Admin only' });
  const code = String(req.body?.code || '').trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,20}$/.test(code)) return res.status(400).json({ error: 'Код: 3–20 символов, латиница/цифры' });
  const coins = Math.max(0, Math.min(1000000, Math.round(Number(req.body?.coins) || 0)));
  const pet = PET_TYPES[req.body?.pet] ? req.body.pet : null;
  const maxUses = Math.max(0, Math.min(1000000, Math.round(Number(req.body?.maxUses) || 0)));
  if (!coins && !pet) return res.status(400).json({ error: 'Укажи монеты или питомца' });

  const existing = db.promos.find((p) => p.code === code);
  if (existing) {
    existing.coins = coins;
    existing.pet = pet;
    existing.maxUses = maxUses;
    existing.active = true;
    saveDb();
    return res.json({ ok: true, promo: existing, updated: true });
  }
  const promo = { code, coins, pet, maxUses, used: 0, active: true, createdAt: Date.now() };
  db.promos.unshift(promo);
  saveDb();
  res.json({ ok: true, promo, updated: false });
});

app.post('/api/admin/promo/toggle', (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Admin only' });
  const promo = db.promos.find((p) => p.code === String(req.body?.code || '').toUpperCase());
  if (!promo) return res.status(404).json({ error: 'Промокод не найден' });
  promo.active = !promo.active;
  saveDb();
  res.json({ ok: true, promo });
});

app.post('/api/admin/promo/delete', (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Admin only' });
  const code = String(req.body?.code || '').toUpperCase();
  const before = db.promos.length;
  db.promos = db.promos.filter((p) => p.code !== code);
  if (db.promos.length === before) return res.status(404).json({ error: 'Промокод не найден' });
  saveDb();
  res.json({ ok: true });
});

app.post('/api/admin/user/coins', (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Admin only' });
  const user = db.users[String(req.body?.id || '')];
  if (!user) return res.status(404).json({ error: 'Игрок не найден' });
  const delta = Math.round(Number(req.body?.delta) || 0);
  user.coins = Math.max(0, Math.min(1000000, user.coins + delta));
  touchUser(user);
  saveDb();
  res.json({ ok: true, coins: user.coins });
});

app.post('/api/admin/broadcast', async (req, res) => {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Admin only' });
  if (!bot) return res.status(400).json({ error: 'Бот не запущен (нет BOT_TOKEN)' });
  const text = String(req.body?.text || '').trim().slice(0, 800);
  if (!text) return res.status(400).json({ error: 'Пустое сообщение' });
  const ids = Object.keys(db.users).filter((id) => /^\d+$/.test(id));
  let sent = 0;
  let failed = 0;
  for (const id of ids) {
    try {
      await bot.api.sendMessage(id, text);
      sent += 1;
    } catch {
      failed += 1;
    }
  }
  res.json({ ok: true, sent, failed });
});

// ---------- Telegram-бот ----------
const USE_WEBHOOK = Boolean(BOT_TOKEN) && /^https:\/\//i.test(WEBAPP_URL) && process.env.FORCE_POLLING !== '1';
const WEBHOOK_PATH = '/telegram/webhook';
const WEBHOOK_SECRET = crypto.createHash('sha256').update(`webhook:${BOT_TOKEN}`).digest('hex').slice(0, 48);

const BTN_CITY = { text: '🏙 Открыть Пиксель-Город', web_app: { url: WEBAPP_URL } };

function exploreKeyboard() {
  return {
    inline_keyboard: [
      [{ text: '☕ Исследовать кафе', callback_data: 'explore:cafe' }, { text: '🌳 Парк', callback_data: 'explore:park' }],
      [{ text: '📚 Библиотека', callback_data: 'explore:library' }, { text: '🐾 Зоомагазин', callback_data: 'explore:petshop' }],
      [{ text: '🎬 Кинотеатр', callback_data: 'explore:cinema' }, { text: '⛲ Площадь', callback_data: 'explore:plaza' }],
      [BTN_CITY]
    ]
  };
}

function welcomeText() {
  return [
    '🏙️✨ <b>Добро пожаловать в Пиксель-Город!</b> ✨🏙️',
    '',
    '<i>Город, где каждый пиксель живой.</i>',
    '',
    '🏠 <b>Дом</b> — заходи внутрь: ищи монеты и прокачай до особняка',
    '🔐 <b>Тайники</b> — в каждом здании (школа, банк, кафе…) спрятан люк с головоломкой, за победу 🌈 радужная монета',
    '🎯 <b>Задание</b> — команда /quest подскажет, в какое здание идти за следующей загадкой',
    '🔮 <b>Лавка чудес</b> — странные питомцы за радужные монеты',
    '🐾 <b>Питомцы</b> — ищи их в кафе, парке и других местах',
    '✦ <b>Секреты</b> — 12 спрятанных звёзд на карте',
    '🚪 <b>Здания</b> — заходи в кафе, школу, зоомагазин и другие: внутри можно ходить',
    '🎁 <b>Промокоды</b> — вводи в разделе «Промо», начни с <code>PIXELSTART</code>',
    '👥 <b>Мультиплеер</b> — гуляй по городу вместе со всеми',
    '',
    '<i>Куда отправимся сначала?</i> 👇'
  ].join('\n');
}

function helpText() {
  return [
    '📖 <b>Как играть в Пиксель-Городе</b>',
    '',
    '🏙️ Нажми <b>«Открыть Пиксель-Город»</b> — откроется город.',
    '🎮 <b>WASD</b> или стрелки — ходьба, <b>клик</b> — идти к точке.',
    '✦ Розовые звёздочки — секреты. Подойди и нажми: <b>+30 монет</b>.',
    '🚪 Нажми на здание или кнопку «Войти» — откроется комната, по которой можно ходить: подойди к стойке и нажми <b>E</b>.',
    '🏠 Нажми на свой дом — внутри можно найти монеты и улучшить его, а в дома соседей можно заходить в гости.',
    '🔐 В каждом здании (школа, банк, кафе, библиотека…) есть потайной люк в полу — он ведёт в тайник с головоломкой «Погаси огоньки». Чем сложнее заведение, тем больше поле (3×3 или 4×4). За победу — 🌈 радужная монета (раз в сутки для каждого здания).',
    '🎯 Панель задания в городе и команда /quest подсказывают, в какое здание идти за следующей загадкой.',
    '🔮 В «Лавке чудес» на главной улице за радужные монеты продают странных питомцев.',
    '🎁 Промокоды — во вкладке «Промо» (стартовый: <code>PIXELSTART</code>).',
    '🐾 Питомцев можно найти кнопками ниже или купить в зоомагазине.',
    '🏠 Монеты тратятся на улучшение дома и новых питомцев.',
    '',
    '<i>Команды:</i> /start, /city, /secrets, /quest, /help'
  ].join('\n');
}

let bot = null;
if (BOT_TOKEN) {
  bot = new Bot(BOT_TOKEN);
  bot.catch((err) => {
    const e = err.error || err;
    console.error('Bot handler error:', e?.message || String(e));
  });

  bot.command('start', (ctx) => ctx.reply(welcomeText(), {
    parse_mode: 'HTML',
    reply_markup: exploreKeyboard()
  }));

  bot.command(['city', 'game'], (ctx) => ctx.reply(
    '🏙️ <b>Город ждёт тебя!</b>\n\n<i>Нажми кнопку ниже, чтобы войти:</i>',
    { parse_mode: 'HTML', reply_markup: { inline_keyboard: [[BTN_CITY]] } }
  ));

  bot.command('help', (ctx) => ctx.reply(helpText(), {
    parse_mode: 'HTML',
    reply_markup: exploreKeyboard()
  }));

  bot.command('secrets', (ctx) => {
    const user = db.users[String(ctx.from?.id)];
    if (!user) return ctx.reply('Ты ещё не заходил в город. Нажми /start.');
    const found = user.secrets.length;
    const list = SECRETS.map((s) => `${user.secrets.includes(s.id) ? '✅' : '🔒'} ${s.hint}`).join('\n');
    return ctx.reply(`✦ <b>Секреты города: ${found}/${SECRETS.length}</b>\n\n${list}`, {
      parse_mode: 'HTML',
      reply_markup: { inline_keyboard: [[BTN_CITY]] }
    });
  });

  bot.command('quest', (ctx) => {
    const user = db.users[String(ctx.from?.id)];
    if (!user) return ctx.reply('Ты ещё не заходил в город. Нажми /start.');
    const q = questFor(user);
    if (q.current) {
      const c = q.current;
      return ctx.reply(
        `🎯 <b>Задание: ${c.emoji} ${c.name}</b>\n\nВнутри спрятан тайник с головоломкой ${c.size}×${c.size} (награда 1 🌈).\nИщи люк в полу. Разгадано тайников: ${q.solvedCount}/${q.total}.`,
        { parse_mode: 'HTML', reply_markup: { inline_keyboard: [[BTN_CITY]] } }
      );
    }
    return ctx.reply(
      `🏆 <b>Все тайники разгаданы: ${q.solvedCount}/${q.total}!</b>\n\nСледующий откроется через ${formatDuration(q.nextIn)}${q.next ? ` — ${q.next.emoji} ${q.next.name}` : ''}.`,
      { parse_mode: 'HTML', reply_markup: { inline_keyboard: [[BTN_CITY]] } }
    );
  });

  bot.on('callback_query:data', async (ctx) => {
    const data = ctx.callbackQuery.data || '';
    if (!data.startsWith('explore:')) return ctx.answerCallbackQuery();
    if (!ctx.from) return ctx.answerCallbackQuery();

    const key = data.slice('explore:'.length);
    const spot = EXPLORE_SPOTS[key];
    if (!spot) return ctx.answerCallbackQuery({ text: 'Неизвестное место' });

    const user = ensureUser(ctx.from);
    const now = Date.now();
    const cooldownLeft = Math.ceil((6000 - (now - (user.lastExplore || 0))) / 1000);
    if (cooldownLeft > 0) {
      return ctx.answerCallbackQuery({ text: `⏳ Подожди ${cooldownLeft} сек.`, show_alert: false });
    }
    user.lastExplore = now;

    const line = spot.lines[Math.floor(Math.random() * spot.lines.length)];
    let outcome;
    const roll = Math.random();
    const canGetPet = user.pets.length < 5;

    if (canGetPet && roll < 0.55) {
      const type = spot.pets[Math.floor(Math.random() * spot.pets.length)];
      const spec = PET_TYPES[type];
      const name = spec.names[user.pets.length % spec.names.length];
      const pet = { id: `p${Date.now().toString(36)}`, type, name };
      user.pets.push(pet);
      outcome = `🐾 <b>Ты нашёл питомца: ${name}</b> (${spec.label.toLowerCase()})!\nОн уже ждёт тебя в городе — загляни в раздел «Питомцы».`;
      await ctx.answerCallbackQuery({ text: `🐾 Найден питомец: ${name}!` });
    } else if (roll < 0.9 || !canGetPet) {
      const [min, max] = spot.coins;
      const amount = min + Math.floor(Math.random() * (max - min + 1));
      user.coins += amount;
      outcome = `💰 <b>Ты нашёл ${amount} монет!</b>\nВсего монет: <b>${user.coins}</b>.`;
      await ctx.answerCallbackQuery({ text: `💰 +${amount} монет` });
    } else {
      outcome = '🌫️ <i>Пока никого не нашлось. Загляни ещё раз чуть позже!</i>';
      await ctx.answerCallbackQuery({ text: 'Никого нет...' });
    }
    touchUser(user);
    saveDb();

    const text = [
      `${spot.emoji} <b>${spot.title}</b>`,
      '',
      line,
      '',
      outcome,
      '',
      '<i>Куда отправимся дальше?</i> 👇'
    ].join('\n');

    try {
      await ctx.editMessageText(text, { parse_mode: 'HTML', reply_markup: exploreKeyboard() });
    } catch {
      await ctx.reply(text, { parse_mode: 'HTML', reply_markup: exploreKeyboard() });
    }
  });

  bot.on('message:web_app_data', (ctx) => {
    const data = ctx.message.web_app_data.data || '';
    return ctx.reply(`📨 Из города пришло сообщение: ${data}`);
  });

  if (USE_WEBHOOK) {
    const handleWebhook = webhookCallback(bot, 'express', { secretToken: WEBHOOK_SECRET });
    app.post(WEBHOOK_PATH, (req, res) => {
      handleWebhook(req, res).catch((err) => {
        const e = err?.error || err;
        console.error('Webhook handler error:', e?.message || String(e));
        if (!res.headersSent) res.sendStatus(200);
      });
    });
  }
}

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// При остановке сервиса (Render присылает SIGTERM) дописываем отложенное сохранение
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.on(sig, () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    saveDb();
    process.exit(0);
  });
}

app.listen(PORT, async () => {
  console.log(`Pixel city HTTP server on port ${PORT}`);
  console.log(`Web App URL: ${WEBAPP_URL}`);
  if (!bot) {
    console.log('Telegram bot: disabled (dev mode, set BOT_TOKEN)');
    return;
  }
  if (USE_WEBHOOK) {
    try {
      await bot.api.setWebhook(`${WEBAPP_URL}${WEBHOOK_PATH}`, {
        secret_token: WEBHOOK_SECRET,
        drop_pending_updates: true,
        allowed_updates: ['message', 'callback_query']
      });
      console.log(`Telegram bot: webhook set to ${WEBAPP_URL}${WEBHOOK_PATH}`);
    } catch (err) {
      console.error('Webhook setup failed, falling back to long polling:', err.message);
      bot.start().catch((e) => console.error('Telegram bot error:', e));
    }
  } else {
    bot.start().catch((err) => console.error('Telegram bot error:', err));
  }
});
