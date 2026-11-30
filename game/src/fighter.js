/**
 * Fighter state machine, physics, input buffering, timed parry window,
 * hitbox/hurtbox geometry, and procedural vector rendering for Kai and Volt.
 */

import { ARENA, GROUND_Y, PHYSICS } from './config.js';
import { getFighterProfile, getMove, getMovesForFighter } from './moves.js';

export const STATES = Object.freeze({
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  CROUCH: 'crouch',
  BLOCK: 'block',
  ATTACK: 'attack',
  HITSTUN: 'hitstun',
  KNOCKDOWN: 'knockdown',
  KO: 'ko',
  VICTORY: 'victory',
});

export const FIGHTER_STATES = STATES;

export class Fighter {
  /**
   * @param {object|string} config Fighter config object or fighter ID ('kai' | 'volt')
   * @param {number|null} x Optional initial x coordinate
   * @param {boolean|number|null} facingRight Optional facing (boolean or ±1)
   */
  constructor(config = {}, x = null, facingRight = null) {
    const opts = typeof config === 'string' ? { id: config } : (config || {});
    if (typeof x === 'number') opts.x = x;
    if (typeof facingRight === 'boolean') opts.facing = facingRight ? 1 : -1;
    else if (typeof facingRight === 'number') opts.facing = facingRight >= 0 ? 1 : -1;

    const profile = getFighterProfile(opts.id ?? 'kai');

    this.id = profile.id;
    this.name = opts.name ?? profile.name;
    this.title = profile.title;
    this.profile = profile;
    this.moves = getMovesForFighter(this.id);
    this.playerIndex = opts.playerIndex ?? (this.id === 'kai' ? 1 : 2);

    this.groundY = opts.groundY ?? GROUND_Y;
    this.arenaLeft = opts.arenaLeft ?? ARENA.LEFT;
    this.arenaRight = opts.arenaRight ?? ARENA.RIGHT;
    this.visualScale = opts.visualScale ?? 1.42;

    this.x = opts.x ?? (this.playerIndex === 1 ? 380 : 900);
    this.y = opts.y ?? this.groundY;
    this.vx = 0;
    this.vy = 0;
    this.facing = opts.facing ?? (this.playerIndex === 1 ? 1 : -1);

    this.maxHealth = opts.maxHealth ?? 1000;
    this.health = this.maxHealth;
    this.displayedHealth = this.maxHealth;
    this.healthLagDelay = 0;
    this.superMeter = opts.superMeter ?? 0;
    this.roundsWon = opts.roundsWon ?? 0;

    this.state = STATES.IDLE;
    this.stateFrame = 0;
    this.animTime = 0;

    this.isGrounded = this.y >= this.groundY;
    this.isCrouching = false;
    this.holdingBack = false;
    this.wasGuardingInput = false;
    this.blockHeldFrames = 0;
    this.parryFlashFrames = 0;

    this.currentMove = null;
    this.moveKey = null;
    this.moveFrame = 0;
    this.moveHasHit = false;
    this.moveCanCancel = false;
    this.projectileFired = false;

    this.hitstunFrames = 0;
    this.blockstunFrames = 0;
    this.knockdownFrames = 0;
    this.invincibleFrames = 0;
    this.flashFrames = 0;

    this.comboCount = 0;
    this.comboDamage = 0;
    this.bufferedAttack = null;
    this.prevAttackInputs = { light: false, heavy: false, special: false, super: false };

    this.scarfNodes = Array.from({ length: 7 }, (_, i) => ({
      x: this.x - this.facing * i * 11 * this.visualScale,
      y: this.y - (108 - i * 2) * this.visualScale,
    }));
  }

  anchorScarf() {
    if (this.id !== 'kai') return;
    const s = this.visualScale;
    const neckX = this.x - this.facing * 4 * s;
    const neckY = this.y - (this.isCrouching ? 74 : this.state === STATES.KNOCKDOWN || this.state === STATES.KO ? 24 : 108) * s;
    for (let i = 0; i < this.scarfNodes.length; i++) {
      this.scarfNodes[i].x = neckX - this.facing * i * 11 * s;
      this.scarfNodes[i].y = neckY + Math.sin(i * 0.7) * 3 * s + i * 2.2 * s;
    }
  }

