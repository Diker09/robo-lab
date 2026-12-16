/**
 * Manipulador serial espacial 6R con muñeca esférica (tipo EPSON C3), descrito por Denavit-Hartenberg clásico.
 *
 * Estructura que asume la cinemática inversa cerrada (la de la familia del C3, la PUMA sin desfases laterales):
 *   fila  θi           di        ai    αi
 *   1     q1           d1        a1    +90°
 *   2     q2 + 90°     0         a2     0°
 *   3     q3           0         0     −90°
 *   4     q4           −l4       0     +90°
 *   5     q5           0         0     −90°
 *   6     q6           −(l6+L)   0      0°
 * d4 y d6 son negativos porque z3 y z5 apuntan de la muñeca hacia el codo; así todos los θi crecen con el giro
 * positivo del fabricante. Con q = 0 el brazo inferior queda vertical, el antebrazo horizontal y la brida mira
 * hacia +X0. L es la longitud de una herramienta montada a lo largo del eje de la brida.
 *
 * El vector a (z6) apunta de la brida hacia la muñeca, al revés de la herramienta.
 *
 * Alcance del modelo: solo cinemática (geometría). Comprueba los rangos articulares, pero no modela masas, torques,
 * choques del brazo consigo mismo ni con la mesa.
 */
import { wrapToPi } from '../math/angles';
import {
  column, cross3, identity4, mul3, mul4, positionOf, rotationOf, rotX, rotY, rotZ, transpose3,
  type Mat3, type Mat4,
} from '../math/homogeneous';
import type { Vec3 } from '../math/vec3';

export interface Serial6RParams {
  d1: number;
  a1: number;
  a2: number;
  /** Largo del antebrazo (|d4|). */
  l4: number;
  /** Del centro de la muñeca a la brida (|d6| sin herramienta). */
  l6: number;
  /** Rango [mín, máx] de cada articulación, en radianes. */
  limits: [number, number][];
}

export type Joints6R = [number, number, number, number, number, number];

export interface DHRow {
  theta: number;
  d: number;
  a: number;
  alpha: number;
}

export function validateParams(p: Serial6RParams): boolean {
  const lengths = [p.d1, p.a1, p.a2, p.l4, p.l6];
  return (
    lengths.every((v) => Number.isFinite(v) && v >= 0) &&
    p.a2 > 0 &&
    p.l4 > 0 &&
    p.limits.length === 6 &&
    p.limits.every(([lo, hi]) => Number.isFinite(lo) && Number.isFinite(hi) && lo < hi)
  );
}

/** Tabla D-H para unos ángulos q y una herramienta de longitud L. */
export function dhTable(p: Serial6RParams, q: Joints6R, tool = 0): DHRow[] {
  const h = Math.PI / 2;
  return [
    { theta: q[0], d: p.d1, a: p.a1, alpha: h },
    { theta: q[1] + h, d: 0, a: p.a2, alpha: 0 },
    { theta: q[2], d: 0, a: 0, alpha: -h },
    { theta: q[3], d: -p.l4, a: 0, alpha: h },
    { theta: q[4], d: 0, a: 0, alpha: -h },
    { theta: q[5], d: -(p.l6 + tool), a: 0, alpha: 0 },
  ];
}

/** Matriz i−1Ai = Rot(z, θ) · Tras(z, d) · Tras(x, a) · Rot(x, α). */
export function dhMatrix({ theta, d, a, alpha }: DHRow): Mat4 {
  const ct = Math.cos(theta);
  const st = Math.sin(theta);
  const ca = Math.cos(alpha);
  const sa = Math.sin(alpha);
  return [
    [ct, -ca * st, sa * st, a * ct],
    [st, ca * ct, -sa * ct, a * st],
    [0, sa, ca, d],
    [0, 0, 0, 1],
  ];
}

export interface Pose6R {
  /** T = 0A1 · 1A2 ··· 5A6 (sistema de la brida, o de la punta si hay herramienta). */
  T: Mat4;
  /** Sistemas S0…S6 respecto a la base (frames[0] es la identidad). */
  frames: Mat4[];
  /** Centro de la muñeca (origen de S4, donde se cortan los ejes de J4, J5 y J6). */
  wrist: Vec3;
  /** Punto p de T. */
  tip: Vec3;
}

