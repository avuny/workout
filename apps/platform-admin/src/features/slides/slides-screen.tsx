import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ONBOARDING_IMAGE_MAX_BYTES,
  ONBOARDING_IMAGE_MIME_TYPES,
  ONBOARDING_MAX_SLIDES,
  type AdminSlide,
} from '@avuny/workout-contracts';
import type { SlideAdminApi, SlideImageFile } from './api';
import type { SlidesController } from './use-slides';
import { useSlides } from './use-slides';

const acceptList = ONBOARDING_IMAGE_MIME_TYPES.join(',');
const maxMegabytes = Math.round(ONBOARDING_IMAGE_MAX_BYTES / (1024 * 1024));

/** A 70-byte image is 70 B, not "0 KB": rounding to whole kilobytes lost it. */
function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kilobytes = bytes / 1024;
  return kilobytes < 1024 ? `${Math.round(kilobytes)} KB` : `${(kilobytes / 1024).toFixed(1)} MB`;
}

async function readFile(input: HTMLInputElement): Promise<SlideImageFile | null> {
  const file = input.files?.[0];
  if (!file) return null;
  return { name: file.name, type: file.type, size: file.size, bytes: await file.arrayBuffer() };
}

function SlideRow({
  slide,
  index,
  total,
  slides,
}: {
  slide: AdminSlide;
  index: number;
  total: number;
  slides: SlidesController;
}) {
  const [title, setTitle] = useState(slide.title);
  const [subtitle, setSubtitle] = useState(slide.subtitle ?? '');
  const dirty = title !== slide.title || (subtitle.trim() === '' ? null : subtitle) !== slide.subtitle;

  return (
    <li style={{ marginBottom: 12 }}>
      <div style={{ fontSize: 12, color: '#555' }}>
        Slide {slide.position + 1} · {slide.imageMimeType} ·{' '}
        {formatBytes(slide.imageByteSize)} · {slide.isActive ? 'active' : 'inactive'}
      </div>
      <label style={{ display: 'block' }}>
        Title
        <input
          maxLength={80}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          style={{ display: 'block', width: '100%' }}
        />
      </label>
      <label style={{ display: 'block' }}>
        Subtitle
        <input
          maxLength={160}
          value={subtitle}
          onChange={(event) => setSubtitle(event.target.value)}
          style={{ display: 'block', width: '100%' }}
        />
      </label>
      <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
        <button
          type="button"
          disabled={slides.busy || !dirty || title.trim() === ''}
          onClick={() =>
            void slides.update(slide.id, { title, subtitle: subtitle.trim() === '' ? null : subtitle })
          }
        >
          Save
        </button>
        <button type="button" disabled={slides.busy || index === 0} onClick={() => void slides.move(slide.id, 'up')}>
          Move up
        </button>
        <button
          type="button"
          disabled={slides.busy || index === total - 1}
          onClick={() => void slides.move(slide.id, 'down')}
        >
          Move down
        </button>
        <button type="button" disabled={slides.busy} onClick={() => void slides.setActive(slide.id, !slide.isActive)}>
          {slide.isActive ? 'Deactivate' : 'Activate'}
        </button>
      </div>
    </li>
  );
}

/**
 * Onboarding slides admin screen (Slice 2, #10): create, edit, reorder and
 * activate/deactivate, with image type and size checked before anything is sent.
 * Takes the API as a prop so it runs against the fake adapter now and the real
 * platform-server client later, with no change here.
 */
export function SlidesScreen({ api }: { api: SlideAdminApi }) {
  const slides = useSlides(api);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [file, setFile] = useState<SlideImageFile | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  async function onCreate(event: FormEvent) {
    event.preventDefault();
    if (!file) return;
    await slides.create({ title, subtitle: subtitle.trim() === '' ? null : subtitle }, file);
    setTitle('');
    setSubtitle('');
    setFile(null);
    // Clearing the state alone left the chosen filename on screen next to a
    // disabled button: the file input keeps its own value until it is reset.
    if (fileInput.current) fileInput.current.value = '';
  }

  async function onPickFile(event: ChangeEvent<HTMLInputElement>) {
    setFile(await readFile(event.target));
  }

  return (
    <section>
      <h2>Onboarding slides</h2>
      <p>
        {slides.slides.length} of {ONBOARDING_MAX_SLIDES} slides. Images: PNG, JPEG or WebP, up to{' '}
        {maxMegabytes} MB. Deactivating a slide keeps it here and removes it from the app.
      </p>

      {slides.error ? (
        <p role="alert" style={{ color: '#b00020' }}>
          {slides.error}
        </p>
      ) : null}
      {slides.loading ? <p>Loading slides…</p> : null}

      <ol style={{ paddingLeft: 18 }}>
        {slides.slides.map((slide, index) => (
          <SlideRow key={slide.id} slide={slide} index={index} total={slides.slides.length} slides={slides} />
        ))}
      </ol>

      <form onSubmit={(event) => void onCreate(event)} style={{ marginTop: 24 }}>
        <h3>New slide</h3>
        <label style={{ display: 'block' }}>
          Title
          <input
            required
            maxLength={80}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Train anywhere"
            style={{ display: 'block', width: '100%' }}
          />
        </label>
        <label style={{ display: 'block', marginTop: 8 }}>
          Subtitle (optional)
          <input
            maxLength={160}
            value={subtitle}
            onChange={(event) => setSubtitle(event.target.value)}
            placeholder="Your plan travels with you"
            style={{ display: 'block', width: '100%' }}
          />
        </label>
        <label style={{ display: 'block', marginTop: 8 }}>
          Image
          <input
            ref={fileInput}
            accept={acceptList}
            type="file"
            onChange={(event) => void onPickFile(event)}
          />
        </label>
        <button type="submit" disabled={slides.busy || !file || title.trim() === ''} style={{ marginTop: 8 }}>
          {slides.busy ? 'Saving…' : 'Add slide'}
        </button>
      </form>
    </section>
  );
}
