import * as THREE from 'three';
import {
  cameraDesiredPosition,
  collisionAwareCamera,
} from '../sim/camera';
import type { GameState } from '../core/game';
import { BIOMES } from '../world/biomes';
import type { BoxCollider, Prop, Vec3, World } from '../world/types';

export interface GameScene {
  render(state: GameState, alpha: number): void;
  resize(width: number, height: number): void;
  setSpeedVisible(visible: boolean): void;
  project(position: Vec3): { x: number; y: number; visible: boolean };
  dispose(): void;
}

function createPropGroup(prop: Prop): THREE.Group {
  const group = new THREE.Group();

  if (prop.kind === 'tree') {
    const trunkGeometry = new THREE.CylinderGeometry(0.16, 0.24, 1.5, 6);
    const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0x6b4a32, roughness: 1 });
    const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
    trunk.position.y = 0.75;
    group.add(trunk);

    const crownGeometry = new THREE.ConeGeometry(0.95, 2.6, 7);
    const crownMaterial = new THREE.MeshStandardMaterial({ color: 0x2f5f3e, roughness: 0.95 });
    const crown = new THREE.Mesh(crownGeometry, crownMaterial);
    crown.position.y = 2.6;
    group.add(crown);
  } else if (prop.kind === 'cactus') {
    const geometry = new THREE.CylinderGeometry(0.22, 0.3, 2.1, 7);
    const material = new THREE.MeshStandardMaterial({ color: 0x4e7a3d, roughness: 0.9 });
    const body = new THREE.Mesh(geometry, material);
    body.position.y = 1.05;
    group.add(body);
    const armGeometry = new THREE.CylinderGeometry(0.12, 0.16, 0.9, 6);
    const arm = new THREE.Mesh(armGeometry, material);
    arm.position.set(0.35, 1.45, 0);
    arm.rotation.z = Math.PI / 2.6;
    group.add(arm);
  } else if (prop.kind === 'grave') {
    const geometry = new THREE.BoxGeometry(0.55, 1.25, 0.22);
    const material = new THREE.MeshStandardMaterial({ color: 0x6a6876, roughness: 1 });
    const stone = new THREE.Mesh(geometry, material);
    stone.position.y = 0.62;
    stone.rotation.z = 0.04;
    group.add(stone);
  } else {
    const geometry = new THREE.DodecahedronGeometry(0.65, 0);
    const material = new THREE.MeshStandardMaterial({ color: 0x55515c, roughness: 1 });
    const rock = new THREE.Mesh(geometry, material);
    rock.position.y = 0.45;
    group.add(rock);
  }

  group.position.set(prop.x, 0, prop.z);
  group.scale.setScalar(prop.scale);
  group.rotation.y = prop.rotation;
  return group;
}

