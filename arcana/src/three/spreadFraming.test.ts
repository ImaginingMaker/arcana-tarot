import { describe, expect, it } from 'vitest';
import { SPREADS } from '../data/spreads';
import type { SpreadFraming, SpreadViewport } from './spreadFraming';
import {
  computeSpreadFraming,
  REVEAL_CARD_NAME_MARGIN,
  revealInsets,
  showsRevealCardNames,
  slotExtent,
  spreadBounds,
} from './spreadFraming';

const FOV_DEG = 40;

/** 按镜头参数把牌面平面上的世界坐标投到屏幕 CSS 像素。 */
function projectScreen(x: number, y: number, framing: SpreadFraming, viewport: SpreadViewport) {
  const tanV = Math.tan((FOV_DEG * Math.PI) / 360);
  const aspect = viewport.width / viewport.height;
  const halfHeight = framing.distance * tanV;
  const halfWidth = halfHeight * aspect;
  const ndcX = (x - framing.lookX) / halfWidth;
  const ndcY = (y - framing.lookY) / halfHeight;
  return {
    x: (ndcX * 0.5 + 0.5) * viewport.width,
    y: (0.5 - ndcY * 0.5) * viewport.height,
  };
}

describe('spreadFraming', () => {
  it('旋转槽位的轴对齐包围盒会交换半宽高', () => {
    const upright = slotExtent({ label: '', hint: '', position: [0, 0, 0], scale: 0.58 });
    const rotated = slotExtent({
      label: '',
      hint: '',
      position: [0, 0, 0],
      rotation: [0, 0, Math.PI / 2],
      scale: 0.58,
    });
    expect(rotated.halfWidth).toBeCloseTo(upright.halfHeight, 5);
    expect(rotated.halfHeight).toBeCloseTo(upright.halfWidth, 5);
  });

  it('三种牌阵都能算出覆盖槽位的包围盒', () => {
    for (const spread of Object.values(SPREADS)) {
      const bounds = spreadBounds(spread.slots);
      expect(bounds.width).toBeGreaterThan(0);
      expect(bounds.height).toBeGreaterThan(0);
      const minX = Math.min(...spread.slots.map((slot) => slot.position[0]));
      const maxX = Math.max(...spread.slots.map((slot) => slot.position[0]));
      expect(bounds.centerX).toBeGreaterThanOrEqual(minX);
      expect(bounds.centerX).toBeLessThanOrEqual(maxX);
    }
  });

  it('按 CSS 断点与实际面板尺寸计算占位', () => {
    const desktop = revealInsets({ width: 1440, height: 900 });
    // 442 面板 + 43.2 右内边距 + 16 间距。
    expect(desktop.right).toBeCloseTo(501.2, 5);
    expect(desktop.left).toBeLessThan(desktop.right);

    // 1024px 仍是底部面板，1025px 起切回右侧面板。
    const tabletEdge = revealInsets({ width: 1024, height: 800 });
    expect(tabletEdge.right).toBe(24);
    expect(tabletEdge.bottom).toBeCloseTo(800 * 0.58 + 12, 5);

    const desktopEdge = revealInsets({ width: 1025, height: 800 });
    expect(desktopEdge.right).toBeCloseTo(442 + 30.75 + 16, 5);

    const mobile = revealInsets({ width: 390, height: 844 });
    expect(mobile.bottom).toBe(230);
    expect(mobile.top).toBe(96);

    const shortLandscape = revealInsets({ width: 667, height: 375 });
    expect(shortLandscape.bottom).toBe(230);
    expect(shortLandscape.top).toBe(75);

    const tablet = revealInsets({ width: 820, height: 1000 });
    expect(tablet.bottom).toBeGreaterThan(400);
    expect(tablet.bottom).toBeLessThan(1000);
  });

  it('1025–1099px 宽度下放大牌阵保持在右侧解读面板左侧', () => {
    const spread = SPREADS.celtic;
    const bounds = spreadBounds(spread.slots);
    for (const width of [1025, 1050, 1099]) {
      const viewport = { width, height: 800 };
      const insets = revealInsets(viewport);
      const framing = computeSpreadFraming({ slots: spread.slots, viewport, insets, fovDeg: FOV_DEG });
      const sidePadding = Math.min(46, Math.max(22, width * 0.03));
      const panelLeft = width - sidePadding - 442;
      const rightEdge = projectScreen(bounds.centerX + bounds.width / 2, bounds.centerY, framing, viewport).x;
      expect(rightEdge).toBeLessThan(panelLeft - 8);
    }
  });

  it('移动端短横屏为折叠抽屉与牌位标签留出空间', () => {
    const spread = SPREADS.celtic;
    const bounds = spreadBounds(spread.slots);
    for (const viewport of [
      { width: 667, height: 375 },
      { width: 568, height: 320 },
    ]) {
      const insets = revealInsets(viewport);
      expect(insets.bottom).toBeGreaterThanOrEqual(230);
      const framing = computeSpreadFraming({ slots: spread.slots, viewport, insets, fovDeg: FOV_DEG });
      const bottomEdge = projectScreen(bounds.centerX, bounds.centerY - bounds.height / 2, framing, viewport).y;
      // 折叠抽屉实测约 193px + .reveal 底部内边距 12px。
      const panelTop = viewport.height - 12 - 193;
      expect(bottomEdge + 14).toBeLessThan(panelTop);
    }
  });

  it('放大镜头让牌阵完整落入可用区域并居中', () => {
    const spread = SPREADS.celtic;
    const viewport = { width: 1440, height: 900 };
    const insets = revealInsets(viewport);
    const fovDeg = 40;
    const margin = 1.22;
    const framing = computeSpreadFraming({ slots: spread.slots, viewport, insets, fovDeg, margin });
    const bounds = spreadBounds(spread.slots);
    const tanV = Math.tan((fovDeg * Math.PI) / 360);
    const aspect = viewport.width / viewport.height;
    const visibleHeight = 2 * framing.distance * tanV;
    const visibleWidth = visibleHeight * aspect;
    const availWidth = viewport.width - insets.left - insets.right;
    const availHeight = viewport.height - insets.top - insets.bottom;

    expect(bounds.height * margin).toBeLessThanOrEqual((visibleHeight * availHeight) / viewport.height + 1e-6);
    expect(bounds.width * margin).toBeLessThanOrEqual((visibleWidth * availWidth) / viewport.width + 1e-6);

    const ndcX = (bounds.centerX - framing.lookX) / (visibleWidth / 2);
    const ndcY = (bounds.centerY - framing.lookY) / (visibleHeight / 2);
    const screenX = (ndcX * 0.5 + 0.5) * viewport.width;
    const screenY = (0.5 - ndcY * 0.5) * viewport.height;
    expect(screenX).toBeCloseTo(insets.left + availWidth / 2, 3);
    expect(screenY).toBeCloseTo(insets.top + availHeight / 2, 3);
    expect(framing.cameraZ).toBeCloseTo(bounds.centerZ + framing.distance, 5);
  });

  it('桌面端放大后的镜头比默认机位更近', () => {
    const viewport = { width: 1440, height: 900 };
    const framing = computeSpreadFraming({
      slots: SPREADS.three.slots,
      viewport,
      insets: revealInsets(viewport),
      fovDeg: 40,
    });
    expect(framing.distance).toBeLessThan(9.4);
  });

  it('移动端窄屏放大后仍把整副牌阵框入可用宽度', () => {
    const viewport = { width: 390, height: 844 };
    const insets = revealInsets(viewport);
    const framing = computeSpreadFraming({
      slots: SPREADS.three.slots,
      viewport,
      insets,
      fovDeg: 40,
    });
    const bounds = spreadBounds(SPREADS.three.slots);
    const tanV = Math.tan((40 * Math.PI) / 360);
    const visibleWidth = 2 * framing.distance * tanV * (viewport.width / viewport.height);
    expect(bounds.width * 1.22).toBeLessThanOrEqual(
      (visibleWidth * (viewport.width - insets.left - insets.right)) / viewport.width + 1e-6,
    );
  });

  it('320px 窄屏默认取景为三张牌各留出独立的牌名空间', () => {
    const viewport = { width: 320, height: 568 };
    expect(showsRevealCardNames(viewport, 'three')).toBe(true);
    const slots = SPREADS.three.slots;
    const insets = revealInsets(viewport);
    const framing = computeSpreadFraming({
      slots,
      viewport,
      insets,
      fovDeg: FOV_DEG,
      margin: REVEAL_CARD_NAME_MARGIN,
    });
    // 「大阿卡纳 00」等较长牌名约 78px 宽，标签连同下方位移约占 27px。
    const labelWidth = 78;
    const labelHeight = 27;
    const anchors = slots.map((slot) =>
      projectScreen(slot.position[0], slot.position[1] - slotExtent(slot).halfHeight, framing, viewport),
    );
    for (const [index, anchor] of anchors.entries()) {
      expect(anchor.x - labelWidth / 2).toBeGreaterThan(0);
      expect(anchor.x + labelWidth / 2).toBeLessThan(viewport.width);
      expect(anchor.y + labelHeight).toBeLessThan(viewport.height - insets.bottom);
      if (index > 0) expect(anchor.x - anchors[index - 1].x).toBeGreaterThan(labelWidth);
    }
  });

  it('矮横屏没有足够空间时沿用普通解读取景', () => {
    const viewport = { width: 640, height: 320 };
    expect(showsRevealCardNames(viewport, 'single')).toBe(false);
    expect(showsRevealCardNames(viewport, 'three')).toBe(false);
  });

  it('平板普通解读为牌名留出底部空间', () => {
    const viewport = { width: 1024, height: 768 };
    const slots = SPREADS.three.slots;
    const panelTop = viewport.height - revealInsets(viewport).bottom;
    expect(showsRevealCardNames(viewport, 'three')).toBe(true);
    const framing = computeSpreadFraming({
      slots,
      viewport,
      insets: revealInsets(viewport, true),
      fovDeg: FOV_DEG,
      margin: REVEAL_CARD_NAME_MARGIN,
    });
    for (const slot of slots) {
      const anchor = projectScreen(slot.position[0], slot.position[1] - slotExtent(slot).halfHeight, framing, viewport);
      expect(anchor.y + 40).toBeLessThan(panelTop);
    }
  });
});
