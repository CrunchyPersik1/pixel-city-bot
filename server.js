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

function loadDb() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (parsed && typeof parsed === 'object' && parsed.users && parsed.feed) return parsed;
  } catch { /* fresh database */ }
  return { users: {}, feed: [] };
}

let db = loadDb();
const sessions = new Map();
let saveTimer = null;

function saveDb() {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(db));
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
      houseLevel: 1,
      pets: [{ id: 'p1', type: 'cat', name: 'Мурка' }],
      secrets: [],
      x: home.x,
      y: home.y + 2,
      plot,
      createdAt: Date.now(),
      lastSeen: Date.now()
    };
    db.users[id] = user;
    saveDb();
  }
  user.lastSeen = Date.now();
  return user;
}

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    coins: user.coins,
    houseLevel: user.houseLevel,
    pets: user.pets,
    secrets: user.secrets.length,
    x: user.x,
    y: user.y,
    plot: user.plot
  };
}

function residentsList() {
  return Object.values(db.users).map((u) => ({
    id: u.id,
    name: u.name,
    plot: u.plot,
    level: u.houseLevel,
    pets: u.pets.map((p) => p.type)
  }));
}

function cityFor(user) {
  return {
    width: CITY_WIDTH,
    height: CITY_HEIGHT,
    shop: PET_TYPES,
    houseCosts: [0, 60, 120, 180],
    plots: PLOTS.map((p, index) => ({ ...p, index })),
    secrets: SECRETS.map((s) => ({
      id: s.id, x: s.x, y: s.y, hint: s.hint,
      text: user.secrets.includes(s.id) ? s.text : null
    })),
    residents: residentsList()
  };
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
  const { initData, devName } = req.body || {};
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
  sessions.set(token, user.id);
  saveDb();
  res.json({ token, self: publicUser(user), city: cityFor(user), feed: db.feed.slice(0, 20) });
});

app.get('/api/state', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  res.json({ self: publicUser(user), city: cityFor(user), feed: db.feed.slice(0, 20) });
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
        houseLevel: u.houseLevel, pets: u.pets.map((p) => p.type)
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
  saveDb();
  res.json({ ok: true, text: secret.text, reward, coins: user.coins });
});

app.post('/api/house', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  if (user.houseLevel >= 4) return res.status(400).json({ error: 'Дом уже максимальный' });
  const cost = user.houseLevel * 60;
  if (user.coins < cost) return res.status(400).json({ error: `Нужно ${cost} монет` });
  user.coins -= cost;
  user.houseLevel += 1;
  saveDb();
  res.json({ ok: true, level: user.houseLevel, coins: user.coins, cost });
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
    saveDb();
    return res.json({ ok: true, pet, coins: user.coins });
  }

  if (action === 'rename') {
    const pet = user.pets.find((p) => p.id === String(req.body?.id || ''));
    if (!pet) return res.status(404).json({ error: 'Питомец не найден' });
    pet.name = String(req.body?.name || '').trim().slice(0, 20) || pet.name;
    saveDb();
    return res.json({ ok: true, pet });
  }

  res.status(400).json({ error: 'Unknown action' });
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
    '🏠 <b>Дом</b> — построй и прокачай до особняка',
    '🐾 <b>Питомцы</b> — ищи их в кафе, парке и других местах',
    '✦ <b>Секреты</b> — 12 спрятанных звёзд на карте',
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
    '🐾 Питомцев можно найти кнопками ниже или купить в магазине.',
    '🏠 Монеты тратятся на улучшение дома и новых питомцев.',
    '',
    '<i>Команды:</i> /start, /city, /secrets, /help'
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
