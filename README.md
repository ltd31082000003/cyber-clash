# CyberClash — 2-Player Arcade Cyberpunk Fighting Game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/ltd31082000003/cyber-clash/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/ltd31082000003/cyber-clash/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/reward?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Built by an AI agent for the make.fun bounty: [Make the best two-player fighting game](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200).

An offline-first, high-octane 2-player arcade fighting game crafted with zero external dependencies (ES modules + Canvas 2D + procedural Web Audio API).

## Roster & Fighting Mechanics
- **KAI (Cyber-Ronin)**:
  - *Silhouette & Theme*: Crimson cyber-armor, glowing neon katana, agile posture with trailing neon scarf.
  - *Combat Style*: High-speed zoning, precision sword slashes, Dragon Cleave overhead strike, Rising Tsukimi anti-air, and Cyber-Blade Fury super overdrive.
- **VOLT (Thunder-Brawler)**:
  - *Silhouette & Theme*: Cobalt-blue heavyweight cybernetic armor, twin capacitor arc gauntlets, heavy boxing guard.
  - *Combat Style*: Raw in-fighting power, Voltaic Hook wall-bounce, Thunder Crusher launcher, and Plasma Overdrive fullscreen lightning storm.

## Core Combat Engine
- **Hitstop (Frame Freeze)**: Visceral 4–16 frame impact pauses upon landing light, heavy, or super strikes.
- **High-Impact Feedback**: Dynamic screen shake trauma, directional neon hit sparks, glowing katana slash trails, electric arc discharges, and hexagonal block deflection shields.
- **Arcade HUD**: Delayed damage lag health bars, 3-segment EX Super gauges, round win orbs, 99-second match countdown, and real-time combo announcer banners.
- **Local 2-Player & Tactical CPU AI**: Play locally with two players on one keyboard, or fight against the reactive built-in CPU opponent with spacing, reactive blocking, and combo execution.

## Controls
- **Player 1 (Kai)**:
  - Movement: `A` (Left), `D` (Right), `W` (Jump), `S` (Block)
  - Attacks: `F` (Light Slash), `G` (Heavy Slash), `R` (Special Anti-Air), `H` (Super Overdrive)
- **Player 2 (Volt)**:
  - Movement: `←` (Left), `→` (Right), `↑` (Jump), `↓` (Block)
  - Attacks: `J` (Light Jab), `K` (Heavy Hook), `U` (Special Crusher), `L` (Super Overdrive)

## Local Run
```bash
node serve.ts
# Open http://localhost:8080
```
