import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

function paint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  const c = new THREE.Color(hex);
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) arr.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

/**
 * Gives swarm enemies a face and horns. Vertex colors are multiplied by the per-instance
 * tint, so the body takes the enemy color while eyes stay dark and horns stay pale.
 */
export function upgradeEnemyModel(game) {
  const geo = mergeGeometries([
    paint(new THREE.IcosahedronGeometry(0.8, 0).translate(0, 0.8, 0), 0xffffff),
    paint(new THREE.BoxGeometry(0.2, 0.2, 0.1).translate(-0.28, 1.0, 0.72), 0x111111),
    paint(new THREE.BoxGeometry(0.2, 0.2, 0.1).translate(0.28, 1.0, 0.72), 0x111111),
    paint(new THREE.ConeGeometry(0.14, 0.45, 5).rotateZ(0.35).translate(-0.4, 1.65, 0), 0xffe9c4),
    paint(new THREE.ConeGeometry(0.14, 0.45, 5).rotateZ(-0.35).translate(0.4, 1.65, 0), 0xffe9c4),
  ]);
  const mesh = game.enemies.mesh;
  mesh.geometry.dispose();
  mesh.geometry = geo;
  mesh.material.vertexColors = true;
  mesh.material.needsUpdate = true;
}
