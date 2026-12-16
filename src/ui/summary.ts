import type { RunState } from '../sim/run';
import { formatRunSummary } from './viewModel';

export interface RunSummary {
  element: HTMLElement;
  readonly visible: boolean;
  show(run: RunState, onRestart: () => void): void;
  hide(): void;
  dispose(): void;
}

export function createSummary(container: HTMLElement): RunSummary {
  const element = document.createElement('div');
  element.className = 'run-summary';
  element.hidden = true;
  container.appendChild(element);

  const panel = document.createElement('div');
  panel.className = 'summary-panel';
  element.appendChild(panel);

  const eyebrow = document.createElement('div');
  eyebrow.className = 'summary-eyebrow';
  eyebrow.textContent = 'Run complete';
  panel.appendChild(eyebrow);

  const result = document.createElement('div');
  result.className = 'summary-result';
  panel.appendChild(result);

  const subtitle = document.createElement('div');
  subtitle.className = 'summary-subtitle';
  panel.appendChild(subtitle);

  const lines = document.createElement('div');
  lines.className = 'summary-lines';
  panel.appendChild(lines);

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'summary-button';
  button.textContent = 'Run again';
  panel.appendChild(button);

  let currentOnRestart: () => void = () => {};
  let signature = '';

  button.addEventListener('click', () => currentOnRestart());

  return {
    element,
    get visible(): boolean {
      return !element.hidden;
    },
    show(run, onRestart): void {
      currentOnRestart = onRestart;
      const nextSignature = `${run.phase}:${Math.round(run.elapsed)}:${run.level}:${run.kills}`;
      if (!element.hidden && nextSignature === signature) {
        return;
      }
      signature = nextSignature;

      const summary = formatRunSummary(run);
      result.textContent = summary.result;
      result.classList.toggle('win', run.phase === 'won');
      subtitle.textContent = summary.subtitle;
      lines.replaceChildren(
        ...summary.lines.map((line) => {
          const entry = document.createElement('span');
          entry.textContent = line;
          return entry;
        }),
      );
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
