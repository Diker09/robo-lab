import { describe, expect, it } from 'vitest';
import { deg2rad, wrapToPi } from '../math/angles';
import { det } from '../math/vec3';
import {
  forwardKinematics,
  inverseKinematics,
  isPoseReachable,
  jacobian,
  jacobianDeterminant,
  workspaceRadii,
  wristPoint,
  type Joints3R,
  type Serial3RParams,
} from './serial3r';

const P: Serial3RParams = { l1: 1.0, l2: 0.8, l3: 0.3 };

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const task = (q: Joints3R) => {
  const f = forwardKinematics(P, q);
  return [f.effector.x, f.effector.y, q.q1 + q.q2 + q.q3];
};

describe('3R — cinemática directa (valores a mano)', () => {
  it('q = (0,0,0): brazo extendido sobre +X, φ = 0', () => {
    const f = forwardKinematics(P, { q1: 0, q2: 0, q3: 0 });
    expect(f.j2.x).toBeCloseTo(1.0, 12);
    expect(f.j3.x).toBeCloseTo(1.8, 12);
    expect(f.effector.x).toBeCloseTo(2.1, 12);
    expect(f.effector.y).toBeCloseTo(0, 12);
    expect(f.phi).toBeCloseTo(0, 12);
  });

  it('q = (90°, −90°, 90°): codo en (0,1), muñeca en (0.8,1), punta en (0.8,1.3), φ = 90°', () => {
    const f = forwardKinematics(P, { q1: deg2rad(90), q2: deg2rad(-90), q3: deg2rad(90) });
    expect(f.j2.x).toBeCloseTo(0, 12);
    expect(f.j2.y).toBeCloseTo(1, 12);
    expect(f.j3.x).toBeCloseTo(0.8, 12);
    expect(f.j3.y).toBeCloseTo(1, 12);
    expect(f.effector.x).toBeCloseTo(0.8, 12);
    expect(f.effector.y).toBeCloseTo(1.3, 12);
    expect(f.phi).toBeCloseTo(Math.PI / 2, 12);
  });

  it('q = (0, 90°, 90°): el eslabón 3 regresa hacia −X', () => {
    const f = forwardKinematics(P, { q1: 0, q2: deg2rad(90), q3: deg2rad(90) });
    expect(f.effector.x).toBeCloseTo(0.7, 12);
    expect(f.effector.y).toBeCloseTo(0.8, 12);
    expect(Math.abs(f.phi)).toBeCloseTo(Math.PI, 12);
  });

  it('cada eslabón conserva su longitud', () => {
    const r = rng(11);
    for (let i = 0; i < 200; i++) {
      const q = { q1: (r() - 0.5) * 8, q2: (r() - 0.5) * 8, q3: (r() - 0.5) * 8 };
      const f = forwardKinematics(P, q);
      expect(Math.hypot(f.j2.x, f.j2.y)).toBeCloseTo(P.l1, 10);
      expect(Math.hypot(f.j3.x - f.j2.x, f.j3.y - f.j2.y)).toBeCloseTo(P.l2, 10);
      expect(Math.hypot(f.effector.x - f.j3.x, f.effector.y - f.j3.y)).toBeCloseTo(P.l3, 10);
    }
  });
});

describe('3R — espacio de trabajo', () => {
  it('radios: [max(0, l_mayor − resto), suma]', () => {
    expect(workspaceRadii(P).rMax).toBeCloseTo(2.1, 12);
    expect(workspaceRadii(P).rMin).toBeCloseTo(0, 12); // 1.0 < 0.8 + 0.3
    const q = workspaceRadii({ l1: 2, l2: 0.5, l3: 0.3 });
    expect(q.rMin).toBeCloseTo(1.2, 12);
  });

  it('la muñeca es el efector retrocedido l3 según φ', () => {
    const w = wristPoint(P, { x: 1, y: 1, phi: Math.PI / 2 });
    expect(w.x).toBeCloseTo(1, 12);
    expect(w.y).toBeCloseTo(0.7, 12);
  });
});

