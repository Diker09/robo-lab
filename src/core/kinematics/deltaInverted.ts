/**
 * Delta invertido de tres brazos rotativos: base en el suelo, plataforma móvil por encima.
 *
 * No es el modelo de BRAD-4, que se basa en el GUS Simpson y tiene otros brazos; ese necesita su propio motor.
 *
 * Topología (la del Delta clásico, montada hacia arriba):
 *  - Tres motores en un círculo de radio R, a 0°, 120° y 240°, con el eje tangente a ese círculo.
 *  - Cada motor mueve un brazo de longitud L en su plano radial. θ se mide desde la horizontal: 0 apunta hacia fuera,
 *    90° apunta hacia arriba.
 *  - Cada antebrazo es un paralelogramo de longitud l, así que la plataforma (radio r) no gira: solo se traslada.
 *
 * Origen en el centro de la base, a la altura de los ejes de los motores; Z hacia arriba; metros y radianes.
 * Con u_i radial y t_i tangente: codo E_i = (R + L·cos θ_i)·u_i + L·sin θ_i·z, y el cierre es |P + r·u_i − E_i| = l.
 *
 * Alcance del modelo: solo geometría. No incluye topes de los motores, ángulo máximo de las rótulas, choques entre
 * piezas, masas ni fuerzas.
 */
import { cross3, dot3 } from '../math/homogeneous';
import { add3, det, sub3, type Vec3 } from '../math/vec3';

export interface DeltaParams {
  /** Radio de la base: del centro al eje de cada motor. */
  R: number;
  /** Radio de la plataforma: del centro a la articulación de cada antebrazo. */
  r: number;
  /** Brazo accionado. */
  L: number;
  /** Antebrazo (paralelogramo). */
  l: number;
}

export type JointsDelta = [number, number, number];
/** Codo hacia fuera (postura habitual) o hacia dentro, uno por brazo. */
export type ElbowDelta = 'out' | 'in';
export type ElbowsDelta = [ElbowDelta, ElbowDelta, ElbowDelta];
export const ELBOWS_OUT: ElbowsDelta = ['out', 'out', 'out'];

export interface PoseDelta {
  /** Centro de la plataforma. */
  effector: Vec3;
  motors: Vec3[];
  elbows: Vec3[];
  /** Unión de cada antebrazo con la plataforma. */
  wrists: Vec3[];
}

export type FKDeltaResult = { ok: true; pose: PoseDelta } | { ok: false; reason: 'no-assembly' | 'invalid-params' };
export type IKDeltaResult =
  | { ok: true; joints: JointsDelta }
  | { ok: false; reason: 'out-of-reach'; arms: number[] }
  | { ok: false; reason: 'invalid-params' };

const ARMS = [0, 1, 2] as const;
const PHI = ARMS.map((i) => (i * 2 * Math.PI) / 3);
/** Dirección radial y tangente de cada brazo. La tangente es el eje del motor. */
export const RADIAL: Vec3[] = PHI.map((a) => ({ x: Math.cos(a), y: Math.sin(a), z: 0 }));
export const TANGENT: Vec3[] = PHI.map((a) => ({ x: -Math.sin(a), y: Math.cos(a), z: 0 }));

const scale = (v: Vec3, k: number): Vec3 => ({ x: v.x * k, y: v.y * k, z: v.z * k });

/** Medidas positivas con las que el robot se puede armar en al menos una postura simétrica. */
export function validateParams(p: DeltaParams): boolean {
  return [p.R, p.r, p.L, p.l].every((v) => Number.isFinite(v) && v > 0) && Math.abs(p.R - p.r) < p.L + p.l;
}

function elbowAt(p: DeltaParams, i: number, theta: number): Vec3 {
  const e = scale(RADIAL[i], p.R + p.L * Math.cos(theta));
  return { ...e, z: p.L * Math.sin(theta) };
}

/**
 * FK: P está a distancia l de los tres centros C_i = E_i − r·u_i. Es la intersección de tres esferas; de las dos
 * soluciones se toma la de arriba, que es el montaje invertido.
 */
export function forwardKinematics(p: DeltaParams, q: JointsDelta): FKDeltaResult {
  if (!validateParams(p)) return { ok: false, reason: 'invalid-params' };
  const elbows = ARMS.map((i) => elbowAt(p, i, q[i]));
  const [c1, c2, c3] = elbows.map((e, i) => sub3(e, scale(RADIAL[i], p.r)));
  const a = sub3(c2, c1);
  const b = sub3(c3, c1);
  const n = cross3(a, b);
  const nn = dot3(n, n);
  // Centros alineados: no hay un punto definido.
  if (nn < 1e-14 * p.l ** 4) return { ok: false, reason: 'no-assembly' };
  // Circuncentro del triángulo de centros; P queda sobre la normal que pasa por él.
  const toCenter = scale(add3(scale(cross3(b, n), dot3(a, a)), scale(cross3(n, a), dot3(b, b))), 1 / (2 * nn));
  const h2 = p.l ** 2 - dot3(toCenter, toCenter);
  if (h2 < -1e-12 * p.l ** 2) return { ok: false, reason: 'no-assembly' };
  const h = Math.sqrt(Math.max(0, h2) / nn) * (n.z >= 0 ? 1 : -1);
  const effector = add3(add3(c1, toCenter), scale(n, h));
  return {
    ok: true,
    pose: {
      effector,
      motors: ARMS.map((i) => scale(RADIAL[i], p.R)),
      elbows,
      wrists: ARMS.map((i) => add3(effector, scale(RADIAL[i], p.r))),
    },
  };
}

