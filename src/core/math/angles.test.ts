import { describe, expect, it } from 'vitest';
import { deg2rad, rad2deg, wrapToPi } from './angles';

describe('angles', () => {
  it('convierte grados y radianes', () => {
    expect(deg2rad(180)).toBeCloseTo(Math.PI, 12);
    expect(rad2deg(Math.PI / 2)).toBeCloseTo(90, 12);
    expect(rad2deg(deg2rad(37.5))).toBeCloseTo(37.5, 12);
  });

  it('envuelve al intervalo (-π, π]', () => {
    expect(wrapToPi(0)).toBe(0);
    expect(wrapToPi(Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapToPi(-Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapToPi(3 * Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrapToPi(deg2rad(270))).toBeCloseTo(deg2rad(-90), 12);
    expect(wrapToPi(deg2rad(-450))).toBeCloseTo(deg2rad(-90), 12);
  });
});
