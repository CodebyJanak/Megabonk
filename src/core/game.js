import * as THREE from 'three';
import { Input } from './input.js';
import { World } from '../world/world.js';
import { Player } from '../entities/player.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.paused = true;
    this.time = 0;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 400);

    this.input = new Input(canvas);
    this.world = new World(this.scene);
    this.player = new Player(this);

    /** Anything with update(dt, game). Later phases add enemies, weapons, XP, etc. */
    this.systems = [this.player];

    this.hudSpeed = document.getElementById('hud-speed');
    this.hudFps = document.getElementById('hud-fps');
    this._fpsAcc = 0;
    this._fpsFrames = 0;

    addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  start() {
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 1 / 20);

    if (!this.paused) {
      this.time += dt;
      for (const s of this.systems) s.update(dt, this);
      this.world.update(dt, this);
      this.updateHud(dt);
    }

    this.input.endFrame();
    this.renderer.render(this.scene, this.camera);
  }

  updateHud(dt) {
    this._fpsAcc += dt;
    this._fpsFrames++;
    if (this._fpsAcc >= 0.5) {
      this.hudFps.textContent = Math.round(this._fpsFrames / this._fpsAcc) + ' fps';
      this._fpsAcc = 0;
      this._fpsFrames = 0;
    }
    const v = this.player.velocity;
    this.hudSpeed.textContent = Math.hypot(v.x, v.z).toFixed(1) + ' m/s';
  }
}
