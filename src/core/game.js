import * as THREE from 'three';
import { Input } from './input.js';
import { World, heightAt, ARENA_RADIUS } from '../world/world.js';
import { Player } from '../entities/player.js';
import { PlayerState } from '../entities/state.js';
import { EnemyManager, ENEMY_TYPES } from '../entities/enemies.js';
import { PickupManager } from '../entities/pickups.js';
import { WeaponSystem } from '../entities/weapons.js';
import { UI } from '../ui/ui.js';

const $ = (id) => document.getElementById(id);

const BOSS_INTERVAL = 180; // seconds between bosses
const WIN_TIME = 600; // survive this long to win

// Boss registered here so enemies.js stays generic.
ENEMY_TYPES.boss = { hp: 1400, speed: 3.6, dmg: 24, r: 2.2, scale: 3.6, color: 0xb01030, xp: 40 };

const fmt = (t) => `${Math.floor(t / 60)}:${Math.floor(t % 60).toString().padStart(2, '0')}`;

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.paused = true;
    this.modal = false; // true while the level-up picker is open
    this.dead = false;
    this.time = 0;
    this.passives = {};
    this.boss = null;
    this.bossCount = 0;
    this.nextBossAt = BOSS_INTERVAL;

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
    this.ui = new UI(this);
    this.onLevelUp = () => this.ui.queueLevelUp();

    // update order: player first, then things that react to its position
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
    if (!this.paused && !this.modal) {
      this.time += dt;
      for (const s of this.systems) s.update(dt, this);
      this.world.update(dt, this);
      this.updateBoss();
      this.updateHud(dt);
      if (!this.dead && this.time >= WIN_TIME) this.end('YOU SURVIVED', '#6dffc0');
    }
    this.ui.update(dt);
    this.input.endFrame();
    this.renderer.render(this.scene, this.camera);
  }

  updateBoss() {
    if (this.boss?.dead) {
      this.boss = null;
      this.ui.toast('BRUTE KING DEFEATED');
    }
    if (!this.boss && this.time >= this.nextBossAt) this.spawnBoss();
  }

  spawnBoss() {
    const p = this.player.position;
    const a = Math.random() * Math.PI * 2;
    let x = p.x + Math.cos(a) * 32, z = p.z + Math.sin(a) * 32;
    const d = Math.hypot(x, z);
    if (d > ARENA_RADIUS - 4) { x *= (ARENA_RADIUS - 4) / d; z *= (ARENA_RADIUS - 4) / d; }
    this.enemies.spawn('boss', x, z, 1 + this.bossCount * 0.8);
    this.boss = this.enemies.list[this.enemies.list.length - 1];
    this.bossCount++;
    this.nextBossAt += BOSS_INTERVAL;
    this.ui.toast('THE BRUTE KING APPROACHES');
  }

  gameOver() { this.end('YOU GOT BONKED', '#ff5a5a'); }

  end(title, color) {
    if (this.dead) return;
    this.dead = true;
    this.paused = true;
    document.exitPointerLock();
    this.ui.hideAll();
    const h = document.querySelector('#gameover h1');
    h.textContent = title;
    h.style.color = color;
    $('go-stats').textContent = `Time ${fmt(this.time)}  |  Level ${this.state.level}  |  ${this.state.kills} kills`;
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
    h.time.textContent = fmt(this.time);
    h.hpFill.style.width = (st.hp / st.maxHp) * 100 + '%';
    h.hpText.textContent = `${Math.ceil(st.hp)} / ${st.maxHp}`;
    h.xpFill.style.width = (st.xp / st.xpToNext) * 100 + '%';
  }
}
