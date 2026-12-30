import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const workerMock = vi.hoisted(() => ({
  detect: vi.fn(),
  create: vi.fn(),
}));

vi.mock('@mediapipe/tasks-vision', () => ({
  FilesetResolver: { forVisionTasks: vi.fn(async () => ({})) },
  HandLandmarker: { createFromOptions: workerMock.create },
}));

interface FakeScope {
  postMessage: ReturnType<typeof vi.fn>;
  onmessage: ((event: MessageEvent) => Promise<void>) | null;
}

let scope: FakeScope;

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  scope = { postMessage: vi.fn(), onmessage: null };
  vi.stubGlobal('self', scope);
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, text: async () => '' })),
  );
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  workerMock.create.mockResolvedValue({ detectForVideo: workerMock.detect });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function initializeWorker(): Promise<void> {
  await import('./handLandmarker.worker');
  await scope.onmessage?.({
    data: { type: 'init', wasmUrl: '/mediapipe', modelUrl: '/models/hand.task' },
  } as MessageEvent);
}

describe('handLandmarker.worker', () => {
  it('成功或失败都立即关闭 VideoFrame，避免底层图像内存累积', async () => {
    workerMock.detect.mockReturnValueOnce({ landmarks: [[{ x: 0.5, y: 0.5 }]] });
    await initializeWorker();
    const successFrame = { timestamp: 2_000_000, close: vi.fn() };
    await scope.onmessage?.({ data: { type: 'detect', requestId: 10, frame: successFrame } } as MessageEvent);
    expect(successFrame.close).toHaveBeenCalledTimes(1);
    expect(scope.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'result', requestId: 10 }));

    workerMock.detect.mockImplementationOnce(() => {
      throw new Error('bad frame');
    });
    const failedFrame = { timestamp: 2_080_000, close: vi.fn() };
    await scope.onmessage?.({ data: { type: 'detect', requestId: 11, frame: failedFrame } } as MessageEvent);
    expect(failedFrame.close).toHaveBeenCalledTimes(1);
    expect(scope.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'inference-error', requestId: 11 }));
  });

  it('GPU 不可用时在 Worker 内回退 CPU，不阻塞主线程恢复', async () => {
    workerMock.create.mockRejectedValueOnce(new Error('GPU unavailable'));
    await initializeWorker();
    expect(workerMock.create).toHaveBeenCalledTimes(2);
    expect(workerMock.create.mock.calls[1][1].baseOptions.delegate).toBe('CPU');
    expect(scope.postMessage).toHaveBeenCalledWith({ type: 'ready', delegate: 'CPU' });
  });
});
