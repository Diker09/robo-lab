import { describe, expect, it } from 'vitest';
import { deg2rad, rad2deg, wrapToPi } from '../math/angles';
import { mul3, positionOf, rotationOf, transpose3, type Mat3 } from '../math/homogeneous';
import { det } from '../math/vec3';
import { EPSON_C3 as P } from '../robots/epsonC3';
import {
  closestSolution,
  fitToLimits,
  forwardKinematics,
  inverseKinematics,
  jacobian,
  limitViolations,
  orientationAngles,
  singularityIndices,
  toolOrientation,
  type Joints6R,
} from './serial6r';

const D = (...v: number[]) => v.map(deg2rad) as Joints6R;

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

function expectMat(a: number[][], b: number[][], digits = 9) {
  a.forEach((row, i) => row.forEach((v, j) => expect(v, `[${i}][${j}]`).toBeCloseTo(b[i][j], digits)));
}

function expectAnglesDeg(q: number[], deg: number[], tol = 2e-3) {
  q.forEach((v, i) => expect(Math.abs(rad2deg(wrapToPi(v - deg2rad(deg[i])))), `q${i + 1}`).toBeLessThan(tol));
}

/** Pose A del informe: brida en (350, 150, 200) mm, herramienta hacia abajo y x6 paralelo a X0. */
const POSE_A = { pos: { x: 0.35, y: 0.15, z: 0.2 }, R: toolOrientation(P, 0, deg2rad(90), 0) };

describe('6R EPSON C3 — cinemática directa (valores del manual)', () => {
  it('q = 0: brida en (415, 0, 570) mm, n = +Z0, o = +Y0, a = −X0', () => {
    const f = forwardKinematics(P, D(0, 0, 0, 0, 0, 0));
    expect(f.tip.x).toBeCloseTo(0.415, 12);
    expect(f.tip.y).toBeCloseTo(0, 12);
    expect(f.tip.z).toBeCloseTo(0.57, 12);
    expectMat(rotationOf(f.T), [[0, 0, -1], [0, 1, 0], [1, 0, 0]], 12);
  });

  it('q = 0: J2 en (100, 0, 320) mm y centro de la muñeca en (350, 0, 570) mm', () => {
    const f = forwardKinematics(P, D(0, 0, 0, 0, 0, 0));
    expect(positionOf(f.frames[1])).toEqual({ x: expect.closeTo(0.1, 12), y: expect.closeTo(0, 12), z: expect.closeTo(0.32, 12) });
    expect(f.wrist.x).toBeCloseTo(0.35, 12);
    expect(f.wrist.z).toBeCloseTo(0.57, 12);
  });

  it('una herramienta de 100 mm alarga la punta sobre el eje de la brida', () => {
    expect(forwardKinematics(P, D(0, 0, 0, 0, 0, 0), 0.1).tip.x).toBeCloseTo(0.515, 12);
  });

  it('solución 2 del informe (pose A): la directa da (350, 150, 200) mm hacia abajo', () => {
    const f = forwardKinematics(P, D(23.199, -45.99, -20.186, 0, -23.825, -23.199));
    expect(f.tip.x).toBeCloseTo(0.35, 4);
    expect(f.tip.y).toBeCloseTo(0.15, 4);
    expect(f.tip.z).toBeCloseTo(0.2, 4);
    expectMat(rotationOf(f.T), POSE_A.R, 4);
  });

  it('las distancias entre ejes no cambian con los ángulos', () => {
    const r = rng(3);
    for (let k = 0; k < 50; k++) {
      const q = Array.from({ length: 6 }, () => (r() - 0.5) * 2 * Math.PI) as Joints6R;
      const f = forwardKinematics(P, q);
      const o = f.frames.map(positionOf);
      const d = (a: number, b: number) => Math.hypot(o[a].x - o[b].x, o[a].y - o[b].y, o[a].z - o[b].z);
      expect(d(1, 2)).toBeCloseTo(P.a2, 12);
      expect(d(3, 4)).toBeCloseTo(P.l4, 12);
      expect(d(4, 6)).toBeCloseTo(P.l6, 12);
    }
  });

  it('la orientación es siempre una rotación propia (RᵀR = I, det = +1)', () => {
    const r = rng(9);
    for (let k = 0; k < 30; k++) {
      const q = Array.from({ length: 6 }, () => (r() - 0.5) * 2 * Math.PI) as Joints6R;
      const R = rotationOf(forwardKinematics(P, q).T);
      expectMat(mul3(transpose3(R), R), [[1, 0, 0], [0, 1, 0], [0, 0, 1]], 12);
      expect(det(R)).toBeCloseTo(1, 12);
    }
  });
});

