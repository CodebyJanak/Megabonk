import * as THREE from 'three';

export const CHARACTERS = {
  ember: { name: 'Ember', color: 0xff8a2b, weapon: 'bolt', hp: 100, speed: 1.0, armor: 0, accessory: 'flame', desc: 'Balanced. Starts with Magic Bolt.' },
  gale: { name: 'Gale', color: 0x4fd1ff, weapon: 'orbit', hp: 80, speed: 1.12, armor: 0, accessory: 'scarf', desc: 'Fast and fragile. Starts with Orbit Blades.' },
  rocky: { name: 'Rocky', color: 0x9aa0a6, weapon: 'shockwave', hp: 160, speed: 0.92, armor: 1, accessory: 'helmet', desc: 'Slow tank. Starts with Bonk Ring.' },
};

const mat = (hex) => new THREE.MeshLambertMaterial({ color: hex, flatShading: true });
const basic = (hex) => new THREE.MeshBasicMaterial({ color: hex });

function accessory(kind, group) {
  const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; group.add(m); };
  if (kind === 'flame') {
    add(new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.75, 6), basic(0xffc233)), 0, 2.2, 0);
    add(new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.5, 6), basic(0xff4d1a)), 0, 2.1, 0.02);
  } else if (kind === 'scarf') {
    add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.1, 6, 12).rotateX(Math.PI / 2), mat(0x1b8fb3)), 0, 1.6, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.75), mat(0x1b8fb3)), 0.3, 1.5, -0.55);
  } else if (kind === 'helmet') {
    add(new THREE.Mesh(new THREE.SphereGeometry(0.52, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x3b4048)), 0, 1.5, 0);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.25, 0.7), mat(0xc0392b)), 0, 2.05, 0);
  }
}

/** Applies a character's look, stats and starting weapon. Call once, when the run begins. */
export function applyCharacter(game, key) {
  const def = CHARACTERS[key] || CHARACTERS.ember;
  const p = game.player, st = game.state;
  p.mesh.userData.body.material.color.setHex(def.color);
  accessory(def.accessory, p.mesh);

  const legMat = mat(new THREE.Color(def.color).multiplyScalar(0.55).getHex());
  const legs = [-0.2, 0.2].map((x) => {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.5, 6).translate(0, -0.25, 0), legMat);
    l.position.set(x, 0.55, 0);
    l.castShadow = true;
    p.mesh.add(l);
    return l;
  });
  p.mesh.userData.legs = legs;

  st.maxHp = def.hp;
  st.hp = def.hp;
  st.armor = def.armor;
  p.stats.moveSpeed *= def.speed;
  game.weapons.owned = {};
  game.weapons.add(def.weapon);
}

/** Swings the legs with speed; tucks them in the air and stretches them while sliding. */
export const heroAnimator = {
  phase: 0,
  update(dt, game) {
    const legs = game.player.mesh.userData.legs;
    if (!legs) return;
    const p = game.player;
    const sp = Math.hypot(p.velocity.x, p.velocity.z);
    this.phase += dt * (4 + sp * 0.9);
    let a, b;
    if (!p.grounded) { a = 0.6; b = -0.3; }
    else if (p.sliding) { a = b = -1.2; }
    else { a = Math.sin(this.phase) * 0.9 * Math.min(1, sp / 6); b = -a; }
    const k = Math.min(1, dt * 20);
    legs[0].rotation.x += (a - legs[0].rotation.x) * k;
    legs[1].rotation.x += (b - legs[1].rotation.x) * k;
  },
};
