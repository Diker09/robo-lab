import { describe, expect, it } from 'vitest';
import { deg2rad } from '../math/angles';
import {
  forwardKinematics,
  inverseKinematics,
  isReachable,
  jacobian,
  jacobianDeterminant,
  workspaceRadii,
  type Serial2RParams,
} from './serial2r';

const P: Serial2RParams = { l1: 1.0, l2: 0.7 };

// Generador pseudoaleatorio determinista (pruebas reproducibles).
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('2R — cinemática directa', () => {
  it('q = (0,0): brazo extendido sobre +X', () => {
    const { effector, elbow } = forwardKinematics(P, { q1: 0, q2: 0 });
    expect(elbow.x).toBeCloseTo(1.0, 12);
    expect(effector.x).toBeCloseTo(1.7, 12);
    expect(effector.y).toBeCloseTo(0, 12);
  });

  it('q1 = 90°, q2 = 0: brazo sobre +Y', () => {
    const { effector } = forwardKinematics(P, { q1: deg2rad(90), q2: 0 });
    expect(effector.x).toBeCloseTo(0, 12);
    expect(effector.y).toBeCloseTo(1.7, 12);
  });

  it('q1 = 0, q2 = 90°: efector en (l1, l2)', () => {
    const { effector } = forwardKinematics(P, { q1: 0, q2: deg2rad(90) });
    expect(effector.x).toBeCloseTo(1.0, 12);
    expect(effector.y).toBeCloseTo(0.7, 12);
  });

  it('la distancia base-codo es l1 y codo-efector es l2 para cualquier q', () => {
    const r = rng(7);
    for (let i = 0; i < 200; i++) {
      const q = { q1: (r() - 0.5) * 4 * Math.PI, q2: (r() - 0.5) * 4 * Math.PI };
      const { elbow, effector } = forwardKinematics(P, q);
      expect(Math.hypot(elbow.x, elbow.y)).toBeCloseTo(P.l1, 10);
      expect(Math.hypot(effector.x - elbow.x, effector.y - elbow.y)).toBeCloseTo(P.l2, 10);
    }
  });
});

describe('2R — espacio de trabajo', () => {
  it('anillo entre |l1 − l2| y l1 + l2', () => {
    const { rMin, rMax } = workspaceRadii(P);
    expect(rMin).toBeCloseTo(0.3, 12);
    expect(rMax).toBeCloseTo(1.7, 12);
    expect(isReachable(P, { x: 1.0, y: 0 })).toBe(true);
    expect(isReachable(P, { x: 0.1, y: 0 })).toBe(false);
    expect(isReachable(P, { x: 2.0, y: 0 })).toBe(false);
  });
});

describe('2R — cinemática inversa', () => {
  it('ida y vuelta: FK(IK(p)) = p en ambas ramas (500 puntos)', () => {
    const r = rng(42);
    const { rMin, rMax } = workspaceRadii(P);
    for (let i = 0; i < 500; i++) {
      const rad = rMin + 1e-6 + r() * (rMax - rMin - 2e-6);
      const ang = (r() - 0.5) * 2 * Math.PI;
      const target = { x: rad * Math.cos(ang), y: rad * Math.sin(ang) };
      for (const branch of ['elbow-down', 'elbow-up'] as const) {
        const res = inverseKinematics(P, target, branch);
        expect(res.ok).toBe(true);
        if (!res.ok) continue;
        const { effector } = forwardKinematics(P, res.joints);
        expect(effector.x).toBeCloseTo(target.x, 9);
        expect(effector.y).toBeCloseTo(target.y, 9);
        if (branch === 'elbow-down') expect(Math.sin(res.joints.q2)).toBeGreaterThanOrEqual(-1e-12);
        else expect(Math.sin(res.joints.q2)).toBeLessThanOrEqual(1e-12);
      }
    }
  });

  it('recupera los ángulos originales cuando se pide la rama correcta', () => {
    const q = { q1: deg2rad(30), q2: deg2rad(45) };
    const res = inverseKinematics(P, forwardKinematics(P, q).effector, 'elbow-down');
    expect(res.ok && res.joints.q1).toBeCloseTo(q.q1, 10);
    expect(res.ok && res.joints.q2).toBeCloseTo(q.q2, 10);
  });

  it('en el borde exterior (r = l1 + l2) da q2 = 0', () => {
    const res = inverseKinematics(P, { x: 0, y: 1.7 });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.joints.q2).toBeCloseTo(0, 6);
      expect(res.joints.q1).toBeCloseTo(Math.PI / 2, 6);
    }
  });

  it('rechaza objetivos fuera de alcance y parámetros inválidos', () => {
    expect(inverseKinematics(P, { x: 2, y: 0 })).toEqual({ ok: false, reason: 'out-of-reach' });
    expect(inverseKinematics(P, { x: 0.1, y: 0 })).toEqual({ ok: false, reason: 'out-of-reach' });
    expect(inverseKinematics({ l1: 0, l2: 1 }, { x: 0.5, y: 0 })).toEqual({ ok: false, reason: 'invalid-params' });
  });
});

describe('2R — jacobiano', () => {
  it('coincide con diferencias finitas centrales', () => {
    const r = rng(3);
    const h = 1e-6;
    for (let i = 0; i < 50; i++) {
      const q = { q1: (r() - 0.5) * 2 * Math.PI, q2: (r() - 0.5) * 2 * Math.PI };
      const J = jacobian(P, q);
      const d1p = forwardKinematics(P, { q1: q.q1 + h, q2: q.q2 }).effector;
      const d1m = forwardKinematics(P, { q1: q.q1 - h, q2: q.q2 }).effector;
      const d2p = forwardKinematics(P, { q1: q.q1, q2: q.q2 + h }).effector;
      const d2m = forwardKinematics(P, { q1: q.q1, q2: q.q2 - h }).effector;
      expect(J[0][0]).toBeCloseTo((d1p.x - d1m.x) / (2 * h), 6);
      expect(J[1][0]).toBeCloseTo((d1p.y - d1m.y) / (2 * h), 6);
      expect(J[0][1]).toBeCloseTo((d2p.x - d2m.x) / (2 * h), 6);
      expect(J[1][1]).toBeCloseTo((d2p.y - d2m.y) / (2 * h), 6);
    }
  });

  it('det J = l1 l2 sin(q2) y se anula con el brazo extendido o plegado', () => {
    const q = { q1: 0.3, q2: 1.1 };
    const J = jacobian(P, q);
    const det = J[0][0] * J[1][1] - J[0][1] * J[1][0];
    expect(jacobianDeterminant(P, q)).toBeCloseTo(det, 12);
    expect(jacobianDeterminant(P, { q1: 0.5, q2: 0 })).toBeCloseTo(0, 12);
    expect(jacobianDeterminant(P, { q1: 0.5, q2: Math.PI })).toBeCloseTo(0, 12);
  });
});
