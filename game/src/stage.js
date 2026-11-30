// Stage rendering: Neo-Tokyo Cyberpunk Rooftop Arena with atmospheric separation behind fighters
import { CANVAS_WIDTH, CANVAS_HEIGHT, GROUND_Y } from './config.js';

export class CyberpunkStage {
  constructor(rng) {
    this.rng = rng;
    this.time = 0;
    this.rainDrops = [];
    this.initRain();
  }

  initRain() {
    this.rainDrops = [];
    for (let i = 0; i < 85; i++) {
      this.rainDrops.push({
        x: this.rng.range(0, CANVAS_WIDTH),
        y: this.rng.range(0, CANVAS_HEIGHT),
        len: this.rng.range(12, 26),
        speed: this.rng.range(16, 24),
        alpha: this.rng.range(0.12, 0.32),
      });
    }
  }

  update(dt = 1) {
    this.time += dt * 0.03;
    for (const drop of this.rainDrops) {
      drop.y += drop.speed * dt;
      drop.x -= drop.speed * 0.25 * dt;
      if (drop.y > CANVAS_HEIGHT) {
        drop.y = -20;
        drop.x = this.rng.range(0, CANVAS_WIDTH + 100);
      }
    }
  }

  render(ctx) {
    // 1. Deep Cyberpunk Night Sky + Atmospheric Horizon Backlight (helps sprites pop!)
    const skyGrad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    skyGrad.addColorStop(0, '#040611');
    skyGrad.addColorStop(0.52, '#0c1433');
    skyGrad.addColorStop(0.84, '#1b1d4a');
    skyGrad.addColorStop(1, '#262359');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, GROUND_Y);

    // Subtle atmospheric radial rim glow behind center arena (y=360..580)
    const rimGrad = ctx.createRadialGradient(CANVAS_WIDTH * 0.5, GROUND_Y - 70, 40, CANVAS_WIDTH * 0.5, GROUND_Y - 70, 560);
    rimGrad.addColorStop(0, 'rgba(99, 102, 241, 0.22)');
    rimGrad.addColorStop(0.6, 'rgba(56, 189, 248, 0.08)');
    rimGrad.addColorStop(1, 'rgba(5, 7, 20, 0)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(0, 140, CANVAS_WIDTH, GROUND_Y - 140);

    // 2. Distant Skyline Silhouette (dimmed so foreground fighters read crisply)
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 28, 0.85)';
    const bldCount1 = 14;
    const bldWidth1 = CANVAS_WIDTH / bldCount1;
    for (let i = 0; i < bldCount1; i++) {
      const h = 250 + Math.sin(i * 1.7) * 70 + (i % 3) * 40;
      const bx = i * bldWidth1;
      const by = GROUND_Y - h;
      ctx.fillRect(bx, by, bldWidth1 + 2, h + 10);

      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 42, 85, 0.35)' : 'rgba(0, 210, 255, 0.35)';
      ctx.beginPath();
      ctx.arc(bx + bldWidth1 / 2, by + 4, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(8, 12, 28, 0.85)';
    }
    ctx.restore();

