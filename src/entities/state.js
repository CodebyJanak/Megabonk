import * as THREE from 'three';

/** HP, XP, level and combat stat multipliers. Phase 3 passives modify these fields. */
export class PlayerState {
  constructor(game) {
    this.game = game;
    this.maxHp = 100;
    this.hp = 100;
    this.level = 1;
    this.xp = 0;
    this.kills = 0;
    this.invuln = 0;

    this.armor = 0;
    this.regen = 0; // hp per second
    this.pickupRadius = 6;
    this.damageMult = 1;
    this.cooldownMult = 1;
  }

  get xpToNext() {
    return Math.floor(6 + this.level * 4 + this.level * this.level * 0.8);
  }

  update(dt) {
    this.invuln = Math.max(0, this.invuln - dt);
    if (this.regen > 0) this.hp = Math.min(this.maxHp, this.hp + this.regen * dt);
    const body = this.game.player.mesh.userData.body;
    body.material.emissive.setRGB(Math.min(1, this.invuln / 0.6) * 0.9, 0, 0);
  }

  takeDamage(amount) {
    if (this.invuln > 0 || this.game.dead) return;
    this.hp -= Math.max(1, amount - this.armor);
    this.invuln = 0.6;
    if (this.hp <= 0) {
      this.hp = 0;
      this.game.gameOver();
    }
  }

  addXp(n) {
    this.xp += n;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.1);
      this.game.onLevelUp?.(this.level);
    }
  }
}
