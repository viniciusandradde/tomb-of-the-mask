/* Poder colossal: recarga só durante a partida, mantida entre fases da sessão. */
(function (root) {
  'use strict';
  const G = root.Game.prototype, F = root.PixelFont;
  const recharge = 20, reach = 6, duration = 1.25;

  G.updateColossal = function (dt) {
    this.colossalCharge = Math.min(recharge, (this.colossalCharge || 0) + dt);
    if (this.wave) {
      this.wave.time += dt;
      if (this.wave.time >= duration) this.wave = null;
    }
  };

  G.useColossal = function () {
    if (this.state !== 'play' || this.player.dead || !(this.colossalCharge >= recharge)) return;
    this.colossalCharge = 0;
    const p = this.player, theme = this.shieldTheme();
    const near = entity => Math.hypot(entity.x - p.x, entity.y - p.y) <= reach;
    this.wave = { x: p.x, y: p.y, theme, time: 0 };
    this.shots = this.shots.filter(shot => !near(shot));
    for (const animal of this.bats) {
      if (!near(animal)) continue;
      animal.element = { theme, left: 3, speed: 0 };
      this.burst(animal.x, animal.y, 10, theme.light, 2);
    }
    p.invul = Math.max(p.invul, 2);
    this.burst(p.x, p.y, 48, theme.color, 7);
    this.burst(p.x, p.y, 22, '#ffdc80', 4);
    this.audio.colossal();
    if (this.save.shake) this.shake = Math.max(this.shake, 0.22);
    this.toastMsg('PODER COLOSSAL!');
  };

  G.drawColossalWave = function (ox, oy) {
    const ctx = this.ctx, wave = this.wave, s = this.tile;
    const progress = wave.time / duration;
    ctx.save();
    ctx.translate(ox + wave.x * s, oy + wave.y * s);
    for (let ring = 0; ring < 3; ring++) {
      const t = (progress - ring * 0.12) / (1 - ring * 0.12);
      if (t <= 0) continue;
      const radius = s * reach * (1 - (1 - t) ** 2);
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = [wave.theme.color, '#ffe6a2', wave.theme.light][ring];
      ctx.lineWidth = s * (0.05 + (1 - t) * 0.1);
      ctx.beginPath(); ctx.arc(0, 0, radius, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6 + ring * 0.17 + t * 0.25;
        const x = Math.cos(a), y = Math.sin(a);
        ctx.beginPath(); ctx.moveTo(x * radius, y * radius);
        ctx.lineTo(x * (radius + s * 0.4), y * (radius + s * 0.4)); ctx.stroke();
      }
    }
    ctx.restore();
  };

  G.drawColossalButton = function () {
    if (this.state !== 'play') return;
    const ctx = this.ctx, u = this.ui, small = Math.max(1, u - 1);
    const titleSize = Math.min(3, u);
    const w = 48 * titleSize + 16, h = Math.max(44, 8 * (titleSize + small) + 19);
    const x = this.W - w - 8, y = this.H - h - 8;
    const charge = this.colossalCharge || 0, ready = charge >= recharge;
    const color = ready ? '#ffdb6d' : '#aa9ed1';
    ctx.fillStyle = '#171127'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    F.text(ctx, 'COLOSSAL', x + w / 2, y + 5, titleSize, '#ffffff', 'center');
    F.text(ctx, ready ? 'ATIVAR' : Math.ceil(recharge - charge) + ' S', x + w / 2, y + 8 + 7 * titleSize, small, color, 'center');
    ctx.fillStyle = '#494059'; ctx.fillRect(x + 6, y + h - 8, w - 12, 4);
    ctx.fillStyle = color; ctx.fillRect(x + 6, y + h - 8, (w - 12) * charge / recharge, 4);
    if (!this.buttons.some(b => b.id === 'colossal')) this.buttons.push({ id: 'colossal', x, y, w, h, fn: () => this.useColossal() });
  };
})(window);
