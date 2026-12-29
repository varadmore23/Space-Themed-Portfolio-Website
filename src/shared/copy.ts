/** Copying to the clipboard. The buttons on the pages and the keys on the radio share it, so each shows what the other did. */
import { signal } from '@preact/signals';
import { buttonSound } from './sound';

export interface Copied { text: string; label: string; ok: boolean; /** counts up, so copying the same thing twice is noticed */ n: number }
export const copied = signal<Copied | null>(null);

/** Call it from a click or a key press: browsers allow neither copying nor sound otherwise. `selectId` names an element to select when copying is refused. */
export async function copyText(text: string, label: string, selectId?: string): Promise<boolean> {
  buttonSound();
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch {
    const target = selectId && document.getElementById(selectId);
    if (target) getSelection()?.selectAllChildren(target);
    try { ok = !!target && document.execCommand('copy'); } catch { ok = false; }
  }
  copied.value = { text, label, ok, n: (copied.peek()?.n ?? 0) + 1 };
  return ok;
}
