export interface RepoFormValues {
  a: string;
  b: string;
}

/** Reads the two repository inputs and blocks double submits while loading. */
export class RepoForm {
  constructor(
    private readonly form: HTMLFormElement,
    private readonly inputA: HTMLInputElement,
    private readonly inputB: HTMLInputElement,
    private readonly button: HTMLButtonElement,
    private readonly onSubmit: (values: RepoFormValues) => void,
  ) {
    form.addEventListener('submit', this.handleSubmit);
  }

  get values(): RepoFormValues {
    return { a: this.inputA.value, b: this.inputB.value };
  }

  setValues(a: string, b: string): void {
    this.inputA.value = a;
    this.inputB.value = b;
  }

  setBusy(busy: boolean): void {
    this.button.disabled = busy;
  }

  dispose(): void {
    this.form.removeEventListener('submit', this.handleSubmit);
  }

  private readonly handleSubmit = (event: SubmitEvent): void => {
    event.preventDefault();
    if (this.button.disabled) return;
    this.onSubmit(this.values);
  };
}
