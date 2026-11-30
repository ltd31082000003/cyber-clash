// Combat Engine: Collision Detection, Hitstop, Block Verification & Damage Resolution
import { audio } from './audio.js';
import { CANVAS_WIDTH, PHYSICS, FIGHTER_IDS, COMBO_SCALING, getComboMultiplier } from './config.js';
import { STATES } from './fighter.js';
import { MOVE_TYPES } from './moves.js';

export class CombatEngine {
  constructor(effects) {
    this.effects = effects;
    this.p1Combo = 0;
    this.p2Combo = 0;
    this.p1ComboTimer = 0;
    this.p2ComboTimer = 0;
    this.comboTimer = 0;
  }

  // AABB Overlap check
  checkOverlap(boxA, boxB) {
    return (
      boxA.x < boxB.x + boxB.w &&
      boxA.x + boxA.w > boxB.x &&
      boxA.y < boxB.y + boxB.h &&
      boxA.y + boxA.h > boxB.y
    );
  }

  // Punchy hitstop frames by move tier: 4 light, 8 heavy/special, 16 super
  getHitstopFrames(move) {
    if (move.isSuper || move.type === MOVE_TYPES.SUPER) {
      return PHYSICS.HITSTOP_SUPER;
    }
    if (move.type === MOVE_TYPES.HEAVY || move.type === MOVE_TYPES.SPECIAL || move.damage > 100) {
      return PHYSICS.HITSTOP_HEAVY;
    }
    return PHYSICS.HITSTOP_LIGHT;
  }

  // Subtle damage scaling per consecutive combo hit
  getComboMultiplier(comboCount, isSuper = false) {
    return getComboMultiplier(comboCount, isSuper);
  }

  update(dt, f1, f2) {
    // Decay per-player combo timers independently
    if (this.p1ComboTimer > 0) {
      this.p1ComboTimer = Math.max(0, this.p1ComboTimer - dt);
      if (this.p1ComboTimer <= 0) {
        this.p1Combo = 0;
      }
    }
    if (this.p2ComboTimer > 0) {
      this.p2ComboTimer = Math.max(0, this.p2ComboTimer - dt);
      if (this.p2ComboTimer <= 0) {
        this.p2Combo = 0;
      }
    }
    this.comboTimer = Math.max(this.p1ComboTimer, this.p2ComboTimer);

    // Process hits from F1 -> F2
    this.resolveAttack(
      f1,
      f2,
      (combo) => (this.p1Combo = combo),
      (timer) => (this.p1ComboTimer = timer)
    );

    // Process hits from F2 -> F1
    this.resolveAttack(
      f2,
      f1,
      (combo) => (this.p2Combo = combo),
      (timer) => (this.p2ComboTimer = timer)
    );

    // Soft pushbox separation so fighters do not overlap on identical coordinates
    if (f1.state !== STATES.KO && f2.state !== STATES.KO && Math.abs(f1.y - f2.y) < 90) {
      const minDist = 54;
      const dx = f2.x - f1.x;
      const absDx = Math.abs(dx);
      if (absDx < minDist) {
        const push = (minDist - absDx) * 0.5;
        const dir = dx >= 0 ? 1 : -1;
        f1.x = Math.max(40 + f1.width / 2, Math.min(CANVAS_WIDTH - 40 - f1.width / 2, f1.x - dir * push));
        f2.x = Math.max(40 + f2.width / 2, Math.min(CANVAS_WIDTH - 40 - f2.width / 2, f2.x + dir * push));
      }
    }

    // Ensure fighters face each other when not mid-attack or KO
    if (f1.state !== STATES.ATTACK && f1.state !== STATES.KO && f2.state !== STATES.KO) {
      f1.facing = f1.x < f2.x ? 1 : -1;
    }
    if (f2.state !== STATES.ATTACK && f2.state !== STATES.KO && f1.state !== STATES.KO) {
      f2.facing = f2.x < f1.x ? 1 : -1;
    }
  }

