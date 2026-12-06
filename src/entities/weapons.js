import * as THREE from 'three';

const MAX_PROJ = 160;
const MAX_BLADES = 8;
export const MAX_LEVEL = 5;

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();

/** Data-driven weapon definitions. stats(level) returns the numbers used when firing. */
export const WEAPONS = {
  bolt: {
    name: 'Magic Bolt', icon: '🔮',
    desc: 'Fires bolts at the nearest enemy.',
    up: 'Faster fire and more damage. Extra bolts and pierce at higher levels.',
    stats: (lv) => ({
      cooldown: Math.max(0.25, 0.75 - 0.06 * (lv - 1)),
      damage: 12 + 5 * (lv - 1),
      speed: 32, range: 32, life: 1.2,
      count: 1 + Math.floor((lv - 1) / 2),
      pierce: Math.floor(lv / 3),
    }),
  },
  shockwave: {
    name: 'Bonk Ring', icon: '💥',
    desc: 'Pulses a damaging knockback ring around you.',
    up: 'Bigger ring, more damage, faster pulses.',
    stats: (lv) => ({
      cooldown: Math.max(1.0, 2.4 - 0.18 * (lv - 1)),
      damage: 14 + 6 * (lv - 1),
      radius: 6 + 0.8 * (lv - 1),
      knock: 9,
    }),
  },
  orbit: {
    name: 'Orbit Blades', icon: '🌀',
    desc: 'Blades spin around you and shred whatever they touch.',
    up: 'More blades and more damage.',
    stats: (lv) => ({ count: Math.min(MAX_BLADES, 1 + lv), damage: 8 + 4 * (lv - 1), radius: 3.2 + 0.2 * (lv - 1), speed: 3.4 }),
  },
};

