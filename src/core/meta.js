const KEY = 'megabonk.meta';

const defaults = () => ({ coins: 0, best: 0, kills: 0, runs: 0, unlocked: ['ember'], up: { vit: 0, pow: 0, spd: 0 } });

function load() {
  const d = defaults();
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (!s || typeof s !== 'object') return d;
    return {
      ...d, ...s,
      unlocked: Array.isArray(s.unlocked) ? [...new Set(['ember', ...s.unlocked])] : d.unlocked,
      up: { ...d.up, ...(s.up || {}) },
    };
  } catch { return d; }
}

/** Persistent progress across runs: coins, bests, unlocked characters, permanent upgrades. */
export const meta = load();

export function saveMeta() {
  try { localStorage.setItem(KEY, JSON.stringify(meta)); } catch { /* storage unavailable */ }
}

export const UPGRADES = {
  vit: { name: 'Tough Skin', desc: '+10 max HP', max: 10, cost: (lv) => 40 + lv * 30 },
  pow: { name: 'Sharpened', desc: '+5% damage', max: 10, cost: (lv) => 50 + lv * 35 },
  spd: { name: 'Fleet Foot', desc: '+3% move speed', max: 8, cost: (lv) => 40 + lv * 30 },
};

export const UNLOCK_COST = { ember: 0, gale: 150, rocky: 250 };

export function buyUpgrade(id) {
  const u = UPGRADES[id], lv = meta.up[id];
  if (lv >= u.max) return false;
  const cost = u.cost(lv);
  if (meta.coins < cost) return false;
  meta.coins -= cost;
  meta.up[id]++;
  saveMeta();
  return true;
}

export function unlock(key) {
  if (meta.unlocked.includes(key)) return true;
  const cost = UNLOCK_COST[key] ?? Infinity;
  if (meta.coins < cost) return false;
  meta.coins -= cost;
  meta.unlocked.push(key);
  saveMeta();
  return true;
}

/** Permanent upgrades, applied once at the start of a run (after the character). */
export function applyMeta(game) {
  const st = game.state, p = game.player;
  st.maxHp += 10 * meta.up.vit;
  st.hp = st.maxHp;
  st.damageMult += 0.05 * meta.up.pow;
  p.stats.moveSpeed *= 1 + 0.03 * meta.up.spd;
}

/** Banks the run's rewards and returns the coins earned. */
export function awardRun(game, won) {
  const coins = Math.floor(game.state.kills / 8) + Math.floor(game.time / 20) + (game.bossKills || 0) * 25 + (won ? 100 : 0);
  meta.coins += coins;
  meta.kills += game.state.kills;
  meta.runs++;
  meta.best = Math.max(meta.best, Math.floor(game.time));
  saveMeta();
  return coins;
}
