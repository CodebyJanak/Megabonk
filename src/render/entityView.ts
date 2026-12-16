import * as THREE from 'three';
import type { GameState } from '../core/game';
import type { EnemyState } from '../sim/enemies';
import type { ProjectileKind } from '../sim/projectiles';
import type { Vec3 } from '../world/types';
import { WEAPONS } from '../data/weapons';

export interface ScreenPoint {
  x: number;
  y: number;
  visible: boolean;
}

export interface EntityView {
  sync(state: GameState): void;
  project(position: Vec3): ScreenPoint;
  dispose(): void;
}

const MAX_STANDARD = 300;
const MAX_GEMS = 800;
const GOLD = new THREE.Color(0xf5c451);
const BURN = new THREE.Color(0xff7a33);
const FLASH = new THREE.Color(0xfff3cf);

interface LargeView {
  group: THREE.Group;
  bodyMaterial: THREE.MeshStandardMaterial;
  ring: THREE.Mesh;
  ringMaterial: THREE.MeshBasicMaterial;
}

interface ProjectileView {
  kind: ProjectileKind;
  mesh: THREE.Mesh;
}

function disposeGroup(group: THREE.Group): void {
  group.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
      if (Array.isArray(object.material)) {
        object.material.forEach((material) => material.dispose());
      } else {
        object.material.dispose();
      }
    }
  });
}

