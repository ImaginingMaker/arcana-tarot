import type { CSSProperties } from 'react';
import { useEffect, useRef } from 'react';
import { DEFAULT_SHUFFLE_STYLE, SHUFFLE_STYLES } from '../../data/shuffleStyles';
import { useReadingStore } from '../../store/useReadingStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { CornerMarks } from './Ornaments';

interface SettingsCenterProps {
  open: boolean;
  onClose: () => void;
}

function SettingsIcon() {
  return (
    <svg className="settings-icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="M3 6h8.4M15 6h2M3 14h2M8.6 14H17" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="13.2" cy="6" r="1.8" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="6.8" cy="14" r="1.8" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export { SettingsIcon };

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), [href], select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function SettingsCenter({ open, onClose }: SettingsCenterProps) {
  const shuffleStyle = useSettingsStore((state) => state.shuffleStyle);
  const setShuffleStyle = useSettingsStore((state) => state.setShuffleStyle);
  const resetSettings = useSettingsStore((state) => state.resetSettings);
  const shuffling = useReadingStore((state) => state.phase === 'shuffle');
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (
        event.shiftKey &&
        (document.activeElement === first || !dialogRef.current?.contains(document.activeElement))
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="settings-layer">
      <button
        type="button"
        className="settings-center__backdrop"
        aria-label="点击遮罩关闭设置"
        tabIndex={-1}
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        className="settings-center panel frame"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <CornerMarks />
        <header className="settings-center__header">
          <div>
            <p className="eyebrow">ARCANA · PREFERENCES</p>
            <h2 id="settings-title" className="settings-center__title">
              设置中心
            </h2>
          </div>
          <button
            type="button"
            ref={closeButtonRef}
            className="settings-center__close"
            aria-label="关闭设置中心"
            onClick={onClose}
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>

        <section className="settings-center__section" aria-labelledby="settings-shuffle-title">
          <div className="settings-center__section-head">
            <h3 id="settings-shuffle-title">洗牌动画风格</h3>
            <span>{shuffling ? '洗牌进行中，结束后可切换' : '选择后于下一次洗牌生效'}</span>
          </div>
          <div className="shuffle-styles" role="radiogroup" aria-label="洗牌动画风格">
            {SHUFFLE_STYLES.map((style) => {
              const active = style.id === shuffleStyle;
              return (
                <label
                  key={style.id}
                  className={`shuffle-style ${active ? 'is-active' : ''} ${shuffling ? 'is-locked' : ''}`}
                  data-style={style.id}
                >
                  <input
                    className="shuffle-style__input"
                    type="radio"
                    name="shuffle-style"
                    value={style.id}
                    checked={active}
                    disabled={shuffling}
                    onChange={() => setShuffleStyle(style.id)}
                  />
                  <span className={`shuffle-style__preview shuffle-style__preview--${style.id}`} aria-hidden="true">
                    {[0, 1, 2, 3, 4].map((item) => (
                      <i key={item} style={{ '--i': item } as CSSProperties} />
                    ))}
                  </span>
                  <span className="shuffle-style__copy">
                    <span className="shuffle-style__name">
                      {style.name}
                      <em>{style.nameEn}</em>
                    </span>
                    <span className="shuffle-style__tagline">{style.tagline}</span>
                  </span>
                  <span className="shuffle-style__check" aria-hidden="true">
                    {active ? '已选' : ''}
                  </span>
                </label>
              );
            })}
          </div>
        </section>

        <footer className="settings-center__footer">
          <p>偏好只保存在当前浏览器，不会上传。</p>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={shuffleStyle === DEFAULT_SHUFFLE_STYLE}
            onClick={resetSettings}
          >
            恢复默认
          </button>
        </footer>
      </div>
    </div>
  );
}
