import { describe, expect, it } from 'vitest';
import { det, dist3 } from './vec3';

describe('vec3 y determinante', () => {
  it('distancia euclidiana', () => {
    expect(dist3({ x: 0, y: 0, z: 0 }, { x: 1, y: 2, z: 2 })).toBeCloseTo(3, 12);
  });
  it('determinantes calculados a mano', () => {
    expect(det([[2]])).toBe(2);
    expect(det([[1, 2], [3, 4]])).toBeCloseTo(-2, 12);
    expect(det([[0, 1, 0], [1, 0, 0], [0, 0, 1]])).toBeCloseTo(-1, 12);
    expect(det([[2, 0, 1], [1, 3, 2], [1, 1, 2]])).toBeCloseTo(6, 12);
    expect(det([[1, 2], [2, 4]])).toBe(0);
  });
});
