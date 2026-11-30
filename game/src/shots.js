// Deterministic Scene Stager for the 4 Bounty Screenshots
import { CANVAS_WIDTH, GROUND_Y, FIGHTER_IDS } from './config.js';
import { STATES } from './fighter.js';

export function stageScreenshot(sceneName, world) {
  const { f1, f2, stage, effects, ui, combat } = world;

  // Clear previous particles
  effects.particles = [];
  effects.floatingTexts = [];
  effects.lightningArcs = [];
  effects.slashTrails = [];
  effects.trauma = 0;

  switch (sceneName) {
    case 'clash':
    case '1-clash':
      // Scene 1 (Cover): Mid-air clash with spark explosion, "FIGHT!" banner
      world.roundTimer = 99;
      world.roundNum = 1;
      ui.showBanner('ROUND 1', 'FIGHT!', '#ffe600');
      ui.bannerAlpha = 1.0;

      f1.x = 560;
      f1.y = GROUND_Y - 45;
      f1.facing = 1;
      f1.state = STATES.ATTACK;
      f1.currentMove = f1.moves.heavy;
      f1.stateFrame = 9;

      f2.x = 720;
      f2.y = GROUND_Y - 45;
      f2.facing = -1;
      f2.state = STATES.ATTACK;
      f2.currentMove = f2.moves.heavy;
      f2.stateFrame = 8;

      // Clash sparks at center point
      effects.spawnHitSparks(640, GROUND_Y - 100, '#ffe600', 45);
      effects.spawnHitSparks(640, GROUND_Y - 100, '#ff2a55', 25);
      effects.spawnHitSparks(640, GROUND_Y - 100, '#00d2ff', 25);
      effects.spawnSlashTrail(570, GROUND_Y - 90, 85, -Math.PI * 0.3, Math.PI * 0.5, '#ff2a55');
      effects.spawnLightning(640, GROUND_Y - 100, 720, GROUND_Y - 90, '#00d2ff', 5);
      break;

    case 'combo':
    case '2-combo':
      // Scene 2: Kai executing a 4-hit combo, Volt in hitstun recoil
      world.roundTimer = 84;
      world.roundNum = 1;
      ui.bannerAlpha = 0;

      f1.x = 600;
      f1.y = GROUND_Y;
      f1.facing = 1;
      f1.state = STATES.ATTACK;
      f1.currentMove = f1.moves.light;
      f1.stateFrame = 4;
      f1.superMeter = 65;

      f2.x = 710;
      f2.y = GROUND_Y;
      f2.facing = -1;
      f2.state = STATES.HITSTUN;
      f2.stateFrame = 12;
      f2.flashWhiteFrames = 3;
      f2.health = 680;
      f2.displayedHealth = 760;
      f2.superMeter = 40;

      combat.p1Combo = 4;
      effects.spawnHitSparks(680, GROUND_Y - 80, '#ff2a55', 30);
      effects.spawnSlashTrail(600, GROUND_Y - 70, 80, -Math.PI * 0.4, Math.PI * 0.4, '#ff2a55');
      effects.spawnText(690, GROUND_Y - 130, 'COMBO x4 OVERDRIVE!', '#ffe600', 26);
      effects.spawnText(710, GROUND_Y - 80, '-55 HP', '#ef4444', 18);
      break;

    case 'super':
    case '3-super':
      // Scene 3: Volt Unleashing Super Plasma Overdrive!
      world.roundTimer = 72;
      world.roundNum = 2;
      f1.roundsWon = 1;
      ui.showBanner('SUPER OVERDRIVE', 'THUNDER APOCALYPSE', '#00d2ff');
      ui.bannerAlpha = 0.95;

      f1.x = 420;
      f1.y = GROUND_Y - 50;
      f1.facing = 1;
      f1.state = STATES.HITSTUN;
      f1.stateFrame = 25;
      f1.health = 540;
      f1.displayedHealth = 610;
      f1.flashWhiteFrames = 3;

      f2.x = 640;
      f2.y = GROUND_Y;
      f2.facing = -1;
      f2.state = STATES.ATTACK;
      f2.currentMove = f2.moves.super;
      f2.stateFrame = 14;
      f2.superMeter = 100;

      // Massive lightning storm
      effects.spawnLightning(640, GROUND_Y - 60, 420, GROUND_Y - 80, '#00d2ff', 8);
      effects.spawnLightning(640, GROUND_Y - 70, 380, GROUND_Y - 50, '#38bdf8', 7);
      effects.spawnLightning(640, GROUND_Y - 80, 500, GROUND_Y - 120, '#ffffff', 6);
      effects.spawnHitSparks(420, GROUND_Y - 70, '#00d2ff', 40);
      effects.spawnHitSparks(640, GROUND_Y - 50, '#38bdf8', 25);
      effects.spawnText(440, GROUND_Y - 140, 'CRITICAL HIT!', '#00d2ff', 28);
      break;

    case 'ko':
    case '4-ko':
      // Scene 4: Dramatic K.O. Finisher! Kai victorious, Volt defeated
      world.roundTimer = 46;
      world.roundNum = 2;
      f1.roundsWon = 2;
      ui.showBanner('K.O.', 'WINNER: KAI (CYBER-RONIN)', '#ff2a55');
      ui.bannerAlpha = 1.0;

      f1.x = 480;
      f1.y = GROUND_Y;
      f1.facing = 1;
      f1.state = STATES.IDLE;
      f1.superMeter = 85;

      f2.x = 820;
      f2.y = GROUND_Y;
      f2.facing = -1;
      f2.state = STATES.KO;
      f2.health = 0;
      f2.displayedHealth = 0;

      effects.spawnHitSparks(820, GROUND_Y - 20, '#ff2a55', 20);
      effects.spawnText(CANVAS_WIDTH / 2, 220, 'PERFECT VICTORY', '#ffe600', 32);
      break;

    default:
      break;
  }
}
