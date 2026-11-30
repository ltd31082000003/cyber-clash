/**
 * Combat resolution engine for CyberClash: AABB overlap, hitstop freeze frames,
 * combo proration, counter-hit detection, high/low guard checks, pushbox
 * separation, and audio/particle effect dispatching.
 */

import { HIT_TYPES, MOVE_TYPES } from './moves.js';

export const HITSTOP_FRAMES = Object.freeze({
  [MOVE_TYPES.LIGHT]: 4,
  [MOVE_TYPES.HEAVY]: 8,
  [MOVE_TYPES.SPECIAL]: 10,
  [MOVE_TYPES.SUPER]: 16,
});

export const COMBO_SCALING = Object.freeze([
  1.0,
  0.85,
  0.72,
  0.6,
  0.5,
  0.4,
  0.32,
  0.25,
  0.2,
]);

export class CombatEngine {
  /**
   * @param {object} [options]
   * @param {object} [options.audio] Audio manager instance
   * @param {object} [options.particles] Particle system instance
   * @param {number} [options.arenaLeft=40]
   * @param {number} [options.arenaRight=1240]
   */
  constructor(options = {}) {
    this.audio = options.audio ?? null;
    this.particles = options.particles ?? null;
    this.arenaLeft = options.arenaLeft ?? 40;
    this.arenaRight = options.arenaRight ?? 1240;
    this.onHit = options.onHit ?? null;
    this.onBlock = options.onBlock ?? null;
    this.onKO = options.onKO ?? null;

    this.hitstop = 0;
    this.screenShake = 0;
    this.events = [];
  }

  /**
   * Standard Axis-Aligned Bounding Box overlap check.
   * Supports both { x, y, w, h } and { x, y, width, height }.
   */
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

  /**
   * Determines whether the defender blocks an incoming attack based on state,
   * directional input, and high/low/overhead attack properties.
   */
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

  /**
   * Resolves an active attack hitbox from attacker against defender's hurtbox.
   */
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
      return this.#applyBlock(attacker, defender, move, hitstopFrames, contactX, contactY);
    }
    return this.#applyHit(attacker, defender, move, hitstopFrames, contactX, contactY);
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

    this.#emitHitEffects(attacker, defender, move, x, y, isCounter, ko);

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

  #emitHitEffects(attacker, defender, move, x, y, isCounter, ko) {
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

    const audioKind = ko ? 'ko' : move.type === MOVE_TYPES.SUPER ? 'super' : isCounter ? 'counter' : 'hit';
    this.#dispatchAudio(audioKind, {
      pitch: move.pitch,
      heavy: move.type === MOVE_TYPES.HEAVY || move.type === MOVE_TYPES.SUPER,
      move,
      attacker,
      defender,
    });
  }

  /**
   * Separates overlapping fighter body pushboxes cleanly while respecting arena walls.
   */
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

    // If one fighter hit a wall, transfer remaining separation to the other fighter.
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

  /**
   * Advances combat by one tick: processes hitstop freeze frames, pushbox separation,
   * mutual attack resolution, and combo reset tracking.
   */
  update(arg1, arg2, arg3, arg4) {
    const f1 = (typeof arg1 === 'number') ? arg2 : arg1;
    const f2 = (typeof arg1 === 'number') ? arg3 : arg2;
    const arenaLeft = (typeof arg1 === 'number') ? (arg4 ?? this.arenaLeft) : (arg3 ?? this.arenaLeft);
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

    this.resolveAttack(f1, f2);
    this.resolveAttack(f2, f1);

    this.#syncComboState(f1, f2);
    this.#syncComboState(f2, f1);

    return {
      frozen: false,
      hitstop: this.hitstop,
      screenShake: this.screenShake,
      events: this.events,
    };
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
