import * as THREE from 'three';
import type { GameState } from '../core/game';

export interface TestScene {
  render(state: GameState, alpha: number): void;
  resize(width: number, height: number): void;
  setSpeedVisible(visible: boolean): void;
  dispose(): void;
}

function terrainHeight(x: number, z: number): number {
  return (
    0.6 * Math.sin(x * 0.18) * Math.cos(z * 0.15) +
    0.25 * Math.sin((x + z) * 0.32)
  );
}

export function createTestScene(canvas: HTMLCanvasElement): TestScene {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0e1a20);
  scene.fog = new THREE.FogExp2(0x0e1a20, 0.018);

  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 300);
  camera.position.set(7, 5, 9);
  camera.lookAt(0, 1, 0);

  const hemi = new THREE.HemisphereLight(0xbfe3ff, 0x243326, 1.4);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d0, 2.2);
  sun.position.set(10, 16, 8);
  scene.add(sun);

  const groundGeometry = new THREE.PlaneGeometry(100, 100, 96, 96);
  groundGeometry.rotateX(-Math.PI / 2);
  const position = groundGeometry.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setY(i, terrainHeight(x, z));
  }
  position.needsUpdate = true;
  groundGeometry.computeVertexNormals();
  const groundMaterial = new THREE.MeshStandardMaterial({
    color: 0x3d6b4c,
    roughness: 0.96,
    metalness: 0,
  });
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  scene.add(ground);

  const grid = new THREE.GridHelper(100, 50, 0x2c4a3b, 0x244034);
  grid.position.y = 0.02;
  scene.add(grid);

  const capsuleGeometry = new THREE.CapsuleGeometry(0.4, 1.0, 6, 12);
  const capsuleMaterial = new THREE.MeshStandardMaterial({
    color: 0xffb347,
    roughness: 0.5,
    metalness: 0.1,
  });
  const player = new THREE.Mesh(capsuleGeometry, capsuleMaterial);
  player.position.set(0, terrainHeight(0, 0) + 1.1, 0);
  scene.add(player);

  const speedBadge = document.createElement('div');
  speedBadge.className = 'speed-badge';
  speedBadge.textContent = 'SPEED 0.0';
  document.body.appendChild(speedBadge);

  const resize = (width: number, height: number): void => {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  resize(canvas.clientWidth || 800, canvas.clientHeight || 600);

  return {
    render(state: GameState, _alpha: number): void {
      const groundY = terrainHeight(0, 0);
      player.position.y = groundY + 1.1 + Math.sin(state.elapsed * 2) * 0.08;
      player.rotation.y = state.elapsed * 0.6;
      renderer.render(scene, camera);
    },
    resize,
    setSpeedVisible(visible: boolean): void {
      speedBadge.hidden = !visible;
    },
    dispose(): void {
      speedBadge.remove();
      groundGeometry.dispose();
      groundMaterial.dispose();
      capsuleGeometry.dispose();
      capsuleMaterial.dispose();
      renderer.dispose();
    },
  };
}
