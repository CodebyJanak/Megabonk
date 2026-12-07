import * as THREE from 'three';
import './fx.css';
import { heroAnimator } from '../entities/characters.js';
import { upgradeEnemyModel } from '../entities/models.js';

const MAX_PARTICLES = 900;
const MAX_NUMBERS = 36;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const _c = new THREE.Color();

export class Particles {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_PARTICLES);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, _c.set(0xffffff));
    scene.add(this.mesh);
    this.list = [];
  }

  burst(x, y, z, color, count = 8, speed = 5, life = 0.6, size = 1) {
    const col = color.isColor ? color : new THREE.Color(color);
    for (let i = 0; i < count && this.list.length < MAX_PARTICLES; i++) {
      const a = Math.random() * Math.PI * 2;
      const u = Math.random() * 2 - 1;
      const k = Math.sqrt(1 - u * u);
      const sp = speed * (0.4 + Math.random() * 0.6);
      const l = life * (0.7 + Math.random() * 0.6);
      this.list.push({ x, y, z, vx: Math.cos(a) * k * sp, vy: Math.abs(u) * sp + speed * 0.3, vz: Math.sin(a) * k * sp, life: l, max: l, c: col, size });
    }
  }

  update(dt) {
    const keep = [];
    for (const p of this.list) {
      p.life -= dt;
      if (p.life <= 0) continue;
      p.vy -= 18 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      keep.push(p);
    }
    this.list = keep;
    this.mesh.count = keep.length;
    for (let i = 0; i < keep.length; i++) {
      const p = keep[i];
      this.mesh.setMatrixAt(i, _m.compose(_p.set(p.x, p.y, p.z), _q.identity(), _s.setScalar(p.size * (p.life / p.max))));
      this.mesh.setColorAt(i, p.c);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Floating damage numbers: DOM elements projected from world space. */
export class DamageNumbers {
  constructor(game) {
    this.game = game;
    this.pool = [];
    this.active = [];
    for (let i = 0; i < MAX_NUMBERS; i++) {
      const el = document.createElement('div');
      el.className = 'dmg hidden';
      document.body.appendChild(el);
      this.pool.push(el);
    }
  }

  spawn(x, y, z, amount, big = false) {
    const el = this.pool.pop();
    if (!el) return;
    el.textContent = Math.round(amount);
    el.className = 'dmg' + (big ? ' big' : '');
    this.active.push({ el, x: x + (Math.random() - 0.5) * 0.6, y, z, t: 0 });
  }

  update(dt) {
    const cam = this.game.camera;
    const keep = [];
    for (const n of this.active) {
      n.t += dt;
      n.y += dt * 1.6;
      if (n.t > 0.7) { n.el.className = 'dmg hidden'; this.pool.push(n.el); continue; }
      _v.set(n.x, n.y, n.z).project(cam);
      if (_v.z > 1) n.el.style.opacity = 0;
      else {
        n.el.style.opacity = 1 - (n.t / 0.7) ** 2;
        n.el.style.transform = `translate(${(_v.x * 0.5 + 0.5) * innerWidth}px, ${(-_v.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -50%)`;
      }
      keep.push(n);
    }
    this.active = keep;
  }
}

/**
 * Wires particles, damage numbers, camera shake and sound onto the existing systems
 * by wrapping their methods, so combat code stays free of presentation concerns.
 */
export function installFx(game, sfx) {
  upgradeEnemyModel(game);

  const particles = new Particles(game.scene);
  const numbers = new DamageNumbers(game);
  const dust = new THREE.Color(0xb59b6a);
  const red = new THREE.Color(0xff4040);
  const gold = new THREE.Color(0xffd34d);
  const fx = {
    particles, numbers, shake: 0, dustT: 0,
    update(dt, g) {
      particles.update(dt);
      numbers.update(dt);
      const pl = g.player;
      if (pl.sliding && Math.hypot(pl.velocity.x, pl.velocity.z) > 5) {
        this.dustT -= dt;
        if (this.dustT <= 0) {
          this.dustT = 0.04;
          particles.burst(pl.position.x, pl.position.y + 0.1, pl.position.z, dust, 2, 2, 0.4, 0.8);
        }
      }
      if (this.shake > 0) {
        const c = g.camera.position, s = this.shake;
        c.x += (Math.random() - 0.5) * s * 0.5;
        c.y += (Math.random() - 0.5) * s * 0.5;
        c.z += (Math.random() - 0.5) * s * 0.5;
        this.shake = Math.max(0, s - dt * 2.5);
      }
    },
  };
  game.fx = fx;
  game.systems.push(fx, heroAnimator);

  // enemy hits and kills
  const enemyDamage = game.enemies.damage.bind(game.enemies);
  game.enemies.damage = (e, amount, fromX, fromZ, knock) => {
    if (e.dead) return;
    enemyDamage(e, amount, fromX, fromZ, knock);
    const big = e.scale > 2;
    numbers.spawn(e.x, e.y + e.scale * 1.7, e.z, amount, big || amount >= 40);
    particles.burst(e.x, e.y + e.scale * 0.8, e.z, e.base, e.dead ? (big ? 40 : 14) : 4, e.dead ? 7 : 4);
    if (e.dead) { sfx.kill(); if (big) fx.shake = Math.max(fx.shake, 1.2); } else sfx.hit();
  };

  // weapon sounds
  const fireBolt = game.weapons.fireBolt.bind(game.weapons);
  game.weapons.fireBolt = (s, st) => { const r = fireBolt(s, st); if (r) sfx.shoot(); return r; };
  const fireRing = game.weapons.fireRing.bind(game.weapons);
  game.weapons.fireRing = (s, st) => { const r = fireRing(s, st); if (r) { sfx.ring(); fx.shake = Math.max(fx.shake, 0.35); } return r; };

  // player damage
  const takeDamage = game.state.takeDamage.bind(game.state);
  game.state.takeDamage = (amount) => {
    const hp0 = game.state.hp;
    takeDamage(amount);
    if (game.state.hp < hp0) {
      const p = game.player.position;
      sfx.hurt();
      fx.shake = Math.max(fx.shake, 0.8);
      particles.burst(p.x, p.y + 1, p.z, red, 10, 5);
    }
  };

  // gems and level-ups
  const addXp = game.state.addXp.bind(game.state);
  game.state.addXp = (n) => { addXp(n); sfx.pickup(); };
  const onLevelUp = game.onLevelUp;
  game.onLevelUp = (lv) => {
    const p = game.player.position;
    sfx.levelUp();
    particles.burst(p.x, p.y + 1, p.z, gold, 30, 8, 0.9, 1.2);
    onLevelUp(lv);
  };

  // boss announcement and run end
  const toast = game.ui.toast.bind(game.ui);
  game.ui.toast = (text, ms) => { if (text.includes('APPROACHES')) sfx.boss(); toast(text, ms); };
  const end = game.end.bind(game);
  game.end = (title, color) => {
    if (!game.dead) { sfx.stopMusic(); if (title.includes('SURVIVED')) sfx.win(); else sfx.lose(); }
    end(title, color);
  };

  return fx;
}
