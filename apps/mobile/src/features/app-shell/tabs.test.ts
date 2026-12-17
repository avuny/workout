import { describe, expect, it } from 'vitest';
import { TABS } from './tabs';

describe('tab bar definition (issue 153)', () => {
  it('has exactly the three recorded tabs, in order', () => {
    expect(TABS.map((t) => t.name)).toEqual(['profile', 'exercises', 'workout']);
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

  it('keeps History out of the bar: it is the Workout tab’s second segment now', () => {
    expect(TABS.map((t) => t.name)).not.toContain('history');
  });

  it('keeps Measure out of the bar while its route stays in the tree', () => {
    expect(TABS.map((t) => t.name)).not.toContain('measure');
  });

  it('keeps templates out of the bar: no fourth tab for workout templates or routines', () => {
    expect(TABS).toHaveLength(3);
    expect(TABS.map((t) => t.name)).not.toContain('templates');
    expect(TABS.map((t) => t.name)).not.toContain('routines');
  });
});
