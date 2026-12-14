import { authErrorMessages, type AuthErrorCode } from '@avuny/workout-contracts';
import type { Context } from 'hono';
import type { RouteDef } from '../../route-builder';
import { GuestClaimError } from './claim';
import { AuthServiceError, type AuthService } from './service';

function localeOf(c: Context): 'en' | 'ar' {
  return (c.req.header('accept-language') ?? '').toLowerCase().startsWith('ar') ? 'ar' : 'en';
}

function errorResponse(c: Context, code: AuthErrorCode, status: 400 | 401 | 403 | 409 | 429): Response {
  return c.json(
    { error: { code, message: authErrorMessages[code][localeOf(c)] } },
    status,
  );
}

export function bearerToken(c: Context): string {
  return (c.req.header('authorization') ?? '').replace(/^Bearer\s+/i, '');
}

export function authRoutes(authService: AuthService): RouteDef[] {
  return [
    {
      method: 'post',
      path: '/auth/register',
      handler: async (c) => {
        let body: unknown;
        try {
          body = await c.req.json();
        } catch {
          return errorResponse(c, 'VALIDATION', 400);
        }
        try {
          const result = await authService.register(body);
          return c.json(result, 201);
        } catch (error) {
          if (error instanceof AuthServiceError) {
            return errorResponse(c, error.code, error.status);
          }
          throw error;
        }
      },
    },
    {
      method: 'post',
      path: '/auth/sign-in',
      handler: async (c) => {
        let body: unknown;
        try { body = await c.req.json(); } catch { return errorResponse(c, 'VALIDATION', 400); }
        try { return c.json(await authService.signIn(body), 200); }
        catch (error) {
          if (error instanceof AuthServiceError) return errorResponse(c, error.code, error.status);
          throw error;
        }
      },
    },
    {
      method: 'post',
      path: '/auth/refresh',
      handler: async (c) => {
        try { return c.json(await authService.refresh(bearerToken(c)), 200); }
        catch (error) {
          if (error instanceof AuthServiceError) return errorResponse(c, error.code, error.status);
          throw error;
        }
      },
    },
    {
      method: 'post',
      path: '/auth/sign-out',
      handler: async (c) => {
        const token = bearerToken(c);
        await authService.signOut(token);
        return c.json({ ok: true }, 200);
      },
    },
    {
      method: 'get',
      path: '/auth/me',
      permission: 'auth:session:read',
      handler: async (c) => {
        const session = await authService.authenticate(bearerToken(c));
        if (!session) return errorResponse(c, 'UNAUTHORIZED', 401);
        return c.json({ user: session.user, session: session.session }, 200);
      },
    },

    {
      method: 'post',
      path: '/auth/email-otp/verify',
      permission: 'auth:session:read',
      handler: async (c) => {
        let body: unknown;
        try { body = await c.req.json(); } catch { return errorResponse(c, 'VALIDATION', 400); }
        try { return c.json(await authService.verifyEmailOtp(bearerToken(c), body), 200); }
        catch (error) {
          if (error instanceof AuthServiceError) return errorResponse(c, error.code, error.status);
          throw error;
        }
      },
    },
    {
      method: 'post',
      path: '/auth/email-otp/resend',
      permission: 'auth:session:read',
      handler: async (c) => {
        try { return c.json(await authService.resendEmailOtp(bearerToken(c)), 200); }
        catch (error) {
          if (error instanceof AuthServiceError) return errorResponse(c, error.code, error.status);
          throw error;
        }
      },
    },
    {
      method: 'post',
      path: '/auth/forgot-password',
      handler: async (c) => {
        let body: unknown;
        try { body = await c.req.json(); } catch { return errorResponse(c, 'VALIDATION', 400); }
        try { return c.json(await authService.forgotPassword(body), 200); }
        catch (error) {
          if (error instanceof AuthServiceError) return errorResponse(c, error.code, error.status);
          throw error;
        }
      },
    },
    {
      method: 'post',
      path: '/auth/reset-password',
      handler: async (c) => {
        let body: unknown;
        try { body = await c.req.json(); } catch { return errorResponse(c, 'VALIDATION', 400); }
        try { return c.json(await authService.resetPassword(body), 200); }
        catch (error) {
          if (error instanceof AuthServiceError) return errorResponse(c, error.code, error.status);
          throw error;
        }
      },
    },
    {
      // Guest-to-account claim (#7). Authenticated: the caller is the account
      // that takes ownership of the guest's rows.
      method: 'post',
      path: '/auth/guest/claim',
      permission: 'auth:session:read',
      handler: async (c) => {
        let body: unknown;
        try { body = await c.req.json(); } catch { return errorResponse(c, 'VALIDATION', 400); }
        try {
          const { userId } = c.get('auth');
          return c.json(await authService.claimGuestData(userId, body), 200);
        } catch (error) {
          if (error instanceof GuestClaimError) return errorResponse(c, error.code, error.status);
          throw error;
        }
      },
    },
  ];
}
