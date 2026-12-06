import * as THREE from 'three';
import { Input } from './input.js';
import { World, heightAt } from '../world/world.js';
import { Player } from '../entities/player.js';
import { PlayerState } from '../entities/state.js';
import { EnemyManager } from '../entities/enemies.js';
import { PickupManager } from '../entities/pickups.js';
import { WeaponSystem } from '../entities/weapons.js';

const $ = (id) => document.getElementById(id);

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.paused = true;
    this.dead = false;
    this.time = 0;
    this.onLevelUp = null; // Phase 3: opens the card picker

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 400);

    this.input = new Input(canvas);
    this.world = new World(this.scene);
    this.world.heightAtSafe = heightAt;
    this.player = new Player(this);
    this.state = new PlayerState(this);
    this.enemies = new EnemyManager(this);
    this.pickups = new PickupManager(this);
    this.weapons = new WeaponSystem(this);

    // update order matters: player first, then things that react to its position
    this.systems = [this.player, this.state, this.enemies, this.weapons, this.pickups];

    this.hud = {
      speed: $('hud-speed'), fps: $('hud-fps'), level: $('hud-level'), time: $('hud-time'), kills: $('hud-kills'),
      hpFill: $('hpfill'), hpText: $('hptext'), xpFill: $('xpfill'),
    };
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

  gameOver() {
    if (this.dead) return;
    this.dead = true;
    this.paused = true;
    document.exitPointerLock();
    const m = Math.floor(this.time / 60), s = Math.floor(this.time % 60).toString().padStart(2, '0');
    $('go-stats').textContent = `Survived ${m}:${s}  |  Level ${this.state.level}  |  ${this.state.kills} kills`;
    $('gameover').classList.remove('hidden');
  }

  updateHud(dt) {
    const h = this.hud, st = this.state;
    this._fpsAcc += dt;
    this._fpsFrames++;
    if (this._fpsAcc >= 0.5) {
      h.fps.textContent = Math.round(this._fpsFrames / this._fpsAcc) + ' fps';
      this._fpsAcc = 0;
      this._fpsFrames = 0;
    }
    const v = this.player.velocity;
    h.speed.textContent = Math.hypot(v.x, v.z).toFixed(1) + ' m/s';
    h.level.textContent = 'LV ' + st.level;
    h.kills.textContent = st.kills + ' kills';
    const m = Math.floor(this.time / 60), s = Math.floor(this.time % 60).toString().padStart(2, '0');
    h.time.textContent = `${m}:${s}`;
    h.hpFill.style.width = (st.hp / st.maxHp) * 100 + '%';
    h.hpText.textContent = `${Math.ceil(st.hp)} / ${st.maxHp}`;
    h.xpFill.style.width = (st.xp / st.xpToNext) * 100 + '%';
  }
}