  reset(x = this.x, facing = this.facing, preserveMeter = false) {
    this.x = x;
    this.y = this.groundY;
    this.vx = 0;
    this.vy = 0;
    this.facing = typeof facing === 'boolean' ? (facing ? 1 : -1) : facing;
    this.health = this.maxHealth;
    this.displayedHealth = this.maxHealth;
    this.healthLagDelay = 0;
    if (!preserveMeter) this.superMeter = 0;

    this.state = STATES.IDLE;
    this.stateFrame = 0;
    this.isGrounded = true;
    this.isCrouching = false;
    this.holdingBack = false;
    this.wasGuardingInput = false;
    this.blockHeldFrames = 0;
    this.parryFlashFrames = 0;
    this.currentMove = null;
    this.moveKey = null;
    this.moveFrame = 0;
    this.moveHasHit = false;
    this.moveCanCancel = false;
    this.projectileFired = false;
    this.hitstunFrames = 0;
    this.blockstunFrames = 0;
    this.knockdownFrames = 0;
    this.invincibleFrames = 0;
    this.flashFrames = 0;
    this.comboCount = 0;
    this.comboDamage = 0;
    this.bufferedAttack = null;
    this.prevAttackInputs = { light: false, heavy: false, special: false, super: false };

    this.anchorScarf();
  }

  resetRound(x = this.x, facingRight = this.facing >= 0) {
    this.reset(x, facingRight ? 1 : -1, true);
  }

  setState(nextState) {
    if (this.state !== nextState) {
      this.state = nextState;
      this.stateFrame = 0;
      if (nextState !== STATES.ATTACK) {
        this.currentMove = null;
        this.moveKey = null;
        this.moveFrame = 0;
        this.moveHasHit = false;
        this.moveCanCancel = false;
        this.projectileFired = false;
      }
      if (nextState === STATES.HITSTUN) {
        this.healthLagDelay = 16;
      }
    }
  }

  addSuperMeter(amount) {
    this.superMeter = Math.max(0, Math.min(100, this.superMeter + amount));
  }

  clampToArena(minX = this.arenaLeft + 28, maxX = this.arenaRight - 28) {
    if (this.x < minX) {
      this.x = minX;
      if (this.vx < 0) this.vx = 0;
    } else if (this.x > maxX) {
      this.x = maxX;
      if (this.vx > 0) this.vx = 0;
    }
  }

  isHoldingBack(opponent) {
    if (!opponent) return this.holdingBack;
    return this.holdingBack;
  }

  canCancelInto(attackType) {
    if (this.state !== STATES.ATTACK || !this.currentMove) return false;
    if (!this.moveHasHit && !this.moveCanCancel) return false;
    return this.currentMove.cancelInto?.includes(attackType) ?? false;
  }

  startMove(attackType, isCrouching = this.isCrouching) {
    return this.startAttack(attackType, isCrouching);
  }

  /**
   * Starts an attack if the current state permits it (neutral or cancel window).
   */
  startAttack(attackType, isCrouching = this.isCrouching) {
    const canStartNeutral =
      this.state === STATES.IDLE ||
      this.state === STATES.WALK ||
      this.state === STATES.CROUCH ||
      this.state === STATES.BLOCK ||
      this.state === STATES.JUMP;

    if (!canStartNeutral && !this.canCancelInto(attackType)) {
      return false;
    }

    let resolvedKey = attackType;
    if (!this.isGrounded && (attackType === 'light' || attackType === 'heavy')) {
      resolvedKey = attackType === 'light' ? 'airLight' : 'airHeavy';
    } else if (isCrouching && (attackType === 'light' || attackType === 'heavy')) {
      resolvedKey = attackType === 'light' ? 'crouchLight' : 'crouchHeavy';
    }

    const move = getMove(this.id, resolvedKey);
    if (move.superCost > 0 && this.superMeter < move.superCost) {
      return false;
    }
    if (move.superCost > 0) {
      this.superMeter = Math.max(0, this.superMeter - move.superCost);
    }

    this.state = STATES.ATTACK;
    this.stateFrame = 0;
    this.currentMove = move;
    this.moveKey = resolvedKey;
    this.moveFrame = 0;
    this.moveHasHit = false;
    this.moveCanCancel = false;
    this.projectileFired = false;
    this.isCrouching = Boolean(move.crouch);
    this.invincibleFrames = Math.max(this.invincibleFrames, move.invincibleFrames ?? 0);

    if (this.isGrounded) {
      this.vx = 0;
    }
    return true;
  }

