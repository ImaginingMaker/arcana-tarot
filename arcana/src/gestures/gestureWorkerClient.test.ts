import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGestureWorkerClient } from './gestureWorkerClient';

class FakeWorker {
  static instances: FakeWorker[] = [];
  listeners = new Map<string, Set<(event: MessageEvent) => void>>();
  postMessage = vi.fn();
  terminate = vi.fn();
  url: URL;
  options: WorkerOptions;

  constructor(url: URL, options: WorkerOptions) {
    this.url = url;
    this.options = options;
    FakeWorker.instances.push(this);
  }

  addEventListener(type: string, listener: (event: MessageEvent) => void): void {
    const listeners = this.listeners.get(type) ?? new Set();
    listeners.add(listener);
    this.listeners.set(type, listeners);
  }

  removeEventListener(type: string, listener: (event: MessageEvent) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  emit(data: unknown): void {
    for (const listener of this.listeners.get('message') ?? []) listener({ data } as MessageEvent);
  }
}

class FakeVideoFrame {
  timestamp: number;
  close = vi.fn();
  video: HTMLVideoElement;

  constructor(video: HTMLVideoElement, options: { timestamp: number }) {
    this.video = video;
    this.timestamp = options.timestamp;
  }
}

beforeEach(() => {
  FakeWorker.instances = [];
  vi.stubGlobal('Worker', FakeWorker);
  vi.stubGlobal('VideoFrame', FakeVideoFrame);
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true })),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe('gestureWorkerClient', () => {
  it('从同源资源初始化 Worker，并零拷贝转让 VideoFrame', async () => {
    const client = createGestureWorkerClient('/mediapipe', '/models/hand.task');
    const worker = FakeWorker.instances[0];
    expect(worker.postMessage).toHaveBeenCalledWith({
      type: 'init',
      wasmUrl: '/mediapipe',
      modelUrl: '/models/hand.task',
    });
    worker.emit({ type: 'ready', delegate: 'CPU' });
    await expect(client.ready).resolves.toBeUndefined();

    const video = document.createElement('video');
    const pending = client.detect(video, 1800);
    const message = worker.postMessage.mock.calls[1][0];
    expect(message.type).toBe('detect');
    expect(message.requestId).toBe(1);
    expect(message.frame).toBeInstanceOf(FakeVideoFrame);
    expect(message.frame.timestamp).toBe(1_800_000);
    const transfer = worker.postMessage.mock.calls[1][1];
    expect(transfer).toEqual([message.frame]);

    worker.emit({ type: 'result', requestId: 1, landmarks: [{ x: 0.5, y: 0.6 }], inferenceMs: 4.5 });
    await expect(pending).resolves.toEqual({ landmarks: [{ x: 0.5, y: 0.6 }], inferenceMs: 4.5 });
    client.close();
    expect(worker.terminate).toHaveBeenCalledTimes(1);
  });

  it('关闭时拒绝未完成请求且不再创建媒体帧', async () => {
    const client = createGestureWorkerClient('/mediapipe', '/models/hand.task');
    const worker = FakeWorker.instances[0];
    worker.emit({ type: 'ready' });
    await client.ready;
    const pending = client.detect(document.createElement('video'), 2000);
    client.close();
    await expect(pending).rejects.toThrow('Gesture worker closed');
    await expect(client.detect(document.createElement('video'), 2100)).rejects.toThrow('Gesture worker is closed');
    expect(worker.terminate).toHaveBeenCalledTimes(1);
  });
});
