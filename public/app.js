(function () {
  'use strict';

  const tg = window.Telegram && window.Telegram.WebApp;
  const $ = (id) => document.getElementById(id);
  const PET_EMOJI = { cat: '🐱', dog: '🐶', fox: '🦊', slime: '🟢', dragon: '🐲' };

  let token = '';
  let self = null;
  let city = null;
  let feed = [];
  let game = null;
  let activeTab = 'house';
  let moveTimer = null;

  async function api(path, options = {}) {
    const res = await fetch(path, {
      method: options.method || 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: options.body ? JSON.stringify(options.body) : undefined
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Ошибка сервера');
    return data;
  }

  function toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove('show'), 2400);
  }

  function haptic(type) {
    try {
      tg?.HapticFeedback?.notificationOccurred?.(type || 'success');
    } catch { /* ignored */ }
  }

  function renderHUD() {
    $('coins').textContent = self.coins;
    $('secrets-count').textContent = `${self.secrets}/${city.secrets.length}`;
    $('user-name').textContent = self.name;
    $('avatar').textContent = (self.name || 'Г')[0].toUpperCase();
  }

  function renderTabs() {
    document.querySelectorAll('.tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.tab === activeTab);
    });
  }

  function timeAgo(ts) {
    const mins = Math.floor((Date.now() - ts) / 60000);
    if (mins < 1) return 'только что';
    if (min < 60) return `${mins} мин назад`;
    return `${Math.floor(mins / 60)} ч назад`;
  }

  function renderHouse() {
    const shop = city.shop || {};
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
          <div style="font-size:38px">${['🛖','🏠','🏡','🏰'][level - 1] || '🏠'}</div>
        </div>
        <div class="level-pips">${[1,2,3,4].map((n) => `<div class="pip ${n <= level ? 'on' : ''}"></div>`).join('')}</div>
        <div class="muted">Каждый уровень меняет внешний вид дома на карте.</div>
      </div>
      <button class="btn primary" id="upgrade-house" ${maxLevel() ? 'disabled' : ''}>
        ${maxLevel() ? 'Максимальный уровень' : `Улучшить за ${cost} ◆`}
      </button>
      <div class="card">
        <div class="section-title">Как играть</div>
        <div class="muted" style="line-height:1.6">
          Ищи на карте розовые звёздочки — это секреты.<br>
          Подойди поближе и нажми на них, чтобы найти секрет и получить 30 монет.<br>
          Монеты тратятся на дом и питомцев.
        </div>
      </div>`;

    $('upgrade-house').addEventListener('click', async () => {
      const data = await api('/api/house', { method: 'POST', body: {} });
      if (data.error) return toastError(data.error);
      self.coins = data.coins;
      self.houseLevel = data.level;
      city.residents.find((r) => r.id === self.id).level = data.level;
      game.setState(city, self);
      renderHUD();
      renderTab();
      toast(`Дом улучшен! Уровень ${data.level}`);
      haptic('success');
    });
  }

  function renderPets() {
    const pets = (self.pets || []).map((pet) => {
      const spec = (city.shop || {})[pet.type] || { label: pet.type };
      return `<div class="pet-row">
        <div class="pet-face">${PET_EMOJI[pet.type] || '🐾'}</div>
        <div class="pet-info">
          <div class="pet-name">${escapeHtml(pet.name)}</div>
          <div class="pet-type">${spec.label || pet.type} · идёт за тобой</div>
        </div>
        <input class="pet-rename" value="${escapeHtml(pet.name)}" maxlength="20" data-pet="${pet.id}" />
      </div>`;
    }).join('');

    const shop = Object.entries(city.shop || {}).map(([type, spec]) => `
      <div class="shop-item">
        <div class="shop-emoji">${PET_EMOJI[type] || '🐾'}</div>
        <div class="shop-label">${spec.label}</div>
        <button class="btn" data-buy="${type}" ${self.coins < spec.cost || self.pets.length >= 5 ? 'disabled' : ''}>${spec.cost} ◆</button>
      </div>`).join('');

    $('tab-content').innerHTML = `
      <div class="section-title">Мои питомцы · ${self.pets.length}/5</div>
      ${pets || '<div class="muted">Пока нет питомцев.</div>'}
      <div class="section-title" style="margin-top:18px">Магазин</div>
      <div class="shop-grid">${shop}</div>
      <div class="muted" style="margin-top:12px">Переименуй питомца — и он откликнется по-новому.</div>`;

    document.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const data = await api('/api/pet', { method: 'POST', body: { action: 'buy', type: btn.dataset.buy } });
        if (data.error) return toastError(data.error);
        self.coins = data.coins;
        self.pets.push(data.pet);
        game.setState(city, self);
        renderHUD();
        renderTab();
        toast(`${data.pet.name} присоединился!`);
        haptic('success');
      });
    });

    document.querySelectorAll('[data-pet]').forEach((input) => {
      input.addEventListener('change', async () => {
        const data = await api('/api/pet', { method: 'POST', body: { action: 'rename', id: input.dataset.pet, name: input.value } });
        if (data.error) return toastError(data.error);
        const pet = self.pets.find((p) => p.id === data.pet.id);
        if (pet) pet.name = data.pet.name;
        renderTab();
        toast('Имя обновлено');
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

  function renderFeed() {
    const items = feed.length ? feed.map((f) => `
      <div class="feed-item">
        <b>${escapeHtml(f.name)}</b> нашёл секрет:<br>${escapeHtml(f.text)}
        <span class="feed-time">${timeAgo(f.at)}</span>
      </div>`).join('') : '<div class="muted">Пока никто не находил секреты. Будь первым!</div>';

    $('tab-content').innerHTML = `
      <div class="section-title">Городская лента</div>
      ${items}`;
  }

  function timeAgo(timestamp) {
    const minutes = Math.max(0, Math.floor((Date.now() - Number(timestamp || 0)) / 60000));
    if (minutes < 1) return 'только что';
    if (minutes < 60) return `${minutes} мин назад`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} ч назад`;
    return `${Math.floor(hours / 24)} дн назад`;
  }

  function maxLevel() { return self.houseLevel >= 4; }

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function renderTab() {
    renderTabs();
    if (activeTab === 'house') renderHouse();
    else if (activeTab === 'pets') renderPets();
    else if (activeTab === 'secrets') renderSecrets();
    else renderFeed();
    renderHUD();
  }

  function toastError(message) {
    toast(message);
    haptic('error');
  }

  function showSecret(text, reward) {
    $('secret-text').textContent = text;
    $('secret-modal').classList.add('open');
    haptic('success');
  }

  async function claimSecret(id) {
    try {
      const data = await api('/api/secret', { method: 'POST', body: { id } });
      if (data.error) return toastError(data.error);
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
      renderTab();
      showSecret(data.text, data.reward);
    } catch (err) {
      toastError(err.message);
    }
  }

  function setup() {
    $('tabs').addEventListener('click', (e) => {
      const tab = e.target.closest('.tab');
      if (!tab) return;
      activeTab = tab.dataset.tab;
      renderTab();
    });
    $('secret-close').addEventListener('click', () => $('secret-modal').classList.remove('open'));
    $('secret-modal').addEventListener('click', (e) => {
      if (e.target === $('secret-modal')) $('secret-modal').classList.remove('open');
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') $('secret-modal').classList.remove('open');
    });
  }

  async function boot() {
    setup();
    try { tg?.expand?.(); tg?.ready?.(); } catch { /* ignored */ }

    const params = new URLSearchParams(location.search);
    const initData = tg?.initData || '';
    const body = initData ? { initData } : { devName: params.get('name') || 'Гость' };

    $('boot-sub').textContent = 'Строим твой квартал...';
    const auth = await api('/api/auth', { method: 'POST', body });
    token = auth.token;
    self = auth.self;
    city = auth.city;
    feed = auth.feed || [];

    const canvas = $('city');
    game = new window.PixelGame(canvas, {
      onMove: (x, y) => {
        $('coords').textContent = `${x}, ${y}`;
        clearTimeout(moveTimer);
        moveTimer = setTimeout(() => {
          api('/api/move', { method: 'POST', body: { x, y } }).catch(() => {});
        }, 180);
      },
      onSecret: (id) => claimSecret(id),
      onHouse: () => {
        activeTab = 'house';
        renderTab();
        toast('Это твой дом. Улучши его!');
      }
    });
    game.setState(city, self);
    game.start();

    const built = city.width * 25;
    canvas.style.maxWidth = `${built}px`;
    renderTab();

    $('boot').classList.add('hide');
    setTimeout(() => $('boot')?.remove(), 400);

    if (!initData) {
      setTimeout(() => toast('Демо-режим. Открой @Mir_pixelbot в Telegram, чтобы играть в своём аккаунте'), 900);
    }
  }

  boot().catch((err) => {
    $('boot-sub').textContent = `Не удалось загрузить город: ${err.message}`;
  });
})();
