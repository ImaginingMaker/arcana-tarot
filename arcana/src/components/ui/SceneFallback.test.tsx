import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SceneErrorBoundary, SceneFallback } from './SceneFallback';

function ThrowingScene(): never {
  throw new Error('WebGL not available');
}

describe('SceneFallback', () => {
  it('报告不可用状态并允许关闭提示继续使用静态模式', () => {
    const onRetry = vi.fn();
    const onBack = vi.fn();
    const onUnavailable = vi.fn();
    render(<SceneFallback onRetry={onRetry} onBack={onBack} onUnavailable={onUnavailable} />);
    expect(onUnavailable).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: '继续静态抽牌' }));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('保留返回牌组与重试 3D 的入口', () => {
    const onRetry = vi.fn();
    const onBack = vi.fn();
    render(<SceneFallback onRetry={onRetry} onBack={onBack} />);
    fireEvent.click(screen.getByRole('button', { name: '重新开启星盘' }));
    fireEvent.click(screen.getByRole('button', { name: '返回牌组' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('SceneErrorBoundary', () => {
  it('捕获子场景创建失败并切换到降级界面', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const onError = vi.fn();
    render(
      <SceneErrorBoundary onError={onError} onRetry={() => undefined} onBack={() => undefined}>
        <ThrowingScene />
      </SceneErrorBoundary>,
    );
    expect(onError).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert').textContent).toContain('此刻无法开启星盘');
  });
});
