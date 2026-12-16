import { describe, expect, it } from 'vitest';
import { DEFAULT_BINDINGS, InputState } from '../../src/core/input';

describe('InputState', () => {
  it('has default keyboard bindings', () => {
    expect(DEFAULT_BINDINGS.forward).toContain('KeyW');
    expect(DEFAULT_BINDINGS.back).toContain('KeyS');
    expect(DEFAULT_BINDINGS.left).toContain('KeyA');
    expect(DEFAULT_BINDINGS.right).toContain('KeyD');
    expect(DEFAULT_BINDINGS.jump).toContain('Space');
    expect(DEFAULT_BINDINGS.slide).toContain('ShiftLeft');
    expect(DEFAULT_BINDINGS.interact).toContain('KeyE');
    expect(DEFAULT_BINDINGS.pause).toContain('Escape');
    expect(DEFAULT_BINDINGS.reset).toContain('KeyR');
    expect(DEFAULT_BINDINGS.toggleDebug).toContain('Backquote');
    expect(DEFAULT_BINDINGS.card1).toContain('Digit1');
    expect(DEFAULT_BINDINGS.card2).toContain('Digit2');
    expect(DEFAULT_BINDINGS.card3).toContain('Digit3');
  });

  it('tracks down state per action', () => {
    const input = new InputState();
    input.press('KeyW');
    expect(input.isDown('forward')).toBe(true);
    input.release('KeyW');
    expect(input.isDown('forward')).toBe(false);
  });

  it('fires wasPressed only on the first frame of a press', () => {
    const input = new InputState();
    input.press('Space');
    expect(input.wasPressed('jump')).toBe(true);
    input.endFrame();
    expect(input.wasPressed('jump')).toBe(false);
    expect(input.isDown('jump')).toBe(true);
    input.press('Space');
    expect(input.wasPressed('jump')).toBe(false);
  });

  it('supports multiple keys for the same action', () => {
    const input = new InputState();
    input.press('ShiftLeft');
    input.press('ShiftRight');
    input.release('ShiftLeft');
    expect(input.isDown('slide')).toBe(true);
    input.release('ShiftRight');
    expect(input.isDown('slide')).toBe(false);
  });

  it('releasing an unknown key is safe', () => {
    const input = new InputState();
    expect(() => input.release('KeyZ')).not.toThrow();
  });

  it('accumulates and consumes mouse deltas', () => {
    const input = new InputState();
    input.addMouseDelta(5, -3);
    input.addMouseDelta(2, 1);
    expect(input.mouseDX).toBe(7);
    expect(input.mouseDY).toBe(-2);
    input.consumeMouseDelta();
    expect(input.mouseDX).toBe(0);
    expect(input.mouseDY).toBe(0);
  });
});
