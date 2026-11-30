// Main Application Entry Point & Game Loop
import { CANVAS_WIDTH, CANVAS_HEIGHT, FIGHTER_IDS, MATCH } from './config.js';
import { PRNG } from './random.js';
import { audio } from './audio.js';
import { CyberpunkStage } from './stage.js';
import { EffectsManager } from './effects.js';
import { Fighter, STATES } from './fighter.js';
import { CombatEngine } from './combat.js';
import { InputController } from './input.js';
import { UIRenderer } from './ui.js';
import { stageScreenshot } from './shots.js';

class GameApp {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');

    // Parse URL query params
    const params = new URLSearchParams(window.location.search);
    const seed = parseInt(params.get('seed') || '1337', 10);
    this.shot = params.get('shot');

    this.rng = new PRNG(seed);
    this.stage = new CyberpunkStage(this.rng);
    this.effects = new EffectsManager(this.rng);
    this.combat = new CombatEngine(this.effects);
    this.input = new InputController();
    this.ui = new UIRenderer();

    // Fighters
    this.f1 = new Fighter(FIGHTER_IDS.KAI, 380, true);
    this.f2 = new Fighter(FIGHTER_IDS.VOLT, 900, false);

    this.roundTimer = MATCH.ROUND_TIME;
    this.roundNum = 1;
    this.matchOver = false;

    // Check if in screenshot staging mode
    if (this.shot) {
      this.setupScreenshotMode(this.shot);
    } else {
      this.startRound(1);
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    // Audio unlock on first user interaction
    window.addEventListener('click', () => audio.ensureContext(), { once: true });
    window.addEventListener('keydown', () => audio.ensureContext(), { once: true });

    // Expose for automation
    window.__cyberClash = this;
  }

  setupScreenshotMode(shotName) {
    stageScreenshot(shotName, this);
    this.render();
  }

  startRound(num) {
    this.roundNum = num;
    this.roundTimer = MATCH.ROUND_TIME;
    this.f1.resetRound(380, true);
    this.f2.resetRound(900, false);
    const roundTitle = num === 3 ? 'FINAL ROUND' : `ROUND ${num}`;
    this.ui.showBanner(roundTitle, 'FIGHT!', '#ffe600');
  }

  update(dt = 1) {
    if (this.shot) return; // Freeze in screenshot mode

    this.stage.update(dt);
    this.effects.update(dt);
    this.ui.update(dt);

    // Update controls
    this.input.updateP1(this.f1, this.f2);
    this.input.updateP2(this.f2, this.f1, this.rng);

    // Update fighters
    this.f1.update(dt);
    this.f2.update(dt);

    // Combat resolution
    this.combat.update(dt, this.f1, this.f2);

    // Timer countdown
    if (this.roundTimer > 0 && this.f1.health > 0 && this.f2.health > 0) {
      this.roundTimer -= 0.016 * dt;
      if (this.roundTimer <= 0) {
        this.roundTimer = 0;
        this.handleTimeUp();
      }
    }

    // Round end detection
    if ((this.f1.health <= 0 || this.f2.health <= 0) && !this.matchOver) {
      this.handleRoundEnd();
    }
  }

  handleRoundEnd() {
    if (this.f1.health <= 0 && this.f2.health > 0) {
      this.f2.roundsWon += 1;
      this.ui.showBanner('K.O.', 'VOLT WINS ROUND', '#00d2ff');
    } else if (this.f2.health <= 0 && this.f1.health > 0) {
      this.f1.roundsWon += 1;
      this.ui.showBanner('K.O.', 'KAI WINS ROUND', '#ff2a55');
    }

    if (this.f1.roundsWon >= MATCH.ROUNDS_TO_WIN || this.f2.roundsWon >= MATCH.ROUNDS_TO_WIN) {
      this.matchOver = true;
      const winner = this.f1.roundsWon >= MATCH.ROUNDS_TO_WIN ? 'KAI' : 'VOLT';
      setTimeout(() => {
        this.ui.showBanner('VICTORY!', `${winner} WINS MATCH`, '#ffe600');
      }, 1500);
    } else {
      setTimeout(() => {
        this.startRound(this.roundNum + 1);
      }, 2500);
    }
  }

  handleTimeUp() {
    if (this.f1.health > this.f2.health) {
      this.f1.roundsWon += 1;
      this.ui.showBanner('TIME UP', 'KAI WINS ROUND', '#ff2a55');
    } else if (this.f2.health > this.f1.health) {
      this.f2.roundsWon += 1;
      this.ui.showBanner('TIME UP', 'VOLT WINS ROUND', '#00d2ff');
    } else {
      this.ui.showBanner('TIME UP', 'DRAW', '#ffe600');
    }
  }

  render() {
    this.ctx.save();

    // Screen Shake Offset
    this.ctx.translate(this.effects.shakeOffsetX, this.effects.shakeOffsetY);

    // 1. Stage Background
    this.stage.render(this.ctx);

    // 2. Fighters
    this.f1.render(this.ctx);
    this.f2.render(this.ctx);

    // 3. Dynamic Visual Effects (Sparks, Slashes, Lightning)
    this.effects.render(this.ctx);

    // 4. Arcade HUD & Overlays
    this.ui.render(this.ctx, this.f1, this.f2, this.roundTimer, this.roundNum);

    this.ctx.restore();
  }

  loop() {
    this.update(1);
    this.render();
    requestAnimationFrame(this.loop);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new GameApp();
});
