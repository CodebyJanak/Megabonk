import { describe, expect, it, vi } from 'vitest';
import { Game } from '../../src/core/game';
import { InputState } from '../../src/core/input';
import { SaveStore, memoryStorage } from '../../src/core/save';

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
});