describe('3R — cinemática inversa', () => {
  it('ida y vuelta FK(IK(x,y,φ)) en ambas ramas (500 poses)', () => {
    const r = rng(5);
    let checked = 0;
    for (let i = 0; i < 500; i++) {
      const q = { q1: (r() - 0.5) * 2 * Math.PI, q2: (r() - 0.5) * 2 * Math.PI, q3: (r() - 0.5) * 2 * Math.PI };
      const f = forwardKinematics(P, q);
      const t = { x: f.effector.x, y: f.effector.y, phi: f.phi };
      for (const b of ['sin-q2-pos', 'sin-q2-neg'] as const) {
        const res = inverseKinematics(P, t, b);
        expect(res.ok).toBe(true);
        if (!res.ok) continue;
        const g = forwardKinematics(P, res.joints);
        expect(g.effector.x).toBeCloseTo(t.x, 9);
        expect(g.effector.y).toBeCloseTo(t.y, 9);
        expect(Math.abs(wrapToPi(g.phi - t.phi))).toBeLessThan(1e-9);
        if (b === 'sin-q2-pos') expect(Math.sin(res.joints.q2)).toBeGreaterThanOrEqual(-1e-12);
        else expect(Math.sin(res.joints.q2)).toBeLessThanOrEqual(1e-12);
        checked++;
      }
    }
    expect(checked).toBe(1000);
  });

  it('recupera los ángulos originales con la rama correcta', () => {
    const q = { q1: deg2rad(20), q2: deg2rad(70), q3: deg2rad(-40) };
    const f = forwardKinematics(P, q);
    const res = inverseKinematics(P, { x: f.effector.x, y: f.effector.y, phi: f.phi }, 'sin-q2-pos');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.joints.q1).toBeCloseTo(q.q1, 10);
      expect(res.joints.q2).toBeCloseTo(q.q2, 10);
      expect(res.joints.q3).toBeCloseTo(q.q3, 10);
    }
  });

  it('caso a mano: (x, y, φ) = (1.8, 0.3, 90°) → q = (0, 0, 90°)', () => {
    const res = inverseKinematics(P, { x: 1.8, y: 0.3, phi: Math.PI / 2 });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.joints.q1).toBeCloseTo(0, 6);
      expect(res.joints.q2).toBeCloseTo(0, 6);
      expect(res.joints.q3).toBeCloseTo(Math.PI / 2, 6);
    }
  });

  it('fuera de alcance: la posición sí es alcanzable pero no con esa orientación', () => {
    // (2.0, 0) está dentro del radio 2.1, pero con φ = 180° la muñeca queda en x = 2.3 > l1 + l2.
    const t = { x: 2.0, y: 0, phi: Math.PI };
    expect(isPoseReachable(P, t)).toBe(false);
    expect(inverseKinematics(P, t)).toEqual({ ok: false, reason: 'out-of-reach' });
    expect(isPoseReachable(P, { x: 2.0, y: 0, phi: 0 })).toBe(true);
  });

  it('fuera de alcance: más lejos que l1 + l2 + l3 y parámetros inválidos', () => {
    expect(inverseKinematics(P, { x: 3, y: 0, phi: 0 })).toEqual({ ok: false, reason: 'out-of-reach' });
    expect(inverseKinematics(P, { x: NaN, y: 0, phi: 0 })).toEqual({ ok: false, reason: 'out-of-reach' });
    expect(inverseKinematics({ l1: 1, l2: -1, l3: 1 }, { x: 1, y: 0, phi: 0 })).toEqual({ ok: false, reason: 'invalid-params' });
  });
});

describe('3R — jacobiano', () => {
  it('coincide con diferencias finitas centrales', () => {
    const r = rng(9);
    const h = 1e-6;
    for (let i = 0; i < 50; i++) {
      const q = { q1: (r() - 0.5) * 6, q2: (r() - 0.5) * 6, q3: (r() - 0.5) * 6 };
      const J = jacobian(P, q);
      const keys = ['q1', 'q2', 'q3'] as const;
      keys.forEach((k, col) => {
        const fp = task({ ...q, [k]: q[k] + h });
        const fm = task({ ...q, [k]: q[k] - h });
        for (let row = 0; row < 3; row++) expect(J[row][col]).toBeCloseTo((fp[row] - fm[row]) / (2 * h), 6);
      });
    }
  });

  it('det J = l1 l2 sin q2, independiente de q3 y de l3', () => {
    const r = rng(13);
    for (let i = 0; i < 50; i++) {
      const q = { q1: (r() - 0.5) * 6, q2: (r() - 0.5) * 6, q3: (r() - 0.5) * 6 };
      expect(det(jacobian(P, q))).toBeCloseTo(jacobianDeterminant(P, q), 10);
    }
    expect(jacobianDeterminant(P, { q1: 1, q2: 0, q3: 2 })).toBeCloseTo(0, 12);
    expect(jacobianDeterminant(P, { q1: 1, q2: Math.PI, q3: 2 })).toBeCloseTo(0, 12);
  });
});
