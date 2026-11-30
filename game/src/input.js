// Input Controller: Pure 2-Player Keyboard Snapshot & Tactical CPU AI
import { STATES } from './fighter.js';

const P2_KEYS = new Set([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'KeyJ',
  'KeyK',
  'KeyL',
  'KeyU',
]);

export class InputController {
  constructor() {
    this.keys = new Set();
    this.cpuEnabled = true;
    this.cpuChainTimer = 0;
    this.cpuChainStep = 0;

    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', (e) => {
        this.keys.add(e.code);
        if (P2_KEYS.has(e.code)) {
          this.cpuEnabled = false;
        }
      });

      window.addEventListener('keyup', (e) => {
        this.keys.delete(e.code);
      });
    }
  }

  isDown(code) {
    return this.keys.has(code);
  }

  getP1Input() {
    const block = this.isDown('KeyS');
    return {
      left: this.isDown('KeyA'),
      right: this.isDown('KeyD'),
      up: this.isDown('KeyW'),
      down: block,
      block,
      light: this.isDown('KeyF'),
      heavy: this.isDown('KeyG'),
      special: this.isDown('KeyR'),
      super: this.isDown('KeyH'),
    };
  }

  getP2Input(cpu, player, rng, projectiles = []) {
    if (!this.cpuEnabled) {
      const block = this.isDown('ArrowDown');
      return {
        left: this.isDown('ArrowLeft'),
        right: this.isDown('ArrowRight'),
        up: this.isDown('ArrowUp'),
        down: block,
        block,
        light: this.isDown('KeyJ'),
        heavy: this.isDown('KeyK'),
        special: this.isDown('KeyU'),
        super: this.isDown('KeyL'),
      };
    }
    return this.getCPUInput(cpu, player, rng, projectiles);
  }

  getCPUInput(cpu, player, rng, projectiles = []) {
    const out = {
      left: false,
      right: false,
      up: false,
      down: false,
      block: false,
      light: false,
      heavy: false,
      special: false,
      super: false,
    };

    if (!cpu || !player || cpu.state === STATES.KO || player.state === STATES.KO) {
      return out;
    }

    const dist = Math.abs(cpu.x - player.x);
    const towardLeft = player.x < cpu.x;

    // 1. Continue 3-hit combo chain when cancelable (light -> heavy -> special)
    if (cpu.state === STATES.ATTACK && cpu.moveHasHit) {
      if (cpu.moveKey === 'light') {
        out.heavy = true;
        return out;
      }
      if (cpu.moveKey === 'heavy') {
        out.special = true;
        return out;
      }
    }

    // 2. Evade or parry incoming projectile
    const incomingProj = projectiles.find(
      (p) => p.active && p.ownerId !== cpu.id && Math.abs(p.x - cpu.x) < 190,
    );
    if (incomingProj) {
      if (cpu.isGrounded && rng.next() < 0.35) {
        out.up = true;
        out[towardLeft ? 'left' : 'right'] = true;
        return out;
      }
      if (rng.next() < 0.72) {
        out.block = true;
        return out;
      }
    }

    // 3. Reactive block / timed parry against melee swing
    if (player.state === STATES.ATTACK && dist < 145 && rng.next() < 0.6) {
      out.block = true;
      return out;
    }

    // 4. Super Overdrive when meter full and in range
    if (cpu.superMeter >= 100 && dist < 165 && rng.next() < 0.25) {
      out.super = true;
      return out;
    }

    // 5. Close range pressure & combo starter
    if (dist < 115) {
      const roll = rng.next();
      if (roll < 0.32) out.light = true;
      else if (roll < 0.56) out.heavy = true;
      else if (roll < 0.68) out.special = true;
      else if (roll < 0.82) out[towardLeft ? 'right' : 'left'] = true;
      else out.block = true;
      return out;
    }

    // 6. Mid-to-far fireball zoning & approach
    if (dist >= 240 && rng.next() < 0.045) {
      out.special = true;
      return out;
    }

    if (dist < 260 && rng.next() < 0.04 && cpu.isGrounded) {
      out.up = true;
    }
    out[towardLeft ? 'left' : 'right'] = true;
    return out;
  }
}
