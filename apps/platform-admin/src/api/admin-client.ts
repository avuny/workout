import type {
  AdminAuditResponse,
  AdminCatalogExercisesResponse,
  AdminOverridesResponse,
  AdminPlansResponse,
  AdminSessionResponse,
  AdminSignInResponse,
  AdminSlide,
  CatalogExercise,
  CreateCatalogExerciseRequest,
  CreateOverrideRequest,
  CreatePlanRequest,
  CreateSlideRequest,
  EntitlementOverride,
  Entitlements,
  Plan,
  SlideImage,
  UpdateCatalogExerciseRequest,
  UpdateOverrideRequest,
  UpdatePlanRequest,
  UpdateSlideRequest,
} from '@avuny/workout-contracts';
import { AuditAdminError, type AuditAdminApi } from '../features/audit/api';
import { CatalogAdminError, type CatalogAdminApi } from '../features/catalog/api';
import { OverridesAdminError, type OverridesAdminApi } from '../features/overrides/api';
import { PlansAdminError, type PlansAdminApi } from '../features/plans/api';
import { SlideAdminError, type SlideAdminApi, type SlideImageFile } from '../features/slides/api';

/**
 * HTTP adapter for apps/platform-server. The admin API has its own auth boundary,
 * so this client signs in to `/admin/auth/*` with an admin account and sends the
 * admin bearer token; it never touches the mobile API or a mobile session.
 */
export interface AdminSessionStore {
  get(): string | null;
  set(token: string | null): void;
}

/** Session storage by default: closing the tab ends the admin session. */
export function browserSessionStore(): AdminSessionStore {
  return {
    get: () => globalThis.sessionStorage?.getItem('adminToken') ?? null,
    set: (token) => {
      if (token) globalThis.sessionStorage?.setItem('adminToken', token);
      else globalThis.sessionStorage?.removeItem('adminToken');
    },
  };
}

export class AdminApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface AdminClientOptions {
  baseUrl: string;
  store: AdminSessionStore;
  fetchFn?: typeof fetch;
}

export interface AdminClient {
  signIn(email: string, password: string): Promise<AdminSignInResponse>;
  session(): Promise<AdminSessionResponse>;
  signOut(): Promise<void>;
  slides: SlideAdminApi;
  catalog: CatalogAdminApi;
  audit: AuditAdminApi;
  plans: PlansAdminApi;
  overrides: OverridesAdminApi;
}

