import { createRoot } from 'react-dom/client';
import { createFakeSlideAdminApi } from './features/slides/fake-adapter';
import { SlidesScreen } from './features/slides/slides-screen';

/**
 * Platform admin shell. Onboarding slides only, for now; catalog, plans and
 * overrides are still stubs.
 *
 * The screen runs against the fake adapter: apps/platform-server has no admin
 * API and no admin auth boundary yet, so this screen is UNAUTHENTICATED in this
 * branch and nothing it does reaches a server. `SlideAdminApi` is the port the
 * real HTTP adapter implements when that server exists; the screen does not change.
 */
const api = createFakeSlideAdminApi([
  {
    id: 'a0d1c0f0-0000-4000-8000-00000000000a',
    title: 'Train anywhere',
    subtitle: 'Your plan travels with you',
    imageUrl: 'https://cdn.example.com/slides/a.png',
    imageMimeType: 'image/png',
    imageByteSize: 184_320,
    position: 0,
    isActive: true,
    createdAt: '2026-12-11T00:00:00.000Z',
    updatedAt: '2026-12-11T00:00:00.000Z',
    deletedAt: null,
  },
  {
    id: 'b0d1c0f0-0000-4000-8000-00000000000b',
    title: 'Track everything',
    subtitle: null,
    imageUrl: 'https://cdn.example.com/slides/b.png',
    imageMimeType: 'image/webp',
    imageByteSize: 96_000,
    position: 1,
    isActive: true,
    createdAt: '2026-12-11T00:00:00.000Z',
    updatedAt: '2026-12-11T00:00:00.000Z',
    deletedAt: null,
  },
  {
    id: 'c0d1c0f0-0000-4000-8000-00000000000c',
    title: 'Stay consistent',
    subtitle: 'Small steps, every day',
    imageUrl: 'https://cdn.example.com/slides/c.png',
    imageMimeType: 'image/jpeg',
    imageByteSize: 210_000,
    position: 2,
    isActive: false,
    createdAt: '2026-12-11T00:00:00.000Z',
    updatedAt: '2026-12-11T00:00:00.000Z',
    deletedAt: null,
  },
]);

export const sections = ['slides', 'catalog', 'plans', 'overrides'] as const;

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(<SlidesScreen api={api} />);
}