export function createGameScene(canvas: HTMLCanvasElement, world: World): GameScene {
  const biome = BIOMES[world.biome];
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(biome.fogColor);
  scene.fog = new THREE.FogExp2(biome.fogColor, world.id.startsWith('gym') ? 0.012 : 0.02);

  const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 320);
  camera.position.set(0, 6, -28);

  const hemi = new THREE.HemisphereLight(0xd8f1ff, 0x2a3328, 1.5);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffeccb, 2.2);
  sun.position.set(24, 36, 16);
  scene.add(sun);

  const width = world.bounds.maxX - world.bounds.minX;
  const depth = world.bounds.maxZ - world.bounds.minZ;
  const centerX = (world.bounds.minX + world.bounds.maxX) / 2;
  const centerZ = (world.bounds.minZ + world.bounds.maxZ) / 2;
  const terrainGeometry = new THREE.PlaneGeometry(width, depth, 120, 120);
  terrainGeometry.rotateX(-Math.PI / 2);
  terrainGeometry.translate(centerX, 0, centerZ);

  const position = terrainGeometry.getAttribute('position') as THREE.BufferAttribute;
  const colors = new Float32Array(position.count * 3);
  const groundColor = new THREE.Color(biome.groundColor);
  const waterColor = new THREE.Color(0x2a6f83);
  const mudColor = new THREE.Color(0x5c4730);
  const scratch = new THREE.Color();

  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const height = world.heightAt(x, z);
    position.setY(i, height);
    const surface = world.surfaceAt(x, z);
    scratch.copy(surface === 'water' ? waterColor : surface === 'mud' ? mudColor : groundColor);
    const shade = 0.84 + Math.max(-0.12, Math.min(0.18, height * 0.025));
    scratch.multiplyScalar(shade);
    colors[i * 3] = scratch.r;
    colors[i * 3 + 1] = scratch.g;
    colors[i * 3 + 2] = scratch.b;
  }
  position.needsUpdate = true;
  terrainGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeometry.computeVertexNormals();

  const terrainMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0,
  });
  const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial);
  scene.add(terrain);

  if (world.waterLevel !== null) {
    const waterGeometry = new THREE.PlaneGeometry(width, depth);
    waterGeometry.rotateX(-Math.PI / 2);
    waterGeometry.translate(centerX, world.waterLevel + 0.02, centerZ);
    const waterMaterial = new THREE.MeshStandardMaterial({
      color: 0x2a7b8c,
      transparent: true,
      opacity: 0.55,
      roughness: 0.25,
      metalness: 0.1,
    });
    scene.add(new THREE.Mesh(waterGeometry, waterMaterial));
  }

  for (const prop of world.props) {
    const group = createPropGroup(prop);
    group.position.y = world.heightAt(prop.x, prop.z);
    scene.add(group);
  }

  for (const collider of world.colliders) {
    if (collider.kind !== 'box') {
      continue;
    }
    const box = collider as BoxCollider;
    const boxGeometry = new THREE.BoxGeometry(
      box.maxX - box.minX,
      box.maxY - box.minY,
      box.maxZ - box.minZ,
    );
    const boxMaterial = new THREE.MeshStandardMaterial({
      color: 0x5c6672,
      roughness: 0.9,
    });
    const mesh = new THREE.Mesh(boxGeometry, boxMaterial);
    mesh.position.set(
      (box.minX + box.maxX) / 2,
      (box.minY + box.maxY) / 2,
      (box.minZ + box.maxZ) / 2,
    );
    scene.add(mesh);
  }

  const playerGroup = new THREE.Group();
  const capsuleGeometry = new THREE.CapsuleGeometry(0.4, 1.0, 6, 12);
  const capsuleMaterial = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    roughness: 0.45,
    metalness: 0.1,
  });
  const capsule = new THREE.Mesh(capsuleGeometry, capsuleMaterial);
  capsule.position.y = 0.95;
  playerGroup.add(capsule);

  const faceGeometry = new THREE.SphereGeometry(0.1, 8, 8);
  const faceMaterial = new THREE.MeshStandardMaterial({ color: 0x1a1a22 });
  const face = new THREE.Mesh(faceGeometry, faceMaterial);
  face.position.set(0, 1.25, 0.38);
  playerGroup.add(face);
  scene.add(playerGroup);

  let viewWidth = 1;
  let viewHeight = 1;
  const projected = new THREE.Vector3();

  const speedBadge = document.createElement('div');
  speedBadge.className = 'speed-badge';
  speedBadge.textContent = 'SPEED 0.0';
  document.body.appendChild(speedBadge);

  const resize = (widthPixels: number, heightPixels: number): void => {
    const w = Math.max(1, widthPixels);
    const h = Math.max(1, heightPixels);
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    viewWidth = w;
    viewHeight = h;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  resize(canvas.clientWidth || 800, canvas.clientHeight || 600);

  return {
    render(state: GameState, _alpha: number): void {
      const player = state.player;
      playerGroup.position.set(player.position.x, player.position.y, player.position.z);
      playerGroup.rotation.y = player.facingYaw;

      const target = {
        x: player.position.x,
        y: player.position.y + 1.35,
        z: player.position.z,
      };
      const desired = cameraDesiredPosition(target, state.camera);
      const safe = collisionAwareCamera(target, desired, world);
      camera.position.set(safe.x, safe.y, safe.z);
      camera.lookAt(target.x, target.y, target.z);

      const speed = Math.hypot(player.velocity.x, player.velocity.z);
      speedBadge.textContent = `SPEED ${speed.toFixed(1)}`;
      renderer.render(scene, camera);
    },
    resize,
    setSpeedVisible(visible: boolean): void {
      speedBadge.hidden = !visible;
    },
    project(position: Vec3): { x: number; y: number; visible: boolean } {
      projected.set(position.x, position.y, position.z).project(camera);
      return {
        x: (projected.x * 0.5 + 0.5) * viewWidth,
        y: (-projected.y * 0.5 + 0.5) * viewHeight,
        visible: projected.z >= -1 && projected.z <= 1,
      };
    },
    dispose(): void {
      speedBadge.remove();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const material = object.material;
          if (Array.isArray(material)) {
            material.forEach((entry) => entry.dispose());
          } else {
            material.dispose();
          }
        }
      });
      renderer.dispose();
    },
  };
}
