/**
 * Arcade HUD & Announcement UI Renderer for CyberClash:
 * - Procedural character portrait frames + slanted health bars with damage lag trails
 * - Center countdown timer (99) and round win orbs
 * - Bottom 3-segment EX Super gauges cleanly above footer controls
 * - Crisp Combo announcer plaques & full-scale top-third announcement ribbons
 */

export class UIRenderer {
  constructor(options = {}) {
    this.width = options.width ?? 1280;
    this.height = options.height ?? 720;
    this.time = 0;
    this.announcement = null;
    this.comboDisplay = {
      1: { count: 0, damage: 0, timer: 0, pop: 0 },
      2: { count: 0, damage: 0, timer: 0, pop: 0 },
    };
  }

  announce(text, subtext = '', duration = 95, color = '#38bdf8', staticMode = false) {
    this.announcement = {
      text: String(text).toUpperCase(),
      subtext: subtext ? String(subtext).toUpperCase() : '',
      color,
      timer: staticMode ? 1e9 : duration,
      maxDuration: Math.max(1, duration),
      staticMode,
    };
  }

  showBanner(text, subtext = '', color = '#fde047', staticMode = false) {
    this.announce(text, subtext, 110, color, staticMode);
  }

  clearAnnouncement() {
    this.announcement = null;
  }

  getComboTitle(hits) {
    if (hits >= 5) return `${hits} HITS - OVERDRIVE!`;
    if (hits === 4) return '4 HITS - SAVAGE!';
    if (hits === 3) return '3 HITS - BRUTAL!';
    if (hits === 2) return '2 HITS - CHAIN!';
    return `${hits} HIT`;
  }

  update(dtSec = 1 / 60) {
    this.time += dtSec;
    if (this.announcement && !this.announcement.staticMode) {
      this.announcement.timer -= dtSec * 60;
      if (this.announcement.timer <= 0) {
        this.announcement = null;
      }
    }
    for (const side of [1, 2]) {
      const c = this.comboDisplay[side];
      if (c.pop > 0) c.pop = Math.max(0, c.pop - dtSec * 6);
      if (c.timer > 0) {
        c.timer -= dtSec * 60;
        if (c.timer <= 0) c.count = 0;
      }
    }
  }

  render(ctx, arg1 = {}, arg2 = null, arg3 = null, arg4 = null) {
    let state = {};
    if (arg1 && typeof arg1 === 'object' && ('p1' in arg1 || 'player1' in arg1)) {
      state = arg1;
    } else if (arg1 && typeof arg1 === 'object') {
      state = {
        p1: arg1,
        p2: arg2,
        timer: arg3 ?? 99,
        p1Wins: arg1?.roundsWon ?? 0,
        p2Wins: arg2?.roundsWon ?? 0,
        roundNum: arg4 ?? 1,
      };
    }

    const w = ctx.canvas?.width || this.width;
    const h = ctx.canvas?.height || this.height;
    const p1 = state.p1 ?? state.player1 ?? { name: 'KAI', health: 1000, displayedHealth: 1000, maxHealth: 1000, superMeter: 0, comboCount: 0 };
    const p2 = state.p2 ?? state.player2 ?? { name: 'VOLT', health: 1000, displayedHealth: 1000, maxHealth: 1000, superMeter: 0, comboCount: 0 };
    const timer = state.timer ?? 99;
    const roundsToWin = state.roundsToWin ?? 2;
    const p1Wins = state.p1Wins ?? p1.roundsWon ?? 0;
    const p2Wins = state.p2Wins ?? p2.roundsWon ?? 0;

    this.#syncComboDisplay(1, p1);
    this.#syncComboDisplay(2, p2);

    ctx.save();
    this.#renderTopHUD(ctx, w, p1, p2, timer, roundsToWin, p1Wins, p2Wins);
    this.#renderSuperGauge(ctx, w, h, 1, p1);
    this.#renderSuperGauge(ctx, w, h, 2, p2);
    this.#renderComboPlaque(ctx, w, 1);
    this.#renderComboPlaque(ctx, w, 2);

    const activeBanner = state.announcement
      ? {
          text: String(state.announcement).toUpperCase(),
          subtext: state.subAnnouncement ? String(state.subAnnouncement).toUpperCase() : '',
          color: '#38bdf8',
          progress: 0.5,
          staticMode: true,
        }
      : this.announcement
        ? {
            text: this.announcement.text,
            subtext: this.announcement.subtext,
            color: this.announcement.color || '#38bdf8',
            progress: this.announcement.staticMode
              ? 0.5
              : 1 - this.announcement.timer / this.announcement.maxDuration,
            staticMode: Boolean(this.announcement.staticMode),
          }
        : null;

    if (activeBanner) {
      this.#renderCenterRibbon(ctx, w, h, activeBanner);
    }
    ctx.restore();
  }

