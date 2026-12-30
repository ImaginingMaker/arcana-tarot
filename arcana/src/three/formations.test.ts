import { describe, expect, it } from 'vitest';
import { CARD_STACK_GAP } from '../config';
import { SHUFFLE_STYLE_IDS } from '../data/shuffleStyles';
import { SPREADS } from '../data/spreads';
import type { StackAnchor } from './formations';
import { fanTransform, shuffleTransform, stackTransform } from './formations';

const ANCHOR: StackAnchor = { x: -0.95, y: 0.05, z: 0.5, rx: 0.08, ry: -0.42, rz: 0.02 };
const CENTER_ANCHOR: StackAnchor = { x: 0, y: 0.1, z: 0.35, rx: 0.06, ry: 0, rz: 0 };

describe('stackTransform', () => {
  it('is deterministic and remains near the anchor', () => {
    const a = stackTransform(12, 78, ANCHOR);
    const b = stackTransform(12, 78, ANCHOR);
    expect(a).toEqual(b);
    expect(Math.abs(a.pos[0] - ANCHOR.x)).toBeLessThanOrEqual(0.016);
    expect(Math.abs(a.pos[1] - ANCHOR.y)).toBeLessThanOrEqual(0.016);
    expect(Math.abs(a.rot[0] - ANCHOR.rx)).toBeLessThanOrEqual(0.016);
    expect(a.rot[1]).toBe(ANCHOR.ry);
    expect(Math.abs(a.rot[2] - ANCHOR.rz)).toBeLessThanOrEqual(0.016);
    expect(a.scale).toBe(1);
  });

  it('stacks cards along z evenly across the deck', () => {
    const first = stackTransform(0, 78, CENTER_ANCHOR);
    const last = stackTransform(77, 78, CENTER_ANCHOR);
    expect(last.pos[2] - first.pos[2]).toBeCloseTo(77 * CARD_STACK_GAP, 5);
    const middle = stackTransform(39, 78, CENTER_ANCHOR);
    expect(middle.pos[2]).toBeCloseTo(CENTER_ANCHOR.z, 5);
    const beforeMiddle = stackTransform(38, 78, CENTER_ANCHOR);
    expect(beforeMiddle.pos[2]).toBeCloseTo(CENTER_ANCHOR.z - CARD_STACK_GAP, 5);
  });
});

describe('fanTransform', () => {
  const layout = SPREADS.three.fan;

  it('centres a single card on the fan pivot', () => {
    const single = fanTransform(0, 1, layout);
    expect(single.pos[0]).toBeCloseTo(0, 8);
    expect(single.pos[1]).toBeCloseTo(layout.pivotY + layout.radius, 8);
    expect(single.pos[2]).toBeCloseTo(layout.z, 8);
    expect(single.rot[2]).toBeCloseTo(0, 8);
    expect(single.scale).toBe(layout.scale);
  });

  it('spreads cards symmetrically across the arc', () => {
    const left = fanTransform(0, 78, layout);
    const right = fanTransform(77, 78, layout);
    const center = fanTransform(38.5, 78, layout);
    expect(left.pos[0]).toBeCloseTo(-right.pos[0], 6);
    expect(left.pos[1]).toBeCloseTo(right.pos[1], 6);
    expect(left.rot[2]).toBeCloseTo(-right.rot[2], 6);
    expect(left.pos[0]).toBeLessThan(center.pos[0]);
    expect(right.pos[0]).toBeGreaterThan(center.pos[0]);
    expect(center.pos[0]).toBeCloseTo(0, 6);
    expect(left.pos[1]).toBeLessThan(center.pos[1]);
    expect(left.pos[2]).toBeLessThan(right.pos[2]);
  });

  it('follows the celtic fan layout', () => {
    const celtic = SPREADS.celtic.fan;
    const mid = fanTransform(38.5, 78, celtic);
    expect(mid.scale).toBe(celtic.scale);
    expect(mid.pos[1]).toBeCloseTo(celtic.pivotY + celtic.radius, 8);
  });
});

