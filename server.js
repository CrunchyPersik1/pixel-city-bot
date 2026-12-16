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

const CITY_WIDTH = 36;
const CITY_HEIGHT = 22;

const PLOTS = [
  { x: 5, y: 6 }, { x: 10, y: 6 }, { x: 15, y: 6 }, { x: 21, y: 3 },
  { x: 24, y: 11 }, { x: 29, y: 11 }, { x: 33, y: 12 }, { x: 5, y: 13 },
  { x: 10, y: 13 }, { x: 15, y: 13 }, { x: 24, y: 18 }, { x: 29, y: 18 }
];

const SECRETS = [
  { id: 's1', x: 4, y: 3, hint: 'Северо-запад, у самого старого дуба', text: 'Под дубом лежала карта сокровищ. Но это оказалось меню пекарни — и в нём были написаны настоящие сокровища: Hot Dog и кофе.' },
  { id: 's2', x: 13, y: 3, hint: 'Севернее верхней улицы, рядом с забором', text: 'Кто-то выцарапал на заборе: «Если нашёл это — значит, ты тоже resided в этом городе». Почерк удивительно знакомый.' },
  { id: 's3', x: 31, y: 4, hint: 'Восточный край, где начинается вода', text: 'У самого пруда стоит пустая скамейка. Говорят, если подождать семь минут, на ней появится кот-философ.' },
  { id: 's4', x: 8, y: 8, hint: 'Между дубами у верхней дорожки', text: 'В траве блестит старинный ключ. От чего он — неизвестно, но он точно никуда не ведёт. Просто красивый.' },
  { id: 's5', x: 20, y: 8, hint: 'Центр города, у перекрёстка', text: 'На перекрёстке нарисована стрелка. Куда бы ты ни пошёл, она всегда будет показывать домой.' },
  { id: 's6', x: 35, y: 9, hint: 'Крайний восток, у тихого переулка', text: 'Здесь кто-то прятал письма в бутылке. Все письма начинаются со слов: «Привет, сосед!»' },
  { id: 's7', x: 3, y: 12, hint: 'Западная окраина, у старой изгороди', text: 'За изгородью живёт очень важная улитка. Она медленно, но обязательно обходит весь город каждые сто лет.' },
  { id: 's8', x: 17, y: 12, hint: 'Ровно в центре, где пахнет пирогами', text: 'Из подземного окна доносится запах корицы. Говорят, там живёт пекарь, который печёт пироги для всех жителей сразу.' },
  { id: 's9', x: 27, y: 14, hint: 'Южнее пруда, у старого дерева', text: 'На коре дерева написан пароль от города. Но буквы стёрты, осталось только: «...и пицца».' },
  { id: 's10', x: 7, y: 19, hint: 'Юго-запад, у тихой тропинки', text: 'Тропинка ведёт к маленькому домику, где живёт старый пиксель. Он помнит всех, кто здесь был, даже если они ушли.' },
  { id: 's11', x: 20, y: 20, hint: 'Самая южная точка города', text: 'Здесь закат всегда на один пиксель ярче. Никто не знает почему. Все просто спорят и смотрят.' },
  { id: 's12', x: 34, y: 20, hint: 'Юго-восточный угол, за последним домом', text: 'За последним домом стоит почтовый ящик. Он пуст. Но если заглянуть внутрь — там всегда лежит записка: «Спасибо, что заглянул».' }
];

const PET_TYPES = {
  cat: { label: 'Кот', cost: 40, names: ['Мурка', 'Барсик', 'Симба', 'Снежок'] },
  dog: { label: 'Пёс', cost: 55, names: ['Джек', 'Лаки', 'Рекс', 'Бим'] },
  fox: { label: 'Лис', cost: 75, names: ['Рыжик', 'Лиза', 'Фокс', 'Искра'] },
  slime: { label: 'Слайм', cost: 95, names: ['Пузырь', 'Желе', 'Капля', 'Булька'] },
  dragon: { label: 'Дракончик', cost: 140, names: ['Спиро', 'Рики', 'Драко', 'Искра'] }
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

function saveDb() {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(db));
  } catch (err) {
    console.error('Failed to save data:', err.message);
  }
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
      .sort(([a], [b]) => a.localeCompare(b))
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
      createdAt: Date.now()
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
    residents: Object.values(db.users).map((u) => ({
      id: u.id,
      name: u.name,
      plot: u.plot,
      level: u.houseLevel,
      pets: u.pets.map((p) => p.type)
    }))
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
  saveDb();
  res.json({ ok: true, x, y });
});

app.post('/api/secret', (req, res) => {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: 'Unauthorized' });
  const id = String(req.body?.id || '');
  const secret = SECRETS.find((s) => s.id === id);
  if (!secret) return res.status(404).json({ error: 'Secret not found' });
  if (user.secrets.includes(id)) return res.json({ already: true, coins: user.coins });

  const distance = Math.abs(user.x - secret.x) + Math.abs(user.y - secret.y);
  if (distance > 3) return res.status(400).json({ error: 'Too far away' });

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

const USE_WEBHOOK = Boolean(BOT_TOKEN) && /^https:\/\//i.test(WEBAPP_URL) && process.env.FORCE_POLLING !== '1';
const WEBHOOK_PATH = '/telegram/webhook';
const WEBHOOK_SECRET = crypto.createHash('sha256').update(`webhook:${BOT_TOKEN}`).digest('hex').slice(0, 48);

let bot = null;
if (BOT_TOKEN) {
  bot = new Bot(BOT_TOKEN);
  bot.catch((err) => {
    const e = err.error || err;
    console.error('Bot handler error:', e?.message || String(e));
  });
  const openButton = {
    reply_markup: {
      inline_keyboard: [[{ text: 'Открыть Пиксель-Город', web_app: { url: WEBAPP_URL } }]]
    }
  };

  bot.command('start', (ctx) => ctx.reply(
    'Добро пожаловать в Пиксель-Город! Строй дом, находи секреты и собирай питомцев.\n\nНажми кнопку, чтобы войти:',
    openButton
  ));

  bot.command(['city', 'game'], (ctx) => ctx.reply('Твой город ждёт:', openButton));

  bot.command('help', (ctx) => ctx.reply(
    'Как играть:\n\n' +
    '• WASD / стрелки или клик — перемещение по городу\n' +
    '• Светящиеся точки — секреты. Подойди ближе и нажми на них\n' +
    '• За секреты дают монеты\n' +
    '• Монеты тратятся на улучшение дома и новых питомцев\n' +
    '• Питомцы ходят за тобой\n\n' +
    'Команды: /start, /city, /secrets, /help'
  ));

  bot.command('secrets', (ctx) => {
    const user = db.users[String(ctx.from?.id)];
    if (!user) return ctx.reply('Ты ещё не заходил в город. Нажми /start.');
    const found = user.secrets.length;
    const list = SECRETS.map((s) => `${user.secrets.includes(s.id) ? '+' : '-'} ${s.hint}`).join('\n');
    return ctx.reply(`Найдено секретов: ${found}/${SECRETS.length}\n\n${list}`);
  });

  bot.on('message:web_app_data', (ctx) => {
    const data = ctx.message.web_app_data.data || '';
    return ctx.reply(`Из города пришло сообщение: ${data}`);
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
