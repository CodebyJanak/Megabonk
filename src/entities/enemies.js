import * as THREE from 'three';
import { heightAt, ARENA_RADIUS } from '../world/world.js';

const MAX = 350;
const CELL = 2.5;

export const ENEMY_TYPES = {
  grunt: { hp: 24, speed: 4.2, dmg: 8, r: 0.7, scale: 1.0, color: 0xd9534f, xp: 1 },
  runner: { hp: 12, speed: 7.0, dmg: 5, r: 0.5, scale: 0.7, color: 0xf0ad4e, xp: 1 },
  brute: { hp: 110, speed: 3.0, dmg: 16, r: 1.15, scale: 1.7, color: 0x8e44ad, xp: 6 },
};

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();
const _c = new THREE.Color();
const _white = new THREE.Color(0xffffff);

/** Swarm enemies rendered as a single InstancedMesh. Placeholder blobs until glTF in Phase 4. */
export class EnemyManager {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.spawnAcc = 0;
    this.nextId = 0;

    const geo = new THREE.IcosahedronGeometry(0.8, 0);
    geo.translate(0, 0.8, 0);
    const mat = new THREE.MeshLambertMaterial({ flatShading: true });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.count = 0;
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, _white);
    game.scene.add(this.mesh);
  }

  spawn(type, x, z, hpScale = 1) {
    const t = ENEMY_TYPES[type];
    this.list.push({
      id: this.nextId++, type, base: new THREE.Color(t.color),
      x, z, y: heightAt(x, z),
      hp: t.hp * hpScale, maxHp: t.hp * hpScale,
      speed: t.speed, dmg: t.dmg, r: t.r, scale: t.scale, xp: t.xp,
      flash: 0, kx: 0, kz: 0, dead: false,
    });
  }

  spawnWave(p, time) {
    const a = Math.random() * Math.PI * 2;
    const d = 38 + Math.random() * 14;
    let x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    const rd = Math.hypot(x, z);
    if (rd > ARENA_RADIUS - 2) { x *= (ARENA_RADIUS - 2) / rd; z *= (ARENA_RADIUS - 2) / rd; }
    const r = Math.random();
    let type = 'grunt';
    if (time > 150 && r < 0.08) type = 'brute';
    else if (time > 45 && r < 0.35) type = 'runner';
    this.spawn(type, x, z, 1 + time / 120);
  }

  damage(e, amount, fromX, fromZ, knock = 4) {
    if (e.dead) return;
    e.hp -= amount;
    e.flash = 0.1;
    const dx = e.x - fromX, dz = e.z - fromZ;
    const d = Math.hypot(dx, dz) || 1;
    e.kx += (dx / d) * knock;
    e.kz += (dz / d) * knock;
    if (e.hp <= 0) {
      e.dead = true;
      this.game.state.kills++;
      this.game.pickups.spawn(e.x, e.y + 0.6, e.z, e.xp);
    }
  }

  nearest(x, z, range) {
    let best = null, bd = range * range;
    for (const e of this.list) {
      if (e.dead) continue;
      const d = (e.x - x) ** 2 + (e.z - z) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  update(dt, game) {
    const p = game.player.position;
    const t = game.time;

    // spawner: ramps up over time
    this.spawnAcc += (1.2 + t * 0.04) * dt;
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      if (this.list.length < MAX - 1) this.spawnWave(p, t);
    }

    // spatial grid for separation
    const grid = new Map();
    for (const e of this.list) {
      e.cx = Math.floor(e.x / CELL);
      e.cz = Math.floor(e.z / CELL);
      const k = (e.cx + 512) * 1024 + (e.cz + 512);
      const arr = grid.get(k);
      if (arr) arr.push(e); else grid.set(k, [e]);
    }

    for (const e of this.list) {
      const dx = p.x - e.x, dz = p.z - e.z;
      const d = Math.hypot(dx, dz) || 1;
      let vx = 0, vz = 0;
      if (d > e.r + 0.4) { vx = (dx / d) * e.speed; vz = (dz / d) * e.speed; }

      let sx = 0, sz = 0;
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const arr = grid.get((e.cx + ox + 512) * 1024 + (e.cz + oz + 512));
          if (!arr) continue;
          for (const o of arr) {
            if (o === e) continue;
            const ex = e.x - o.x, ez = e.z - o.z;
            const dist = Math.hypot(ex, ez);
            const min = (e.r + o.r) * 0.9;
            if (dist < min && dist > 0.001) {
              const push = (min - dist) / min;
              sx += (ex / dist) * push;
              sz += (ez / dist) * push;
            }
          }
        }
      }

      e.x += (vx + e.kx + sx * 8) * dt;
      e.z += (vz + e.kz + sz * 8) * dt;
      const decay = Math.exp(-8 * dt);
      e.kx *= decay; e.kz *= decay;
      e.y = heightAt(e.x, e.z);
      e.flash = Math.max(0, e.flash - dt);

      // contact damage (jumping over them avoids it)
      if (d < e.r + 0.6 && p.y < e.y + e.scale * 1.6) game.state.dmgPlayer?.(e.dmg) ?? game.state.takeDamage(e.dmg);
    }

    this.list = this.list.filter((e) => !e.dead);
    this.render(t);
  }

  render(t) {
    const n = this.list.length;
    this.mesh.count = n;
    for (let i = 0; i < n; i++) {
      const e = this.list[i];
      const bob = Math.abs(Math.sin(t * 9 + e.id)) * 0.18;
      const yaw = Math.atan2(this.game.player.position.x - e.x, this.game.player.position.z - e.z);
      _p.set(e.x, e.y + bob, e.z);
      _q.setFromEuler(_e.set(0, yaw, 0));
      _s.setScalar(e.scale);
      this.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
      this.mesh.setColorAt(i, _c.copy(e.base).lerp(_white, Math.min(1, e.flash * 10)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
