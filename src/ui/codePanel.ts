const MAX_LINES = 3000;

export interface CodePanelElements {
  root: HTMLElement;
  path: HTMLElement;
  note: HTMLElement;
  body: HTMLElement;
}

/**
 * Shows the source of one file. Everything is inserted as text, never markup,
 * because the content comes straight from GitHub.
 */
export class CodePanel {
  constructor(private readonly elements: CodePanelElements) {
    this.hide();
  }

  show(path: string, text: string): void {
    const lines = text.split('\n', MAX_LINES + 1);
    const shown = lines.slice(0, MAX_LINES);
    const fragment = document.createDocumentFragment();
    shown.forEach((line, index) => {
      const row = document.createElement('div');
      row.className = 'code-line';
      const number = document.createElement('span');
      number.className = 'code-number';
      number.textContent = String(index + 1);
      const code = document.createElement('span');
      code.className = 'code-text';
      code.textContent = line;
      row.append(number, code);
      fragment.append(row);
    });
    this.elements.body.replaceChildren(fragment);
    this.setNote(
      lines.length > shown.length ? `Showing the first ${shown.length} lines. Download the file from GitHub to see the rest.` : '',
    );
    this.open(path);
  }

  showMessage(path: string, message: string): void {
    this.elements.body.replaceChildren();
    this.setNote(message);
    this.open(path);
  }

  hide(): void {
    this.elements.root.hidden = true;
  }

  private open(path: string): void {
    this.elements.path.textContent = path;
    this.elements.root.hidden = false;
    this.elements.body.scrollTop = 0;
  }

  private setNote(text: string): void {
    this.elements.note.textContent = text;
    this.elements.note.hidden = text === '';
  }
}
