import { parseRepoInput } from '../core/parseRepo';
import type { RepoRef } from '../types';

export type FormSubmitCallback = (ref: RepoRef) => void;

/**
 * Set up form submission handling.
 */
export function setupForm(
  formElement: HTMLFormElement,
  inputElement: HTMLInputElement,
  onSubmit: FormSubmitCallback
): void {
  formElement.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const input = inputElement.value;
    const ref = parseRepoInput(input);
    
    if (ref) {
      onSubmit(ref);
    }
  });
}

/**
 * Enable or disable the form.
 */
export function setFormEnabled(
  formElement: HTMLFormElement,
  buttonElement: HTMLButtonElement,
  enabled: boolean
): void {
  buttonElement.disabled = !enabled;
  if (enabled) {
    formElement.classList.remove('loading');
  } else {
    formElement.classList.add('loading');
  }
}
