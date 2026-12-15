export interface DebugHud {
  element: HTMLElement;
  update(text: string): void;
  setVisible(visible: boolean): void;
  dispose(): void;
}

export function createDebugHud(container: HTMLElement): DebugHud {
  const element = document.createElement('div');
  element.className = 'debug-hud';
  element.hidden = false;
  container.appendChild(element);

  return {
    element,
    update(text: string): void {
      element.textContent = text;
    },
    setVisible(visible: boolean): void {
      element.hidden = !visible;
    },
    dispose(): void {
      element.remove();
    },
  };
}
