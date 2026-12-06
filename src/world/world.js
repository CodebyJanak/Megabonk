import * as THREE from 'three';

export const ARENA_RADIUS = 130;

/** Deterministic rolling-hills heightfield. Flat near spawn. */
export function heightAt(x, z) {
  const d = Math.hypot(x, z);
  const flat = THREE.MathUtils.smoothstep(d, 6, 30);
  const h =
    Math.sin(x * 0.05) * 3.2 +
    Math.cos(z * 0.06) * 3.2 +
    Math.sin((x + z) * 0.11) * 1.3 +
    Math.cos(x * 0.13 - z * 0.09) * 0.9;
  return h * flat;
}

/** Terrain gradient (dh/dx, dh/dz) via central differences. */
export function gradientAt(x, z, e = 0.5) {
  return {
    x: (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e),
    z: (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e),
  };
}

// small seeded RNG so the map is identical each run
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class World {
  constructor(scene) {
    this.scene = scene;
    scene.background = new THREE.Color(0x9ad3f0);
    scene.fog = new THREE.Fog(0x9ad3f0, 60, 220);

    this.buildLights();
    this.buildTerrain();
    this.buildProps();
  }

  buildLights() {
    const hemi = new THREE.HemisphereLight(0xdff3ff, 0x4a6b3a, 0.9);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d0, 1.4);
    sun.position.set(60, 90, 40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const s = 45;
    Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 260 });
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
    this.scene.add(sun.target);
    this.sun = sun;
  }

  buildTerrain() {
    const size = ARENA_RADIUS * 2 + 40;
    const seg = 160;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const grassA = new THREE.Color(0x6bbf4a);
    const grassB = new THREE.Color(0x4f9a3a);
    const dirt = new THREE.Color(0x9a7b4f);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const h = heightAt(x, z);
      pos.setY(i, h);
      const g = gradientAt(x, z, 1);
      const slope = Math.min(1, Math.hypot(g.x, g.z) * 2.2);
      c.copy(grassA).lerp(grassB, THREE.MathUtils.clamp((h + 4) / 8, 0, 1)).lerp(dirt, slope * 0.8);
      colors.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    this.scene.add(mesh);
    this.terrain = mesh;
  }

  /** Instanced low-poly trees and rocks. Placeholder art, swap for glTF later. */
  buildProps() {
    const rand = mulberry32(1337);
    const TREES = 260, ROCKS = 140;

    const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 2, 6).translate(0, 1, 0);
    const leafGeo = new THREE.ConeGeometry(1.6, 3.6, 7).translate(0, 3.6, 0);
    const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: 0x6b4a2b }), TREES);
    const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshLambertMaterial({ color: 0x2f7d3a, flatShading: true }), TREES);
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rocks = new THREE.InstancedMesh(rockGeo, new THREE.MeshLambertMaterial({ color: 0x8b8f96, flatShading: true }), ROCKS);
    for (const m of [trunks, leaves, rocks]) { m.castShadow = true; m.receiveShadow = true; }

    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), e = new THREE.Euler();
    this.obstacles = []; // circles {x,z,r} for later collision

    const place = (count, mesh, scaleFn, radiusFn, yLift = 0) => {
      for (let i = 0; i < count; i++) {
        const a = rand() * Math.PI * 2;
        const d = 14 + Math.sqrt(rand()) * (ARENA_RADIUS - 16);
        const x = Math.cos(a) * d, z = Math.sin(a) * d;
        const sc = scaleFn();
        p.set(x, heightAt(x, z) + yLift * sc, z);
        q.setFromEuler(e.set(0, rand() * Math.PI * 2, 0));
        s.set(sc, sc * (mesh === rocks ? 0.7 : 1), sc);
        m4.compose(p, q, s);
        mesh.setMatrixAt(i, m4);
        if (mesh !== leaves) this.obstacles.push({ x, z, r: radiusFn(sc) });
      }
      mesh.instanceMatrix.needsUpdate = true;
    };

    // trees: same RNG stream must be replayed for leaves to match trunks
    const savedRand = mulberry32(4242);
    const treePlacements = [];
    for (let i = 0; i < TREES; i++) {
      const a = savedRand() * Math.PI * 2;
      const d = 14 + Math.sqrt(savedRand()) * (ARENA_RADIUS - 16);
      treePlacements.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, sc: 0.8 + savedRand() * 0.9, rot: savedRand() * 6.28 });
    }
    treePlacements.forEach((t, i) => {
      p.set(t.x, heightAt(t.x, t.z), t.z);
      q.setFromEuler(e.set(0, t.rot, 0));
      s.set(t.sc, t.sc, t.sc);
      m4.compose(p, q, s);
      trunks.setMatrixAt(i, m4);
      leaves.setMatrixAt(i, m4);
      this.obstacles.push({ x: t.x, z: t.z, r: 0.45 * t.sc });
    });
    trunks.instanceMatrix.needsUpdate = true;
    leaves.instanceMatrix.needsUpdate = true;

    place(ROCKS, rocks, () => 0.6 + rand() * 1.4, (sc) => sc * 0.9, 0.3);

    this.scene.add(trunks, leaves, rocks);
  }

  update(dt, game) {
    // keep shadow frustum centred on the player
    const p = game.player.position;
    this.sun.position.set(p.x + 60, p.y + 90, p.z + 40);
    this.sun.target.position.copy(p);
  }
}