export function forwardKinematics(p: Serial6RParams, q: Joints6R, tool = 0): Pose6R {
  const frames: Mat4[] = [identity4()];
  let T = identity4();
  for (const row of dhTable(p, q, tool)) {
    T = mul4(T, dhMatrix(row));
    frames.push(T);
  }
  return { T, frames, wrist: positionOf(frames[4]), tip: positionOf(T) };
}

/**
 * Orientación deseada a partir de tres giros sobre la orientación de la posición de cero:
 *   R = Rot(Z0, rumbo) · Rot(Y0, inclinación) · Rot(X0, giro) · R_cero.
 * En el cero la herramienta apunta hacia +X0, así que el giro es alrededor del eje de la herramienta, la
 * inclinación de 90° la deja apuntando hacia abajo y el rumbo la gira alrededor de la vertical.
 */
export function toolOrientation(p: Serial6RParams, heading: number, tilt: number, roll: number): Mat3 {
  const home = rotationOf(forwardKinematics(p, [0, 0, 0, 0, 0, 0]).T);
  return mul3(mul3(mul3(rotZ(heading), rotY(tilt)), rotX(roll)), home);
}

/**
 * Inversa de toolOrientation: los tres giros (rumbo, inclinación, giro) que producen la orientación R.
 * Con M = R · R_ceroᵀ = Rot(Z, rumbo)·Rot(Y, incl.)·Rot(X, giro) (ángulos de Euler Z-Y-X):
 *   incl. = atan2(−m31, √(m11² + m21²)), rumbo = atan2(m21, m11), giro = atan2(m32, m33).
 * Con la inclinación en ±90° solo cuenta rumbo ∓ giro: se devuelve giro = 0.
 */
export function orientationAngles(p: Serial6RParams, R: Mat3): { heading: number; tilt: number; roll: number } {
  const home = rotationOf(forwardKinematics(p, [0, 0, 0, 0, 0, 0]).T);
  const M = mul3(R, transpose3(home));
  const ch = Math.hypot(M[0][0], M[1][0]);
  const tilt = Math.atan2(-M[2][0], ch);
  if (ch < 1e-9) return { heading: Math.atan2(-M[0][1], M[1][1]), tilt, roll: 0 };
  return { heading: Math.atan2(M[1][0], M[0][0]), tilt, roll: Math.atan2(M[2][1], M[2][2]) };
}

export type Shoulder = 'front' | 'back';
export type Elbow = 'up' | 'down';
export type WristSign = 'pos' | 'neg';

export interface Config6R {
  shoulder: Shoulder;
  elbow: Elbow;
  /** Signo de sin q5. */
  wrist: WristSign;
}

export type IKSolution =
  | { config: Config6R; status: 'ok'; joints: Joints6R; wristSingular: boolean; shoulderSingular: boolean }
  | { config: Config6R; status: 'out-of-limits'; joints: Joints6R; violated: number[] }
  | { config: Config6R; status: 'out-of-reach' };

/**
 * Lleva cada ángulo a un valor equivalente (±2π) dentro de su rango, el más cercano a la referencia.
 * Devuelve null en la articulación que no tiene ningún equivalente dentro del rango.
 */
export function fitToLimits(p: Serial6RParams, q: number[], ref: number[]): (number | null)[] {
  return q.map((v, i) => {
    const [lo, hi] = p.limits[i];
    const eps = 1e-9;
    let best: number | null = null;
    for (const k of [-2, -1, 0, 1, 2]) {
      const c = v + k * 2 * Math.PI;
      if (c < lo - eps || c > hi + eps) continue;
      if (best === null || Math.abs(c - ref[i]) < Math.abs(best - ref[i])) best = c;
    }
    return best;
  });
}

/** Centro de la muñeca para una pose deseada: retrocede l6 + L a lo largo de a (pw = p − d6·a). */
export function wristCenter(p: Serial6RParams, R: Mat3, pos: Vec3, tool = 0): Vec3 {
  const L = p.l6 + tool;
  return { x: pos.x + L * R[0][2], y: pos.y + L * R[1][2], z: pos.z + L * R[2][2] };
}

