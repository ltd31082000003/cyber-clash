// Visual Effects System: Sparks, Slash Trails, Lightning, Shields & Screen Shake
import { CANVAS_WIDTH, CANVAS_HEIGHT } from './config.js';

export class EffectsManager {
  constructor(rng) {
    this.rng = rng;
    this.particles = [];
    this.floatingTexts = [];
    this.lightningArcs = [];
    this.slashTrails = [];
    this.trauma = 0; // 0 to 1 for screen shake
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
  }

  // Add screen shake trauma
  addTrauma(amount) {
    this.trauma = Math.min(1.0, this.trauma + amount);
  }

  // Spawn fiery / neon directional hit sparks
  spawnHitSparks(x, y, color = '#ff2a55', count = 18) {
    for (let i = 0; i < count; i++) {
      const angle = this.rng.range(0, Math.PI * 2);
      const speed = this.rng.range(5, 14);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - this.rng.range(1, 4),
        life: 1.0,
        decay: this.rng.range(0.04, 0.08),
        size: this.rng.range(2, 5),
        color,
        type: 'spark',
      });
    }
  }

  // Spawn electric arcs for Volt's gauntlet and thunder attacks
  spawnLightning(x1, y1, x2, y2, color = '#00d2ff', segments = 6) {
    const points = [{ x: x1, y: y1 }];
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const lx = x1 + (x2 - x1) * t + this.rng.range(-18, 18);
      const ly = y1 + (y2 - y1) * t + this.rng.range(-18, 18);
      points.push({ x: lx, y: ly });
    }
    points.push({ x: x2, y: y2 });

    this.lightningArcs.push({
      points,
      color,
      width: this.rng.range(2.5, 4.5),
      life: 1.0,
      decay: 0.12,
    });
  }

  // Spawn curved slash trail for Kai's katana
  spawnSlashTrail(x, y, radius, startAngle, endAngle, color = '#ff2a55') {
    this.slashTrails.push({
      x,
      y,
      radius,
      startAngle,
      endAngle,
      color,
      life: 1.0,
      decay: 0.1,
    });
  }

  // Spawn expanding shockwave ring for heavy and super impacts
  spawnImpactRing(x, y, color = '#ffe600', maxRadius = 70) {
    this.particles.push({
      x,
      y,
      radius: 10,
      maxRadius,
      life: 1.0,
      decay: 0.085,
      color,
      type: 'impactRing',
    });
  }

  // Spawn shield impact rings when blocking
  spawnBlockSparks(x, y) {
    for (let i = 0; i < 10; i++) {
      const angle = this.rng.range(-Math.PI * 0.5, Math.PI * 0.5);
      const speed = this.rng.range(4, 9);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.0,
        decay: 0.06,
        size: this.rng.range(3, 5),
        color: '#38bdf8',
        type: 'spark',
      });
    }

    this.particles.push({
      x,
      y,
      radius: 12,
      maxRadius: 45,
      life: 1.0,
      decay: 0.08,
      color: '#00d2ff',
      type: 'shieldRing',
    });
  }

  // Floating text indicator (e.g., COUNTER!, COMBO 4x)
  spawnText(x, y, text, color = '#ffe600', size = 22) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      size,
      life: 1.0,
      decay: 0.03,
      vy: -1.2,
    });
  }

  update(dt = 1) {
    // Screen shake update
    if (this.trauma > 0) {
      const shakePower = Math.pow(this.trauma, 2);
      this.shakeOffsetX = (this.rng.next() * 2 - 1) * shakePower * 14;
      this.shakeOffsetY = (this.rng.next() * 2 - 1) * shakePower * 14;
      this.trauma = Math.max(0, this.trauma - 0.04 * dt);
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= p.decay * dt;
      if (p.type === 'spark') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 0.3 * dt; // gravity
      } else if (p.type === 'shieldRing' || p.type === 'impactRing') {
        p.radius += (p.maxRadius - p.radius) * 0.2 * dt;
      }
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // Lightning arcs
    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      const arc = this.lightningArcs[i];
      arc.life -= arc.decay * dt;
      if (arc.life <= 0) this.lightningArcs.splice(i, 1);
    }

    // Slash trails
    for (let i = this.slashTrails.length - 1; i >= 0; i--) {
      const st = this.slashTrails[i];
      st.life -= st.decay * dt;
      if (st.life <= 0) this.slashTrails.splice(i, 1);
    }

    // Floating text
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= ft.decay * dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  render(ctx) {
    ctx.save();

    // 1. Slash Trails
    for (const st of this.slashTrails) {
      ctx.save();
      ctx.strokeStyle = st.color;
      ctx.lineWidth = 14 * st.life;
      ctx.lineCap = 'round';
      ctx.shadowColor = st.color;
      ctx.shadowBlur = 18;
      ctx.globalAlpha = st.life;

      ctx.beginPath();
      ctx.arc(st.x, st.y, st.radius, st.startAngle, st.endAngle);
      ctx.stroke();
      ctx.restore();
    }

    // 2. Lightning Arcs
    for (const arc of this.lightningArcs) {
      ctx.save();
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = arc.width * arc.life;
      ctx.shadowColor = arc.color;
      ctx.shadowBlur = 16;
      ctx.globalAlpha = arc.life;

      ctx.beginPath();
      ctx.moveTo(arc.points[0].x, arc.points[0].y);
      for (let j = 1; j < arc.points.length; j++) {
        ctx.lineTo(arc.points[j].x, arc.points[j].y);
      }
      ctx.stroke();

      // Inner white core
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = arc.width * 0.4 * arc.life;
      ctx.stroke();
      ctx.restore();
    }

    // 3. Particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = p.life;
      if (p.type === 'spark') {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'shieldRing' || p.type === 'impactRing') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.type === 'impactRing' ? 4 * p.life : 3;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = p.type === 'impactRing' ? 18 : 12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. Floating texts
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = ft.life;
      ctx.font = `italic 900 ${ft.size}px -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(5, 7, 18, 0.92)';
      ctx.lineWidth = 4;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.shadowColor = '#000000';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetX = 2;
      ctx.shadowOffsetY = 2;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }
}
