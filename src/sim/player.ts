import { resolveHorizontal } from './collision';
import type { Vec3, World } from '../world/types';

export interface PlayerState {
  position: Vec3;
  velocity: Vec3;
  grounded: boolean;
  sliding: boolean;
  jumpsRemaining: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  wallContact: boolean;
  wallNormal: Vec3 | null;
  wallHugTimer: number;
  wallClimbing: boolean;
  shiftUsed: boolean;
  health: number;
  maxHealth: number;
  lastFallDamage: number;
  facingYaw: number;
  fallStartY: number;
}

export interface PlayerInput {
  moveX: number;
  moveZ: number;
  jumpPressed: boolean;
  slideHeld: boolean;
}

export interface MoveConfig {
  runSpeed: number;
  groundAccel: number;
  airAccel: number;
  airStrafeGain: number;
  gravity: number;
  jumpHeight: number;
  extraJumps: number;
  jumpBufferTime: number;
  coyoteTime: number;
  groundFriction: number;
  slideFriction: number;
  slideAccel: number;
  slideMinSpeed: number;
  maxSpeed: number;
  fallDamageThreshold: number;
  fallDamagePerMeter: number;
  wallHugWindow: number;
  wallClimbSpeed: number;
  wallClimb: boolean;
  momentumShift: boolean;
  momentumShiftMinSpeed: number;
  radius: number;
  height: number;
  stepHeight: number;
  waterSpeedMultiplier: number;
  mudSpeedMultiplier: number;
}

export const DEFAULT_MOVE_CONFIG: MoveConfig = {
  runSpeed: 10.5,
  groundAccel: 68,
  airAccel: 24,
  airStrafeGain: 1.45,
  gravity: 28,
  jumpHeight: 2.4,
  extraJumps: 0,
  jumpBufferTime: 0.14,
  coyoteTime: 0.12,
  groundFriction: 11,
  slideFriction: 2.1,
  slideAccel: 24,
  slideMinSpeed: 3,
  maxSpeed: 48,
  fallDamageThreshold: 6.5,
  fallDamagePerMeter: 5,
  wallHugWindow: 0.45,
  wallClimbSpeed: 6,
  wallClimb: false,
  momentumShift: false,
  momentumShiftMinSpeed: 6,
  radius: 0.45,
  height: 1.7,
  stepHeight: 0.35,
  waterSpeedMultiplier: 0.45,
  mudSpeedMultiplier: 0.65,
};

export function createMoveConfig(overrides: Partial<MoveConfig> = {}): MoveConfig {
  return { ...DEFAULT_MOVE_CONFIG, ...overrides };
}

