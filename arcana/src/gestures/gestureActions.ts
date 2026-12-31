import { useReadingStore } from '../store/useReadingStore';
import type { Phase } from '../types/reading';
import type { GestureName } from './handGestures';

export type GestureAction = 'previous-deck' | 'next-deck' | 'enter-deck' | 'shuffle' | 'draw';

export interface GestureGuide {
  title: string;
  detail: string;
  short: string;
}

export const GESTURE_GUIDES: Record<Phase, GestureGuide> = {
  'deck-select': {
    title: '选择牌组',
    detail: '张开手掌，向左挥切下一组、向右挥回上一组；拇指与食指捏合并短暂停留，确认当前牌组。',
    short: '左右挥动切换 · 捏合进入',
  },
  question: {
    title: '提问与洗牌',
    detail: '先用键盘写下问题；点击空白处退出输入，再捏合拇指与食指并短暂停留，即可开始洗牌。',
    short: '捏合开始洗牌 · 输入时暂停',
  },
  shuffle: { title: '洗牌中', detail: '洗牌进行中，手势暂时停用。', short: '洗牌中 · 手势暂停' },
  draw: {
    title: '抽牌',
    detail: '先张开手掌，再握成拳，随机抽取下一张；松开后才可继续抽牌。',
    short: '张开再握拳 · 随机抽一张',
  },
  reveal: { title: '查看解读', detail: '解读页不需要手势，可继续点击牌面查看大图。', short: '解读页 · 手势暂停' },
};

export function getGestureGuide(phase: Phase): GestureGuide {
  return GESTURE_GUIDES[phase];
}

export function mapGestureToAction(phase: Phase, gesture: GestureName): GestureAction | null {
  if (phase === 'deck-select') {
    if (gesture === 'swipe-left') return 'next-deck';
    if (gesture === 'swipe-right') return 'previous-deck';
    if (gesture === 'pinch') return 'enter-deck';
  }
  if (phase === 'question' && gesture === 'pinch') return 'shuffle';
  if (phase === 'draw' && gesture === 'grip') return 'draw';
  return null;
}

interface GestureDispatchContext {
  previousDeck: () => void;
  nextDeck: () => void;
}

/** 动作通过状态机入口执行，3D 与静态降级共用同一套边界和随机逻辑。 */
export function dispatchGesture(gesture: GestureName, context: GestureDispatchContext): GestureAction | null {
  const state = useReadingStore.getState();
  const action = mapGestureToAction(state.phase, gesture);
  if (!action || state.enteringDeck) return null;
  if (document.activeElement?.id === 'question-input') return null;

  if (action === 'previous-deck') context.previousDeck();
  else if (action === 'next-deck') context.nextDeck();
  else if (action === 'enter-deck') state.requestEnterDeck(state.activeDeckId);
  else if (action === 'shuffle') state.beginShuffle();
  else state.drawRandom();

  const after = useReadingStore.getState();
  if (action === 'previous-deck' || action === 'next-deck') {
    return after.activeDeckId !== state.activeDeckId ? action : null;
  }
  if (action === 'enter-deck') return after.enteringDeck ? action : null;
  if (action === 'shuffle') return after.phase === 'shuffle' ? action : null;
  return after.drawn.length > state.drawn.length ? action : null;
}

export const GESTURE_ACTION_LABELS: Record<GestureAction, string> = {
  'previous-deck': '已右挥 · 上一牌组',
  'next-deck': '已左挥 · 下一牌组',
  'enter-deck': '捏合确认 · 正在进入',
  shuffle: '捏合确认 · 开始洗牌',
  draw: '握拳抽牌 · 已抽出',
};
