import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * The class merger the vendored components expect, copied from
 * react-native-reusables `lib/utils.ts` (upstream 7df9e76) unchanged.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
