// Fighter Class: Physics, State Machine, Hurtboxes & Distinct Vector Rendering
import { CANVAS_WIDTH, GROUND_Y, PHYSICS, MATCH, FIGHTER_IDS, FIGHTER_PROFILES } from './config.js';
import { KAI_MOVES, VOLT_MOVES } from './moves.js';
import { audio } from './audio.js';

export const STATES = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  CROUCH: 'crouch',
  BLOCK: 'block',
  ATTACK: 'attack',
  HITSTUN: 'hitstun',
  KNOCKDOWN: 'knockdown',
  KO: 'ko',
  VICTORY: 'victory',
};

export class Fighter {
  constructor(id, x, facingRight = true) {
    this.id = id;
    this.profile = FIGHTER_PROFILES[id];
    this.moves = id === FIGHTER_IDS.KAI ? KAI_MOVES : VOLT_MOVES;

    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facingRight ? 1 : -1;

    this.state = STATES.IDLE;
    this.stateFrame = 0;
    this.animTime = 0;

    this.health = MATCH.START_HEALTH;
    this.displayedHealth = MATCH.START_HEALTH;
    this.superMeter = 0;
    this.roundsWon = 0;

    this.currentMove = null;
    this.hitstopFrames = 0;
    this.hitstunDuration = 0;
    this.blockstunDuration = 14;
    this.hasHitOpponent = false;

    // Hurtbox dimensions
    this.width = this.profile.width;
    this.height = this.profile.height;

    // Visual flash on hit
    this.flashWhiteFrames = 0;
  }