export function createAdminClient(options: AdminClientOptions): AdminClient {
  const fetchFn = options.fetchFn ?? fetch;
  const base = options.baseUrl.replace(/\/$/, '');

  async function call<T>(path: string, init: RequestInit = {}, opts: { auth?: boolean } = {}): Promise<T> {
    const token = opts.auth === false ? null : options.store.get();
    const headers = new Headers(init.headers);
    if (token) headers.set('authorization', `Bearer ${token}`);
    if (init.body && !(init.body instanceof FormData)) headers.set('content-type', 'application/json');
    const res = await fetchFn(`${base}${path}`, { ...init, headers });
    if (res.status === 204) return undefined as T;
    const body = (await res.json().catch(() => null)) as
      | { error?: { code?: string; message?: string } }
      | null;
    if (!res.ok) {
      const code = body?.error?.code ?? 'UNKNOWN';
      const message = body?.error?.message ?? 'Something went wrong. Try again.';
      // A dead admin session must not leave a stale token in the tab.
      // A rejected sign-in must not clear a session the caller already had:
      // only a 401 on a request that carried a token ends the session.
      if (res.status === 401 && token) options.store.set(null);
      throw new AdminApiError(code, res.status, message);
    }
    return body as T;
  }

  function slideError(error: unknown): never {
    if (error instanceof AdminApiError) throw new SlideAdminError(error.code, error.message);
    throw error;
  }

  const slides: SlideAdminApi = {
    async list() {
      try {
        return (await call<{ slides: AdminSlide[] }>('/admin/slides')).slides;
      } catch (error) {
        return slideError(error);
      }
    },
    async create(input: CreateSlideRequest) {
      try {
        return await call<AdminSlide>('/admin/slides', { method: 'POST', body: JSON.stringify(input) });
      } catch (error) {
        return slideError(error);
      }
    },
    async update(id: string, input: UpdateSlideRequest) {
      try {
        return await call<AdminSlide>(`/admin/slides/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        });
      } catch (error) {
        return slideError(error);
      }
    },
    async setActive(id: string, isActive: boolean) {
      try {
        return await call<AdminSlide>(`/admin/slides/${id}/active`, {
          method: 'PATCH',
          body: JSON.stringify({ isActive }),
        });
      } catch (error) {
        return slideError(error);
      }
    },
    async reorder(slideIds: string[]) {
      try {
        return (
          await call<{ slides: AdminSlide[] }>('/admin/slides/reorder', {
            method: 'POST',
            body: JSON.stringify({ slideIds }),
          })
        ).slides;
      } catch (error) {
        return slideError(error);
      }
    },
    async uploadImage(file: SlideImageFile) {
      try {
        const data = new FormData();
        data.set('image', new File([file.bytes], file.name, { type: file.type }));
        return await call<SlideImage>('/admin/slides/image', { method: 'POST', body: data });
      } catch (error) {
        return slideError(error);
      }
    },
  };

  function catalogError(error: unknown): never {
    if (error instanceof AdminApiError) throw new CatalogAdminError(error.code, error.message);
    throw error;
  }

  const catalog: CatalogAdminApi = {
    async list() {
      try {
        return await call<AdminCatalogExercisesResponse>('/admin/catalog/exercises');
      } catch (error) {
        return catalogError(error);
      }
    },
    async create(input: CreateCatalogExerciseRequest) {
      try {
        return await call<CatalogExercise>('/admin/catalog/exercises', {
          method: 'POST',
          body: JSON.stringify(input),
        });
      } catch (error) {
        return catalogError(error);
      }
    },
    async update(id: string, input: UpdateCatalogExerciseRequest) {
      try {
        return await call<CatalogExercise>(`/admin/catalog/exercises/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        });
      } catch (error) {
        return catalogError(error);
      }
    },
    async remove(id: string) {
      try {
        return await call<CatalogExercise>(`/admin/catalog/exercises/${id}`, { method: 'DELETE' });
      } catch (error) {
        return catalogError(error);
      }
    },
  };

  const audit: AuditAdminApi = {
    async list() {
      try {
        return await call<AdminAuditResponse>('/admin/audit');
      } catch (error) {
        if (error instanceof AdminApiError) throw new AuditAdminError(error.code, error.message, error.status);
        throw error;
      }
    },
  };

  function plansError(error: unknown): never {
    if (error instanceof AdminApiError) throw new PlansAdminError(error.code, error.message);
    throw error;
  }

  const plans: PlansAdminApi = {
    async list() {
      try {
        return await call<AdminPlansResponse>('/admin/plans');
      } catch (error) {
        return plansError(error);
      }
    },
    async create(input: CreatePlanRequest) {
      try {
        return await call<Plan>('/admin/plans', { method: 'POST', body: JSON.stringify(input) });
      } catch (error) {
        return plansError(error);
      }
    },
    async update(id: string, input: UpdatePlanRequest) {
      try {
        return await call<Plan>(`/admin/plans/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        });
      } catch (error) {
        return plansError(error);
      }
    },
    async remove(id: string) {
      try {
        return await call<Plan>(`/admin/plans/${id}`, { method: 'DELETE' });
      } catch (error) {
        return plansError(error);
      }
    },
  };

  function overridesError(error: unknown): never {
    if (error instanceof AdminApiError) throw new OverridesAdminError(error.code, error.message);
    throw error;
  }

  const overrides: OverridesAdminApi = {
    async list(userId?: string) {
      try {
        const query = userId ? `?userId=${encodeURIComponent(userId)}` : '';
        return await call<AdminOverridesResponse>(`/admin/overrides${query}`);
      } catch (error) {
        return overridesError(error);
      }
    },
    async create(input: CreateOverrideRequest) {
      try {
        return await call<EntitlementOverride>('/admin/overrides', {
          method: 'POST',
          body: JSON.stringify(input),
        });
      } catch (error) {
        return overridesError(error);
      }
    },
    async update(id: string, input: UpdateOverrideRequest) {
      try {
        return await call<EntitlementOverride>(`/admin/overrides/${id}`, {
          method: 'PATCH',
          body: JSON.stringify(input),
        });
      } catch (error) {
        return overridesError(error);
      }
    },
    async remove(id: string) {
      try {
        return await call<EntitlementOverride>(`/admin/overrides/${id}`, { method: 'DELETE' });
      } catch (error) {
        return overridesError(error);
      }
    },
    async preview(userId: string) {
      try {
        return await call<Entitlements>(`/admin/overrides/preview/${encodeURIComponent(userId)}`);
      } catch (error) {
        return overridesError(error);
      }
    },
  };

  return {
    async signIn(email, password) {
      // Sign-in never sends the current token and never clears it on failure:
      // a rejected sign-in must not end the session the tab already had.
      const result = await call<AdminSignInResponse>(
        '/admin/auth/sign-in',
        { method: 'POST', body: JSON.stringify({ email, password }) },
        { auth: false },
      );
      options.store.set(result.token);
      return result;
    },
    session() {
      return call<AdminSessionResponse>('/admin/auth/me');
    },
    async signOut() {
      try {
        await call<void>('/admin/auth/sign-out', { method: 'POST' });
      } finally {
        options.store.set(null);
      }
    },
    slides,
    catalog,
    audit,
    plans,
    overrides,
  };
}
