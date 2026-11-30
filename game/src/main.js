// Main Application Entry Point & Deterministic 60FPS Game Loop
import { CANVAS_WIDTH, CANVAS_HEIGHT, FIGHTER_IDS, GROUND_Y, MATCH } from './config.js';
import { PRNG } from './random.js';
import { audio } from './audio.js';
import { CyberpunkStage } from './stage.js';
import { EffectsManager } from './effects.js';
import { Fighter, STATES } from './fighter.js';
import { CombatEngine } from './combat.js';
import { InputController } from './input.js';
import { UIRenderer } from './ui.js';
import { stageScreenshot } from './shots.js';

export class GameApp {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');

    const params = new URLSearchParams(window.location.search);
    const seed = parseInt(params.get('seed') || '1337', 10);
    this.shot = params.get('shot');

    this.rng = new PRNG(seed);
    this.stage = new CyberpunkStage(this.rng);
    this.effects = new EffectsManager(this.rng);
    this.combat = new CombatEngine({ audio, particles: this.effects });
    this.input = new InputController();
    this.ui = new UIRenderer({ width: CANVAS_WIDTH, height: CANVAS_HEIGHT });

    this.f1 = new Fighter({ id: FIGHTER_IDS.KAI, x: 380, facing: 1, groundY: GROUND_Y });
    this.f2 = new Fighter({ id: FIGHTER_IDS.VOLT, x: 900, facing: -1, groundY: GROUND_Y });

    this.roundTimer = MATCH.ROUND_TIME;
    this.roundNum = 1;
    this.roundEnding = false;
    this.matchOver = false;
    this.phaseTimer = 0;
    this.pendingAction = null;
    this.lastTime = 0;

    if (this.shot) {
      this.setupScreenshotMode(this.shot);
    } else {
      this.startRound(1);
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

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
    this.phaseTimer = 0;
    this.pendingAction = null;
    this.combat.clearProjectiles();
    this.effects.clear();
    this.f1.reset(380, 1, num > 1);
    this.f2.reset(900, -1, num > 1);
    const roundTitle = num >= 3 ? 'FINAL ROUND' : `ROUND ${num}`;
    this.ui.showBanner(roundTitle, 'FIGHT!', '#38bdf8');
  }

  update(dt = 1) {
    if (this.shot) return;

    this.stage.update(dt);
    this.effects.update(dt);
    this.ui.update(dt / 60);

    if (this.phaseTimer > 0) {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0 && this.pendingAction) {
        const fn = this.pendingAction;
        this.pendingAction = null;
        fn();
      }
    }

    if (!this.roundEnding && !this.matchOver) {
      const combatState = this.combat.update(this.f1, this.f2);
      if (combatState.screenShake > 0) {
        this.effects.addTrauma(Math.min(0.45, combatState.screenShake * 0.04));
      }

      if (!combatState.frozen) {
        const p1In = this.input.getP1Input();
        const p2In = this.input.getP2Input(this.f2, this.f1, this.rng, this.combat.projectiles);
        this.f1.update(p1In, this.f2);
        this.f2.update(p2In, this.f1);

        if (this.roundTimer > 0 && this.f1.health > 0 && this.f2.health > 0) {
          this.roundTimer = Math.max(0, this.roundTimer - dt / 60);
          if (this.roundTimer <= 0) {
            this.handleTimeUp();
          }
        }
      }
    } else {
      // Keep physics/poses settling during KO & victory freeze
      this.f1.update({}, this.f2);
      this.f2.update({}, this.f1);
    }

    if ((this.f1.health <= 0 || this.f2.health <= 0) && !this.roundEnding && !this.matchOver) {
      this.roundEnding = true;
      this.handleRoundEnd();
    }
  }

  handleRoundEnd() {
    if (this.f1.health <= 0 && this.f2.health <= 0) {
      this.f1.roundsWon += 1;
      this.f2.roundsWon += 1;
      this.f1.setState(STATES.KO);
      this.f2.setState(STATES.KO);
      this.ui.showBanner('DOUBLE K.O.', 'DRAW ROUND', '#fde047');
    } else if (this.f1.health <= 0) {
      this.f2.roundsWon += 1;
      this.f1.setState(STATES.KO);
      this.f2.setState(STATES.VICTORY);
      this.ui.showBanner('K.O.', 'VOLT WINS ROUND', '#00d2ff');
    } else {
      this.f1.roundsWon += 1;
      this.f2.setState(STATES.KO);
      this.f1.setState(STATES.VICTORY);
      this.ui.showBanner('K.O.', 'KAI WINS ROUND', '#ff2a55');
    }

    this.checkMatchProgression();
  }

  handleTimeUp() {
    this.roundEnding = true;
    if (this.f1.health > this.f2.health) {
      this.f1.roundsWon += 1;
      this.f1.setState(STATES.VICTORY);
      this.ui.showBanner('TIME UP', 'KAI WINS ROUND', '#ff2a55');
    } else if (this.f2.health > this.f1.health) {
      this.f2.roundsWon += 1;
      this.f2.setState(STATES.VICTORY);
      this.ui.showBanner('TIME UP', 'VOLT WINS ROUND', '#00d2ff');
    } else {
      this.ui.showBanner('TIME UP', 'DRAW', '#fde047');
    }

    this.checkMatchProgression();
  }

  checkMatchProgression() {
    if (this.f1.roundsWon >= MATCH.ROUNDS_TO_WIN || this.f2.roundsWon >= MATCH.ROUNDS_TO_WIN) {
      this.matchOver = true;
      const matchWinner = this.f1.roundsWon >= MATCH.ROUNDS_TO_WIN ? 'KAI' : 'VOLT';
      const winColor = matchWinner === 'KAI' ? '#ff2a55' : '#00d2ff';
      this.phaseTimer = 90;
      this.pendingAction = () => {
        this.ui.showBanner('VICTORY!', `${matchWinner} WINS MATCH — PRESS SPACE`, winColor, true);
      };
    } else {
      this.phaseTimer = 140;
      this.pendingAction = () => {
        this.startRound(this.roundNum + 1);
      };
    }
  }

  render() {
    this.ctx.save();
    this.ctx.translate(this.effects.shakeOffsetX, this.effects.shakeOffsetY);

    this.stage.render(this.ctx);
    this.effects.renderBackgroundFlash(this.ctx, CANVAS_WIDTH, CANVAS_HEIGHT);

    this.f1.render(this.ctx);
    this.f2.render(this.ctx);
    this.combat.renderProjectiles(this.ctx);

    this.effects.render(this.ctx);
    this.ui.render(this.ctx, this.f1, this.f2, this.roundTimer, this.roundNum);

    this.ctx.restore();
  }

  loop(timestamp = 0) {
    if (!this.lastTime) this.lastTime = timestamp;
    const elapsedMs = timestamp - this.lastTime;
    this.lastTime = timestamp;

    const dt = Math.max(0.5, Math.min(1.5, elapsedMs / 16.667)) || 1.0;
    this.update(dt);
    this.render();
    requestAnimationFrame(this.loop);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new GameApp();
});
