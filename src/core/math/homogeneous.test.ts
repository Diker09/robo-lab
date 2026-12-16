import { describe, expect, it } from 'vitest';
import { deg2rad, rad2deg } from './angles';
import {
  fromRotationPosition, identity4, invert4, mul3, mul4, rotationAngle, rotX, rotY, rotZ, transformPoint,
} from './homogeneous';

const close = (a: number[][], b: number[][]) => a.forEach((row, i) => row.forEach((v, j) => expect(v).toBeCloseTo(b[i][j], 12)));

describe('transformaciones homogéneas', () => {
  it('Rz(90°) lleva x a y (a mano)', () => {
    const p = transformPoint(fromRotationPosition(rotZ(deg2rad(90)), { x: 0, y: 0, z: 0 }), { x: 1, y: 0, z: 0 });
    expect(p.x).toBeCloseTo(0, 12);
    expect(p.y).toBeCloseTo(1, 12);
  });

  it('rotación 30° en z más traslación (a mano)', () => {
    const t = fromRotationPosition(rotZ(deg2rad(30)), { x: 1, y: 0.5, z: 0 });
    const p = transformPoint(t, { x: 0.3, y: 0.1, z: 0.2 });
    const c = Math.cos(deg2rad(30));
    const s = Math.sin(deg2rad(30));
    expect(p.x).toBeCloseTo(1 + 0.3 * c - 0.1 * s, 12);
    expect(p.y).toBeCloseTo(0.5 + 0.3 * s + 0.1 * c, 12);
    expect(p.z).toBeCloseTo(0.2, 12);
  });

  it('T·T⁻¹ = I para transformaciones arbitrarias', () => {
    for (let k = 0; k < 50; k++) {
      const r = mul3(mul3(rotZ(k * 0.37), rotY(k * 0.21 - 1)), rotX(k * 0.13 + 0.5));
      const t = fromRotationPosition(r, { x: k * 0.1, y: -k * 0.05, z: 2 - k * 0.03 });
      close(mul4(t, invert4(t)), identity4());
      close(mul4(invert4(t), t), identity4());
    }
  });

  it('ángulo equivalente: Rz(90°)·Rx(90°) gira 120° (a mano)', () => {
    expect(rad2deg(rotationAngle(mul3(rotZ(deg2rad(90)), rotX(deg2rad(90)))))).toBeCloseTo(120, 10);
    expect(rotationAngle(rotY(0))).toBe(0);
    expect(rad2deg(rotationAngle(rotY(Math.PI)))).toBeCloseTo(180, 6);
  });
});