/** P visto desde el motor i: `a` radial y `z` vertical hasta la unión del antebrazo, `y` fuera del plano del brazo. */
function local(p: DeltaParams, i: number, P: Vec3) {
  return { a: dot3(P, RADIAL[i]) + p.r - p.R, y: dot3(P, TANGENT[i]), z: P.z };
}

/**
 * IK: cada brazo se resuelve por separado. De (a − L·cos θ)² + y² + (z − L·sin θ)² = l² sale
 * a·cos θ + z·sin θ = k, con k = (a² + y² + z² + L² − l²) / 2L, y θ = atan2(z, a) ∓ acos(k / √(a² + z²)).
 */
export function inverseKinematics(p: DeltaParams, P: Vec3, elbows: ElbowsDelta = ELBOWS_OUT): IKDeltaResult {
  if (!validateParams(p)) return { ok: false, reason: 'invalid-params' };
  const arms: number[] = [];
  const joints = ARMS.map((i) => {
    const { a, y, z } = local(p, i, P);
    const rho = Math.hypot(a, z);
    const c = (a * a + y * y + z * z + p.L ** 2 - p.l ** 2) / (2 * p.L * rho);
    if (!(Math.abs(c) <= 1 + 1e-9)) {
      arms.push(i);
      return 0;
    }
    const d = Math.acos(Math.min(1, Math.max(-1, c)));
    const t = Math.atan2(z, a) + (elbows[i] === 'out' ? -d : d);
    return Math.atan2(Math.sin(t), Math.cos(t));
  }) as JointsDelta;
  return arms.length ? { ok: false, reason: 'out-of-reach', arms } : { ok: true, joints };
}

/** Rama de cada codo en una postura dada: la que devuelve esos mismos ángulos con la IK. */
export function elbowsOf(p: DeltaParams, q: JointsDelta, P: Vec3): ElbowsDelta {
  return ARMS.map((i) => {
    const { a, z } = local(p, i, P);
    return Math.sin(q[i] - Math.atan2(z, a)) <= 0 ? 'out' : 'in';
  }) as ElbowsDelta;
}

/** Derivar el cierre da s_i·v = (s_i·e_i)·θ̇_i, con s_i el antebrazo y e_i = ∂E_i/∂θ_i. */
function velocityTerms(p: DeltaParams, q: JointsDelta, pose: PoseDelta) {
  const s = ARMS.map((i) => sub3(pose.wrists[i], pose.elbows[i]));
  const b = ARMS.map((i) => dot3(s[i], add3(scale(RADIAL[i], -p.L * Math.sin(q[i])), { x: 0, y: 0, z: p.L * Math.cos(q[i]) })));
  return { s, b };
}

/** Jacobiano 3×3 ∂P/∂θ (m/rad), o null si los antebrazos no determinan la velocidad (singularidad paralela). */
export function jacobian(p: DeltaParams, q: JointsDelta, pose: PoseDelta): number[][] | null {
  const { s, b } = velocityTerms(p, q, pose);
  const d = dot3(s[0], cross3(s[1], s[2]));
  if (Math.abs(d) < 1e-9 * p.l ** 3) return null;
  // La inversa de la matriz de filas s_i tiene por columnas s_j × s_k / det.
  const cols = ARMS.map((i) => scale(cross3(s[(i + 1) % 3], s[(i + 2) % 3]), b[i] / d));
  return (['x', 'y', 'z'] as const).map((k) => cols.map((c) => c[k]));
}

/**
 * Distancia a cada tipo de singularidad, de 0 a 1:
 *  - serie: algún brazo queda alineado con su antebrazo y ese motor deja de mover la plataforma;
 *  - paralela: los tres antebrazos quedan en un plano y la plataforma se puede mover con los motores quietos.
 */
export function singularityIndices(p: DeltaParams, q: JointsDelta, pose: PoseDelta): { serial: number; parallel: number } {
  const { s, b } = velocityTerms(p, q, pose);
  return {
    serial: Math.min(...b.map((v) => Math.abs(v) / (p.L * p.l))),
    parallel: Math.abs(det(s.map((v) => [v.x / p.l, v.y / p.l, v.z / p.l]))),
  };
}

/** Altura máxima de la plataforma en el eje central: los tres brazos alineados con sus antebrazos. */
export function maxHeight(p: DeltaParams): number {
  return Math.sqrt((p.L + p.l) ** 2 - (p.R - p.r) ** 2);
}
