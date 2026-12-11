import { describe, expect, it } from 'vitest';
import { layoutRotation } from './layoutRotation';

describe('layout rotation of asymmetric corner-origin pieces', () => {
  it.each([0, 90, 180, 270])('keeps the footprint anchored at %i degrees', (angle) => {
    const swapped = angle === 90 || angle === 270;
    const width = swapped ? 20 : 50;
    const depth = swapped ? 50 : 20;
    const turn = layoutRotation(angle, width, depth);
    const transform = (x: number, z: number) => [
      x * Math.cos(turn.angle) + z * Math.sin(turn.angle) + turn.x,
      -x * Math.sin(turn.angle) + z * Math.cos(turn.angle) + turn.z
    ];
    const corners = [[0, 0], [50, 0], [0, -20], [50, -20]].map(([x, z]) => transform(x, z));
    expect(Math.min(...corners.map(p => p[0]))).toBeCloseTo(0);
    expect(Math.max(...corners.map(p => p[0]))).toBeCloseTo(width);
    expect(Math.min(...corners.map(p => p[1]))).toBeCloseTo(-depth);
    expect(Math.max(...corners.map(p => p[1]))).toBeCloseTo(0);
    // A distinctive feature at the original corner must visit all four corners.
    const expected = [[0, 0], [20, 0], [50, -20], [0, -50]][angle / 90];
    expect(transform(0, 0)).toEqual(expected);
  });
});
