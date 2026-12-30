import type { HandPoint } from './handGestures';

export interface GestureInferenceResult {
  landmarks: HandPoint[] | null;
  inferenceMs: number;
}

export interface GestureWorkerClient {
  ready: Promise<void>;
  detect: (video: HTMLVideoElement, timestamp: number) => Promise<GestureInferenceResult>;
  close: () => void;
}

type PendingRequest = {
  resolve: (result: GestureInferenceResult) => void;
  reject: (error: Error) => void;
};

interface WorkerResponse {
  type: 'ready' | 'init-error' | 'result' | 'inference-error';
  requestId?: number;
  landmarks?: HandPoint[] | null;
  inferenceMs?: number;
  message?: string;
}

/** 独立 Worker 的单一客户端；主线程只捕获和转让帧，不执行模型推理。 */
export function createGestureWorkerClient(wasmUrl: string, modelUrl: string): GestureWorkerClient {
  if (typeof Worker === 'undefined') throw new Error('This browser does not support gesture workers');
  const worker = new Worker(new URL('./handLandmarker.worker.ts', import.meta.url), { type: 'module' });
  const requests = new Map<number, PendingRequest>();
  let nextRequestId = 0;
  let closed = false;
  let rejectReady: (error: Error) => void = () => undefined;
  const ready = new Promise<void>((resolve, reject) => {
    rejectReady = reject;
    worker.addEventListener('message', function readyHandler(event: MessageEvent<WorkerResponse>) {
      if (event.data.type === 'ready') {
        worker.removeEventListener('message', readyHandler);
        resolve();
      } else if (event.data.type === 'init-error') {
        worker.removeEventListener('message', readyHandler);
        reject(new Error(event.data.message || 'Unable to initialize hand tracking'));
      }
    });
    worker.postMessage({ type: 'init', wasmUrl, modelUrl });
  });

  worker.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
    const result = event.data;
    if (result.requestId === undefined) return;
    const request = requests.get(result.requestId);
    if (!request) return;
    requests.delete(result.requestId);
    if (result.type === 'result')
      request.resolve({ landmarks: result.landmarks ?? null, inferenceMs: result.inferenceMs ?? 0 });
    else request.reject(new Error(result.message || 'Unable to detect hand'));
  });

  worker.addEventListener('error', (event) => {
    const error = new Error(event.message || 'Gesture worker failed');
    rejectReady(error);
    for (const request of requests.values()) request.reject(error);
    requests.clear();
  });

  return {
    ready,
    detect(video, timestamp) {
      if (closed) return Promise.reject(new Error('Gesture worker is closed'));
      if (typeof VideoFrame === 'undefined') return Promise.reject(new Error('VideoFrame is not supported'));
      nextRequestId += 1;
      const requestId = nextRequestId;
      return new Promise<GestureInferenceResult>((resolve, reject) => {
        requests.set(requestId, { resolve, reject });
        const frame = new VideoFrame(video, { timestamp: Math.round(timestamp * 1000) });
        try {
          worker.postMessage({ type: 'detect', requestId, frame }, [frame]);
        } catch (error) {
          frame.close();
          requests.delete(requestId);
          reject(error instanceof Error ? error : new Error(String(error)));
        }
      });
    },
    close() {
      if (closed) return;
      closed = true;
      const error = new Error('Gesture worker closed');
      rejectReady(error);
      for (const request of requests.values()) request.reject(error);
      requests.clear();
      worker.terminate();
    },
  };
}
