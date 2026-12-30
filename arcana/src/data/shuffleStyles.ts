export const SHUFFLE_STYLE_IDS = ['astrolabe', 'cascade', 'vortex', 'overhand'] as const;

export type ShuffleStyleId = (typeof SHUFFLE_STYLE_IDS)[number];

export interface ShuffleStyleDefinition {
  id: ShuffleStyleId;
  name: string;
  nameEn: string;
  tagline: string;
}

export const DEFAULT_SHUFFLE_STYLE: ShuffleStyleId = 'astrolabe';

export const SHUFFLE_STYLES: readonly ShuffleStyleDefinition[] = [
  { id: 'astrolabe', name: '星盘双环', nameEn: 'Astrolabe', tagline: '双环反向流转，万牌归入星盘' },
  { id: 'cascade', name: '双流瀑布', nameEn: 'Cascade', tagline: '两列牌如瀑交错，层层合拢' },
  { id: 'vortex', name: '银河旋涡', nameEn: 'Vortex', tagline: '螺旋卷入中心，再收束成叠' },
  { id: 'overhand', name: '古典展扇', nameEn: 'Fan Sweep', tagline: '长扇横扫而过，逐张翻收成牌' },
];

export function isShuffleStyleId(value: unknown): value is ShuffleStyleId {
  return typeof value === 'string' && (SHUFFLE_STYLE_IDS as readonly string[]).includes(value);
}

export function getShuffleStyle(id: ShuffleStyleId): ShuffleStyleDefinition {
  return SHUFFLE_STYLES.find((style) => style.id === id) ?? SHUFFLE_STYLES[0];
}
