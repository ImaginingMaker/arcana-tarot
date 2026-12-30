import cups from './readingNotes/cups.zh.json';
import majors from './readingNotes/majors.zh.json';
import pentacles from './readingNotes/pentacles.zh.json';
import swords from './readingNotes/swords.zh.json';
import wands from './readingNotes/wands.zh.json';

export interface ReadingNote {
  /** 两段式主题，例如「好奇 · 出发」。 */
  theme: string;
  /** 面向中文阅读的日常化简读，默认展示。 */
  brief: string;
  /** 展开后的牌意说明，补足简读未说完的部分。 */
  detail: string;
  /** 可以马上开始的一小步。 */
  advice: string;
  /** 把牌放回自身处境的一句自问。 */
  question: string;
}

export interface ReadingNotePair {
  upright: ReadingNote;
  reversed: ReadingNote;
}

export type ReadingNoteBook = Record<string, ReadingNotePair>;

const rawNotes = {
  ...(majors as ReadingNoteBook),
  ...(wands as ReadingNoteBook),
  ...(cups as ReadingNoteBook),
  ...(swords as ReadingNoteBook),
  ...(pentacles as ReadingNoteBook),
};

export const READING_NOTES: ReadingNoteBook = rawNotes;

export function getReadingNote(meaningKey: string | null, reversed: boolean): ReadingNote | null {
  if (!meaningKey) return null;
  const pair = READING_NOTES[meaningKey];
  if (!pair) return null;
  return reversed ? pair.reversed : pair.upright;
}
