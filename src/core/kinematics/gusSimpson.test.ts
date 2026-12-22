import { describe, expect, it } from 'vitest';
import { dot3 } from '../math/homogeneous';
import { dist3, sub3, type Vec3 } from '../math/vec3';
import { GUS_SIMPSON as P } from '../robots/gusSimpson';
import {
  baseRadius, centerHeight, forwardKinematics, inverseKinematics, jacobian, singularityIndex, validateParams,
  type GusParams, type JointsGus,
} from './gusSimpson';

const fk = (p: GusParams, q: JointsGus) => {
  const r = forwardKinematics(p, q);
  if (!r.ok) throw new Error(r.reason);
  return r.pose;
};
const POSES: JointsGus[] = [[0.22, 0.22, 0.22], [0.2, 0.25, 0.23], [0.28, 0.2, 0.24], [0.29, 0.29, 0.29]];
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });

describe('GUS Simpson', () => {
  it('valores a mano', () => {
    // Lado 3√3 → radio 3. D = 5 → 4 sobre los hombros (3-4-5); con h = 1, boquilla a 3.
    const p = { s: 3 * Math.sqrt(3), a: 1, b: 2, g: 3, h: 1, dMax: 6 };
    expect(baseRadius(p)).toBeCloseTo(3, 12);
    const f = fk(p, [5, 5, 5]);
    expect(f.effector.x).toBeCloseTo(0, 12);
    expect(f.effector.y).toBeCloseTo(0, 12);
    expect(f.effector.z).toBeCloseTo(3, 12);
    expect(centerHeight(p, 5)).toBeCloseTo(3, 12);
    // sin β = (5 − 3) / (2·2) = 1/2 → 30°.
    f.arms.forEach((a) => expect(a.beta).toBeCloseTo(Math.PI / 6, 12));
    // Hombro 3, en +Y: a radio 3 y con el eje horizontal 1 más afuera.
    expect(f.arms[2].base.y).toBeCloseTo(3, 12);
    expect(f.arms[2].shoulder.y).toBeCloseTo(4, 12);
    // Sobre el hombro 3 (0, 3) y a 4 de altura: D3 = 4 y D1 = D2 = √(27 + 16).
    const r = inverseKinematics({ ...p, b: 3, dMax: 7 }, { x: 0, y: 3, z: 3 });
    expect(r.ok && r.joints[2]).toBeCloseTo(4, 12);
    expect(r.ok && r.joints[0]).toBeCloseTo(Math.sqrt(43), 12);
  });

  it('cierre: las piezas conservan sus medidas y el codo es simétrico', () => {
    for (const q of POSES) {
      const f = fk(P, q);
      f.arms.forEach((a, i) => {
        expect(dist3(a.shoulder, a.hub)).toBeCloseTo(q[i], 12);
        expect(dist3(a.shoulder, a.gear1)).toBeCloseTo(P.b, 12);
        expect(dist3(a.gear2, a.hub)).toBeCloseTo(P.b, 12);
        // Centros a distancia fija: los engranajes ruedan sin separarse.
        expect(dist3(a.gear1, a.gear2)).toBeCloseTo(P.g, 12);
        expect(dist3(a.base, a.shoulder)).toBeCloseTo(P.a, 12);
        expect(dist3(a.hub, f.hub)).toBeCloseTo(P.a, 12);
        // Las dos mitades forman el mismo ángulo con la línea de centros.
        const c = sub3(a.gear2, a.gear1);
        expect(dot3(sub3(a.gear1, a.shoulder), c)).toBeCloseTo(dot3(sub3(a.hub, a.gear2), c), 12);
        // Todo el brazo está en el plano vertical perpendicular a sus ejes horizontales.
        for (const pt of [a.shoulder, a.gear1, a.gear2, a.hub]) expect(dot3(sub3(pt, a.base), a.axis)).toBeCloseTo(0, 12);
      });
    }
  });

  it('la longitud del brazo es proporcional al cable que pasa de un lado al otro del codo', () => {
    // Pernos a ±35 mm del centro de cada engranaje, sobre la línea del medio brazo (STEP de MOTOR ARM y SLAVE ARM).
    const c = 0.035;
    const gaps = [0.12, 0.2, 0.28].map((D) => {
      const a = fk({ ...P, h: 0, s: 0.12 }, [D, D, D]).arms[0];
      const t = c / P.b;
      const near = dist3(lerp(a.gear1, a.shoulder, t), lerp(a.gear2, a.hub, t));
      const far = dist3(lerp(a.gear1, a.shoulder, -t), lerp(a.gear2, a.hub, -t));
      // Lo que cede un lado lo recoge el otro: el cable no cambia de longitud total.
      expect(near + far).toBeCloseTo(2 * P.g, 12);
      return near;
    });
    expect((0.2 - 0.12) / (gaps[1] - gaps[0])).toBeCloseTo(P.b / c, 9);
    expect((0.28 - 0.2) / (gaps[2] - gaps[1])).toBeCloseTo(P.b / c, 9);
  });

  it('ida y vuelta FK∘IK en un barrido de puntos', () => {
    let n = 0;
    for (let x = -0.1; x <= 0.1001; x += 0.05) for (let y = -0.1; y <= 0.1001; y += 0.05) for (const z of [0, 0.05, 0.1, 0.15]) {
      const r = inverseKinematics(P, { x, y, z });
      if (!r.ok) continue;
      n++;
      expect(dist3(fk(P, r.joints).effector, { x, y, z })).toBeLessThan(1e-9);
    }
    expect(n).toBeGreaterThan(50);
  });

  it('ida y vuelta IK∘FK', () => {
    for (const q of POSES) {
      const r = inverseKinematics(P, fk(P, q).effector);
      if (!r.ok) throw new Error(r.reason);
      r.joints.forEach((v, i) => expect(v).toBeCloseTo(q[i], 12));
    }
  });

  it('jacobiano contra diferencias finitas', () => {
    const h = 1e-6;
    for (const q of POSES) {
      const J = jacobian(P, fk(P, q).effector)!;
      for (const j of [0, 1, 2]) {
        const at = (d: number) => fk(P, q.map((v, i) => (i === j ? v + d : v)) as JointsGus).effector;
        const [a, b] = [at(h), at(-h)];
        (['x', 'y', 'z'] as const).forEach((k, i) => expect(J[i][j]).toBeCloseTo((a[k] - b[k]) / (2 * h), 6));
      }
    }
  });

  it('singularidad: brazos en un mismo plano, y máximo con brazos perpendiculares', () => {
    const flat = { ...P, h: 0 };
    expect(jacobian(flat, { x: 0, y: 0, z: 0 })).toBeNull();
    expect(singularityIndex(flat, { x: 0.02, y: 0.01, z: 0 })).toBeCloseTo(0, 12);
    // Tres direcciones simétricas son perpendiculares entre sí cuando la altura es el radio / √2.
    expect(singularityIndex(flat, { x: 0, y: 0, z: baseRadius(P) / Math.SQRT2 })).toBeCloseTo(1, 12);
  });

  it('cubo justo encima de un hombro: la postura sigue siendo finita y cierra', () => {
    const p = { ...P, h: 0.15 };
    const B = fk(p, [0.25, 0.25, 0.25]).arms[2].base;
    const r = inverseKinematics(p, { x: B.x, y: B.y, z: 0 });
    if (!r.ok) throw new Error(r.reason);
    const a = fk(p, r.joints).arms[2];
    expect(dist3(a.shoulder, a.hub)).toBeCloseTo(0.15, 9);
  });

  it('fuera de alcance, topes, bajo la cama y medidas no válidas', () => {
    expect(inverseKinematics(P, { x: 0, y: 0, z: centerHeight(P, P.dMax) + 0.01 })).toEqual({ ok: false, reason: 'out-of-reach', arms: [0, 1, 2] });
    // Hacia +Y se aleja de los hombros 1 y 2 y se acerca al 3.
    expect(inverseKinematics(P, { x: 0, y: 0.13, z: 0.15 })).toEqual({ ok: false, reason: 'out-of-reach', arms: [0, 1] });
    expect(inverseKinematics(P, { x: 0, y: 0, z: -0.01 })).toEqual({ ok: false, reason: 'below-bed' });
    expect(forwardKinematics(P, [0.31, 0.2, 0.09])).toEqual({ ok: false, reason: 'length-limit', arms: [0, 2] });
    expect(forwardKinematics(P, [0.15, 0.15, 0.15])).toEqual({ ok: false, reason: 'below-bed' });
    expect(forwardKinematics(P, [0.12, 0.12, 0.12])).toEqual({ ok: false, reason: 'no-assembly' });
    expect(validateParams(P)).toBe(true);
    expect(validateParams({ ...P, dMax: P.g + 2 * P.b + 0.001 })).toBe(false);
    expect(validateParams({ ...P, dMax: P.g })).toBe(false);
    expect(validateParams({ ...P, s: 0.6 })).toBe(false);
    expect(validateParams({ ...P, b: NaN })).toBe(false);
  });
});
