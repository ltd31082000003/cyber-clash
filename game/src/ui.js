/**
 * Arcade HUD & Announcement UI Renderer for CyberClash:
 * - Angled top health bars with golden damage lag trails
 * - Center countdown timer (99) and round win orbs
 * - Fighter nameplates
 * - Bottom 3-segment EX Super gauges with MAX glow
 * - Combo announcer plaques ("3 HITS - BRUTAL", "5 HITS - OVERDRIVE")
 * - Center announcement ribbon ("ROUND 1", "FIGHT", "K.O.", "VICTORY")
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

  announce(text, subtext = '', duration = 90) {
    this.announcement = {
      text: String(text).toUpperCase(),
      subtext: subtext ? String(subtext).toUpperCase() : '',
      timer: duration,
      maxDuration: Math.max(1, duration),
    };
  }

  clearAnnouncement() {
    this.announcement = null;
  }

  /**
   * Formats combo tier label according to CyberClash arcade milestones.
   */
  getComboTitle(hits) {
    if (hits >= 5) return `${hits} HITS - OVERDRIVE`;
    if (hits === 4) return '4 HITS - BRUTAL';
    if (hits === 3) return '3 HITS - BRUTAL';
    if (hits === 2) return '2 HITS - CHAIN';
    return `${hits} HIT`;
  }

  update(dt = 1 / 60) {
    this.time += dt;
    if (this.announcement) {
      this.announcement.timer -= dt * 60;
      if (this.announcement.timer <= 0) {
        this.announcement = null;
      }
    }
    for (const side of [1, 2]) {
      const c = this.comboDisplay[side];
      if (c.pop > 0) c.pop = Math.max(0, c.pop - dt * 6);
      if (c.timer > 0) {
        c.timer -= dt * 60;
        if (c.timer <= 0) c.count = 0;
      }
    }
  }

  /**
   * Renders the complete arcade HUD overlay onto the 2D canvas.
   */
  showBanner(text, subtext = '', color = '#ffe600') {
    this.announce(text, subtext, 120);
  }

  render(ctx, arg1 = {}, arg2 = null, arg3 = null, arg4 = null, arg5 = null) {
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
    const p1Wins = state.p1Wins ?? 0;
    const p2Wins = state.p2Wins ?? 0;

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
          progress: 0.5,
        }
      : this.announcement
        ? {
            text: this.announcement.text,
            subtext: this.announcement.subtext,
            progress: 1 - this.announcement.timer / this.announcement.maxDuration,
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
      slot.timer = 75;
    }
  }

  #renderTopHUD(ctx, w, p1, p2, timer, roundsToWin, p1Wins, p2Wins) {
    const centerX = w * 0.5;
    const barY = 26;
    const barH = 28;
    const centerGap = 54;
    const barW = Math.min(480, w * 0.37);
    const slant = 16;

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
    this.#renderNameplate(ctx, 1, centerX - centerGap - barW, barY + barH + 8, p1, '#ff2a55');
    this.#renderNameplate(ctx, 2, centerX + centerGap + barW, barY + barH + 8, p2, '#38bdf8');
  }

  #renderHealthBar(ctx, cfg) {
    const { side, innerX, y, w, h, slant, fighter, accent, fillStart, fillEnd } = cfg;
    const dir = side === 1 ? -1 : 1; // Bar extends outward from innerX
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

    // Dark recessed frame
    drawSlanted(1, 'rgba(9, 13, 24, 0.88)');

    // Golden damage lag trail
    if (lagRatio > hpRatio) {
      drawSlanted(lagRatio, '#facc15');
    }

    // Active health fill
    const grad = ctx.createLinearGradient(innerX, y, innerX + dir * w, y);
    grad.addColorStop(0, fillEnd);
    grad.addColorStop(1, fillStart);
    drawSlanted(hpRatio, hpRatio < 0.25 && Math.sin(this.time * 16) > 0 ? '#ef4444' : grad);

    // Subtle specular top strip
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.moveTo(innerX, y + 2);
    ctx.lineTo(innerX + dir * (w * hpRatio), y + 2);
    ctx.lineTo(innerX + dir * (w * hpRatio + 4), y + 8);
    ctx.lineTo(innerX + dir * 4, y + 8);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // Metallic border
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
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
    ctx.fillStyle = 'rgba(9, 13, 24, 0.94)';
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
      const ox = startX + dir * i * 22;
      const lit = i < wins;
      ctx.beginPath();
      ctx.arc(ox, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#fde047' : 'rgba(15, 23, 42, 0.9)';
      if (lit) {
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 12;
      }
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = lit ? '#ffffff' : 'rgba(148, 163, 184, 0.5)';
      ctx.lineWidth = 1.5;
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
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(title, outerX, y + 20);
    ctx.restore();
  }

  #renderSuperGauge(ctx, w, h, side, fighter) {
    const meter = Math.max(0, Math.min(100, fighter.superMeter ?? 0));
    const isMax = meter >= 100;
    const pulse = isMax ? 0.5 + 0.5 * Math.sin(this.time * 10) : 0;

    const totalW = 318;
    const barH = 18;
    const segCount = 3;
    const gap = 6;
    const segW = (totalW - gap * (segCount - 1)) / segCount;
    const baseY = h - 42;
    const startX = side === 1 ? 46 : w - 46;
    const dir = side === 1 ? 1 : -1;
    const slant = 10;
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

      drawSeg(1, 'rgba(9, 13, 24, 0.88)');
      if (segFill > 0) {
        if (isMax) {
          ctx.shadowColor = '#fde047';
          ctx.shadowBlur = 14 + pulse * 10;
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

    // EX / MAX badge
    const labelX = startX + dir * (totalW + 14);
    ctx.font = '900 14px "Orbitron", "Arial Black", sans-serif';
    ctx.textAlign = side === 1 ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = isMax ? '#fde047' : '#e2e8f0';
    if (isMax) {
      ctx.shadowColor = '#f59e0b';
      ctx.shadowBlur = 14;
      ctx.fillText('MAX', labelX, baseY + barH * 0.5);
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
    const scale = 1 + slot.pop * 0.16;
    const x = side === 1 ? 54 : w - 54;
    const y = 124;
    const accent = side === 1 ? '#ff2a55' : '#38bdf8';
    const label = this.getComboTitle(slot.count);

    ctx.save();
    ctx.globalAlpha = fade;
    ctx.translate(x, y);
    ctx.scale(scale, scale);

    const plaqueW = 248;
    const plaqueH = 54;
    const px = side === 1 ? 0 : -plaqueW;

    ctx.fillStyle = 'rgba(9, 13, 24, 0.88)';
    ctx.strokeStyle = slot.count >= 5 ? '#fde047' : accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + 10, 0);
    ctx.lineTo(px + plaqueW, 0);
    ctx.lineTo(px + plaqueW - 10, plaqueH);
    ctx.lineTo(px, plaqueH);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = side === 1 ? 'left' : 'right';
    const tx = side === 1 ? 16 : -16;
    ctx.font = '900 18px "Orbitron", "Arial Black", sans-serif';
    ctx.fillStyle = slot.count >= 5 ? '#fde047' : '#ffffff';
    ctx.shadowColor = slot.count >= 5 ? '#f59e0b' : accent;
    ctx.shadowBlur = 10;
    ctx.fillText(label, tx, 24);

    ctx.shadowBlur = 0;
    ctx.font = '700 11px "Rajdhani", Arial, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(`${slot.damage} DMG`, tx, 42);
    ctx.restore();
  }

  #renderCenterRibbon(ctx, w, h, banner) {
    const cy = h * 0.44;
    const ribbonH = banner.subtext ? 104 : 82;
    const entrance = Math.min(1, banner.progress * 5);
    const scaleY = Math.min(1, entrance + 0.15);

    ctx.save();
    ctx.translate(0, cy);
    ctx.scale(1, scaleY);

    const grad = ctx.createLinearGradient(0, -ribbonH * 0.5, 0, ribbonH * 0.5);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.08)');
    grad.addColorStop(0.2, 'rgba(9, 13, 24, 0.92)');
    grad.addColorStop(0.8, 'rgba(9, 13, 24, 0.92)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.08)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, -ribbonH * 0.5, w, ribbonH);

    // Top & bottom neon accent borders
    const isKO = banner.text.includes('K.O.') || banner.text.includes('VICTORY');
    const borderColor = isKO ? '#fde047' : '#38bdf8';
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -ribbonH * 0.5 + 4);
    ctx.lineTo(w, -ribbonH * 0.5 + 4);
    ctx.moveTo(0, ribbonH * 0.5 - 4);
    ctx.lineTo(w, ribbonH * 0.5 - 4);
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 54px "Orbitron", "Arial Black", sans-serif';
    ctx.shadowColor = isKO ? '#ef4444' : '#38bdf8';
    ctx.shadowBlur = 22;
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#020617';
    const textY = banner.subtext ? -10 : 0;
    ctx.strokeText(banner.text, w * 0.5, textY);
    ctx.fillStyle = isKO ? '#fde047' : '#ffffff';
    ctx.fillText(banner.text, w * 0.5, textY);

    if (banner.subtext) {
      ctx.shadowBlur = 8;
      ctx.font = '700 18px "Rajdhani", Arial, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(banner.subtext, w * 0.5, 28);
    }

    ctx.restore();
  }
}
