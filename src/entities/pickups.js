import * as THREE from 'three';

const MAX = 500;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _e = new THREE.Euler();

/** XP gems. Magnet toward the player inside pickupRadius. */
export class PickupManager {
  constructor(game) {
    this.game = game;
    this.list = [];
    const geo = new THREE.OctahedronGeometry(0.28, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0x55ffb0 });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    game.scene.add(this.mesh);
  }

  spawn(x, y, z, value) {
    if (this.list.length >= MAX) {
      // merge into oldest gem instead of dropping XP
      this.list[0].value += value;
      return;
    }
    this.list.push({ x, y, z, value, vy: 4, magnet: false });
  }

  update(dt, game) {
    const p = game.player.position;
    const st = game.state;
    const pr2 = st.pickupRadius ** 2;
    const keep = [];
    for (const g of this.list) {
      const dx = p.x - g.x, dy = p.y + 1 - g.y, dz = p.z - g.z;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < pr2) g.magnet = true;
      if (g.magnet) {
        const d = Math.sqrt(d2) || 1;
        const sp = 18 + (1 - Math.min(1, d / st.pickupRadius)) * 22;
        g.x += (dx / d) * sp * dt;
        g.y += (dy / d) * sp * dt;
        g.z += (dz / d) * sp * dt;
        if (d < 0.9) { st.addXp(g.value); continue; }
      } else {
        // settle on terrain
        g.vy -= 20 * dt;
        g.y += g.vy * dt;
        const gy = game.world.heightAtSafe(g.x, g.z) + 0.4;
        if (g.y < gy) { g.y = gy; g.vy = 0; }
      }
      keep.push(g);
    }
    this.list = keep;

    const t = game.time;
    this.mesh.count = keep.length;
    for (let i = 0; i < keep.length; i++) {
      const g = keep[i];
      _p.set(g.x, g.y + Math.sin(t * 3 + i) * 0.08, g.z);
      _q.setFromEuler(_e.set(0, t * 2 + i, 0));
      const sc = 0.8 + Math.min(1.2, g.value * 0.08);
      _s.setScalar(sc);
      this.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
