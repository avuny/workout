/**
 * @vitest-environment jsdom
 */
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const useFonts = vi.fn();
vi.mock('expo-font', () => ({ useFonts: (map: unknown) => useFonts(map) }));
vi.mock('@expo-google-fonts/inter', () => ({
  Inter_400Regular: 'Inter_400Regular',
  Inter_500Medium: 'Inter_500Medium',
  Inter_600SemiBold: 'Inter_600SemiBold',
  Inter_700Bold: 'Inter_700Bold',
}));

const { fontFamily, useAppFonts } = await import('./fonts');

describe('Inter loading (issue 150)', () => {
  beforeEach(() => useFonts.mockReset());

  it('asks for the spec four weights and no others', () => {
    useFonts.mockReturnValue([true, null]);
    renderHook(() => useAppFonts());
    // The map is the argument the hook was called with: the four families the
    // spec names, so a weight added later without a design reason shows up here.
    expect(useFonts.mock.calls[0][0]).toEqual({
      Inter_400Regular: 'Inter_400Regular',
      Inter_500Medium: 'Inter_500Medium',
      Inter_600SemiBold: 'Inter_600SemiBold',
      Inter_700Bold: 'Inter_700Bold',
    });
    expect(Object.values(fontFamily)).toEqual([
      'Inter_400Regular',
      'Inter_500Medium',
      'Inter_600SemiBold',
      'Inter_700Bold',
    ]);
  });

  it('is not ready before the fonts register', () => {
    useFonts.mockReturnValue([false, null]);
    const { result } = renderHook(() => useAppFonts());
    expect(result.current.ready).toBe(false);
  });

  it('is ready once they register', () => {
    useFonts.mockReturnValue([true, null]);
    const { result } = renderHook(() => useAppFonts());
    expect(result.current.ready).toBe(true);
  });

  it('still becomes ready on a load failure, and says so instead of hiding it', () => {
    // A blank app forever is worse than a system face, but a silent fallback is
    // how the spec's "never the system default" rule gets broken without anyone
    // noticing, so the failure has to reach the log.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    useFonts.mockReturnValue([false, new Error('font asset missing')]);
    const { result } = renderHook(() => useAppFonts());
    expect(result.current.ready).toBe(true);
    expect(result.current.error?.message).toBe('font asset missing');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('fonts: Inter failed to load'));
    warn.mockRestore();
  });
});
