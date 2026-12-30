import { createContext, useContext } from 'react';
import type { ShuffleStyleId } from '../data/shuffleStyles';
import type { FanLayout, SpreadSlot } from '../data/spreads';
import type { DrawnTarget, Phase } from '../types/reading';
import type { StackAnchor } from './formations';

export interface MotionBox<T> {
  current: T;
}

export interface ReadingMotion {
  phase: MotionBox<Phase>;
  shuffleT: MotionBox<number>;
  shuffleStyle: MotionBox<ShuffleStyleId>;
  stackAnchor: MotionBox<StackAnchor>;
  fanLayout: MotionBox<FanLayout>;
  fanOrder: MotionBox<Map<string, number>>;
  fanCount: MotionBox<number>;
  drawn: MotionBox<Map<string, DrawnTarget>>;
  spreadSlots: MotionBox<SpreadSlot[]>;
}

export const ReadingMotionContext = createContext<ReadingMotion | null>(null);

export function useReadingMotion(): ReadingMotion {
  const ctx = useContext(ReadingMotionContext);
  if (!ctx) throw new Error('useReadingMotion must be used inside ReadingMotionContext');
  return ctx;
}
