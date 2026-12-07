import './menu.css';
import { CHARACTERS, applyCharacter } from '../entities/characters.js';
import { prefs, savePrefs } from '../core/prefs.js';

function el(tag, cls, parent) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent?.appendChild(e);
  return e;
}

/** Character select + volume settings, injected into the start/pause overlay. */
export class Menu {
  constructor(game, sfx, overlay, playBtn) {
    this.game = game;
    this.playBtn = playBtn;
    this.root = el('div', 'menu');
    this.cards = {};

    const chars = el('div', 'chars', this.root);
    for (const [key, def] of Object.entries(CHARACTERS)) {
      const b = el('button', 'char', chars);
      el('div', 'swatch', b).style.background = '#' + def.color.toString(16).padStart(6, '0');
      el('div', 'name', b).textContent = def.name;
      el('div', 'desc', b).textContent = def.desc;
      b.addEventListener('click', (e) => { e.stopPropagation(); this.select(key); });
      this.cards[key] = b;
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
    this.select(prefs.char in CHARACTERS ? prefs.char : 'ember');
  }

  select(key) {
    this.key = key;
    prefs.char = key;
    savePrefs();
    for (const [k, b] of Object.entries(this.cards)) b.classList.toggle('sel', k === key);
  }

  /** Locks in the choice on the first Play click. */
  commit() {
    if (this.game.started) return;
    this.game.started = true;
    applyCharacter(this.game, this.key);
    this.root.classList.add('locked');
    this.playBtn.textContent = 'Resume';
  }
}
