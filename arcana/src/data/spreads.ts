export type SpreadId = 'single' | 'three' | 'celtic';

export interface SpreadSlot {
  label: string;
  hint: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
}

export interface FanLayout {
  pivotY: number;
  radius: number;
  spread: number;
  z: number;
  scale: number;
}

export interface SpreadDefinition {
  id: SpreadId;
  name: string;
  nameEn: string;
  tagline: string;
  slots: SpreadSlot[];
  fan: FanLayout;
}

const DEFAULT_FAN: FanLayout = { pivotY: -3.55, radius: 3.0, spread: 1.62, z: 2.35, scale: 1 };

export const SPREADS: Record<SpreadId, SpreadDefinition> = {
  single: {
    id: 'single',
    name: '单张指引',
    nameEn: 'Single Card',
    tagline: '一张牌，照见此刻的核心',
    slots: [
      {
        label: '此刻的指引',
        hint: '凝视问题，看看此刻最需要被看见的是什么',
        position: [0, 1.05, 1.25],
        scale: 1.06,
      },
    ],
    fan: DEFAULT_FAN,
  },
  three: {
    id: 'three',
    name: '时间之流',
    nameEn: 'Past · Present · Future',
    tagline: '三张牌，回望来处、凝视当下、望向前路',
    slots: [
      {
        label: '过去 · 来处',
        hint: '塑造了此刻的旧因与经历',
        position: [-1.65, 1.12, 1.15],
      },
      {
        label: '现在 · 当下',
        hint: '此刻真正的处境与能量',
        position: [0, 1.12, 1.32],
        scale: 1.04,
      },
      {
        label: '未来 · 去向',
        hint: '顺着当下展开的趋势',
        position: [1.65, 1.12, 1.15],
      },
    ],
    fan: DEFAULT_FAN,
  },
  celtic: {
    id: 'celtic',
    name: '凯尔特十字',
    nameEn: 'Celtic Cross',
    tagline: '十张牌，古典而完整的深度牌阵',
    slots: [
      { label: '核心 · 现状', hint: '问题的中心', position: [-0.8, 0.8, 1.15], scale: 0.58 },
      {
        label: '交叉 · 阻碍或助力',
        hint: '横亘于核心之上的力量',
        position: [-0.8, 0.8, 1.31],
        rotation: [0, 0, Math.PI / 2],
        scale: 0.58,
      },
      { label: '意识 · 目标', hint: '心中所愿与显意识的方向', position: [-0.8, 1.84, 1.1], scale: 0.58 },
      { label: '根基 · 潜意识', hint: '埋藏在底部的根源', position: [-0.8, -0.24, 1.1], scale: 0.58 },
      { label: '已逝 · 过去', hint: '正在退去的影响', position: [-1.52, 0.8, 1.1], scale: 0.58 },
      { label: '将至 · 近未来', hint: '即将到来的变化', position: [-0.08, 0.8, 1.1], scale: 0.58 },
      { label: '自身 · 姿态', hint: '问卜者当下的态度', position: [1.05, -0.37, 1.04], scale: 0.58 },
      { label: '环境 · 外缘', hint: '他人与外在环境的影响', position: [1.05, 0.41, 1.05], scale: 0.58 },
      { label: '希望与恐惧', hint: '内心深处的期待与担忧', position: [1.05, 1.19, 1.06], scale: 0.58 },
      { label: '结果 · 归宿', hint: '牌阵指向的最终结局', position: [1.05, 1.97, 1.07], scale: 0.58 },
    ],
    fan: { pivotY: -4.5, radius: 2.9, spread: 1.35, z: 2.0, scale: 0.82 },
  },
};

export const SPREAD_LIST: SpreadDefinition[] = [SPREADS.single, SPREADS.three, SPREADS.celtic];
export const DEFAULT_SPREAD_ID: SpreadId = 'three';
