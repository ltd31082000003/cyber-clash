/**
 * Combat resolution engine for CyberClash:
 * - AABB melee & projectile hitbox collisions
 * - Timed Parry (just-guard within parry window: 0 chip, +20 EX meter, punish stun)
 * - Hitstop freeze frames, combo proration, counter-hit bonus, and pushboxes
 */

import { ARENA, PHYSICS } from './config.js';
import { HIT_TYPES, MOVE_TYPES } from './moves.js';
import { Projectile } from './projectile.js';

export const HITSTOP_FRAMES = Object.freeze({
  [MOVE_TYPES.LIGHT]: 4,
  [MOVE_TYPES.HEAVY]: 8,
  [MOVE_TYPES.SPECIAL]: 10,
  [MOVE_TYPES.SUPER]: 16,
});

export const COMBO_SCALING = Object.freeze([
  1.0,
  0.88,
  0.76,
  0.65,
  0.55,
  0.46,
  0.38,
  0.3,
  0.25,
]);

export class CombatEngine {
  /**
   * @param {object} [options]
   */
  constructor(options = {}) {
    const opts = options && typeof options === 'object' && !Array.isArray(options.particles)
      ? options
      : {};
    this.audio = opts.audio ?? null;
    this.particles = opts.particles ?? (options?.spawnHitSparks ? options : null);
    this.arenaLeft = opts.arenaLeft ?? ARENA.LEFT;
    this.arenaRight = opts.arenaRight ?? ARENA.RIGHT;
    this.onHit = opts.onHit ?? null;
    this.onBlock = opts.onBlock ?? null;
    this.onParry = opts.onParry ?? null;
    this.onKO = opts.onKO ?? null;

    this.hitstop = 0;
    this.screenShake = 0;
    this.projectiles = [];
    this.events = [];
  }

  clearProjectiles() {
    this.projectiles.length = 0;
  }

  static checkAABB(a, b) {
    if (!a || !b) return false;
    const aw = a.w ?? a.width ?? 0;
    const ah = a.h ?? a.height ?? 0;
    const bw = b.w ?? b.width ?? 0;
    const bh = b.h ?? b.height ?? 0;
    if (aw <= 0 || ah <= 0 || bw <= 0 || bh <= 0) return false;

    return (
      a.x < b.x + bw &&
      a.x + aw > b.x &&
      a.y < b.y + bh &&
      a.y + ah > b.y
    );
  }

  checkAABB(a, b) {
    return CombatEngine.checkAABB(a, b);
  }

  getHitstopFrames(move) {
    return HITSTOP_FRAMES[move?.type] ?? 4;
  }

  getComboScale(comboIndex, moveType) {
    const idx = Math.max(0, Math.min(comboIndex, COMBO_SCALING.length - 1));
    const scale = COMBO_SCALING[idx];
    return moveType === MOVE_TYPES.SUPER ? Math.max(0.45, scale) : scale;
  }

  isGuarding(defender, attacker, move) {
    if (!defender || !move) return false;
    const unguardableStates = ['attack', 'hitstun', 'knockdown', 'ko', 'victory'];
    if (unguardableStates.includes(defender.state)) return false;
    if (!defender.isGrounded && defender.state !== 'block') return false;

    const holdingGuard =
      defender.state === 'block' ||
      (typeof defender.isHoldingBack === 'function'
        ? defender.isHoldingBack(attacker)
        : Boolean(defender.holdingBack));

    if (!holdingGuard) return false;

    if (move.hitType === HIT_TYPES.LOW) {
      return Boolean(defender.isCrouching);
    }
    if (move.hitType === HIT_TYPES.OVERHEAD) {
      return !defender.isCrouching;
    }
    return true;
  }

  isTimedParry(defender) {
    return Boolean(
      defender &&
      defender.blockHeldFrames > 0 &&
      defender.blockHeldFrames <= PHYSICS.PARRY_WINDOW_FRAMES,
    );
  }

