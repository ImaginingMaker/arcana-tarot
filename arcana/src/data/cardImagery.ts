import rawImagery from './cardImagery.zh.json';

export const CARD_IMAGERY = rawImagery as Record<string, string>;

export function getCardImagery(meaningKey: string | null): string | null {
  if (!meaningKey) return null;
  return CARD_IMAGERY[meaningKey] ?? null;
}
