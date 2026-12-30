import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { SceneErrorBoundary } from './components/ui/SceneFallback';
import { StartupGate } from './components/ui/StartupGate';
import { SHUFFLE_DURATION } from './config';
import { DECKS, getDeck } from './data/decks';
import { useDeckAssets } from './hooks/useDeckAssets';
import { useMediaQuery } from './hooks/useMediaQuery';
import { useStartupAssets } from './hooks/useStartupAssets';
import { dispatchGesture } from './gestures/gestureActions';
import type { GestureName } from './gestures/handGestures';
import { useGestureController } from './hooks/useGestureController';
import { useReadingStore } from './store/useReadingStore';
import { useSettingsStore } from './store/useSettingsStore';

const TarotCanvas = lazy(() => import('./three/TarotCanvas').then((module) => ({ default: module.TarotCanvas })));

import { DeckSelectOverlay } from './components/ui/DeckSelectOverlay';
import { DrawnCardCaption } from './components/ui/DrawnCardCaption';
import { DrawOverlay } from './components/ui/DrawOverlay';
import { GestureHUD } from './components/ui/GestureHUD';
import { LoadingCurtain } from './components/ui/LoadingCurtain';
import { BrandMark } from './components/ui/Ornaments';
import { QuestionOverlay } from './components/ui/QuestionOverlay';
import { RevealOverlay } from './components/ui/RevealOverlay';
import { SettingsCenter } from './components/ui/SettingsCenter';
import { SettingsIcon } from './components/ui/icons';
import { ShuffleOverlay } from './components/ui/ShuffleOverlay';
import { TransitionVeil } from './components/ui/TransitionVeil';
import { useDeckSwipe } from './hooks/useDeckSwipe';
import { useVisualViewport } from './hooks/useVisualViewport';

