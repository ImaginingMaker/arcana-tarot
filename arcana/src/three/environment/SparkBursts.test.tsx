import { act, render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RenderProfile } from '../../hooks/useMotionPreferences';
import { useReadingStore } from '../../store/useReadingStore';
import { resetReadingStore, seedReadingState } from '../../test/helpers';
import { RenderProfileContext } from '../RenderProfileContext';
import { SparkBursts } from './SparkBursts';

vi.mock('@react-three/fiber', () => ({ useFrame: vi.fn() }));

const profile: RenderProfile = {
  compact: true,
  reducedMotion: false,
  ambientMotion: 1,
  durationScale: 1,
  dpr: 2.5,
  bloom: false,
  particleScale: 0.38,
};

function renderWithMotion(reducedMotion: boolean) {
  return (
    <RenderProfileContext.Provider value={{ ...profile, reducedMotion, ambientMotion: reducedMotion ? 0 : 1 }}>
      <SparkBursts />
    </RenderProfileContext.Provider>
  );
}

beforeEach(resetReadingStore);

describe('SparkBursts', () => {
  it('减少动态效果期间不积累粒子，恢复后不回放旧抽牌', () => {
    seedReadingState({ phase: 'draw', deckId: 'rider-waite', spreadId: 'three', drawn: [] });
    const { container, rerender } = render(renderWithMotion(true));
    act(() =>
      useReadingStore.setState({
        drawn: [
          { cardId: 'major-00', reversed: false },
          { cardId: 'cups-01', reversed: true },
        ],
      }),
    );
    expect(container.querySelector('points')).toBeNull();

    rerender(renderWithMotion(false));
    expect(container.querySelector('points')).toBeNull();
  });
});
