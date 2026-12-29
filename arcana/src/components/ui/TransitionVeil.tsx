import { useEffect, useRef, useState } from 'react';
import type { Phase } from '../../types/reading';

/** Dark ceremonial fade played when crossing between the selector and the reading stage. */
export function TransitionVeil({ phase }: { phase: Phase }) {
  const isSelect = phase === 'deck-select';
  const prevRef = useRef(isSelect);
  const [veilKey, setVeilKey] = useState(0);

  useEffect(() => {
    if (prevRef.current !== isSelect) {
      prevRef.current = isSelect;
      setVeilKey((key) => key + 1);
    }
  }, [isSelect]);

  if (veilKey === 0) return null;
  return <div key={veilKey} className="transition-veil" aria-hidden="true" />;
}
