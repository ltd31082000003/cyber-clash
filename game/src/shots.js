// Deterministic Scene Stager for the 4 Bounty Screenshots
import { GROUND_Y } from './config.js';
import { STATES } from './fighter.js';
import { Projectile } from './projectile.js';

export function stageScreenshot(sceneName, world) {
  const { f1, f2, effects, ui, combat } = world;

  effects.clear();
  combat.clearProjectiles();
  ui.clearAnnouncement();

  switch (sceneName) {
    case 'clash':
    case '1-clash': {
      // Scene 1 (Cover): Active mid-fight heavy clash + flying projectile + combo & EX HUD
      world.roundTimer = 58;
      world.roundNum = 2;
      f1.roundsWon = 1;
      f2.roundsWon = 0;

      f1.x = 510;
      f1.y = GROUND_Y;
      f1.facing = 1;
      f1.state = STATES.ATTACK;
      f1.currentMove = f1.moves.heavy;
      f1.moveKey = 'heavy';
      f1.moveFrame = 10;
      f1.health = 740;
      f1.displayedHealth = 845;
      f1.superMeter = 72;
      f1.comboCount = 3;
      f1.comboDamage = 218;
      f1.anchorScarf();

      f2.x = 770;
      f2.y = GROUND_Y;
      f2.facing = -1;
      f2.state = STATES.ATTACK;
      f2.currentMove = f2.moves.heavy;
      f2.moveKey = 'heavy';
      f2.moveFrame = 12;
      f2.health = 610;
      f2.displayedHealth = 745;
      f2.superMeter = 100;

      const orb = new Projectile({
        ownerId: 'volt',
        kind: 'orb',
        x: 985,
        y: GROUND_Y - 122,
        facing: -1,
        speed: 8,
        radius: 24,
        color: '#00d2ff',
        glowColor: '#e0f2fe',
      });
      orb.trail = [
        { x: 1012, y: GROUND_Y - 122 },
        { x: 1040, y: GROUND_Y - 122 },
        { x: 1068, y: GROUND_Y - 122 },
      ];
      combat.projectiles.push(orb);

      effects.spawnImpactRing(640, GROUND_Y - 126, '#fde047', 110);
      effects.spawnImpactRing(640, GROUND_Y - 126, '#ff2a55', 76);
      effects.spawnHitSparks(640, GROUND_Y - 126, '#fde047', 40);
      effects.spawnHitSparks(640, GROUND_Y - 126, '#ff2a55', 24);
      effects.spawnHitSparks(640, GROUND_Y - 126, '#00d2ff', 24);
      effects.spawnSlashTrail(590, GROUND_Y - 124, 108, -Math.PI * 0.45, Math.PI * 0.45, '#ff2a55');
      effects.spawnLightning(640, GROUND_Y - 126, 745, GROUND_Y - 118, '#00d2ff', 6);
      for (let i = 0; i < 4; i++) effects.update(1);
      effects.spawnText(640, GROUND_Y - 235, 'CLASH!', '#fde047', 42);
      break;
    }

    case 'combo':
    case '2-combo': {
      // Scene 2: Kai executing 5-hit combo chain + Cyber-Wave projectile + Counter popup
      world.roundTimer = 64;
      world.roundNum = 1;
      f1.roundsWon = 0;
      f2.roundsWon = 0;

      f1.x = 535;
      f1.y = GROUND_Y;
      f1.facing = 1;
      f1.state = STATES.ATTACK;
      f1.currentMove = f1.moves.special;
      f1.moveKey = 'special';
      f1.moveFrame = 12;
      f1.health = 880;
      f1.displayedHealth = 880;
      f1.superMeter = 74;
      f1.comboCount = 5;
      f1.comboDamage = 342;
      f1.anchorScarf();

      f2.x = 775;
      f2.y = GROUND_Y - 40;
      f2.facing = -1;
      f2.state = STATES.HITSTUN;
      f2.hitstunFrames = 18;
      f2.flashFrames = 4;
      f2.health = 490;
      f2.displayedHealth = 660;
      f2.superMeter = 42;

      const wave = new Projectile({
        ownerId: 'kai',
        kind: 'wave',
        x: 690,
        y: GROUND_Y - 122,
        facing: 1,
        speed: 10,
        radius: 25,
        color: '#ff2a55',
        glowColor: '#fde047',
      });
      wave.trail = [
        { x: 658, y: GROUND_Y - 122 },
        { x: 626, y: GROUND_Y - 122 },
        { x: 594, y: GROUND_Y - 122 },
      ];
      combat.projectiles.push(wave);

      effects.spawnImpactRing(755, GROUND_Y - 134, '#ff2a55', 96);
      effects.spawnHitSparks(755, GROUND_Y - 134, '#ff2a55', 36);
      effects.spawnHitSparks(755, GROUND_Y - 134, '#fde047', 20);
      effects.spawnSlashTrail(625, GROUND_Y - 122, 112, -Math.PI * 0.45, Math.PI * 0.45, '#ff2a55');
      for (let i = 0; i < 4; i++) effects.update(1);
      effects.spawnText(770, GROUND_Y - 245, 'COUNTER! -105 HP', '#fde047', 28);
      break;
    }

    case 'super':
    case '3-super': {
      // Scene 3: Volt unleashing Super Giga-Discharge with darkened dramatic flash
      world.roundTimer = 41;
      world.roundNum = 3;
      f1.roundsWon = 1;
      f2.roundsWon = 1;
      ui.showBanner('SUPER OVERDRIVE', 'THUNDER APOCALYPSE', '#00d2ff', true);

      f1.x = 435;
      f1.y = GROUND_Y - 26;
      f1.facing = 1;
      f1.state = STATES.HITSTUN;
      f1.hitstunFrames = 24;
      f1.flashFrames = 5;
      f1.health = 390;
      f1.displayedHealth = 590;
      f1.superMeter = 52;
      f1.anchorScarf();

      f2.x = 735;
      f2.y = GROUND_Y;
      f2.facing = -1;
      f2.state = STATES.ATTACK;
      f2.currentMove = f2.moves.super;
      f2.moveKey = 'super';
      f2.moveFrame = 12;
      f2.superMeter = 100;
      f2.comboCount = 3;
      f2.comboDamage = 315;

      effects.triggerSuperFlash('#00d2ff', 0.42);
      effects.spawnImpactRing(445, GROUND_Y - 122, '#00d2ff', 124);
      effects.spawnImpactRing(445, GROUND_Y - 122, '#fde047', 82);
      effects.spawnHitSparks(445, GROUND_Y - 122, '#00d2ff', 42);
      effects.spawnHitSparks(445, GROUND_Y - 122, '#ffffff', 22);
      for (let i = 0; i < 4; i++) effects.update(1);
      effects.spawnLightning(685, GROUND_Y - 126, 445, GROUND_Y - 130, '#00d2ff', 8);
      effects.spawnLightning(685, GROUND_Y - 110, 420, GROUND_Y - 88, '#38bdf8', 7);
      effects.spawnLightning(685, GROUND_Y - 142, 475, GROUND_Y - 165, '#ffffff', 6);
      effects.spawnText(455, GROUND_Y - 245, 'CRITICAL HIT!', '#00d2ff', 30);
      break;
    }

    case 'ko':
    case '4-ko': {
      // Scene 4: Decisive K.O. Finisher! Kai victorious with 2 round orbs, Volt defeated at 0 HP
      world.roundTimer = 29;
      world.roundNum = 2;
      f1.roundsWon = 2;
      f2.roundsWon = 0;
      ui.showBanner('K.O.', 'KAI WINS MATCH — PRESS SPACE FOR REMATCH', '#fde047', true);

      f1.x = 450;
      f1.y = GROUND_Y;
      f1.facing = 1;
      f1.state = STATES.VICTORY;
      f1.health = 695;
      f1.displayedHealth = 695;
      f1.superMeter = 88;
      f1.anchorScarf();

      f2.x = 840;
      f2.y = GROUND_Y;
      f2.facing = -1;
      f2.state = STATES.KO;
      f2.health = 0;
      f2.displayedHealth = 140;
      f2.superMeter = 36;

      effects.spawnImpactRing(840, GROUND_Y - 34, '#ff2a55', 86);
      effects.spawnHitSparks(840, GROUND_Y - 32, '#ff2a55', 30);
      effects.spawnHitSparks(840, GROUND_Y - 32, '#fde047', 18);
      for (let i = 0; i < 4; i++) effects.update(1);
      break;
    }

    default:
      break;
  }
}
