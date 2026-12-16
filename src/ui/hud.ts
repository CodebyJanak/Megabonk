import { ENEMIES } from '../data/enemies';
import { PASSIVES } from '../data/passives';
import { WEAPONS } from '../data/weapons';
import type { GameState } from '../core/game';
import type { PassiveId } from '../data/types';
import { clampRatio, formatHealth, formatTime, xpRatio } from './viewModel';

export interface CombatHud {
  element: HTMLElement;
  update(state: GameState): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

const WEAPON_NAMES = new Map(WEAPONS.map((weapon) => [weapon.id, weapon.name]));
const PASSIVE_NAMES = new Map(PASSIVES.map((passive) => [passive.id, passive.name]));
const ENEMY_NAMES = new Map(ENEMIES.map((enemy) => [enemy.id, enemy.name]));

function div(className: string, parent: HTMLElement): HTMLDivElement {
  const element = document.createElement('div');
  element.className = className;
  parent.appendChild(element);
  return element;
}

export function createCombatHud(container: HTMLElement): CombatHud {
  const element = div('combat-hud', container);

  const top = div('run-top', element);
  const stage = div('run-stage', top);
  const clock = div('run-clock', top);
  const bossPanel = div('boss-panel', element);
  const bossName = div('boss-name', bossPanel);
  const bossTrack = div('boss-track', bossPanel);
  const bossFill = div('boss-fill', bossTrack);
  bossPanel.hidden = true;

  const vitals = div('vitals', element);
  const healthLine = div('health-line', vitals);
  const healthLabel = document.createElement('span');
  healthLabel.className = 'health-label';
  healthLine.appendChild(healthLabel);
  const healthTrack = div('health-track', vitals);
  const healthFill = div('health-fill', healthTrack);
  const xpTrack = div('xp-track', vitals);
  const xpFill = div('xp-fill', xpTrack);
  const level = div('level-badge', element);

  const loadout = div('loadout', element);
  const loadoutTitle = div('loadout-title', loadout);
  loadoutTitle.textContent = 'Arsenal';
  const weaponList = div('weapon-list', loadout);
  const weaponRows: { row: HTMLElement; name: HTMLElement; rank: HTMLElement }[] = [];
  for (let index = 0; index < 4; index += 1) {
    const row = div('weapon-row', weaponList);
    const name = document.createElement('span');
    name.className = 'weapon-name';
    const rank = document.createElement('span');
    rank.className = 'weapon-rank';
    row.append(name, rank);
    weaponRows.push({ row, name, rank });
  }
  const passiveTitle = div('loadout-title passive-title', loadout);
  passiveTitle.textContent = 'Aspects';
  const passiveList = div('passive-list', loadout);

  const stats = div('run-stats', element);
  const kills = div('stat-line', stats);
  const enemies = div('stat-line', stats);

  return {
    element,
    update(state: GameState): void {
      const run = state.run;
      stage.textContent = run.stage.name;
      clock.textContent = formatTime(run.elapsed);
      clock.classList.toggle('urgent', run.elapsed >= 540);

      const health = clampRatio(state.player.health / Math.max(1, state.player.maxHealth));
      healthFill.style.width = `${(health * 100).toFixed(1)}%`;
      healthFill.classList.toggle('low', health <= 0.3);
      healthLabel.textContent = formatHealth(state.player.health, state.player.maxHealth);
      xpFill.style.width = `${(xpRatio(run.xp, run.xpToNext) * 100).toFixed(1)}%`;
      level.textContent = `LV ${run.level}`;

      for (let index = 0; index < weaponRows.length; index += 1) {
        const entry = weaponRows[index]!;
        const slot = run.weaponSlots[index];
        if (!slot) {
          entry.row.classList.add('empty');
          entry.name.textContent = 'Empty';
          entry.rank.textContent = '—';
          continue;
        }
        entry.row.classList.remove('empty');
        entry.name.textContent = WEAPON_NAMES.get(slot.weaponId) ?? slot.weaponId;
        entry.rank.textContent = ['', 'I', 'II', 'III'][slot.level] ?? String(slot.level);
      }

      const passives = Object.entries(run.passives)
        .filter(([, stacks]) => Boolean(stacks))
        .map(([id, stacks]) => `${PASSIVE_NAMES.get(id as PassiveId) ?? id} ×${stacks}`);
      passiveList.textContent = passives.length > 0 ? passives.join('  ') : 'None yet';

      kills.textContent = `Kills ${run.kills}`;
      enemies.textContent = `Threats ${run.enemyPool.activeCount}`;

      const boss = run.bossId === null ? null : run.enemyPool.find(run.bossId);
      if (boss) {
        bossPanel.hidden = false;
        bossName.textContent = ENEMY_NAMES.get(boss.defId) ?? 'Boss';
        bossFill.style.width = `${(clampRatio(boss.health / Math.max(1, boss.maxHealth)) * 100).toFixed(1)}%`;
        bossPanel.classList.toggle('enraged', boss.enraged);
      } else {
        bossPanel.hidden = true;
      }
    },
    setVisible(visible: boolean): void {
      element.hidden = !visible;
    },
    dispose(): void {
      element.remove();
    },
  };
}