  resolveAttack(attacker, defender, setCombo, setComboTimer) {
    const hitbox = attacker.getActiveHitbox();
    if (!hitbox || attacker.hasHitOpponent) return;

    const hurtbox = defender.getHurtbox();
    if (this.checkOverlap(hitbox, hurtbox)) {
      attacker.hasHitOpponent = true;
      const move = hitbox.move;

      // Determine if defender is blocking
      const isBlocking = defender.state === STATES.BLOCK;
      const wasCounterHit = !isBlocking && defender.state === STATES.ATTACK && defender.currentMove && !defender.hasHitOpponent;

      // Determine active combo count and scaled damage before applying hit
      let currentCombo = 0;
      let scaledDamage = move.damage;
      if (!isBlocking) {
        const prevCombo = attacker.id === FIGHTER_IDS.KAI ? this.p1Combo : this.p2Combo;
        currentCombo = defender.state === STATES.HITSTUN ? prevCombo + 1 : 1;
        const multiplier = this.getComboMultiplier(currentCombo, move.isSuper);
        scaledDamage = Math.max(1, Math.round(move.damage * multiplier));
      }

      // Resolve hit
      const result = defender.takeDamage(scaledDamage, move.knockback, move.hitstun, isBlocking, move.blockstun);

      // Hit position
      const hitX = (hitbox.x + hitbox.w / 2 + hurtbox.x + hurtbox.w / 2) / 2;
      const hitY = (hitbox.y + hitbox.h / 2 + hurtbox.y + hurtbox.h / 2) / 2;

      // Hitstop frames (Impact freeze for both fighters)
      const hitstop = this.getHitstopFrames(move);
      attacker.hitstopFrames = hitstop;
      defender.hitstopFrames = hitstop;

      if (result.blocked) {
        // Blocked impact resets attacker's active combo
        setCombo(0);
        setComboTimer(0);
        audio.playBlock();
        this.effects.spawnBlockSparks(hitX, hitY);
        this.effects.spawnText(hitX, hitY - 30, 'BLOCKED', '#38bdf8', 18);
        this.effects.addTrauma(0.15);
      } else {
        // Successful hit
        attacker.superMeter = Math.min(100, attacker.superMeter + move.superGain);

        // Combo increment & refresh display timer
        setCombo(currentCombo);
        setComboTimer(COMBO_SCALING.COMBO_WINDOW_FRAMES);
        this.comboTimer = Math.max(this.p1ComboTimer, this.p2ComboTimer);

        // Floating damage & counter callouts
        const dmgColor = move.isSuper || move.damage > 100 ? '#ffe600' : '#f87171';
        this.effects.spawnText(hitX, hitY - 20, `-${result.damage} HP`, dmgColor, 18);
        if (wasCounterHit) {
          this.effects.spawnText(hitX, hitY - 50, 'COUNTER!', '#ffe600', 22);
        }

        const fxColor = attacker.id === FIGHTER_IDS.KAI ? '#ff2a55' : '#00d2ff';

        // Sound effects, trauma & shockwave rings
        if (move.isSuper || move.type === MOVE_TYPES.SUPER) {
          audio.playSuper();
          this.effects.addTrauma(0.85);
          this.effects.spawnImpactRing(hitX, hitY, fxColor, 110);
        } else if (move.type === MOVE_TYPES.HEAVY || move.type === MOVE_TYPES.SPECIAL || move.damage > 100) {
          audio.playHeavyHit();
          this.effects.addTrauma(0.45);
          this.effects.spawnImpactRing(hitX, hitY, fxColor, 60);
        } else {
          audio.playLightHit();
          this.effects.addTrauma(0.2);
        }

        // Particle effects
        if (attacker.id === FIGHTER_IDS.KAI) {
          audio.playSlash();
          this.effects.spawnHitSparks(hitX, hitY, '#ff2a55', 22);
          const startAng = attacker.facing === 1 ? -Math.PI * 0.4 : Math.PI * 0.4;
          const endAng = attacker.facing === 1 ? Math.PI * 0.6 : Math.PI * 1.4;
          this.effects.spawnSlashTrail(attacker.x, attacker.y - 70, 75, startAng, endAng, '#ff2a55');
        } else {
          audio.playThunder();
          this.effects.spawnHitSparks(hitX, hitY, '#00d2ff', 24);
          this.effects.spawnLightning(
            attacker.x + 20 * attacker.facing,
            attacker.y - 60,
            defender.x,
            defender.y - 60,
            '#00d2ff'
          );
        }

        // K.O. check
        if (defender.health <= 0) {
          audio.playKO();
          this.effects.addTrauma(0.9);
          this.effects.spawnText(CANVAS_WIDTH / 2, 280, 'K.O.', '#ff2a55', 68);
        }
      }
    }
  }
}