function horizontalSpeed(velocity: Vec3): number {
  return Math.hypot(velocity.x, velocity.z);
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function safeInput(value: number): number {
  return Number.isFinite(value) ? clamp(value, -1, 1) : 0;
}

function clonePlayer(state: PlayerState): PlayerState {
  return {
    ...state,
    position: { ...state.position },
    velocity: { ...state.velocity },
    wallNormal: state.wallNormal ? { ...state.wallNormal } : null,
  };
}

function applyFriction(velocity: Vec3, friction: number, dt: number): void {
  const factor = Math.exp(-friction * dt);
  velocity.x *= factor;
  velocity.z *= factor;
}

function applyLanding(
  state: PlayerState,
  groundY: number,
  config: MoveConfig,
  slideHeld: boolean,
): void {
  const fallDistance = Math.max(0, state.fallStartY - groundY);
  const protectedByWall = state.wallHugTimer > 0;
  const protectedBySlide = slideHeld;

  if (
    fallDistance > config.fallDamageThreshold &&
    !protectedByWall &&
    !protectedBySlide
  ) {
    const damage = Math.ceil((fallDistance - config.fallDamageThreshold) * config.fallDamagePerMeter);
    state.lastFallDamage = damage;
    state.health = Math.max(0, state.health - damage);
  } else {
    state.lastFallDamage = 0;
  }

  state.position.y = groundY;
  state.velocity.y = 0;
  state.grounded = true;
  state.sliding = false;
  state.wallClimbing = false;
  state.jumpsRemaining = 1 + config.extraJumps;
  state.coyoteTimer = config.coyoteTime;
  state.fallStartY = groundY;
  state.shiftUsed = false;
}

function tryJump(state: PlayerState, config: MoveConfig): boolean {
  if (state.jumpBufferTimer <= 0) {
    return false;
  }
  const groundJump = state.grounded || state.coyoteTimer > 0;
  if (!groundJump && state.jumpsRemaining <= 0) {
    return false;
  }
  state.velocity.y = Math.sqrt(2 * config.gravity * config.jumpHeight);
  state.grounded = false;
  state.sliding = false;
  state.wallClimbing = false;
  state.coyoteTimer = 0;
  state.jumpBufferTimer = 0;
  state.jumpsRemaining = Math.max(0, state.jumpsRemaining - 1);
  state.fallStartY = state.position.y;
  return true;
}

export function createPlayer(world: World, config: MoveConfig = DEFAULT_MOVE_CONFIG): PlayerState {
  return {
    position: { ...world.spawn },
    velocity: { x: 0, y: 0, z: 0 },
    grounded: true,
    sliding: false,
    jumpsRemaining: 1 + config.extraJumps,
    coyoteTimer: config.coyoteTime,
    jumpBufferTimer: 0,
    wallContact: false,
    wallNormal: null,
    wallHugTimer: 0,
    wallClimbing: false,
    shiftUsed: false,
    health: 100,
    maxHealth: 100,
    lastFallDamage: 0,
    facingYaw: 0,
    fallStartY: world.spawn.y,
  };
}

export function stepPlayer(
  previous: PlayerState,
  input: PlayerInput,
  world: World,
  dt: number,
  config: MoveConfig = DEFAULT_MOVE_CONFIG,
  cameraYaw = 0,
): PlayerState {
  const step = clamp(dt, 0, 0.05);
  const state = clonePlayer(previous);
  if (step <= 0) {
    return state;
  }

  const ix = safeInput(input.moveX);
  const iz = safeInput(input.moveZ);
  const forward = { x: -Math.sin(cameraYaw), z: -Math.cos(cameraYaw) };
  const right = { x: Math.cos(cameraYaw), z: -Math.sin(cameraYaw) };
  let wishX = forward.x * iz + right.x * ix;
  let wishZ = forward.z * iz + right.z * ix;
  const rawWishLength = Math.min(1, Math.hypot(wishX, wishZ));
  if (rawWishLength > 1e-6) {
    wishX /= Math.hypot(wishX, wishZ);
    wishZ /= Math.hypot(wishX, wishZ);
  }
  const wishLength = rawWishLength;
  const slideHeld = Boolean(input.slideHeld);

  const groundAtStart = world.heightAt(state.position.x, state.position.z);
  const touchingGround =
    state.position.y <= groundAtStart + config.stepHeight && state.velocity.y <= 0.01;

  if (touchingGround) {
    if (!state.grounded) {
      applyLanding(state, groundAtStart, config, slideHeld);
    } else {
      state.position.y = groundAtStart;
      state.velocity.y = 0;
    }
    state.grounded = true;
  } else {
    if (state.grounded) {
      state.fallStartY = state.position.y;
    }
    state.grounded = false;
  }

  if (state.grounded) {
    state.coyoteTimer = config.coyoteTime;
    state.jumpsRemaining = 1 + config.extraJumps;
  } else {
    state.coyoteTimer = Math.max(0, state.coyoteTimer - step);
  }

  if (input.jumpPressed) {
    state.jumpBufferTimer = config.jumpBufferTime;
  } else {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - step);
  }

  tryJump(state, config);

  if (state.grounded) {
    const speed = horizontalSpeed(state.velocity);
    state.sliding = slideHeld && speed >= config.slideMinSpeed;
  } else {
    state.sliding = false;
  }

  const surface = world.surfaceAt(state.position.x, state.position.z);
  const surfaceMultiplier =
    surface === 'water'
      ? config.waterSpeedMultiplier
      : surface === 'mud'
        ? config.mudSpeedMultiplier
        : 1;

  if (state.grounded && !state.wallClimbing) {
    if (state.sliding) {
      applyFriction(state.velocity, config.slideFriction, step);
      const normal = world.normalAt(state.position.x, state.position.z);
      const slopeSin = Math.hypot(normal.x, normal.z);
      if (slopeSin > 0.02) {
        const downhillLength = Math.hypot(normal.x, normal.z) || 1;
        state.velocity.x += (normal.x / downhillLength) * config.slideAccel * slopeSin * step;
        state.velocity.z += (normal.z / downhillLength) * config.slideAccel * slopeSin * step;
      }
      if (wishLength > 0) {
        state.velocity.x += wishX * config.groundAccel * 0.12 * step;
        state.velocity.z += wishZ * config.groundAccel * 0.12 * step;
      }
    } else {
      const targetSpeed = config.runSpeed * surfaceMultiplier * wishLength;
      const deltaX = wishX * targetSpeed - state.velocity.x;
      const deltaZ = wishZ * targetSpeed - state.velocity.z;
      const deltaLength = Math.hypot(deltaX, deltaZ);
      const maximumDelta = config.groundAccel * surfaceMultiplier * step;
      const scale = deltaLength > maximumDelta && deltaLength > 0 ? maximumDelta / deltaLength : 1;
      state.velocity.x += deltaX * scale;
      state.velocity.z += deltaZ * scale;

      if (wishLength < 0.01) {
        applyFriction(state.velocity, config.groundFriction, step);
      }
    }
  } else if (!state.grounded && !state.wallClimbing) {
    if (wishLength > 0) {
      const speed = horizontalSpeed(state.velocity);
      const alongWish = state.velocity.x * wishX + state.velocity.z * wishZ;
      const targetSpeed = Math.max(config.runSpeed, speed);
      const addSpeed = targetSpeed - alongWish;
      if (addSpeed > 0) {
        const strafeGain = speed > config.runSpeed ? config.airStrafeGain : 1;
        const acceleration = Math.min(config.airAccel * step, addSpeed) * strafeGain;
        state.velocity.x += wishX * acceleration;
        state.velocity.z += wishZ * acceleration;
      }

      if (
        config.momentumShift &&
        !state.shiftUsed &&
        speed > config.momentumShiftMinSpeed &&
        alongWish < -speed * 0.2
      ) {
        const currentSpeed = horizontalSpeed(state.velocity);
        const redirectedSpeed = currentSpeed + Math.max(3, currentSpeed * 0.25);
        state.velocity.x = wishX * redirectedSpeed;
        state.velocity.z = wishZ * redirectedSpeed;
        state.shiftUsed = true;
      }
    }
  }

  const speedBeforeClamp = horizontalSpeed(state.velocity);
  if (speedBeforeClamp > config.maxSpeed) {
    const scale = config.maxSpeed / speedBeforeClamp;
    state.velocity.x *= scale;
    state.velocity.z *= scale;
  }

  state.position.x += state.velocity.x * step;
  state.position.z += state.velocity.z * step;

  const bounds = world.bounds;
  if (state.position.x < bounds.minX || state.position.x > bounds.maxX) {
    state.position.x = clamp(state.position.x, bounds.minX, bounds.maxX);
    state.velocity.x = 0;
  }
  if (state.position.z < bounds.minZ || state.position.z > bounds.maxZ) {
    state.position.z = clamp(state.position.z, bounds.minZ, bounds.maxZ);
    state.velocity.z = 0;
  }

  const collision = resolveHorizontal(
    state.position.x,
    state.position.z,
    config.radius,
    state.position.y,
    state.position.y + config.height,
    world.colliders,
  );
  state.position.x = collision.x;
  state.position.z = collision.z;

  if (collision.normal) {
    state.wallContact = true;
    state.wallNormal = collision.normal;
    state.wallHugTimer = config.wallHugWindow;
    const intoWall = state.velocity.x * collision.normal.x + state.velocity.z * collision.normal.z;
    if (intoWall < 0) {
      state.velocity.x -= collision.normal.x * intoWall;
      state.velocity.z -= collision.normal.z * intoWall;
    }
    const towardWall = -(wishX * collision.normal.x + wishZ * collision.normal.z);
    state.wallClimbing =
      config.wallClimb && !state.grounded && wishLength > 0 && towardWall > 0.3;
  } else {
    state.wallContact = false;
    state.wallNormal = null;
    state.wallClimbing = false;
  }

  state.velocity.y -= config.gravity * step;
  if (state.wallClimbing) {
    state.velocity.y = config.wallClimbSpeed;
  }
  state.position.y += state.velocity.y * step;

  const groundAfterMove = world.heightAt(state.position.x, state.position.z);
  const canLand =
    !state.wallClimbing &&
    state.position.y <= groundAfterMove + (state.grounded ? config.stepHeight : 0) &&
    state.velocity.y <= 0.01;

  if (canLand) {
    if (!state.grounded) {
      applyLanding(state, groundAfterMove, config, slideHeld);
    } else {
      state.position.y = groundAfterMove;
      state.velocity.y = 0;
    }
    state.grounded = true;
    if (tryJump(state, config)) {
      state.sliding = false;
    }
  } else {
    if (state.grounded) {
      state.fallStartY = state.position.y;
    }
    state.grounded = false;
  }

  if (state.grounded) {
    const speed = horizontalSpeed(state.velocity);
    state.sliding = slideHeld && speed >= config.slideMinSpeed;
    state.jumpsRemaining = 1 + config.extraJumps;
  }

  if (state.wallHugTimer > 0 && !collision.normal) {
    state.wallHugTimer = Math.max(0, state.wallHugTimer - step);
  }

  const speed = horizontalSpeed(state.velocity);
  if (speed > 0.25) {
    state.facingYaw = Math.atan2(state.velocity.x, state.velocity.z);
  }

  if (
    !Number.isFinite(state.position.x) ||
    !Number.isFinite(state.position.y) ||
    !Number.isFinite(state.position.z) ||
    !Number.isFinite(state.velocity.x) ||
    !Number.isFinite(state.velocity.y) ||
    !Number.isFinite(state.velocity.z)
  ) {
    state.position = { ...world.spawn };
    state.velocity = { x: 0, y: 0, z: 0 };
    state.grounded = true;
    state.wallClimbing = false;
  }

  return state;
}
