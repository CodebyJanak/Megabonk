import './style.css';
import { Game } from './core/game';
import { InputManager } from './core/input';
import { startBrowserLoop } from './core/loop';
import { SaveStore, createBrowserStorage } from './core/save';
import { createGameScene } from './render/gameScene';
import { createMoveConfig } from './sim/player';
import { createDebugHud } from './ui/debug';
import { createCombatHud } from './ui/hud';
import { createCardPicker } from './ui/cards';
import { createSummary } from './ui/summary';
import { createDamageNumbers } from './ui/damageNumbers';
import { createSfx } from './audio/sfx';
import { isBiomeId } from './world/biomes';
import { createGymWorld } from './world/gym';
import { createWorld } from './world/terrain';

const canvas = document.querySelector<HTMLCanvasElement>('#game');
const uiRoot = document.querySelector<HTMLElement>('#ui');
if (!canvas || !uiRoot) {
  throw new Error('Missing #game canvas or #ui root');
}

const params = new URLSearchParams(window.location.search);
const mapParam = params.get('map') ?? 'verdant';
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam !== 0 ? Math.floor(seedParam) : 1337;
const world =
  mapParam === 'gym'
    ? createGymWorld(seed)
    : createWorld({ seed, biome: isBiomeId(mapParam) ? mapParam : 'verdant' });

const traits = new Set((params.get('traits') ?? '').split(','));
const jumpsParam = Number(params.get('jumps'));
const moveConfig = createMoveConfig({
  wallClimb: traits.has('climb'),
  momentumShift: traits.has('shift'),
  extraJumps:
    Number.isFinite(jumpsParam) && jumpsParam > 0 ? Math.min(3, Math.floor(jumpsParam)) : 0,
});

const input = new InputManager(window);
input.attach();

const save = new SaveStore(createBrowserStorage());
const initialSave = save.load();
const sfx = createSfx(initialSave.settings);
const unlockAudio = (): void => sfx.unlock();
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });
const gameScene = createGameScene(canvas, world);
gameScene.setSpeedVisible(initialSave.settings.showSpeed);
const hud = createDebugHud(uiRoot);
const combatHud = createCombatHud(uiRoot);
const cardPicker = createCardPicker(uiRoot);
const summary = createSummary(uiRoot);
const damageNumbers = createDamageNumbers(uiRoot);

let frames = 0;
let fps = 0;
let lastFpsAt = performance.now();
let lastRenderAt = performance.now();
let overlayWasVisible = false;

const game = new Game({
  input,
  save,
  world,
  moveConfig,
  onRender: (state) => {
    const frameNow = performance.now();
    const frameDt = Math.min(0.1, Math.max(0, (frameNow - lastRenderAt) / 1000));
    lastRenderAt = frameNow;

    gameScene.render(state, 0);
    combatHud.update(state);

    const events = game.drainEvents();
    sfx.playEvents(events);
    for (const event of events) {
      if (event.type === 'damage') {
        const amount = Math.max(1, Math.round(event.amount));
        damageNumbers.spawn(
          event.target === 'player' ? `-${amount}` : String(amount),
          event.position,
          event.target,
          event.crit,
        );
      }
    }
    damageNumbers.update(frameDt, gameScene.project);

    const terminal = state.run.phase === 'dead' || state.run.phase === 'won';
    if (state.run.phase === 'levelup') {
      cardPicker.show(state.run.offers, (index) => {
        game.chooseCard(index);
      });
    } else {
      cardPicker.hide();
    }
    if (terminal) {
      summary.show(state.run, () => game.restart());
    } else {
      summary.hide();
    }

    const overlayVisible = cardPicker.visible || summary.visible;
    if (overlayVisible && !overlayWasVisible && document.pointerLockElement) {
      document.exitPointerLock();
    }
    overlayWasVisible = overlayVisible;

    frames += 1;
    const now = performance.now();
    if (now - lastFpsAt >= 500) {
      fps = (frames * 1000) / (now - lastFpsAt);
      frames = 0;
      lastFpsAt = now;
    }

    const player = state.player;
    const speed = Math.hypot(player.velocity.x, player.velocity.z);
    hud.setVisible(game.debugVisible);
    if (game.debugVisible) {
      hud.update(
        [
          `map      ${world.id}`,
          `tick     ${state.tick}`,
          `time     ${state.elapsed.toFixed(1)}s`,
          `pos      ${player.position.x.toFixed(1)} ${player.position.y.toFixed(1)} ${player.position.z.toFixed(1)}`,
          `speed    ${speed.toFixed(1)}`,
          `ground   ${player.grounded}`,
          `slide    ${player.sliding}`,
          `wall     ${player.wallContact}`,
          `climb    ${player.wallClimbing}`,
          `jumps    ${player.jumpsRemaining}`,
          `health   ${player.health.toFixed(0)}/${player.maxHealth.toFixed(0)}`,
          `phase    ${state.run.phase}`,
          `level    ${state.run.level}  xp ${state.run.xp.toFixed(1)}/${state.run.xpToNext.toFixed(1)}`,
          `kills    ${state.run.kills}`,
          `enemies  ${state.run.enemyPool.activeCount}`,
          `boss     ${state.run.bossId ?? '-'}`,
          `fps      ${fps.toFixed(1)}`,
        ].join('\n'),
      );
    }
  },
});

startBrowserLoop(game.loop);

const onResize = (): void => {
  gameScene.resize(window.innerWidth, window.innerHeight);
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
hint.textContent =
  'Click to lock · WASD move · Space jump · Shift slide · 1–3 choose · R restart · Esc pause · ` debug';
uiRoot.appendChild(hint);
