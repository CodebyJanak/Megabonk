import { Game } from './core/game.js';
import { Sfx } from './audio/sfx.js';
import { installFx } from './fx/fx.js';
import { Menu } from './ui/menu.js';
import { installTouch } from './ui/touch.js';
import { PerfGovernor } from './core/perf.js';
import { awardRun } from './core/meta.js';

const canvas = document.getElementById('game');
const overlay = document.getElementById('overlay');
const playBtn = document.getElementById('play');

const icon = document.createElement('link');
icon.rel = 'icon';
icon.href = 'data:image/svg+xml,' + encodeURIComponent("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect width='32' height='32' rx='7' fill='#0b0f14'/><circle cx='16' cy='16' r='9' fill='#ff8a2b'/><rect x='10' y='13' width='12' height='5' fill='#1a2733'/></svg>");
document.head.appendChild(icon);

const game = new Game(canvas);
const sfx = new Sfx();
installFx(game, sfx);
const menu = new Menu(game, sfx, overlay, playBtn);
game.systems.push(new PerfGovernor(game));

// Bank rewards when a run ends (death or win).
const end = game.end.bind(game);
game.end = (title, color) => {
  const first = !game.dead;
  end(title, color);
  if (first) {
    const coins = awardRun(game, title.includes('SURVIVED'));
    document.getElementById('go-stats').textContent += `  |  +${coins} coins`;
  }
};
const toast = game.ui.toast.bind(game.ui);
game.ui.toast = (text, ms) => {
  if (text.includes('DEFEATED')) game.bossKills = (game.bossKills || 0) + 1;
  toast(text, ms);
};

// Play state. Mouse uses pointer lock; touch and gamepad play without it ("free mode").
let freeMode = false;
function setPlaying(on) {
  if (game.dead) return;
  overlay.classList.toggle('hidden', on);
  game.paused = !on;
  if (!on && document.pointerLockElement) document.exitPointerLock();
}

game.input.onLockChange = (locked) => {
  if (game.dead) return;
  if (locked) { freeMode = false; setPlaying(true); }
  else if (!freeMode) setPlaying(false);
};

const coarse = matchMedia('(pointer: coarse)').matches;
function begin() {
  sfx.init();
  menu.commit();
}

playBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  begin();
  if (coarse) { freeMode = true; setPlaying(true); }
  else canvas.requestPointerLock();
});

game.input.onPadStart = () => {
  if (game.dead || game.modal) return;
  if (game.paused) { begin(); freeMode = true; setPlaying(true); }
  else if (freeMode) setPlaying(false);
};

installTouch(game.input, () => { if (!game.modal) setPlaying(false); });

document.getElementById('restart').addEventListener('click', () => location.reload());

game.start();
