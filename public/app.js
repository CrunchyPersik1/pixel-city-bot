(function () {
  'use strict';

  const tg = window.Telegram && window.Telegram.WebApp;
  const $ = (id) => document.getElementById(id);
  const PET_EMOJI = { cat: '🐱', dog: '🐶', fox: '🦊', slime: '🟢', dragon: '🐲' };
  const TAB_TITLES = { house: 'Мой дом', pets: 'Питомцы', secrets: 'Секреты', promo: 'Промокоды', feed: 'Лента города' };
  const HOUSE_TITLES = ['Деревянная избушка', 'Дом с трубой', 'Двухэтажный дом', 'Особняк с башенкой'];
  const ADMIN_STORE = 'pixel-admin-key';
  const INTERIOR_THEME = {
    cafe:    { wall: '#8a4b3a', floorA: '#c98f5e', floorB: '#b57d4e', accent: '#ffcc66' },
    bakery:  { wall: '#9c6b4a', floorA: '#e0b98a', floorB: '#cfa676', accent: '#ffcc66' },
    shop:    { wall: '#7a4a5a', floorA: '#d9c7cf', floorB: '#c7b3bd', accent: '#ff92b3' },
    library: { wall: '#4b3f6b', floorA: '#b08a55', floorB: '#9c7848', accent: '#c39bff' },
    school:  { wall: '#5a6b4a', floorA: '#c9b27a', floorB: '#b7a068', accent: '#ffd166' },
    petshop: { wall: '#2f6f7f', floorA: '#8fd3c7', floorB: '#7cc2b6', accent: '#7ee29a' },
    clinic:  { wall: '#4a7f8f', floorA: '#dfe9ec', floorB: '#cddbdf', accent: '#ff8fa3' },
    cinema:  { wall: '#3b2f7a', floorA: '#8a2f3a', floorB: '#75252f', accent: '#ffd166' },
    mall:    { wall: '#5e3a6e', floorA: '#d6c7dd', floorB: '#c4b3cc', accent: '#ffe0ff' },
    bank:    { wall: '#4a4a52', floorA: '#d8d2c4', floorB: '#c6c0b2', accent: '#ffcc66' },
    post:    { wall: '#3a5a8a', floorA: '#b9cde0', floorB: '#a7bcd2', accent: '#ffd166' }
  };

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
  let interiorBuilding = null;
  let interiorTimer = null;
  let interiorCooldownUntil = 0;
  let currentHouse = null;
  let housePrompt = null;
  let housePromptTimer = null;
  let houseMsgTimer = null;
  let houseCooldownUntil = 0;
  let cityHintHtml = '';
  const HOUSE_HINT_HTML = '<span><kbd>WASD</kbd> / <kbd>стрелки</kbd> — ходить по дому</span>' +
    '<span><kbd>Клик</kbd> — подойти к предмету или выйти</span>' +
    '<span><kbd>E</kbd> — действие</span>' +
    '<span><kbd>Esc</kbd> — выйти на улицу</span>';

  let adminKey = '';
  let adminData = null;

  async function api(path, options = {}) {
    const res = await fetch(path, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.admin && adminKey ? { 'X-Admin-Key': adminKey } : {})
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Ошибка сервера');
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

  function renderHUD() {
    $('coins').textContent = self.coins;
    $('secrets-count').textContent = `${self.secrets}/${city.secrets.length}`;
    $('online-count').textContent = onlineCount;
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
          🚪 Нажми на здание на карте (или кнопку «Войти» рядом с ним) — внутри ждут монеты и подсказки.<br>
          🏠 Нажми на свой дом — войдёшь внутрь: там можно найти монеты и улучшить дом. В дома соседей можно заходить в гости.<br>
          🐾 Монеты тратятся на улучшение дома и новых питомцев.<br>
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

  function renderShopItems() {
    return Object.entries(city.shop || {}).map(([type, spec]) => `
      <div class="shop-item">
        <div class="shop-emoji">${PET_EMOJI[type] || '🐾'}</div>
        <div class="shop-label">${escapeHtml(spec.label)}</div>
        <button class="btn" data-buy="${type}" ${self.coins < spec.cost || self.pets.length >= 5 ? 'disabled' : ''}>${spec.cost} ◆</button>
      </div>`).join('');
  }

  function bindShopButtons(container) {
    container.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', () => buyPet(btn.dataset.buy));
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
      if (interiorBuilding) renderInteriorAction();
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

    $('tab-content').innerHTML = `
      <div class="section-title">Мои питомцы · ${self.pets.length}/5</div>
      ${pets || '<div class="muted">Пока нет питомцев.</div>'}
      <div class="section-title" style="margin-top:18px">Магазин</div>
      <div class="shop-grid" id="pets-shop">${renderShopItems()}</div>
      <div class="muted" style="margin-top:12px">Питомцев можно найти и в боте: «Исследовать кафе», «Парк» и другие места, а ещё в Зоомагазине на карте.</div>`;

    bindShopButtons($('pets-shop'));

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
    const items = feed.length ? feed.map((f) => `
      <div class="feed-item">
        <b>${escapeHtml(f.name)}</b> нашёл секрет:<br>${escapeHtml(f.text)}
        <span class="feed-time">${timeAgo(f.at)}</span>
      </div>`).join('') : '<div class="muted">Пока никто не находил секреты. Будь первым!</div>';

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

  // ---------- Здания (модалка) и дома (отдельная карта-комната) ----------
  function updateEnterPrompt(entrance) {
    if (entrance !== undefined) nearEntrance = entrance;
    if (game && game.scene === 'house') return;
    const el = $('enter-prompt');
    if (!el) return;
    const blocked = $('interior-modal').classList.contains('open') || $('admin-modal').classList.contains('open');
    if (!nearEntrance || blocked) {
      el.classList.remove('show');
      return;
    }
    $('enter-verb').textContent = nearEntrance.kind === 'house' && !nearEntrance.own ? '🚪 В гости:' : '🚪 Войти:';
    $('enter-name').textContent = nearEntrance.name;
    el.classList.add('show');
  }

  async function enterBuilding(id) {
    try {
      if (!game || game.scene === 'house') return;
      const g = game.grid;
      await api('/api/move', { method: 'POST', body: { x: g.x, y: g.y } }).catch(() => {});
      const data = await api('/api/enter', { method: 'POST', body: { id } });
      openInterior(data.building, data.interior);
    } catch (err) {
      toastError(err.message);
    }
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
      if (!game || game.scene === 'house') return;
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
    const inHouse = scene === 'house';
    document.body.classList.toggle('in-house', inHouse);
    $('house-banner').hidden = !inHouse;
    const hint = $('controls-hint');
    if (hint) hint.innerHTML = inHouse ? HOUSE_HINT_HTML : cityHintHtml;
    if (inHouse) {
      if (currentHouse) {
        $('house-emoji').textContent = currentHouse.emoji || '🏠';
        $('house-title').textContent = currentHouse.title || 'Дом';
        const ownerPart = currentHouse.isOwn ? 'твой дом' : `в гостях · ${currentHouse.ownerName || 'сосед'}`;
        $('house-sub').textContent = `${currentHouse.levelTitle} · ${currentHouse.level} ур. · ${ownerPart}`;
      }
    } else {
      clearInterval(housePromptTimer);
      housePromptTimer = null;
      clearTimeout(houseMsgTimer);
      houseMsgTimer = null;
      $('house-msg').hidden = true;
      $('house-msg').textContent = '';
      $('enter-prompt').classList.remove('show', 'prompt-warn');
      updateEnterPrompt();
    }
  }

  function exitHouse() {
    if (!game || game.scene !== 'house') return;
    game.exitHouse();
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
    if (!game || game.scene !== 'house') return;
    const el = $('enter-prompt');
    clearInterval(housePromptTimer);
    housePromptTimer = null;
    if (!housePrompt) {
      el.classList.remove('show', 'prompt-warn');
      return;
    }
    let label = housePrompt.label || '';
    if (housePrompt.kind === 'search') {
      const remain = Math.ceil((houseCooldownUntil - Date.now()) / 1000);
      if (remain > 0) {
        label = `⏳ Поиск монет через ${remain} сек.`;
        housePromptTimer = setInterval(() => {
          if (!housePrompt || housePrompt.kind !== 'search') {
            clearInterval(housePromptTimer);
            housePromptTimer = null;
            return;
          }
          const left = Math.ceil((houseCooldownUntil - Date.now()) / 1000);
          if (left <= 0) {
            clearInterval(housePromptTimer);
            housePromptTimer = null;
            renderHousePrompt();
            return;
          }
          $('enter-verb').textContent = `⏳ Поиск монет через ${left} сек.`;
        }, 500);
      }
    }
    $('enter-verb').textContent = label;
    $('enter-name').textContent = housePrompt.sub || '';
    el.classList.add('show');
    el.classList.toggle('prompt-warn', housePrompt.kind === 'upgrade' && housePrompt.affordable === false);
  }

  function triggerHousePrompt() {
    if (!game || game.scene !== 'house' || !currentHouse || !housePrompt) return;
    if (housePrompt.kind === 'exit') return exitHouse();
    if (housePrompt.kind === 'search') return doHouseSearch();
    if (housePrompt.kind === 'pets') return doHouseVisit();
    if (housePrompt.kind === 'upgrade') return tryUpgradeHouse();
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
    if (!game || game.scene !== 'house') return;
    if (kind === 'exit') return exitHouse();
    if (kind === 'search') return doHouseSearch();
    if (kind === 'pets') return doHouseVisit();
    if (kind === 'upgrade') return tryUpgradeHouse();
  }

  // ---- Здания: модалка с CSS-комнатой ----
  function openInterior(building, interior) {
    interiorBuilding = { building, interior };
    const room = $('interior-room');
    const theme = INTERIOR_THEME[building.type] || INTERIOR_THEME.cafe;
    room.style.setProperty('--wall', theme.wall);
    room.style.setProperty('--floor-a', theme.floorA);
    room.style.setProperty('--floor-b', theme.floorB);
    room.style.setProperty('--accent', theme.accent);
    $('interior-emoji').textContent = interior.emoji || '🏠';
    $('room-prop').textContent = interior.emoji || '🏠';
    $('interior-title').textContent = interior.title || building.name;
    $('interior-sub').textContent = 'Ты внутри · выйди, чтобы продолжить прогулку';
    $('interior-desc').textContent = interior.desc || '';
    const res = $('interior-result');
    res.textContent = '';
    res.className = 'interior-result';
    $('interior-modal').classList.add('open');
    $('enter-prompt').classList.remove('show');
    closeDrawer();
    game?.setInputEnabled(false);
    stopInteriorCooldown();
    renderInteriorAction();
    haptic('success');
  }

  function renderInteriorAction() {
    if (!interiorBuilding) return;
    const btn = $('interior-action');
    const shopBox = $('interior-shop');
    const action = interiorBuilding.interior.action || {};
    if (action.kind === 'shop') {
      btn.style.display = 'none';
      shopBox.innerHTML = `<div class="section-title">Питомцы в продаже</div><div class="shop-grid">${renderShopItems()}</div>`;
      bindShopButtons(shopBox);
    } else {
      shopBox.innerHTML = '';
      btn.style.display = '';
      btn.disabled = false;
      btn.textContent = action.label || 'Осмотреться';
      const remain = Math.ceil((interiorCooldownUntil - Date.now()) / 1000);
      if (remain > 0) startInteriorCooldown();
    }
  }

  function showInteriorResult(text, tone) {
    const res = $('interior-result');
    res.textContent = text;
    res.className = `interior-result show ${tone || 'gold'}`;
  }

  function stopInteriorCooldown() {
    if (interiorTimer) clearInterval(interiorTimer);
    interiorTimer = null;
  }

  function actionContext() {
    if (interiorBuilding) {
      return { action: interiorBuilding.interior.action || {}, until: () => interiorCooldownUntil };
    }
    return null;
  }

  function startInteriorCooldown() {
    stopInteriorCooldown();
    const tick = () => {
      const ctx = actionContext();
      if (!ctx) return stopInteriorCooldown();
      if (ctx.action.kind === 'shop' || ctx.action.kind === 'visit') return stopInteriorCooldown();
      const btn = $('interior-action');
      const left = Math.ceil((ctx.until() - Date.now()) / 1000);
      if (left <= 0) {
        stopInteriorCooldown();
        btn.disabled = false;
        btn.textContent = ctx.action.label || 'Осмотреться';
        return;
      }
      btn.disabled = true;
      btn.textContent = `⏳ Подожди ${left} сек.`;
    };
    tick();
    interiorTimer = setInterval(tick, 500);
  }

  async function doInteriorAction() {
    if (!interiorBuilding) return;
    const btn = $('interior-action');
    btn.disabled = true;
    try {
      const g = game.grid;
      await api('/api/move', { method: 'POST', body: { x: g.x, y: g.y } }).catch(() => {});
      const data = await api('/api/interior/action', { method: 'POST', body: { id: interiorBuilding.building.id } });
      if (typeof data.coins === 'number') self.coins = data.coins;
      renderHUD();
      showInteriorResult(data.text, data.kind === 'coins' ? 'gold' : 'blue');
      haptic('success');
      interiorCooldownUntil = Date.now() + 15000;
      startInteriorCooldown();
    } catch (err) {
      const m = /Подожди (\d+)/.exec(err.message);
      if (m) {
        interiorCooldownUntil = Date.now() + Number(m[1]) * 1000;
        showInteriorResult(err.message, 'warn');
        startInteriorCooldown();
      } else {
        btn.disabled = false;
        toastError(err.message);
      }
    }
  }

  function closeInterior() {
    if (!$('interior-modal').classList.contains('open')) return;
    $('interior-modal').classList.remove('open');
    interiorBuilding = null;
    stopInteriorCooldown();
    $('interior-shop').innerHTML = '';
    game?.setInputEnabled(true);
    updateEnterPrompt();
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
    if (!$('interior-modal').classList.contains('open')) game?.setInputEnabled(true);
    if (game && game.scene === 'house') renderHousePrompt();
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
          <div class="muted mono">${escapeHtml(u.id)} · 🏠${u.houseLevel} · 🐾${u.pets} · ✦${u.secrets}</div>
          <div class="muted">${timeAgo(u.lastSeen)}</div>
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
        city.residents = data.residents;
        game.setState(city, self);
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
      if (game && game.scene === 'house') {
        triggerHousePrompt();
        return;
      }
      if (!nearEntrance) return;
      if (nearEntrance.kind === 'house') enterHouse(nearEntrance.plot);
      else enterBuilding(nearEntrance.id);
    });
    $('house-exit-btn').addEventListener('click', exitHouse);

    $('interior-close').addEventListener('click', closeInterior);
    $('interior-exit').addEventListener('click', closeInterior);
    $('interior-action').addEventListener('click', () => doInteriorAction());
    $('interior-modal').addEventListener('click', (e) => {
      if (e.target === $('interior-modal')) closeInterior();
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
      if (e.code === 'KeyE' && game && game.scene === 'house') {
        e.preventDefault();
        triggerHousePrompt();
        return;
      }
      if (e.code === 'Escape') {
        if (game && game.scene === 'house') {
          if (activeTab) closeDrawer();
          else exitHouse();
          return;
        }
        $('secret-modal').classList.remove('open');
        closeInterior();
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
    const body = initData ? { initData } : { devName: params.get('name') || 'Гость' };

    $('boot-sub').textContent = 'Строим твой квартал...';
    const hintEl = $('controls-hint');
    if (hintEl) cityHintHtml = hintEl.innerHTML;
    const auth = await api('/api/auth', { method: 'POST', body });
    token = auth.token;
    self = auth.self;
    city = auth.city;
    feed = auth.feed || [];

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

    if (!initData) {
      setTimeout(() => toast('Демо-режим. Открой @Mir_pixelbot в Telegram, чтобы играть в своём аккаунте'), 900);
    }
  }

  boot().catch((err) => {
    const sub = $('boot-sub');
    if (sub) sub.textContent = `Не удалось загрузить город: ${err.message}`;
  });
})();