export class WeaponSystem {
  constructor(game) {
    this.game = game;
    this.owned = {}; // id -> { level, timer }
    this.projectiles = [];
    this.rings = [];
    this.orbitAngle = 0;

    this.projMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.28, 8, 6), new THREE.MeshBasicMaterial({ color: 0x66ccff }), MAX_PROJ);
    this.projMesh.count = 0;
    this.projMesh.frustumCulled = false;
    game.scene.add(this.projMesh);

    this.bladeMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.5, 0).scale(0.5, 0.35, 1.3), new THREE.MeshBasicMaterial({ color: 0xff6bd6 }), MAX_BLADES);
    this.bladeMesh.count = 0;
    this.bladeMesh.frustumCulled = false;
    game.scene.add(this.bladeMesh);

    this.ringGeo = new THREE.RingGeometry(0.92, 1, 48).rotateX(-Math.PI / 2);

    this.add('bolt'); // starting weapon; others come from level-up picks
  }

  add(id) {
    if (this.owned[id]) this.owned[id].level = Math.min(MAX_LEVEL, this.owned[id].level + 1);
    else this.owned[id] = { level: 1, timer: 0.3 };
  }

  update(dt, game) {
    const st = game.state;
    for (const [id, w] of Object.entries(this.owned)) {
      if (id === 'orbit') continue;
      const s = WEAPONS[id].stats(w.level);
      w.timer -= dt;
      if (w.timer > 0) continue;
      if (id === 'bolt' && this.fireBolt(s, st)) w.timer = s.cooldown * st.cooldownMult;
      else if (id === 'shockwave' && this.fireRing(s, st)) w.timer = s.cooldown * st.cooldownMult;
      else w.timer = 0.1; // nothing in range, retry soon
    }
    this.updateOrbit(dt);
    this.updateProjectiles(dt);
    this.updateRings(dt);
  }

  fireBolt(s, st) {
    const pp = this.game.player.position;
    const target = this.game.enemies.nearest(pp.x, pp.z, s.range);
    if (!target) return false;
    const baseAng = Math.atan2(target.z - pp.z, target.x - pp.x);
    for (let i = 0; i < s.count; i++) {
      if (this.projectiles.length >= MAX_PROJ) break;
      const a = baseAng + (i - (s.count - 1) / 2) * 0.18;
      this.projectiles.push({
        x: pp.x, y: pp.y + 1.1, z: pp.z,
        vx: Math.cos(a) * s.speed, vz: Math.sin(a) * s.speed,
        vy: ((target.y + 0.8) - (pp.y + 1.1)) / Math.max(0.1, Math.hypot(target.x - pp.x, target.z - pp.z) / s.speed),
        life: s.life, dmg: s.damage * st.damageMult, pierce: s.pierce, hit: new Set(),
      });
    }
    return true;
  }

  updateProjectiles(dt) {
    const enemies = this.game.enemies.list;
    const keep = [];
    for (const pr of this.projectiles) {
      pr.x += pr.vx * dt; pr.y += pr.vy * dt; pr.z += pr.vz * dt;
      pr.life -= dt;
      let alive = pr.life > 0;
      if (alive) {
        for (const e of enemies) {
          if (e.dead || pr.hit.has(e)) continue;
          const r = e.r + 0.3;
          if ((e.x - pr.x) ** 2 + (e.z - pr.z) ** 2 < r * r && pr.y < e.y + e.scale * 1.8 && pr.y > e.y - 0.3) {
            pr.hit.add(e);
            this.game.enemies.damage(e, pr.dmg, pr.x - pr.vx * 0.1, pr.z - pr.vz * 0.1, 3);
            if (pr.pierce-- <= 0) { alive = false; break; }
          }
        }
      }
      if (alive) keep.push(pr);
    }
    this.projectiles = keep;

    this.projMesh.count = keep.length;
    for (let i = 0; i < keep.length; i++) {
      const pr = keep[i];
      this.projMesh.setMatrixAt(i, _m.compose(_p.set(pr.x, pr.y, pr.z), _q.identity(), _s.setScalar(1)));
    }
    this.projMesh.instanceMatrix.needsUpdate = true;
  }

  updateOrbit(dt) {
    const w = this.owned.orbit;
    if (!w) return;
    const game = this.game;
    const s = WEAPONS.orbit.stats(w.level);
    const dmg = s.damage * game.state.damageMult;
    const pp = game.player.position;
    const now = game.time;
    this.orbitAngle += s.speed * dt;
    this.bladeMesh.count = s.count;
    for (let i = 0; i < s.count; i++) {
      const a = this.orbitAngle + (i * Math.PI * 2) / s.count;
      const bx = pp.x + Math.cos(a) * s.radius;
      const bz = pp.z + Math.sin(a) * s.radius;
      const by = pp.y + 1.0;
      this.bladeMesh.setMatrixAt(i, _m.compose(_p.set(bx, by, bz), _q.setFromEuler(_e.set(0, -a, 0)), _s.setScalar(1)));
      for (const e of game.enemies.list) {
        if (e.dead || e.orbitCd > now) continue;
        const r = e.r + 0.7;
        if ((e.x - bx) ** 2 + (e.z - bz) ** 2 < r * r && by < e.y + e.scale * 1.8 + 0.3) {
          game.enemies.damage(e, dmg, pp.x, pp.z, 5);
          e.orbitCd = now + 0.4;
        }
      }
    }
    this.bladeMesh.instanceMatrix.needsUpdate = true;
  }

  fireRing(s, st) {
    const pp = this.game.player.position;
    if (!this.game.enemies.nearest(pp.x, pp.z, s.radius)) return false;
    const dmg = s.damage * st.damageMult;
    for (const e of this.game.enemies.list) {
      if (e.dead) continue;
      if ((e.x - pp.x) ** 2 + (e.z - pp.z) ** 2 < (s.radius + e.r) ** 2) {
        this.game.enemies.damage(e, dmg, pp.x, pp.z, s.knock);
      }
    }
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.set(pp.x, pp.y + 0.25, pp.z);
    this.game.scene.add(mesh);
    this.rings.push({ mesh, t: 0, radius: s.radius });
    return true;
  }

  updateRings(dt) {
    const keep = [];
    for (const r of this.rings) {
      r.t += dt;
      const k = r.t / 0.35;
      if (k >= 1) {
        this.game.scene.remove(r.mesh);
        r.mesh.material.dispose();
        continue;
      }
      const sc = Math.max(0.01, r.radius * (1 - (1 - k) ** 2));
      r.mesh.scale.set(sc, 1, sc);
      r.mesh.material.opacity = 1 - k;
      keep.push(r);
    }
    this.rings = keep;
  }
}
