import type { CardDef } from '../data/types';
import { formatCard } from './viewModel';

export interface CardPicker {
  element: HTMLElement;
  readonly visible: boolean;
  show(offers: readonly CardDef[], onSelect: (index: number) => void): void;
  hide(): void;
  dispose(): void;
}

export function createCardPicker(container: HTMLElement): CardPicker {
  const element = document.createElement('div');
  element.className = 'card-picker';
  element.hidden = true;
  container.appendChild(element);

  const panel = document.createElement('div');
  panel.className = 'card-panel';
  element.appendChild(panel);

  const heading = document.createElement('div');
  heading.className = 'card-heading';
  heading.textContent = 'Choose a boon';
  panel.appendChild(heading);

  const subheading = document.createElement('div');
  subheading.className = 'card-subheading';
  subheading.textContent = 'Press 1, 2, or 3';
  panel.appendChild(subheading);

  const grid = document.createElement('div');
  grid.className = 'card-grid';
  panel.appendChild(grid);

  let currentOnSelect: (index: number) => void = () => {};
  let signature = '';

  return {
    element,
    get visible(): boolean {
      return !element.hidden;
    },
    show(offers, onSelect): void {
      currentOnSelect = onSelect;
      const nextSignature = offers.map((offer) => offer.id).join('|');
      if (!element.hidden && nextSignature === signature) {
        return;
      }
      signature = nextSignature;
      grid.replaceChildren();

      offers.forEach((offer, index) => {
        const formatted = formatCard(offer);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = `boon-card ${offer.kind}`;

        const key = document.createElement('span');
        key.className = 'boon-key';
        key.textContent = String(index + 1);

        const kicker = document.createElement('span');
        kicker.className = 'boon-kicker';
        kicker.textContent = `${formatted.kicker} · ${formatted.rank}`;

        const title = document.createElement('span');
        title.className = 'boon-title';
        title.textContent = formatted.title;

        const description = document.createElement('span');
        description.className = 'boon-description';
        description.textContent = formatted.description;

        button.append(key, kicker, title, description);
        button.addEventListener('click', () => currentOnSelect(index));
        grid.appendChild(button);
      });

      element.hidden = false;
    },
    hide(): void {
      if (element.hidden) {
        return;
      }
      element.hidden = true;
      signature = '';
    },
    dispose(): void {
      element.remove();
    },
  };
}
