import { Game } from './core/game.js';
import { Sfx } from './audio/sfx.js';
import { installFx } from './fx/fx.js';
import { Menu } from './ui/menu.js';

const canvas = document.getElementById('game');
const overlay = document.getElementById('overlay');
const playBtn = document.getElementById('play');

const game = new Game(canvas);
const sfx = new Sfx();
installFx(game, sfx);
const menu = new Menu(game, sfx, overlay, playBtn);

game.input.onLockChange = (locked) => {
  if (game.dead) return;
  overlay.classList.toggle('hidden', locked);
  game.paused = !locked;
};

playBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.init();
  menu.commit();
  canvas.requestPointerLock();
});

document.getElementById('restart').addEventListener('click', () => location.reload());

game.start();