/**
 * Cinemática inversa cerrada por desacoplo cinemático. Devuelve las ocho combinaciones (hombro × codo × muñeca),
 * cada una con su estado. Derivación:
 *  1. Centro de la muñeca pw = p + (l6 + L)·a: solo depende de q1, q2, q3.
 *  2. q1 = atan2(y, x) (hombro delante) o esa + 180° (hombro detrás). Si pw está sobre el eje de J1, q1 queda
 *     libre y se toma la de la referencia.
 *  3. En el plano del brazo, con u = C1·x + S1·y − a1 y v = z − d1:
 *       u = a2 cos φ + l4 cos(q2+q3),  v = a2 sin φ + l4 sin(q2+q3),  con φ = q2 + 90°.
 *     Sumando cuadrados: S3 = (u² + v² − a2² − l4²) / (2·a2·l4); C3 = ±√(1 − S3²) da las dos posturas del codo.
 *     Es un 2R con ángulo relativo q3 − 90°: φ = atan2(v, u) − atan2(−l4·C3, a2 + l4·S3) y q2 = φ − 90°.
 *  4. Orientación de la muñeca: R36 = (R03)ᵀ·R, y para las filas 4 a 6 de la tabla
 *       R36 = [ c4c5c6 − s4s6   …   −c4s5 ]
 *             [ s4c5c6 + c4s6   …   −s4s5 ]
 *             [ s5c6            −s5s6  c5 ]
 *     q5 = atan2(±√(1 − r33²), r33); q4 = atan2(−r23/s5, −r13/s5); q6 = atan2(−r32/s5, r31/s5).
 *     Si s5 ≈ 0 (muñeca singular) solo cuenta q4 ± q6: se fija q4 = 0 y q6 = atan2(r21, c5·r11).
 *  5. Cada ángulo se lleva a su rango con fitToLimits (±360° es la misma posición física).
 */
export function inverseKinematics(
  p: Serial6RParams,
  R: Mat3,
  pos: Vec3,
  tool = 0,
  ref: Joints6R = [0, 0, 0, 0, 0, 0],
): IKSolution[] {
  const out: IKSolution[] = [];
  const configs: Config6R[] = [];
  for (const shoulder of ['front', 'back'] as const)
    for (const elbow of ['up', 'down'] as const)
      for (const wrist of ['pos', 'neg'] as const) configs.push({ shoulder, elbow, wrist });
  if (!validateParams(p) || ![pos.x, pos.y, pos.z].every(Number.isFinite)) {
    return configs.map((config) => ({ config, status: 'out-of-reach' }));
  }

  const w = wristCenter(p, R, pos, tool);
  const rh = Math.hypot(w.x, w.y);
  const shoulderSingular = rh < 1e-9;
  const base = shoulderSingular ? ref[0] : Math.atan2(w.y, w.x);

  for (const config of configs) {
    const q1 = wrapToPi(config.shoulder === 'front' ? base : base + Math.PI);
    const c1 = Math.cos(q1);
    const s1 = Math.sin(q1);
    const u = c1 * w.x + s1 * w.y - p.a1;
    const v = w.z - p.d1;
    let S3 = (u * u + v * v - p.a2 * p.a2 - p.l4 * p.l4) / (2 * p.a2 * p.l4);
    if (Math.abs(S3) > 1 + 1e-10) {
      out.push({ config, status: 'out-of-reach' });
      continue;
    }
    S3 = Math.max(-1, Math.min(1, S3));
    // Postura del codo: se decide por la geometría (codo por encima o por debajo de la recta hombro–muñeca),
    // no por el signo de C3, que cambia de sentido entre hombro delante y hombro detrás.
    const candidates = [1, -1].map((sg) => {
      const C3 = sg * Math.sqrt(1 - S3 * S3);
      const phi = Math.atan2(v, u) - Math.atan2(-p.l4 * C3, p.a2 + p.l4 * S3);
      // Codo en el plano del brazo (u hacia delante del hombro, v hacia arriba): (a2·cos φ, a2·sin φ).
      const eu = p.a2 * Math.cos(phi);
      const ev = p.a2 * Math.sin(phi);
      const side = u * ev - v * eu; // > 0: codo a la izquierda de la recta hombro→muñeca
      const up = u >= 0 ? side >= 0 : side <= 0;
      return { q2: wrapToPi(phi - Math.PI / 2), q3: Math.atan2(S3, C3), up };
    });
    const arm = candidates.find((c) => c.up === (config.elbow === 'up')) ?? candidates[config.elbow === 'up' ? 0 : 1];

    const R03 = rotationOf(forwardKinematics(p, [q1, arm.q2, arm.q3, 0, 0, 0]).frames[3]);
    const r = mul3(transpose3(R03), R);
    const c5 = Math.max(-1, Math.min(1, r[2][2]));
    const s5abs = Math.sqrt(Math.max(0, 1 - c5 * c5));
    const s5 = config.wrist === 'pos' ? s5abs : -s5abs;
    const wristSingular = s5abs < 1e-9;
    let q4: number;
    let q6: number;
    if (wristSingular) {
      q4 = 0;
      q6 = Math.atan2(r[1][0], c5 * r[0][0]);
    } else {
      q4 = Math.atan2(-r[1][2] / s5, -r[0][2] / s5);
      q6 = Math.atan2(-r[2][1] / s5, r[2][0] / s5);
    }
    const q5 = Math.atan2(s5, c5);
    const raw = [q1, arm.q2, arm.q3, q4, q5, q6];
    const fitted = fitToLimits(p, raw, ref);
    const violated = fitted.flatMap((v, i) => (v === null ? [i] : []));
    const joints = fitted.map((v, i) => v ?? raw[i]) as Joints6R;
    if (violated.length > 0) out.push({ config, status: 'out-of-limits', joints, violated });
    else out.push({ config, status: 'ok', joints, wristSingular, shoulderSingular });
  }
  return out;
}

