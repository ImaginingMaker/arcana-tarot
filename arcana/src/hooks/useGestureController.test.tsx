import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Phase } from '../types/reading';
import { useGestureController } from './useGestureController';

const gestureMock = vi.hoisted(() => ({
  detectForVideo: vi.fn(async () => ({ landmarks: [], inferenceMs: 1 })),
  close: vi.fn(),
  create: vi.fn(),
}));
gestureMock.create.mockImplementation(() => ({
  ready: Promise.resolve(),
  detectForVideo: gestureMock.detectForVideo,
  close: gestureMock.close,
}));

vi.mock('../gestures/gestureWorkerClient', () => ({
  createGestureWorkerClient: gestureMock.create,
}));

interface HarnessProps {
  enabled?: boolean;
  paused?: boolean;
  phase?: Phase;
  onGesture?: () => boolean;
}

function Harness({ enabled = true, paused = false, phase = 'deck-select', onGesture = () => true }: HarnessProps) {
  const controller = useGestureController({ enabled, paused, phase, onGesture });
  return (
    <>
      <video ref={controller.videoRef} muted />
      <span data-testid="status">{controller.status}</span>
      <span data-testid="detail">{controller.detail}</span>
      <button type="button" onClick={controller.retry}>
        retry-controller
      </button>
    </>
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeStream() {
  const track = {
    stop: vi.fn(),
    addEventListener: vi.fn(),
  };
  return {
    track,
    stream: {
      getTracks: () => [track],
      getVideoTracks: () => [track],
    } as unknown as MediaStream,
  };
}

const readyStateDescriptor = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'readyState');
const currentTimeDescriptor = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'currentTime');

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('Worker', class {});
  vi.stubGlobal('VideoFrame', class {});
  Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
  Object.defineProperty(HTMLMediaElement.prototype, 'readyState', { get: () => 2, configurable: true });
  Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', { get: () => 1, configurable: true });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
  let frameId = 0;
  const callbacks = new Map<number, FrameRequestCallback>();
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    frameId += 1;
    callbacks.set(frameId, callback);
    return frameId;
  });
  vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => callbacks.delete(id));
  gestureMock.create.mockImplementation(() => ({
    ready: Promise.resolve(),
    detectForVideo: gestureMock.detectForVideo,
    close: gestureMock.close,
  }));
});

afterEach(() => {
  vi.restoreAllMocks();
  if (readyStateDescriptor) Object.defineProperty(HTMLMediaElement.prototype, 'readyState', readyStateDescriptor);
  if (currentTimeDescriptor) Object.defineProperty(HTMLMediaElement.prototype, 'currentTime', currentTimeDescriptor);
  vi.unstubAllGlobals();
});

describe('useGestureController', () => {
  it('只在开启后申请摄像头，关闭时停止轨道并释放模型', async () => {
    const { stream, track } = makeStream();
    const getUserMedia = vi.fn(async () => stream);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    const { rerender, unmount } = render(<Harness enabled={false} />);
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(screen.getByTestId('status').textContent).toBe('off');

    rerender(<Harness enabled />);
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'));
    expect(getUserMedia).toHaveBeenCalledWith({ audio: false, video: expect.any(Object) });
    expect(gestureMock.create).toHaveBeenCalledTimes(1);

    rerender(<Harness enabled={false} />);
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(gestureMock.close).toHaveBeenCalledTimes(1);
    unmount();
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it('快速关闭后，迟到的摄像头流也会立即停止', async () => {
    const { stream, track } = makeStream();
    const permission = deferred<MediaStream>();
    const getUserMedia = vi.fn(() => permission.promise);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    const { rerender, unmount } = render(<Harness enabled />);
    await waitFor(() => expect(getUserMedia).toHaveBeenCalledTimes(1));
    rerender(<Harness enabled={false} />);
    permission.resolve(stream);
    await waitFor(() => expect(track.stop).toHaveBeenCalledTimes(1));
    unmount();
    expect(track.stop).toHaveBeenCalledTimes(1);
  });

  it('后台打开时等待页面可见，且只启动一次', async () => {
    const { stream } = makeStream();
    const getUserMedia = vi.fn(async () => stream);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    render(<Harness />);
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(gestureMock.create).not.toHaveBeenCalled();

    hidden.mockReturnValue(false);
    fireEvent(document, new Event('visibilitychange'));
    fireEvent(document, new Event('visibilitychange'));
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'));
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it('后台等待时关闭开关，返回页面后不再申请摄像头', () => {
    const getUserMedia = vi.fn();
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const { rerender } = render(<Harness />);
    rerender(<Harness enabled={false} />);

    hidden.mockReturnValue(false);
    fireEvent(document, new Event('visibilitychange'));
    expect(getUserMedia).not.toHaveBeenCalled();
    expect(screen.getByTestId('status').textContent).toBe('off');
  });

  it('拒绝权限时显示明确状态，不会启动检测循环', async () => {
    const getUserMedia = vi.fn(async () => {
      throw new DOMException('Denied', 'NotAllowedError');
    });
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    render(<Harness enabled />);
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('denied'));
    expect(screen.getByTestId('detail').textContent).toContain('摄像头权限未开启');
    expect(gestureMock.detectForVideo).not.toHaveBeenCalled();
  });

  it('丢失摄像头时清理资源，重试会重新初始化', async () => {
    const { stream, track } = makeStream();
    const getUserMedia = vi.fn(async () => stream);
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    render(<Harness enabled />);
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'));
    const ended = track.addEventListener.mock.calls.find(([type]) => type === 'ended')?.[1] as (() => void) | undefined;
    expect(ended).toBeTypeOf('function');
    act(() => ended?.());
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('error'));
    expect(screen.getByTestId('detail').textContent).toContain('连接已中断');
    expect(track.stop).toHaveBeenCalledTimes(1);
    expect(gestureMock.close).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'retry-controller' }));
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('ready'));
    expect(gestureMock.create).toHaveBeenCalledTimes(2);
    expect(getUserMedia).toHaveBeenCalledTimes(2);
  });

  it('Worker 初始化失败时保留常规操作并提示错误，不打开摄像头', async () => {
    const getUserMedia = vi.fn();
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    gestureMock.create.mockImplementationOnce(() => {
      throw new Error('Worker unavailable');
    });
    expect(() => render(<Harness enabled />)).not.toThrow();
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('error'));
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('不支持媒体设备的浏览器提供静态降级且不抛异常', async () => {
    vi.stubGlobal('navigator', {});
    expect(() => render(<Harness enabled />)).not.toThrow();
    await waitFor(() => expect(screen.getByTestId('status').textContent).toBe('unsupported'));
    expect(gestureMock.create).not.toHaveBeenCalled();
  });
});
