(function () {
  'use strict';

  const tg = window.Telegram && window.Telegram.WebApp;
  const $ = (id) => document.getElementById(id);
  const PET_EMOJI = { cat: '🐱', dog: '🐶', fox: '🦊', slime: '🟢', dragon: '🐲' };
  const STRANGE_EMOJI = {
    duck: '🐤', ram: '🐏', dino: '🦕', star: '⭐', bush: '🌿', sand: '🏜️', grin: '🍄', sunfox: '🦊',
    frog: '🐸', bubbles: '🫧', worm: '🐛', stump: '🪵', leaf: '🍃', spiky: '🌵', snapper: '🐊', ghost: '🕯️'
  };
  const TAB_TITLES = { house: 'Мой дом', houses: 'Дома игроков', pets: 'Питомцы', secrets: 'Секреты', promo: 'Промокоды', feed: 'Лента города' };
  const HOUSE_TITLES = ['Деревянная избушка', 'Дом с трубой', 'Двухэтажный дом', 'Особняк с башенкой'];
  const ADMIN_STORE = 'pixel-admin-key';

  let token = '';
  let self = null;
  let city = null;
  let feed = [];
  let onlinePlayers = [];
  let onlineCount = 1;
  let game = null;
  let activeTab = null;
  let lastSentTile = '';
  let moveTimer = null;
  let pollTimer = null;

  let nearEntrance = null;
  let currentHouse = null;
  let housePrompt = null;
  let housePromptTimer = null;
  let houseMsgTimer = null;
  let houseCooldownUntil = 0;
  let puzzle = null;
  let shopCtx = null;
  let questTimer = null;
  let questEndsAt = 0;
  let residentsSig = '';

  let adminKey = '';
  let adminData = null;

  // ---------- Облачное сохранение прогресса ----------
  // Сервер на бесплатном Render теряет data/state.json при перезапуске, поэтому последний
  // подписанный снимок прогресса хранится у игрока: в Telegram CloudStorage и в localStorage.
  const SAVE_LS_PREFIX = 'pixel-city-save-v1:';
  const SAVE_TG_KEY = 'pixel_city_save_v1';
  const SAVE_TG_MAX = 4000;
  const saveOwnerKey = (() => {
    const u = tg?.initDataUnsafe?.user;
    if (u && u.id) return String(u.id);
    const params = new URLSearchParams(location.search);
    return `dev:${params.get('name') || 'Гость'}`;
  })();
  const SAVE_LS_KEY = SAVE_LS_PREFIX + saveOwnerKey;
  let authBody = null;
  let authInFlight = null;

  function saveRev(save) {
    return save && save.data && Number(save.data.rev) > 0 ? Number(save.data.rev) : 0;
  }

  function readLocalSave() {
    try {
      const raw = localStorage.getItem(SAVE_LS_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed && parsed.data && typeof parsed.sig === 'string' ? parsed : null;
    } catch {
      return null;
    }
  }

  function tgCloudGet(key) {
    return new Promise((resolve) => {
      try {
        const cs = tg?.CloudStorage;
        if (!cs || typeof cs.getItem !== 'function') return resolve(null);
        let settled = false;
        const finish = (value) => {
          if (settled) return;
          settled = true;
          resolve(value);
        };
        setTimeout(() => finish(null), 1500);
        cs.getItem(key, (err, value) => {
          if (err || !value) return finish(null);
          try {
            const parsed = JSON.parse(value);
            finish(parsed && parsed.data && typeof parsed.sig === 'string' ? parsed : null);
          } catch {
            finish(null);
          }
        });
      } catch {
        resolve(null);
      }
    });
  }

  async function loadBestSave() {
    const local = readLocalSave();
    const cloud = await tgCloudGet(SAVE_TG_KEY);
    if (saveRev(cloud) > saveRev(local)) return cloud;
    return local || cloud;
  }

  function storeSave(save) {
    if (!save || !save.data || typeof save.sig !== 'string') return;
    const local = readLocalSave();
    if (saveRev(save) < saveRev(local)) return;
    const raw = JSON.stringify(save);
    try {
      localStorage.setItem(SAVE_LS_KEY, raw);
    } catch { /* переполнено — не страшно */ }
    try {
      const cs = tg?.CloudStorage;
      if (cs && typeof cs.setItem === 'function' && raw.length <= SAVE_TG_MAX) {
        cs.setItem(SAVE_TG_KEY, raw, () => {});
      }
    } catch { /* CloudStorage недоступен */ }
  }

  function applyAuthState() {
    if (game) game.setState(city, self);
    renderHUD();
    if (activeTab === 'houses') renderHouses();
  }

  async function performAuth() {
    if (authInFlight) return authInFlight;
    authInFlight = (async () => {
      const saved = await loadBestSave();
      const body = { ...(authBody || {}), ...(saved ? { save: saved } : {}) };
      const auth = await api('/api/auth', { method: 'POST', body, noRetry: true });
      token = auth.token;
      self = auth.self;
      city = auth.city;
      feed = auth.feed || [];
      return auth;
    })();
    try {
      return await authInFlight;
    } finally {
      authInFlight = null;
    }
  }

  async function api(path, options = {}) {
    let res;
    try {
      res = await fetch(path, {
        method: options.method || 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(options.admin && adminKey ? { 'X-Admin-Key': adminKey } : {})
        },
        body: options.body ? JSON.stringify(options.body) : undefined
      });
    } catch {
      throw new Error('Нет связи с городом. Проверь интернет и попробуй ещё раз.');
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && path !== '/api/auth' && authBody && !options.noRetry) {
      // Сервер перезапустился и забыл сессию — входим заново (прогресс подтянется из облака) и повторяем запрос
      await performAuth();
      applyAuthState();
      return api(path, { ...options, noRetry: true });
    }
    if (!res.ok) {
      const err = new Error(data.error || 'Ошибка сервера');
      err.status = res.status;
      err.data = data;
      throw err;
    }
    if (data.save) storeSave(data.save);
    return data;
  }

  function adminRequest(path, options = {}) {
    return api(path, { ...options, admin: true });
  }

  function toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function haptic(type) {
    try { tg?.HapticFeedback?.notificationOccurred?.(type || 'success'); } catch { /* ignored */ }
  }

  function toastError(message) {
    toast(message);
    haptic('error');
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function timeAgo(timestamp) {
    const minutes = Math.max(0, Math.floor((Date.now() - Number(timestamp || 0)) / 60000));
    if (minutes < 1) return 'только что';
    if (minutes < 60) return `${minutes} мин назад`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} ч назад`;
    return `${Math.floor(hours / 24)} дн назад`;
  }

  // Пиксельная картинка странного питомца (как в референсе) вместо эмодзи
  function strangeSpriteImg(id, cls) {
    const url = window.PixelGame && window.PixelGame.petSpriteUrl ? window.PixelGame.petSpriteUrl(id, 3) : '';
    if (!url) return STRANGE_EMOJI[id] || '✨';
    const spec = (city && city.strange && city.strange[id]) || {};
    return `<img class="pet-sprite${cls ? ` ${cls}` : ''}" src="${url}" alt="${escapeHtml(spec.label || 'Питомец')}" draggable="false" />`;
  }

  function renderHUD() {
    $('coins').textContent = self.coins;
    if ($('rainbow')) $('rainbow').textContent = self.rainbow || 0;
    $('secrets-count').textContent = `${self.secrets}/${city.secrets.length}`;
    $('online-count').textContent = onlineCount;
    renderQuest();
  }

  // ---------- Задание: куда идти за следующей загадкой ----------
  function questTarget() {
    return city && city.quest && city.quest.current ? city.quest.current : null;
  }

  function renderQuest() {
    const panel = $('quest-panel');
    if (!panel || !city) return;
    clearInterval(questTimer);
    questTimer = null;
    const inCity = !game || game.scene === 'city';
    const q = city.quest;
    if (!inCity || !q) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    $('quest-progress').textContent = `${q.solvedCount}/${q.total}`;
    const title = $('quest-title');
    const sub = $('quest-sub');
    const btn = $('quest-go');
    if (q.current) {
      const c = q.current;
      title.textContent = `${c.emoji} ${c.name}`;
      sub.textContent = `Головоломка ${c.size}×${c.size} · награда 1 🌈 · ищи люк в полу`;
      btn.hidden = false;
      btn.disabled = false;
    } else {
      title.textContent = q.solvedCount > 0 ? '🏆 Все тайники разгаданы!' : 'Тайники на перерыве';
      questEndsAt = Date.now() + (q.nextIn || 0) * 1000;
      const tick = () => {
        const left = Math.max(0, Math.ceil((questEndsAt - Date.now()) / 1000));
        if (left <= 0) {
          clearInterval(questTimer);
          questTimer = null;
          refreshState();
          return;
        }
        sub.textContent = `Следующий откроется через ${formatSec(left)}${q.next ? ` · ${q.next.emoji} ${q.next.name}` : ''}`;
      };
      tick();
      if (q.nextIn > 0) questTimer = setInterval(tick, 1000);
      btn.hidden = true;
    }
  }

  async function refreshState() {
    if (!token) return;
    try {
      const data = await api('/api/state');
      self = data.self;
      city = data.city;
      if (data.feed) feed = data.feed;
      game?.setState(city, self);
      renderHUD();
      if (activeTab) renderTab();
    } catch { /* временная ошибка сети */ }
  }

  // ---------- Вкладки / панель ----------
  function setTab(tab) {
    if (activeTab === tab) {
      closeDrawer();
      return;
    }
    activeTab = tab;
    $('drawer-title').textContent = TAB_TITLES[tab] || '';
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    $('drawer').classList.add('open');
    $('drawer').setAttribute('aria-hidden', 'false');
    renderTab();
  }

  function closeDrawer() {
    activeTab = null;
    $('drawer').classList.remove('open');
    $('drawer').setAttribute('aria-hidden', 'true');
    document.querySelectorAll('.tab-btn').forEach((btn) => btn.classList.remove('active'));
  }

  function renderTab() {
    if (!activeTab) return;
    if (activeTab === 'house') renderHouse();
    else if (activeTab === 'houses') renderHouses();
    else if (activeTab === 'pets') renderPets();
    else if (activeTab === 'secrets') renderSecrets();
    else if (activeTab === 'promo') renderPromo();
    else renderFeed();
    renderHUD();
  }

  function renderHouse() {
    const costs = city.houseCosts || [0, 60, 120, 180];
    const level = self.houseLevel;
    const maxed = level >= 4;
    const cost = costs[level] || costs[costs.length - 1];
    const titles = ['Деревянная избушка', 'Дом с трубой', 'Двухэтажный дом', 'Особняк с башенкой'];

    $('tab-content').innerHTML = `
      <div class="card">
        <p class="section-title">Мой дом</p>
        <div class="card-row">
          <div>
            <div class="big-value">${level}<span style="font-size:14px;color:var(--muted)"> / 4</span></div>
            <div class="muted" style="margin-top:6px">${titles[level - 1] || 'Дом'}</div>
          </div>
          <div style="font-size:40px">${['🛖', '🏠', '🏡', '🏰'][level - 1] || '🏠'}</div>
        </div>
        <div class="level-pips">${[1, 2, 3, 4].map((n) => `<div class="pip ${n <= level ? 'on' : ''}"></div>`).join('')}</div>
        <div class="muted">Каждый уровень меняет внешний вид дома прямо на карте города.</div>
      </div>
      <button class="btn primary" id="upgrade-house" ${maxed ? 'disabled' : ''}>
        ${maxed ? 'Максимальный уровень' : `Улучшить за ${cost} ◆`}
      </button>
      <div class="card" style="margin-top:12px">
        <div class="section-title">Как играть</div>
        <div class="muted">
          ✦ Розовые звёздочки на карте — секреты. Подойди и нажми на них: +30 монет.<br>
          🎯 Панель «Задание» слева показывает, в каком здании тебя ждёт следующая загадка. Нажми «Идти» — герой сам дойдёт до входа.<br>
          🚪 Нажми на любое здание на карте (или кнопку «Войти» рядом с ним) — ты попадёшь внутрь: в кафе, пекарню, школу, банк, зоомагазин и другие. Подойди к стойке и нажми <kbd>E</kbd>.<br>
          🔐 В каждом здании (школа, банк, кафе, библиотека…) в полу спрятан потайной люк. Он ведёт в тайник с головоломкой «Погаси огоньки»: чем сложнее заведение, тем больше поле (3×3 или 4×4). За решение — 🌈 радужная монета (раз в сутки для каждого здания).<br>
          🏠 Свой дом и дома соседей — это отдельные комнаты: ищи монеты, улучшай дом, гладь питомцев в гостях. Все дома игроков собраны во вкладке «🏘 Дома» — жми «🏃 Идти», и герой сам дойдёт до двери и войдёт.<br>
          🔮 Радужные монеты тратятся в «Лавке чудес» между Маркетом и Библиотекой — там живут странные питомцы.<br>
          🐾 Обычные монеты тратятся на улучшение дома и питомцев в зоомагазине.<br>
          🎁 Промокоды вводятся во вкладке «Промо».<br>
          👥 Другие игроки видны на карте в реальном времени — город общий.
        </div>
      </div>`;

    $('upgrade-house').addEventListener('click', async () => {
      try {
        const data = await api('/api/house', { method: 'POST', body: {} });
        applyHouseUpgrade(data);
        renderTab();
        toast(`Дом улучшен! Уровень ${data.level}`);
        haptic('success');
        if (game && game.scene === 'house' && currentHouse && currentHouse.isOwn) {
          await reloadHouseScene(`Дом улучшен! Теперь это «${HOUSE_TITLES[data.level - 1] || 'новый дом'}».`);
        }
      } catch (err) {
        toastError(err.message);
      }
    });
  }

  // ---------- Дома игроков: список с кнопкой «Идти», чтобы не бегать по карте ----------
  function houseListEntries() {
    const plots = city.plots || [];
    const owners = new Map();
    for (const r of city.residents || []) {
      const cur = owners.get(r.plot);
      const isSelf = r.id === self.id;
      const curSelf = cur && cur.id === self.id;
      if (!cur || isSelf || (!curSelf && (r.level || 1) > (cur.level || 1))) owners.set(r.plot, r);
    }
    if (self.plot !== undefined && !owners.has(self.plot)) {
      owners.set(self.plot, { id: self.id, name: self.name, plot: self.plot, level: self.houseLevel, pets: [] });
    }
    const list = [];
    for (const [plot, r] of owners) {
      if (!plots[plot]) continue;
      list.push({ plot, id: r.id, name: r.name, level: Math.max(1, Math.min(4, r.level || 1)), pets: r.pets || [], own: r.id === self.id });
    }
    list.sort((a, b) => (b.own ? 1 : 0) - (a.own ? 1 : 0) || b.level - a.level || String(a.name).localeCompare(String(b.name)));
    return list;
  }

  function housePetsHtml(pets) {
    return (pets || []).slice(0, 5).map((t) => {
      if (PET_EMOJI[t]) return `<span class="house-pet-emoji">${PET_EMOJI[t]}</span>`;
      if (city.strange && city.strange[t]) {
        const url = window.PixelGame && window.PixelGame.petSpriteUrl ? window.PixelGame.petSpriteUrl(t, 2) : '';
        if (url) return `<img class="house-pet-sprite" src="${url}" alt="" title="${escapeHtml(city.strange[t].label)}" draggable="false" />`;
      }
      return '';
    }).join('');
  }

  function renderHouses() {
    const list = houseListEntries();
    const others = list.filter((h) => !h.own).length;
    const rows = list.map((h) => {
      const emoji = ['🛖', '🏠', '🏡', '🏰'][h.level - 1] || '🏠';
      const pets = housePetsHtml(h.pets);
      return `<div class="house-row${h.own ? ' own' : ''}" data-house-plot="${h.plot}">
        <div class="house-row-icon">${emoji}</div>
        <div class="house-row-info">
          <b>${h.own ? 'Мой дом' : escapeHtml(h.name)}</b>
          <span>${HOUSE_TITLES[h.level - 1] || 'Дом'} · ${h.level} ур.${pets ? ` · <span class="house-row-pets">${pets}</span>` : ''}</span>
        </div>
        <button class="btn${h.own ? '' : ' primary'}" data-walk-house="${h.plot}">🏃 Идти</button>
      </div>`;
    }).join('');
    $('tab-content').innerHTML = `
      <div class="muted" style="margin-bottom:12px">Все дома жителей города. Нажми «🏃 Идти» — герой сам дойдёт до двери и войдёт: в своём доме можно искать монеты и улучшать его, в гостях — гладить питомцев.</div>
      <div class="section-title">Дома игроков · ${list.length}</div>
      <div class="house-list">${rows || '<div class="muted">Пока домов нет.</div>'}</div>
      ${others === 0 ? '<div class="muted" style="margin-top:12px">Других игроков пока нет — позови друзей, и их дома появятся здесь.</div>' : ''}`;
    $('tab-content').querySelectorAll('[data-walk-house]').forEach((btn) => {
      btn.addEventListener('click', () => goToHouse(Number(btn.dataset.walkHouse)));
    });
  }

  function goToHouse(plot) {
    if (!game || anyModalOpen()) return;
    closeDrawer();
    if (game.scene !== 'city') exitScene();
    const ok = game.walkToHouse(plot);
    if (!ok) return;
    haptic('success');
    const h = houseListEntries().find((x) => x.plot === plot);
    toast(h && h.own ? 'Иду к своему дому...' : `Иду в гости: ${h ? h.name : 'сосед'}`);
  }

  function renderShopItems() {
    return Object.entries(city.shop || {}).map(([type, spec]) => `
      <div class="shop-item">
        <div class="shop-emoji">${PET_EMOJI[type] || '🐾'}</div>
        <div class="shop-label">${escapeHtml(spec.label)}</div>
        <button class="btn" data-buy="${type}" ${self.coins < spec.cost || self.pets.length >= 5 ? 'disabled' : ''}>${spec.cost} ◆</button>
      </div>`).join('');
  }

  function renderStrangeShopItems() {
    const owned = new Set(self.strangePets || []);
    const rainbow = self.rainbow || 0;
    return Object.entries(city.strange || {}).map(([id, spec]) => {
      const has = owned.has(id);
      const can = !has && rainbow >= spec.cost;
      return `<div class="shop-item strange" title="${escapeHtml(spec.desc || '')}">
        <div class="shop-emoji strange-emoji">${strangeSpriteImg(id)}</div>
        <div class="shop-label">${escapeHtml(spec.label)}</div>
        <button class="btn rainbow-btn" data-buy-strange="${id}" ${can ? '' : 'disabled'}>${has ? 'Уже есть' : `${spec.cost} 🌈`}</button>
      </div>`;
    }).join('');
  }

  function bindShopButtons(container) {
    container.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => buyPet(btn.dataset.buy));
    });
    container.querySelectorAll('[data-buy-strange]').forEach((btn) => {
      btn.addEventListener('click', () => buyStrange(btn.dataset.buyStrange));
    });
  }

  async function buyPet(type) {
    try {
      const data = await api('/api/pet', { method: 'POST', body: { action: 'buy', type } });
      self.coins = data.coins;
      self.pets.push(data.pet);
      game?.setState(city, self);
      renderHUD();
      toast(`${data.pet.name} присоединился!`);
      haptic('success');
      if (shopCtx) renderShopModal();
      if (activeTab === 'pets') renderTab();
    } catch (err) {
      toastError(err.message);
    }
  }

  async function buyStrange(id) {
    try {
      const data = await api('/api/strange/buy', { method: 'POST', body: { id } });
      self.rainbow = data.rainbow;
      self.strangePets = data.strangePets;
      game?.setState(city, self);
      renderHUD();
      toast(`${data.pet.name} теперь идёт за тобой!`);
      haptic('success');
      if (shopCtx) renderShopModal();
      if (activeTab === 'pets') renderTab();
    } catch (err) {
      toastError(err.message);
    }
  }

  function renderPets() {
    const pets = (self.pets || []).map((pet) => {
      const spec = (city.shop || {})[pet.type] || { label: pet.type };
      return `<div class="pet-row">
        <div class="pet-face">${PET_EMOJI[pet.type] || '🐾'}</div>
        <div class="pet-info">
          <div class="pet-name">${escapeHtml(pet.name)}</div>
          <div class="pet-type">${escapeHtml(spec.label || pet.type)} · идёт за тобой</div>
        </div>
        <input class="pet-rename" value="${escapeHtml(pet.name)}" maxlength="20" data-pet="${escapeHtml(pet.id)}" />
      </div>`;
    }).join('');

    const strange = (self.strangePets || []).map((id) => {
      const spec = (city.strange || {})[id] || { label: id, desc: '' };
      return `<div class="pet-row strange">
        <div class="pet-face">${strangeSpriteImg(id)}</div>
        <div class="pet-info">
          <div class="pet-name">${escapeHtml(spec.label)}</div>
          <div class="pet-type">${escapeHtml(spec.desc || 'Странный питомец')} · идёт за тобой</div>
        </div>
        <span class="pet-badge" title="Странный питомец">🌈</span>
      </div>`;
    }).join('');

    $('tab-content').innerHTML = `
      <div class="section-title">Мои питомцы · ${self.pets.length}/5</div>
      ${pets || '<div class="muted">Пока нет питомцев.</div>'}
      <div class="section-title" style="margin-top:18px">Странные питомцы · ${(self.strangePets || []).length}</div>
      ${strange || '<div class="muted">Пока никого. Странных питомцев продают в «Лавке чудес» на карте за 🌈 радужные монеты.</div>'}
      <div class="section-title" style="margin-top:18px">Магазин · монеты ◆</div>
      <div class="shop-grid" id="pets-shop">${renderShopItems()}</div>
      <div class="section-title" style="margin-top:18px">Лавка чудес · радужные монеты 🌈</div>
      <div class="shop-grid" id="strange-shop">${renderStrangeShopItems()}</div>
      <div class="muted" style="margin-top:12px">Обычных питомцев можно найти и в боте: «Исследовать кафе», «Парк» и другие места, а ещё в Зоомагазине на карте. Радужные монеты дают за головоломки в тайниках зданий — куда идти, подскажет задание.</div>`;

    bindShopButtons($('pets-shop'));
    bindShopButtons($('strange-shop'));

    document.querySelectorAll('[data-pet]').forEach((input) => {
      input.addEventListener('change', async () => {
        try {
          const data = await api('/api/pet', { method: 'POST', body: { action: 'rename', id: input.dataset.pet, name: input.value } });
          const pet = self.pets.find((p) => p.id === data.pet.id);
          if (pet) pet.name = data.pet.name;
          renderTab();
          toast('Имя обновлено');
        } catch (err) {
          toastError(err.message);
        }
      });
    });
  }

  function renderSecrets() {
    const entries = city.secrets.map((s, i) => `
      <div class="secret-entry ${s.claimed ? 'found' : 'locked'}">
        <b>Секрет ${String(i + 1).padStart(2, '0')} · ${s.claimed ? 'найден' : 'не найден'}</b>
        ${s.claimed ? escapeHtml(s.text) : `Подсказка: ${escapeHtml(s.hint)}`}
      </div>`).join('');

    $('tab-content').innerHTML = `
      <div class="card">
        <div class="section-title">Найдено секретов</div>
        <div class="big-value">${self.secrets}<span style="font-size:14px;color:var(--muted)"> / ${city.secrets.length}</span></div>
        <div class="muted" style="margin-top:8px">За каждый секрет — 30 монет.</div>
      </div>
      <div class="section-title">Все секреты города</div>
      ${entries}`;
  }

  // ---------- Промокоды ----------
  function renderPromo() {
    const redeemed = self.redeemed || [];
    const list = redeemed.length
      ? redeemed.map((code) => `<span class="promo-pill">✅ ${escapeHtml(code)}</span>`).join('')
      : '<span class="muted">Пока ни одного. Самое время начать!</span>';

    $('tab-content').innerHTML = `
      <div class="card">
        <div class="section-title">Активировать промокод</div>
        <div class="promo-form">
          <input id="promo-input" class="promo-input" type="text" maxlength="20" placeholder="НАПРИМЕР: PIXELSTART" autocomplete="off" />
          <button class="btn primary" id="promo-btn">Активировать</button>
        </div>
        <div class="promo-result" id="promo-result"></div>
      </div>
      <div class="card">
        <div class="section-title">Мои промокоды</div>
        <div class="promo-list">${list}</div>
      </div>
      <div class="card">
        <div class="section-title">Где брать коды?</div>
        <div class="muted">Промокоды публикуются в Telegram-боте @Mir_pixelbot и у друзей. Стартовый код: <b class="gold">PIXELSTART</b> — +100 монет.</div>
      </div>`;

    const input = $('promo-input');
    const submit = async () => {
      const code = input.value.trim().toUpperCase();
      if (!code) return toast('Введи промокод');
      const btn = $('promo-btn');
      btn.disabled = true;
      try {
        const data = await api('/api/promo', { method: 'POST', body: { code } });
        self.coins = data.coins;
        if (data.redeemed) self.redeemed = data.redeemed;
        if (data.pet) self.pets.push(data.pet);
        game?.setState(city, self);
        renderHUD();
        toast(data.text);
        haptic('success');
        renderPromo();
        const res = $('promo-result');
        if (res) {
          res.textContent = data.text;
          res.classList.add('show', 'ok');
        }
      } catch (err) {
        btn.disabled = false;
        const res = $('promo-result');
        if (res) {
          res.textContent = err.message;
          res.classList.add('show', 'err');
        }
        toastError(err.message);
      }
    };
    $('promo-btn').addEventListener('click', submit);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
  }

  function renderFeed() {
    const pills = onlinePlayers.length
      ? onlinePlayers.map((p) => `<span class="online-pill"><i></i>${escapeHtml(p.name)}</span>`).join('')
      : '<span class="muted">Пока только ты. Позови друзей!</span>';
    const items = feed.length ? feed.map((f) => (f.kind === 'puzzle'
      ? `<div class="feed-item puzzle"><b>${escapeHtml(f.name)}</b> ${escapeHtml(f.text)}
        <span class="feed-time">${timeAgo(f.at)}</span>
      </div>`
      : `<div class="feed-item">
        <b>${escapeHtml(f.name)}</b> нашёл секрет:<br>${escapeHtml(f.text)}
        <span class="feed-time">${timeAgo(f.at)}</span>
      </div>`)).join('') : '<div class="muted">Пока никто не находил секреты. Будь первым!</div>';

    $('tab-content').innerHTML = `
      <div class="card">
        <div class="section-title">Сейчас в городе · ${onlineCount}</div>
        <div class="online-list">${pills}</div>
      </div>
      <div class="section-title">Городская лента</div>
      ${items}`;
  }

  // ---------- Секреты ----------
  function showSecret(text) {
    $('secret-text').textContent = text;
    $('secret-modal').classList.add('open');
    haptic('success');
  }

  async function claimSecret(id) {
    try {
      const data = await api('/api/secret', { method: 'POST', body: { id } });
      if (data.already) return toast('Этот секрет уже найден');
      const secret = city.secrets.find((s) => s.id === id);
      if (secret) {
        secret.claimed = true;
        secret.text = data.text;
      }
      self.coins = data.coins;
      self.secrets += 1;
      game.setState(city, self);
      renderHUD();
      if (activeTab) renderTab();
      showSecret(data.text);
    } catch (err) {
      toastError(err.message);
    }
  }

  // ---------- Здания (отдельная карта-комната) и дома (тоже карта-комната) ----------
  function anyModalOpen() {
    return ['puzzle-modal', 'shop-modal', 'admin-modal'].some((id) => $(id) && $(id).classList.contains('open'));
  }

  function syncInputEnabled() {
    game?.setInputEnabled(!anyModalOpen());
  }

  function formatSec(sec) {
    const s = Math.max(0, Math.round(sec));
    if (s < 60) return `${s} сек.`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m} мин.`;
    const h = Math.floor(m / 60);
    const mm = m % 60;
    return mm ? `${h} ч ${mm} мин` : `${h} ч`;
  }

  function updateEnterPrompt(entrance) {
    if (entrance !== undefined) nearEntrance = entrance;
    if (game && game.scene !== 'city') return;
    const el = $('enter-prompt');
    if (!el) return;
    const blocked = anyModalOpen();
    if (!nearEntrance || blocked) {
      el.classList.remove('show');
      return;
    }
    $('enter-verb').textContent = nearEntrance.kind === 'house' && !nearEntrance.own ? '🚪 В гости:' : '🚪 Войти:';
    const q = questTarget();
    const isQuest = nearEntrance.kind === 'building' && q && q.id === nearEntrance.id;
    $('enter-name').textContent = isQuest ? `${nearEntrance.name} · 🎯 задание` : nearEntrance.name;
    el.classList.add('show');
  }

  async function enterBuilding(id) {
    try {
      if (!game || game.scene !== 'city') return;
      const g = game.grid;
      await api('/api/move', { method: 'POST', body: { x: g.x, y: g.y } }).catch(() => {});
      const data = await api('/api/enter', { method: 'POST', body: { id } });
      openBuildingScene(data.building, data.interior, data.quest);
    } catch (err) {
      toastError(err.message);
    }
  }

  function openBuildingScene(building, interior, quest) {
    if (!game || !building) return;
    currentHouse = {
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
      isOwn: true
    };
    if (quest) city.quest = quest;
    housePrompt = null;
    houseCooldownUntil = 0;
    closeDrawer();
    game.enterBuildingRoom(building, interior);
    applySceneUI('building');
    haptic('success');
  }

  // ---- Дома: вход в сцену-комнату на главном канвасе ----
  function applyHouseUpgrade(data) {
    if (!data) return;
    if (typeof data.coins === 'number') self.coins = data.coins;
    if (typeof data.level === 'number') self.houseLevel = data.level;
    const me = city.residents.find((r) => r.id === self.id);
    if (me && typeof data.level === 'number') me.level = data.level;
    game?.setState(city, self);
    renderHUD();
  }

  async function enterHouse(plot) {
    try {
      if (!game || game.scene !== 'city') return;
      const g = game.grid;
      await api('/api/move', { method: 'POST', body: { x: g.x, y: g.y } }).catch(() => {});
      const data = await api('/api/house/enter', { method: 'POST', body: { plot } });
      openHouseScene(data.house);
    } catch (err) {
      toastError(err.message);
    }
  }

  function openHouseScene(house, message) {
    if (!house || !game) return;
    currentHouse = house;
    housePrompt = null;
    houseCooldownUntil = 0;
    closeDrawer();
    game.enterHouse(house);
    applySceneUI('house');
    if (message) showHouseMessage(typeof message === 'string' ? message : message.text, typeof message === 'string' ? 'gold' : (message.tone || 'gold'));
    haptic('success');
  }

  async function reloadHouseScene(message) {
    if (!currentHouse) return;
    const plot = currentHouse.plot;
    const fresh = await api('/api/house/enter', { method: 'POST', body: { plot } });
    openHouseScene(fresh.house, message);
  }

  function applySceneUI(scene) {
    const inRoom = scene !== 'city';
    document.body.classList.toggle('in-house', inRoom);
    document.body.classList.toggle('in-secret', scene === 'secret');
    document.body.classList.toggle('in-building', scene === 'building');
    $('house-banner').hidden = !inRoom;
    if (inRoom) {
      if (scene === 'secret') {
        const pz = (currentHouse && currentHouse.puzzle) || {};
        const fromBuilding = currentHouse && currentHouse.kind === 'building';
        $('house-emoji').textContent = '🔐';
        $('house-title').textContent = fromBuilding ? `Тайник · ${currentHouse.title || currentHouse.name || 'здание'}` : 'Потайная комната';
        $('house-sub').textContent = `Головоломка ${pz.size || 3}×${pz.size || 3} · награда 1 🌈`;
        $('house-exit-btn').textContent = fromBuilding ? '🚪 Назад в здание' : '🚪 Назад в дом';
      } else if (scene === 'building') {
        $('house-emoji').textContent = (currentHouse && currentHouse.emoji) || '🏠';
        $('house-title').textContent = (currentHouse && currentHouse.title) || 'Здание';
        $('house-sub').textContent = currentHouse && currentHouse.isQuest
          ? '🎯 Задание: найди люк в полу'
          : 'Внутри · подойди к стойке и нажми E';
        $('house-exit-btn').textContent = '🚪 На улицу';
      } else if (currentHouse) {
        $('house-emoji').textContent = currentHouse.emoji || '🏠';
        $('house-title').textContent = currentHouse.title || 'Дом';
        const ownerPart = currentHouse.isOwn ? 'твой дом' : `в гостях · ${currentHouse.ownerName || 'сосед'}`;
        $('house-sub').textContent = `${currentHouse.levelTitle} · ${currentHouse.level} ур. · ${ownerPart}`;
        $('house-exit-btn').textContent = '🚪 Выйти';
      }
    } else {
      clearInterval(housePromptTimer);
      housePromptTimer = null;
      clearTimeout(houseMsgTimer);
      houseMsgTimer = null;
      $('house-msg').hidden = true;
      $('house-msg').textContent = '';
      $('enter-prompt').classList.remove('show', 'prompt-warn');
      closePuzzle();
      closeShop();
      syncInputEnabled();
      updateEnterPrompt();
    }
    renderQuest();
  }

  function exitScene() {
    if (!game || game.scene === 'city') return;
    if (game.scene === 'house') game.exitHouse();
    else if (game.scene === 'secret') game.exitSecretRoom();
    else if (game.scene === 'building') game.exitBuildingRoom();
  }

  function showHouseMessage(text, tone) {
    const el = $('house-msg');
    if (!el) return;
    el.textContent = text || '';
    el.hidden = !text;
    el.className = `house-msg ${tone || 'gold'}`;
    clearTimeout(houseMsgTimer);
    if (text) houseMsgTimer = setTimeout(() => { el.hidden = true; }, 6000);
  }

  function onHousePrompt(prompt) {
    housePrompt = prompt || null;
    renderHousePrompt();
  }

  function renderHousePrompt() {
    if (!game || game.scene === 'city') return;
    const el = $('enter-prompt');
    clearInterval(housePromptTimer);
    housePromptTimer = null;
    if (!housePrompt) {
      el.classList.remove('show', 'prompt-warn');
      return;
    }
    let label = housePrompt.label || '';
    let sub = housePrompt.sub || '';
    const startCountdown = (getLeft, onTick, onDone) => {
      housePromptTimer = setInterval(() => {
        const left = getLeft();
        if (left <= 0) {
          clearInterval(housePromptTimer);
          housePromptTimer = null;
          onDone();
          return;
        }
        onTick(left);
      }, 500);
    };
    if (housePrompt.kind === 'search') {
      const remain = Math.ceil((houseCooldownUntil - Date.now()) / 1000);
      if (remain > 0) {
        label = `⏳ Поиск монет через ${remain} сек.`;
        startCountdown(
          () => Math.ceil((houseCooldownUntil - Date.now()) / 1000),
          (left) => {
            if (housePrompt && housePrompt.kind === 'search') $('enter-verb').textContent = `⏳ Поиск монет через ${left} сек.`;
          },
          () => renderHousePrompt()
        );
      }
    } else if (housePrompt.kind === 'puzzle' && housePrompt.available === false && housePrompt.until) {
      const remain = Math.ceil((housePrompt.until - Date.now()) / 1000);
      if (remain > 0) sub = `· снова через ${formatSec(remain)}`;
      startCountdown(
        () => Math.ceil((housePrompt.until - Date.now()) / 1000),
        (left) => {
          if (housePrompt && housePrompt.kind === 'puzzle') $('enter-name').textContent = `· снова через ${formatSec(left)}`;
        },
        () => {
          if (currentHouse && currentHouse.puzzle) {
            currentHouse.puzzle.available = true;
            currentHouse.puzzle.nextIn = 0;
          }
          housePrompt = null;
          renderHousePrompt();
        }
      );
    } else if (housePrompt.kind === 'action' && houseCooldownUntil > Date.now()) {
      const remain = Math.ceil((houseCooldownUntil - Date.now()) / 1000);
      sub = `· через ${remain} сек.`;
      startCountdown(
        () => Math.ceil((houseCooldownUntil - Date.now()) / 1000),
        (left) => {
          if (housePrompt && housePrompt.kind === 'action') $('enter-name').textContent = `· через ${left} сек.`;
        },
        () => renderHousePrompt()
      );
    }
    $('enter-verb').textContent = label;
    $('enter-name').textContent = sub;
    el.classList.add('show');
    el.classList.toggle('prompt-warn', housePrompt.kind === 'upgrade' && housePrompt.affordable === false);
  }

  function triggerHousePrompt() {
    if (!game || game.scene === 'city' || !currentHouse || !housePrompt) return;
    if (anyModalOpen()) return;
    const scene = game.scene;
    if (housePrompt.kind === 'exit') {
      if (scene === 'secret') return game.exitSecretRoom();
      return exitScene();
    }
    if (scene === 'house') {
      if (housePrompt.kind === 'search') return doHouseSearch();
      if (housePrompt.kind === 'pets') return doHouseVisit();
      if (housePrompt.kind === 'upgrade') return tryUpgradeHouse();
      if (housePrompt.kind === 'secret') return enterSecretRoom();
    } else if (scene === 'secret') {
      if (housePrompt.kind === 'puzzle') return triggerPuzzle();
    } else if (scene === 'building') {
      if (housePrompt.kind === 'secret') return enterSecretRoom();
      if (housePrompt.kind === 'action') return triggerBuildingAction();
    }
  }

  function tryUpgradeHouse() {
    if (!currentHouse || !currentHouse.isOwn) return;
    const costs = city.houseCosts || [0, 60, 120, 180];
    const cost = costs[currentHouse.level] || 180;
    if (self.coins < cost) {
      toastError(`Нужно ${cost} монет`);
      return;
    }
    upgradeHouseInScene();
  }

  async function doHouseSearch() {
    if (!currentHouse) return;
    const remain = Math.ceil((houseCooldownUntil - Date.now()) / 1000);
    if (remain > 0) {
      toast(`Поиск монет будет доступен через ${remain} сек.`);
      return;
    }
    try {
      const data = await api('/api/house/action', { method: 'POST', body: { plot: currentHouse.plot } });
      if (typeof data.coins === 'number') {
        self.coins = data.coins;
        renderHUD();
      }
      showHouseMessage(data.text, data.kind === 'coins' ? 'gold' : 'blue');
      haptic('success');
      if (data.kind === 'coins') {
        houseCooldownUntil = Date.now() + (Number(data.cooldown) || 30) * 1000;
      }
      renderHousePrompt();
    } catch (err) {
      const m = /Подожди (\d+)/.exec(err.message);
      if (m) {
        houseCooldownUntil = Date.now() + Number(m[1]) * 1000;
        showHouseMessage(err.message, 'warn');
        renderHousePrompt();
      } else {
        toastError(err.message);
      }
    }
  }

  async function doHouseVisit() {
    if (!currentHouse) return;
    try {
      const data = await api('/api/house/action', { method: 'POST', body: { plot: currentHouse.plot } });
      if (typeof data.coins === 'number') {
        self.coins = data.coins;
        renderHUD();
      }
      showHouseMessage(data.text, 'blue');
      haptic('success');
    } catch (err) {
      toastError(err.message);
    }
  }

  async function upgradeHouseInScene() {
    if (!currentHouse || !currentHouse.isOwn) return;
    try {
      const data = await api('/api/house', { method: 'POST', body: {} });
      applyHouseUpgrade(data);
      const title = HOUSE_TITLES[(data.level || 1) - 1] || 'новый дом';
      await reloadHouseScene({ text: `Дом улучшен! Теперь это «${title}».`, tone: 'gold' });
      haptic('success');
      if (activeTab === 'house') renderTab();
    } catch (err) {
      toastError(err.message);
    }
  }

  function handleHouseInteract(kind) {
    if (!game || game.scene === 'city') return;
    const scene = game.scene;
    if (kind === 'exit') {
      if (scene === 'secret') return game.exitSecretRoom();
      return exitScene();
    }
    if (scene === 'house') {
      if (kind === 'search') return doHouseSearch();
      if (kind === 'pets') return doHouseVisit();
      if (kind === 'upgrade') return tryUpgradeHouse();
      if (kind === 'secret') return enterSecretRoom();
    } else if (scene === 'secret') {
      if (kind === 'puzzle') return triggerPuzzle();
    } else if (scene === 'building') {
      if (kind === 'secret') return enterSecretRoom();
      if (kind === 'action') return triggerBuildingAction();
    }
  }

  // ---- Тайник и головоломка «Погаси огоньки» ----
  function enterSecretRoom() {
    if (!game || (game.scene !== 'house' && game.scene !== 'building')) return;
    game.enterSecretRoom();
    haptic('success');
  }

  function triggerPuzzle() {
    if (!game || game.scene !== 'secret' || !currentHouse) return;
    if (housePrompt && housePrompt.kind === 'puzzle' && housePrompt.available === false) {
      const left = housePrompt.until ? Math.max(0, Math.ceil((housePrompt.until - Date.now()) / 1000)) : 0;
      toast(left > 0 ? `Головоломка уже разгадана. Возвращайся через ${formatSec(left)}.` : 'Головоломка уже разгадана.');
      return;
    }
    startPuzzle();
  }

  async function startPuzzle() {
    if (!currentHouse || currentHouse.kind !== 'building' || !currentHouse.id) return;
    try {
      const data = await api('/api/building/puzzle/start', { method: 'POST', body: { id: currentHouse.id } });
      if (data.quest) city.quest = data.quest;
      const p = data.puzzle;
      puzzle = {
        id: p.id,
        building: p.building,
        name: p.name,
        level: p.level,
        size: p.size,
        presses: p.presses,
        board: p.board.slice(),
        initial: p.board.slice(),
        moves: [],
        reward: p.reward || 1,
        busy: false,
        solved: false
      };
      renderPuzzle();
      $('puzzle-modal').classList.add('open');
      syncInputEnabled();
      haptic('success');
    } catch (err) {
      if (err.data && err.data.quest) city.quest = err.data.quest;
      if (err.data && typeof err.data.cooldown === 'number' && currentHouse.puzzle) {
        currentHouse.puzzle.available = false;
        currentHouse.puzzle.nextIn = err.data.cooldown;
        if (housePrompt && housePrompt.kind === 'puzzle') {
          housePrompt.available = false;
          housePrompt.until = Date.now() + err.data.cooldown * 1000;
          housePrompt.key = 'puzzle:0';
          housePrompt.label = '⏳ Головоломка';
          housePrompt.sub = '· уже разгадана, возвращайся позже';
          renderHousePrompt();
        }
      }
      renderQuest();
      toastError(err.message);
    }
  }

  function toggleLocalLights(board, size, idx) {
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

  function renderPuzzle() {
    if (!puzzle) return;
    const { size, board } = puzzle;
    $('puzzle-title').textContent = `🧩 Погаси огоньки · ${size}×${size}`;
    $('puzzle-sub').textContent = `${puzzle.name ? `Тайник «${puzzle.name}». ` : ''}Нажми на огонёк — он и соседи по клетке поменяют состояние. Погаси все огоньки и получишь ${puzzle.reward || 1} 🌈 радужную монету.`;
    const grid = $('puzzle-grid');
    grid.style.setProperty('--n', size);
    grid.innerHTML = board.map((v, i) => `<button class="puzzle-cell${v ? ' on' : ''}" data-cell="${i}" aria-label="клетка ${i + 1}"></button>`).join('');
    grid.querySelectorAll('[data-cell]').forEach((btn) => {
      btn.addEventListener('click', () => pressPuzzleCell(Number(btn.dataset.cell)));
    });
    const lit = board.reduce((sum, v) => sum + (v ? 1 : 0), 0);
    $('puzzle-status').textContent = lit === 0
      ? 'Все огоньки погасли!'
      : `Горит огоньков: ${lit} · ходов: ${puzzle.moves.length}`;
  }

  function pressPuzzleCell(idx) {
    if (!puzzle || puzzle.busy || puzzle.solved) return;
    toggleLocalLights(puzzle.board, puzzle.size, idx);
    puzzle.moves.push(idx);
    try { tg?.HapticFeedback?.selectionChanged?.(); } catch { /* ignored */ }
    renderPuzzle();
    if (puzzle.board.every((v) => v === 0)) solvePuzzle();
  }

  function resetPuzzle() {
    if (!puzzle || puzzle.solved) return;
    puzzle.board = puzzle.initial.slice();
    puzzle.moves = [];
    renderPuzzle();
  }

  async function solvePuzzle() {
    if (!puzzle || puzzle.busy || puzzle.solved) return;
    puzzle.busy = true;
    $('puzzle-status').textContent = 'Проверяем огоньки...';
    try {
      const data = await api('/api/building/puzzle/solve', {
        method: 'POST',
        body: { id: puzzle.building, puzzle: puzzle.id, moves: puzzle.moves.slice() }
      });
      puzzle.busy = false;
      puzzle.solved = true;
      if (typeof data.rainbow === 'number') self.rainbow = data.rainbow;
      if (data.quest) city.quest = data.quest;
      if (Array.isArray(data.puzzles)) self.puzzles = data.puzzles;
      if (currentHouse && currentHouse.puzzle) {
        currentHouse.puzzle.available = false;
        currentHouse.puzzle.nextIn = (city.puzzle && city.puzzle.cooldown) || 86400;
      }
      housePrompt = null;
      closePuzzle();
      renderHUD();
      renderQuest();
      showHouseMessage(data.text || 'Ты получаешь 🌈 радужную монету!', 'rainbow');
      const nextQ = questTarget();
      toast(nextQ ? `+1 🌈! Следующее задание: ${nextQ.name}` : '+1 🌈! Все тайники разгаданы!');
      haptic('success');
      if (activeTab) renderTab();
    } catch (err) {
      if (!puzzle) return;
      puzzle.busy = false;
      if (err.data && err.data.quest) city.quest = err.data.quest;
      if (err.data && Array.isArray(err.data.board)) {
        puzzle.board = err.data.board.slice();
        puzzle.moves = [];
        renderPuzzle();
        toastError(err.message);
      } else if (/устарела/i.test(err.message)) {
        closePuzzle();
        toastError(err.message);
      } else if (err.data && typeof err.data.cooldown === 'number') {
        if (currentHouse && currentHouse.puzzle) {
          currentHouse.puzzle.available = false;
          currentHouse.puzzle.nextIn = err.data.cooldown;
        }
        housePrompt = null;
        closePuzzle();
        renderQuest();
        toastError(err.message);
      } else {
        renderPuzzle();
        toastError(err.message);
      }
    }
  }

  function closePuzzle() {
    if (!$('puzzle-modal').classList.contains('open')) {
      puzzle = null;
      return;
    }
    $('puzzle-modal').classList.remove('open');
    puzzle = null;
    syncInputEnabled();
    if (game && game.scene !== 'city') renderHousePrompt();
    else updateEnterPrompt();
  }

  // ---- Магазин: зоомагазин (монеты ◆) и Лавка чудес (радужные монеты 🌈) ----
  function openShop(kind) {
    shopCtx = { kind: kind === 'oddshop' ? 'oddshop' : 'petshop' };
    renderShopModal();
    $('shop-modal').classList.add('open');
    syncInputEnabled();
    haptic('success');
  }

  function closeShop() {
    if (!$('shop-modal').classList.contains('open')) {
      shopCtx = null;
      return;
    }
    $('shop-modal').classList.remove('open');
    shopCtx = null;
    syncInputEnabled();
    if (game && game.scene !== 'city') renderHousePrompt();
    else updateEnterPrompt();
  }

  function renderShopModal() {
    if (!shopCtx) return;
    const card = document.querySelector('#shop-modal .shop-card');
    const list = $('shop-list');
    if (shopCtx.kind === 'oddshop') {
      card.classList.add('strange');
      $('shop-title').textContent = '🔮 Лавка чудес';
      $('shop-sub').textContent = `Странные питомцы за радужные монеты · у тебя ${self.rainbow || 0} 🌈`;
      const owned = new Set(self.strangePets || []);
      list.innerHTML = Object.entries(city.strange || {}).map(([id, spec]) => {
        const has = owned.has(id);
        const can = !has && (self.rainbow || 0) >= spec.cost;
        return `<div class="shop-row${has ? ' owned' : ''}">
          <div class="shop-row-face">${strangeSpriteImg(id)}</div>
          <div class="shop-row-info">
            <b>${escapeHtml(spec.label)}</b>
            <span>${escapeHtml(spec.desc || '')}</span>
          </div>
          <button class="btn rainbow-btn" data-shop-buy-strange="${id}" ${can ? '' : 'disabled'}>${has ? 'Уже есть' : `${spec.cost} 🌈`}</button>
        </div>`;
      }).join('') || '<div class="muted">Лавка пока пуста.</div>';
      list.querySelectorAll('[data-shop-buy-strange]').forEach((btn) => {
        btn.addEventListener('click', () => buyStrange(btn.dataset.shopBuyStrange));
      });
    } else {
      card.classList.remove('strange');
      $('shop-title').textContent = '🐾 Зоомагазин';
      $('shop-sub').textContent = `Обычные питомцы за монеты · у тебя ${self.coins} ◆ · питомцев ${self.pets.length}/5`;
      list.innerHTML = Object.entries(city.shop || {}).map(([type, spec]) => {
        const can = self.coins >= spec.cost && self.pets.length < 5;
        return `<div class="shop-row">
          <div class="shop-row-face">${PET_EMOJI[type] || '🐾'}</div>
          <div class="shop-row-info">
            <b>${escapeHtml(spec.label)}</b>
            <span>${spec.cost} ◆ · идёт за тобой по городу и комнатам</span>
          </div>
          <button class="btn" data-shop-buy="${type}" ${can ? '' : 'disabled'}>${spec.cost} ◆</button>
        </div>`;
      }).join('') || '<div class="muted">Питомцев пока нет в продаже.</div>';
      list.querySelectorAll('[data-shop-buy]').forEach((btn) => {
        btn.addEventListener('click', () => buyPet(btn.dataset.shopBuy));
      });
    }
  }

  // ---- Действия внутри зданий ----
  function triggerBuildingAction() {
    if (!game || game.scene !== 'building' || !currentHouse) return;
    const action = currentHouse.action || {};
    if (action.kind === 'shop') return openShop('petshop');
    if (action.kind === 'strange') return openShop('oddshop');
    return doBuildingAction();
  }

  async function doBuildingAction() {
    if (!currentHouse || currentHouse.kind !== 'building') return;
    const action = currentHouse.action || {};
    const remain = Math.ceil((houseCooldownUntil - Date.now()) / 1000);
    if (remain > 0) {
      toast(`Подожди ${remain} сек.`);
      return;
    }
    try {
      const data = await api('/api/interior/action', { method: 'POST', body: { id: currentHouse.id } });
      if (typeof data.coins === 'number') {
        self.coins = data.coins;
        renderHUD();
      }
      showHouseMessage(data.text, data.kind === 'coins' ? 'gold' : 'blue');
      haptic('success');
      houseCooldownUntil = Date.now() + (Number(action.cooldown) || 15) * 1000;
      renderHousePrompt();
    } catch (err) {
      const m = /Подожди (\d+)/.exec(err.message);
      if (m) {
        houseCooldownUntil = Date.now() + Number(m[1]) * 1000;
        showHouseMessage(err.message, 'warn');
        renderHousePrompt();
      } else {
        toastError(err.message);
      }
    }
  }

  // ---------- Админ-панель ----------
  function showAdminButton(show) {
    const btn = $('admin-btn');
    if (btn) btn.hidden = !show;
  }

  async function openAdmin() {
    $('admin-modal').classList.add('open');
    $('enter-prompt').classList.remove('show');
    closeDrawer();
    game?.setInputEnabled(false);
    if (!adminKey) adminKey = sessionStorage.getItem(ADMIN_STORE) || '';
    if (!adminKey) {
      renderAdminLogin();
      return;
    }
    $('admin-body').innerHTML = '<div class="muted">Загрузка данных...</div>';
    try {
      await loadAdminOverview();
    } catch (err) {
      adminKey = '';
      sessionStorage.removeItem(ADMIN_STORE);
      showAdminButton(new URLSearchParams(location.search).get('admin') === '1');
      renderAdminLogin(err.message);
    }
  }

  function closeAdmin() {
    if (!$('admin-modal').classList.contains('open')) return;
    $('admin-modal').classList.remove('open');
    syncInputEnabled();
    if (game && game.scene !== 'city') renderHousePrompt();
    else updateEnterPrompt();
  }

  function renderAdminLogin(errorMsg) {
    $('admin-body').innerHTML = `
      <div class="admin-login">
        <div class="section-title">Вход для владельца</div>
        <p class="muted">Панель управления городом: промокоды, монеты игроков и рассылка в Telegram. Доступна только по секретному ключу.</p>
        <input class="admin-input" id="admin-key-input" type="password" placeholder="Ключ администратора" autocomplete="off" />
        <button class="btn primary" id="admin-login-btn">Войти</button>
        <div class="admin-error" id="admin-login-error">${escapeHtml(errorMsg || '')}</div>
      </div>`;
    const input = $('admin-key-input');
    const submit = async () => {
      const key = input.value.trim();
      if (!key) return;
      const btn = $('admin-login-btn');
      btn.disabled = true;
      try {
        await api('/api/admin/login', { method: 'POST', body: { key } });
        adminKey = key;
        sessionStorage.setItem(ADMIN_STORE, key);
        showAdminButton(true);
        $('admin-body').innerHTML = '<div class="muted">Загрузка данных...</div>';
        await loadAdminOverview();
        toast('Добро пожаловать в админ-панель');
      } catch (err) {
        btn.disabled = false;
        $('admin-login-error').textContent = err.message;
        haptic('error');
      }
    };
    $('admin-login-btn').addEventListener('click', submit);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    input.focus();
  }

  async function loadAdminOverview() {
    const data = await adminRequest('/api/admin/overview');
    adminData = data;
    renderAdminOverview();
  }

  function renderAdminOverview() {
    const d = adminData;
    if (!d) return;
    const s = d.stats;
    const petOptions = Object.entries(city.shop || {})
      .map(([type, spec]) => `<option value="${type}">${PET_EMOJI[type] || ''} ${escapeHtml(spec.label)}</option>`)
      .join('');

    const promos = d.promos.length ? d.promos.map((p) => {
      const reward = [p.coins ? `${p.coins} ◆` : '', p.pet ? `${PET_EMOJI[p.pet] || '🐾'} ${escapeHtml(p.pet)}` : ''].filter(Boolean).join(' + ');
      const uses = p.maxUses > 0 ? `${p.used}/${p.maxUses}` : `${p.used}/∞`;
      return `<div class="admin-row ${p.active ? '' : 'off'}">
        <div class="admin-row-main">
          <b class="mono">${escapeHtml(p.code)}</b>
          <span class="muted">${reward || 'без награды'} · использ.: ${uses}${p.active ? '' : ' · выключен'}</span>
        </div>
        <div class="admin-row-actions">
          <button class="mini-btn" data-promo-toggle="${escapeHtml(p.code)}" title="${p.active ? 'Выключить' : 'Включить'}">${p.active ? '⏸' : '▶'}</button>
          <button class="mini-btn danger" data-promo-del="${escapeHtml(p.code)}" title="Удалить">🗑</button>
        </div>
      </div>`;
    }).join('') : '<div class="muted">Промокодов пока нет.</div>';

    const users = d.users.length ? d.users.map((u) => `
      <div class="admin-user">
        <div class="admin-user-info">
          <div><b>${escapeHtml(u.name)}</b>${u.online ? '<span class="online-dot" title="онлайн"></span>' : ''}</div>
          <div class="muted mono">${escapeHtml(u.id)} · 🏠${u.houseLevel} · 🐾${u.pets} · 🧩${u.puzzles || 0} · ✦${u.secrets}</div>
          <div class="muted">🌈 ${u.rainbow || 0} · странных питомцев: ${u.strange || 0} · ${timeAgo(u.lastSeen)}</div>
        </div>
        <div class="admin-user-coins">
          <span class="gold mono" data-coins-for="${escapeHtml(u.id)}">${u.coins} ◆</span>
          <input class="admin-delta" type="number" min="1" value="100" data-delta-for="${escapeHtml(u.id)}" />
          <button class="mini-btn" data-coin-minus="${escapeHtml(u.id)}">−</button>
          <button class="mini-btn" data-coin-plus="${escapeHtml(u.id)}">+</button>
        </div>
      </div>`).join('') : '<div class="muted">Игроков пока нет.</div>';

    $('admin-body').innerHTML = `
      <div class="admin-stats">
        <div class="admin-stat"><b>${s.users}</b><span>игроков</span></div>
        <div class="admin-stat"><b>${s.online}</b><span>онлайн</span></div>
        <div class="admin-stat"><b>${s.coins}</b><span>монет</span></div>
        <div class="admin-stat"><b>${s.rainbow || 0}</b><span>🌈 монет</span></div>
        <div class="admin-stat"><b>${s.secrets}</b><span>секретов</span></div>
        <div class="admin-stat"><b>${s.promos}</b><span>промокодов</span></div>
      </div>

      <div class="admin-section">
        <div class="section-title">Новый промокод</div>
        <div class="admin-form">
          <input class="admin-input" id="ap-code" placeholder="КОД (латиница, цифры, 3–20)" maxlength="20" autocomplete="off" />
          <div class="admin-form-row">
            <input class="admin-input" id="ap-coins" type="number" min="0" placeholder="Монеты" value="100" />
            <input class="admin-input" id="ap-max" type="number" min="0" placeholder="Лимит (0 = ∞)" value="0" />
          </div>
          <select class="admin-input" id="ap-pet"><option value="">Без питомца</option>${petOptions}</select>
          <button class="btn primary" id="ap-create">Создать / обновить</button>
        </div>
        <div class="admin-list">${promos}</div>
      </div>

      <div class="admin-section">
        <div class="section-title">Игроки · монеты</div>
        <div class="admin-list">${users}</div>
      </div>

      <div class="admin-section">
        <div class="section-title">Рассылка в Telegram</div>
        <textarea class="admin-input admin-textarea" id="admin-broadcast-text" rows="3" maxlength="800" placeholder="Текст сообщения всем игрокам..."></textarea>
        <button class="btn" id="admin-broadcast-btn">📨 Отправить всем</button>
        <div class="admin-error" id="admin-broadcast-result"></div>
      </div>

      <button class="btn" id="admin-logout">Выйти из админ-панели</button>`;

    $('ap-create').addEventListener('click', async () => {
      const code = $('ap-code').value.trim().toUpperCase();
      const coins = Number($('ap-coins').value) || 0;
      const maxUses = Number($('ap-max').value) || 0;
      const pet = $('ap-pet').value || null;
      if (!code) return toast('Введи код промокода');
      if (!coins && !pet) return toast('Укажи монеты или питомца');
      try {
        const data = await adminRequest('/api/admin/promo', { method: 'POST', body: { code, coins, pet, maxUses } });
        toast(data.updated ? `Промокод ${data.promo.code} обновлён` : `Промокод ${data.promo.code} создан`);
        await loadAdminOverview();
      } catch (err) {
        toastError(err.message);
      }
    });

    document.querySelectorAll('[data-promo-toggle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await adminRequest('/api/admin/promo/toggle', { method: 'POST', body: { code: btn.dataset.promoToggle } });
          await loadAdminOverview();
        } catch (err) {
          toastError(err.message);
        }
      });
    });

    document.querySelectorAll('[data-promo-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const code = btn.dataset.promoDel;
        if (!window.confirm(`Удалить промокод ${code}?`)) return;
        try {
          await adminRequest('/api/admin/promo/delete', { method: 'POST', body: { code } });
          toast(`Промокод ${code} удалён`);
          await loadAdminOverview();
        } catch (err) {
          toastError(err.message);
        }
      });
    });

    const changeCoins = async (id, sign) => {
      const input = [...document.querySelectorAll('[data-delta-for]')].find((el) => el.dataset.deltaFor === id);
      const delta = Math.max(1, Math.round(Number(input?.value) || 0)) * sign;
      if (!delta) return;
      try {
        const data = await adminRequest('/api/admin/user/coins', { method: 'POST', body: { id, delta } });
        const label = [...document.querySelectorAll('[data-coins-for]')].find((el) => el.dataset.coinsFor === id);
        if (label) label.textContent = `${data.coins} ◆`;
        const u = adminData?.users?.find((x) => x.id === id);
        if (u) u.coins = data.coins;
        toast(`${delta > 0 ? '+' : ''}${delta} ◆ игроку`);
      } catch (err) {
        toastError(err.message);
      }
    };

    document.querySelectorAll('[data-coin-plus]').forEach((btn) => {
      btn.addEventListener('click', () => changeCoins(btn.dataset.coinPlus, 1));
    });
    document.querySelectorAll('[data-coin-minus]').forEach((btn) => {
      btn.addEventListener('click', () => changeCoins(btn.dataset.coinMinus, -1));
    });

    $('admin-broadcast-btn').addEventListener('click', async () => {
      const text = $('admin-broadcast-text').value.trim();
      if (!text) return toast('Введи текст рассылки');
      const btn = $('admin-broadcast-btn');
      const out = $('admin-broadcast-result');
      btn.disabled = true;
      out.textContent = 'Отправляем...';
      try {
        const data = await adminRequest('/api/admin/broadcast', { method: 'POST', body: { text } });
        out.textContent = `Отправлено: ${data.sent}, не доставлено: ${data.failed}`;
        out.style.color = 'var(--green)';
        toast('Рассылка завершена');
      } catch (err) {
        out.textContent = err.message;
        out.style.color = 'var(--pink)';
        toastError(err.message);
      } finally {
        btn.disabled = false;
      }
    });

    $('admin-logout').addEventListener('click', () => {
      adminKey = '';
      adminData = null;
      sessionStorage.removeItem(ADMIN_STORE);
      showAdminButton(new URLSearchParams(location.search).get('admin') === '1');
      renderAdminLogin();
      toast('Вы вышли из админ-панели');
    });
  }

  async function initAdmin() {
    const wantAdmin = new URLSearchParams(location.search).get('admin') === '1';
    const saved = sessionStorage.getItem(ADMIN_STORE);
    if (saved) {
      adminKey = saved;
      try {
        await adminRequest('/api/admin/overview');
        showAdminButton(true);
        if (wantAdmin) openAdmin();
        return;
      } catch {
        adminKey = '';
        sessionStorage.removeItem(ADMIN_STORE);
      }
    }
    if (wantAdmin) {
      showAdminButton(true);
      openAdmin();
    }
  }

  // ---------- Мультиплеер ----------
  async function pollPlayers() {
    if (!token) return;
    try {
      const data = await api('/api/players');
      onlineCount = data.online || 1;
      onlinePlayers = data.players || [];
      if (data.residents) {
        const sig = data.residents.map((r) => `${r.id}:${r.plot}:${r.level}:${(r.pets || []).join(',')}`).join('|');
        city.residents = data.residents;
        game.setState(city, self);
        if (sig !== residentsSig) {
          residentsSig = sig;
          if (activeTab === 'houses') renderHouses();
        }
      }
      if (data.feed) {
        feed = data.feed;
        if (activeTab === 'feed') renderFeed();
      }
      game.setPlayers(onlinePlayers);
      renderHUD();
    } catch { /* временная ошибка сети — просто пробуем снова */ }
  }

  function startMultiplayer() {
    pollPlayers();
    clearInterval(pollTimer);
    pollTimer = setInterval(pollPlayers, 1500);
  }

  // ---------- Фуллскрин ----------
  function toggleFullscreen() {
    const el = document.documentElement;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => toast('Фуллскрин недоступен в этом окне'));
    } else {
      toast('Фуллскрин недоступен в этом окне');
    }
  }

  function updateFullscreenIcon() {
    const btn = $('fullscreen-btn');
    if (btn) btn.textContent = document.fullscreenElement ? '🗗' : '⛶';
    if (game) setTimeout(() => game.resize(), 120);
  }

  // ---------- Ввод: dpad ----------
  function bindDpad() {
    const dpad = $('dpad');
    const state = { up: false, down: false, left: false, right: false };
    const apply = () => {
      const x = (state.right ? 1 : 0) - (state.left ? 1 : 0);
      const y = (state.down ? 1 : 0) - (state.up ? 1 : 0);
      game.setDpad(x, y);
    };
    dpad.querySelectorAll('.dpad-btn').forEach((btn) => {
      const dir = btn.dataset.dir;
      const on = (e) => {
        e.preventDefault();
        state[dir] = true;
        apply();
        try { btn.setPointerCapture(e.pointerId); } catch { /* ignored */ }
      };
      const off = () => {
        state[dir] = false;
        apply();
      };
      btn.addEventListener('pointerdown', on);
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointercancel', off);
      btn.addEventListener('lostpointercapture', off);
    });
  }

  function setup() {
    $('tabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn');
      if (!btn || !btn.dataset.tab) return;
      setTab(btn.dataset.tab);
    });
    $('drawer-close').addEventListener('click', closeDrawer);
    $('fullscreen-btn').addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', updateFullscreenIcon);

    $('enter-prompt').addEventListener('click', () => {
      if (game && game.scene !== 'city') {
        triggerHousePrompt();
        return;
      }
      if (!nearEntrance) return;
      if (nearEntrance.kind === 'house') enterHouse(nearEntrance.plot);
      else enterBuilding(nearEntrance.id);
    });
    $('house-exit-btn').addEventListener('click', exitScene);

    $('quest-go').addEventListener('click', () => {
      const c = questTarget();
      if (!game || game.scene !== 'city' || !c) return;
      if (anyModalOpen()) return;
      closeDrawer();
      if (game.walkToBuilding(c.id)) haptic('success');
    });

    $('puzzle-close').addEventListener('click', () => closePuzzle());
    $('puzzle-exit').addEventListener('click', () => closePuzzle());
    $('puzzle-reset').addEventListener('click', resetPuzzle);
    $('puzzle-modal').addEventListener('click', (e) => {
      if (e.target === $('puzzle-modal')) closePuzzle();
    });
    $('shop-close').addEventListener('click', closeShop);
    $('shop-modal').addEventListener('click', (e) => {
      if (e.target === $('shop-modal')) closeShop();
    });

    $('admin-btn').addEventListener('click', openAdmin);
    $('admin-close').addEventListener('click', closeAdmin);
    $('admin-refresh').addEventListener('click', async () => {
      if (!adminKey) return renderAdminLogin();
      try {
        await loadAdminOverview();
        toast('Данные обновлены');
      } catch (err) {
        toastError(err.message);
      }
    });
    $('admin-modal').addEventListener('click', (e) => {
      if (e.target === $('admin-modal')) closeAdmin();
    });

    document.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) {
        if (e.code === 'Escape') e.target.blur();
        return;
      }
      if (e.code === 'KeyF') toggleFullscreen();
      if (e.code === 'KeyE' && game && game.scene !== 'city') {
        if (anyModalOpen()) return;
        e.preventDefault();
        triggerHousePrompt();
        return;
      }
      if (e.code === 'Escape') {
        if ($('puzzle-modal').classList.contains('open')) {
          closePuzzle();
          return;
        }
        if ($('shop-modal').classList.contains('open')) {
          closeShop();
          return;
        }
        if (game && game.scene !== 'city') {
          if (activeTab) closeDrawer();
          else if (game.scene === 'secret') game.exitSecretRoom();
          else exitScene();
          return;
        }
        $('secret-modal').classList.remove('open');
        closeAdmin();
        closeDrawer();
      }
    });
    $('secret-close').addEventListener('click', () => $('secret-modal').classList.remove('open'));
    $('secret-modal').addEventListener('click', (e) => {
      if (e.target === $('secret-modal')) $('secret-modal').classList.remove('open');
    });
  }

  async function boot() {
    setup();
    try { tg?.expand?.(); tg?.ready?.(); } catch { /* ignored */ }

    const params = new URLSearchParams(location.search);
    const initData = tg?.initData || '';
    authBody = initData ? { initData } : { devName: params.get('name') || 'Гость' };

    $('boot-sub').textContent = 'Строим твой квартал...';
    const auth = await performAuth();
    if (auth.restored) {
      setTimeout(() => toast('☁️ Прогресс восстановлен из облачного сохранения'), 700);
    }

    game = new window.PixelGame($('city'), $('stage'), {
      onMove: (x, y) => {
        const key = `${x},${y}`;
        if (key === lastSentTile) return;
        lastSentTile = key;
        clearTimeout(moveTimer);
        moveTimer = setTimeout(() => {
          api('/api/move', { method: 'POST', body: { x, y } }).catch(() => {});
        }, 120);
      },
      onSecret: (id) => claimSecret(id),
      onNearEntrance: (entrance) => updateEnterPrompt(entrance),
      onEnterBuilding: (id) => enterBuilding(id),
      onEnterHouse: (plot) => enterHouse(plot),
      onSceneChange: (scene) => {
        if (scene === 'city') {
          currentHouse = null;
          housePrompt = null;
          houseCooldownUntil = 0;
        }
        applySceneUI(scene);
      },
      onHousePrompt: (prompt) => onHousePrompt(prompt),
      onHouseInteract: (kind) => handleHouseInteract(kind)
    });
    game.setState(city, self);
    game.start();
    window.__pixelGame = game;
    bindDpad();

    renderHUD();
    $('boot').classList.add('hide');
    setTimeout(() => $('boot')?.remove(), 400);

    startMultiplayer();
    initAdmin().catch(() => {});

    if (!initData && !auth.restored) {
      setTimeout(() => toast('Демо-режим. Открой @Mir_pixelbot в Telegram, чтобы играть в своём аккаунте'), 900);
    }
  }

  boot().catch((err) => {
    const sub = $('boot-sub');
    if (sub) sub.textContent = `Не удалось загрузить город: ${err.message}`;
  });
})();
