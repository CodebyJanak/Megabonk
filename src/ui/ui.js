import './ui.css';
import { WEAPONS, MAX_LEVEL } from '../entities/weapons.js';
import { PASSIVES } from '../data/items.js';

function el(tag, cls, parent) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent?.appendChild(e);
  return e;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Level-up card picker (keys 1-3 or click), boss HP bar, toast messages. */
export class UI {
  constructor(game) {
    this.game = game;
    this.pending = 0;
    this.choices = null;
    this.toastTimer = 0;

    this.levelup = el('div', 'hidden', document.body);
    this.levelup.id = 'levelup';
    el('h2', '', this.levelup).textContent = 'LEVEL UP';
    this.cardsEl = el('div', 'cards', this.levelup);
    el('p', 'hint', this.levelup).textContent = 'Press 1 / 2 / 3 to choose';

    this.bossbar = el('div', 'hidden', document.body);
    this.bossbar.id = 'bossbar';
    this.bossName = el('div', 'name', this.bossbar);
    this.bossFill = el('div', 'fill', el('div', 'track', this.bossbar));

    this.toastEl = el('div', '', document.body);
    this.toastEl.id = 'toast';
  }

  roll() {
    const g = this.game, pool = [];
    for (const [id, w] of Object.entries(WEAPONS)) {
      const lv = g.weapons.owned[id]?.level || 0;
      if (lv < MAX_LEVEL) pool.push({ kind: 'weapon', id, name: w.name, icon: w.icon, desc: lv ? w.up : w.desc, from: lv, to: lv + 1 });
    }
    for (const [id, p] of Object.entries(PASSIVES)) {
      const lv = g.passives[id] || 0;
      if (lv < p.max) pool.push({ kind: 'passive', id, name: p.name, icon: p.icon, desc: p.desc, from: lv, to: lv + 1 });
    }
    return shuffle(pool).slice(0, 3);
  }

  queueLevelUp() {
    this.pending++;
    if (!this.choices) this.open();
  }

  open() {
    const choices = this.roll();
    if (!choices.length) {
      // everything maxed: heal instead
      const st = this.game.state;
      st.hp = Math.min(st.maxHp, st.hp + st.maxHp * 0.3);
      this.pending = 0;
      return;
    }
    this.choices = choices;
    this.game.modal = true;
    this.cardsEl.innerHTML = '';
    choices.forEach((c, i) => {
      const b = el('button', 'card', this.cardsEl);
      el('div', 'key', b).textContent = String(i + 1);
      el('div', 'icon', b).textContent = c.icon;
      el('div', 'name', b).textContent = c.name;
      const lvl = el('div', c.from === 0 ? 'lvl new' : 'lvl', b);
      lvl.textContent = c.from === 0 ? 'NEW' : `Lv ${c.from} → ${c.to}`;
      el('div', 'desc', b).textContent = c.desc;
      b.addEventListener('click', () => this.pick(i));
    });
    this.levelup.classList.remove('hidden');
  }

  pick(i) {
    const c = this.choices?.[i];
    if (!c) return;
    const g = this.game;
    if (c.kind === 'weapon') g.weapons.add(c.id);
    else {
      g.passives[c.id] = (g.passives[c.id] || 0) + 1;
      PASSIVES[c.id].apply(g);
    }
    this.choices = null;
    this.levelup.classList.add('hidden');
    g.modal = false;
    if (--this.pending > 0) this.open();
  }

  hideAll() {
    this.levelup.classList.add('hidden');
    this.bossbar.classList.add('hidden');
  }

  toast(text, ms = 2500) {
    this.toastEl.textContent = text;
    this.toastEl.classList.add('show');
    this.toastTimer = ms / 1000;
  }

  /** Runs every frame, even while the picker has the game frozen. */
  update(dt) {
    const g = this.game;
    if (this.choices && !g.dead) {
      for (let i = 0; i < this.choices.length; i++) {
        if (g.input.wasPressed('Digit' + (i + 1)) || g.input.wasPressed('Numpad' + (i + 1))) { this.pick(i); break; }
      }
    }
    if (this.toastTimer > 0 && !g.modal && !g.paused) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastEl.classList.remove('show');
    }
    const b = g.boss;
    if (b && !b.dead) {
      this.bossbar.classList.remove('hidden');
      this.bossName.textContent = 'BRUTE KING';
      this.bossFill.style.width = Math.max(0, (b.hp / b.maxHp) * 100) + '%';
    } else this.bossbar.classList.add('hidden');
  }
}
