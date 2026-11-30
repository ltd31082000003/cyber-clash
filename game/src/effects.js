// Visual Effects System: Sparks, Slash Trails, Lightning, Shields, Parry Rings & Screen Shake
export class EffectsManager {
  constructor(rng) {
    this.rng = rng;
    this.particles = [];
    this.floatingTexts = [];
    this.lightningArcs = [];
    this.slashTrails = [];
    this.trauma = 0;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
    this.superFlashAlpha = 0;
    this.superFlashColor = '#00d2ff';
  }

  clear() {
    this.particles = [];
    this.floatingTexts = [];
    this.lightningArcs = [];
    this.slashTrails = [];
    this.trauma = 0;
    this.shakeOffsetX = 0;
    this.shakeOffsetY = 0;
    this.superFlashAlpha = 0;
  }

  addTrauma(amount) {
    this.trauma = Math.min(1.0, this.trauma + amount);
  }

  triggerSuperFlash(color = '#00d2ff', alpha = 0.42) {
    this.superFlashColor = color;
    this.superFlashAlpha = Math.max(this.superFlashAlpha, alpha);
  }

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
        size: this.rng.range(2.2, 5.5),
        color,
        type: 'spark',
      });
    }
  }

  // Adapter for CombatEngine particle dispatch
  spawnSparks(x, y, opts = {}) {
    this.spawnHitSparks(x, y, opts.color ?? '#ff2a55', opts.count ?? 14);
    if (opts.secondaryColor) {
      this.spawnHitSparks(x, y, opts.secondaryColor, Math.ceil((opts.count ?? 12) * 0.4));
    }
  }

  // Supports both (x1, y1, x2, y2, color, segments) and (x, y, opts)
  spawnLightning(x1, y1, x2OrOpts, y2, color = '#00d2ff', segments = 6) {
    let x2 = x2OrOpts;
    let ty2 = y2;
    let col = color;
    let segs = segments;

    if (typeof x2OrOpts === 'object' && x2OrOpts !== null) {
      const opts = x2OrOpts;
      const facing = opts.facing ?? 1;
      const intensity = opts.intensity ?? 1;
      x2 = x1 + facing * (65 * intensity);
      ty2 = y1 + this.rng.range(-45, 35);
      col = opts.color ?? '#38bdf8';
      segs = Math.round(5 + intensity * 2);
    }

    const points = [{ x: x1, y: y1 }];
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const lx = x1 + (x2 - x1) * t + this.rng.range(-18, 18);
      const ly = y1 + (ty2 - y1) * t + this.rng.range(-18, 18);
      points.push({ x: lx, y: ly });
    }
    points.push({ x: x2, y: ty2 });

    this.lightningArcs.push({
      points,
      color: col,
      width: this.rng.range(2.6, 4.8),
      life: 1.0,
      decay: 0.12,
    });
  }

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

  spawnSlash(x, y, opts = {}) {
    const facing = opts.facing ?? 1;
    const radius = 70 * (opts.scale ?? 1);
    const startAngle = facing === 1 ? -Math.PI * 0.45 : Math.PI * 0.55;
    const endAngle = facing === 1 ? Math.PI * 0.45 : Math.PI * 1.45;
    this.spawnSlashTrail(x, y, radius, startAngle, endAngle, opts.color ?? '#ff2a55');
  }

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

  spawnBlockSparks(x, y, color = '#38bdf8') {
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
        color,
        type: 'spark',
      });
    }
    this.particles.push({
      x,
      y,
      radius: 12,
      maxRadius: 48,
      life: 1.0,
      decay: 0.08,
      color,
      type: 'shieldRing',
    });
  }

  spawnShield(x, y, opts = {}) {
    if (opts.parry) {
      this.spawnImpactRing(x, y, '#fde047', 92);
      this.spawnHitSparks(x, y, '#fde047', 22);
      this.spawnHitSparks(x, y, '#ffffff', 10);
    } else {
      this.spawnBlockSparks(x, y, opts.color ?? '#38bdf8');
    }
  }

  spawnText(x, y, text, color = '#ffe600', size = 22) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      size,
      life: 1.0,
      decay: 0.028,
      vy: -1.1,
    });
  }

  update(dt = 1) {
    if (this.superFlashAlpha > 0) {
      this.superFlashAlpha = Math.max(0, this.superFlashAlpha - 0.03 * dt);
    }

    if (this.trauma > 0) {
      const shakePower = Math.pow(this.trauma, 2);
      this.shakeOffsetX = (this.rng.next() * 2 - 1) * shakePower * 14;
      this.shakeOffsetY = (this.rng.next() * 2 - 1) * shakePower * 14;
      this.trauma = Math.max(0, this.trauma - 0.045 * dt);
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= p.decay * dt;
      if (p.type === 'spark') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 0.3 * dt;
      } else if (p.type === 'shieldRing' || p.type === 'impactRing') {
        p.radius += (p.maxRadius - p.radius) * 0.22 * dt;
      }
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      const arc = this.lightningArcs[i];
      arc.life -= arc.decay * dt;
      if (arc.life <= 0) this.lightningArcs.splice(i, 1);
    }

    for (let i = this.slashTrails.length - 1; i >= 0; i--) {
      const st = this.slashTrails[i];
      st.life -= st.decay * dt;
      if (st.life <= 0) this.slashTrails.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= ft.decay * dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  renderBackgroundFlash(ctx, w, h) {
    if (this.superFlashAlpha <= 0) return;
    ctx.save();
    ctx.fillStyle = `rgba(2, 6, 23, ${Math.min(0.65, this.superFlashAlpha * 1.4)})`;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = this.superFlashAlpha * 0.4;
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, w * 0.65);
    grad.addColorStop(0, this.superFlashColor);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  render(ctx) {
    ctx.save();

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
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4 * st.life;
      ctx.stroke();
      ctx.restore();
    }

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
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = arc.width * 0.45 * arc.life;
      ctx.stroke();
      ctx.restore();
    }

    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      if (p.type === 'spark') {
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'shieldRing' || p.type === 'impactRing') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.type === 'impactRing' ? 4.5 * p.life : 3;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = p.type === 'impactRing' ? 20 : 12;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life * 1.4));
      ctx.font = `italic 900 ${ft.size}px "Orbitron", "Arial Black", sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(2, 6, 23, 0.95)';
      ctx.lineWidth = 5;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 10;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }
}
