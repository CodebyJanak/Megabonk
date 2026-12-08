/**
 * Adaptive quality. Every 2 seconds of play it checks the frame rate: if it is low it lowers the
 * render resolution, then turns shadows off; if it is high it raises resolution again.
 */
export class PerfGovernor {
  constructor(game) {
    this.game = game;
    this.acc = 0;
    this.frames = 0;
    this.cool = 3;
    this.maxPR = Math.min(devicePixelRatio, 1.5);
    this.pr = this.maxPR;
    this.apply();
  }

  apply() {
    this.game.renderer.setPixelRatio(this.pr);
    this.game.resize();
  }

  update(dt, game) {
    this.acc += dt;
    this.frames++;
    if (this.acc < 2) return;
    const fps = this.frames / this.acc;
    this.acc = 0;
    this.frames = 0;
    this.cool -= 2;
    if (this.cool > 0) return;
    if (fps < 40) {
      if (this.pr > 0.6) { this.pr = Math.max(0.6, this.pr - 0.25); this.apply(); }
      else if (game.world.sun.castShadow) game.world.sun.castShadow = false;
      this.cool = 4;
    } else if (fps > 57 && this.pr < this.maxPR) {
      this.pr = Math.min(this.maxPR, this.pr + 0.25);
      this.apply();
      this.cool = 4;
    }
  }
}
