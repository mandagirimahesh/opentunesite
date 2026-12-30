// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { ListeningPlanner } from './ListeningPlanner';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('recalculates streaming estimates and rejects invalid durations', () => {
  const host = document.createElement('div');
  const root = createRoot(host);
  try {
    act(() => root.render(<ListeningPlanner />));
    const minutes = host.querySelector('input')!;
    const output = host.querySelector('output')!;
    const selectMinutes = (value: string) => act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(minutes, value);
      minutes.dispatchEvent(new Event('input', { bubbles: true }));
    });

    expect(minutes.value).toBe('60');
    expect(output.textContent).toContain((57.6).toLocaleString() + ' MB');
    const high = host.querySelectorAll('button')[3]!;
    act(() => high.click());
    expect(high.getAttribute('aria-pressed')).toBe('true');
    expect(output.textContent).toContain('144 MB');
    selectMinutes('600');
    expect(output.textContent).toContain((1.44).toLocaleString() + ' GB');
    for (const invalid of ['', '0', '1.5', '1441']) {
      selectMinutes(invalid);
      expect(minutes.getAttribute('aria-invalid')).toBe('true');
      expect(output.textContent).toContain('whole minutes');
    }
  } finally {
    act(() => root.unmount());
  }
});
