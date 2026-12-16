(function () {
  'use strict';

  const TILE = 25;
  const WATER = new Set();
  for (let x = 25; x <= 29; x++) for (let y = 3; y <= 6; y++) WATER.add(`${x},${y}`);

  const TREES = new Set([
    [3,2],[7,2],[12,2],[16,2],[22,2],[31,2],
    [4,4],[9,4],[13,4],[20,4],[32,4],
    [3,7],[8,7],[13,7],[20,7],[31,7],
    [3,11],[8,11],[13,11],[20,11],[31,11],
    [3,14],[8,14],[13,14],[20,14],[31,14],
    [3,19],[9,19],[13,19],[18,19],[22,19],[31,19]
  ].map(([x, y]) => `${x},${y}`));

  const PATH_VERTICAL = new Set([2, 18, 33]);
  const PATH_HORIZONTAL = new Set([9, 16]);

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

  function hash(x, y) {
    let h = Math.imul(x + 31, 374761393) + Math.imul(y + 17, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return Math.abs(h);
  }

  function drawPattern(ctx, pattern, palette, px, py, scale) {
    for (let row = 0; row < pattern.length; row++) {
      const line = pattern[row];
      for (let col = 0; col < line.length; col++) {
        const key = line[col];
        if (key === '.' || !palette[key]) continue;
        ctx.fillStyle = palette[key];
        ctx.fillRect(px + col * scale, py + row * scale, scale, scale);
      }
    }
  }

  class PixelGame {
    constructor(canvas, callbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cb = callbacks || {};
      this.cols = 36;
      this.rows = 22;
      this.city = null;
      this.self = null;
      this.pos = { x: TILE * 4.5, y: TILE * 10.5 };
      this.target = null;
      this.moving = false;
      this.autoTarget = null;
      this.pendingSecret = null;
      this.trail = [];
      this.keys = new Set();
      this.anim = 0;
      this.last = 0;
      this.ready = false;
      this.bindInput();
    }

    setState(city, self) {
      this.city = city;
      this.cols = city.width || 36;
      this.rows = city.height || 22;
      const oldId = this.self && this.self.id;
      this.self = self;
      if (!this.ready || oldId !== self.id) {
        this.pos = { x: (self.x + 0.5) * TILE, y: (self.y + 0.5) * TILE };
        this.trail = [[self.x, self.y]];
        this.ready = true;
      }
    }

    get grid() {
      return {
        x: Math.max(0, Math.min(this.cols - 1, Math.floor(this.pos.x / TILE))),
        y: Math.max(0, Math.min(this.rows - 1, Math.floor(this.pos.y / TILE)))
      };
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
        if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
        if (directions[e.code]) {
          e.preventDefault();
          this.keys.add(e.code);
          this.autoTarget = null;
          this.pendingSecret = null;
        }
      });
      document.addEventListener('keyup', (e) => this.keys.delete(e.code));
      window.addEventListener('blur', () => this.keys.clear());

      this.canvas.addEventListener('pointerdown', (e) => {
        const rect = this.canvas.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width * this.canvas.width;
        const py = (e.clientY - rect.top) / rect.height * this.canvas.height;
        const tx = Math.floor(px / TILE);
        const ty = Math.floor(py / TILE);
        this.handleClick(tx, ty);
      });
    }

    handleClick(tx, ty) {
      if (!this.city || !this.self) return;
      const secret = this.city.secrets.find((s) => !s.claimed && Math.abs(s.x - tx) <= 1 && Math.abs(s.y - ty) <= 1);
      if (secret) {
        const here = this.grid;
        if (Math.abs(here.x - secret.x) + Math.abs(here.y - secret.y) <= 2) {
          this.pendingSecret = null;
          this.cb.onSecret?.(secret.id);
        } else {
          const options = [[0, -1], [1, 0], [0, 1], [-1, 0]]
            .map(([dx, dy]) => [secret.x + dx, secret.y + dy])
            .filter(([x, y]) => this.walkable(x, y));
          if (options.length) {
            this.autoTarget = options[0];
            this.pendingSecret = secret.id;
          }
        }
        return;
      }

      const ownPlot = this.city.plots[this.self.plot];
      if (ownPlot && tx >= ownPlot.x - 1 && tx <= ownPlot.x + 2 && ty >= ownPlot.y - 1 && ty <= ownPlot.y + 2) {
        this.cb.onHouse?.();
        return;
      }

      if (this.walkable(tx, ty)) {
        this.autoTarget = { x: tx, y: ty };
        this.pendingSecret = null;
      }
    }

    walkable(x, y) {
      if (x < 1 || y < 1 || x >= this.cols - 1 || y >= this.rows - 1) return false;
      if (WATER.has(`${x},${y}`) || TREES.has(`${x},${y}`)) return false;
      if (!this.city) return true;
      for (const plot of this.city.plots) {
        if (x >= plot.x && x <= plot.x + 1 && y >= plot.y && y <= plot.y + 1) return false;
      }
      return true;
    }

    startMove(nx, ny) {
      this.target = { x: nx, y: ny };
      this.moving = true;
      this.trail.unshift([nx, ny]);
      if (this.trail.length > 80) this.trail.pop();
    }

    stepFromKeys() {
      for (const code of this.keys) {
        const dir = this.directions[code];
        if (!dir) continue;
        const here = this.grid;
        const nx = here.x + dir[0];
        const ny = here.y + dir[1];
        if (this.walkable(nx, ny)) {
          this.startMove(nx, ny);
          return;
        }
      }
    }

    stepTowardAuto() {
      if (!this.autoTarget) return;
      const here = this.grid;
      const dx = this.autoTarget.x - here.x;
      const dy = this.autoTarget.y - here.y;
      if (dx === 0 && dy === 0) {
        this.autoTarget = null;
        return;
      }
      const candidates = Math.abs(dx) >= Math.abs(dy)
        ? [[Math.sign(dx), 0], [0, Math.sign(dy)]]
        : [[0, Math.sign(dy)], [Math.sign(dx), 0]];
      for (const [mx, my] of candidates) {
        if (!mx && !my) continue;
        const nx = here.x + mx;
        const ny = here.y + my;
        if (this.walkable(nx, ny)) {
          this.startMove(nx, ny);
          return;
        }
      }
      this.autoTarget = null;
    }

    update(dt) {
      if (!this.ready) return;
      this.anim += dt;

      if (!this.moving) {
        if (this.keys.size) this.stepFromKeys();
        else if (this.autoTarget) this.stepTowardAuto();
      }

      if (this.moving && this.target) {
        const tx = (this.target.x + 0.5) * TILE;
        const ty = (this.target.y + 0.5) * TILE;
        const speed = 108;
        const dx = tx - this.pos.x;
        const dy = ty - this.pos.y;
        const dist = Math.hypot(dx, dy);
        const step = speed * dt;
        if (dist <= step || dist < 0.5) {
          this.pos.x = tx;
          this.pos.y = ty;
          this.moving = false;
          this.cb.onMove?.(this.target.x, this.target.y);
          if (this.pendingSecret) {
            const secret = this.city.secrets.find((s) => s.id === this.pendingSecret);
            if (secret && Math.abs(this.target.x - secret.x) + Math.abs(this.target.y - secret.y) <= 2) {
              const id = this.pendingSecret;
              this.pendingSecret = null;
              this.cb.onSecret?.(id);
            }
          }
        } else {
          this.pos.x += dx / dist * step;
          this.pos.y += dy / dist * step;
        }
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
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.drawGround(ctx);
      this.drawWater(ctx);
      this.drawPaths(ctx);
      this.drawTrees(ctx);
      this.drawHouses(ctx);
      this.drawSecrets(ctx);
      this.drawActors(ctx);
    }

    drawGround(ctx) {
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          if (WATER.has(`${x},${y}`) || PATH_VERTICAL.has(x) || PATH_HORIZONTAL.has(y)) continue;
          const n = hash(x, y);
          ctx.fillStyle = ['#2c6b51', '#2a664d', '#306f54'][n % 3];
          ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
          ctx.fillStyle = 'rgba(255,255,255,.045)';
          ctx.fillRect(x * TILE + (n % 15) + 3, y * TILE + ((n >> 4) % 15) + 4, 2, 2);
          ctx.fillStyle = 'rgba(0,0,0,.09)';
          ctx.fillRect(x * TILE + ((n >> 8) % 17) + 2, y * TILE + ((n >> 12) % 17) + 3, 2, 2);
        }
      }
    }

    drawPaths(ctx) {
      for (let y = 0; y < this.rows; y++) {
        for (let x = 0; x < this.cols; x++) {
          const isPath = PATH_VERTICAL.has(x) || PATH_HORIZONTAL.has(y);
          if (!isPath || WATER.has(`${x},${y}`)) continue;
          const n = hash(x, y);
          ctx.fillStyle = ['#9a7554', '#8f6c4d', '#a07b59'][n % 3];
          ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
          ctx.fillStyle = 'rgba(255,235,190,.12)';
          ctx.fillRect(x * TILE + (n % 19) + 2, y * TILE + ((n >> 5) % 19) + 2, 2, 2);
        }
      }
    }

    drawWater(ctx) {
      for (let y = 3; y <= 6; y++) {
        for (let x = 25; x <= 29; x++) {
          const px = x * TILE;
          const py = y * TILE;
          ctx.fillStyle = (x + y) % 2 ? '#2b6ea8' : '#2a68a0';
          ctx.fillRect(px, py, TILE, TILE);
          const wave = (Math.floor(this.anim * 2) + x + y) % 4;
          ctx.fillStyle = 'rgba(180,230,255,.35)';
          ctx.fillRect(px + 4 + wave * 4, py + 9, 8, 2);
          ctx.fillRect(px + 12 - wave * 2, py + 18, 6, 2);
        }
      }
    }

    drawTrees(ctx) {
      TREES.forEach((key) => {
        const [x, y] = key.split(',').map(Number);
        const px = x * TILE + 4;
        const py = y * TILE + 2;
        ctx.fillStyle = 'rgba(0,0,0,.18)';
        ctx.fillRect(px + 3, py + 19, 16, 4);
        ctx.fillStyle = '#6b4a30';
        ctx.fillRect(px + 10, py + 14, 5, 8);
        ctx.fillStyle = '#1f5b40';
        ctx.fillRect(px + 6, py + 4, 14, 13);
        ctx.fillStyle = '#2b7a52';
        ctx.fillRect(px + 3, py + 7, 20, 9);
        ctx.fillStyle = '#399668';
        ctx.fillRect(px + 7, py + 3, 11, 6);
        ctx.fillStyle = 'rgba(190,255,210,.25)';
        ctx.fillRect(px + 9, py + 4, 5, 2);
      });
    }

    drawHouses(ctx) {
      if (!this.city) return;
      this.city.residents.forEach((resident) => {
        const plot = this.city.plots[resident.plot];
        if (!plot) return;
        const px = plot.x * TILE;
        const py = plot.y * TILE;
        const isOwn = resident.id === this.self.id;
        const level = resident.level || 1;

        ctx.fillStyle = 'rgba(0,0,0,.25)';
        ctx.fillRect(px + 3, py + 43, 46, 6);

        if (isOwn) {
          ctx.fillStyle = 'rgba(255,204,102,.28)';
          ctx.fillRect(px - 3, py - 3, 56, 56);
        }

        // Стены
        ctx.fillStyle = ['#b8895a', '#c99a67', '#d8b07c', '#e8c894'][Math.min(3, level - 1)];
        ctx.fillRect(px + 6, py + 20, 38, 26);
        ctx.fillStyle = 'rgba(0,0,0,.13)';
        ctx.fillRect(px + 6, py + 42, 38, 4);

        // Крыша
        ctx.fillStyle = ['#8f4a3f', '#a4503f', '#b9543c', '#c95e40'][Math.min(3, level - 1)];
        ctx.fillRect(px + 3, py + 14, 44, 8);
        ctx.fillRect(px + 8, py + 9, 34, 6);
        if (level >= 3) ctx.fillRect(px + 14, py + 4, 22, 6);

        // Труба / башенка
        if (level >= 2) {
          ctx.fillStyle = '#6f4234';
          ctx.fillRect(px + 34, py + 2, 7, 12);
          ctx.fillStyle = '#8f5a46';
          ctx.fillRect(px + 33, py + 1, 9, 3);
          if (level === 4) {
            ctx.fillStyle = '#ffd166';
            ctx.fillRect(px + 36, py + 1, 3, 2);
          }
        }

        // Окна и дверь
        ctx.fillStyle = '#ffe6a3';
        ctx.fillRect(px + 11, py + 25, 8, 8);
        ctx.fillRect(px + 31, py + 25, 8, 8);
        if (level >= 3) ctx.fillRect(px + 20, py + 16, 6, 5);
        ctx.fillStyle = '#6b4a30';
        ctx.fillRect(px + 12, py + 26, 1, 6);
        ctx.fillRect(px + 32, py + 26, 1, 6);

        ctx.fillStyle = '#5a3b28';
        ctx.fillRect(px + 21, py + 34, 9, 12);
        ctx.fillStyle = '#ffcc66';
        ctx.fillRect(px + 27, py + 40, 2, 2);

        if (level >= 4) {
          ctx.fillStyle = '#7ee29a';
          ctx.fillRect(px + 2, py + 40, 4, 6);
          ctx.fillRect(px + 44, py + 40, 4, 6);
        }

        if (isOwn) {
          ctx.fillStyle = '#ffcc66';
          ctx.font = 'bold 9px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('▼ ВАШ ДОМ', px + 25, py - 7);
          ctx.textAlign = 'left';
        }
      });
    }

    drawSecrets(ctx) {
      if (!this.city) return;
      this.city.secrets.forEach((s) => {
        const cx = s.x * TILE + TILE / 2;
        const cy = s.y * TILE + TILE / 2;
        if (s.claimed) {
          ctx.fillStyle = 'rgba(255,146,179,.55)';
          ctx.fillRect(cx - 1, cy - 4, 2, 8);
          ctx.fillRect(cx - 4, cy - 1, 8, 2);
          ctx.fillStyle = 'rgba(255,146,179,.25)';
          ctx.fillRect(cx - 7, cy - 7, 14, 14);
          return;
        }
        const pulse = 0.55 + 0.45 * Math.sin(this.anim * 3 + s.x);
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = '#ff92b3';
        ctx.fillRect(cx - 2, cy - 6, 4, 12);
        ctx.fillRect(cx - 6, cy - 2, 12, 4);
        ctx.fillStyle = '#fff0f6';
        ctx.fillRect(cx - 1, cy - 3, 2, 6);
        ctx.fillRect(cx - 3, cy - 1, 6, 2);
        ctx.restore();
      });
    }

    drawActors(ctx) {
      if (!this.self) return;
      const colors = ['#7ec8ff', '#ffcc66', '#ff92b3', '#7ee29a', '#c9a2ff'];
      const shirt = colors[hash(this.self.id.charCodeAt(0) || 1, 3) % colors.length];

      // Питомцы идут по следу хозяина
      (this.self.pets || []).forEach((pet, i) => {
        const trailIndex = Math.min(i * 3 + 2, this.trail.length - 1);
        const tile = this.trail[trailIndex] || [this.self.x, this.self.y];
        const bob = Math.round(Math.sin(this.anim * 5 + i) * 1);
        const px = tile[0] * TILE + 5;
        const py = tile[1] * TILE + 7 + bob;
        ctx.fillStyle = 'rgba(0,0,0,.22)';
        ctx.fillRect(px + 3, py + 16, 12, 3);
        drawPattern(ctx, SPRITES[pet.type] || SPRITES.cat, PET_COLORS[pet.type] || PET_COLORS.cat, px, py, 2);
      });

      // Игрок
      const bob = Math.round(Math.sin(this.anim * 5) * 1);
      const px = Math.round(this.pos.x) - 8;
      const py = Math.round(this.pos.y) - 10 + bob;
      ctx.fillStyle = 'rgba(0,0,0,.25)';
      ctx.fillRect(px + 2, py + 17, 13, 3);
      drawPattern(ctx, SPRITES.player, { 0: '#3b3a5c', 1: '#f0c39a', 2: '#2d3444' }, px, py, 2);
      ctx.fillStyle = shirt;
      ctx.fillRect(px + 2, py + 10, 12, 4);

      // Имя
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      const name = (this.self.name || 'Житель').slice(0, 14);
      const width = ctx.measureText(name).width + 10;
      ctx.fillStyle = 'rgba(11,17,30,.82)';
      ctx.fillRect(this.pos.x - width / 2, py - 12, width, 12);
      ctx.fillStyle = '#e9efff';
      ctx.fillText(name, this.pos.x, py - 3);
      ctx.textAlign = 'left';
    }
  }

  window.PixelGame = PixelGame;
})();
