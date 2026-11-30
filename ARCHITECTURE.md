# CyberClash — Architecture & Combat Design

## Module Overview (`game/src/`)
- `config.js`: Fixed 1280×720 viewport, `GROUND_Y = 580`, `ARENA` bounds, physics & parry/input-buffer constants.
- `moves.js`: Immutable frame-validated move tables (`startup + active + recovery === totalFrames`), cancel trees (`light -> heavy -> special -> super`), and projectile specifications.
- `projectile.js`: `Projectile` entity for Kai's `CYBER-WAVE` and Volt's `ARC ORB` zoning and mid-screen fireball clashes.
- `fighter.js`: `Fighter` state machine (`IDLE`, `WALK`, `JUMP`, `CROUCH`, `BLOCK`, `ATTACK`, `HITSTUN`, `KNOCKDOWN`, `KO`, `VICTORY`), 8-frame attack input buffer, 9-frame timed parry counter (`blockHeldFrames`), unified `groundY` shadow alignment, 1.42× heroic vector silhouettes, and anchored physics scarf.
- `combat.js`: `CombatEngine` AABB melee & projectile resolution, Timed Parry (`PARRY!`, 0 chip, +20 EX meter, attacker punish stun), mutual clash detection, hitstop freeze frames, combo scaling, and pushbox separation.
- `input.js`: `InputController` producing pure 2-player keyboard snapshots plus tactical CPU AI (combo chains, fireball zoning, projectile dodge/parry).
- `effects.js` & `audio.js`: Hit sparks, lightning arcs, katana trails, shockwave rings, super flash, trauma screen shake, and procedural Web Audio synthesizer.
- `stage.js` & `ui.js`: Atmospheric Neo-Tokyo rooftop stage with subdued background contrast, top-HUD portraits, slanted health/lag bars, elevated 3-segment EX Super gauges above footer controls, combo plaques, and full-scale top-third announcement ribbons.
- `shots.js` & `main.js`: Deterministic 4-shot contact-sheet stager (`clash`, `combo`, `super`, `ko`) and 60fps `GameApp` loop.