function createLargeView(enemy: EnemyState): LargeView {
  const group = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: enemy.color,
    roughness: 0.7,
    metalness: 0.08,
    flatShading: true,
  });
  const body = new THREE.Mesh(
    new THREE.IcosahedronGeometry(enemy.tier === 'boss' ? 0.58 : 0.55, enemy.tier === 'boss' ? 1 : 0),
    bodyMaterial,
  );
  body.position.y = 0.58;
  group.add(body);

  const shardMaterial = new THREE.MeshStandardMaterial({
    color: new THREE.Color(enemy.color).lerp(new THREE.Color(0xffffff), 0.28),
    roughness: 0.55,
    flatShading: true,
  });
  const spikeCount = enemy.tier === 'boss' ? 8 : 5;
  for (let index = 0; index < spikeCount; index += 1) {
    const angle = (index / spikeCount) * Math.PI * 2;
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.11, enemy.tier === 'boss' ? 0.72 : 0.5, 5), shardMaterial);
    spike.position.set(Math.cos(angle) * 0.42, 0.98, Math.sin(angle) * 0.42);
    spike.rotation.z = Math.cos(angle) * 0.45;
    spike.rotation.x = Math.sin(angle) * 0.45;
    group.add(spike);
  }

  const ringMaterial = new THREE.MeshBasicMaterial({
    color: 0xff5533,
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const ringGeometry = new THREE.RingGeometry(1.08, 1.32, 48);
  ringGeometry.rotateX(-Math.PI / 2);
  const ring = new THREE.Mesh(ringGeometry, ringMaterial);
  ring.position.y = 0.06;
  ring.visible = false;
  ring.renderOrder = 3;
  group.add(ring);

  return { group, bodyMaterial, ring, ringMaterial };
}

export function createEntityView(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  viewport: () => { width: number; height: number },
): EntityView {
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const projected = new THREE.Vector3();

  const standardGeometry = new THREE.IcosahedronGeometry(0.55, 0);
  const standardMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.85,
    metalness: 0,
    flatShading: true,
  });
  const standard = new THREE.InstancedMesh(standardGeometry, standardMaterial, MAX_STANDARD);
  standard.count = 0;
  standard.frustumCulled = false;
  standard.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(standard);

  const rangedGeometry = new THREE.TorusGeometry(0.54, 0.035, 6, 20);
  const rangedMaterial = new THREE.MeshBasicMaterial({
    color: 0xc58bff,
    transparent: true,
    opacity: 0.75,
    toneMapped: false,
  });
  const ranged = new THREE.InstancedMesh(rangedGeometry, rangedMaterial, MAX_STANDARD);
  ranged.count = 0;
  ranged.frustumCulled = false;
  ranged.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(ranged);

  const gemGeometry = new THREE.OctahedronGeometry(0.18, 0);
  const gemMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const gems = new THREE.InstancedMesh(gemGeometry, gemMaterial, MAX_GEMS);
  gems.count = 0;
  gems.frustumCulled = false;
  gems.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(gems);

  const projectileGeometry: Record<ProjectileKind, THREE.BufferGeometry> = {
    fireball: new THREE.SphereGeometry(1, 12, 10),
    enemy: new THREE.SphereGeometry(1, 8, 6),
    bounce: new THREE.DodecahedronGeometry(1, 0),
    pierce: new THREE.OctahedronGeometry(1, 0),
  };
  const projectileMaterial: Record<ProjectileKind, THREE.MeshStandardMaterial> = {
    fireball: new THREE.MeshStandardMaterial({
      color: 0xff8b3d,
      emissive: 0xff5a12,
      emissiveIntensity: 1.8,
      roughness: 0.35,
    }),
    enemy: new THREE.MeshStandardMaterial({
      color: 0xc44568,
      emissive: 0x6a0d2a,
      emissiveIntensity: 0.9,
      roughness: 0.4,
    }),
    bounce: new THREE.MeshStandardMaterial({ color: 0xe8e0c8, roughness: 0.55 }),
    pierce: new THREE.MeshStandardMaterial({
      color: 0x8fe28a,
      emissive: 0x2c8f3a,
      emissiveIntensity: 0.9,
      roughness: 0.4,
    }),
  };
  const projectileViews = new Map<number, ProjectileView>();
  const freeProjectiles: Record<ProjectileKind, THREE.Mesh[]> = {
    fireball: [],
    enemy: [],
    bounce: [],
    pierce: [],
  };

  const hazardGeometry = new THREE.CircleGeometry(1, 32);
  hazardGeometry.rotateX(-Math.PI / 2);
  const hazardViews = new Map<number, THREE.Mesh>();
  const freeHazards: THREE.Mesh[] = [];

  const largeViews = new Map<number, LargeView>();

  const haloGroup = new THREE.Group();
  const haloCount = 4;
  const haloMeshes: THREE.Mesh[] = [];
  const haloGeometry = new THREE.SphereGeometry(0.18, 10, 8);
  const haloMaterial = new THREE.MeshStandardMaterial({
    color: 0xb8f07a,
    emissive: 0x5a9b2f,
    emissiveIntensity: 1.2,
    roughness: 0.35,
  });
  for (let index = 0; index < haloCount; index += 1) {
    const mesh = new THREE.Mesh(haloGeometry, haloMaterial);
    mesh.visible = false;
    haloMeshes.push(mesh);
    haloGroup.add(mesh);
  }
  haloGroup.visible = false;
  scene.add(haloGroup);

  const acquireProjectile = (kind: ProjectileKind): THREE.Mesh => {
    const free = freeProjectiles[kind].pop();
    if (free) {
      free.visible = true;
      return free;
    }
    const mesh = new THREE.Mesh(projectileGeometry[kind], projectileMaterial[kind]);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };

  const releaseProjectile = (view: ProjectileView): void => {
    view.mesh.visible = false;
    freeProjectiles[view.kind].push(view.mesh);
  };

  const acquireHazard = (): THREE.Mesh => {
    const free = freeHazards.pop();
    if (free) {
      free.visible = true;
      return free;
    }
    const material = new THREE.MeshBasicMaterial({
      color: 0xff7a33,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(hazardGeometry, material);
    mesh.renderOrder = 2;
    scene.add(mesh);
    return mesh;
  };

  const removeLarge = (id: number): void => {
    const view = largeViews.get(id);
    if (!view) {
      return;
    }
    scene.remove(view.group);
    disposeGroup(view.group);
    largeViews.delete(id);
  };

  return {
    sync(state: GameState): void {
      const run = state.run;
      const elapsed = run.elapsed;
      const activeLarge = new Set<number>();
      let standardCount = 0;
      let rangedCount = 0;

      for (const enemy of run.enemyPool.enemies) {
        if (!enemy.active) {
          continue;
        }
        if (enemy.tier !== 'standard') {
          activeLarge.add(enemy.id);
          let view = largeViews.get(enemy.id);
          if (!view) {
            view = createLargeView(enemy);
            largeViews.set(enemy.id, view);
            scene.add(view.group);
          }
          view.group.position.set(enemy.position.x, enemy.position.y, enemy.position.z);
          view.group.scale.setScalar(enemy.scale);
          view.bodyMaterial.color.setHex(enemy.color);
          view.bodyMaterial.emissive.setHex(
            enemy.hitFlash > 0 ? 0xfff2cc : enemy.enraged ? 0x8a1a00 : 0x000000,
          );
          view.bodyMaterial.emissiveIntensity = enemy.hitFlash > 0 ? 1.5 : enemy.enraged ? 0.7 : 0;
          const boss = run.boss;
          if (boss && boss.bossId === enemy.id && boss.telegraph > 0) {
            const progress = 1 - Math.min(1, boss.telegraph / Math.max(0.01, boss.telegraphDuration));
            view.ring.visible = true;
            view.ring.scale.setScalar(0.35 + progress * 0.65);
            view.ringMaterial.color.setHex(
              boss.action === 'slam' ? 0xff4d2f : boss.action === 'volley' ? 0xffa53d : 0xc06bff,
            );
            view.ringMaterial.opacity = 0.2 + progress * 0.55;
          } else {
            view.ring.visible = false;
          }
          continue;
        }

        if (standardCount < MAX_STANDARD) {
          const bob = enemy.ranged ? Math.sin(elapsed * 3 + enemy.id) * 0.1 : 0;
          dummy.position.set(enemy.position.x, enemy.position.y + enemy.radius * 0.9 + bob, enemy.position.z);
          dummy.rotation.set(0, elapsed * 0.35 + enemy.id, 0);
          dummy.scale.setScalar(enemy.scale);
          dummy.updateMatrix();
          standard.setMatrixAt(standardCount, dummy.matrix);
          color.setHex(enemy.color);
          if (enemy.elite) {
            color.lerp(GOLD, 0.35);
          }
          if (enemy.statuses.burnRemaining > 0) {
            color.lerp(BURN, 0.4);
          }
          if (enemy.hitFlash > 0) {
            color.copy(FLASH);
          }
          standard.setColorAt(standardCount, color);
          standardCount += 1;
        }

        if (enemy.ranged && rangedCount < MAX_STANDARD) {
          dummy.position.set(enemy.position.x, enemy.position.y + 1.25, enemy.position.z);
          dummy.rotation.set(Math.PI / 2, elapsed * 1.4 + enemy.id, 0);
          dummy.scale.setScalar(enemy.scale);
          dummy.updateMatrix();
          ranged.setMatrixAt(rangedCount, dummy.matrix);
          rangedCount += 1;
        }
      }

      for (const id of [...largeViews.keys()]) {
        if (!activeLarge.has(id)) {
          removeLarge(id);
        }
      }

      standard.count = standardCount;
      standard.instanceMatrix.needsUpdate = true;
      if (standard.instanceColor) {
        standard.instanceColor.needsUpdate = true;
      }
      ranged.count = rangedCount;
      ranged.instanceMatrix.needsUpdate = true;
      ranged.visible = rangedCount > 0;

      let gemCount = 0;
      for (const gem of run.gems) {
        if (!gem.active || gemCount >= MAX_GEMS) {
          continue;
        }
        dummy.position.set(
          gem.position.x,
          gem.position.y + 0.42 + Math.sin(elapsed * 2.2 + gem.id) * 0.08,
          gem.position.z,
        );
        dummy.rotation.set(0, elapsed * 1.6 + gem.id, 0);
        dummy.scale.setScalar(gem.value >= 50 ? 1.7 : gem.value >= 5 ? 1.35 : 1);
        dummy.updateMatrix();
        gems.setMatrixAt(gemCount, dummy.matrix);
        color.setHex(gem.value >= 50 ? 0xffc857 : gem.value >= 5 ? 0x7dff9a : 0x71e0ff);
        gems.setColorAt(gemCount, color);
        gemCount += 1;
      }
      gems.count = gemCount;
      gems.instanceMatrix.needsUpdate = true;
      if (gems.instanceColor) {
        gems.instanceColor.needsUpdate = true;
      }
      gems.visible = gemCount > 0;

      const activeProjectiles = new Set<number>();
      for (const projectile of run.projectiles) {
        if (!projectile.active) {
          continue;
        }
        activeProjectiles.add(projectile.id);
        let view = projectileViews.get(projectile.id);
        if (!view || view.kind !== projectile.kind) {
          if (view) {
            releaseProjectile(view);
          }
          view = { kind: projectile.kind, mesh: acquireProjectile(projectile.kind) };
          projectileViews.set(projectile.id, view);
        }
        view.mesh.position.set(projectile.position.x, projectile.position.y, projectile.position.z);
        const spin = elapsed * (projectile.kind === 'bounce' ? 7 : 2.5) + projectile.id;
        view.mesh.rotation.set(spin * 0.4, spin * 0.7, spin * 0.25);
        const pulse = projectile.kind === 'fireball' ? 1 + Math.sin(elapsed * 18) * 0.08 : 1;
        view.mesh.scale.setScalar(Math.max(0.12, projectile.radius) * pulse);
      }
      for (const [id, view] of [...projectileViews.entries()]) {
        if (!activeProjectiles.has(id)) {
          releaseProjectile(view);
          projectileViews.delete(id);
        }
      }

      const activeHazards = new Set<number>();
      for (const hazard of run.hazards) {
        if (!hazard.active) {
          continue;
        }
        activeHazards.add(hazard.id);
        let mesh = hazardViews.get(hazard.id);
        if (!mesh) {
          mesh = acquireHazard();
          hazardViews.set(hazard.id, mesh);
        }
        mesh.position.set(hazard.position.x, hazard.position.y + 0.06, hazard.position.z);
        mesh.scale.setScalar(hazard.radius);
        const material = mesh.material as THREE.MeshBasicMaterial;
        material.opacity = 0.18 + 0.1 * Math.max(0, Math.min(1, hazard.remaining / 4));
      }
      for (const [id, mesh] of [...hazardViews.entries()]) {
        if (!activeHazards.has(id)) {
          mesh.visible = false;
          freeHazards.push(mesh);
          hazardViews.delete(id);
        }
      }

      const stoneHalo = run.weaponSlots.find((slot) => slot.weaponId === 'stone-halo');
      const haloDef = WEAPONS.find((weapon) => weapon.id === 'stone-halo');
      if (stoneHalo && haloDef) {
        const count = Math.min(haloCount, Math.max(1, haloDef.count));
        haloGroup.visible = true;
        haloGroup.position.set(state.player.position.x, state.player.position.y + 1.0, state.player.position.z);
        for (let index = 0; index < haloCount; index += 1) {
          const mesh = haloMeshes[index]!;
          if (index >= count) {
            mesh.visible = false;
            continue;
          }
          const angle = (index / count) * Math.PI * 2;
          mesh.visible = true;
          mesh.position.set(Math.cos(angle) * haloDef.range, Math.sin(elapsed * 2 + index) * 0.12, Math.sin(angle) * haloDef.range);
        }
      } else {
        haloGroup.visible = false;
      }
    },
    project(position: Vec3): ScreenPoint {
      projected.set(position.x, position.y, position.z).project(camera);
      const size = viewport();
      return {
        x: (projected.x * 0.5 + 0.5) * size.width,
        y: (-projected.y * 0.5 + 0.5) * size.height,
        visible: projected.z >= -1 && projected.z <= 1,
      };
    },
    dispose(): void {
      scene.remove(standard);
      standardGeometry.dispose();
      standardMaterial.dispose();
      scene.remove(ranged);
      rangedGeometry.dispose();
      rangedMaterial.dispose();
      scene.remove(gems);
      gemGeometry.dispose();
      gemMaterial.dispose();
      for (const mesh of projectileViews.values()) {
        scene.remove(mesh.mesh);
      }
      projectileViews.clear();
      for (const kind of Object.keys(projectileGeometry) as ProjectileKind[]) {
        for (const mesh of freeProjectiles[kind]) {
          scene.remove(mesh);
        }
        projectileGeometry[kind].dispose();
        projectileMaterial[kind].dispose();
      }
      for (const mesh of hazardViews.values()) {
        scene.remove(mesh);
        (mesh.material as THREE.Material).dispose();
      }
      for (const mesh of freeHazards) {
        scene.remove(mesh);
        (mesh.material as THREE.Material).dispose();
      }
      hazardGeometry.dispose();
      hazardViews.clear();
      freeHazards.length = 0;
      for (const id of [...largeViews.keys()]) {
        removeLarge(id);
      }
      scene.remove(haloGroup);
      haloGeometry.dispose();
      haloMaterial.dispose();
    },
  };
}