describe('6R EPSON C3 — orientación por tres giros', () => {
  it('inclinación 90°: la herramienta (−a) apunta hacia abajo', () => {
    const R = toolOrientation(P, 0, deg2rad(90), 0);
    expect(-R[2][2]).toBeCloseTo(-1, 12);
  });

  it('orientationAngles es la inversa de toolOrientation (también en la inclinación de ±90°)', () => {
    const r = rng(23);
    const cases: [number, number, number][] = [[0, Math.PI / 2, 0], [0.7, -Math.PI / 2, 0], [0, 0, 0]];
    for (let k = 0; k < 40; k++) cases.push([(r() - 0.5) * 6, (r() - 0.5) * 3, (r() - 0.5) * 6]);
    for (const [h, t, g] of cases) {
      const R = toolOrientation(P, h, t, g);
      const a = orientationAngles(P, R);
      expectMat(toolOrientation(P, a.heading, a.tilt, a.roll), R, 9);
    }
  });
});

describe('6R EPSON C3 — cinemática inversa', () => {
  it('pose A: reproduce las soluciones 1, 2 y codo abajo del informe; hombro detrás queda fuera de rango', () => {
    const sols = inverseKinematics(P, POSE_A.R, POSE_A.pos);
    const get = (s: string, e: string, w: string) => sols.find((x) => x.config.shoulder === s && x.config.elbow === e && x.config.wrist === w)!;
    const s2 = get('front', 'up', 'neg');
    expect(s2.status).toBe('ok');
    if (s2.status === 'ok') expectAnglesDeg(s2.joints, [23.199, -45.99, -20.186, 0, -23.825, -23.199]);
    const s1 = get('front', 'up', 'pos');
    expect(s1.status).toBe('ok');
    if (s1.status === 'ok') expectAnglesDeg(s1.joints, [23.199, -45.99, -20.186, 180, 23.825, 156.801]);
    const down = get('front', 'down', 'neg');
    expect(down.status).toBe('ok');
    if (down.status === 'ok') {
      expect(rad2deg(down.joints[1])).toBeCloseTo(-156.18, 1);
      expect(rad2deg(down.joints[2])).toBeCloseTo(200.19, 1); // fuera de (−180°, 180°]: se lleva a su rango
    }
    expect(sols.filter((s) => s.status === 'ok')).toHaveLength(4);
    for (const s of sols.filter((x) => x.config.shoulder === 'back')) {
      expect(s.status).toBe('out-of-limits');
      if (s.status === 'out-of-limits') expect(s.violated).toContain(1); // J2: máximo +65°
    }
  });

  it('pose A: la solución más cercana al cero es la del informe (codo arriba, sin voltear la muñeca)', () => {
    const best = closestSolution(inverseKinematics(P, POSE_A.R, POSE_A.pos), D(0, 0, 0, 0, 0, 0));
    expect(best?.config).toEqual({ shoulder: 'front', elbow: 'up', wrist: 'neg' });
  });

  it('pose de cero: q = 0 es solución (muñeca singular) y con el hombro detrás no alcanza', () => {
    const f = forwardKinematics(P, D(0, 0, 0, 0, 0, 0));
    const sols = inverseKinematics(P, rotationOf(f.T), f.tip);
    const zero = sols.find((s) => s.status === 'ok' && s.joints.every((v) => Math.abs(v) < 1e-9));
    expect(zero).toBeDefined();
    if (zero?.status === 'ok') expect(zero.wristSingular).toBe(true);
    for (const s of sols.filter((x) => x.config.shoulder === 'back')) expect(s.status).toBe('out-of-reach');
  });

  it('cada solución (válida o fuera de rango) reproduce la pose pedida: ida y vuelta FK∘IK', () => {
    const r = rng(42);
    let checked = 0;
    for (let k = 0; k < 300; k++) {
      const q = P.limits.map(([lo, hi]) => lo + (hi - lo) * r()) as Joints6R;
      if (Math.abs(Math.sin(q[4])) < 0.05) continue; // lejos de la muñeca singular
      const tool = r() * 0.1;
      const f = forwardKinematics(P, q, tool);
      const R = rotationOf(f.T);
      const sols = inverseKinematics(P, R, f.tip, tool);
      let found = false;
      for (const s of sols) {
        if (s.status === 'out-of-reach') continue;
        const g = forwardKinematics(P, s.joints, tool);
        expectMat(g.T, f.T, 8);
        if (s.joints.every((v, i) => Math.abs(wrapToPi(v - q[i])) < 1e-7)) found = true;
      }
      expect(found, `q = ${q.map((v) => rad2deg(v).toFixed(1))}`).toBe(true);
      checked++;
    }
    expect(checked).toBeGreaterThan(200);
  });

  it('las soluciones válidas respetan los rangos del manual', () => {
    const r = rng(5);
    for (let k = 0; k < 100; k++) {
      const q = P.limits.map(([lo, hi]) => lo + (hi - lo) * r()) as Joints6R;
      const f = forwardKinematics(P, q);
      for (const s of inverseKinematics(P, rotationOf(f.T), f.tip)) {
        if (s.status === 'ok') expect(limitViolations(P, s.joints)).toEqual([]);
      }
    }
  });

  it('pose E del informe, (400, −500, 300) mm, está fuera de alcance: ninguna solución', () => {
    const sols = inverseKinematics(P, POSE_A.R, { x: 0.4, y: -0.5, z: 0.3 });
    expect(sols.every((s) => s.status === 'out-of-reach')).toBe(true);
  });

  it('un punto a 2 m o datos no finitos: fuera de alcance, sin NaN', () => {
    for (const pos of [{ x: 2, y: 0, z: 0.3 }, { x: Number.NaN, y: 0, z: 0 }]) {
      const sols = inverseKinematics(P, POSE_A.R, pos);
      expect(sols).toHaveLength(8);
      expect(sols.every((s) => s.status === 'out-of-reach')).toBe(true);
    }
  });

  it('fitToLimits: usa ±360° solo cuando cae dentro del rango, si no devuelve null', () => {
    // J1 −159,81° ya está en rango; J2 100° no tiene equivalente en [−160°, 65°]; J3 −159,81° pasa a 200,19°.
    const [a, b, c] = fitToLimits(P, [deg2rad(-159.81), deg2rad(100), deg2rad(-159.81)], [0, 0, 0]);
    expect(a).toBeCloseTo(deg2rad(-159.81), 12);
    expect(b).toBeNull();
    expect(c).toBeCloseTo(deg2rad(200.19), 12);
  });
});

