import './menu.css';
import './shop.css';
import { CHARACTERS, applyCharacter } from '../entities/characters.js';
import { prefs, savePrefs } from '../core/prefs.js';
import { meta, UPGRADES, UNLOCK_COST, buyUpgrade, unlock, applyMeta } from '../core/meta.js';

function el(tag, cls, parent) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent?.appendChild(e);
  return e;
}

const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toString().padStart(2, '0')}`;

/** Pre-run screen: stats, character select (with unlocks), permanent upgrade shop, volume settings. */
export class Menu {
  constructor(game, sfx, overlay, playBtn) {
    this.game = game;
    this.playBtn = playBtn;
    this.root = el('div', 'menu');
    this.cards = {};
    this.ups = {};

    const stats = el('div', 'stats', this.root);
    this.coinsEl = el('span', 'coins', stats);
    this.bestEl = el('span', '', stats);
    this.runsEl = el('span', '', stats);

    const chars = el('div', 'chars', this.root);
    for (const [key, def] of Object.entries(CHARACTERS)) {
      const b = el('button', 'char', chars);
      el('div', 'swatch', b).style.background = '#' + def.color.toString(16).padStart(6, '0');
      el('div', 'name', b).textContent = def.name;
      const d = el('div', 'desc', b);
      d.textContent = def.desc;
      b.addEventListener('click', (e) => { e.stopPropagation(); this.pickChar(key); });
      this.cards[key] = { b, d, desc: def.desc };
    }

    const shop = el('div', 'shop', this.root);
    for (const id of Object.keys(UPGRADES)) {
      const b = el('button', 'upbtn', shop);
      b.addEventListener('click', (e) => { e.stopPropagation(); if (buyUpgrade(id)) this.refresh(); });
      this.ups[id] = b;
    }

    const settings = el('div', 'settings', this.root);
    for (const [label, field] of [['SFX', 'sfx'], ['Music', 'music']]) {
      const l = el('label', '', settings);
      l.append(label);
      const input = el('input', '', l);
      input.type = 'range';
      input.min = 0; input.max = 100;
      input.value = Math.round(prefs[field] * 100);
      input.addEventListener('input', () => {
        prefs[field] = input.value / 100;
        sfx.applyVolumes();
        savePrefs();
      });
    }

    overlay.insertBefore(this.root, playBtn);
    this.key = meta.unlocked.includes(prefs.char) && prefs.char in CHARACTERS ? prefs.char : 'ember';
    this.refresh();
  }

  pickChar(key) {
    if (!meta.unlocked.includes(key) && !unlock(key)) {
      const b = this.cards[key].b;
      b.classList.add('no');
      setTimeout(() => b.classList.remove('no'), 350);
      return;
    }
    this.key = key;
    prefs.char = key;
    savePrefs();
    this.refresh();
  }

  refresh() {
    this.coinsEl.textContent = `\u{1FA99} ${meta.coins}`;
    this.bestEl.textContent = `Best ${fmt(meta.best)}`;
    this.runsEl.textContent = `${meta.runs} runs | ${meta.kills} kills`;
    for (const [k, c] of Object.entries(this.cards)) {
      const open = meta.unlocked.includes(k);
      c.b.classList.toggle('sel', k === this.key);
      c.b.classList.toggle('lock', !open);
      c.d.textContent = open ? c.desc : `\u{1F512} Unlock for ${UNLOCK_COST[k]} \u{1FA99}`;
    }
    for (const [id, b] of Object.entries(this.ups)) {
      const u = UPGRADES[id], lv = meta.up[id], maxed = lv >= u.max;
      const cost = maxed ? 0 : u.cost(lv);
      b.innerHTML = '';
      el('b', '', b).textContent = `${u.name} ${lv}/${u.max}`;
      el('span', '', b).textContent = u.desc;
      el('span', '', b).textContent = maxed ? 'MAX' : `${cost} \u{1FA99}`;
      b.classList.toggle('max', maxed);
      b.classList.toggle('poor', !maxed && meta.coins < cost);
    }
  }

  /** Locks in the choice on the first Play press. */
  commit() {
    if (this.game.started) return;
    this.game.started = true;
    applyCharacter(this.game, this.key);
    applyMeta(this.game);
    this.root.classList.add('locked');
    this.playBtn.textContent = 'Resume';
  }
}
