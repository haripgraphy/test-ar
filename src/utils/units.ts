import type { DimensionUnit, ProductDimensions } from '../types/product';

const TO_METRES: Record<DimensionUnit, number> = {
  mm: 0.001,
  cm: 0.01,
  m: 1,
};

export function toMetres(value: number, unit: DimensionUnit): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Number((value * TO_METRES[unit]).toFixed(6));
}

export function fromMetres(metres: number, unit: DimensionUnit): number {
  if (!Number.isFinite(metres) || metres < 0) return 0;
  const converted = metres / TO_METRES[unit];
  if (unit === 'mm') return Number(converted.toFixed(1));
  if (unit === 'cm') return Number(converted.toFixed(2));
  return Number(converted.toFixed(3));
}

export function formatDimensionValue(metres: number, unit: DimensionUnit): string {
  const val = fromMetres(metres, unit);
  return `${val} ${unit}`;
}

export function formatDimensionsSummary(dims: ProductDimensions, unit: DimensionUnit = 'cm'): string {
  const h = fromMetres(dims.height, unit);
  const w = fromMetres(dims.width, unit);
  const d = fromMetres(dims.depth, unit);
  return `${h} × ${w} × ${d} ${unit}`;
}

export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDateShort(isoString: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}