    // 3. Midground Skyscrapers (subdued contrast + high-placed muted neon signs)
    ctx.save();
    const bldCount2 = 9;
    const bldWidth2 = CANVAS_WIDTH / bldCount2;
    for (let i = 0; i < bldCount2; i++) {
      const h = 210 + Math.cos(i * 2.1) * 65 + (i % 2) * 55;
      const bx = i * bldWidth2 + 10;
      const by = GROUND_Y - h;

      const bGrad = ctx.createLinearGradient(bx, by, bx, GROUND_Y);
      bGrad.addColorStop(0, 'rgba(15, 23, 52, 0.72)');
      bGrad.addColorStop(1, 'rgba(13, 18, 42, 0.55)');
      ctx.fillStyle = bGrad;
      ctx.fillRect(bx, by, bldWidth2 - 15, h);

      ctx.fillStyle = 'rgba(147, 197, 253, 0.09)';
      for (let wy = by + 22; wy < GROUND_Y - 120; wy += 24) {
        for (let wx = bx + 10; wx < bx + bldWidth2 - 28; wx += 18) {
          if (Math.sin(wx * 11 + wy * 13) > 0.15) {
            ctx.fillRect(wx, wy, 7, 10);
          }
        }
      }

      // Placed near skyscraper tops & dimmed to 45% alpha so they never compete with sprites
      if (i === 0) {
        this.renderNeonBillboard(ctx, bx + 18, by + 18, '決戦', '#ff2a55', '#fda4af');
      } else if (i === 4) {
        this.renderNeonBillboard(ctx, bx + 26, by + 16, '雷神', '#00d2ff', '#7dd3fc');
      } else if (i === 8) {
        this.renderNeonBillboard(ctx, bx + 18, by + 18, '電脳', '#a855f7', '#e9d5ff');
      }
    }
    ctx.restore();

    // 4. Industrial Rooftop Arena Platform
    ctx.save();
    const platGrad = ctx.createLinearGradient(0, GROUND_Y, 0, CANVAS_HEIGHT);
    platGrad.addColorStop(0, '#1e2542');
    platGrad.addColorStop(0.12, '#10162b');
    platGrad.addColorStop(0.45, '#090d1a');
    platGrad.addColorStop(1, '#04050b');
    ctx.fillStyle = platGrad;
    ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_Y);

    // High-Tech Neon Strip Floor Horizon
    const neonLine = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, 0);
    neonLine.addColorStop(0, '#ff2a55');
    neonLine.addColorStop(0.5, '#a855f7');
    neonLine.addColorStop(1, '#00d2ff');
    ctx.strokeStyle = neonLine;
    ctx.lineWidth = 4;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(CANVAS_WIDTH, GROUND_Y);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Perspective Deck Grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x < CANVAS_WIDTH; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x + (x - CANVAS_WIDTH * 0.5) * 0.16, CANVAS_HEIGHT);
      ctx.stroke();
    }
    for (let y = GROUND_Y + 24; y < CANVAS_HEIGHT; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }

    // Wet Ground Neon Reflections
    const puddleGrad1 = ctx.createRadialGradient(380, GROUND_Y + 42, 10, 380, GROUND_Y + 42, 230);
    puddleGrad1.addColorStop(0, 'rgba(255, 42, 85, 0.18)');
    puddleGrad1.addColorStop(1, 'rgba(255, 42, 85, 0)');
    ctx.fillStyle = puddleGrad1;
    ctx.beginPath();
    ctx.ellipse(380, GROUND_Y + 42, 230, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    const puddleGrad2 = ctx.createRadialGradient(900, GROUND_Y + 42, 10, 900, GROUND_Y + 42, 230);
    puddleGrad2.addColorStop(0, 'rgba(0, 210, 255, 0.18)');
    puddleGrad2.addColorStop(1, 'rgba(0, 210, 255, 0)');
    ctx.fillStyle = puddleGrad2;
    ctx.beginPath();
    ctx.ellipse(900, GROUND_Y + 42, 230, 32, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // 5. Subtle Cyberpunk Rain
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.24)';
    ctx.lineWidth = 1.1;
    for (const drop of this.rainDrops) {
      ctx.beginPath();
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - drop.len * 0.25, drop.y + drop.len);
      ctx.stroke();
    }
    ctx.restore();
  }

  renderNeonBillboard(ctx, x, y, text, primaryColor, secondaryColor) {
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = 'rgba(8, 12, 26, 0.85)';
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = primaryColor;
    ctx.shadowBlur = 6;
    ctx.fillRect(x - 6, y - 6, 56, 62);
    ctx.strokeRect(x - 6, y - 6, 56, 62);

    ctx.fillStyle = secondaryColor;
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowBlur = 8;

    const chars = text.split('');
    chars.forEach((c, idx) => {
      ctx.fillText(c, x + 22, y + 18 + idx * 21);
    });
    ctx.restore();
  }
}
