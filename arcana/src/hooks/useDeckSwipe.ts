import { useEffect, useRef } from 'react';

/** 选牌区是 HTML 遮罩层而非 3D 可点面，因此这里捕获滑动并提供等效的轮播体验。 */
export function useDeckSwipe(enabled: boolean, onPrevious: () => void, onNext: () => void) {
  const origin = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const threshold = 52;
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
      const target = event.target;
      if (target instanceof Element && target.closest('button, input, textarea, a')) return;
      origin.current = { x: event.clientX, y: event.clientY };
    };
    const up = (event: PointerEvent) => {
      const start = origin.current;
      origin.current = null;
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) < threshold || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      if (dx < 0) onNext();
      else onPrevious();
    };
    const cancel = () => {
      origin.current = null;
    };
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
  }, [enabled, onPrevious, onNext]);
}
