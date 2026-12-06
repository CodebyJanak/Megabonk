import * as THREE from 'three';
import { heightAt, gradientAt, ARENA_RADIUS } from '../world/world.js';

const GRAVITY = 32;
const JUMP_SPEED = 11;
const BASE_SPEED = 9;
const GROUND_ACCEL = 14;
const AIR_ACCEL = 5;
const FRICTION = 7;
const SLIDE_FRICTION = 0.35;
const SLOPE_ACCEL = 38;
const MAX_SPEED = 45;

/**
 * Third-person player. Quake-style acceleration so strafing + holding jump
 * (bunny hop) and sliding down hills build speed, like Megabonk.
 */
export class Player {
  constructor(game) {
    this.game = game;
    this.position = new THREE.Vector3(0, 0, 0);
    this.velocity = new THREE.Vector3();
    this.grounded = true;
    this.sliding = false;

    this.yaw = 0;
    this.pitch = 0.35;
    this.camDist = 7;
    this.facing = 0;

    this.stats = { moveSpeed: BASE_SPEED, jumpSpeed: JUMP_SPEED, maxHp: 100, hp: 100 };

    this.mesh = this.buildMesh();
    game.scene.add(this.mesh);
  }

  /** Placeholder hero (capsule + visor). Replace with a glTF model in a later phase. */
  buildMesh() {
    const g = new THREE.Group();
    const bodyMat = new THREE.MeshLambertMaterial({ color: 0xff8a2b, flatShading: true });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 0.9, 4, 10), bodyMat);
    body.position.y = 0.95;
    body.castShadow = true;
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 0.22, 0.3),
      new THREE.MeshLambertMaterial({ color: 0x1a2733 })
    );
    visor.position.set(0, 1.35, 0.32);
    g.add(body, visor);
    g.userData.body = body;
    return g;
  }

  update(dt, game) {
    const input = game.input;

    // --- look ---
    this.yaw -= input.mouseDX * 0.0025;
    this.pitch = THREE.MathUtils.clamp(this.pitch + input.mouseDY * 0.0025, -0.25, 1.3);

    // --- wish direction (camera relative) ---
    const axis = input.moveAxis();
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    // forward = (-sin, -cos) in world XZ for yaw about Y
    const wishX = axis.x * cos - axis.z * sin;
    const wishZ = -axis.x * sin - axis.z * cos;
    const hasWish = axis.x !== 0 || axis.z !== 0;
    const maxSpeed = this.stats.moveSpeed;

    const jumpHeld = input.down('Space');
    this.sliding = this.grounded && (input.down('ShiftLeft') || input.down('ControlLeft') || input.down('KeyC'));

    const v = this.velocity;

    if (this.grounded) {
      if (jumpHeld) {
        // jump before friction => bunny hop keeps speed
        v.y = this.stats.jumpSpeed;
        this.grounded = false;
        this.sliding = false;
      } else {
        const speed = Math.hypot(v.x, v.z);
        const fric = this.sliding ? SLIDE_FRICTION : FRICTION;
        if (speed > 0) {
          const drop = Math.max(speed, 2) * fric * dt;
          const k = Math.max(0, speed - drop) / speed;
          v.x *= k; v.z *= k;
        }
        if (this.sliding) {
          const g = gradientAt(this.position.x, this.position.z);
          v.x -= g.x * SLOPE_ACCEL * dt;
          v.z -= g.z * SLOPE_ACCEL * dt;
        } else if (hasWish) {
          this.accelerate(wishX, wishZ, maxSpeed, GROUND_ACCEL, dt);
        }
      }
    } else {
      if (hasWish) this.accelerate(wishX, wishZ, maxSpeed, AIR_ACCEL, dt);
      v.y -= GRAVITY * dt;
    }

    // clamp horizontal speed
    const hs = Math.hypot(v.x, v.z);
    if (hs > MAX_SPEED) { v.x *= MAX_SPEED / hs; v.z *= MAX_SPEED / hs; }

    // --- integrate ---
    this.position.x += v.x * dt;
    this.position.z += v.z * dt;
    this.position.y += v.y * dt;

    // arena bounds: slide along the edge
    const d = Math.hypot(this.position.x, this.position.z);
    if (d > ARENA_RADIUS) {
      const nx = this.position.x / d, nz = this.position.z / d;
      this.position.x = nx * ARENA_RADIUS;
      this.position.z = nz * ARENA_RADIUS;
      const vn = v.x * nx + v.z * nz;
      if (vn > 0) { v.x -= nx * vn; v.z -= nz * vn; }
    }

    // --- ground ---
    const gh = heightAt(this.position.x, this.position.z);
    if (this.position.y <= gh + 0.02 && v.y <= 0) {
      this.position.y = gh;
      v.y = 0;
      this.grounded = true;
    } else if (this.position.y > gh + 0.05) {
      this.grounded = false;
    }

    this.updateMesh(dt);
    this.updateCamera(dt);
  }

  accelerate(wx, wz, maxSpeed, accel, dt) {
    const v = this.velocity;
    const current = v.x * wx + v.z * wz;
    const add = maxSpeed - current;
    if (add <= 0) return;
    const amount = Math.min(add, accel * maxSpeed * dt);
    v.x += wx * amount;
    v.z += wz * amount;
  }

  updateMesh(dt) {
    const v = this.velocity;
    if (Math.hypot(v.x, v.z) > 0.5) {
      const target = Math.atan2(v.x, v.z);
      let diff = target - this.facing;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.facing += diff * Math.min(1, dt * 12);
    }
    this.mesh.position.copy(this.position);
    this.mesh.rotation.y = this.facing;
    const body = this.mesh.userData.body;
    const targetScaleY = this.sliding ? 0.55 : 1;
    body.scale.y += (targetScaleY - body.scale.y) * Math.min(1, dt * 16);
    body.position.y = 0.5 + 0.45 * body.scale.y + (this.sliding ? 0 : 0);
    this.mesh.rotation.x = this.sliding ? -0.5 : 0;
  }

  updateCamera(dt) {
    const cam = this.game.camera;
    const target = new THREE.Vector3(this.position.x, this.position.y + 1.4, this.position.z);
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const offset = new THREE.Vector3(
      Math.sin(this.yaw) * cp,
      sp,
      Math.cos(this.yaw) * cp
    ).multiplyScalar(this.camDist);
    const desired = target.clone().add(offset);
    const minY = heightAt(desired.x, desired.z) + 0.6;
    if (desired.y < minY) desired.y = minY;
    cam.position.lerp(desired, Math.min(1, dt * 18));
    cam.lookAt(target);

    // speed-based FOV kick
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const fov = 70 + Math.min(18, Math.max(0, speed - 9) * 0.6);
    cam.fov += (fov - cam.fov) * Math.min(1, dt * 4);
    cam.updateProjectionMatrix();
  }
}
