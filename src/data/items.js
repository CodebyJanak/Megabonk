/** Passive items. Each level calls apply(game) once. Cap is `max` levels. */
export const PASSIVES = {
  might: { name: 'Might', icon: '💪', max: 5, desc: '+15% damage', apply: (g) => { g.state.damageMult += 0.15; } },
  haste: { name: 'Haste', icon: '⚡', max: 5, desc: '-8% weapon cooldowns', apply: (g) => { g.state.cooldownMult *= 0.92; } },
  vitality: { name: 'Vitality', icon: '❤️', max: 5, desc: '+25 max HP (and heal 25)', apply: (g) => { g.state.maxHp += 25; g.state.hp += 25; } },
  swift: { name: 'Swift Boots', icon: '👟', max: 5, desc: '+6% move speed', apply: (g) => { g.player.stats.moveSpeed *= 1.06; } },
  leap: { name: 'Spring Heels', icon: '🦘', max: 5, desc: '+5% jump height', apply: (g) => { g.player.stats.jumpSpeed *= 1.05; } },
  magnet: { name: 'Magnet', icon: '🧲', max: 5, desc: '+30% pickup range', apply: (g) => { g.state.pickupRadius *= 1.3; } },
  armor: { name: 'Plating', icon: '🛡️', max: 5, desc: '-1 damage taken per hit', apply: (g) => { g.state.armor += 1; } },
  regen: { name: 'Regen', icon: '🌿', max: 5, desc: '+0.6 HP per second', apply: (g) => { g.state.regen += 0.6; } },
};
