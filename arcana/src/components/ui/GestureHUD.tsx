import { useEffect, useRef, useState } from 'react';
import { getGestureGuide } from '../../gestures/gestureActions';
import type { GesturePose } from '../../gestures/handGestures';
import type { GestureController } from '../../hooks/useGestureController';
import type { Phase } from '../../types/reading';
import { MinusIcon, PlusIcon } from './icons';

const POSE_LABELS: Record<GesturePose, string> = {
  none: '等待手掌',
  open: '已识别手掌',
  pinch: '捏合中',
  fist: '握拳中',
  tracking: '正在跟踪',
};

const STATUS_TITLES: Record<GestureController['status'], string> = {
  off: '手势控制已关闭',
  loading: '正在启用手势',
  ready: '手势已开启',
  denied: '需要摄像头权限',
  unsupported: '摄像头不可用',
  error: '手势暂不可用',
};

const GESTURE_FEEDBACK = {
  'swipe-left': '已识别左挥',
  'swipe-right': '已识别右挥',
  pinch: '已识别捏合',
  grip: '已识别握拳',
} as const;

export function GestureHUD({
  controller,
  phase,
  paused,
}: {
  controller: GestureController;
  phase: Phase;
  paused: boolean;
}) {
  const { videoRef, status, detail, pose, lastGesture, retry } = controller;
  const guide = getGestureGuide(phase);
  // 默认只显示状态，不展示摄像头画面；用户明确展开后才绘制视频。
  const [previewVisible, setPreviewVisible] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const feedbackTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!lastGesture) return;
    setFeedback(GESTURE_FEEDBACK[lastGesture.name]);
    if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
    feedbackTimer.current = window.setTimeout(() => setFeedback(null), 1500);
    return () => {
      if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
    };
  }, [lastGesture]);

  const available = status === 'ready';
  const stateLabel = paused && available ? '当前场景暂停' : available ? POSE_LABELS[pose] : STATUS_TITLES[status];
  return (
    <aside className={`gesture-hud ${previewVisible ? 'has-preview' : ''}`} aria-label="摄像头手势控制">
      <div className={`gesture-hud__preview ${previewVisible ? '' : 'is-collapsed'}`} aria-hidden="true">
        <video ref={videoRef} className="gesture-hud__video" muted playsInline autoPlay />
        <span className={`gesture-hud__gesture gesture-hud__gesture--${pose} ${status === 'ready' ? 'is-on' : ''}`} />
      </div>
      <div className="gesture-hud__copy">
        <div className="gesture-hud__title">
          <span className={`gesture-hud__dot ${available ? 'is-ready' : ''}`} aria-hidden="true" />
          <strong>{STATUS_TITLES[status]}</strong>
          <button
            type="button"
            className="gesture-hud__toggle"
            aria-label={previewVisible ? '收起摄像头预览' : '展开摄像头预览'}
            aria-expanded={previewVisible}
            onClick={() => setPreviewVisible((value) => !value)}
          >
            {previewVisible ? <MinusIcon size={13} /> : <PlusIcon size={13} />}
          </button>
        </div>
        <p className="gesture-hud__state" role="status" aria-live="polite">
          {feedback ?? stateLabel}
        </p>
        <p className="gesture-hud__guide">{available && !paused ? guide.short : detail || guide.title}</p>
        {status === 'denied' || status === 'error' || status === 'unsupported' ? (
          <button type="button" className="gesture-hud__retry" onClick={retry}>
            重新开启
          </button>
        ) : null}
        <p className="gesture-hud__privacy">仅在本机识别 · 不录像、不上传</p>
      </div>
    </aside>
  );
}
