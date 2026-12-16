import type { Vec3 } from '../world/types';

export interface ScreenPoint {
  x: number;
  y: number;
  visible: boolean;
}

export interface DamageNumbers {
  element: HTMLElement;
  spawn(text: string, position: Vec3, target: 'enemy' | 'player', crit: boolean): void;
  update(dt: number, project: (position: Vec3) => ScreenPoint): void;
  clear(): void;
  dispose(): void;
}

interface FloatingNumber {
  element: HTMLSpanElement;
  position: Vec3;
  life: number;
  maxLife: number;
  offset: number;
}

const MAX_NUMBERS = 50;

export function createDamageNumbers(container: HTMLElement): DamageNumbers {
  const element = document.createElement('div');
  element.className = 'damage-layer';
  container.appendChild(element);

  const items: FloatingNumber[] = [];
  let serial = 0;

  const remove = (index: number): void => {
    const item = items[index];
    if (!item) {
      return;
    }
    item.element.remove();
    items.splice(index, 1);
  };

  return {
    element,
    spawn(text, position, target, crit): void {
      while (items.length >= MAX_NUMBERS) {
        remove(0);
      }
      const span = document.createElement('span');
      span.className = `damage-number ${target}${crit ? ' crit' : ''}`;
      span.textContent = text;
      element.appendChild(span);
      serial += 1;
      items.push({
        element: span,
        position: { x: position.x, y: position.y + 0.8, z: position.z },
        life: 0.85,
        maxLife: 0.85,
        offset: ((serial * 37) % 34) - 17,
      });
    },
    update(dt, project): void {
      const step = Math.max(0, Math.min(0.1, dt));
      for (let index = items.length - 1; index >= 0; index -= 1) {
        const item = items[index]!;
        item.life -= step;
        if (item.life <= 0) {
          remove(index);
          continue;
        }
        item.position.y += step * 1.4;
        const progress = 1 - item.life / item.maxLife;
        const point = project(item.position);
        if (!point.visible) {
          item.element.style.display = 'none';
          continue;
        }
        item.element.style.display = '';
        item.element.style.opacity = `${Math.min(1, (1 - progress) * 1.8).toFixed(3)}`;
        item.element.style.transform =
          `translate(-50%, -50%) translate(${(point.x + item.offset).toFixed(1)}px, ${(point.y - progress * 26).toFixed(1)}px)`;
      }
    },
    clear(): void {
      while (items.length > 0) {
        remove(0);
      }
    },
    dispose(): void {
      element.remove();
    },
  };
}