export default function App() {
  useVisualViewport();
  const phase = useReadingStore((state) => state.phase);
  const deckId = useReadingStore((state) => state.deckId);
  const activeDeckId = useReadingStore((state) => state.activeDeckId);
  const drawn = useReadingStore((state) => state.drawn);
  const [sceneUnavailable, setSceneUnavailable] = useState(false);
  const [sceneAttempt, setSceneAttempt] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [coverReloadToken, setCoverReloadToken] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);
  const startupAssets = useStartupAssets();
  const enteringDeck = useReadingStore((state) => state.enteringDeck);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const setActiveDeck = useReadingStore((state) => state.setActiveDeck);
  const requestEnterDeck = useReadingStore((state) => state.requestEnterDeck);
  const backToDecks = useReadingStore((state) => state.backToDecks);
  const enterDeck = useReadingStore((state) => state.enterDeck);
  const finishShuffle = useReadingStore((state) => state.finishShuffle);

  const markSceneUnavailable = useCallback(() => {
    setSceneUnavailable(true);
    setSceneReady(true);
  }, []);
  const markSceneReady = useCallback(() => setSceneReady(true), []);
  const retryScene = useCallback(() => {
    setSceneUnavailable(false);
    setSceneReady(false);
    setSceneAttempt((value) => value + 1);
  }, []);
  const retryStartupAssets = useCallback(() => {
    setSceneReady(false);
    setCoverReloadToken((value) => value + 1);
    startupAssets.retry();
  }, [startupAssets.retry]);

  const deck = useMemo(() => (deckId ? getDeck(deckId) : null), [deckId]);
  const assets = useDeckAssets(
    deck,
    drawn.map((item) => item.cardId),
  );
  const previousDeck = useCallback(() => {
    const index = Math.max(
      0,
      DECKS.findIndex((item) => item.id === activeDeckId),
    );
    if (index > 0) setActiveDeck(DECKS[index - 1].id);
  }, [activeDeckId, setActiveDeck]);
  const nextDeck = useCallback(() => {
    const index = Math.max(
      0,
      DECKS.findIndex((item) => item.id === activeDeckId),
    );
    if (index < DECKS.length - 1) setActiveDeck(DECKS[index + 1].id);
  }, [activeDeckId, setActiveDeck]);
  const startupReady = sceneReady && startupAssets.status === 'ready';
  const gestureEnabled = useSettingsStore((state) => state.gestureEnabled);
  const gesturePaused = settingsOpen || !startupReady || enteringDeck || phase === 'shuffle' || phase === 'reveal';
  const handleGesture = useCallback(
    (gesture: GestureName) => dispatchGesture(gesture, { previousDeck, nextDeck }) !== null,
    [previousDeck, nextDeck],
  );
  const gestureController = useGestureController({
    enabled: gestureEnabled,
    paused: gesturePaused,
    phase,
    onGesture: handleGesture,
  });
  useDeckSwipe(
    phase === 'deck-select' && !enteringDeck && sceneReady && startupAssets.status === 'ready',
    previousDeck,
    nextDeck,
  );

  useEffect(() => {
    if (phase !== 'deck-select' || !enteringDeck) return;
    // Canvas 的能力探测降级不会进入错误边界，保留兜底计时，不能锁死在「正在步入」。
    const duration = sceneUnavailable || reducedMotion ? 50 : 1600;
    const timeout = window.setTimeout(() => enterDeck(activeDeckId), duration);
    return () => window.clearTimeout(timeout);
  }, [sceneUnavailable, phase, enteringDeck, activeDeckId, enterDeck, reducedMotion]);

  useEffect(() => {
    if (!sceneUnavailable || phase !== 'shuffle') return;
    const duration = reducedMotion ? 40 : SHUFFLE_DURATION * 1000;
    const timeout = window.setTimeout(() => finishShuffle(), duration);
    return () => window.clearTimeout(timeout);
  }, [sceneUnavailable, phase, reducedMotion, finishShuffle]);

  useEffect(() => {
    if (phase !== 'deck-select' || !sceneReady || startupAssets.status !== 'ready') return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (enteringDeck) return;
      const target = event.target as HTMLElement | null;
      // 保留按钮原生 Enter 操作，只有页面背景/画布获得焦点时才代办「步入」。
      if (
        target instanceof Element &&
        target.closest('button, a, input, textarea, select, [role="tab"], [contenteditable="true"]')
      )
        return;
      const index = Math.max(
        0,
        DECKS.findIndex((item) => item.id === activeDeckId),
      );
      if (event.key === 'ArrowLeft') {
        if (index > 0) setActiveDeck(DECKS[index - 1].id);
      } else if (event.key === 'ArrowRight') {
        if (index < DECKS.length - 1) setActiveDeck(DECKS[index + 1].id);
      } else if (event.key === 'Enter') {
        requestEnterDeck(activeDeckId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, activeDeckId, enteringDeck, setActiveDeck, requestEnterDeck, sceneReady, startupAssets.status]);

  return (
    <main className="app" data-phase={phase} aria-busy={!startupReady}>
      {startupAssets.status === 'ready' ? (
        <SceneErrorBoundary key={sceneAttempt} onError={markSceneUnavailable} onRetry={retryScene} onBack={backToDecks}>
          <Suspense
            fallback={
              <div className="scene-loading" role="status">
                正在展开星盘
              </div>
            }
          >
            <TarotCanvas
              deck={deck}
              textures={assets.textures}
              onCoversReady={markSceneReady}
              onCoversError={startupAssets.fail}
              coverReloadToken={coverReloadToken}
            />
          </Suspense>
        </SceneErrorBoundary>
      ) : null}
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
        <div className="topbar__right">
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
          <button
            type="button"
            className="topbar__settings"
            aria-label="打开设置中心"
            aria-haspopup="dialog"
            aria-expanded={settingsOpen}
            onClick={openSettings}
          >
            <SettingsIcon className="settings-icon" size={16} />
            <span className="topbar__settings-label">设置</span>
          </button>
        </div>
      </header>

      {phase === 'deck-select' && <DeckSelectOverlay />}
      {phase === 'question' && deck && <QuestionOverlay deck={deck} />}
      {phase === 'shuffle' && deck && <ShuffleOverlay deck={deck} />}
      {phase === 'draw' && deck && <DrawOverlay deck={deck} staticDeck={sceneUnavailable} />}
      {phase === 'reveal' && deck && (
        <RevealOverlay
          deck={deck}
          failedCards={assets.failedCards}
          onRetryCard={(cardId) => assets.ensureCards([cardId])}
          canZoomSpread={!sceneUnavailable}
        />
      )}

      {deck && <DrawnCardCaption deck={deck} />}
      {deck && <LoadingCurtain deck={deck} assets={assets} onBack={backToDecks} />}
      {gestureEnabled ? <GestureHUD controller={gestureController} phase={phase} paused={gesturePaused} /> : null}
      <SettingsCenter open={settingsOpen} onClose={closeSettings} gesture={gestureController} />
      <StartupGate
        assets={startupAssets}
        ready={startupAssets.status === 'ready' && sceneReady}
        onRetry={retryStartupAssets}
      />
      <TransitionVeil phase={phase} />
    </main>
  );
}
