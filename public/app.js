(function () {
  'use strict';

  const tg = window.Telegram && window.Telegram.WebApp;
  const $ = (id) => document.getElementById(id);
  const PET_EMOJI = { cat: '🐱', dog: '🐶', fox: '🦊', slime: '🟢', dragon: '🐲' };
  const TAB_TITLES = { house: 'Мой дом', pets: 'Питомцы', secrets: 'Секреты', feed: 'Лента города' };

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
          🐾 Монеты тратятся на улучшение дома и новых питомцев.<br>
          👥 Другие игроки видны на карте в реальном времени — город общий.
        </div>
      </div>`;

    $('upgrade-house').addEventListener('click', async () => {
      try {
        const data = await api('/api/house', { method: 'POST', body: {} });
        self.coins = data.coins;
        self.houseLevel = data.level;
        const me = city.residents.find((r) => r.id === self.id);
        if (me) me.level = data.level;
        game.setState(city, self);
        renderTab();
        toast(`Дом улучшен! Уровень ${data.level}`);
        haptic('success');
      } catch (err) {
        toastError(err.message);
      }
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
      <div class="muted" style="margin-top:12px">Питомцев можно найти и в боте: «Исследовать кафе», «Парк» и другие места.</div>`;

    document.querySelectorAll('[data-buy]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          const data = await api('/api/pet', { method: 'POST', body: { action: 'buy', type: btn.dataset.buy } });
          self.coins = data.coins;
          self.pets.push(data.pet);
          game.setState(city, self);
          renderTab();
          toast(`${data.pet.name} присоединился!`);
          haptic('success');
        } catch (err) {
          toastError(err.message);
        }
      });
    });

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
      if (!btn) return;
      setTab(btn.dataset.tab);
    });
    $('drawer-close').addEventListener('click', closeDrawer);
    $('fullscreen-btn').addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', updateFullscreenIcon);
    document.addEventListener('keydown', (e) => {
      if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.code === 'KeyF') toggleFullscreen();
      if (e.code === 'Escape') {
        $('secret-modal').classList.remove('open');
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
      onHouse: () => {
        if (activeTab !== 'house') setTab('house');
        toast('Это твой дом. Улучши его!');
      }
    });
    game.setState(city, self);
    game.start();
    window.__pixelGame = game;
    bindDpad();

    renderHUD();
    $('boot').classList.add('hide');
    setTimeout(() => $('boot')?.remove(), 400);

    startMultiplayer();

    if (!initData) {
      setTimeout(() => toast('Демо-режим. Открой @Mir_pixelbot в Telegram, чтобы играть в своём аккаунте'), 900);
    }
  }

  boot().catch((err) => {
    const sub = $('boot-sub');
    if (sub) sub.textContent = `Не удалось загрузить город: ${err.message}`;
  });
})();
