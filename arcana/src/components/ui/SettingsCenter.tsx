import type { CSSProperties } from 'react';
import { useEffect, useRef } from 'react';
import { DEFAULT_SHUFFLE_STYLE, SHUFFLE_STYLES } from '../../data/shuffleStyles';
import { GESTURE_GUIDES } from '../../gestures/gestureActions';
import type { GestureController } from '../../hooks/useGestureController';
import { useReadingStore } from '../../store/useReadingStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { CloseIcon, FistIcon, PinchIcon, SwipeIcon } from './icons';
import { CornerMarks } from './Ornaments';

interface SettingsCenterProps {
  open: boolean;
  onClose: () => void;
  gesture: Pick<GestureController, 'status' | 'detail' | 'retry'>;
}

const GUIDE_ICONS = [SwipeIcon, PinchIcon, FistIcon] as const;

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), [href], select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function SettingsCenter({ open, onClose, gesture }: SettingsCenterProps) {
  const shuffleStyle = useSettingsStore((state) => state.shuffleStyle);
  const gestureEnabled = useSettingsStore((state) => state.gestureEnabled);
  const setShuffleStyle = useSettingsStore((state) => state.setShuffleStyle);
  const setGestureEnabled = useSettingsStore((state) => state.setGestureEnabled);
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
            <CloseIcon size={16} />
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

        <section className="settings-center__section gesture-settings" aria-labelledby="settings-gesture-title">
          <div className="settings-center__section-head">
            <h3 id="settings-gesture-title">摄像头手势控制</h3>
            <span>可选功能 · 默认关闭</span>
          </div>
          <div className="gesture-settings__toggle-row">
            <div>
              <strong>用手势代替部分点击</strong>
              <p>开关状态会自动保存，下次打开页面时沿用；使用摄像头需要浏览器授权。</p>
            </div>
            <button
              type="button"
              className={`gesture-switch ${gestureEnabled ? 'is-on' : ''}`}
              role="switch"
              aria-checked={gestureEnabled}
              aria-label="摄像头手势控制"
              onClick={() => setGestureEnabled(!gestureEnabled)}
            >
              <span className="gesture-switch__track" aria-hidden="true">
                <i />
              </span>
              <span>{gestureEnabled ? '已开启' : '已关闭'}</span>
            </button>
          </div>

          {gestureEnabled ? (
            <div className={`gesture-settings__status is-${gesture.status}`} role="status">
              <span>{gesture.detail || '将手掌放在画面中央，保持稳定后再做动作。'}</span>
              {gesture.status === 'denied' || gesture.status === 'error' || gesture.status === 'unsupported' ? (
                <button type="button" className="btn btn--text btn--sm" onClick={gesture.retry}>
                  重试
                </button>
              ) : null}
            </div>
          ) : null}

          <div className="gesture-guide">
            <p className="gesture-guide__intro">手距摄像头约 40–70 厘米，掌心朝向镜头；每次动作后张开手掌再继续。</p>
            <ol className="gesture-guide__list">
              {(['deck-select', 'question', 'draw'] as const).map((phase, index) => {
                const GuideIcon = GUIDE_ICONS[index];
                return (
                  <li key={phase}>
                    <span className={`gesture-guide__icon gesture-guide__icon--${index}`} aria-hidden="true">
                      <GuideIcon size={18} />
                    </span>
                    <span>
                      <strong>{GESTURE_GUIDES[phase].title}</strong>
                      <p>{GESTURE_GUIDES[phase].detail}</p>
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="gesture-guide__note">洗牌、解读、打开设置和输入文字时自动暂停，避免误操作。</p>
          </div>
          <p className="gesture-settings__privacy">
            画面只在本机用于识别，不录音、不保存、不上传；关闭开关会立即停止摄像头。
          </p>
        </section>

        <footer className="settings-center__footer">
          <p>偏好只保存在当前浏览器，不会上传。</p>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            disabled={shuffleStyle === DEFAULT_SHUFFLE_STYLE && !gestureEnabled}
            onClick={resetSettings}
          >
            恢复默认
          </button>
        </footer>
      </div>
    </div>
  );
}
