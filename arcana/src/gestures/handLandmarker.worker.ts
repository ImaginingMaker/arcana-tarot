/// <reference lib="webworker" />
import { HandLandmarker } from '@mediapipe/tasks-vision';
import type { HandLandmarkerOptions, WasmFileset } from '@mediapipe/tasks-vision';

interface InitMessage {
  type: 'init';
  wasmUrl: string;
  modelUrl: string;
}

interface DetectMessage {
  type: 'detect';
  requestId: number;
  frame: VideoFrame;
}

const scope = self as unknown as DedicatedWorkerGlobalScope;
let detector: HandLandmarker | null = null;

function options(modelUrl: string, delegate: 'GPU' | 'CPU'): HandLandmarkerOptions {
  return {
    baseOptions: { modelAssetPath: modelUrl, delegate },
    runningMode: 'VIDEO',
    numHands: 1,
    minHandDetectionConfidence: 0.65,
    minHandPresenceConfidence: 0.6,
    minTrackingConfidence: 0.55,
  };
}

/** Vite 不允许 import public 脚本；同源 Blob ESM 在 dev 与 build 中都可被 Worker 加载。 */
function createWorkerBlobUrl(source: string): string {
  return URL.createObjectURL(new Blob([source], { type: 'application/javascript' }));
}

async function initialize(message: InitMessage): Promise<void> {
  let blobUrl: string | null = null;
  try {
    const loaderUrl = `${message.wasmUrl}/vision_wasm_module_internal.js`;
    const response = await fetch(loaderUrl);
    if (!response.ok) throw new Error(`Unable to load hand tracker runtime (${response.status})`);
    blobUrl = createWorkerBlobUrl(await response.text());
    const vision: WasmFileset = {
      wasmLoaderPath: blobUrl,
      wasmBinaryPath: `${message.wasmUrl}/vision_wasm_module_internal.wasm`,
    };
    let delegate: 'GPU' | 'CPU' = 'GPU';
    try {
      detector = await HandLandmarker.createFromOptions(vision, options(message.modelUrl, delegate));
    } catch {
      delegate = 'CPU';
      detector = await HandLandmarker.createFromOptions(vision, options(message.modelUrl, delegate));
    }
    scope.postMessage({ type: 'ready', delegate });
  } catch (error) {
    scope.postMessage({ type: 'init-error', message: error instanceof Error ? error.message : String(error) });
  } finally {
    if (blobUrl) URL.revokeObjectURL(blobUrl);
  }
}

scope.onmessage = async (event: MessageEvent<InitMessage | DetectMessage>) => {
  const message = event.data;
  if (message.type === 'init') {
    await initialize(message);
    return;
  }

  const { frame, requestId } = message;
  try {
    if (!detector) throw new Error('Hand landmarker is not ready');
    const startedAt = performance.now();
    const result = detector.detectForVideo(frame, frame.timestamp / 1000);
    scope.postMessage({
      type: 'result',
      requestId,
      landmarks: result.landmarks[0] ?? null,
      inferenceMs: performance.now() - startedAt,
    });
  } catch (error) {
    scope.postMessage({
      type: 'inference-error',
      requestId,
      message: error instanceof Error ? error.message : String(error),
    });
  } finally {
    // VideoFrame 转让后由 Worker 持有；无论成功失败都立即归还底层图像内存。
    frame.close();
  }
};