  /**
   * Advances fighter state machine, input buffer, timed parry window, and physics.
   */
  update(input = {}, opponent = null) {
    const inp = input && typeof input === 'object' ? input : {};
    this.animTime++;
    this.stateFrame++;
    if (this.flashFrames > 0) this.flashFrames--;
    if (this.invincibleFrames > 0) this.invincibleFrames--;
    if (this.parryFlashFrames > 0) this.parryFlashFrames--;

    if (this.bufferedAttack) {
      this.bufferedAttack.ttl--;
      if (this.bufferedAttack.ttl <= 0) this.bufferedAttack = null;
    }

    this.#updateHealthLag();

    const moveLeft = Boolean(inp.left);
    const moveRight = Boolean(inp.right);
    const crouch = Boolean(inp.down);
    const jump = Boolean(inp.up);
    const blockBtn = Boolean(inp.block);
    const moveX = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

    if (opponent && this.isGrounded && (this.state === STATES.IDLE || this.state === STATES.WALK || this.state === STATES.CROUCH)) {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }

    this.holdingBack = blockBtn || (moveX !== 0 && moveX === -this.facing);
    if (this.holdingBack) {
      this.blockHeldFrames = this.wasGuardingInput ? this.blockHeldFrames + 1 : 1;
    } else {
      this.blockHeldFrames = 0;
    }
    this.wasGuardingInput = this.holdingBack;

    const requestedAttack = this.#pickRequestedAttack(inp);
    if (requestedAttack) {
      this.bufferedAttack = { type: requestedAttack, ttl: PHYSICS.INPUT_BUFFER_FRAMES };
    }

    switch (this.state) {
      case STATES.KO:
      case STATES.VICTORY:
        this.vx *= 0.85;
        break;

      case STATES.KNOCKDOWN:
        this.#stepKnockdown();
        break;

      case STATES.HITSTUN:
        this.vx *= this.isGrounded ? 0.82 : 0.96;
        this.hitstunFrames--;
        if (this.hitstunFrames <= 0 && this.isGrounded) {
          this.setState(crouch ? STATES.CROUCH : STATES.IDLE);
        }
        break;

      case STATES.BLOCK:
        this.vx *= 0.8;
        if (this.blockstunFrames > 0) {
          this.blockstunFrames--;
        } else if (!blockBtn) {
          this.setState(crouch ? STATES.CROUCH : STATES.IDLE);
        } else if (this.bufferedAttack && this.startAttack(this.bufferedAttack.type, crouch)) {
          this.bufferedAttack = null;
        }
        break;

      case STATES.ATTACK:
        this.#stepAttack(requestedAttack, crouch);
        break;

      case STATES.JUMP:
        if (this.bufferedAttack && this.startAttack(this.bufferedAttack.type, false)) {
          this.bufferedAttack = null;
        }
        break;

      case STATES.IDLE:
      case STATES.WALK:
      case STATES.CROUCH:
        this.#stepNeutral(moveX, crouch, jump, blockBtn);
        break;
    }

    this.#applyPhysics();
    this.#updateScarf();
  }

  #pickRequestedAttack(input) {
    const pick = (key) => Boolean(input[key]) && !this.prevAttackInputs[key];
    let chosen = null;
    if (pick('super')) chosen = 'super';
    else if (pick('special')) chosen = 'special';
    else if (pick('heavy')) chosen = 'heavy';
    else if (pick('light')) chosen = 'light';

