import { Component, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { BrandMark } from './Ornaments';

interface SceneFallbackProps {
  onRetry: () => void;
  onBack: () => void;
  onUnavailable?: () => void;
}

export function SceneFallback({ onRetry, onBack, onUnavailable }: SceneFallbackProps) {
  const [dismissed, setDismissed] = useState(false);
  useEffect(() => onUnavailable?.(), [onUnavailable]);
  if (dismissed) return null;

  return (
    <div className="scene-fallback" role="alert">
      <BrandMark className="scene-fallback__mark" />
      <p className="eyebrow">古牌仍可指引</p>
      <h2>此刻无法开启星盘</h2>
      <p>设备或浏览器未能启动 3D 渲染。你仍然可以抽取牌面、阅读牌义。</p>
      <div className="scene-fallback__actions">
        <button type="button" className="btn btn--ghost btn--sm" onClick={onBack}>
          返回牌组
        </button>
        <button type="button" className="btn btn--gold btn--sm" onClick={onRetry}>
          重新开启星盘
        </button>
        <button type="button" className="btn btn--text btn--sm" onClick={() => setDismissed(true)}>
          继续静态抽牌
        </button>
      </div>
    </div>
  );
}

interface BoundaryProps extends SceneFallbackProps {
  children: ReactNode;
  onError: () => void;
}

interface BoundaryState {
  failed: boolean;
}

export class SceneErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  componentDidCatch(_error: Error) {
    this.props.onError();
  }

  render() {
    if (this.state.failed) {
      return <SceneFallback onRetry={this.props.onRetry} onBack={this.props.onBack} />;
    }
    return this.props.children;
  }
}