describe('6R EPSON C3 — jacobiano y singularidades', () => {
  it('jacobiano geométrico vs. diferencias finitas (lineal y angular)', () => {
    const r = rng(17);
    const h = 1e-6;
    for (let k = 0; k < 25; k++) {
      const q = Array.from({ length: 6 }, () => (r() - 0.5) * 2 * Math.PI) as Joints6R;
      const J = jacobian(P, q, 0.05);
      for (let i = 0; i < 6; i++) {
        const qp = [...q] as Joints6R;
        const qm = [...q] as Joints6R;
        qp[i] += h;
        qm[i] -= h;
        const fp = forwardKinematics(P, qp, 0.05);
        const fm = forwardKinematics(P, qm, 0.05);
        expect(J[0][i]).toBeCloseTo((fp.tip.x - fm.tip.x) / (2 * h), 6);
        expect(J[1][i]).toBeCloseTo((fp.tip.y - fm.tip.y) / (2 * h), 6);
        expect(J[2][i]).toBeCloseTo((fp.tip.z - fm.tip.z) / (2 * h), 6);
        // ω^ ≈ (dR/dq)·Rᵀ
        const R = rotationOf(forwardKinematics(P, q, 0.05).T);
        const Rp = rotationOf(fp.T);
        const Rm = rotationOf(fm.T);
        const dR: Mat3 = Rp.map((row, a) => row.map((v, b) => (v - Rm[a][b]) / (2 * h)));
        const W = mul3(dR, transpose3(R));
        expect(J[3][i]).toBeCloseTo(W[2][1], 6);
        expect(J[4][i]).toBeCloseTo(W[0][2], 6);
        expect(J[5][i]).toBeCloseTo(W[1][0], 6);
      }
    }
  });

  it('det J se anula en las tres singularidades: muñeca (q5 = 0), codo estirado (q3 = 90°) y hombro', () => {
    expect(det(jacobian(P, D(20, -30, -10, 40, 0, 15)))).toBeCloseTo(0, 10);
    expect(det(jacobian(P, D(20, -30, 90, 40, 30, 15)))).toBeCloseTo(0, 10);
    // Centro de la muñeca sobre el eje de J1 con q3 = 0: a1 − a2·S2 + l4·C2 = 0
    // ⇒ q2 = asin(a1 / √(a2² + l4²)) + atan2(l4, a2) ≈ 61,4° (dentro del rango de J2).
    const q2 = Math.asin(P.a1 / Math.hypot(P.a2, P.l4)) + Math.atan2(P.l4, P.a2);
    const q = [0.3, q2, 0, 0.4, 0.5, 0.2] as Joints6R;
    expect(singularityIndices(P, q).shoulder).toBeLessThan(1e-9);
    expect(det(jacobian(P, q))).toBeCloseTo(0, 9);
    expect(Math.abs(det(jacobian(P, D(23.199, -45.99, -20.186, 0, -23.825, -23.199))))).toBeGreaterThan(1e-4);
  });

  it('los indicadores de singularidad están en [0, 1]', () => {
    const r = rng(1);
    for (let k = 0; k < 50; k++) {
      const q = Array.from({ length: 6 }, () => (r() - 0.5) * 2 * Math.PI) as Joints6R;
      for (const v of Object.values(singularityIndices(P, q))) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });
});
