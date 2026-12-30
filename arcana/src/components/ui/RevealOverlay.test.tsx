import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { CARD_IMAGERY } from '../../data/cardImagery';
import { getDeck } from '../../data/decks';
import { READING_NOTES } from '../../data/readingNotes';
import { useReadingStore } from '../../store/useReadingStore';
import { resetReadingStore, seedReadingState } from '../../test/helpers';
import { RevealOverlay } from './RevealOverlay';

const rws = getDeck('rider-waite');
const rwsDrawn = [
  { cardId: 'major-00', reversed: false },
  { cardId: 'cups-01', reversed: true },
  { cardId: 'major-08', reversed: false },
];

beforeEach(resetReadingStore);

describe('RevealOverlay', () => {
  it('先给出整体结论与简明牌意，点击后才展开详细解读', () => {
    seedReadingState({
      phase: 'reveal',
      deckId: rws.id,
      spreadId: 'three',
      question: '前路如何？',
      drawn: rwsDrawn,
    });
    const { container } = render(<RevealOverlay deck={rws} />);
    expect(screen.getByText('星辰已落定')).toBeTruthy();
    expect(screen.getByText('「前路如何？」')).toBeTruthy();
    expect(screen.getByText(/牌阵解读 · 时间之流/)).toBeTruthy();
    expect(container.querySelector('.reveal__disclaimer')).toBeNull();

    const summary = container.querySelector('.reveal__summary');
    expect(summary?.textContent).toContain('整体来看');
    expect(summary?.textContent).toContain('过去是正位的「愚人」');
    expect(summary?.textContent).toContain('现在是逆位的「圣杯王牌」');
    expect(summary?.textContent).toContain('接下来走向正位的「力量」');
    expect(summary?.textContent).toContain('1 张逆位');

    const entries = Array.from(container.querySelectorAll('.reading-entry'));
    expect(entries).toHaveLength(3);
    expect(entries[0].textContent).toContain('过去 · 来处');
    expect(entries[0].textContent).toContain('愚人');
    expect(entries[0].textContent).toContain('The Fool');
    expect(entries[0].textContent).toContain(READING_NOTES['major-00'].upright.brief);
    expect(entries[1].textContent).toContain('现在 · 当下');
    expect(entries[1].textContent).toContain(READING_NOTES['cups-01'].reversed.theme);
    expect(entries[1].textContent).toContain(READING_NOTES['cups-01'].reversed.brief);
    expect(entries[2].textContent).toContain('未来 · 去向');
    expect(entries[2].textContent).toContain(READING_NOTES['major-08'].upright.brief);

    expect(container.querySelectorAll('.badge--up')).toHaveLength(2);
    expect(container.querySelectorAll('.badge--rev')).toHaveLength(1);
    expect(screen.getAllByText('正位')).toHaveLength(2);
    expect(screen.getAllByText('逆位')).toHaveLength(1);

    // 默认不把长段详解塞进屏幕，等待用户主动展开。
    expect(screen.queryByText(READING_NOTES['major-00'].upright.detail)).toBeNull();
    expect(container.querySelectorAll('.reading-entry__details')).toHaveLength(0);

    const firstNote = READING_NOTES['major-00'].upright;
    const firstToggle = within(entries[0] as HTMLElement).getByRole('button', { name: /查看详细解读/ });
    expect(firstToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(firstToggle);
    expect(firstToggle.getAttribute('aria-expanded')).toBe('true');
    expect(within(entries[0] as HTMLElement).getByText(firstNote.detail)).toBeTruthy();
    expect(within(entries[0] as HTMLElement).getByText(firstNote.advice)).toBeTruthy();
    expect(within(entries[0] as HTMLElement).getByText(firstNote.question)).toBeTruthy();
    expect(within(entries[0] as HTMLElement).getByText(CARD_IMAGERY['major-00'])).toBeTruthy();
    expect(within(entries[0] as HTMLElement).getByText('画面与象征')).toBeTruthy();
    expect(within(entries[0] as HTMLElement).getByText('可以怎么做')).toBeTruthy();
    expect(within(entries[0] as HTMLElement).getByText('留给自己的问题')).toBeTruthy();
    expect(entries[0].textContent).toContain('牌位');

    fireEvent.click(within(entries[0] as HTMLElement).getByRole('button', { name: /收起详细解读/ }));
    expect(screen.queryByText(firstNote.detail)).toBeNull();
  });

  it('reshuffles while keeping the question and spread', async () => {
    seedReadingState({
      phase: 'reveal',
      deckId: rws.id,
      spreadId: 'three',
      question: '前路如何？',
      drawn: rwsDrawn,
    });
    render(<RevealOverlay deck={rws} />);
    fireEvent.click(screen.getByRole('button', { name: '再洗一次' }));
    await waitFor(() => expect(useReadingStore.getState().phase).toBe('shuffle'));
    const state = useReadingStore.getState();
    expect(state.deckId).toBe(rws.id);
    expect(state.question).toBe('前路如何？');
    expect(state.spreadId).toBe('three');
    expect(state.drawn).toEqual([]);
    expect(state.deckOrder).toHaveLength(78);
    expect(new Set(state.deckOrder).size).toBe(78);
  });

  it('returns to the question while preserving the question and spread', async () => {
    seedReadingState({
      phase: 'reveal',
      deckId: rws.id,
      spreadId: 'celtic',
      question: '旧问题',
      drawn: rwsDrawn.slice(0, 1),
    });
    render(<RevealOverlay deck={rws} />);
    fireEvent.click(screen.getByRole('button', { name: '重新提问' }));
    await waitFor(() => expect(useReadingStore.getState().phase).toBe('question'));
    const state = useReadingStore.getState();
    expect(state.question).toBe('旧问题');
    expect(state.spreadId).toBe('celtic');
    expect(state.drawn).toEqual([]);
    expect(state.deckOrder).toEqual([]);
  });

  it('changes deck back to the selector', async () => {
    seedReadingState({
      phase: 'reveal',
      deckId: rws.id,
      spreadId: 'three',
      question: '旧问题',
      drawn: rwsDrawn,
    });
    render(<RevealOverlay deck={rws} />);
    fireEvent.click(screen.getByRole('button', { name: '更换牌组' }));
    await waitFor(() => expect(useReadingStore.getState().phase).toBe('deck-select'));
    expect(useReadingStore.getState().deckId).toBeNull();
    expect(useReadingStore.getState().question).toBe('');
  });

  it('annotates historical decks with the archetype disclaimer', () => {
    const marseille = getDeck('marseille');
    seedReadingState({
      phase: 'reveal',
      deckId: marseille.id,
      spreadId: 'three',
      drawn: [
        { cardId: 'major-11', reversed: true },
        { cardId: 'cups-01', reversed: false },
        { cardId: 'major-00', reversed: false },
      ],
    });
    const { container } = render(<RevealOverlay deck={marseille} />);
    const disclaimer = container.querySelector('.reveal__disclaimer');
    expect(disclaimer?.textContent).toContain('本古牌组牌义按对应原型参照韦特体系');
    const entries = Array.from(container.querySelectorAll('.reading-entry'));
    expect(entries[0].textContent).toContain('正义');
    expect(entries[0].textContent).toContain('逆位');
    fireEvent.click(within(entries[0] as HTMLElement).getByRole('button', { name: /查看详细解读/ }));
    expect(entries[0].textContent).toContain(READING_NOTES['major-11'].reversed.detail);
    expect(entries[0].textContent).toContain(READING_NOTES['major-11'].reversed.advice);
    expect(entries[0].textContent).toContain(CARD_IMAGERY['major-11']);
  });

  it('handles Sola Busca trumps without mapped meanings', () => {
    const sola = getDeck('sola-busca');
    seedReadingState({
      phase: 'reveal',
      deckId: sola.id,
      spreadId: 'three',
      drawn: [
        { cardId: 'major-00', reversed: false },
        { cardId: 'cups-02', reversed: false },
        { cardId: 'major-21', reversed: true },
      ],
    });
    const { container } = render(<RevealOverlay deck={sola} />);
    expect(container.querySelector('.reveal__disclaimer')?.textContent).toContain('索拉布斯卡大阿卡纳为独特图像体系');
    expect(container.querySelectorAll('.reading-entry__meaning--unmapped')).toHaveLength(2);
    const entries = Array.from(container.querySelectorAll('.reading-entry'));
    expect(entries[0].textContent).toContain('大阿卡纳 00');
    expect(entries[0].textContent).toContain('索拉布斯卡独有的英雄与寓言图像体系');
    expect(entries[0].textContent).not.toContain('不妨');
    expect(entries[0].textContent).not.toContain('查看详细解读');
    expect(entries[1].textContent).toContain('圣杯二');
    expect(entries[1].textContent).toContain(READING_NOTES['cups-02'].upright.brief);
    fireEvent.click(within(entries[1] as HTMLElement).getByRole('button', { name: /查看详细解读/ }));
    expect(entries[1].textContent).toContain(READING_NOTES['cups-02'].upright.detail);
    expect(entries[1].textContent).toContain(CARD_IMAGERY['cups-02']);
    expect(entries[2].textContent).toContain('大阿卡纳 21');
    expect(entries[2].textContent).toContain('Arcana 21');
    expect(entries[2].textContent).toContain('逆位');
  });

  it('放大牌阵按钮切换牌阵放大状态', () => {
    seedReadingState({
      phase: 'reveal',
      deckId: rws.id,
      spreadId: 'three',
      drawn: rwsDrawn,
    });
    render(<RevealOverlay deck={rws} />);
    const zoom = screen.getByRole('button', { name: '放大牌阵' });
    expect(zoom.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(zoom);
    expect(useReadingStore.getState().spreadZoomed).toBe(true);
    const restore = screen.getByRole('button', { name: '还原牌阵' });
    expect(restore.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(restore);
    expect(useReadingStore.getState().spreadZoomed).toBe(false);
  });

  it('无 3D 场景时隐藏放大牌阵按钮', () => {
    seedReadingState({
      phase: 'reveal',
      deckId: rws.id,
      spreadId: 'three',
      drawn: rwsDrawn,
    });
    render(<RevealOverlay deck={rws} canZoomSpread={false} />);
    expect(screen.queryByRole('button', { name: /放大牌阵/ })).toBeNull();
  });
});
