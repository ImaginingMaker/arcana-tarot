export interface HandPoint {
  x: number;
  y: number;
  z?: number;
}

export type GestureName = 'swipe-left' | 'swipe-right' | 'pinch' | 'grip';
export type GesturePose = 'none' | 'open' | 'pinch' | 'fist' | 'tracking';

export interface GestureUpdate {
  event: GestureName | null;
  pose: GesturePose;
}

interface CenterSample {
  x: number;
  y: number;
  time: number;
}

export interface HandMetrics {
  centerX: number;
  centerY: number;
  pinchRatio: number;
  thumbRatio: number;
  extendedFingers: number;
  fist: boolean;
  pinch: boolean;
  open: boolean;
}

const FINGERS = [
  { tip: 8, pip: 6 },
  { tip: 12, pip: 10 },
  { tip: 16, pip: 14 },
  { tip: 20, pip: 18 },
] as const;
const PALM_POINTS = [0, 5, 9, 13, 17] as const;
const SWIPE_WINDOW_MS = 620;
const SWIPE_DISTANCE = 0.18;
const ACTION_COOLDOWN_MS = 600;

function distance(a: HandPoint, b: HandPoint): number {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
}

/**
 * 只用 21 点相对位置判断姿态，不依赖左右手标签。
 * 掌心坐标做了镜像，挥动方向始终与用户看到的预览一致。
 */
export function measureHand(points: HandPoint[]): HandMetrics | null {
  if (points.length < 21) return null;
  const palmScale = Math.max(distance(points[0], points[9]), 0.001);
  const pinchRatio = distance(points[4], points[8]) / palmScale;
  const thumbRatio = distance(points[0], points[4]) / palmScale;
  let extendedFingers = 0;
  let curledFingers = 0;

  for (const finger of FINGERS) {
    const tipDistance = distance(points[0], points[finger.tip]);
    const pipDistance = distance(points[0], points[finger.pip]);
    if (tipDistance > pipDistance * 1.25) extendedFingers += 1;
    if (tipDistance < pipDistance * 1.12) curledFingers += 1;
  }

  // 竖拇指也会让其余四指蜷缩；拇指仍明显伸出的形态不算握拳抽牌。
  const fist = curledFingers === 4 && extendedFingers === 0 && thumbRatio < 1.3;
  // 捏合至少需要一根其余手指伸展，避免普通握拳被当成确认。
  const pinch = !fist && pinchRatio < 0.45 && extendedFingers >= 1;
  const open = !fist && !pinch && extendedFingers >= 3 && pinchRatio > 0.58;
  let sourceX = 0;
  let centerY = 0;
  for (const index of PALM_POINTS) {
    sourceX += points[index].x;
    centerY += points[index].y;
  }
  const centerX = 1 - sourceX / PALM_POINTS.length;
  centerY /= PALM_POINTS.length;
  return { centerX, centerY, pinchRatio, thumbRatio, extendedFingers, fist, pinch, open };
}

/** 将逐帧 landmarks 转成去抖后的离散动作，调用方可随时 reset 防止跨场景泄漏。 */
export class GestureInterpreter {
  private latched = true;
  private neutralFrames = 0;
  private pinchFrames = 0;
  private gripFrames = 0;
  private centers: CenterSample[] = [];
  private lastEventAt = Number.NEGATIVE_INFINITY;

  reset(): void {
    this.latched = true;
    this.neutralFrames = 0;
    this.pinchFrames = 0;
    this.gripFrames = 0;
    this.centers = [];
  }

  process(points: HandPoint[] | null, time: number): GestureUpdate {
    const metrics = points ? measureHand(points) : null;
    if (!metrics) {
      this.pinchFrames = 0;
      this.gripFrames = 0;
      this.centers = [];
      this.neutralFrames += 1;
      // 连续空手后才重武装，避免手指短暂被遮挡时重复触发。
      if (this.neutralFrames >= 3) this.latched = false;
      return { event: null, pose: 'none' };
    }

    const pose: GesturePose = metrics.fist ? 'fist' : metrics.pinch ? 'pinch' : metrics.open ? 'open' : 'tracking';
    if (this.latched) {
      // 张开手掌优先释放；识别不稳定时给较长的中性观察窗口。
      const neutral = metrics.open || (!metrics.pinch && !metrics.fist);
      this.neutralFrames = neutral ? this.neutralFrames + 1 : 0;
      if (this.neutralFrames >= (metrics.open ? 2 : 5)) this.latched = false;
      this.centers = [];
      return { event: null, pose };
    }

    this.neutralFrames = 0;
    if (time - this.lastEventAt < ACTION_COOLDOWN_MS) {
      this.pinchFrames = 0;
      this.gripFrames = 0;
      this.centers = [];
      return { event: null, pose };
    }

    this.pinchFrames = metrics.pinch ? this.pinchFrames + 1 : 0;
    this.gripFrames = metrics.fist ? this.gripFrames + 1 : 0;
    if (this.pinchFrames >= 2) return this.emit('pinch', pose, time);
    if (this.gripFrames >= 3) return this.emit('grip', pose, time);

    if (metrics.open) {
      this.centers.push({ x: metrics.centerX, y: metrics.centerY, time });
      this.centers = this.centers.filter((sample) => time - sample.time <= SWIPE_WINDOW_MS);
      const first = this.centers[0];
      if (first && this.centers.length >= 4) {
        const dx = metrics.centerX - first.x;
        const dy = metrics.centerY - first.y;
        const elapsed = Math.max(time - first.time, 1);
        const speed = Math.abs(dx) / (elapsed / 1000);
        if (Math.abs(dx) >= SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.6 && speed >= 0.4) {
          return this.emit(dx < 0 ? 'swipe-left' : 'swipe-right', pose, time);
        }
      }
    } else {
      this.centers = [];
    }

    return { event: null, pose };
  }

  private emit(event: GestureName, pose: GesturePose, time: number): GestureUpdate {
    this.latched = true;
    this.neutralFrames = 0;
    this.pinchFrames = 0;
    this.gripFrames = 0;
    this.centers = [];
    this.lastEventAt = time;
    return { event, pose };
  }
}
