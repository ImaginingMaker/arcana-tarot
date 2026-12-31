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

function shift(points: HandPoint[], dx: number, dy = 0): HandPoint[] {
  return points.map((point) => ({ ...point, x: point.x + dx, y: point.y + dy }));
}

function makeNearPinch(): HandPoint[] {
  const points = makeHand('pinch');
  const palmLength = Math.hypot(points[9].x - points[0].x, points[9].y - points[0].y);
  points[4] = { x: points[8].x, y: points[8].y + palmLength * 0.38 };
  return points;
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
  it('捏合需要连续三帧，明显松开后才允许下一次捏合', () => {
    const interpreter = new GestureInterpreter();
    arm(interpreter);
    expect(interpreter.process(makeHand('pinch'), 200).event).toBeNull();
    expect(interpreter.process(makeHand('pinch'), 300).event).toBeNull();
    expect(interpreter.process(makeHand('pinch'), 400).event).toBe('pinch');
    // 仍保持捏合，即使冷却结束也不能重复确认。
    expect(interpreter.process(makeHand('pinch'), 1100).event).toBeNull();
    for (let time = 1200; time <= 1600; time += 100) {
      expect(interpreter.process(makeNearPinch(), time).event).toBeNull();
    }
    for (let time = 1700; time <= 1900; time += 100) {
      expect(interpreter.process(makeHand('pinch'), time).event).toBeNull();
    }
    arm(interpreter, 2000);
    expect(interpreter.process(makeHand('pinch'), 2200).event).toBeNull();
    expect(interpreter.process(makeHand('pinch'), 2300).event).toBeNull();
    expect(interpreter.process(makeHand('pinch'), 2400).event).toBe('pinch');
  });

  it('指尖只是靠近或短暂闭合时不触发捏合', () => {
    const interpreter = new GestureInterpreter();
    arm(interpreter);
    for (let time = 200; time <= 400; time += 100) {
      expect(interpreter.process(makeNearPinch(), time)).toEqual({ event: null, pose: 'tracking' });
    }
    expect(interpreter.process(makeHand('pinch'), 500).event).toBeNull();
    expect(interpreter.process(makeHand('pinch'), 600).event).toBeNull();
    expect(interpreter.process(makeNearPinch(), 700).event).toBeNull();
    expect(interpreter.process(makeHand('pinch'), 800).event).toBeNull();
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
    expect(interpreter.process(shift(makeHand(), -0.24), 240).event).toBeNull();
    expect(interpreter.process(shift(makeHand(), -0.4), 300).event).toBeNull();
    expect(interpreter.process(shift(makeHand(), -0.4), 320).event).toBe('swipe-right');
    expect(interpreter.process(shift(makeHand(), -0.45), 400).event).toBeNull();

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
    expect(interpreter.process(shift(makeHand(), 0.24), 240).event).toBeNull();
    expect(interpreter.process(shift(makeHand(), 0.4), 300).event).toBeNull();
    expect(interpreter.process(shift(makeHand(), 0.4), 320).event).toBe('swipe-left');
    expect(interpreter.process(null, 400).pose).toBe('none');
    interpreter.process(null, 480);
    interpreter.process(null, 560);
    expect(interpreter.process(makeHand('pinch'), 960).event).toBeNull();
    expect(interpreter.process(makeHand('pinch'), 1060).event).toBeNull();
    expect(interpreter.process(makeHand('pinch'), 1160).event).toBe('pinch');
  });

  it('从最近的横移起点测速，停顿后快速挥动仍可确认', () => {
    const interpreter = new GestureInterpreter();
    arm(interpreter);
    for (let time = 100; time <= 700; time += 100) {
      expect(interpreter.process(makeHand(), time).event).toBeNull();
    }
    expect(interpreter.process(shift(makeHand(), 0.1), 800).event).toBeNull();
    expect(interpreter.process(shift(makeHand(), 0.2), 900).event).toBeNull();
    expect(interpreter.process(shift(makeHand(), 0.2), 1000).event).toBe('swipe-left');
  });

  it('确认前立即回摆会取消候选挥动', () => {
    const interpreter = new GestureInterpreter();
    arm(interpreter);
    interpreter.process(makeHand(), 120);
    interpreter.process(shift(makeHand(), 0.1), 220);
    expect(interpreter.process(shift(makeHand(), 0.2), 320).event).toBeNull();
    expect(interpreter.process(shift(makeHand(), 0.1), 420).event).toBeNull();
    expect(interpreter.process(shift(makeHand(), 0.1), 520).event).toBeNull();
  });

  it('待确认的挥动可以跨过一帧丢帧，两帧丢失时取消', () => {
    function prepareSwipe() {
      const interpreter = new GestureInterpreter();
      arm(interpreter);
      interpreter.process(makeHand(), 120);
      interpreter.process(shift(makeHand(), 0.1), 220);
      expect(interpreter.process(shift(makeHand(), 0.2), 320).event).toBeNull();
      expect(interpreter.process(null, 420).event).toBeNull();
      return interpreter;
    }

    const recovered = prepareSwipe();
    expect(recovered.process(shift(makeHand(), 0.2), 520).event).toBe('swipe-left');

    const lost = prepareSwipe();
    expect(lost.process(null, 520).event).toBeNull();
    expect(lost.process(shift(makeHand(), 0.2), 620).event).toBeNull();
  });

  it.each([
    { label: '丢失关键点', frame: null, pose: 'none' },
    { label: '普通跟踪姿态', frame: makeHand('thumb-up'), pose: 'tracking' },
  ])('跨过一帧$label，重新张掌时触发', ({ frame, pose }) => {
    const interpreter = new GestureInterpreter();
    arm(interpreter);
    interpreter.process(makeHand(), 120);
    interpreter.process(shift(makeHand(), -0.08), 220);
    expect(interpreter.process(frame, 320)).toEqual({ event: null, pose });
    expect(interpreter.process(shift(makeHand(), -0.24), 420).event).toBeNull();
    expect(interpreter.process(shift(makeHand(), -0.24), 520).event).toBe('swipe-right');
  });

  it.each([
    { label: '连续两帧跟踪中断', gaps: [null, makeHand('thumb-up')], resumeAt: 460 },
    { label: '跟踪间隔过长', gaps: [null], resumeAt: 540 },
    { label: '捏合', gaps: [makeHand('pinch')], resumeAt: 420 },
    { label: '握拳', gaps: [makeHand('fist')], resumeAt: 420 },
  ])('$label：切断挥动轨迹', ({ gaps, resumeAt }) => {
    const interpreter = new GestureInterpreter();
    arm(interpreter);
    interpreter.process(makeHand(), 120);
    interpreter.process(shift(makeHand(), 0.08), 220);
    gaps.forEach((frame, index) => {
      expect(interpreter.process(frame, 300 + 80 * index).event).toBeNull();
    });
    expect(interpreter.process(shift(makeHand(), 0.24), resumeAt).event).toBeNull();
    expect(interpreter.process(shift(makeHand(), 0.24), resumeAt + 100).event).toBeNull();
  });

  it.each([
    { label: '持续慢移', offsets: [0, 0.035, 0.07, 0.105, 0.14, 0.175, 0.21], slope: 0 },
    { label: '大角度斜移', offsets: [0, 0.1, 0.2, 0.3], slope: 1 },
    { label: '静止抖动和一次坐标跳变', offsets: [0, 0.008, -0.006, 0.24, 0.002], slope: 0 },
  ])('$label：不会触发挥动', ({ offsets, slope }) => {
    const interpreter = new GestureInterpreter();
    arm(interpreter);
    offsets.forEach((offset, index) => {
      expect(interpreter.process(shift(makeHand(), offset, offset * slope), 120 + 100 * index).event).toBeNull();
    });
  });

  it('reset 会跨场景锁住动作，要求重新释放', () => {
    const interpreter = new GestureInterpreter();
    arm(interpreter);
    interpreter.process(makeHand('pinch'), 200);
    interpreter.process(makeHand('pinch'), 300);
    expect(interpreter.process(makeHand('pinch'), 400).event).toBe('pinch');
    interpreter.reset();
    expect(interpreter.process(makeHand('pinch'), 1000).event).toBeNull();
    expect(interpreter.process(makeHand(), 1060).event).toBeNull();
    expect(interpreter.process(makeHand(), 1120).event).toBeNull();
    expect(interpreter.process(makeHand('pinch'), 1180).event).toBeNull();
    expect(interpreter.process(makeHand('pinch'), 1280).event).toBeNull();
    expect(interpreter.process(makeHand('pinch'), 1380).event).toBe('pinch');
  });
});