  resolveAttack(attacker, defender) {
    if (!attacker || !defender) return null;
    if (attacker.state !== 'attack' || attacker.moveHasHit) return null;
    if (defender.state === 'ko' || defender.invincibleFrames > 0) return null;

    const hitbox = attacker.getActiveHitbox();
    const hurtbox = defender.getHurtbox();
    if (!hitbox || !hurtbox || !CombatEngine.checkAABB(hitbox, hurtbox)) {
      return null;
    }

    const move = attacker.currentMove;
    if (!move) return null;

    attacker.moveHasHit = true;
    attacker.moveCanCancel = true;

    const contactX = this.#midpointOverlapX(hitbox, hurtbox);
    const contactY = this.#midpointOverlapY(hitbox, hurtbox);
    const hitstopFrames = this.getHitstopFrames(move);

    if (this.isGuarding(defender, attacker, move)) {
      if (this.isTimedParry(defender)) {
        return this.#applyParry(attacker, defender, move, contactX, contactY);
      }
      return this.#applyBlock(attacker, defender, move, hitstopFrames, contactX, contactY);
    }
    return this.#applyHit(attacker, defender, move, hitstopFrames, contactX, contactY);
  }

  #applyParry(attacker, defender, move, x, y) {
    defender.parryFlashFrames = 16;
    defender.blockstunFrames = 3;
    defender.setState('block');
    defender.addSuperMeter(20);

    attacker.vx = -4.5 * attacker.facing;
    attacker.hitstunFrames = 20;
    attacker.setState('hitstun');

    this.hitstop = Math.max(this.hitstop, PHYSICS.HITSTOP_PARRY);
    this.screenShake = Math.max(this.screenShake, 7);

    this.#dispatchParticle('shield', x, y, { parry: true, color: '#fde047', facing: defender.facing, move });
    this.particles?.spawnText?.(defender.x, defender.y - 148, 'PARRY!', '#fde047', 26);
    this.#dispatchAudio('parry', { pitch: 1.1, move, attacker, defender });

