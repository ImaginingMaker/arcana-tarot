import { describe, expect, it } from 'vitest';
import { GestureInterpreter, measureHand, type HandPoint } from './handGestures';

function makeHand(pose: 'open' | 'pinch' | 'fist' | 'thumb-up' = 'open'): HandPoint[] {
  const points = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
  points[0] = { x: 0.5, y: 0.75 };
  points[4] =
    pose === 'open'
      ? { x: 0.02, y: 0.12 }
      : pose === 'thumb-up'
        ? { x: 0.2, y: -0.15 }
        : { x: 0.35, y: pose === 'pinch' ? 0.13 : 0.55 };
  const mcps = [5, 9, 13, 17];
  for (let index = 0; index < 4; index += 1) {
    const x = 0.35 + index * 0.1;
    points[mcps[index]] = { x, y: 0.48 };
    points[6 + index * 4] = { x, y: 0.4 };
    points[8 + index * 4] = { x, y: pose === 'fist' || pose === 'thumb-up' ? 0.58 : 0.12 };
  }
  return points;
}

function shift(points: HandPoint[], dx: number): HandPoint[] {
  return points.map((point) => ({ ...point, x: point.x + dx }));
}

function arm(interpreter: GestureInterpreter, time = 0): void {
  interpreter.process(makeHand(), time);
  interpreter.process(makeHand(), time + 60);
}

describe('measureHand', () => {
  it('识别镜子坐标下的张手、捏合和握拳', () => {
    const open = measureHand(makeHand('open'));
    const pinch = measureHand(makeHand('pinch'));
    const fist = measureHand(makeHand('fist'));
    expect(open).toMatchObject({ open: true, fist: false, pinch: false, extendedFingers: 4 });
    expect(pinch).toMatchObject({ open: false, fist: false, pinch: true });
    expect(fist).toMatchObject({ open: false, fist: true, pinch: false, extendedFingers: 0 });
    expect(measureHand(makeHand('thumb-up'))).toMatchObject({ fist: false, extendedFingers: 0 });
    expect(makeHand()).toHaveLength(21);
  });
});

describe('GestureInterpreter', () => {
  it('捏合需要连续两帧，释放后才允许下一次捏合', () => {
    const interpreter = new GestureInterpreter();
    arm(interpreter);
    expect(interpreter.process(makeHand('pinch'), 200).event).toBeNull();
    expect(interpreter.process(makeHand('pinch'), 260).event).toBe('pinch');
    expect(interpreter.process(makeHand('pinch'), 320).event).toBeNull();
    // 仍保持捏合，即使冷却结束也不能重复确认。
    expect(interpreter.process(makeHand('pinch'), 1000).event).toBeNull();
    interpreter.process(makeHand(), 1060);
    interpreter.process(makeHand(), 1120);
    interpreter.process(makeHand('pinch'), 1180);
    expect(interpreter.process(makeHand('pinch'), 1240).event).toBe('pinch');
  });

  it('握拳需要连续三帧，张手后才能在抽牌场景继续', () => {
    const interpreter = new GestureInterpreter();
    arm(interpreter);
    expect(interpreter.process(makeHand('fist'), 200).event).toBeNull();
    expect(interpreter.process(makeHand('fist'), 260).event).toBeNull();
    expect(interpreter.process(makeHand('fist'), 320).event).toBe('grip');
    expect(interpreter.process(makeHand('fist'), 1000).event).toBeNull();
    interpreter.process(makeHand(), 1060);
    interpreter.process(makeHand(), 1120);
    interpreter.process(makeHand('fist'), 1180);
    interpreter.process(makeHand('fist'), 1240);
    expect(interpreter.process(makeHand('fist'), 1300).event).toBe('grip');
  });

  it('镜像向右挥动只触发一次，慢速移动不算挥动', () => {
    const interpreter = new GestureInterpreter();
    arm(interpreter);
    interpreter.process(makeHand(), 120);
    interpreter.process(shift(makeHand(), -0.08), 160);
    interpreter.process(shift(makeHand(), -0.16), 200);
    expect(interpreter.process(shift(makeHand(), -0.24), 240).event).toBe('swipe-right');
    expect(interpreter.process(shift(makeHand(), -0.4), 300).event).toBeNull();

    const slow = new GestureInterpreter();
    arm(slow);
    slow.process(makeHand(), 120);
    slow.process(shift(makeHand(), -0.24), 900);
    expect(slow.process(shift(makeHand(), -0.24), 960).event).toBeNull();
  });

  it('向左挥动方向一致，离场三帧后可重新武装但不会保留动作', () => {
    const interpreter = new GestureInterpreter();
    arm(interpreter);
    interpreter.process(makeHand(), 120);
    interpreter.process(shift(makeHand(), 0.08), 160);
    interpreter.process(shift(makeHand(), 0.16), 200);
    expect(interpreter.process(shift(makeHand(), 0.24), 240).event).toBe('swipe-left');
    expect(interpreter.process(shift(makeHand(), 0.4), 300).event).toBeNull();
    expect(interpreter.process(null, 360).pose).toBe('none');
    interpreter.process(null, 420);
    interpreter.process(null, 480);
    expect(interpreter.process(makeHand('pinch'), 900).event).toBeNull();
    expect(interpreter.process(makeHand('pinch'), 960).event).toBe('pinch');
  });

  it('reset 会跨场景锁住动作，要求重新释放', () => {
    const interpreter = new GestureInterpreter();
    arm(interpreter);
    interpreter.process(makeHand('pinch'), 200);
    expect(interpreter.process(makeHand('pinch'), 260).event).toBe('pinch');
    interpreter.reset();
    expect(interpreter.process(makeHand('pinch'), 1000).event).toBeNull();
    expect(interpreter.process(makeHand(), 1060).event).toBeNull();
    expect(interpreter.process(makeHand(), 1120).event).toBeNull();
    interpreter.process(makeHand('pinch'), 1180);
  });
});
