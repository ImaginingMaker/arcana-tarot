import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  ArrowRightIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CloseIcon,
  FistIcon,
  MinusIcon,
  PinchIcon,
  PlusIcon,
  SettingsIcon,
  SparkIcon,
  SwipeIcon,
} from './icons';

const ICONS = {
  ArrowRightIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronUpIcon,
  CloseIcon,
  FistIcon,
  MinusIcon,
  PinchIcon,
  PlusIcon,
  SettingsIcon,
  SparkIcon,
  SwipeIcon,
};

describe('统一图标库', () => {
  it('所有图标共享 20×20 网格、线性描边与装饰性无障碍属性', () => {
    for (const [name, Icon] of Object.entries(ICONS)) {
      const { container, unmount } = render(<Icon />);
      const svg = container.querySelector('svg');
      expect(svg, name).toBeTruthy();
      expect(svg?.getAttribute('viewBox'), name).toBe('0 0 20 20');
      expect(svg?.getAttribute('class'), name).toContain('icon');
      expect(svg?.getAttribute('stroke'), name).toBe('currentColor');
      expect(svg?.getAttribute('stroke-linecap'), name).toBe('round');
      expect(svg?.getAttribute('aria-hidden'), name).toBe('true');
      expect(svg?.textContent, name).toBe('');
      expect(svg?.querySelectorAll('path, circle').length, name).toBeGreaterThan(0);
      unmount();
    }
  });

  it('支持自定义尺寸与叠加类名，同时保留统一 icon 类', () => {
    const { container } = render(<CloseIcon size={16} className="settings-center__close-icon" strokeWidth={2} />);
    const svg = container.querySelector('svg');
    expect(svg?.getAttribute('width')).toBe('16');
    expect(svg?.getAttribute('height')).toBe('16');
    expect(svg?.getAttribute('stroke-width')).toBe('2');
    expect(svg?.getAttribute('class')).toBe('icon settings-center__close-icon');
  });
});