    const event = {
      type: 'parry',
      attackerId: attacker.id,
      defenderId: defender.id,
      moveId: move.id,
      damage: 0,
      hitstop: PHYSICS.HITSTOP_PARRY,
      x,
      y,
    };
    this.events.push(event);
    this.onParry?.(event);
    return event;
  }

  #applyBlock(attacker, defender, move, hitstopFrames, x, y) {
    const chip = move.chipDamage ?? 0;
    if (chip > 0 && defender.health > 1) {
      defender.health = Math.max(1, defender.health - chip);
    }

    const kbX = (move.knockback?.x ?? 4) * 0.65 * attacker.facing;
    defender.vx = kbX;
    defender.blockstunFrames = move.blockstun ?? 12;
    defender.setState('block');

    attacker.addSuperMeter(Math.ceil((move.superGain ?? 0) * 0.5));
    defender.addSuperMeter(3);

    const guardHitstop = Math.max(3, Math.floor(hitstopFrames * 0.75));
    this.hitstop = Math.max(this.hitstop, guardHitstop);
    this.screenShake = Math.max(this.screenShake, move.type === MOVE_TYPES.SUPER ? 6 : 2.5);

    this.#dispatchParticle('shield', x, y, {
      color: defender.id === 'volt' ? '#38bdf8' : '#fda4af',
      facing: defender.facing,
      move,
    });
    this.#dispatchAudio('block', { pitch: move.pitch, move, attacker, defender });

    const event = {
      type: 'block',
      attackerId: attacker.id,
      defenderId: defender.id,
      moveId: move.id,
      damage: chip,
      hitstop: guardHitstop,
      x,
      y,
    };
    this.events.push(event);
    this.onBlock?.(event);
    return event;
  }

  #applyHit(attacker, defender, move, hitstopFrames, x, y) {
    const isCounter =
      defender.state === 'attack' &&
      defender.currentMove &&
      defender.moveFrame < defender.currentMove.startup + defender.currentMove.active;

    const priorHits = attacker.comboCount ?? 0;
    const scale = this.getComboScale(priorHits, move.type);
    const counterMult = isCounter ? 1.2 : 1.0;
    const damage = Math.max(1, Math.round(move.damage * scale * counterMult));

    attacker.comboCount = priorHits + 1;
    attacker.comboDamage = (priorHits === 0 ? 0 : attacker.comboDamage ?? 0) + damage;

    defender.health = Math.max(0, defender.health - damage);
    defender.flashFrames = move.type === MOVE_TYPES.SUPER ? 10 : 5;

    attacker.addSuperMeter(move.superGain ?? 0);
    defender.addSuperMeter(Math.max(2, Math.round(damage * 0.04)));

    const kbX = (move.knockback?.x ?? 5) * attacker.facing;
    const kbY = move.knockback?.y ?? 0;
    defender.vx = kbX;
    if (kbY !== 0 || !defender.isGrounded) {
      defender.vy = kbY !== 0 ? kbY : -3.5;
      defender.isGrounded = false;
    }

    const ko = defender.health <= 0;
    if (ko) {
      defender.vy = Math.min(defender.vy, -8.5);
      defender.vx = kbX * 1.15;
      defender.isGrounded = false;
      defender.setState('ko');
    } else if (move.knockdown) {
      defender.knockdownFrames = 32;
      defender.setState('knockdown');
    } else {
      defender.hitstunFrames = (move.hitstun ?? 16) + (isCounter ? 4 : 0);
      defender.setState('hitstun');
    }

    const appliedHitstop = ko ? 16 : hitstopFrames;
    this.hitstop = Math.max(this.hitstop, appliedHitstop);
    const shakeStrength = ko ? 14 : move.type === MOVE_TYPES.SUPER ? 12 : move.type === MOVE_TYPES.HEAVY ? 6 : 3;
    this.screenShake = Math.max(this.screenShake, shakeStrength);

    this.#emitHitEffects(attacker, defender, move, x, y, isCounter, ko, damage);

    const event = {
      type: ko ? 'ko' : 'hit',
      attackerId: attacker.id,
      defenderId: defender.id,
      moveId: move.id,
      moveType: move.type,
      damage,
      counter: isCounter,
      ko,
      hitstop: appliedHitstop,
      comboCount: attacker.comboCount,
      comboDamage: attacker.comboDamage,
      x,
      y,
    };
    this.events.push(event);
    this.onHit?.(event);
    if (ko) this.onKO?.(event);
    return event;
  }

  #emitHitEffects(attacker, defender, move, x, y, isCounter, ko, damage) {
    const isVolt = attacker.id === 'volt';
    const sparkCount = move.type === MOVE_TYPES.SUPER ? 28 : move.type === MOVE_TYPES.HEAVY ? 16 : 9;
    const sparkColor = isVolt ? '#38bdf8' : '#ff3b5c';

    this.#dispatchParticle('sparks', x, y, {
      count: sparkCount,
      color: isCounter ? '#fde047' : sparkColor,
      secondaryColor: '#ffffff',
      facing: attacker.facing,
      move,
    });

    if (move.type === MOVE_TYPES.HEAVY || move.type === MOVE_TYPES.SUPER || ko) {
      this.particles?.spawnImpactRing?.(x, y, isCounter ? '#fde047' : sparkColor, move.type === MOVE_TYPES.SUPER ? 98 : 65);
    }

    if (move.type === MOVE_TYPES.SUPER) {
      this.particles?.triggerSuperFlash?.(sparkColor, 0.45);
    }

    if (isVolt) {
      this.#dispatchParticle('lightning', x, y, {
        color: '#38bdf8',
        intensity: move.type === MOVE_TYPES.SUPER ? 2.0 : 1.0,
        facing: attacker.facing,
        move,
      });
    } else {
      this.#dispatchParticle('slash', x, y, {
        color: '#ff2a55',
        angle: move.type === MOVE_TYPES.HEAVY ? -0.5 : 0.2,
        scale: move.type === MOVE_TYPES.SUPER ? 1.8 : 1.0,
        facing: attacker.facing,
        move,
      });
    }

    if (isCounter) {
      this.particles?.spawnText?.(x, y - 44, 'COUNTER!', '#fde047', 24);
    } else if (damage >= 90) {
      this.particles?.spawnText?.(x, y - 34, `-${damage} HP`, '#fde047', 20);
    }

    const audioKind = ko ? 'ko' : move.type === MOVE_TYPES.SUPER ? 'super' : isCounter ? 'counter' : 'hit';
    this.#dispatchAudio(audioKind, {
      pitch: move.pitch,
      heavy: move.type === MOVE_TYPES.HEAVY || move.type === MOVE_TYPES.SUPER,
      move,
      attacker,
      defender,
    });
  }

  #spawnMoveProjectiles(fighter) {
    if (
      fighter.state === 'attack' &&
      fighter.currentMove?.projectile &&
      !fighter.projectileFired &&
      fighter.moveFrame >= fighter.currentMove.startup
    ) {
      fighter.projectileFired = true;
      const spec = fighter.currentMove.projectile;
      this.projectiles.push(
        new Projectile({
          ...spec,
          ownerId: fighter.id,
          facing: fighter.facing,
          x: fighter.x + fighter.facing * 64,
          y: fighter.y - 118,
        }),
      );
      this.#dispatchAudio('fireball', { fighter });
    }
  }

  #resolveProjectiles(f1, f2, arenaLeft, arenaRight) {
    for (const p of this.projectiles) {
      p.update(1, arenaLeft, arenaRight);
    }

    // Opposing projectile clash
    for (let i = 0; i < this.projectiles.length; i++) {
      const a = this.projectiles[i];
      if (!a.active) continue;
      for (let j = i + 1; j < this.projectiles.length; j++) {
        const b = this.projectiles[j];
        if (!b.active || a.ownerId === b.ownerId) continue;
        if (CombatEngine.checkAABB(a.getHitbox(), b.getHitbox())) {
          a.active = false;
          b.active = false;
          const cx = (a.x + b.x) * 0.5;
          const cy = (a.y + b.y) * 0.5;
          this.particles?.spawnImpactRing?.(cx, cy, '#fde047', 78);
          this.particles?.spawnHitSparks?.(cx, cy, '#fde047', 24);
          this.particles?.spawnText?.(cx, cy - 30, 'CLASH!', '#fde047', 28);
          this.hitstop = Math.max(this.hitstop, 6);
          this.screenShake = Math.max(this.screenShake, 6);
          this.#dispatchAudio('clash', {});
        }
      }
    }

    // Projectile vs Fighter
    for (const p of this.projectiles) {
      if (!p.active) continue;
      const attacker = p.ownerId === f1.id ? f1 : f2;
      const defender = p.ownerId === f1.id ? f2 : f1;
      if (defender.state === 'ko' || defender.invincibleFrames > 0) continue;

      const hurt = defender.getHurtbox();
      const hit = p.getHitbox();
      if (!hurt || !hit || !CombatEngine.checkAABB(hit, hurt)) continue;

      p.active = false;
      const fakeMove = {
        id: `${p.ownerId}_projectile`,
        type: MOVE_TYPES.SPECIAL,
        hitType: HIT_TYPES.MID,
        damage: p.damage,
        chipDamage: p.chipDamage,
        hitstun: p.hitstun,
        blockstun: p.blockstun,
        superGain: p.superGain,
        knockback: { x: 7.5, y: 0 },
        knockdown: false,
        pitch: 1.05,
      };
      if (this.isGuarding(defender, attacker, fakeMove)) {
        if (this.isTimedParry(defender)) {
          this.#applyParry(attacker, defender, fakeMove, p.x, p.y);
        } else {
          this.#applyBlock(attacker, defender, fakeMove, 6, p.x, p.y);
        }
      } else {
        this.#applyHit(attacker, defender, fakeMove, 8, p.x, p.y);
      }
    }

    this.projectiles = this.projectiles.filter((p) => p.active);
  }

  resolvePushboxes(f1, f2, arenaLeft = this.arenaLeft, arenaRight = this.arenaRight) {
    if (!f1 || !f2 || f1.state === 'ko' || f2.state === 'ko') return;

    const p1 = f1.getPushbox();
    const p2 = f2.getPushbox();
    if (!CombatEngine.checkAABB(p1, p2)) return;

    const p1Center = p1.x + p1.w * 0.5;
    const p2Center = p2.x + p2.w * 0.5;
    const minSep = (p1.w + p2.w) * 0.5;
    const dx = p2Center - p1Center;
    const overlap = minSep - Math.abs(dx);
    if (overlap <= 0) return;

    const dir = dx === 0 ? (f1.facing || 1) : Math.sign(dx);
    const halfPush = overlap * 0.5;

    f1.x -= dir * halfPush;
    f2.x += dir * halfPush;

    const f1Half = p1.w * 0.5;
    const f2Half = p2.w * 0.5;
    f1.clampToArena(arenaLeft + f1Half, arenaRight - f1Half);
    f2.clampToArena(arenaLeft + f2Half, arenaRight - f2Half);

    const postDist = Math.abs(f2.x - f1.x);
    if (postDist < minSep) {
      const remainder = minSep - postDist;
      if (f1.x <= arenaLeft + f1Half + 0.5) {
        f2.x = Math.min(arenaRight - f2Half, f1.x + minSep);
      } else if (f2.x >= arenaRight - f2Half - 0.5) {
        f1.x = Math.max(arenaLeft + f1Half, f2.x - minSep);
      } else {
        f1.x -= dir * (remainder * 0.5);
        f2.x += dir * (remainder * 0.5);
      }
    }
  }

  update(arg1, arg2, arg3, arg4) {
    const f1 = typeof arg1 === 'number' ? arg2 : arg1;
    const f2 = typeof arg1 === 'number' ? arg3 : arg2;
    const arenaLeft = typeof arg1 === 'number' ? (arg4 ?? this.arenaLeft) : (arg3 ?? this.arenaLeft);
    const arenaRight = this.arenaRight;
    this.events.length = 0;

    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake * 0.84 - 0.15);
    }

    if (this.hitstop > 0) {
      this.hitstop--;
      return {
        frozen: true,
        hitstop: this.hitstop,
        screenShake: this.screenShake,
        events: this.events,
      };
    }

    this.resolvePushboxes(f1, f2, arenaLeft, arenaRight);

    this.#spawnMoveProjectiles(f1);
    this.#spawnMoveProjectiles(f2);
    this.#resolveProjectiles(f1, f2, arenaLeft, arenaRight);

    // Check melee mutual clash when active hitboxes cross without connecting yet
    const h1 = f1.state === 'attack' && !f1.moveHasHit ? f1.getActiveHitbox() : null;
    const h2 = f2.state === 'attack' && !f2.moveHasHit ? f2.getActiveHitbox() : null;
    if (h1 && h2 && CombatEngine.checkAABB(h1, h2)) {
      f1.moveHasHit = true;
      f2.moveHasHit = true;
      f1.vx = -6 * f1.facing;
      f2.vx = -6 * f2.facing;
      const cx = this.#midpointOverlapX(h1, h2);
      const cy = this.#midpointOverlapY(h1, h2);
      this.particles?.spawnImpactRing?.(cx, cy, '#fde047', 88);
      this.particles?.spawnHitSparks?.(cx, cy, '#fde047', 26);
      this.particles?.spawnText?.(cx, cy - 36, 'CLASH!', '#fde047', 28);
      this.hitstop = Math.max(this.hitstop, 8);
      this.screenShake = Math.max(this.screenShake, 8);
      this.#dispatchAudio('clash', {});
    } else {
      this.resolveAttack(f1, f2);
      this.resolveAttack(f2, f1);
    }

    this.#syncComboState(f1, f2);
    this.#syncComboState(f2, f1);

    return {
      frozen: false,
      hitstop: this.hitstop,
      screenShake: this.screenShake,
      events: this.events,
    };
  }

  renderProjectiles(ctx) {
    for (const p of this.projectiles) {
      p.render(ctx);
    }
  }

  #syncComboState(attacker, defender) {
    if (!attacker || !defender) return;
    if (attacker.comboCount > 0 && defender.state !== 'hitstun' && defender.state !== 'knockdown') {
      attacker.comboCount = 0;
      attacker.comboDamage = 0;
    }
  }

  #midpointOverlapX(a, b) {
    const left = Math.max(a.x, b.x);
    const right = Math.min(a.x + (a.w ?? a.width ?? 0), b.x + (b.w ?? b.width ?? 0));
    return (left + right) * 0.5;
  }

  #midpointOverlapY(a, b) {
    const top = Math.max(a.y, b.y);
    const bottom = Math.min(a.y + (a.h ?? a.height ?? 0), b.y + (b.h ?? b.height ?? 0));
    return (top + bottom) * 0.5;
  }

  #dispatchParticle(kind, x, y, opts) {
    const p = this.particles;
    if (!p) return;

    const methodMap = {
      sparks: ['spawnSparks', 'spawnHitSparks', 'sparks', 'burst'],
      slash: ['spawnSlash', 'slash', 'spawnArc'],
      lightning: ['spawnLightning', 'lightning', 'spawnArcs'],
      shield: ['spawnShield', 'spawnBlockShield', 'shield'],
    };

    for (const fn of methodMap[kind] ?? []) {
      if (typeof p[fn] === 'function') {
        p[fn](x, y, opts);
        return;
      }
    }
    if (typeof p.emit === 'function') {
      p.emit(kind, x, y, opts);
    } else if (typeof p.spawn === 'function') {
      p.spawn(kind, x, y, opts);
    }
  }

  #dispatchAudio(kind, opts) {
    const a = this.audio;
    if (!a) return;

    const methodMap = {
      hit: ['playHit', 'hit'],
      block: ['playBlock', 'block', 'playGuard'],
      parry: ['playParry', 'playBlock'],
      fireball: ['playFireball', 'playWhoosh'],
      clash: ['playClash', 'playParry'],
      super: ['playSuper', 'super', 'playHit'],
      counter: ['playCounter', 'playHit'],
      ko: ['playKO', 'ko', 'playHeavyHit'],
    };

    for (const fn of methodMap[kind] ?? []) {
      if (typeof a[fn] === 'function') {
        a[fn](opts?.pitch ?? 1.0, opts);
        return;
      }
    }
    if (typeof a.play === 'function') {
      a.play(kind, opts);
    }
  }
}
