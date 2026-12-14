import { describe, expect, it } from 'vitest';
import { det } from '../math/vec3';
import {
  forwardKinematics,
  inverseKinematics,
  jacobian,
  jointsWithinStroke,
  workspaceBox,
  type CartesianParams,
  type JointsCartesian,
} from './cartesian';

const P: CartesianParams = { origin: { x: 0.1, y: -0.2, z: 0.05 }, stroke: { x: 0.6, y: 0.4, z: 0.3 } };

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Cartesiano — cinemática directa (valores a mano)', () => {
  it('home: d = 0 → la punta está en origin', () => {
    expect(forwardKinematics(P, { d1: 0, d2: 0, d3: 0 }).effector).toEqual(P.origin);
  });
  it('d = (0.3, 0.1, 0.2) → (0.4, −0.1, 0.25)', () => {
    const e = forwardKinematics(P, { d1: 0.3, d2: 0.1, d3: 0.2 }).effector;
    expect(e.x).toBeCloseTo(0.4, 12);
    expect(e.y).toBeCloseTo(-0.1, 12);
    expect(e.z).toBeCloseTo(0.25, 12);
  });
  it('caja de trabajo [origin, origin + carrera]', () => {
    const b = workspaceBox(P);
    expect(b.min).toEqual(P.origin);
    expect(b.max.x).toBeCloseTo(0.7, 12);
    expect(b.max.y).toBeCloseTo(0.2, 12);
    expect(b.max.z).toBeCloseTo(0.35, 12);
  });
});

describe('Cartesiano — cinemática inversa', () => {
  it('ida y vuelta FK(IK(p)) = p dentro de la caja (300 puntos), solución única', () => {
    const r = rng(31);
    for (let i = 0; i < 300; i++) {
      const q: JointsCartesian = { d1: r() * 0.6, d2: r() * 0.4, d3: r() * 0.3 };
      const t = forwardKinematics(P, q).effector;
      const res = inverseKinematics(P, t);
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      expect(res.joints.d1).toBeCloseTo(q.d1, 12);
      expect(res.joints.d2).toBeCloseTo(q.d2, 12);
      expect(res.joints.d3).toBeCloseTo(q.d3, 12);
      expect(jointsWithinStroke(P, res.joints)).toBe(true);
      const back = forwardKinematics(P, res.joints).effector;
      expect(back.x).toBeCloseTo(t.x, 12);
      expect(back.y).toBeCloseTo(t.y, 12);
      expect(back.z).toBeCloseTo(t.z, 12);
    }
  });

  it('fuera de alcance: informa qué ejes salen de su carrera', () => {
    expect(inverseKinematics(P, { x: 0.8, y: 0, z: 0.1 })).toEqual({ ok: false, reason: 'out-of-reach', axes: ['x'] });
    expect(inverseKinematics(P, { x: 0.0, y: 0.3, z: 0.0 })).toEqual({ ok: false, reason: 'out-of-reach', axes: ['x', 'y', 'z'] });
    expect(inverseKinematics(P, { x: 0.2, y: 0, z: NaN })).toEqual({ ok: false, reason: 'out-of-reach', axes: ['z'] });
    expect(inverseKinematics({ ...P, stroke: { x: 0, y: 1, z: 1 } }, P.origin)).toEqual({ ok: false, reason: 'invalid-params' });
  });

  it('los bordes de la caja son alcanzables', () => {
    expect(inverseKinematics(P, workspaceBox(P).max).ok).toBe(true);
    expect(inverseKinematics(P, workspaceBox(P).min).ok).toBe(true);
  });
});

describe('Cartesiano — jacobiano', () => {
  it('coincide con diferencias finitas (identidad) y det = 1', () => {
    const q = { d1: 0.2, d2: 0.1, d3: 0.15 };
    const h = 1e-6;
    const J = jacobian();
    (['d1', 'd2', 'd3'] as const).forEach((k, col) => {
      const fp = forwardKinematics(P, { ...q, [k]: q[k] + h }).effector;
      const fm = forwardKinematics(P, { ...q, [k]: q[k] - h }).effector;
      const num = [(fp.x - fm.x) / (2 * h), (fp.y - fm.y) / (2 * h), (fp.z - fm.z) / (2 * h)];
      for (let row = 0; row < 3; row++) expect(J[row][col]).toBeCloseTo(num[row], 6);
    });
    expect(det(J)).toBe(1);
  });
});
