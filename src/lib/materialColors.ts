// One identity colour per material, for small swatches only (never text). Each is >= 3:1 against the page surface of its theme.
import type { MaterialKey } from './quote.ts';

export const MATERIAL_COLORS: Record<MaterialKey, { light: string; dark: string }> = {
  PLA: { light: '#0d9488', dark: '#2dd4bf' },
  PETG: { light: '#2563eb', dark: '#60a5fa' },
  ABS: { light: '#d9480f', dark: '#fb923c' },
  TPU: { light: '#c026d3', dark: '#e879f9' },
};
