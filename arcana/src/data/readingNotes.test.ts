import { describe, expect, it } from 'vitest';
import { CARD_IMAGERY, getCardImagery } from './cardImagery';
import { READING_NOTES, getReadingNote } from './readingNotes';

const BANNED_PATTERNS = /它鼓励|它提醒|提醒你|希望对你有所帮助|值得一提|总的来说|值得注意的是|不妨|有助于|疗愈/;

describe('中文简读与画面描述数据', () => {
  it('覆盖全部 78 张牌的正逆位与画面描述', () => {
    expect(Object.keys(READING_NOTES)).toHaveLength(78);
    expect(Object.keys(CARD_IMAGERY).sort()).toEqual(Object.keys(READING_NOTES).sort());
    for (const [id, pair] of Object.entries(READING_NOTES)) {
      const imagery = CARD_IMAGERY[id];
      expect(imagery.length).toBeGreaterThanOrEqual(20);
      expect(imagery.length).toBeLessThanOrEqual(90);
      expect(imagery.endsWith('。')).toBe(true);
      expect(imagery).not.toMatch(BANNED_PATTERNS);
      for (const orientation of ['upright', 'reversed'] as const) {
        const note = pair[orientation];
        expect(note.theme.split(' · ')).toHaveLength(2);
        expect(note.theme.split(' · ').every((part) => part.length > 0)).toBe(true);
        expect(note.brief.length).toBeGreaterThanOrEqual(18);
        expect(note.brief.length).toBeLessThanOrEqual(80);
        expect(note.brief.endsWith('。')).toBe(true);
        expect(note.detail.length).toBeGreaterThanOrEqual(20);
        expect(note.detail.length).toBeLessThanOrEqual(80);
        expect(note.detail.endsWith('。')).toBe(true);
        expect(note.advice.length).toBeGreaterThanOrEqual(12);
        expect(note.advice.length).toBeLessThanOrEqual(45);
        expect(note.question.endsWith('？')).toBe(true);
        const visible = `${note.brief}${note.detail}${note.advice}${note.question}`;
        expect(visible, id).not.toMatch(BANNED_PATTERNS);
        expect(visible, id).not.toContain('\n');
      }
      expect(pair.upright.brief).not.toBe(pair.reversed.brief);
      expect(pair.upright.theme).not.toBe(pair.reversed.theme);
      expect(pair.upright.detail).not.toBe(pair.reversed.detail);
      expect(pair.upright.advice).not.toBe(pair.reversed.advice);
      expect(pair.upright.question).not.toBe(pair.reversed.question);
    }
  });

  it('未知或未映射的牌返回空内容', () => {
    expect(getReadingNote(null, false)).toBeNull();
    expect(getReadingNote('missing', true)).toBeNull();
    expect(getCardImagery(null)).toBeNull();
    expect(getCardImagery('missing')).toBeNull();
    expect(getReadingNote('cups-05', true)).toBe(READING_NOTES['cups-05'].reversed);
    expect(getCardImagery('cups-05')).toBe(CARD_IMAGERY['cups-05']);
  });
});
