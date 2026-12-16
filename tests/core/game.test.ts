import { describe, expect, it, vi } from 'vitest';
import { Game } from '../../src/core/game';
import { InputState } from '../../src/core/input';
import { SaveStore, memoryStorage } from '../../src/core/save';
import { createGymWorld } from '../../src/world/gym';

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
