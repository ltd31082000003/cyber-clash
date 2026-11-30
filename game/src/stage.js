// Stage rendering: Neo-Tokyo Cyberpunk Rooftop Arena with Parallax & Rain
import { CANVAS_WIDTH, CANVAS_HEIGHT, GROUND_Y } from './config.js';

export class CyberpunkStage {
  constructor(rng) {
    this.rng = rng;
    this.time = 0;
    this.rainDrops = [];
    this.initRain();
    this.billboardFlicker = 0;
  }

  initRain() {
    this.rainDrops = [];
    for (let i = 0; i < 90; i++) {
      this.rainDrops.push({
        x: this.rng.range(0, CANVAS_WIDTH),
        y: this.rng.range(0, CANVAS_HEIGHT),
        len: this.rng.range(12, 28),
        speed: this.rng.range(16, 24),
        alpha: this.rng.range(0.15, 0.45),
      });
    }
  }

  update(dt = 1) {
    this.time += dt * 0.03;
    // Update rain
    for (const drop of this.rainDrops) {
      drop.y += drop.speed * dt;
      drop.x -= drop.speed * 0.25 * dt; // Wind angle
      if (drop.y > CANVAS_HEIGHT) {
        drop.y = -20;
        drop.x = this.rng.range(0, CANVAS_WIDTH + 100);
      }
    }
  }

  render(ctx) {
    // 1. Dark Cyberpunk Sky Gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    skyGrad.addColorStop(0, '#050714');
    skyGrad.addColorStop(0.5, '#0b112c');
    skyGrad.addColorStop(0.85, '#1e1035');
    skyGrad.addColorStop(1, '#080511');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // 2. Distant Cyberpunk Skyline (Layer 1 - deep background silhouette)
    ctx.save();
    ctx.fillStyle = '#0a0d20';
    const bldCount1 = 14;
    const bldWidth1 = CANVAS_WIDTH / bldCount1;
    for (let i = 0; i < bldCount1; i++) {
      const h = 260 + Math.sin(i * 1.7) * 80 + (i % 3) * 45;
      const bx = i * bldWidth1;
      const by = GROUND_Y - h;
      ctx.fillRect(bx, by, bldWidth1 + 2, h + 100);

      // Distant building beacon lights
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 42, 85, 0.5)' : 'rgba(0, 210, 255, 0.5)';
      ctx.beginPath();
      ctx.arc(bx + bldWidth1 / 2, by + 4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0a0d20';
    }
    ctx.restore();

    // 3. Midground Skyscrapers with Neon Holograms & Windows
    ctx.save();
    const bldCount2 = 9;
    const bldWidth2 = CANVAS_WIDTH / bldCount2;
    for (let i = 0; i < bldCount2; i++) {
      const h = 200 + Math.cos(i * 2.1) * 70 + (i % 2) * 60;
      const bx = i * bldWidth2 + 10;
      const by = GROUND_Y - h;

      // Building gradient
      const bGrad = ctx.createLinearGradient(bx, by, bx, GROUND_Y);
      bGrad.addColorStop(0, '#101736');
      bGrad.addColorStop(1, '#090d1f');
      ctx.fillStyle = bGrad;
      ctx.fillRect(bx, by, bldWidth2 - 15, h);

      // Window grid lights
      ctx.fillStyle = 'rgba(147, 197, 253, 0.15)';
      for (let wy = by + 20; wy < GROUND_Y - 40; wy += 22) {
        for (let wx = bx + 8; wx < bx + bldWidth2 - 25; wx += 16) {
          if ((Math.sin(wx * 11 + wy * 13) > 0.1)) {
            ctx.fillRect(wx, wy, 8, 12);
          }
        }
      }

      // Neon Japanese Cyber Kanji Billboards (Shifted off dead-center so sprites stand out crisply)
      if (i === 1) {
        this.renderNeonBillboard(ctx, bx + 15, by + 30, '決戦', '#ff2a55', '#ffe600');
      } else if (i === 3) {
        this.renderNeonBillboard(ctx, bx + 20, by + 45, '雷神', '#00d2ff', '#38bdf8');
      } else if (i === 7) {
        this.renderNeonBillboard(ctx, bx + 15, by + 25, '電脳', '#a855f7', '#ec4899');
      }
    }
    ctx.restore();

    // 4. Industrial Rooftop Arena Platform (Foreground Stage)
    ctx.save();
    // Platform Base
    const platGrad = ctx.createLinearGradient(0, GROUND_Y, 0, CANVAS_HEIGHT);
    platGrad.addColorStop(0, '#1a1f36');
    platGrad.addColorStop(0.08, '#0f1424');
    platGrad.addColorStop(0.3, '#090c17');
    platGrad.addColorStop(1, '#04050a');
    ctx.fillStyle = platGrad;
    ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_Y);

    // High-Tech Neon Strip Floor Border
    const neonLine = ctx.createLinearGradient(0, 0, CANVAS_WIDTH, 0);
    neonLine.addColorStop(0, '#ff2a55');
    neonLine.addColorStop(0.5, '#9333ea');
    neonLine.addColorStop(1, '#00d2ff');
    ctx.strokeStyle = neonLine;
    ctx.lineWidth = 4;
    ctx.shadowColor = '#00d2ff';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    ctx.lineTo(CANVAS_WIDTH, GROUND_Y);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Metal Grate Grid Lines & Reflections
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x < CANVAS_WIDTH; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x - 60, CANVAS_HEIGHT);
      ctx.stroke();
    }
    for (let y = GROUND_Y + 25; y < CANVAS_HEIGHT; y += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_WIDTH, y);
      ctx.stroke();
    }

    // Wet Ground Neon Reflections
    const puddleGrad1 = ctx.createRadialGradient(380, GROUND_Y + 45, 10, 380, GROUND_Y + 45, 220);
    puddleGrad1.addColorStop(0, 'rgba(255, 42, 85, 0.22)');
    puddleGrad1.addColorStop(1, 'rgba(255, 42, 85, 0)');
    ctx.fillStyle = puddleGrad1;
    ctx.beginPath();
    ctx.ellipse(380, GROUND_Y + 45, 220, 35, 0, 0, Math.PI * 2);
    ctx.fill();

    const puddleGrad2 = ctx.createRadialGradient(900, GROUND_Y + 45, 10, 900, GROUND_Y + 45, 220);
    puddleGrad2.addColorStop(0, 'rgba(0, 210, 255, 0.22)');
    puddleGrad2.addColorStop(1, 'rgba(0, 210, 255, 0)');
    ctx.fillStyle = puddleGrad2;
    ctx.beginPath();
    ctx.ellipse(900, GROUND_Y + 45, 220, 35, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // 5. Ambient Cyberpunk Rain
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.35)';
    ctx.lineWidth = 1.2;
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
    // Billboard backing frame
    ctx.fillStyle = 'rgba(10, 14, 30, 0.85)';
    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 2;
    ctx.shadowColor = primaryColor;
    ctx.shadowBlur = 8;
    ctx.fillRect(x - 8, y - 8, 70, 75);
    ctx.strokeRect(x - 8, y - 8, 70, 75);

    // Glowing Text
    ctx.fillStyle = secondaryColor;
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = primaryColor;
    ctx.shadowBlur = 14;

    const chars = text.split('');
    chars.forEach((c, idx) => {
      ctx.fillText(c, x + 27, y + 24 + idx * 24);
    });
    ctx.restore();
  }
}
