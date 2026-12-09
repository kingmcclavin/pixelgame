/**
 * Light haptic feedback. Uses the Vibration API where available and, on iOS
 * Safari (which lacks it), toggles a hidden native switch control, which
 * produces a subtle system haptic tick on supported iPhones.
 */
import { getState } from './state/store';

let label: HTMLLabelElement | null = null;

function iosSwitch() {
  if (!label) {
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.id = 'haptic-switch';
    input.style.cssText = 'position:fixed;left:-100px;top:-100px;opacity:0;pointer-events:none;';
    label = document.createElement('label');
    label.htmlFor = 'haptic-switch';
    label.style.cssText = 'position:fixed;left:-100px;top:-100px;opacity:0;pointer-events:none;';
    document.body.append(input, label);
  }
  label.click();
}

export function haptic(kind: 'light' | 'medium' | 'success' = 'light') {
  if (!getState().save.settings.haptics) return;
  try {
    if ('vibrate' in navigator && typeof navigator.vibrate === 'function') {
      navigator.vibrate(kind === 'success' ? [12, 40, 18] : kind === 'medium' ? 18 : 8);
      return;
    }
    iosSwitch();
    if (kind === 'success') setTimeout(iosSwitch, 90);
  } catch {
    /* ignore */
  }
}