    this.prevAttackInputs.light = Boolean(input.light);
    this.prevAttackInputs.heavy = Boolean(input.heavy);
    this.prevAttackInputs.special = Boolean(input.special);
    this.prevAttackInputs.super = Boolean(input.super);
    return chosen;
  }

  #stepNeutral(moveX, crouch, jump, blockBtn) {
    if (this.bufferedAttack && this.startAttack(this.bufferedAttack.type, crouch)) {
      this.bufferedAttack = null;
      return;
    }

    if (jump && this.isGrounded) {
      this.isGrounded = false;
      this.isCrouching = false;
      this.vy = this.profile.jumpVelocity;
      this.vx = moveX * this.profile.walkSpeed;
      this.setState(STATES.JUMP);
      return;
    }

    if (blockBtn) {
      this.vx = 0;
      this.isCrouching = crouch;
      this.setState(STATES.BLOCK);
      return;
    }

    if (crouch) {
      this.vx = 0;
      this.isCrouching = true;
      this.setState(STATES.CROUCH);
      return;
    }

    this.isCrouching = false;
    if (moveX !== 0) {
      const forward = moveX === this.facing;
      this.vx = moveX * (forward ? this.profile.walkSpeed : this.profile.backWalkSpeed);
      this.setState(STATES.WALK);
    } else {
      this.vx = 0;
      this.setState(STATES.IDLE);
    }
  }

  #stepAttack(requestedAttack, crouch) {
    const pending = requestedAttack || this.bufferedAttack?.type;
    if (pending && this.canCancelInto(pending)) {
      if (this.startAttack(pending, crouch)) {
        this.bufferedAttack = null;
        return;
      }
    }

    const move = this.currentMove;
    if (!move) {
      this.setState(STATES.IDLE);
      return;
    }

    if (this.moveFrame === move.startup && move.velocity) {
      if (move.velocity.x !== 0) this.vx = move.velocity.x * this.facing;
      if (move.velocity.y !== 0) {
        this.vy = move.velocity.y;
        this.isGrounded = false;
      }
    } else if (this.isGrounded) {
      this.vx *= 0.8;
    }

    this.moveFrame++;
    if (this.moveFrame >= move.totalFrames) {
      this.setState(this.isGrounded ? (crouch ? STATES.CROUCH : STATES.IDLE) : STATES.JUMP);
    }
  }

  #stepKnockdown() {
    this.vx *= this.isGrounded ? 0.82 : 0.96;
    if (this.isGrounded) {
      this.knockdownFrames--;
      if (this.knockdownFrames <= 0) {
        this.invincibleFrames = 10;
        this.setState(STATES.IDLE);
      }
    }
  }

  #applyPhysics() {
    this.x += this.vx;
    if (!this.isGrounded) {
      this.vy += this.profile.gravity;
      this.y += this.vy;
      if (this.y >= this.groundY) {
        this.y = this.groundY;
        this.vy = 0;
        this.isGrounded = true;
        if (this.state === STATES.JUMP) {
          this.vx = 0;
          this.setState(STATES.IDLE);
        } else if (this.state === STATES.ATTACK && this.currentMove?.air) {
          this.vx = 0;
          this.setState(STATES.IDLE);
        } else if (this.state === STATES.HITSTUN && this.hitstunFrames <= 0) {
          this.setState(STATES.IDLE);
        }
      }
    }
    this.clampToArena();
  }

  #updateHealthLag() {
    if (this.displayedHealth <= this.health) {
      this.displayedHealth = this.health;
      return;
    }
    if (this.healthLagDelay > 0) {
      this.healthLagDelay--;
      return;
    }
    const drop = Math.max(2.2, (this.displayedHealth - this.health) * 0.14);
    this.displayedHealth = Math.max(this.health, this.displayedHealth - drop);
  }

  #updateScarf() {
    if (this.id !== 'kai') return;
    const s = this.visualScale;
    const neckX = this.x - this.facing * 4 * s;
    const neckY = this.y - (this.isCrouching ? 74 : this.state === STATES.KNOCKDOWN || this.state === STATES.KO ? 24 : 108) * s;
    this.scarfNodes[0].x = neckX;
    this.scarfNodes[0].y = neckY;

    const windX = -this.facing * 3.8 * s - this.vx * 0.45;
    for (let i = 1; i < this.scarfNodes.length; i++) {
      const prev = this.scarfNodes[i - 1];
      const curr = this.scarfNodes[i];
      const wave = Math.sin(this.animTime * 0.22 - i * 0.7) * 1.4 * s;
      curr.x += (prev.x + windX * 1.6 - curr.x) * 0.36;
      curr.y += (prev.y + 2.4 * s + wave - curr.y) * 0.36;

      const dx = curr.x - prev.x;
      const dy = curr.y - prev.y;
      const dist = Math.hypot(dx, dy) || 1;
      const segLen = 11 * s;
      if (dist > segLen) {
        curr.x = prev.x + (dx / dist) * segLen;
        curr.y = prev.y + (dy / dist) * segLen;
      }
    }
  }

  getPushbox() {
    const w = this.profile.pushbox.w;
    const h = this.isCrouching ? 84 : this.profile.pushbox.h;
    return { x: this.x - w * 0.5, y: this.y - h, w, h };
  }

  getHurtbox() {
    if (this.state === STATES.KO) return null;
    const w = this.profile.hurtbox.w;
    const h = this.state === STATES.KNOCKDOWN
      ? 36
      : this.isCrouching
        ? this.profile.hurtbox.crouchH
        : this.profile.hurtbox.h;
    return { x: this.x - w * 0.5, y: this.y - h, w, h };
  }

  getActiveHitbox() {
    if (this.state !== STATES.ATTACK || !this.currentMove) return null;
    const m = this.currentMove;
    if (this.moveFrame < m.startup || this.moveFrame >= m.startup + m.active) {
      return null;
    }
    const s = this.visualScale;
    const hb = m.hitbox;
    const left = this.facing === 1 ? this.x + hb.x * s : this.x - (hb.x + hb.w) * s;
    return { x: left, y: this.y + hb.y * s, w: hb.w * s, h: hb.h * s };
  }

  render(ctx, options = {}) {
    ctx.save();
    this.#renderShadow(ctx);

    if (this.superMeter >= 100 || (this.state === STATES.ATTACK && this.currentMove?.type === 'super')) {
      this.#renderSuperAura(ctx);
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.facing * this.visualScale, this.visualScale);

    if (this.state === STATES.KNOCKDOWN || this.state === STATES.KO) {
      ctx.translate(0, -16);
      ctx.rotate(-Math.PI * 0.46);
      ctx.translate(0, 56);
    }

    if (this.id === 'kai') {
      this.#renderKaiBody(ctx);
    } else {
      this.#renderVoltBody(ctx);
    }

    ctx.restore();

    if (this.id === 'kai') {
      this.#renderKaiScarf(ctx);
    }

    if (this.state === STATES.BLOCK || this.parryFlashFrames > 0) {
      this.#renderGuardShield(ctx);
    }

    if (this.state === STATES.ATTACK && this.currentMove) {
      this.#renderAttackVisual(ctx);
    }

    if (options.debug) {
      this.#renderDebugBoxes(ctx);
    }

    ctx.restore();
  }

  #renderShadow(ctx) {
    const s = this.visualScale;
    const heightOffGround = Math.max(0, this.groundY - this.y);
    const scale = Math.max(0.35, 1 - heightOffGround / 320) * s;
    const glow = this.id === 'kai' ? 'rgba(255, 42, 85, 0.28)' : 'rgba(0, 210, 255, 0.28)';
    ctx.save();
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(this.x, this.groundY + 3, 44 * scale, 10 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.groundY + 2, 34 * scale, 7.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  #renderSuperAura(ctx) {
    const s = this.visualScale;
    const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 0.25);
    const color = this.id === 'kai' ? 'rgba(255, 42, 85,' : 'rgba(56, 189, 248,';
    ctx.save();
    const grad = ctx.createRadialGradient(this.x, this.y - 72 * s, 14, this.x, this.y - 72 * s, (82 + pulse * 16) * s);
    grad.addColorStop(0, `${color} ${0.34 + pulse * 0.16})`);
    grad.addColorStop(1, `${color} 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(this.x, this.y - 72 * s, 96 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = this.id === 'kai' ? '#fb7185' : '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.globalAlpha = 0.48 + pulse * 0.35;
    ctx.beginPath();
    ctx.ellipse(this.x, this.y - 4, (42 + pulse * 8) * s, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  #renderKaiBody(ctx) {
    const c = this.profile.colors;
    const isHit = this.flashFrames > 0;
    const breathe = Math.sin(this.animTime * 0.14) * 2.5;
    const walkSwing = this.state === STATES.WALK ? Math.sin(this.animTime * 0.35) * 14 : 0;
    const crouchDrop = this.isCrouching ? 34 : 0;
    const lean = this.state === STATES.ATTACK ? 12 : this.state === STATES.HITSTUN ? -12 : 4;

    ctx.lineCap = 'round';
    ctx.strokeStyle = isHit ? '#ffffff' : c.armorDark;
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(-10 + walkSwing * 0.4, -56 + crouchDrop);
    ctx.lineTo(-18 - walkSwing * 0.6, -5);
    ctx.moveTo(10 - walkSwing * 0.4, -56 + crouchDrop);
    ctx.lineTo(18 + walkSwing * 0.6, -5);
    ctx.stroke();

    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(16 + walkSwing * 0.6, -28 + crouchDrop * 0.4);
    ctx.lineTo(20 + walkSwing * 0.6, -5);
    ctx.stroke();

    ctx.save();
    ctx.translate(lean * 0.4, crouchDrop + breathe);
    ctx.fillStyle = isHit ? '#ffffff' : c.armorDark;
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-18, -58);
    ctx.lineTo(18, -58);
    ctx.lineTo(24, -104);
    ctx.lineTo(-16, -104);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isHit ? '#fde047' : c.primary;
    ctx.beginPath();
    ctx.moveTo(-12, -98);
    ctx.lineTo(22, -98);
    ctx.lineTo(14, -72);
    ctx.lineTo(-8, -76);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isHit ? '#ffffff' : c.secondary;
    ctx.beginPath();
    ctx.moveTo(-22, -102);
    ctx.lineTo(4, -110);
    ctx.lineTo(10, -96);
    ctx.lineTo(-18, -92);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = isHit ? '#ffffff' : '#111827';
    ctx.beginPath();
    ctx.moveTo(-12, -106);
    ctx.lineTo(15, -106);
    ctx.lineTo(19, -124);
    ctx.lineTo(4, -135);
    ctx.lineTo(-14, -128);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = c.accent;
    ctx.fillRect(-4, -136, 11, 4);
    ctx.shadowColor = c.visor;
    ctx.shadowBlur = 12;
    ctx.fillStyle = c.visor;
    ctx.beginPath();
    ctx.moveTo(2, -122);
    ctx.lineTo(19, -120);
    ctx.lineTo(17, -115);
    ctx.lineTo(3, -117);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;

    const ext = this.#getAttackExtension();
    const swordX = 16 + ext * 38;
    const swordY = this.state === STATES.VICTORY ? -130 : -86 - ext * 16;
    const swordAngle =
      this.state === STATES.VICTORY
        ? -1.25
        : this.state === STATES.ATTACK
          ? -0.25 + ext * 0.45
          : -0.55;

    ctx.strokeStyle = isHit ? '#ffffff' : c.primary;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(8, -94);
    ctx.lineTo(swordX, swordY);
    ctx.stroke();

    ctx.save();
    ctx.translate(swordX, swordY);
    ctx.rotate(swordAngle);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-14, -3, 18, 6);
    ctx.fillStyle = c.visor;
    ctx.fillRect(3, -7, 3, 14);
    ctx.shadowColor = c.accent;
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(6, -2.5);
    ctx.lineTo(68, -1.5);
    ctx.lineTo(76, 0.5);
    ctx.lineTo(6, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.restore();

    ctx.restore();
  }

  #renderKaiScarf(ctx) {
    const s = this.visualScale;
    ctx.save();
    ctx.shadowColor = '#ff2a55';
    ctx.shadowBlur = 14;
    for (let i = 0; i < this.scarfNodes.length - 1; i++) {
      const a = this.scarfNodes[i];
      const b = this.scarfNodes[i + 1];
      ctx.strokeStyle = i % 2 === 0 ? '#ff2a55' : '#e11d48';
      ctx.lineWidth = Math.max(4, (10 - i * 1.1) * s);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  #renderVoltBody(ctx) {
    const c = this.profile.colors;
    const isHit = this.flashFrames > 0;
    const breathe = Math.sin(this.animTime * 0.12) * 2;
    const walkSwing = this.state === STATES.WALK ? Math.sin(this.animTime * 0.3) * 12 : 0;
    const crouchDrop = this.isCrouching ? 32 : 0;

    ctx.lineCap = 'round';
    ctx.strokeStyle = isHit ? '#ffffff' : c.armorDark;
    ctx.lineWidth = 17;
    ctx.beginPath();
    ctx.moveTo(-14 + walkSwing * 0.35, -56 + crouchDrop);
    ctx.lineTo(-20 - walkSwing * 0.5, -7);
    ctx.moveTo(14 - walkSwing * 0.35, -56 + crouchDrop);
    ctx.lineTo(20 + walkSwing * 0.5, -7);
    ctx.stroke();

    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(18 + walkSwing * 0.5, -28 + crouchDrop * 0.4);
    ctx.lineTo(22 + walkSwing * 0.5, -7);
    ctx.stroke();

    ctx.save();
    ctx.translate(0, crouchDrop + breathe);

    for (const offset of [-18, -8]) {
      ctx.save();
      ctx.translate(offset, -108);
      ctx.rotate(-0.35);
      ctx.fillStyle = isHit ? '#ffffff' : '#334155';
      ctx.fillRect(-5, -24, 10, 24);
      ctx.fillStyle = c.accent;
      ctx.fillRect(-6, -20, 12, 4);
      ctx.fillRect(-6, -11, 12, 4);
      if (Math.sin(this.animTime * 0.6 + offset) > 0.2) {
        ctx.shadowColor = c.accent;
        ctx.shadowBlur = 10;
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -24);
        ctx.lineTo(4, -31);
        ctx.lineTo(-2, -36);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      ctx.restore();
    }

    ctx.fillStyle = isHit ? '#ffffff' : c.secondary;
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-24, -56);
    ctx.lineTo(24, -56);
    ctx.lineTo(30, -108);
    ctx.lineTo(-28, -108);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isHit ? '#ffffff' : c.primary;
    ctx.fillRect(-16, -100, 36, 26);
    ctx.shadowColor = c.visor;
    ctx.shadowBlur = 12;
    ctx.fillStyle = c.visor;
    ctx.beginPath();
    ctx.arc(6, -87, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = isHit ? '#ffffff' : c.primary;
    ctx.beginPath();
    ctx.arc(-6, -102, 16, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();

    ctx.fillStyle = isHit ? '#ffffff' : '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-14, -108);
    ctx.lineTo(18, -108);
    ctx.lineTo(20, -130);
    ctx.lineTo(2, -138);
    ctx.lineTo(-15, -130);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.shadowColor = c.visor;
    ctx.shadowBlur = 12;
    ctx.fillStyle = c.visor;
    ctx.fillRect(3, -125, 13, 4);
    ctx.fillRect(3, -118, 11, 3);
    ctx.shadowBlur = 0;

    const ext = this.#getAttackExtension();
    const fistX = 24 + ext * 34;
    const fistY =
      this.state === STATES.VICTORY
        ? -134
        : this.state === STATES.ATTACK && this.moveKey === 'special'
          ? -116
          : -88 - ext * 8;

    ctx.strokeStyle = isHit ? '#ffffff' : c.secondary;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.moveTo(6, -96);
    ctx.lineTo(fistX, fistY);
    ctx.stroke();

    ctx.fillStyle = isHit ? '#ffffff' : c.primary;
    ctx.beginPath();
    ctx.roundRect(fistX - 10, fistY - 12, 24, 24, 5);
    ctx.fill();
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.shadowColor = c.accent;
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(fistX + 10, fistY - 8, 5, 16);
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  #getAttackExtension() {
    if (this.state !== STATES.ATTACK || !this.currentMove) return 0;
    const m = this.currentMove;
    if (this.moveFrame < m.startup) {
      return (this.moveFrame / Math.max(1, m.startup)) * 0.25;
    }
    if (this.moveFrame < m.startup + m.active) {
      return 1.0;
    }
    const rec = this.moveFrame - (m.startup + m.active);
    return Math.max(0, 1 - rec / Math.max(1, m.recovery));
  }

  #renderGuardShield(ctx) {
    const s = this.visualScale;
    const isParry = this.parryFlashFrames > 0;
    const color = isParry ? '#fde047' : this.id === 'kai' ? '#fb7185' : '#38bdf8';
    const sx = this.x + this.facing * 32 * s;
    const sy = this.y - (this.isCrouching ? 50 : 78) * s;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = isParry ? 24 : 14;
    ctx.lineWidth = (isParry ? 5 : 3.5) * s;
    ctx.beginPath();
    ctx.arc(sx, sy, (isParry ? 44 : 36) * s, this.facing === 1 ? -1.05 : Math.PI - 1.05, this.facing === 1 ? 1.05 : Math.PI + 1.05);
    ctx.stroke();
    if (isParry) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 34 * s, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  #renderAttackVisual(ctx) {
    const m = this.currentMove;
    if (!m || this.moveFrame < m.startup || this.moveFrame >= m.startup + m.active + 3) {
      return;
    }
    const eff = m.effect;
    if (!eff) return;

    const s = this.visualScale;
    const alpha = this.moveFrame < m.startup + m.active
      ? 0.92
      : Math.max(0, 1 - (this.moveFrame - (m.startup + m.active)) / 3);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(this.x + this.facing * 18 * s, this.y - (this.isCrouching ? 44 : 88) * s);
    ctx.scale(this.facing * s, s);

    ctx.shadowColor = eff.color;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = eff.color;
    ctx.lineWidth = m.type === 'super' ? 14 : m.type === 'heavy' ? 9 : 6;
    ctx.lineCap = 'round';

    if (eff.style === 'slash' || eff.style === 'super_slash') {
      ctx.beginPath();
      ctx.arc(0, 0, eff.arcRadius, eff.arcStart, eff.arcEnd);
      ctx.stroke();
      ctx.strokeStyle = eff.glowColor;
      ctx.lineWidth *= 0.42;
      ctx.stroke();
    } else {
      ctx.beginPath();
      const steps = 6;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const ang = eff.arcStart + (eff.arcEnd - eff.arcStart) * t;
        const jitter = (i % 2 === 0 ? 1 : -1) * (m.type === 'super' ? 14 : 8);
        const px = Math.cos(ang) * (eff.arcRadius + jitter);
        const py = Math.sin(ang) * (eff.arcRadius + jitter);
        if (i === 0) ctx.moveTo(px * 0.4, py * 0.4);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  #renderDebugBoxes(ctx) {
    const push = this.getPushbox();
    const hurt = this.getHurtbox();
    const hit = this.getActiveHitbox();
    ctx.save();
    ctx.lineWidth = 1.5;
    if (push) {
      ctx.strokeStyle = '#3b82f6';
      ctx.strokeRect(push.x, push.y, push.w, push.h);
    }
    if (hurt) {
      ctx.strokeStyle = '#22c55e';
      ctx.strokeRect(hurt.x, hurt.y, hurt.w, hurt.h);
    }
    if (hit) {
      ctx.strokeStyle = '#ef4444';
      ctx.fillStyle = 'rgba(239, 68, 68, 0.2)';
      ctx.fillRect(hit.x, hit.y, hit.w, hit.h);
      ctx.strokeRect(hit.x, hit.y, hit.w, hit.h);
    }
    ctx.restore();
  }
}
