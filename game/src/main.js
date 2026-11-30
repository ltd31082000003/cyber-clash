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
    this.roundEnding = false;
    this.matchOver = false;
    this.lastTime = 0;

    // Check if in screenshot staging mode
    if (this.shot) {
      this.setupScreenshotMode(this.shot);
    } else {
      this.startRound(1);
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    // Rematch listener on Space / Enter when match ends
    window.addEventListener('keydown', (e) => {
      audio.ensureContext();
      if (this.matchOver && (e.code === 'Space' || e.code === 'Enter')) {
        this.f1.roundsWon = 0;
        this.f2.roundsWon = 0;
        this.matchOver = false;
        this.startRound(1);
      }
    });
    window.addEventListener('click', () => audio.ensureContext(), { once: true });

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
    this.roundEnding = false;
    this.f1.resetRound(380, true);
    this.f2.resetRound(900, false);
    const roundTitle = num >= 3 ? 'FINAL ROUND' : `ROUND ${num}`;
    this.ui.showBanner(roundTitle, 'FIGHT!', '#ffe600');
  }

  update(dt = 1) {
    if (this.shot) return; // Freeze in screenshot mode

    this.stage.update(dt);
    this.effects.update(dt);
    this.ui.update(dt);

    // Only update controls and combat if round is active
    if (!this.roundEnding && !this.matchOver) {
      this.input.updateP1(this.f1, this.f2);
      this.input.updateP2(this.f2, this.f1, this.rng);
      this.combat.update(dt, this.f1, this.f2);

      // Timer countdown
      if (this.roundTimer > 0 && this.f1.health > 0 && this.f2.health > 0) {
        this.roundTimer -= 0.016 * dt;
        if (this.roundTimer <= 0) {
          this.roundTimer = 0;
          this.handleTimeUp();
        }
      }
    }

    // Update fighters (physics/animations continue smoothly)
    this.f1.update(dt);
    this.f2.update(dt);

    // Round end detection
    if ((this.f1.health <= 0 || this.f2.health <= 0) && !this.roundEnding && !this.matchOver) {
      this.roundEnding = true;
      this.handleRoundEnd();
    }
  }

  handleRoundEnd() {
    let winner = null;
    if (this.f1.health <= 0 && this.f2.health <= 0) {
      // Double KO
      this.f1.roundsWon += 1;
      this.f2.roundsWon += 1;
      this.ui.showBanner('DOUBLE K.O.', 'DRAW ROUND', '#ffe600');
    } else if (this.f1.health <= 0 && this.f2.health > 0) {
      this.f2.roundsWon += 1;
      winner = 'VOLT';
      this.ui.showBanner('K.O.', 'VOLT WINS ROUND', '#00d2ff');
    } else if (this.f2.health <= 0 && this.f1.health > 0) {
      this.f1.roundsWon += 1;
      winner = 'KAI';
      this.ui.showBanner('K.O.', 'KAI WINS ROUND', '#ff2a55');
    }

    this.checkMatchProgression();
  }

  handleTimeUp() {
    this.roundEnding = true;
    if (this.f1.health > this.f2.health) {
      this.f1.roundsWon += 1;
      this.ui.showBanner('TIME UP', 'KAI WINS ROUND', '#ff2a55');
    } else if (this.f2.health > this.f1.health) {
      this.f2.roundsWon += 1;
      this.ui.showBanner('TIME UP', 'VOLT WINS ROUND', '#00d2ff');
    } else {
      this.ui.showBanner('TIME UP', 'DRAW', '#ffe600');
    }

    this.checkMatchProgression();
  }

  checkMatchProgression() {
    if (this.f1.roundsWon >= MATCH.ROUNDS_TO_WIN || this.f2.roundsWon >= MATCH.ROUNDS_TO_WIN) {
      this.matchOver = true;
      const matchWinner = this.f1.roundsWon >= MATCH.ROUNDS_TO_WIN ? 'KAI' : 'VOLT';
      setTimeout(() => {
        this.ui.showBanner('VICTORY!', `${matchWinner} WINS MATCH — PRESS SPACE`, '#ffe600');
      }, 1500);
    } else {
      setTimeout(() => {
        this.startRound(this.roundNum + 1);
      }, 2500);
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
    this.ui.render(this.ctx, this.f1, this.f2, this.roundTimer, this.roundNum, this.combat);

    this.ctx.restore();
  }

  loop(timestamp = 0) {
    if (!this.lastTime) this.lastTime = timestamp;
    const elapsedMs = timestamp - this.lastTime;
    this.lastTime = timestamp;

    // Normalised delta time clamped between 0.5 and 1.5 to guarantee uniform 60fps simulation
    const dt = Math.max(0.5, Math.min(1.5, elapsedMs / 16.667)) || 1.0;

    this.update(dt);
    this.render();
    requestAnimationFrame(this.loop);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new GameApp();
});
