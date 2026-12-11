const OFFSET = 16;
const MARGIN = 8;

/** Shows text near the pointer. Only textContent is used, never markup. */
export class Tooltip {
  constructor(private readonly element: HTMLElement) {}

  show(text: string, clientX: number, clientY: number, multiline = false): void {
    this.element.textContent = text;
    this.element.classList.toggle('preview', multiline);
    this.element.hidden = false;
    const width = this.element.offsetWidth;
    const height = this.element.offsetHeight;
    const fitsBelow = clientY + OFFSET + height <= window.innerHeight - MARGIN;
    const left = Math.min(clientX + OFFSET, window.innerWidth - width - MARGIN);
    const top = fitsBelow ? clientY + OFFSET : clientY - height - OFFSET;
    this.element.style.left = `${Math.max(MARGIN, left)}px`;
    this.element.style.top = `${Math.max(MARGIN, top)}px`;
  }

  hide(): void {
    this.element.hidden = true;
  }
}
