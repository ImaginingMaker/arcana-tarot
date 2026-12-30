import { useCallback, useEffect, useRef, useState } from 'react';
import type { GestureWorkerClient } from '../gestures/gestureWorkerClient';
import { createGestureWorkerClient } from '../gestures/gestureWorkerClient';
import type { GestureName, GesturePose } from '../gestures/handGestures';
import { GestureInterpreter } from '../gestures/handGestures';
import type { Phase } from '../types/reading';

export type GestureStatus = 'off' | 'loading' | 'ready' | 'denied' | 'unsupported' | 'error';

export interface GestureEventFeedback {
  name: GestureName;
  at: number;
}

export interface GestureController {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  status: GestureStatus;
  detail: string;
  pose: GesturePose;
  lastGesture: GestureEventFeedback | null;
  retry: () => void;
}

interface GestureControllerOptions {
  enabled: boolean;
  paused: boolean;
  phase: Phase;
  onGesture: (gesture: GestureName) => boolean;
}

const INFERENCE_INTERVAL_MS = 90;
const WASM_URL = `${import.meta.env.BASE_URL}mediapipe`;
const MODEL_URL = `${import.meta.env.BASE_URL}models/hand_landmarker.task`;

function errorMessage(error: unknown): { status: GestureStatus; detail: string } {
  if (error instanceof DOMException) {
    if (error.name === 'InsecureContextError') {
      return { status: 'unsupported', detail: '当前页面不是安全连接，请通过 HTTPS 访问后再使用摄像头手势。' };
    }
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      return { status: 'denied', detail: '摄像头权限未开启，请在浏览器或系统设置中允许后重试。' };
    }
    if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') {
      return { status: 'unsupported', detail: '没有找到可用的摄像头，仍可继续使用鼠标或触摸。' };
    }
    if (error.name === 'NotSupportedError') {
      return { status: 'unsupported', detail: '当前浏览器不支持本地手势识别，请升级浏览器或系统后重试。' };
    }
    if (error.name === 'NotReadableError' || error.name === 'AbortError') {
      return { status: 'error', detail: '摄像头正被其他应用占用，请关闭占用后重试。' };
    }
  }
  return { status: 'error', detail: '手势模型或摄像头未能启动，请重试；常规操作不受影响。' };
}

