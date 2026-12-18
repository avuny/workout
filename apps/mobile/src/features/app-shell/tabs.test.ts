import { describe, expect, it } from 'vitest';
import { fallbackKeys, translate } from '../../i18n/translate';
import { TABS } from './tabs';

describe('tab bar definition (issue 153)', () => {
  it('has exactly the three recorded tabs, in order', () => {
    expect(TABS.map((t) => t.name)).toEqual(['profile', 'exercises', 'workout']);
  });

  it('gives every tab a catalogue label and an icon, so the bar never renders a bare dot', () => {
    // The layout renders title: t(`tabs.${tab.name}`) (#131); the label
    // guarantee lives on those catalogue keys, in both shipped locales,
    // not on dead English data in the tab definition.
    for (const tab of TABS) {
      expect(translate('en', `tabs.${tab.name}` as const).trim().length).toBeGreaterThan(0);
      expect(translate('ar', `tabs.${tab.name}` as const).trim().length).toBeGreaterThan(0);
      // Shipped Arabic, not the English fallback wearing its clothes.
      expect(fallbackKeys('ar')).not.toContain(`tabs.${tab.name}`);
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