  #syncComboDisplay(side, fighter) {
    const slot = this.comboDisplay[side];
    const count = fighter.comboCount ?? 0;
    if (count >= 2) {
      if (count !== slot.count) slot.pop = 1;
      slot.count = count;
      slot.damage = fighter.comboDamage ?? 0;
      slot.timer = 90;
    }
  }

  #renderTopHUD(ctx, w, p1, p2, timer, roundsToWin, p1Wins, p2Wins) {
    const centerX = w * 0.5;
    const barY = 24;
    const barH = 30;
    const centerGap = 54;
    const barW = Math.min(445, w * 0.35);
    const slant = 16;

    this.#renderPortrait(ctx, 1, centerX - centerGap - barW - 62, barY - 2, '#ff2a55');
    this.#renderPortrait(ctx, 2, centerX + centerGap + barW + 14, barY - 2, '#00d2ff');

    this.#renderHealthBar(ctx, {
      side: 1,
      innerX: centerX - centerGap,
      y: barY,
      w: barW,
      h: barH,
      slant,
      fighter: p1,
      accent: '#ff2a55',
      fillStart: '#be123c',
      fillEnd: '#fb7185',
    });

    this.#renderHealthBar(ctx, {
      side: 2,
      innerX: centerX + centerGap,
      y: barY,
      w: barW,
      h: barH,
      slant,
      fighter: p2,
      accent: '#38bdf8',
      fillStart: '#1d4ed8',
      fillEnd: '#22d3ee',
    });

    this.#renderTimer(ctx, centerX, barY + barH * 0.5 + 4, timer);
    this.#renderRoundOrbs(ctx, centerX - centerGap - 18, barY + barH + 18, -1, roundsToWin, p1Wins, '#ff3b5c');
    this.#renderRoundOrbs(ctx, centerX + centerGap + 18, barY + barH + 18, 1, roundsToWin, p2Wins, '#38bdf8');
    this.#renderNameplate(ctx, 1, centerX - centerGap - barW + 8, barY + barH + 8, p1, '#ff2a55');
    this.#renderNameplate(ctx, 2, centerX + centerGap + barW - 8, barY + barH + 8, p2, '#38bdf8');
  }

  #renderPortrait(ctx, side, x, y, accent) {
    const size = 48;
    ctx.save();
    ctx.fillStyle = 'rgba(9, 13, 24, 0.94)';
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, 6);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Stylized cyber visor icon
    const cx = x + size * 0.5;
    const cy = y + size * 0.54;
    if (side === 1) {
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy + 12);
      ctx.lineTo(cx + 14, cy + 12);
      ctx.lineTo(cx + 16, cy - 8);
      ctx.lineTo(cx, cy - 17);
      ctx.lineTo(cx - 16, cy - 8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ff2a55';
      ctx.fillRect(cx - 6, cy - 18, 12, 4);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(cx - 9, cy - 4, 20, 5);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(cx - 15, cy + 12);
      ctx.lineTo(cx + 15, cy + 12);
      ctx.lineTo(cx + 16, cy - 12);
      ctx.lineTo(cx - 16, cy - 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(cx - 11, cy - 6, 18, 4);
      ctx.fillRect(cx - 9, cy + 1, 14, 3);
    }
    ctx.restore();
  }

  #renderHealthBar(ctx, cfg) {
    const { side, innerX, y, w, h, slant, fighter, accent, fillStart, fillEnd } = cfg;
    const dir = side === 1 ? -1 : 1;
    const maxHp = fighter.maxHealth || 1000;
    const hpRatio = Math.max(0, Math.min(1, (fighter.health ?? maxHp) / maxHp));
    const lagRatio = Math.max(hpRatio, Math.min(1, (fighter.displayedHealth ?? fighter.health ?? maxHp) / maxHp));

    const drawSlanted = (ratio, fillStyle) => {
      if (ratio <= 0) return;
      const len = w * ratio;
      ctx.beginPath();
      ctx.moveTo(innerX, y);
      ctx.lineTo(innerX + dir * len, y);
      ctx.lineTo(innerX + dir * (len + slant), y + h);
      ctx.lineTo(innerX + dir * slant, y + h);
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
    };

    drawSlanted(1, 'rgba(9, 13, 24, 0.9)');

    if (lagRatio > hpRatio) {
      drawSlanted(lagRatio, '#facc15');
    }

    const grad = ctx.createLinearGradient(innerX, y, innerX + dir * w, y);
    grad.addColorStop(0, fillEnd);
    grad.addColorStop(1, fillStart);
    drawSlanted(hpRatio, hpRatio < 0.25 && Math.sin(this.time * 16) > 0 ? '#ef4444' : grad);

    if (hpRatio > 0) {
      ctx.save();
      ctx.globalAlpha = 0.26;
      ctx.beginPath();
      ctx.moveTo(innerX, y + 2);
      ctx.lineTo(innerX + dir * (w * hpRatio), y + 2);
      ctx.lineTo(innerX + dir * (w * hpRatio + 4), y + 9);
      ctx.lineTo(innerX + dir * 4, y + 9);
      ctx.closePath();
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(innerX, y);
    ctx.lineTo(innerX + dir * w, y);
    ctx.lineTo(innerX + dir * (w + slant), y + h);
    ctx.lineTo(innerX + dir * slant, y + h);
    ctx.closePath();
    ctx.stroke();
  }

  #renderTimer(ctx, cx, cy, timer) {
    const val = Math.max(0, Math.min(99, Math.ceil(timer)));
    const text = String(val).padStart(2, '0');
    const urgent = val <= 15;

    ctx.save();
    ctx.fillStyle = 'rgba(9, 13, 24, 0.95)';
    ctx.strokeStyle = urgent ? '#ef4444' : '#e2e8f0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 34, cy - 24);
    ctx.lineTo(cx + 34, cy - 24);
    ctx.lineTo(cx + 42, cy);
    ctx.lineTo(cx + 30, cy + 26);
    ctx.lineTo(cx - 30, cy + 26);
    ctx.lineTo(cx - 42, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 30px "Orbitron", "Rajdhani", "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = urgent ? '#ef4444' : '#38bdf8';
    ctx.shadowBlur = urgent ? 14 : 8;
    ctx.fillStyle = urgent ? '#fca5a5' : '#ffffff';
    ctx.fillText(text, cx, cy + 2);
    ctx.restore();
  }

  #renderRoundOrbs(ctx, startX, y, dir, total, wins, glowColor) {
    ctx.save();
    for (let i = 0; i < total; i++) {
      const ox = startX + dir * i * 24;
      const lit = i < wins;
      ctx.beginPath();
      ctx.arc(ox, y, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#fde047' : 'rgba(15, 23, 42, 0.92)';
      if (lit) {
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 12;
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = lit ? '#ffffff' : 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  #renderNameplate(ctx, side, outerX, y, fighter, accent) {
    const name = (fighter.name || (side === 1 ? 'KAI' : 'VOLT')).toUpperCase();
    const title = (fighter.title || (side === 1 ? 'CRIMSON CYBER-RONIN' : 'COBALT THUNDER-BRAWLER')).toUpperCase();

    ctx.save();
    ctx.textAlign = side === 1 ? 'left' : 'right';
    ctx.textBaseline = 'top';
    ctx.font = '900 18px "Orbitron", "Arial Black", sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = accent;
    ctx.shadowBlur = 8;
    ctx.fillText(name, outerX, y);

    ctx.shadowBlur = 0;
    ctx.font = '700 10px "Rajdhani", Arial, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(title, outerX, y + 20);
    ctx.restore();
  }

  #renderSuperGauge(ctx, w, h, side, fighter) {
    const meter = Math.max(0, Math.min(100, fighter.superMeter ?? 0));
    const isMax = meter >= 100;
    const pulse = isMax ? 0.5 + 0.5 * Math.sin(this.time * 10) : 0;

    const totalW = 318;
    const barH = 16;
    const segCount = 3;
    const gap = 6;
    const segW = (totalW - gap * (segCount - 1)) / segCount;
    // Elevated cleanly above the 24px bottom controls footer (y = 666..682)
    const baseY = h - 54;
    const startX = side === 1 ? 46 : w - 46;
    const dir = side === 1 ? 1 : -1;
    const slant = 9;
    const baseColor = side === 1 ? '#ff2a55' : '#22d3ee';

    ctx.save();
    for (let i = 0; i < segCount; i++) {
      const segMin = (i * 100) / segCount;
      const segMax = ((i + 1) * 100) / segCount;
      const segFill = Math.max(0, Math.min(1, (meter - segMin) / (segMax - segMin)));
      const sx = startX + dir * i * (segW + gap);

      const drawSeg = (ratio, fill) => {
        const len = segW * ratio;
        ctx.beginPath();
        ctx.moveTo(sx, baseY);
        ctx.lineTo(sx + dir * len, baseY);
        ctx.lineTo(sx + dir * (len - slant), baseY + barH);
        ctx.lineTo(sx - dir * slant, baseY + barH);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
      };

      drawSeg(1, 'rgba(9, 13, 24, 0.9)');
      if (segFill > 0) {
        if (isMax) {
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 14 + pulse * 8;
        }
        drawSeg(segFill, isMax ? '#fde047' : segFill >= 1 ? '#f8fafc' : baseColor);
        ctx.shadowBlur = 0;
      }

      ctx.strokeStyle = isMax ? '#fde047' : baseColor;
      ctx.lineWidth = isMax ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(sx, baseY);
      ctx.lineTo(sx + dir * segW, baseY);
      ctx.lineTo(sx + dir * (segW - slant), baseY + barH);
      ctx.lineTo(sx - dir * slant, baseY + barH);
      ctx.closePath();
      ctx.stroke();
    }

    const labelX = startX + dir * (totalW + 14);
    ctx.font = '900 13px "Orbitron", "Arial Black", sans-serif';
    ctx.textAlign = side === 1 ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isMax ? '#fde047' : '#e2e8f0';
    if (isMax) {
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 14;
      ctx.fillText('MAX SUPER', labelX, baseY + barH * 0.5);
    } else {
      const stocks = Math.floor(meter / (100 / 3));
      ctx.fillText(`EX ${stocks}`, labelX, baseY + barH * 0.5);
    }
    ctx.restore();
  }

  #renderComboPlaque(ctx, w, side) {
    const slot = this.comboDisplay[side];
    if (slot.count < 2 || slot.timer <= 0) return;

    const fade = Math.min(1, slot.timer / 20);
    const scale = 1 + slot.pop * 0.14;
    const x = side === 1 ? 46 : w - 46;
    const y = 104;
    const accent = side === 1 ? '#ff2a55' : '#38bdf8';
    const label = this.getComboTitle(slot.count);

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    const plaqueW = 290;
    const plaqueH = 52;
    const px = side === 1 ? 0 : -plaqueW;

    ctx.fillStyle = 'rgba(9, 13, 24, 0.92)';
    ctx.strokeStyle = slot.count >= 3 ? '#fde047' : accent;
    ctx.lineWidth = 2.4;
    ctx.shadowColor = slot.count >= 3 ? '#f59e0b' : accent;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(px + 12, 0);
    ctx.lineTo(px + plaqueW, 0);
    ctx.lineTo(px + plaqueW - 12, plaqueH);
    ctx.lineTo(px, plaqueH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.textAlign = side === 1 ? 'left' : 'right';
    const tx = side === 1 ? 18 : -18;
    ctx.font = '900 20px "Orbitron", "Arial Black", sans-serif';
    ctx.fillStyle = slot.count >= 3 ? '#fde047' : '#ffffff';
    ctx.shadowColor = slot.count >= 3 ? '#f59e0b' : accent;
    ctx.shadowBlur = 10;
    ctx.fillText(label, tx, 24);

    ctx.shadowBlur = 0;
    ctx.font = '700 12px "Rajdhani", Arial, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`${slot.damage} TOTAL DMG`, tx, 40);
    ctx.restore();
  }

  #renderCenterRibbon(ctx, w, h, banner) {
    // Positioned cleanly at y ~ 223: below combo plaques (<=156) and above fighters (>=384)
    const cy = h * 0.31;
    const ribbonH = banner.subtext ? 98 : 76;
    const scaleY = banner.staticMode ? 1 : Math.min(1, Math.max(0.72, 0.72 + banner.progress * 3.5));

    ctx.save();
    ctx.translate(0, cy);
    ctx.scale(1, scaleY);

    const grad = ctx.createLinearGradient(0, -ribbonH * 0.5, 0, ribbonH * 0.5);
    grad.addColorStop(0, 'rgba(9, 13, 24, 0.12)');
    grad.addColorStop(0.2, 'rgba(9, 13, 24, 0.92)');
    grad.addColorStop(0.8, 'rgba(9, 13, 24, 0.92)');
    grad.addColorStop(1, 'rgba(9, 13, 24, 0.12)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, -ribbonH * 0.5, w, ribbonH);

    const isKO = banner.text.includes('K.O.') || banner.text.includes('VICTORY');
    const borderColor = banner.color || (isKO ? '#fde047' : '#38bdf8');
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, -ribbonH * 0.5 + 4);
    ctx.lineTo(w, -ribbonH * 0.5 + 4);
    ctx.moveTo(0, ribbonH * 0.5 - 4);
    ctx.lineTo(w, ribbonH * 0.5 - 4);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 48px "Orbitron", "Arial Black", sans-serif';
    ctx.shadowColor = isKO ? '#ef4444' : borderColor;
    ctx.shadowBlur = 22;
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#020617';
    const textY = banner.subtext ? -12 : 0;
    ctx.strokeText(banner.text, w * 0.5, textY);
    ctx.fillStyle = isKO ? '#fde047' : '#ffffff';
    ctx.fillText(banner.text, w * 0.5, textY);

    if (banner.subtext) {
      ctx.shadowBlur = 10;
      ctx.font = '800 18px "Rajdhani", Arial, sans-serif';
      ctx.fillStyle = isKO ? '#ffffff' : '#e2e8f0';
      ctx.fillText(banner.subtext, w * 0.5, 25);
    }

    ctx.restore();
  }
}
