import type {
  AdminSlide,
  CreateSlideRequest,
  SlideImage,
  UpdateSlideRequest,
} from '@avuny/workout-contracts';

/** A picked image file, read once so the adapter decides what to do with the bytes. */
export interface SlideImageFile {
  name: string;
  type: string;
  size: number;
  bytes: ArrayBuffer;
}

/**
 * Everything the onboarding slides admin screens need, and nothing about how it
 * is reached. The HTTP adapter against apps/platform-server implements this same
 * interface; the fake adapter below is what the screens are built and tested
 * against until that server has an admin auth boundary.
 */
export interface SlideAdminApi {
  list(): Promise<AdminSlide[]>;
  create(input: CreateSlideRequest): Promise<AdminSlide>;
  update(id: string, input: UpdateSlideRequest): Promise<AdminSlide>;
  setActive(id: string, isActive: boolean): Promise<AdminSlide>;
  reorder(slideIds: string[]): Promise<AdminSlide[]>;
  uploadImage(file: SlideImageFile): Promise<SlideImage>;
}

/** Error carrying a contracts error code plus a message already fit to show. */
export class SlideAdminError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
