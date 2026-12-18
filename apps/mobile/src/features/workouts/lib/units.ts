import type { WeightUnit } from '../types';

/** Exact international pound definition, in kilograms. */
export const KG_PER_LB = 0.45359237;

export function kgToLb(weightKg: number): number {
  return weightKg / KG_PER_LB;
}

export function lbToKg(weightLb: number): number {
  return weightLb * KG_PER_LB;
}

/** Weight in the display unit. Storage stays kg; this is display only. */
export function displayWeight(weightKg: number, unit: WeightUnit): number {
  return unit === 'lb' ? kgToLb(weightKg) : weightKg;
}

function trimNumber(value: number, maxDecimals: number): string {
  const rounded = Number(value.toFixed(maxDecimals));
  return String(rounded);
}

export function formatWeight(
  weightKg: number | null,
  unit: WeightUnit,
  labels: { weightKg: string; weightLb: string },
): string {
  if (weightKg === null) return '';
  const label = unit === 'lb' ? labels.weightLb : labels.weightKg;
  return `${trimNumber(displayWeight(weightKg, unit), 1)} ${label}`;
}

/**
 * Parses a weight input typed in the display unit into stored kg.
 * Empty input clears the value; unparseable or negative input is
 * reported as invalid instead of being silently stored.
 */
export function parseWeightInput(
  input: string,
  unit: WeightUnit,
): { ok: true; weightKg: number | null } | { ok: false } {
  const trimmed = input.trim();
  if (trimmed === '') return { ok: true, weightKg: null };
  const value = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(value) || value < 0) return { ok: false };
  return { ok: true, weightKg: unit === 'lb' ? lbToKg(value) : value };
}

export function formatDistance(
  distanceMeters: number | null,
  labels: {
    kilometres: (value: string) => string;
    metres: (value: string) => string;
  },
): string {
  if (distanceMeters === null) return '';
  if (distanceMeters >= 1000)
    return labels.kilometres(trimNumber(distanceMeters / 1000, 2));
  return labels.metres(trimNumber(distanceMeters, 0));
}

/** `m:ss` under an hour, `h:mm:ss` from an hour up. */
export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  const mm = hours > 0 ? String(minutes).padStart(2, '0') : String(minutes);
  const ss = String(rest).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}
