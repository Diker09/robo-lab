import { describe, expect, it } from 'vitest';
import { deg2rad, wrapToPi } from '../math/angles';
import { det } from '../math/vec3';
import {
  forwardKinematics,
  inverseKinematics,
  jacobian,
  jacobianDeterminant,
  validateParams,
  workspace,
  type JointsScara,
  type ScaraParams,
} from './scara';

const P: ScaraParams = { l1: 0.4, l2: 0.3, h: 0.5, dMin: 0, dMax: 0.2 };

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const task = (q: JointsScara) => {
  const f = forwardKinematics(P, q);
  return [f.effector.x, f.effector.y, f.effector.z, q.q1 + q.q2 + q.q4];
};

describe('SCARA — cinemática directa (valores a mano)', () => {
  it('q = 0, d3 = 0: brazo extendido sobre +X a la altura h', () => {
    const f = forwardKinematics(P, { q1: 0, q2: 0, d3: 0, q4: 0 });
    expect(f.elbow).toEqual({ x: 0.4, y: 0, z: 0.5 });
    expect(f.effector.x).toBeCloseTo(0.7, 12);
    expect(f.effector.y).toBeCloseTo(0, 12);
    expect(f.effector.z).toBeCloseTo(0.5, 12);
    expect(f.psi).toBeCloseTo(0, 12);
  });

  it('q1 = 90°, q2 = −90°, d3 = 0.15, q4 = 30°: punta en (0.3, 0.4, 0.35), ψ = 30°', () => {
    const f = forwardKinematics(P, { q1: deg2rad(90), q2: deg2rad(-90), d3: 0.15, q4: deg2rad(30) });
    expect(f.elbow.x).toBeCloseTo(0, 12);
    expect(f.elbow.y).toBeCloseTo(0.4, 12);
    expect(f.effector.x).toBeCloseTo(0.3, 12);
    expect(f.effector.y).toBeCloseTo(0.4, 12);
    expect(f.effector.z).toBeCloseTo(0.35, 12);
    expect(f.psi).toBeCloseTo(deg2rad(30), 12);
  });

  it('la herramienta queda siempre en la vertical del extremo del brazo 2', () => {
    const r = rng(2);
    for (let i = 0; i < 100; i++) {
      const q = { q1: (r() - 0.5) * 6, q2: (r() - 0.5) * 6, d3: r() * 0.2, q4: (r() - 0.5) * 6 };
      const f = forwardKinematics(P, q);
      expect(f.effector.x).toBe(f.quill.x);
      expect(f.effector.y).toBe(f.quill.y);
      expect(f.quill.z - f.effector.z).toBeCloseTo(q.d3, 12);
      expect(Math.hypot(f.elbow.x, f.elbow.y)).toBeCloseTo(P.l1, 10);
    }
  });
});

describe('SCARA — espacio de trabajo y parámetros', () => {
  it('cilindro hueco: r ∈ [0.1, 0.7], z ∈ [0.3, 0.5]', () => {
    const w = workspace(P);
    expect(w.rMin).toBeCloseTo(0.1, 12);
    expect(w.rMax).toBeCloseTo(0.7, 12);
    expect(w.zMin).toBeCloseTo(0.3, 12);
    expect(w.zMax).toBeCloseTo(0.5, 12);
  });
  it('rechaza carreras invertidas y longitudes no positivas', () => {
    expect(validateParams(P)).toBe(true);
    expect(validateParams({ ...P, dMax: 0 })).toBe(false);
    expect(validateParams({ ...P, l2: 0 })).toBe(false);
  });
});