/** 摄像头留在主线程，模型推理放在 Worker；预览默认关闭但不影响帧分析。 */
export function useGestureController({
  enabled,
  paused,
  phase,
  onGesture,
}: GestureControllerOptions): GestureController {
  const videoRef = useRef<HTMLVideoElement>(null);
  const interpreterRef = useRef(new GestureInterpreter());
  const sessionRef = useRef(0);
  const previousPhaseRef = useRef(phase);
  const pausedRef = useRef(paused);
  const onGestureRef = useRef(onGesture);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<GestureStatus>('off');
  const [detail, setDetail] = useState('');
  const [pose, setPose] = useState<GesturePose>('none');
  const [lastGesture, setLastGesture] = useState<GestureEventFeedback | null>(null);

  pausedRef.current = paused;
  onGestureRef.current = onGesture;

  useEffect(() => {
    if (previousPhaseRef.current === phase) return;
    previousPhaseRef.current = phase;
    interpreterRef.current.reset();
  }, [phase]);

  // 初始化和清理只由开关及显式重试驱动，App 重渲染不会重启摄像头。
  // biome-ignore lint/correctness/useExhaustiveDependencies: 回调通过 ref 保持最新，phase 只重置状态机。
  useEffect(() => {
    const session = ++sessionRef.current;
    let cancelled = false;
    let cleaned = false;
    let animationFrame = 0;
    let stream: MediaStream | null = null;
    let client: GestureWorkerClient | null = null;
    let inferenceBusy = false;
    let pauseState = pausedRef.current;
    let lastVideoTime = -1;
    let lastInferenceAt = 0;

    const publishPose = (next: GesturePose) => {
      if (!cancelled && sessionRef.current === session) setPose(next);
    };

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      cancelled = true;
      document.removeEventListener('visibilitychange', startWhenVisible);
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      interpreterRef.current.reset();
      const video = videoRef.current;
      video?.pause();
      if (video) video.srcObject = null;
      for (const track of stream?.getTracks() ?? []) track.stop();
      client?.close();
    };

    if (!enabled) {
      setStatus('off');
      setDetail('');
      setPose('none');
      setLastGesture(null);
      cleanup();
      return cleanup;
    }

    setStatus('loading');
    setPose('none');

    const start = async () => {
      if (!window.isSecureContext) {
        throw new DOMException('Insecure context', 'InsecureContextError');
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new DOMException('Camera unavailable', 'NotFoundError');
      }
      if (typeof Worker === 'undefined' || typeof VideoFrame === 'undefined') {
        throw new DOMException('Gesture APIs unavailable', 'NotSupportedError');
      }
      // 先发起摄像头请求再等待模型，避免在移动端（尤其 iOS Safari）因长异步链路丢失点击带来的权限上下文。
      client = createGestureWorkerClient(WASM_URL, MODEL_URL);
      const workerReady = client.ready;
      void workerReady.catch(() => undefined);
      const requestedStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 24, max: 30 },
        },
      });
      if (cancelled) {
        for (const track of requestedStream.getTracks()) track.stop();
        return;
      }
      stream = requestedStream;
      for (const track of stream.getVideoTracks()) {
        track.addEventListener(
          'ended',
          () => {
            if (cancelled || sessionRef.current !== session) return;
            cleanup();
            setStatus('error');
            setDetail('摄像头连接已中断，请重试。');
            setPose('none');
          },
          { once: true },
        );
      }

      await workerReady;
      if (cancelled) return;

      const video = videoRef.current;
      if (!video) throw new Error('Gesture video element is unavailable');
      video.srcObject = stream;
      await video.play();
      if (cancelled) return;
      setStatus('ready');
      setDetail('手势识别已就绪，请将手放在画面中央。');
      interpreterRef.current.reset();

      const tick = (now: number) => {
        if (cancelled) return;
        animationFrame = window.requestAnimationFrame(tick);
        const video = videoRef.current;
        const detector = client;
        if (!video || !detector) return;
        const currentlyPaused = pausedRef.current || document.hidden;
        if (currentlyPaused !== pauseState) {
          interpreterRef.current.reset();
          pauseState = currentlyPaused;
          if (currentlyPaused) publishPose('none');
        }
        if (inferenceBusy || currentlyPaused || video.readyState < 2 || video.currentTime === lastVideoTime) return;
        if (now - lastInferenceAt < INFERENCE_INTERVAL_MS) return;
        lastInferenceAt = now;
        lastVideoTime = video.currentTime;
        inferenceBusy = true;
        void detector
          .detect(video, now)
          .then((result) => {
            if (cancelled || pausedRef.current || document.hidden) return;
            const update = interpreterRef.current.process(result.landmarks, now);
            publishPose(update.pose);
            if (update.event && onGestureRef.current(update.event)) setLastGesture({ name: update.event, at: now });
          })
          .catch((error: unknown) => {
            if (cancelled || sessionRef.current !== session) return;
            console.warn('手势视频帧识别失败', error);
            cleanup();
            const failure = errorMessage(error);
            setStatus(failure.status);
            setDetail(failure.detail);
            setPose('none');
          })
          .finally(() => {
            inferenceBusy = false;
          });
      };
      animationFrame = window.requestAnimationFrame(tick);
    };

    function startWhenVisible() {
      if (cancelled || document.hidden) return;
      document.removeEventListener('visibilitychange', startWhenVisible);
      setDetail('正在请求摄像头权限，并准备本地手势模型。');
      void start().catch((error: unknown) => {
        cleanup();
        if (sessionRef.current !== session) return;
        const failure = errorMessage(error);
        setStatus(failure.status);
        setDetail(failure.detail);
        setPose('none');
      });
    }

    if (document.hidden) {
      setDetail('切回页面后将启动摄像头手势识别。');
      document.addEventListener('visibilitychange', startWhenVisible);
    } else {
      startWhenVisible();
    }
    return cleanup;
  }, [enabled, attempt]);

  const retry = useCallback(() => setAttempt((current) => current + 1), []);
  return { videoRef, status, detail, pose, lastGesture, retry };
}
