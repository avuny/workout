import { describe, expect, it } from 'vitest';
import { TABS } from './tabs';

describe('tab bar definition (#25)', () => {
  it('has exactly the five recorded tabs, in order', () => {
    expect(TABS.map((t) => t.name)).toEqual(['profile', 'history', 'workout', 'exercises', 'measure']);
  });

  it('gives every tab a label and an icon, so the bar never renders a bare dot', () => {
    for (const tab of TABS) {
      expect(tab.title.trim().length).toBeGreaterThan(0);
      expect(tab.icon.trim().length).toBeGreaterThan(0);
    }
  });

  it('uses a distinct icon per tab', () => {
    const icons = TABS.map((t) => t.icon);
    expect(new Set(icons).size).toBe(icons.length);
  });

  it('keeps templates out of the bar: no sixth tab for workout templates or routines', () => {
    expect(TABS).toHaveLength(5);
    expect(TABS.map((t) => t.name)).not.toContain('templates');
    expect(TABS.map((t) => t.name)).not.toContain('routines');
  });
});