describe('SCARA — cinemática inversa', () => {
  it('ida y vuelta FK(IK(x,y,z,ψ)) en ambas ramas (400 poses)', () => {
    const r = rng(17);
    for (let i = 0; i < 400; i++) {
      const q = { q1: (r() - 0.5) * 2 * Math.PI, q2: (r() - 0.5) * 2 * Math.PI, d3: r() * 0.2, q4: (r() - 0.5) * 2 * Math.PI };
      const f = forwardKinematics(P, q);
      const t = { ...f.effector, psi: f.psi };
      for (const b of ['right', 'left'] as const) {
        const res = inverseKinematics(P, t, b);
        expect(res.ok).toBe(true);
        if (!res.ok) continue;
        const g = forwardKinematics(P, res.joints);
        expect(g.effector.x).toBeCloseTo(t.x, 9);
        expect(g.effector.y).toBeCloseTo(t.y, 9);
        expect(g.effector.z).toBeCloseTo(t.z, 12);
        expect(Math.abs(wrapToPi(g.psi - t.psi))).toBeLessThan(1e-9);
        if (b === 'right') expect(Math.sin(res.joints.q2)).toBeGreaterThanOrEqual(-1e-12);
        else expect(Math.sin(res.joints.q2)).toBeLessThanOrEqual(1e-12);
      }
    }
  });

  it('caso a mano: (0.3, 0.4, 0.35, 30°) rama izquierda → (90°, −90°, 0.15, 30°)', () => {
    const res = inverseKinematics(P, { x: 0.3, y: 0.4, z: 0.35, psi: deg2rad(30) }, 'left');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.joints.q1).toBeCloseTo(deg2rad(90), 10);
      expect(res.joints.q2).toBeCloseTo(deg2rad(-90), 10);
      expect(res.joints.d3).toBeCloseTo(0.15, 12);
      expect(res.joints.q4).toBeCloseTo(deg2rad(30), 10);
    }
  });

  it('rama derecha: el codo queda a la derecha de la línea base → objetivo, vista desde arriba', () => {
    const res = inverseKinematics(P, { x: 0.5, y: 0, z: 0.4, psi: 0 }, 'right');
    expect(res.ok).toBe(true);
    if (res.ok) expect(forwardKinematics(P, res.joints).elbow.y).toBeLessThan(0);
  });

  it('fuera de alcance en el plano, fuera de carrera en Z y parámetros inválidos', () => {
    expect(inverseKinematics(P, { x: 0.8, y: 0, z: 0.4, psi: 0 })).toEqual({ ok: false, reason: 'out-of-reach' });
    expect(inverseKinematics(P, { x: 0.05, y: 0, z: 0.4, psi: 0 })).toEqual({ ok: false, reason: 'out-of-reach' });
    expect(inverseKinematics(P, { x: 0.5, y: 0, z: 0.25, psi: 0 })).toEqual({ ok: false, reason: 'out-of-stroke' });
    expect(inverseKinematics(P, { x: 0.5, y: 0, z: 0.55, psi: 0 })).toEqual({ ok: false, reason: 'out-of-stroke' });
    expect(inverseKinematics({ ...P, h: -1 }, { x: 0.5, y: 0, z: 0.4, psi: 0 })).toEqual({ ok: false, reason: 'invalid-params' });
  });
});

describe('SCARA — jacobiano', () => {
  it('coincide con diferencias finitas centrales', () => {
    const r = rng(23);
    const h = 1e-6;
    for (let i = 0; i < 50; i++) {
      const q = { q1: (r() - 0.5) * 6, q2: (r() - 0.5) * 6, d3: r() * 0.2, q4: (r() - 0.5) * 6 };
      const J = jacobian(P, q);
      (['q1', 'q2', 'd3', 'q4'] as const).forEach((k, col) => {
        const fp = task({ ...q, [k]: q[k] + h });
        const fm = task({ ...q, [k]: q[k] - h });
        for (let row = 0; row < 4; row++) expect(J[row][col]).toBeCloseTo((fp[row] - fm[row]) / (2 * h), 6);
      });
    }
  });

  it('det J = −l1 l2 sin q2 y se anula con el brazo extendido', () => {
    const q = { q1: 0.4, q2: 1.2, d3: 0.1, q4: -0.3 };
    expect(det(jacobian(P, q))).toBeCloseTo(jacobianDeterminant(P, q), 12);
    expect(jacobianDeterminant(P, { ...q, q2: 0 })).toBeCloseTo(0, 12);
  });
});
