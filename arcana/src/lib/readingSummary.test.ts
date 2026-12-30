import { describe, expect, it } from 'vitest';
import { getDeck } from '../data/decks';
import { buildReadingSummary } from './readingSummary';

const rws = getDeck('rider-waite');

describe('buildReadingSummary', () => {
  it('单张牌给出牌位、主导能量与具体行动', () => {
    const summary = buildReadingSummary('single', [{ cardId: 'cups-05', reversed: true }], rws);
    expect(summary.paragraphs[0]).toContain('抽到的是逆位的「圣杯五」，落在「此刻的指引」。');
    expect(summary.paragraphs[1]).toContain('圣杯属水');
    expect(summary.tags).toEqual(['全为小牌', '1 张逆位']);
    expect(summary.paragraphs).toHaveLength(3);
    expect(summary.paragraphs[2]).toContain('可以按');
  });

  it('三张牌把过去、现在、未来连成叙事并统计结构', () => {
    const summary = buildReadingSummary(
      'three',
      [
        { cardId: 'major-00', reversed: false },
        { cardId: 'cups-05', reversed: false },
        { cardId: 'major-19', reversed: false },
      ],
      rws,
    );
    expect(summary.paragraphs[0]).toBe('过去是正位的「愚人」，现在是正位的「圣杯五」，接下来走向正位的「太阳」。');
    expect(summary.paragraphs[1]).toContain('有 2 张大阿卡纳');
    expect(summary.paragraphs[1]).toContain('全部正位');
    expect(summary.paragraphs[2]).toContain('「圣杯五」');
    expect(summary.paragraphs[2]).toContain('可以按');
    expect(summary.tags).toEqual(['2 张大牌']);
  });

  it('识别逆位偏多、全额逆位与元素分布', () => {
    const reversed = buildReadingSummary(
      'three',
      [
        { cardId: 'cups-05', reversed: true },
        { cardId: 'swords-03', reversed: true },
        { cardId: 'wands-04', reversed: true },
      ],
      rws,
    );
    expect(reversed.paragraphs[1]).toContain('3 张全为逆位');
    expect(reversed.tags).toEqual(['全为小牌', '3 张逆位']);

    const cups = buildReadingSummary(
      'three',
      [
        { cardId: 'cups-02', reversed: false },
        { cardId: 'cups-05', reversed: false },
        { cardId: 'cups-08', reversed: false },
      ],
      rws,
    );
    expect(cups.paragraphs[1]).toContain('圣杯偏多');
    expect(cups.paragraphs[1]).toContain('没有星币');
  });

  it('识别参考中的经典牌对关系', () => {
    const summary = buildReadingSummary(
      'three',
      [
        { cardId: 'major-15', reversed: false },
        { cardId: 'major-16', reversed: true },
        { cardId: 'major-17', reversed: false },
      ],
      rws,
    );
    expect(summary.paragraphs[1]).toContain('恶魔和高塔同现');
  });

  it('凯尔特十字概括核心、交叉与结果，并兼容完整十张', () => {
    const drawn = [
      { cardId: 'major-15', reversed: false },
      { cardId: 'major-16', reversed: true },
      { cardId: 'major-11', reversed: false },
      { cardId: 'major-09', reversed: true },
      { cardId: 'major-13', reversed: false },
      { cardId: 'major-17', reversed: true },
      { cardId: 'cups-05', reversed: false },
      { cardId: 'swords-03', reversed: false },
      { cardId: 'wands-04', reversed: false },
      { cardId: 'major-21', reversed: false },
    ];
    const summary = buildReadingSummary('celtic', drawn, rws);
    expect(summary.paragraphs[0]).toBe(
      '核心是正位的「恶魔」，横在它上面的是逆位的「高塔」；牌阵最后落在正位的「世界」。',
    );
    expect(summary.paragraphs[1]).toContain('恶魔和高塔同现');
    expect(summary.tags).toContain('7 张大牌');
    expect(summary.tags).toContain('3 张逆位');
    expect(summary.paragraphs.every((paragraph) => !paragraph.includes('undefined'))).toBe(true);
  });

  it('不把索拉布斯卡独有图像硬套成韦特牌义', () => {
    const sola = getDeck('sola-busca');
    const allVisual = buildReadingSummary(
      'three',
      [
        { cardId: 'major-00', reversed: false },
        { cardId: 'major-10', reversed: false },
        { cardId: 'major-21', reversed: true },
      ],
      sola,
    );
    expect(allVisual.paragraphs).toHaveLength(1);
    expect(allVisual.paragraphs[0]).toContain('索拉布斯卡独有的图像体系');
    expect(allVisual.tags).toEqual(['图像观看']);

    const mixed = buildReadingSummary(
      'three',
      [
        { cardId: 'major-00', reversed: false },
        { cardId: 'cups-02', reversed: false },
        { cardId: 'major-21', reversed: true },
      ],
      sola,
    );
    expect(mixed.paragraphs[0]).toContain('另有 2 张属于索拉布斯卡独有的英雄图像');
    expect(mixed.tags).toContain('2 张画面牌');
    expect(mixed.tags).not.toContain('2 张大牌');
    expect(mixed.tags).not.toContain('全为小牌');
  });

  it('相同输入生成完全一致的结论', () => {
    const drawn = [
      { cardId: 'major-00', reversed: false },
      { cardId: 'cups-01', reversed: true },
      { cardId: 'major-08', reversed: false },
    ];
    expect(buildReadingSummary('three', drawn, rws)).toEqual(buildReadingSummary('three', drawn, rws));
  });
});
