import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { StartupAssetState } from '../../hooks/useStartupAssets';
import { StartupGate } from './StartupGate';

function makeAssets(patch?: Partial<StartupAssetState>): StartupAssetState {
  return {
    status: 'loading',
    loaded: 2,
    total: 6,
    retry: () => undefined,
    fail: () => undefined,
    ...patch,
  };
}

describe('StartupGate', () => {
  it('显示真实资源数量和百分比', () => {
    render(<StartupGate assets={makeAssets()} ready={false} onRetry={() => undefined} />);
    const progress = screen.getByRole('progressbar', { name: '重要资源加载进度' }) as HTMLProgressElement;
    expect(progress.value).toBe(2);
    expect(progress.max).toBe(6);
    expect(screen.getByText('33%')).toBeTruthy();
  });

  it('全部资源完成后淡出，且不允许背景重新拦截', () => {
    const { container } = render(
      <StartupGate assets={makeAssets({ status: 'ready', loaded: 6 })} ready onRetry={() => undefined} />,
    );
    const gate = container.querySelector('.startup-curtain') as HTMLElement;
    expect(gate.className).toContain('is-hidden');
    expect(gate.getAttribute('aria-hidden')).toBe('true');
  });

  it('资源失败时展示重试入口', () => {
    const retry = vi.fn();
    render(<StartupGate assets={makeAssets({ status: 'error', loaded: 2 })} ready={false} onRetry={retry} />);
    expect(screen.getByRole('alert').textContent).toContain('部分牌面未能抵达');
    fireEvent.click(screen.getByRole('button', { name: '重新开启档案' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
