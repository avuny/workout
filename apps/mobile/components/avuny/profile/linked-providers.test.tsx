/**
 * @vitest-environment jsdom
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { linkedProvidersAr } from '@avuny/workout-contracts';
import { linkedProvidersEn } from '@avuny/workout-contracts';
import { LinkedProvidersSection, type LinkedProvidersApi } from './linked-providers';
import { authErrorMessage } from '../../../src/i18n/screen-copy';
import { createTranslator } from '../../../src/i18n/translate';

const copyEn = {
  ...linkedProvidersEn,
  errorMessage: (result: { code: string; message: string }) =>
    authErrorMessage(createTranslator('en'), result),
};
const copyAr = {
  ...linkedProvidersAr,
  errorMessage: (result: { code: string; message: string }) =>
    authErrorMessage(createTranslator('ar'), result),
};

vi.mock('react-native', () => ({
  // Host elements that drop style: the kit buttons carry RN style objects
  // (transform arrays) that react-dom cannot set.
  View: ({ children }: { children?: unknown }) => <div>{children as never}</div>,
  Text: ({ children }: { children?: unknown }) => <span>{children as never}</span>,
  ActivityIndicator: () => <span />,
  Pressable: ({ onPress, disabled, children, style, testID }: {
    onPress?: () => void; disabled?: boolean; children?: unknown;
    style?: unknown; testID?: string;
  }) => {
    const resolved = typeof style === 'function'
      ? (style as (state: { pressed: boolean }) => unknown)({ pressed: false })
      : style;
    return (
      <button
        data-style={JSON.stringify(resolved ?? {})}
        data-testid={testID}
        disabled={disabled}
        onClick={onPress}
      >
        {children as never}
      </button>
    );
  },
  StyleSheet: { create: (styles: unknown) => styles },
}));

const linkedGoogle = {
  identities: [{ provider: 'google' as const, email: 'a@b.co', linkedAt: '2026-12-15T00:00:00.000Z' }],
  hasPassword: true,
  signInMethodCount: 2,
};

function api(overrides: Partial<LinkedProvidersApi> = {}): LinkedProvidersApi {
  return {
    load: vi.fn(async () => ({ ok: true as const, data: linkedGoogle })),
    unlink: vi.fn(async () => ({
      ok: true as const,
      data: { identities: [], hasPassword: true, signInMethodCount: 1 },
    })),
    ...overrides,
  };
}

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('Profile linked providers (#6)', () => {
  it('lists sign-in methods: password, linked Google, unlinked others', async () => {
    render(<LinkedProvidersSection copy={copyEn} token="token-1" api={api()} />);
    expect(await screen.findByText('Sign-in methods')).toBeTruthy();
    expect(screen.getByText('Email and password')).toBeTruthy();
    expect(screen.getByText('Linked as a@b.co')).toBeTruthy();
    expect(screen.getAllByText('Not linked')).toHaveLength(2);
  });

  it('unlinks only after confirmation, then shows the updated list', async () => {
    const fake = api();
    render(<LinkedProvidersSection copy={copyEn} token="token-1" api={fake} />);
    fireEvent.click(await screen.findByText('Unlink'));
    expect(await screen.findByText('Unlink this provider?')).toBeTruthy();
    expect(fake.unlink).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Unlink'));
    await vi.waitFor(() => expect(fake.unlink).toHaveBeenCalledWith('token-1', 'google'));
    await vi.waitFor(() => expect(screen.queryByText('Linked as a@b.co')).toBeNull());
    expect(screen.getAllByText('Not linked')).toHaveLength(3);
  });

  it('demotes the unlink confirm-yes to a text link, no filled control (section 11 point 2)', async () => {
    render(<LinkedProvidersSection copy={copyEn} token="token-1" api={api()} />);
    fireEvent.click(await screen.findByText('Unlink'));
    const confirmYes = await screen.findByTestId('unlink-confirm-yes');
    const style = JSON.parse(confirmYes.dataset.style as string) as Record<string, unknown>;
    // Sign out is the Profile screen's only filled/tinted control, so the
    // confirmation's yes carries no fill and keeps a 44pt target as text.
    expect(style.backgroundColor).toBeUndefined();
    expect(style.minHeight).toBe(44);
  });

  it('surfaces the server last-method refusal and stays open', async () => {
    const fake = api({
      unlink: vi.fn(async () => ({
        ok: false as const,
        code: 'UNLINK_LAST_METHOD',
        message: 'You cannot unlink your last remaining sign-in method. Add another way to sign in first.',
      })),
    });
    render(<LinkedProvidersSection copy={copyEn} token="token-1" api={fake} />);
    fireEvent.click(await screen.findByText('Unlink'));
    fireEvent.click(await screen.findByText('Unlink'));
    expect(await screen.findByText(/last remaining sign-in method/)).toBeTruthy();
    expect(screen.getByText('Unlink this provider?')).toBeTruthy();
    expect(screen.getByText('Linked as a@b.co')).toBeTruthy();
  });

  it('shows the last-method hint instead of unlink for a social-only account', async () => {
    const fake = api({
      load: vi.fn(async () => ({
        ok: true as const,
        data: { ...linkedGoogle, hasPassword: false, signInMethodCount: 1 },
      })),
    });
    render(<LinkedProvidersSection copy={copyEn} token="token-1" api={fake} />);
    expect(await screen.findByText(/last remaining sign-in method/)).toBeTruthy();
    expect(screen.queryByText('Unlink')).toBeNull();
    expect(screen.queryByText('Email and password')).toBeNull();
  });

  it('link entry says honestly that provider sign-in is not available yet', async () => {
    render(<LinkedProvidersSection copy={copyEn} token="token-1" api={api()} />);
    const linkButtons = await screen.findAllByText('Link');
    fireEvent.click(linkButtons[0] as HTMLElement);
    expect(await screen.findByText(/Provider sign-in is not available yet/)).toBeTruthy();
  });

  it('renders in Arabic with the ar copy', async () => {
    render(<LinkedProvidersSection copy={copyAr} token="token-1" api={api()} />);
    expect(await screen.findByText('وسائل تسجيل الدخول')).toBeTruthy();
    expect(screen.getByText('مرتبط باسم a@b.co')).toBeTruthy();
  });

  it('shows a retry on load failure', async () => {
    const fake = api({
      load: vi.fn(async () => ({ ok: false as const, code: 'NETWORK', message: 'offline' })),
    });
    render(<LinkedProvidersSection copy={copyEn} token="token-1" api={fake} />);
    expect(await screen.findByText('Could not load your sign-in methods.')).toBeTruthy();
    expect(screen.getByText('Retry')).toBeTruthy();
  });
});
