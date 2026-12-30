import { CARD_HEIGHT } from '../config';
import type { SpreadId, SpreadSlot } from '../data/spreads';
import { clamp } from '../lib/math';

/** 牌面宽高比（1086×1862 原始扫描），与 CardMesh 读取的纹理比例基本一致。 */
const CARD_ASPECT = 1086 / 1862;

/** 与 `.reveal` 样式保持一致的桌面面板断点、宽度、右内边距与间距。 */
const REVEAL_DESKTOP_BREAKPOINT = 1024;
const REVEAL_PANEL_WIDTH = 442;
const REVEAL_SIDE_PADDING_MIN = 22;
const REVEAL_SIDE_PADDING_MAX = 46;
const REVEAL_PANEL_GAP = 16;

/**
 * 移动端折叠抽屉高度由内容决定（切换条、标题、底部按钮与内边距，实测约 193px），
 * 加上 `.reveal` 底部内边距 12px 与牌位标签下方预留 24px。
 */
const MOBILE_SHEET_BOTTOM_INSET = 230;
const CARD_NAMES_MIN_AVAILABLE_HEIGHT = 100;

export const REVEAL_CARD_NAME_MARGIN = 1.38;
export const DESKTOP_REVEAL_MIN_DISTANCE = 7.8;

export function showsRevealCardNames(viewport: SpreadViewport, spreadId: SpreadId): boolean {
  if (spreadId === 'celtic') return false;
  const { top, bottom } = revealInsets(viewport, true);
  return viewport.height - top - bottom >= CARD_NAMES_MIN_AVAILABLE_HEIGHT;
}

export interface SpreadViewport {
  width: number;
  height: number;
}

export interface ViewportInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface SpreadFraming {
  lookX: number;
  lookY: number;
  cameraZ: number;
  distance: number;
}

export interface SlotExtent {
  halfWidth: number;
  halfHeight: number;
}

/** 单张槽位牌面的轴对齐包围盒半宽高（考虑槽位缩放与 Z 轴旋转）。 */
export function slotExtent(slot: SpreadSlot): SlotExtent {
  const scale = slot.scale ?? 1;
  const halfWidth = (CARD_HEIGHT * CARD_ASPECT * scale) / 2;
  const halfHeight = (CARD_HEIGHT * scale) / 2;
  const rz = slot.rotation?.[2] ?? 0;
  const cos = Math.abs(Math.cos(rz));
  const sin = Math.abs(Math.sin(rz));
  return {
    halfWidth: cos * halfWidth + sin * halfHeight,
    halfHeight: sin * halfWidth + cos * halfHeight,
  };
}

/** 牌阵所有槽位在牌面平面上的包围盒与平均深度。 */
export function spreadBounds(slots: SpreadSlot[]) {
  if (!slots.length) return { centerX: 0, centerY: 0.2, centerZ: 1.2, width: 0, height: 0 };
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let sumZ = 0;
  for (const slot of slots) {
    const { halfWidth, halfHeight } = slotExtent(slot);
    const [x, y, z] = slot.position;
    minX = Math.min(minX, x - halfWidth);
    maxX = Math.max(maxX, x + halfWidth);
    minY = Math.min(minY, y - halfHeight);
    maxY = Math.max(maxY, y + halfHeight);
    sumZ += z;
  }
  return {
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
    centerZ: sumZ / slots.length,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/**
 * 解读阶段放大牌阵时，为 UI 面板留出的可视区域：
 * - 桌面（>1024px，与 `.reveal` 的 CSS 断点一致）：右侧 442px 解读面板、右内边距与间距；
 * - 移动端（≤720px）：底部折叠抽屉（内容高度固定，另留牌位标签空间）；
 * - 平板（721–1024px）：底部解读面板（max-height: 58vh）。
 */
export function revealInsets(viewport: SpreadViewport, showCardNames = false): ViewportInsets {
  const { width, height } = viewport;
  if (width > REVEAL_DESKTOP_BREAKPOINT) {
    const sidePadding = clamp(width * 0.03, REVEAL_SIDE_PADDING_MIN, REVEAL_SIDE_PADDING_MAX);
    return {
      top: 92,
      right: REVEAL_PANEL_WIDTH + sidePadding + REVEAL_PANEL_GAP,
      bottom: 56,
      left: 28,
    };
  }
  if (width <= 720) {
    return {
      // 矮横屏下收紧顶部留白，把更多空间让给牌阵。
      top: Math.min(96, Math.max(72, height * 0.2)),
      right: 12,
      bottom: MOBILE_SHEET_BOTTOM_INSET,
      left: 12,
    };
  }
  const labelSpace = showCardNames ? 32 : 0;
  return { top: 84, right: 24, bottom: Math.min(height * 0.58 + 12, height * 0.7) + labelSpace, left: 24 };
}

export interface SpreadFramingOptions {
  slots: SpreadSlot[];
  viewport: SpreadViewport;
  insets: ViewportInsets;
  fovDeg: number;
  /** 包围盒外扩比例，给牌阵留出呼吸空间与牌位标签位置。 */
  margin?: number;
  minDistance?: number;
  maxDistance?: number;
}

/**
 * 按槽位包围盒与可用视口反推镜头位置：镜头沿 Z 轴正对牌阵，
 * 通过垂直/水平视场角分别计算所需距离并取较大值，保证整副牌阵完整落入可用区域。
 */
export function computeSpreadFraming({
  slots,
  viewport,
  insets,
  fovDeg,
  margin = 1.22,
  minDistance = 2.4,
  maxDistance = 80,
}: SpreadFramingOptions): SpreadFraming {
  const bounds = spreadBounds(slots);
  const width = Math.max(1, viewport.width);
  const height = Math.max(1, viewport.height);
  // 矮视口下可用区域可能很小，保留最小 24px 避免除零，同时不再把区域撑大到侵入面板。
  const availWidth = Math.max(24, width - insets.left - insets.right);
  const availHeight = Math.max(24, height - insets.top - insets.bottom);
  const aspect = width / height;
  const tanV = Math.tan((fovDeg * Math.PI) / 360);
  const fitHeight = (bounds.height * margin * height) / (2 * tanV * availHeight);
  const fitWidth = (bounds.width * margin * width) / (2 * tanV * aspect * availWidth);
  const distance = clamp(Math.max(fitHeight, fitWidth), minDistance, maxDistance);
  const halfHeight = distance * tanV;
  const halfWidth = halfHeight * aspect;
  const targetScreenX = insets.left + availWidth / 2;
  const targetScreenY = insets.top + availHeight / 2;
  const ndcX = (targetScreenX / width) * 2 - 1;
  const ndcY = 1 - (targetScreenY / height) * 2;
  return {
    lookX: bounds.centerX - ndcX * halfWidth,
    lookY: bounds.centerY - ndcY * halfHeight,
    cameraZ: bounds.centerZ + distance,
    distance,
  };
}
