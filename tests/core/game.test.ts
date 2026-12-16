import { describe, expect, it, vi } from 'vitest';
import { Game } from '../../src/core/game';
import { InputState } from '../../src/core/input';
import { SaveStore, memoryStorage } from '../../src/core/save';
import { createGymWorld } from '../../src/world/gym';
import { CARD_LIBRARY } from '../../src/data/cards';

describe('Game', () => {
  it('advances tick and elapsed time on fixed updates', () => {
    const game = new Game({ input: new InputState(), save: new SaveStore(memoryStorage()) });
    game.fixedUpdate(1 / 60);
    game.fixedUpdate(1 / 60);
    expect(game.state.tick).toBe(2);
    expect(game.state.elapsed).toBeCloseTo(2 / 60);
  });

  it('toggles pause on the pause action edge only', () => {
    const input = new InputState();
    const game = new Game({ input, save: new SaveStore(memoryStorage()) });
    input.press('Escape');
    game.frameUpdate(1 / 60);
    expect(game.loop.timeScale).toBe(0);
    game.frameUpdate(1 / 60);
    expect(game.loop.timeScale).toBe(0);
    input.release('Escape');
    input.press('Escape');
    game.frameUpdate(1 / 60);
    expect(game.loop.timeScale).toBe(1);
  });

  it('freezes the run while paused', () => {
    const input = new InputState();
    const game = new Game({
      input,
      save: new SaveStore(memoryStorage()),
      world: createGymWorld(),
    });
    input.press('Escape');
    game.loop.advance(1 / 60);
    expect(game.state.run.tick).toBe(0);
    game.loop.advance(1 / 60);
    expect(game.state.run.tick).toBe(0);
    input.release('Escape');
    input.press('Escape');
    game.loop.advance(1 / 60);
    expect(game.state.run.tick).toBe(1);
  });

  it('toggles debug on the debug action edge', () => {
    const input = new InputState();
    const game = new Game({ input, save: new SaveStore(memoryStorage()) });
    expect(game.debugVisible).toBe(true);
    input.press('Backquote');
    game.frameUpdate(1 / 60);
    expect(game.debugVisible).toBe(false);
  });

  it('invokes the render callback with state and alpha', () => {
    const input = new InputState();
    const onRender = vi.fn();
    const game = new Game({ input, save: new SaveStore(memoryStorage()), onRender });
    game.loop.advance(1 / 120);
    expect(onRender).toHaveBeenCalledTimes(1);
    const [state, alpha] = onRender.mock.calls[0] as [unknown, number];
    expect(state).toBe(game.state);
    expect(alpha).toBeGreaterThanOrEqual(0);
    expect(alpha).toBeLessThan(1);
  });

  it('exposes world, player, and camera state', () => {
    const game = new Game({ input: new InputState(), save: new SaveStore(memoryStorage()) });
    expect(game.state.worldSeed).toBe(1);
    expect(game.state.biome).toBe('verdant');
    expect(game.state.player.position).toEqual(game.world.spawn);
    expect(game.state.camera.yaw).toBe(0);
    expect(game.state.run.phase).toBe('playing');
    expect(game.state.run.weaponSlots[0]!.weaponId).toBe('cinderbolt');
  });

  it('moves the player through the fixed loop', () => {
    const input = new InputState();
    const game = new Game({
      input,
      save: new SaveStore(memoryStorage()),
      world: createGymWorld(),
    });
    input.press('KeyW');
    game.loop.advance(1 / 60);
    expect(game.state.player.position.z).toBeLessThan(-35);
    expect(game.state.tick).toBe(1);
  });

  it('buffers a jump across frames without a fixed step', () => {
    const input = new InputState();
    const game = new Game({
      input,
      save: new SaveStore(memoryStorage()),
      world: createGymWorld(),
    });
    input.press('Space');
    game.loop.advance(1 / 120);
    expect(game.state.tick).toBe(0);
    input.release('Space');
    game.loop.advance(1 / 120);
    expect(game.state.tick).toBe(1);
    expect(game.state.player.grounded).toBe(false);
    expect(game.state.player.velocity.y).toBeGreaterThan(0);
  });

  it('freezes on level-up and resumes after a card choice', () => {
    const game = new Game({
      input: new InputState(),
      save: new SaveStore(memoryStorage()),
      world: createGymWorld(),
    });
    game.state.run.pendingLevelUps = 1;
    game.fixedUpdate(1 / 60);
    expect(game.state.run.phase).toBe('levelup');
    expect(game.state.run.offers).toHaveLength(3);
    expect(game.loop.timeScale).toBe(0);
    const tick = game.state.run.tick;
    game.fixedUpdate(1 / 60);
    expect(game.state.run.tick).toBe(tick);
    expect(game.chooseCard(0)).toBe(true);
    expect(game.state.run.phase).toBe('playing');
    expect(game.loop.timeScale).toBe(1);
  });

  it('buffers a card key pressed before the level-up starts', () => {
    const input = new InputState();
    const game = new Game({
      input,
      save: new SaveStore(memoryStorage()),
      world: createGymWorld(),
    });
    game.state.run.pendingLevelUps = 1;
    input.press('Digit1');
    game.loop.advance(1 / 60);
    expect(game.state.run.phase).toBe('playing');
    expect(game.state.run.pendingLevelUps).toBe(0);
    expect(game.loop.timeScale).toBe(1);
  });

  it('applies passive cards to the shared player health', () => {
    const game = new Game({
      input: new InputState(),
      save: new SaveStore(memoryStorage()),
      world: createGymWorld(),
    });
    const ironHeart = CARD_LIBRARY.find((card) => card.id === 'passive:iron-heart:1')!;
    game.state.run.phase = 'levelup';
    game.state.run.offers = [ironHeart];
    game.state.run.pendingLevelUps = 1;
    expect(game.chooseCard(0)).toBe(true);
    expect(game.state.player.maxHealth).toBe(120);
    expect(game.state.player.health).toBe(120);
  });

  it('freezes on death and win', () => {
    const game = new Game({
      input: new InputState(),
      save: new SaveStore(memoryStorage()),
      world: createGymWorld(),
    });
    game.state.player.health = 0;
    game.fixedUpdate(1 / 60);
    expect(game.state.run.phase).toBe('dead');
    expect(game.loop.timeScale).toBe(0);
    const tick = game.state.run.tick;
    game.fixedUpdate(1 / 60);
    expect(game.state.run.tick).toBe(tick);

    const won = new Game({
      input: new InputState(),
      save: new SaveStore(memoryStorage()),
      world: createGymWorld(),
    });
    won.state.run.bossDefeated = true;
    won.fixedUpdate(1 / 60);
    expect(won.state.run.phase).toBe('won');
    expect(won.loop.timeScale).toBe(0);
  });

  it('drains queued run events', () => {
    const game = new Game({
      input: new InputState(),
      save: new SaveStore(memoryStorage()),
      world: createGymWorld(),
    });
    game.state.run.events.push({ type: 'levelup', level: 2 });
    const events = game.drainEvents();
    expect(events).toEqual([{ type: 'levelup', level: 2 }]);
    expect(game.drainEvents()).toEqual([]);
  });

  it('restarts with a fresh run', () => {
    const game = new Game({
      input: new InputState(),
      save: new SaveStore(memoryStorage()),
      world: createGymWorld(),
    });
    game.state.run.kills = 7;
    game.state.tick = 50;
    game.restart();
    expect(game.state.run.kills).toBe(0);
    expect(game.state.run.phase).toBe('playing');
    expect(game.state.tick).toBe(0);
    expect(game.state.elapsed).toBe(0);
    expect(game.state.player.health).toBe(100);
    expect(game.loop.timeScale).toBe(1);
  });

  it('resets the player on the reset action edge', () => {
    const input = new InputState();
    const game = new Game({
      input,
      save: new SaveStore(memoryStorage()),
      world: createGymWorld(),
    });
    game.state.player.position.x = 20;
    game.state.player.health = 12;
    input.press('KeyR');
    game.loop.advance(1 / 60);
    expect(game.state.player.position.x).toBe(game.world.spawn.x);
    expect(game.state.player.position.z).toBe(game.world.spawn.z);
    expect(game.state.player.health).toBe(100);
  });
});