describe('shuffleTransform', () => {
  it('starts and ends exactly on the stack formation', () => {
    for (const index of [0, 13, 39, 77]) {
      const stack = stackTransform(index, 78, CENTER_ANCHOR);
      const start = shuffleTransform(index, 78, 0, CENTER_ANCHOR);
      expect(start.pos[0]).toBeCloseTo(stack.pos[0], 6);
      expect(start.pos[1]).toBeCloseTo(stack.pos[1], 6);
      expect(start.pos[2]).toBeCloseTo(stack.pos[2], 6);
      expect(start.rot[2]).toBeCloseTo(stack.rot[2], 6);
      expect(start.scale).toBeCloseTo(1, 6);

      const end = shuffleTransform(index, 78, 1, CENTER_ANCHOR);
      expect(end.pos[0]).toBeCloseTo(stack.pos[0], 5);
      expect(end.pos[1]).toBeCloseTo(stack.pos[1], 5);
      expect(end.pos[2]).toBeCloseTo(stack.pos[2], 5);
      expect(end.scale).toBeCloseTo(1, 5);
    }
  });

  it('produces finite transforms throughout the choreography', () => {
    for (const t of [0, 0.05, 0.2, 0.4, 0.55, 0.7, 0.85, 0.95, 1]) {
      for (let index = 0; index < 78; index += 1) {
        const tf = shuffleTransform(index, 78, t, CENTER_ANCHOR);
        for (const value of [...tf.pos, ...tf.rot, tf.scale]) {
          expect(Number.isFinite(value)).toBe(true);
        }
        expect(tf.scale).toBeGreaterThan(0);
        expect(Math.abs(tf.pos[0])).toBeLessThan(5);
        expect(Math.abs(tf.pos[1])).toBeLessThan(4.5);
        expect(Math.abs(tf.pos[2])).toBeLessThan(4);
      }
    }
  });

  it('lifts cards off the stack into orbiting rings at mid-shuffle', () => {
    let lifted = 0;
    for (let index = 0; index < 78; index += 1) {
      const tf = shuffleTransform(index, 78, 0.4, CENTER_ANCHOR);
      const distance = Math.hypot(tf.pos[0] - CENTER_ANCHOR.x, tf.pos[1] - CENTER_ANCHOR.y);
      if (distance > 0.8) lifted += 1;
    }
    expect(lifted).toBeGreaterThan(70);
  });

  it('deals with a different deck size', () => {
    const deckSize = 73;
    for (let index = 0; index < deckSize; index += 1) {
      const tf = shuffleTransform(index, deckSize, 0.5, CENTER_ANCHOR);
      expect(Number.isFinite(tf.pos[0])).toBe(true);
      expect(Number.isFinite(tf.rot[2])).toBe(true);
    }
  });

  it('each selectable style starts and ends on the same stack', () => {
    for (const style of SHUFFLE_STYLE_IDS) {
      for (const index of [0, 13, 39, 77]) {
        const stack = stackTransform(index, 78, CENTER_ANCHOR);
        const start = shuffleTransform(index, 78, 0, CENTER_ANCHOR, style);
        const end = shuffleTransform(index, 78, 1, CENTER_ANCHOR, style);
        for (const axis of [0, 1, 2] as const) {
          expect(start.pos[axis], style).toBeCloseTo(stack.pos[axis], 5);
          expect(end.pos[axis], style).toBeCloseTo(stack.pos[axis], 4);
        }
        expect(start.rot[2], style).toBeCloseTo(stack.rot[2], 5);
        expect(end.scale, style).toBeCloseTo(1, 4);
      }
    }
  });

  it('all styles keep cards finite, visible and inside the stage', () => {
    for (const style of SHUFFLE_STYLE_IDS) {
      for (const t of [0, 0.08, 0.2, 0.35, 0.5, 0.65, 0.8, 0.92, 1]) {
        for (let index = 0; index < 78; index += 1) {
          const tf = shuffleTransform(index, 78, t, CENTER_ANCHOR, style);
          for (const value of [...tf.pos, ...tf.rot, tf.scale]) expect(Number.isFinite(value), style).toBe(true);
          expect(tf.scale, style).toBeGreaterThan(0);
          expect(Math.abs(tf.pos[0]), style).toBeLessThan(4.2);
          expect(Math.abs(tf.pos[1]), style).toBeLessThan(4.2);
          expect(Math.abs(tf.pos[2]), style).toBeLessThan(3.5);
        }
      }
    }
  });

  it('produces visibly different choreography for every style', () => {
    const snapshots = SHUFFLE_STYLE_IDS.map((style) => {
      let lifted = 0;
      const sample = [0, 17, 39, 60].map((index) => {
        const tf = shuffleTransform(index, 78, 0.4, CENTER_ANCHOR, style);
        const distance = Math.hypot(tf.pos[0] - CENTER_ANCHOR.x, tf.pos[1] - CENTER_ANCHOR.y);
        if (distance > 0.8) lifted += 1;
        return [...tf.pos, ...tf.rot].map((value) => Number(value.toFixed(2)));
      });
      return { style, lifted, sample };
    });
    for (const snapshot of snapshots) expect(snapshot.lifted, snapshot.style).toBeGreaterThanOrEqual(3);
    expect(new Set(snapshots.map((snapshot) => JSON.stringify(snapshot.sample))).size).toBe(SHUFFLE_STYLE_IDS.length);
  });
});