  resetRound(x, facingRight) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facingRight ? 1 : -1;
    this.state = STATES.IDLE;
    this.stateFrame = 0;
    this.health = MATCH.START_HEALTH;
    this.displayedHealth = MATCH.START_HEALTH;
    this.currentMove = null;
    this.hitstopFrames = 0;
    this.hitstunDuration = 0;
    this.blockstunDuration = 14;
    this.hasHitOpponent = false;
    this.flashWhiteFrames = 0;
  }

  // Get current active hurtbox (in world coordinates)
  getHurtbox() {
    const isCrouching = this.state === STATES.CROUCH;
    const h = isCrouching ? this.height * 0.65 : this.height;
    return {
      x: this.x - this.width / 2,
      y: this.y - h,
      w: this.width,
      h: h,
    };
  }

  // Get active attack hitbox (if in active frame of move)
  getActiveHitbox() {
    if (this.state !== STATES.ATTACK || !this.currentMove) return null;
    const mf = this.stateFrame;
    const m = this.currentMove;
    if (mf >= m.startup && mf < m.startup + m.active) {
      const hx = this.facing === 1 ? this.x + m.hitbox.x : this.x - m.hitbox.x - m.hitbox.w;
      const hy = this.y + m.hitbox.y;
      return {
        x: hx,
        y: hy,
        w: m.hitbox.w,
        h: m.hitbox.h,
        move: m,
      };
    }
    return null;
  }

  startMove(moveKey) {
    if (this.state === STATES.ATTACK || this.state === STATES.HITSTUN || this.state === STATES.KO) return false;
    const move = this.moves[moveKey];
    if (!move) return false;

    if (move.isSuper) {
      if (this.superMeter < 100) return false;
      this.superMeter = 0;
    }

    this.currentMove = move;
    this.state = STATES.ATTACK;
    this.stateFrame = 0;
    this.hasHitOpponent = false;
    audio.playWhoosh(move.whooshPitch);
    return true;
  }

  takeDamage(amount, knockback, hitstunDuration, isBlocked = false, blockstunDuration = 14) {
    const damage = isBlocked ? Math.floor(amount * 0.15) : amount;
    this.health = Math.max(0, this.health - damage);

    if (isBlocked) {
      this.state = STATES.BLOCK;
      this.stateFrame = 0;
      this.blockstunDuration = blockstunDuration;
      this.vx = (this.facing === 1 ? -1 : 1) * 3.5;
      return { blocked: true, damage };
    }

    // Unblocked hit
    this.flashWhiteFrames = 4;
    this.superMeter = Math.min(MATCH.MAX_SUPER, this.superMeter + 7);
    this.vx = (this.facing === 1 ? -1 : 1) * knockback.x;
    this.vy = knockback.y;

    if (this.health <= 0) {
      this.state = STATES.KO;
      this.stateFrame = 0;
      this.hitstunDuration = 0;
      this.vy = -12;
    } else {
      this.state = STATES.HITSTUN;
      this.stateFrame = 0;
      this.hitstunDuration = hitstunDuration;
    }

    return { blocked: false, damage };
  }

  update(dt = 1) {
    // Delayed health bar smoothly tracking
    if (this.displayedHealth > this.health) {
      this.displayedHealth -= (this.displayedHealth - this.health) * 0.08 * dt;
      if (Math.abs(this.displayedHealth - this.health) < 1) this.displayedHealth = this.health;
    }

    if (this.flashWhiteFrames > 0) this.flashWhiteFrames = Math.max(0, this.flashWhiteFrames - dt);

    // Hitstop freeze handling
    if (this.hitstopFrames > 0) {
      this.hitstopFrames = Math.max(0, this.hitstopFrames - dt);
      return;
    }

    this.animTime += dt * 0.15;
    this.stateFrame += dt;

    // Physics
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Gravity & Ground collision
    if (this.y < GROUND_Y) {
      this.vy += PHYSICS.GRAVITY * dt;
    } else {
      this.y = GROUND_Y;
      this.vy = 0;
      if (this.state === STATES.JUMP) {
        this.state = STATES.IDLE;
        this.stateFrame = 0;
      }
    }

    // Ground friction
    if (this.y >= GROUND_Y) {
      this.vx *= PHYSICS.FRICTION;
      if (Math.abs(this.vx) < 0.1) this.vx = 0;
    }

    // Screen boundaries
    const halfW = this.width / 2;
    if (this.x - halfW < 40) {
      this.x = 40 + halfW;
      this.vx = 0;
    }
    if (this.x + halfW > CANVAS_WIDTH - 40) {
      this.x = CANVAS_WIDTH - 40 - halfW;
      this.vx = 0;
    }

    // State machine updates
    if (this.state === STATES.ATTACK && this.currentMove) {
      if (this.stateFrame >= this.currentMove.totalFrames) {
        this.state = STATES.IDLE;
        this.stateFrame = 0;
        this.currentMove = null;
      }
    } else if (this.state === STATES.HITSTUN) {
      if (this.stateFrame >= this.hitstunDuration) {
        this.state = STATES.IDLE;
        this.stateFrame = 0;
      }
    } else if (this.state === STATES.BLOCK) {
      if (this.stateFrame >= this.blockstunDuration) {
        this.state = STATES.IDLE;
        this.stateFrame = 0;
      }
    }
  }

  render(ctx) {
    ctx.save();

    // Mirror horizontally based on facing direction
    ctx.translate(this.x, this.y);
    if (this.facing === -1) {
      ctx.scale(-1, 1);
    }

    // Flash white on hit
    if (this.flashWhiteFrames > 0) {
      ctx.filter = 'brightness(3) contrast(2)';
    }

    // Shadow grounded on arena floor
    ctx.save();
    const groundOffset = GROUND_Y - this.y;
    const shadowScale = Math.max(0.55, 1 - groundOffset / 240);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, groundOffset, this.width * 0.6 * shadowScale, 12 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Hit recoil / KO knockdown posture
    if (this.state === STATES.KO) {
      ctx.translate(-8, -14);
      ctx.rotate(-Math.PI * 0.42);
    } else if (this.state === STATES.HITSTUN) {
      ctx.rotate(-0.14);
    }

    if (this.id === FIGHTER_IDS.KAI) {
      this.renderKai(ctx);
    } else {
      this.renderVolt(ctx);
    }

    ctx.restore();
  }

  // Render KAI: Crimson Cyber-Ronin
  renderKai(ctx) {
    const isAttacking = this.state === STATES.ATTACK;
    const isHit = this.state === STATES.HITSTUN || this.state === STATES.KO;
    const isBlocking = this.state === STATES.BLOCK;
    const isCrouching = this.state === STATES.CROUCH;
    const isJumping = this.y < GROUND_Y;

    const breathe = Math.sin(this.animTime) * 2;
    const torsoY = isCrouching ? -50 : isJumping ? -85 : -75 + breathe;

    // 1. Flowing Cyber-Scarf (Neon Crimson)
    ctx.save();
    ctx.strokeStyle = '#ff2a55';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.shadowColor = '#ff2a55';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    const scarfWave = Math.sin(this.animTime * 1.5) * 8;
    ctx.moveTo(-10, torsoY - 25);
    ctx.bezierCurveTo(-25, torsoY - 20 + scarfWave, -45, torsoY - 10 - scarfWave, -65, torsoY + scarfWave);
    ctx.stroke();
    ctx.restore();

    // 2. Legs / Stance
    ctx.save();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';

    if (isCrouching) {
      // Crouch pose
      ctx.beginPath();
      ctx.moveTo(-15, torsoY + 20); ctx.lineTo(-25, -20); ctx.lineTo(-15, 0); // Back leg
      ctx.moveTo(15, torsoY + 20); ctx.lineTo(25, -20); ctx.lineTo(30, 0); // Front leg
      ctx.stroke();
    } else if (isJumping) {
      // Airborne tuck
      ctx.beginPath();
      ctx.moveTo(-10, torsoY + 20); ctx.lineTo(-20, torsoY + 45); ctx.lineTo(-5, torsoY + 55);
      ctx.moveTo(10, torsoY + 20); ctx.lineTo(15, torsoY + 45); ctx.lineTo(25, torsoY + 55);
      ctx.stroke();
    } else {
      // Standing / Walking
      const walkBob = this.state === STATES.WALK ? Math.sin(this.animTime * 2) * 14 : 0;
      ctx.beginPath();
      ctx.moveTo(-12, torsoY + 20); ctx.lineTo(-18 - walkBob, -30); ctx.lineTo(-14 - walkBob, 0);
      ctx.moveTo(12, torsoY + 20); ctx.lineTo(18 + walkBob, -30); ctx.lineTo(22 + walkBob, 0);
      ctx.stroke();
    }
    // High-tech Shin Armor Plates
    ctx.strokeStyle = '#ff2a55';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // 3. Torso & Cyber-Armor
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-18, torsoY - 10, 36, 38);

    // Glowing Crimson Armor Crest
    ctx.fillStyle = '#ff2a55';
    ctx.shadowColor = '#ff2a55';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(0, torsoY - 8);
    ctx.lineTo(12, torsoY + 10);
    ctx.lineTo(0, torsoY + 22);
    ctx.lineTo(-12, torsoY + 10);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 4. Cyber Head & Neon Visor
    ctx.save();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, torsoY - 26, 14, 0, Math.PI * 2);
    ctx.fill();

    // Glowing Horizontal Visor (Sleek Ronin Helm)
    ctx.strokeStyle = '#ffe600';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#ffe600';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(-4, torsoY - 26);
    ctx.lineTo(14, torsoY - 26);
    ctx.stroke();
    ctx.restore();

    // 5. Arms & Neon Katana
    ctx.save();
    if (isAttacking && this.currentMove) {
      // Dynamic slash animation based on move progress
      const progress = this.stateFrame / this.currentMove.totalFrames;
      const angle = (progress * Math.PI * 1.6) - Math.PI * 0.6;

      ctx.save();
      ctx.translate(10, torsoY);
      ctx.rotate(angle);

      // Arm
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(25, 0);
      ctx.stroke();

      // Katana Blade (Glow Crimson)
      ctx.strokeStyle = '#ff2a55';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#ff2a55';
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.moveTo(25, 0);
      ctx.lineTo(95, -4);
      ctx.stroke();

      // Blade Inner White Core
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    } else if (isBlocking) {
      // Guard stance: holding blade vertically
      ctx.strokeStyle = '#ff2a55';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#ff2a55';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(15, torsoY - 50);
      ctx.lineTo(15, torsoY + 20);
      ctx.stroke();
    } else {
      // Idle Sheath Stance
      ctx.strokeStyle = '#ff2a55';
      ctx.lineWidth = 3.5;
      ctx.shadowColor = '#ff2a55';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.moveTo(-15, torsoY + 10);
      ctx.lineTo(25, torsoY + 35);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Render VOLT: Cobalt Thunder-Brawler
  renderVolt(ctx) {
    const isAttacking = this.state === STATES.ATTACK;
    const isHit = this.state === STATES.HITSTUN || this.state === STATES.KO;
    const isBlocking = this.state === STATES.BLOCK;
    const isCrouching = this.state === STATES.CROUCH;
    const isJumping = this.y < GROUND_Y;

    const breathe = Math.sin(this.animTime + 1.2) * 2;
    const torsoY = isCrouching ? -52 : isJumping ? -88 : -78 + breathe;

    // 1. Heavy Heavyweight Legs
    ctx.save();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';

    if (isCrouching) {
      ctx.beginPath();
      ctx.moveTo(-18, torsoY + 25); ctx.lineTo(-30, -22); ctx.lineTo(-20, 0);
      ctx.moveTo(18, torsoY + 25); ctx.lineTo(30, -22); ctx.lineTo(35, 0);
      ctx.stroke();
    } else if (isJumping) {
      ctx.beginPath();
      ctx.moveTo(-12, torsoY + 25); ctx.lineTo(-24, torsoY + 50); ctx.lineTo(-10, torsoY + 60);
      ctx.moveTo(12, torsoY + 25); ctx.lineTo(20, torsoY + 50); ctx.lineTo(30, torsoY + 60);
      ctx.stroke();
    } else {
      const walkBob = this.state === STATES.WALK ? Math.sin(this.animTime * 2) * 12 : 0;
      ctx.beginPath();
      ctx.moveTo(-16, torsoY + 25); ctx.lineTo(-22 - walkBob, -32); ctx.lineTo(-18 - walkBob, 0);
      ctx.moveTo(16, torsoY + 25); ctx.lineTo(22 + walkBob, -32); ctx.lineTo(26 + walkBob, 0);
      ctx.stroke();
    }

    // Cobalt Shin Trim
    ctx.strokeStyle = '#00d2ff';
    ctx.lineWidth = 3.5;
    ctx.shadowColor = '#00d2ff';
    ctx.shadowBlur = 6;
    ctx.stroke();
    ctx.restore();

    // 2. Heavy Armored Torso with Capacitor Coils
    ctx.save();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-22, torsoY - 12, 44, 42);

    // Glowing Power Capacitor Arc
    ctx.fillStyle = '#00d2ff';
    ctx.shadowColor = '#00d2ff';
    ctx.shadowBlur = 12;
    ctx.fillRect(-12, torsoY, 24, 18);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-6, torsoY + 4, 12, 10);
    ctx.restore();

    // 3. Cybernetic Head with Dual Cyan Horns/Sensors
    ctx.save();
    ctx.fillStyle = '#334155';
    ctx.beginPath();
    ctx.arc(0, torsoY - 28, 16, 0, Math.PI * 2);
    ctx.fill();

    // Dual Glowing Visors
    ctx.fillStyle = '#00d2ff';
    ctx.shadowColor = '#00d2ff';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(6, torsoY - 28, 3.5, 0, Math.PI * 2);
    ctx.arc(14, torsoY - 28, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Massive Arc Gauntlets
    ctx.save();
    if (isAttacking && this.currentMove) {
      const progress = this.stateFrame / this.currentMove.totalFrames;
      const punchExtend = Math.sin(progress * Math.PI) * 55;

      ctx.save();
      ctx.translate(15 + punchExtend, torsoY + 5);

      // Oversized Cyber Gauntlet
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#00d2ff';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#00d2ff';
      ctx.shadowBlur = 16;
      ctx.fillRect(-10, -14, 34, 28);
      ctx.strokeRect(-10, -14, 34, 28);

      // Electric Arc Sparks around fist
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(24, -10); ctx.lineTo(34, -4); ctx.lineTo(28, 6); ctx.lineTo(38, 12);
      ctx.stroke();
      ctx.restore();
    } else if (isBlocking) {
      // Guard: Crossing heavy gauntlets in front
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#00d2ff';
      ctx.lineWidth = 4;
      ctx.shadowColor = '#00d2ff';
      ctx.shadowBlur = 14;
      ctx.fillRect(10, torsoY - 30, 24, 40);
      ctx.strokeRect(10, torsoY - 30, 24, 40);
    } else {
      // Idle Boxing Guard Stance
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = '#00d2ff';
      ctx.lineWidth = 3;
      ctx.shadowColor = '#00d2ff';
      ctx.shadowBlur = 8;

      ctx.fillRect(14, torsoY - 14, 18, 20);
      ctx.strokeRect(14, torsoY - 14, 18, 20);

      ctx.fillRect(-8, torsoY - 8, 16, 18);
      ctx.strokeRect(-8, torsoY - 8, 16, 18);
    }
    ctx.restore();
  }
}
