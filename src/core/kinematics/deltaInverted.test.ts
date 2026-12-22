import { describe, expect, it } from 'vitest';
import { deg2rad } from '../math/angles';
import { dist3 } from '../math/vec3';
import {
  elbowsOf, forwardKinematics, inverseKinematics, jacobian, maxHeight, singularityIndices, validateParams,
  type DeltaParams, type JointsDelta, type PoseDelta,
} from './deltaInverted';

const P: DeltaParams = { R: 0.12, r: 0.05, L: 0.15, l: 0.3 };
const fk = (p: DeltaParams, q: JointsDelta): PoseDelta => {
  const r = forwardKinematics(p, q);
  if (!r.ok) throw new Error(r.reason);
  return r.pose;
};
const POSES: JointsDelta[] = [[0.5, 0.5, 0.5], [0.2, 0.7, 1.0], [-0.2, 0.4, 0.1], [1.1, 0.6, 0.9]];

describe('delta invertido', () => {
  it('valores a mano: brazos horizontales y verticales', () => {
    // θ = 0: codo a R + L = 5; centro de esfera a 5 − r = 4; antebrazo 5 → altura 3 (triángulo 3-4-5).
    const p = { R: 3, r: 1, L: 2, l: 5 };
    const a = fk(p, [0, 0, 0]).effector;
    expect(a.x).toBeCloseTo(0, 12);
    expect(a.y).toBeCloseTo(0, 12);
    expect(a.z).toBeCloseTo(3, 12);
    // θ = 90°: centro a R − r = 2 y altura L = 2 → z = 2 + √21.
    const v = deg2rad(90);
    expect(fk(p, [v, v, v]).effector.z).toBeCloseTo(2 + Math.sqrt(21), 12);
    expect(maxHeight(p)).toBeCloseTo(Math.sqrt(45), 12);
  });

  it('cierre: brazos y antebrazos conservan su longitud', () => {
    for (const q of POSES) {
      const f = fk(P, q);
      for (const i of [0, 1, 2]) {
        expect(dist3(f.motors[i], f.elbows[i])).toBeCloseTo(P.L, 12);
        expect(dist3(f.elbows[i], f.wrists[i])).toBeCloseTo(P.l, 12);
        expect(dist3(f.effector, f.wrists[i])).toBeCloseTo(P.r, 12);
      }
      expect(f.effector.z).toBeGreaterThan(Math.max(...f.elbows.map((e) => e.z)));
    }
  });

  it('ida y vuelta FK∘IK en un barrido de puntos', () => {
    let n = 0;
    for (let x = -0.1; x <= 0.1001; x += 0.05) for (let y = -0.1; y <= 0.1001; y += 0.05) for (const z of [0.25, 0.3, 0.35]) {
      const r = inverseKinematics(P, { x, y, z });
      if (!r.ok) continue;
      n++;
      expect(dist3(fk(P, r.joints).effector, { x, y, z })).toBeLessThan(1e-9);
    }
    expect(n).toBeGreaterThan(50);
  });

  it('ida y vuelta IK∘FK con la rama de cada postura', () => {
    // Postura con el primer codo hacia dentro: la otra raíz de ese brazo.
    const inside = inverseKinematics(P, { x: 0.02, y: 0.01, z: 0.3 }, ['in', 'out', 'out']);
    if (!inside.ok) throw new Error(inside.reason);
    expect(elbowsOf(P, inside.joints, fk(P, inside.joints).effector)).toEqual(['in', 'out', 'out']);
    for (const [p, q] of [...POSES, inside.joints].map((q) => [P, q] as const)) {
      const e = fk(p, q).effector;
      const r = inverseKinematics(p, e, elbowsOf(p, q, e));
      expect(r.ok).toBe(true);
      if (r.ok) r.joints.forEach((v, i) => expect(v).toBeCloseTo(q[i], 9));
    }
    expect(elbowsOf(P, [0.5, 0.5, 0.5], fk(P, [0.5, 0.5, 0.5]).effector)).toEqual(['out', 'out', 'out']);
  });

  it('simetría: rotar los ángulos de brazo gira la plataforma 120°', () => {
    const a = fk(P, [0.2, 0.7, 1.0]).effector;
    const b = fk(P, [1.0, 0.2, 0.7]).effector;
    const [c, s] = [Math.cos(deg2rad(120)), Math.sin(deg2rad(120))];
    expect(b.x).toBeCloseTo(c * a.x - s * a.y, 12);
    expect(b.y).toBeCloseTo(s * a.x + c * a.y, 12);
    expect(b.z).toBeCloseTo(a.z, 12);
  });

  it('jacobiano contra diferencias finitas', () => {
    const h = 1e-6;
    for (const q of POSES) {
      const J = jacobian(P, q, fk(P, q))!;
      for (const j of [0, 1, 2]) {
        const at = (d: number) => fk(P, q.map((v, i) => (i === j ? v + d : v)) as JointsDelta).effector;
        const [a, b] = [at(h), at(-h)];
        (['x', 'y', 'z'] as const).forEach((k, i) => expect(J[i][j]).toBeCloseTo((a[k] - b[k]) / (2 * h), 6));
      }
    }
  });

  it('singularidad de serie a la altura máxima', () => {
    const top = { x: 0, y: 0, z: maxHeight(P) - 1e-9 };
    const r = inverseKinematics(P, top);
    expect(r.ok).toBe(true);
    if (r.ok) expect(singularityIndices(P, r.joints, fk(P, r.joints)).serial).toBeLessThan(1e-3);
    expect(singularityIndices(P, POSES[0], fk(P, POSES[0])).parallel).toBeGreaterThan(0.1);
  });

  it('fuera de alcance, sin ensamble y medidas no válidas', () => {
    expect(inverseKinematics(P, { x: 0, y: 0, z: maxHeight(P) + 0.01 })).toEqual({ ok: false, reason: 'out-of-reach', arms: [0, 1, 2] });
    expect(inverseKinematics(P, { x: 0.45, y: 0, z: 0.1 }).ok).toBe(false);
    // Antebrazos más cortos que la distancia al centro: no se pueden unir.
    expect(forwardKinematics({ R: 0.2, r: 0.05, L: 0.15, l: 0.2 }, [0, 0, 0])).toEqual({ ok: false, reason: 'no-assembly' });
    expect(validateParams({ ...P, l: 0 })).toBe(false);
    expect(validateParams({ R: 1, r: 0.1, L: 0.2, l: 0.3 })).toBe(false);
    expect(validateParams({ ...P, L: NaN })).toBe(false);
  });
});
