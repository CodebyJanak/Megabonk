import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createEntityView } from '../../src/render/entityView';
import { Game } from '../../src/core/game';
import { InputState } from '../../src/core/input';
import { SaveStore, memoryStorage } from '../../src/core/save';
import { createGymWorld } from '../../src/world/gym';
import { ENEMIES } from '../../src/data/enemies';
import { spawnProjectile } from '../../src/sim/projectiles';

function setup(): {
  game: Game;
  scene: THREE.Scene;
  view: ReturnType<typeof createEntityView>;
} {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 800 / 600, 0.1, 100);
  camera.position.set(0, 0, 5);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  const game = new Game({
    input: new InputState(),
    save: new SaveStore(memoryStorage()),
    world: createGymWorld(),
  });
  const view = createEntityView(scene, camera, () => ({ width: 800, height: 600 }));
  return { game, scene, view };
}

function standardMesh(scene: THREE.Scene): THREE.InstancedMesh {
  const mesh = scene.children.find(
    (child): child is THREE.InstancedMesh =>
      child instanceof THREE.InstancedMesh && child.count <= 300 && child.geometry.type === 'IcosahedronGeometry',
  );
  if (!mesh) {
    throw new Error('standard instanced mesh missing');
  }
  return mesh;
}

describe('createEntityView', () => {
  it('projects world positions into screen space', () => {
    const { scene, view } = setup();
    const point = view.project({ x: 0, y: 0, z: 0 });
    expect(point.visible).toBe(true);
    expect(point.x).toBeCloseTo(400, 4);
    expect(point.y).toBeCloseTo(300, 4);
    view.dispose();
    expect(scene.children).toHaveLength(0);
  });

  it('syncs and releases pooled enemies, projectiles, gems, and bosses', () => {
    const { game, scene, view } = setup();
    const run = game.state.run;
    const enemy = run.enemyPool.spawn(ENEMIES[0]!, { x: 0, y: 0, z: 0 });
    expect(enemy).not.toBeNull();
    spawnProjectile(run, {
      kind: 'enemy',
      weaponId: null,
      position: { x: 0, y: 1, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      radius: 0.4,
      damage: 1,
      life: 2,
      pierceLeft: 0,
      bouncesLeft: 0,
      hostile: true,
    });
    run.gems.push({ id: 1, position: { x: 1, y: 0, z: 0 }, value: 5, active: true });
    view.sync(game.state);
    expect(standardMesh(scene).count).toBe(1);

    const boss = run.enemyPool.spawn(ENEMIES[5]!, { x: 4, y: 0, z: 0 });
    expect(boss).not.toBeNull();
    view.sync(game.state);

    enemy!.active = false;
    boss!.active = false;
    run.projectiles[0]!.active = false;
    run.gems[0]!.active = false;
    view.sync(game.state);
    expect(standardMesh(scene).count).toBe(0);
    view.dispose();
  });
});
