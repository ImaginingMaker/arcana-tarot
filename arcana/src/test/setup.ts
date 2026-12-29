import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

interface MockGradient {
  addColorStop: (offset: number, color: string) => void;
}

/**
 * jsdom has no 2D canvas implementation. Procedural textures draw on a 2D canvas
 * (gradients, arcs, lines, text), so a lightweight recording context is enough to
 * exercise the texture modules without a native canvas package.
 */
function createRecordingContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ops: string[] = [];
  const gradient: MockGradient = { addColorStop: () => undefined };
  const record =
    (name: string) =>
    (..._args: unknown[]) => {
      ops.push(name);
    };
  const ctx = {
    canvas,
    fillStyle: '' as string | CanvasGradient,
    strokeStyle: '' as string | CanvasGradient,
    lineWidth: 1,
    globalAlpha: 1,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    fillRect: record('fillRect'),
    beginPath: record('beginPath'),
    arc: record('arc'),
    stroke: record('stroke'),
    fill: record('fill'),
    moveTo: record('moveTo'),
    lineTo: record('lineTo'),
    save: record('save'),
    restore: record('restore'),
    translate: record('translate'),
    rotate: record('rotate'),
    fillText: record('fillText'),
    closePath: record('closePath'),
    createRadialGradient: () => gradient as unknown as CanvasGradient,
    createLinearGradient: () => gradient as unknown as CanvasGradient,
    __ops: ops,
  };
  return ctx as unknown as CanvasRenderingContext2D;
}

const contextCache = new WeakMap<HTMLCanvasElement, CanvasRenderingContext2D>();
const originalGetContext = HTMLCanvasElement.prototype.getContext;

HTMLCanvasElement.prototype.getContext = function patchedGetContext(
  this: HTMLCanvasElement,
  contextId: string,
  ...args: unknown[]
) {
  if (contextId === '2d') {
    let context = contextCache.get(this);
    if (!context) {
      context = createRecordingContext(this);
      contextCache.set(this, context);
    }
    return context;
  }
  return originalGetContext.call(this, contextId as '2d', ...args);
} as typeof HTMLCanvasElement.prototype.getContext;

afterEach(() => {
  cleanup();
  document.body.style.cursor = '';
});
