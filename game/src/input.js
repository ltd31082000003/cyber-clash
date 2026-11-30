// Input Controller: Keyboard Input Handling & Intelligent CPU Opponent
import { STATES } from './fighter.js';
import { PHYSICS } from './config.js';

export class InputController {
  constructor() {
    this.keys = new Set();
    this.cpuEnabled = true; // P2 controlled by CPU if no local P2 keys pressed
    this.lastP2InputTime = 0;

    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      // Check if user is actively controlling P2
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyJ', 'KeyK', 'KeyL'].includes(e.code)) {
        this.cpuEnabled = false;
        this.lastP2InputTime = Date.now();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  isDown(code) {
    return this.keys.has(code);
  }

  // Handle Player 1 (Kai)
  updateP1(fighter, opponent) {
    if (fighter.state === STATES.ATTACK || fighter.state === STATES.HITSTUN || fighter.state === STATES.KO) return;

    // Attacks
    if (this.isDown('KeyH')) {
      fighter.startMove('super');
      return;
    }
    if (this.isDown('KeyG')) {
      fighter.startMove('heavy');
      return;
    }
    if (this.isDown('KeyF')) {
      fighter.startMove('light');
      return;
    }
    if (this.isDown('KeyR')) {
      fighter.startMove('special');
      return;
    }

    // Blocking (Holding S or holding away from opponent)
    const holdingBack = (fighter.facing === 1 && this.isDown('KeyA')) || (fighter.facing === -1 && this.isDown('KeyD'));
    if (this.isDown('KeyS') || holdingBack) {
      fighter.state = STATES.BLOCK;
      fighter.vx = 0;
      return;
    }

    // Jump
    if (this.isDown('KeyW') && fighter.y >= 580) {
      fighter.state = STATES.JUMP;
      fighter.vy = PHYSICS.JUMP_IMPULSE;
      return;
    }

    // Movement
    if (this.isDown('KeyA')) {
      fighter.state = STATES.WALK;
      fighter.vx = -PHYSICS.WALK_SPEED;
    } else if (this.isDown('KeyD')) {
      fighter.state = STATES.WALK;
      fighter.vx = PHYSICS.WALK_SPEED;
    } else {
      if (fighter.state === STATES.WALK || fighter.state === STATES.BLOCK) {
        fighter.state = STATES.IDLE;
      }
    }
  }

  // Handle Player 2 (Volt) - Human or CPU
  updateP2(fighter, opponent, rng) {
    if (fighter.state === STATES.ATTACK || fighter.state === STATES.HITSTUN || fighter.state === STATES.KO) return;

    if (!this.cpuEnabled) {
      // Human Player 2 (Arrow keys + J/K/L/U)
      if (this.isDown('KeyL')) {
        fighter.startMove('super');
        return;
      }
      if (this.isDown('KeyK')) {
        fighter.startMove('heavy');
        return;
      }
      if (this.isDown('KeyJ')) {
        fighter.startMove('light');
        return;
      }
      if (this.isDown('KeyU')) {
        fighter.startMove('special');
        return;
      }

      const holdingBack = (fighter.facing === 1 && this.isDown('ArrowLeft')) || (fighter.facing === -1 && this.isDown('ArrowRight'));
      if (this.isDown('ArrowDown') || holdingBack) {
        fighter.state = STATES.BLOCK;
        fighter.vx = 0;
        return;
      }

      if (this.isDown('ArrowUp') && fighter.y >= 580) {
        fighter.state = STATES.JUMP;
        fighter.vy = PHYSICS.JUMP_IMPULSE;
        return;
      }

      if (this.isDown('ArrowLeft')) {
        fighter.state = STATES.WALK;
        fighter.vx = -PHYSICS.WALK_SPEED;
      } else if (this.isDown('ArrowRight')) {
        fighter.state = STATES.WALK;
        fighter.vx = PHYSICS.WALK_SPEED;
      } else {
        if (fighter.state === STATES.WALK || fighter.state === STATES.BLOCK) {
          fighter.state = STATES.IDLE;
        }
      }
    } else {
      // Intelligent CPU Opponent
      this.updateCPU(fighter, opponent, rng);
    }
  }

  // Tactical CPU logic
  updateCPU(cpu, player, rng) {
    const dist = Math.abs(cpu.x - player.x);
    const opponentAttacking = player.state === STATES.ATTACK;

    // 1. Reactive Block: if player attacks and CPU is in range, 65% chance to block
    if (opponentAttacking && dist < 140) {
      if (rng.next() < 0.65) {
        cpu.state = STATES.BLOCK;
        cpu.vx = 0;
        return;
      }
    }

    // 2. Super Unleash: if Super meter full and in range
    if (cpu.superMeter >= 100 && dist < 160 && rng.next() < 0.25) {
      cpu.startMove('super');
      return;
    }

    // 3. Close Range Combat
    if (dist < 110) {
      const roll = rng.next();
      if (roll < 0.28) {
        cpu.startMove('light');
      } else if (roll < 0.55) {
        cpu.startMove('heavy');
      } else if (roll < 0.70) {
        cpu.startMove('special');
      } else if (roll < 0.85) {
        // Step back
        cpu.state = STATES.WALK;
        cpu.vx = cpu.facing === 1 ? -PHYSICS.WALK_SPEED : PHYSICS.WALK_SPEED;
      } else {
        cpu.state = STATES.BLOCK;
      }
      return;
    }

    // 4. Mid Range Approach / Jump
    if (dist >= 110 && dist < 280) {
      const roll = rng.next();
      if (roll < 0.12 && cpu.y >= 580) {
        // Jump attack approach
        cpu.state = STATES.JUMP;
        cpu.vy = PHYSICS.JUMP_IMPULSE;
        cpu.vx = cpu.facing === 1 ? PHYSICS.WALK_SPEED * 1.2 : -PHYSICS.WALK_SPEED * 1.2;
      } else {
        // Walk towards player
        cpu.state = STATES.WALK;
        cpu.vx = cpu.x < player.x ? PHYSICS.WALK_SPEED : -PHYSICS.WALK_SPEED;
      }
      return;
    }

    // 5. Far Range Approach
    cpu.state = STATES.WALK;
    cpu.vx = cpu.x < player.x ? PHYSICS.WALK_SPEED : -PHYSICS.WALK_SPEED;
  }
}
