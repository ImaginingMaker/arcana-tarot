import { describe, expect, it } from 'vitest';
import { SPREADS } from '../data/spreads';
import { computeSpreadFraming, revealInsets, slotExtent, spreadBounds } from './spreadFraming';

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

  it('按断点计算解读面板占位', () => {
    const desktop = revealInsets({ width: 1440, height: 900 });
    expect(desktop.right).toBeGreaterThanOrEqual(442);
    expect(desktop.left).toBeLessThan(desktop.right);

    const mobile = revealInsets({ width: 390, height: 844 });
    expect(mobile.bottom).toBeGreaterThan(150);
    expect(mobile.bottom).toBeLessThan(844 * 0.4);

    const tablet = revealInsets({ width: 820, height: 1000 });
    expect(tablet.bottom).toBeGreaterThan(400);
    expect(tablet.bottom).toBeLessThan(1000);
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
});
