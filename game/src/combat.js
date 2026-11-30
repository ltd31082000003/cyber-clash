// Combat Engine: Collision Detection, Hitstop, Block Verification & Damage Resolution
import { audio } from './audio.js';
import { PHYSICS, FIGHTER_IDS } from './config.js';
import { STATES } from './fighter.js';

export class CombatEngine {
  constructor(effects) {
    this.effects = effects;
    this.p1Combo = 0;
    this.p2Combo = 0;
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

  update(dt, f1, f2) {
    // Decay combo timers if no hit occurs
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.p1Combo = 0;
        this.p2Combo = 0;
      }
    }

    // Process hits from F1 -> F2
    this.resolveAttack(f1, f2, (combo) => (this.p1Combo = combo));

    // Process hits from F2 -> F1
    this.resolveAttack(f2, f1, (combo) => (this.p2Combo = combo));

    // Ensure fighters face each other when not mid-attack or KO
    if (f1.state !== STATES.ATTACK && f1.state !== STATES.KO && f2.state !== STATES.KO) {
      f1.facing = f1.x < f2.x ? 1 : -1;
    }
    if (f2.state !== STATES.ATTACK && f2.state !== STATES.KO && f1.state !== STATES.KO) {
      f2.facing = f2.x < f1.x ? 1 : -1;
    }
  }

  resolveAttack(attacker, defender, setCombo) {
    const hitbox = attacker.getActiveHitbox();
    if (!hitbox || attacker.hasHitOpponent) return;

    const hurtbox = defender.getHurtbox();
    if (this.checkOverlap(hitbox, hurtbox)) {
      attacker.hasHitOpponent = true;
      const move = hitbox.move;

      // Determine if defender is blocking:
      // Defender blocks if holding away from attacker
      const isBlocking = defender.state === STATES.BLOCK;

      // Resolve hit
      const result = defender.takeDamage(move.damage, move.knockback, move.hitstun, isBlocking);

      // Hit position
      const hitX = (hitbox.x + hitbox.w / 2 + hurtbox.x + hurtbox.w / 2) / 2;
      const hitY = (hitbox.y + hitbox.h / 2 + hurtbox.y + hurtbox.h / 2) / 2;

      // Hitstop frames (Impact freeze for both fighters)
      const hitstop = move.isSuper
        ? PHYSICS.HITSTOP_SUPER
        : move.damage > 100
        ? PHYSICS.HITSTOP_HEAVY
        : PHYSICS.HITSTOP_LIGHT;

      attacker.hitstopFrames = hitstop;
      defender.hitstopFrames = hitstop;

      if (result.blocked) {
        // Blocked impact
        audio.playBlock();
        this.effects.spawnBlockSparks(hitX, hitY);
        this.effects.spawnText(hitX, hitY - 30, 'BLOCKED', '#38bdf8', 18);
        this.effects.addTrauma(0.15);
      } else {
        // Successful hit
        attacker.superMeter = Math.min(100, attacker.superMeter + move.superGain);

        // Combo increment
        this.comboTimer = 75; // frames
        const currentCombo = (attacker.id === FIGHTER_IDS.KAI ? this.p1Combo : this.p2Combo) + 1;
        setCombo(currentCombo);

        if (currentCombo > 1) {
          const comboTitle = currentCombo >= 4 ? `COMBO x${currentCombo} OVERDRIVE!` : `COMBO x${currentCombo}`;
          this.effects.spawnText(hitX, hitY - 40, comboTitle, '#ffe600', 24);
        }

        // Sound effects
        if (move.isSuper) {
          audio.playSuper();
          this.effects.addTrauma(0.85);
        } else if (move.damage > 100) {
          audio.playHeavyHit();
          this.effects.addTrauma(0.45);
        } else {
          audio.playLightHit();
          this.effects.addTrauma(0.2);
        }

        // Particle effects
        if (attacker.id === FIGHTER_IDS.KAI) {
          audio.playSlash();
          this.effects.spawnHitSparks(hitX, hitY, '#ff2a55', 22);
          this.effects.spawnSlashTrail(attacker.x, attacker.y - 70, 75, -Math.PI * 0.4, Math.PI * 0.6, '#ff2a55');
        } else {
          audio.playThunder();
          this.effects.spawnHitSparks(hitX, hitY, '#00d2ff', 24);
          this.effects.spawnLightning(attacker.x + 20, attacker.y - 60, defender.x, defender.y - 60, '#00d2ff');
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
