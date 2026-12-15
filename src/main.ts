import './style.css';
import { Game } from './core/game';
import { InputManager } from './core/input';
import { startBrowserLoop } from './core/loop';
import { SaveStore, createBrowserStorage } from './core/save';
import { createTestScene } from './render/scene';
import { createDebugHud } from './ui/debug';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
const uiRoot = document.querySelector<HTMLElement>('#ui');
if (!canvas || !uiRoot) {
  throw new Error('Missing #game canvas or #ui root');
}

const input = new InputManager(window);
input.attach();

const save = new SaveStore(createBrowserStorage());
const initialSave = save.load();

const testScene = createTestScene(canvas);
testScene.setSpeedVisible(initialSave.settings.showSpeed);
const hud = createDebugHud(uiRoot);

let frames = 0;
let fps = 0;
let lastFpsAt = performance.now();
let lastAlpha = 0;

const game = new Game({
  input,
  save,
  onRender: (state, alpha) => {
    lastAlpha = alpha;
    testScene.render(state, alpha);

    frames += 1;
    const now = performance.now();
    if (now - lastFpsAt >= 500) {
      fps = (frames * 1000) / (now - lastFpsAt);
      frames = 0;
      lastFpsAt = now;
    }

    hud.setVisible(game.debugVisible);
    if (game.debugVisible) {
      hud.update(
        [
          `tick     ${state.tick}`,
          `elapsed  ${state.elapsed.toFixed(2)}s`,
          `alpha    ${lastAlpha.toFixed(2)}`,
          `timescale ${game.loop.timeScale}`,
          `fps      ${fps.toFixed(1)}`,
        ].join('\n'),
      );
    }
  },
});

startBrowserLoop(game.loop);

const onResize = (): void => {
  testScene.resize(window.innerWidth, window.innerHeight);
};
window.addEventListener('resize', onResize);
onResize();

canvas.addEventListener('click', () => {
  if (document.pointerLockElement !== canvas) {
    void canvas.requestPointerLock();
  }
});

const hint = document.createElement('div');
hint.className = 'hint';
hint.textContent = 'Click to lock mouse · WASD move comes in Phase 2 · ` debug · Esc pause';
uiRoot.appendChild(hint);
