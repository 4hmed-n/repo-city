import { parseRepoInput } from '../core/parseRepo';
import type { RepoRef } from '../types';

export type FormSubmitCallback = (refA: RepoRef | null, refB: RepoRef | null) => void;

/**
 * Set up form submission handling with optional second repository.
 */
export function setupForm(
  formElement: HTMLFormElement,
  inputA: HTMLInputElement,
  inputB: HTMLInputElement,
  onSubmit: FormSubmitCallback
): void {
  formElement.addEventListener('submit', (e) => {
    e.preventDefault();
    
    const refA = parseRepoInput(inputA.value);
    const refB = inputB.value.trim() ? parseRepoInput(inputB.value) : null;
    
    // At least one valid repo is required
    if (refA || refB) {
      onSubmit(refA, refB);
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
