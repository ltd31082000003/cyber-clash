// Arcade HUD & Match Overlay Rendering
import { CANVAS_WIDTH, CANVAS_HEIGHT, MATCH, FIGHTER_IDS } from './config.js';

export class UIRenderer {
  constructor() {
    this.bannerText = null;
    this.bannerSubtext = null;
    this.bannerColor = '#ffe600';
    this.bannerAlpha = 0;
  }

  showBanner(text, subtext = null, color = '#ffe600') {
    this.bannerText = text;
    this.bannerSubtext = subtext;
    this.bannerColor = color;
    this.bannerAlpha = 1.0;
  }

  update(dt = 1) {
    if (this.bannerAlpha > 0) {
      this.bannerAlpha = Math.max(0, this.bannerAlpha - 0.015 * dt);
    }
  }

  render(ctx, f1, f2, roundTimer, roundNum) {
    ctx.save();

    // 1. TOP COMBAT BAR CONTAINER
    // P1 Health Bar (Left to Right)
    this.renderHealthBar(ctx, 60, 36, 440, 26, f1, true);

    // P2 Health Bar (Right to Left)
    this.renderHealthBar(ctx, CANVAS_WIDTH - 500, 36, 440, 26, f2, false);

    // Match Timer (Center)
    this.renderTimer(ctx, CANVAS_WIDTH / 2, 50, roundTimer);

    // Round Win Markers
    this.renderRoundMarkers(ctx, 420, 72, f1.roundsWon, '#ff2a55');
    this.renderRoundMarkers(ctx, CANVAS_WIDTH - 420, 72, f2.roundsWon, '#00d2ff', true);

    // Fighter Name Tags & Titles
    this.renderFighterTag(ctx, 60, 28, f1.profile.name, f1.profile.title, '#ff2a55', true);
    this.renderFighterTag(ctx, CANVAS_WIDTH - 60, 28, f2.profile.name, f2.profile.title, '#00d2ff', false);

    // 2. BOTTOM EX SUPER METERS
    this.renderSuperMeter(ctx, 60, CANVAS_HEIGHT - 38, 280, 16, f1, '#ff2a55', '#ffe600', true);
    this.renderSuperMeter(ctx, CANVAS_WIDTH - 340, CANVAS_HEIGHT - 38, 280, 16, f2, '#00d2ff', '#38bdf8', false);

    // 3. ANNOUNCEMENT BANNER (ROUND / FIGHT / KO)
    if (this.bannerAlpha > 0 && this.bannerText) {
      ctx.save();
      ctx.globalAlpha = Math.min(1.0, this.bannerAlpha);

      // Dark ribbon background
      ctx.fillStyle = 'rgba(5, 7, 18, 0.82)';
      ctx.fillRect(0, CANVAS_HEIGHT / 2 - 80, CANVAS_WIDTH, 140);

      // Glowing border lines
      ctx.strokeStyle = this.bannerColor;
      ctx.lineWidth = 3;
      ctx.shadowColor = this.bannerColor;
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.moveTo(0, CANVAS_HEIGHT / 2 - 80); ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT / 2 - 80);
      ctx.moveTo(0, CANVAS_HEIGHT / 2 + 60); ctx.lineTo(CANVAS_WIDTH, CANVAS_HEIGHT / 2 + 60);
      ctx.stroke();

      // Primary Banner Text
      ctx.font = 'italic 900 68px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = this.bannerColor;
      ctx.shadowBlur = 24;
      ctx.fillText(this.bannerText, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 10);

      // Subtext
      if (this.bannerSubtext) {
        ctx.font = 'bold 22px sans-serif';
        ctx.fillStyle = this.bannerColor;
        ctx.shadowBlur = 10;
        ctx.fillText(this.bannerSubtext, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 45);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  renderHealthBar(ctx, x, y, width, height, fighter, isP1) {
    ctx.save();

    const maxHp = MATCH.START_HEALTH;
    const currentHpRatio = Math.max(0, fighter.health / maxHp);
    const displayedHpRatio = Math.max(0, fighter.displayedHealth / maxHp);

    // Angled bracket frame
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (isP1) {
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + width, y);
      ctx.lineTo(x + width - 14, y + height);
      ctx.lineTo(x - 5, y + height);
    } else {
      ctx.moveTo(x, y);
      ctx.lineTo(x + width + 5, y);
      ctx.lineTo(x + width + 5, y + height);
      ctx.lineTo(x + 14, y + height);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Damage Lag Bar (Yellow-Orange trailing bar)
    ctx.save();
    ctx.fillStyle = '#f59e0b';
    const lagW = width * displayedHpRatio;
    if (isP1) {
      ctx.fillRect(x, y + 2, lagW, height - 4);
    } else {
      ctx.fillRect(x + width - lagW, y + 2, lagW, height - 4);
    }
    ctx.restore();

    // Primary Health Bar
    ctx.save();
    const hpGrad = ctx.createLinearGradient(x, y, x + width, y);
    if (isP1) {
      hpGrad.addColorStop(0, '#ff2a55');
      hpGrad.addColorStop(1, '#ff6b8b');
    } else {
      hpGrad.addColorStop(0, '#00d2ff');
      hpGrad.addColorStop(1, '#38bdf8');
    }
    ctx.fillStyle = hpGrad;

    const hpW = width * currentHpRatio;
    if (isP1) {
      ctx.fillRect(x, y + 2, hpW, height - 4);
    } else {
      ctx.fillRect(x + width - hpW, y + 2, hpW, height - 4);
    }
    ctx.restore();

    ctx.restore();
  }

  renderTimer(ctx, centerX, centerY, time) {
    ctx.save();
    // Hexagonal Timer Shield
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.shadowColor = '#00d2ff';
    ctx.shadowBlur = 10;

    ctx.beginPath();
    ctx.arc(centerX, centerY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Numeric time
    ctx.font = 'bold 36px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = time <= 10 ? '#ef4444' : '#ffffff';
    ctx.shadowColor = time <= 10 ? '#ef4444' : '#38bdf8';
    ctx.shadowBlur = 8;
    ctx.fillText(Math.ceil(time).toString().padStart(2, '0'), centerX, centerY);
    ctx.restore();
  }

  renderRoundMarkers(ctx, x, y, roundsWon, color, isP2 = false) {
    ctx.save();
    const spacing = 18;
    for (let i = 0; i < 2; i++) {
      const rx = isP2 ? x + i * spacing : x - i * spacing;
      ctx.beginPath();
      ctx.arc(rx, y, 6, 0, Math.PI * 2);
      if (i < roundsWon) {
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  renderFighterTag(ctx, x, y, name, title, color, isP1) {
    ctx.save();
    ctx.font = 'italic 900 20px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = isP1 ? 'left' : 'right';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.fillText(name, x, y);

    ctx.font = 'bold 11px sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(title, x, y + 16);
    ctx.restore();
  }

  renderSuperMeter(ctx, x, y, width, height, fighter, primaryColor, accentColor, isP1) {
    ctx.save();
    const ratio = Math.min(1.0, fighter.superMeter / 100);

    // Frame
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, width, height);
    ctx.strokeRect(x, y, width, height);

    // Fill
    const fillW = width * ratio;
    const meterGrad = ctx.createLinearGradient(x, y, x + width, y);
    meterGrad.addColorStop(0, primaryColor);
    meterGrad.addColorStop(1, accentColor);
    ctx.fillStyle = meterGrad;

    if (isP1) {
      ctx.fillRect(x + 2, y + 2, fillW - 4, height - 4);
    } else {
      ctx.fillRect(x + width - fillW + 2, y + 2, fillW - 4, height - 4);
    }

    // EX / MAX text
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = isP1 ? 'left' : 'right';
    ctx.fillStyle = ratio >= 1.0 ? '#ffe600' : '#94a3b8';
    ctx.shadowColor = ratio >= 1.0 ? '#ffe600' : 'transparent';
    ctx.shadowBlur = 8;
    const label = ratio >= 1.0 ? '★ SUPER READY (MAX)' : `EX GAUGE ${Math.floor(fighter.superMeter)}%`;
    ctx.fillText(label, isP1 ? x : x + width, y - 6);

    ctx.restore();
  }
}