/** La solución válida que menos mueve las articulaciones respecto a la referencia (máximo |Δq|). */
export function closestSolution(sols: IKSolution[], ref: Joints6R): Extract<IKSolution, { status: 'ok' }> | null {
  let best: Extract<IKSolution, { status: 'ok' }> | null = null;
  let bestCost = Infinity;
  for (const s of sols) {
    if (s.status !== 'ok') continue;
    const cost = Math.max(...s.joints.map((v, i) => Math.abs(v - ref[i])));
    if (cost < bestCost) {
      bestCost = cost;
      best = s;
    }
  }
  return best;
}

/**
 * Jacobiano geométrico 6×6: filas 1–3 velocidad lineal de la punta, filas 4–6 velocidad angular.
 * Columna i (articulación rotacional): [ z_{i−1} × (p − o_{i−1}) ; z_{i−1} ].
 */
export function jacobian(p: Serial6RParams, q: Joints6R, tool = 0): number[][] {
  const { frames, tip } = forwardKinematics(p, q, tool);
  const J: number[][] = [[], [], [], [], [], []];
  for (let i = 0; i < 6; i++) {
    const z = column(frames[i], 2);
    const o = positionOf(frames[i]);
    const lin = cross3(z, { x: tip.x - o.x, y: tip.y - o.y, z: tip.z - o.z });
    [lin.x, lin.y, lin.z, z.x, z.y, z.z].forEach((v, k) => J[k].push(v));
  }
  return J;
}

/**
 * Indicadores normalizados en [0, 1] de las tres singularidades de esta familia (0 = singular):
 *  - muñeca: |sin q5| (ejes de J4 y J6 alineados);
 *  - codo: |cos q3| (brazo estirado o plegado: la muñeca en el borde del alcance);
 *  - hombro: distancia horizontal del centro de la muñeca al eje de J1, dividida por el alcance horizontal máximo.
 */
export function singularityIndices(p: Serial6RParams, q: Joints6R): { wrist: number; elbow: number; shoulder: number } {
  const w = forwardKinematics(p, q).wrist;
  const reach = p.a1 + p.a2 + p.l4;
  return {
    wrist: Math.abs(Math.sin(q[4])),
    elbow: Math.abs(Math.cos(q[2])),
    shoulder: Math.min(1, Math.hypot(w.x, w.y) / reach),
  };
}

/** Comprueba si unos ángulos están dentro de los rangos; devuelve los índices fuera de rango. */
export function limitViolations(p: Serial6RParams, q: Joints6R): number[] {
  return q.flatMap((v, i) => (v < p.limits[i][0] - 1e-9 || v > p.limits[i][1] + 1e-9 ? [i] : []));
}

