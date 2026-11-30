/**
 * Projectile entities for fireball zoning & mid-screen clash duels:
 * - Kai: Crimson Cyber-Wave crescent plasma blade
 * - Volt: Cobalt Arc Orb crackling thunder sphere
 */

export class Projectile {
  /**
   * @param {object} spec
   */
  constructor(spec) {
    this.ownerId = spec.ownerId;
    this.kind = spec.kind ?? (spec.ownerId === 'volt' ? 'orb' : 'wave');
    this.label = spec.label ?? (this.kind === 'orb' ? 'ARC ORB' : 'CYBER-WAVE');
    this.x = spec.x;
    this.y = spec.y;
    this.facing = spec.facing ?? 1;
    this.vx = (spec.speed ?? 8) * this.facing;
    this.vy = spec.vy ?? 0;
    this.radius = spec.radius ?? 20;
    this.damage = spec.damage ?? 72;
    this.chipDamage = spec.chipDamage ?? 12;
    this.hitstun = spec.hitstun ?? 20;
    this.blockstun = spec.blockstun ?? 14;
    this.superGain = spec.superGain ?? 12;
    this.color = spec.color ?? (this.ownerId === 'volt' ? '#00d2ff' : '#ff2a55');
    this.glowColor = spec.glowColor ?? '#ffffff';
    this.life = spec.life ?? 120;
    this.maxLife = this.life;
    this.age = 0;
    this.active = true;
    this.trail = [];
  }

  update(dt = 1, arenaLeft = 0, arenaRight = 1280) {
    if (!this.active) return;
    this.trail.unshift({ x: this.x, y: this.y });
    if (this.trail.length > 7) this.trail.pop();

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.age += dt;
    this.life -= dt;

    if (this.life <= 0 || this.x < arenaLeft - 60 || this.x > arenaRight + 60) {
      this.active = false;
    }
  }

  getHitbox() {
    if (!this.active) return null;
    const r = this.radius;
    return {
      x: this.x - r,
      y: this.y - r,
      w: r * 2,
      h: r * 2,
    };
  }

  render(ctx) {
    if (!this.active) return;
    ctx.save();

    // Motion comet trail
    for (let i = 0; i < this.trail.length; i++) {
      const pt = this.trail[i];
      const frac = 1 - i / this.trail.length;
      ctx.globalAlpha = frac * 0.36;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, this.radius * frac * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing, 1);

    if (this.kind === 'wave') {
      // Crimson Cyber-Wave crescent slash projectile
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 20;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 1.15, -Math.PI * 0.45, Math.PI * 0.45);
      ctx.quadraticCurveTo(this.radius * 0.15, 0, 0, -this.radius * 1.1);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = this.glowColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 1.08, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
    } else {
      // Cobalt Arc Orb crackling plasma sphere
      const pulse = 1 + Math.sin(this.age * 0.6) * 0.12;
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, this.radius * 1.45 * pulse);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, this.glowColor);
      grad.addColorStop(0.7, this.color);
      grad.addColorStop(1, 'rgba(0, 210, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius * 1.45 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Crackling electric ring
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 2.2;
      ctx.shadowColor = this.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      const spikes = 8;
      for (let i = 0; i <= spikes; i++) {
        const ang = (i / spikes) * Math.PI * 2 + this.age * 0.35;
        const r = this.radius * (i % 2 === 0 ? 1.05 : 0.72);
        const px = Math.cos(ang) * r;
        const py = Math.sin(ang) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    ctx.restore();
  }
}
