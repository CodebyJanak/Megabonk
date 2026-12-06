import { Game } from './core/game.js';

const canvas = document.getElementById('game');
const overlay = document.getElementById('overlay');
const playBtn = document.getElementById('play');

const game = new Game(canvas);

game.input.onLockChange = (locked) => {
  if (game.dead) return;
  overlay.classList.toggle('hidden', locked);
  game.paused = !locked;
};

playBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  canvas.requestPointerLock();
});

document.getElementById('restart').addEventListener('click', () => location.reload());

game.start();
