import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { DECKS, getDeck } from './data/decks';
import { useReadingStore } from './store/useReadingStore';
import { useDeckAssets } from './hooks/useDeckAssets';
import { SceneErrorBoundary, SceneFallback } from './components/ui/SceneFallback';
import { useMediaQuery } from './hooks/useMediaQuery';
import { SHUFFLE_DURATION } from './config';

const TarotCanvas = lazy(() => import('./three/TarotCanvas').then((module) => ({ default: module.TarotCanvas })));
import { BrandMark } from './components/ui/Ornaments';
import { DeckSelectOverlay } from './components/ui/DeckSelectOverlay';
import { QuestionOverlay } from './components/ui/QuestionOverlay';
import { ShuffleOverlay } from './components/ui/ShuffleOverlay';
import { DrawOverlay } from './components/ui/DrawOverlay';
import { RevealOverlay } from './components/ui/RevealOverlay';
import { LoadingCurtain } from './components/ui/LoadingCurtain';
import { TransitionVeil } from './components/ui/TransitionVeil';
import { useDeckSwipe } from './hooks/useDeckSwipe';

export default function App() {
  const phase = useReadingStore((state) => state.phase);
  const deckId = useReadingStore((state) => state.deckId);
  const activeDeckId = useReadingStore((state) => state.activeDeckId);
  const [sceneUnavailable, setSceneUnavailable] = useState(false);
  const [sceneAttempt, setSceneAttempt] = useState(0);
  const enteringDeck = useReadingStore((state) => state.enteringDeck);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const setActiveDeck = useReadingStore((state) => state.setActiveDeck);
  const requestEnterDeck = useReadingStore((state) => state.requestEnterDeck);
  const backToDecks = useReadingStore((state) => state.backToDecks);
  const enterDeck = useReadingStore((state) => state.enterDeck);
  const finishShuffle = useReadingStore((state) => state.finishShuffle);

  const markSceneUnavailable = useCallback(() => setSceneUnavailable(true), []);
  const retryScene = useCallback(() => {
    setSceneUnavailable(false);
    setSceneAttempt((value) => value + 1);
  }, []);

  const deck = useMemo(() => (deckId ? getDeck(deckId) : null), [deckId]);
  const assets = useDeckAssets(deck);
  const previousDeck = useCallback(() => {
    const index = Math.max(
      0,
      DECKS.findIndex((item) => item.id === activeDeckId),
    );
    setActiveDeck(DECKS[(index - 1 + DECKS.length) % DECKS.length].id);
  }, [activeDeckId, setActiveDeck]);
  const nextDeck = useCallback(() => {
    const index = Math.max(
      0,
      DECKS.findIndex((item) => item.id === activeDeckId),
    );
    setActiveDeck(DECKS[(index + 1) % DECKS.length].id);
  }, [activeDeckId, setActiveDeck]);
  useDeckSwipe(phase === 'deck-select' && !enteringDeck, previousDeck, nextDeck);

  useEffect(() => {
    if (!sceneUnavailable || phase !== 'deck-select' || !enteringDeck) return;
    const timeout = window.setTimeout(() => enterDeck(activeDeckId), 50);
    return () => window.clearTimeout(timeout);
  }, [sceneUnavailable, phase, enteringDeck, activeDeckId, enterDeck]);

  useEffect(() => {
    if (!sceneUnavailable || phase !== 'shuffle') return;
    const duration = reducedMotion ? 40 : SHUFFLE_DURATION * 1000;
    const timeout = window.setTimeout(() => finishShuffle(), duration);
    return () => window.clearTimeout(timeout);
  }, [sceneUnavailable, phase, reducedMotion, finishShuffle]);

  useEffect(() => {
    if (phase !== 'deck-select') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (enteringDeck) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const index = Math.max(
        0,
        DECKS.findIndex((item) => item.id === activeDeckId),
      );
      if (event.key === 'ArrowLeft') {
        setActiveDeck(DECKS[(index - 1 + DECKS.length) % DECKS.length].id);
      } else if (event.key === 'ArrowRight') {
        setActiveDeck(DECKS[(index + 1) % DECKS.length].id);
      } else if (event.key === 'Enter') {
        requestEnterDeck(activeDeckId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, activeDeckId, enteringDeck, setActiveDeck, requestEnterDeck]);

  const sceneFallback = (
    <SceneFallback onRetry={retryScene} onBack={backToDecks} onUnavailable={markSceneUnavailable} />
  );

  return (
    <main className="app" data-phase={phase}>
      <SceneErrorBoundary key={sceneAttempt} onError={markSceneUnavailable} onRetry={retryScene} onBack={backToDecks}>
        <Suspense
          fallback={
            <div className="scene-loading" role="status">
              正在展开星盘
            </div>
          }
        >
          <TarotCanvas deck={deck} textures={assets.textures} fallback={sceneFallback} />
        </Suspense>
      </SceneErrorBoundary>
      <div className="backdrop-vignette" aria-hidden="true" />
      <div className="backdrop-grain" aria-hidden="true" />

      <header className="topbar">
        <div className="brand">
          <BrandMark className="brand__mark" />
          <div className="brand__text">
            <span className="brand__name">ARCANA</span>
            <span className="brand__sub">古籍塔罗</span>
          </div>
        </div>
        {phase === 'deck-select' ? (
          <span className="topbar__note">MMXXVI · PUBLIC DOMAIN ARCHIVE</span>
        ) : deck ? (
          <div className="topbar__deck">
            <span className="topbar__deck-name">{deck.name}</span>
            <span className="topbar__deck-era">{deck.era}</span>
            <button type="button" className="btn btn--text btn--sm" onClick={backToDecks}>
              更换牌组
            </button>
          </div>
        ) : null}
      </header>

      {phase === 'deck-select' && <DeckSelectOverlay />}
      {phase === 'question' && deck && <QuestionOverlay deck={deck} />}
      {phase === 'shuffle' && deck && <ShuffleOverlay deck={deck} />}
      {phase === 'draw' && deck && <DrawOverlay deck={deck} staticDeck={sceneUnavailable} />}
      {phase === 'reveal' && deck && <RevealOverlay deck={deck} />}

      {deck && <LoadingCurtain deck={deck} assets={assets} />}
      <TransitionVeil phase={phase} />
    </main>
  );
}
