/**
 * Robot SCARA (RRPR): dos revolutas de eje vertical, un eje prismático vertical y una rotación de herramienta.
 *
 * Convención de ROBO LAB (Z hacia arriba, base en el origen):
 *  - q1: giro del hombro desde +X, alrededor de Z. q2: giro del codo relativo al brazo 1. Radianes.
 *  - Los brazos l1 y l2 se mueven en el plano horizontal z = h (h = altura de los brazos sobre la base).
 *  - d3: carrera del eje prismático HACIA ABAJO, medida desde z = h. La herramienta queda en z = h − d3.
 *    La carrera admitida es dMin ≤ d3 ≤ dMax.
 *  - q4: giro de la herramienta alrededor de Z, relativo al brazo 2. Orientación de la herramienta
 *    ψ = q1 + q2 + q4 (otros textos, p. ej. Spong, usan q1 + q2 − q4 por orientar Z hacia abajo).
 *
 * Alcance del modelo: solo cinemática (geometría). No modela masas, fuerzas, límites de q1, q2, q4 ni colisiones.
 */
import type { Vec3 } from '../math/vec3';
import { wrapToPi } from '../math/angles';

export interface ScaraParams {
  l1: number;
  l2: number;
  /** Altura del plano de los brazos sobre la base. */
  h: number;
  /** Carrera mínima y máxima del eje prismático (hacia abajo desde z = h). */
  dMin: number;
  dMax: number;
}

export interface JointsScara {
  q1: number;
  q2: number;
  d3: number;
  q4: number;
}

export interface PoseScara {
  base: Vec3;
  /** Hombro: eje de q1, a la altura de los brazos. */
  shoulder: Vec3;
  elbow: Vec3;
  /** Parte superior del eje prismático (extremo del brazo 2). */
  quill: Vec3;
  /** Punta de la herramienta. */
  effector: Vec3;
  /** Orientación de la herramienta alrededor de Z, envuelta a (−π, π]. */
  psi: number;
}

export interface TargetScara {
  x: number;
  y: number;
  z: number;
  psi: number;
}

/**
 * Rama de la solución en el plano, vista desde arriba mirando de la base hacia el objetivo:
 *  - 'right': codo a la derecha (sin q2 ≥ 0)
 *  - 'left':  codo a la izquierda (sin q2 ≤ 0)
 */
export type ScaraBranch = 'right' | 'left';

export type IKScaraResult =
  | { ok: true; joints: JointsScara; branch: ScaraBranch }
  | { ok: false; reason: 'out-of-reach' | 'out-of-stroke' | 'invalid-params' };

export function validateParams(p: ScaraParams): boolean {
  const fin = [p.l1, p.l2, p.h, p.dMin, p.dMax].every(Number.isFinite);
  return fin && p.l1 > 0 && p.l2 > 0 && p.h > 0 && p.dMin >= 0 && p.dMax > p.dMin;
}

export function forwardKinematics(p: ScaraParams, q: JointsScara): PoseScara {
  const a = q.q1;
  const b = q.q1 + q.q2;
  const ex = p.l1 * Math.cos(a);
  const ey = p.l1 * Math.sin(a);
  const x = ex + p.l2 * Math.cos(b);
  const y = ey + p.l2 * Math.sin(b);
  return {
    base: { x: 0, y: 0, z: 0 },
    shoulder: { x: 0, y: 0, z: p.h },
    elbow: { x: ex, y: ey, z: p.h },
    quill: { x, y, z: p.h },
    effector: { x, y, z: p.h - q.d3 },
    psi: wrapToPi(q.q1 + q.q2 + q.q4),
  };
}

/** El espacio de trabajo es un cilindro hueco: anillo r ∈ [|l1 − l2|, l1 + l2], z ∈ [h − dMax, h − dMin]. */
export function workspace(p: ScaraParams): { rMin: number; rMax: number; zMin: number; zMax: number } {
  return { rMin: Math.abs(p.l1 - p.l2), rMax: p.l1 + p.l2, zMin: p.h - p.dMax, zMax: p.h - p.dMin };
}

export function strokeOk(p: ScaraParams, d3: number, tol = 1e-9): boolean {
  return d3 >= p.dMin - tol && d3 <= p.dMax + tol;
}

/**
 * IK analítica. Se separa en dos problemas independientes:
 *  - Vertical: d3 = h − z (lineal). Fuera de [dMin, dMax] → 'out-of-stroke'.
 *  - Horizontal: posición (x, y) del extremo del brazo 2 con proyección sobre los ejes del brazo 1:
 *      c2 = (x² + y² − l1² − l2²) / (2 l1 l2),  s2 = ±√(1 − c2²)
 *      k1 = l1 + l2 c2,  k2 = l2 s2
 *      [cos q1, sin q1] = [k1 x + k2 y, k1 y − k2 x] / (x² + y²)   (rotación inversa del vector (k1, k2))
 *  - Herramienta: q4 = ψ − q1 − q2.
 * En el eje (x = y = 0, solo con l1 = l2) q1 queda libre: se devuelve q1 = 0.
 */
export function inverseKinematics(p: ScaraParams, t: TargetScara, branch: ScaraBranch = 'right'): IKScaraResult {
  if (!validateParams(p)) return { ok: false, reason: 'invalid-params' };
  if (![t.x, t.y, t.z, t.psi].every(Number.isFinite)) return { ok: false, reason: 'out-of-reach' };
  const r2 = t.x * t.x + t.y * t.y;
  const c2raw = (r2 - p.l1 * p.l1 - p.l2 * p.l2) / (2 * p.l1 * p.l2);
  if (c2raw > 1 + 1e-9 || c2raw < -1 - 1e-9) return { ok: false, reason: 'out-of-reach' };
  const d3 = p.h - t.z;
  if (!strokeOk(p, d3)) return { ok: false, reason: 'out-of-stroke' };

  const c2 = Math.min(1, Math.max(-1, c2raw));
  const s2 = (branch === 'right' ? 1 : -1) * Math.sqrt(Math.max(0, 1 - c2 * c2));
  const q2 = Math.atan2(s2, c2);
  const k1 = p.l1 + p.l2 * c2;
  const k2 = p.l2 * s2;
  const q1 = r2 < 1e-24 ? 0 : Math.atan2(k1 * t.y - k2 * t.x, k1 * t.x + k2 * t.y);
  const q4 = wrapToPi(t.psi - q1 - q2);
  return { ok: true, joints: { q1, q2, d3: Math.min(p.dMax, Math.max(p.dMin, d3)), q4 }, branch };
}

/**
 * Jacobiano de la tarea (x, y, z, ψ) respecto a (q1, q2, d3, q4):
 *   [ −l1 s1 − l2 s12   −l2 s12    0   0 ]
 *   [  l1 c1 + l2 c12    l2 c12    0   0 ]
 *   [  0                 0        −1   0 ]
 *   [  1                 1         0   1 ]
 */
export function jacobian(p: ScaraParams, q: JointsScara): number[][] {
  const s1 = Math.sin(q.q1);
  const c1 = Math.cos(q.q1);
  const s12 = Math.sin(q.q1 + q.q2);
  const c12 = Math.cos(q.q1 + q.q2);
  return [
    [-p.l1 * s1 - p.l2 * s12, -p.l2 * s12, 0, 0],
    [p.l1 * c1 + p.l2 * c12, p.l2 * c12, 0, 0],
    [0, 0, -1, 0],
    [1, 1, 0, 1],
  ];
}

/** det J = −l1 l2 sin q2 (el bloque vertical y de herramienta aporta −1). Singular con el brazo extendido o plegado. */
export function jacobianDeterminant(p: ScaraParams, q: JointsScara): number {
  return -p.l1 * p.l2 * Math.sin(q.q2);
}

export function singularityIndex(q: JointsScara): number {
  return Math.abs(Math.sin(q.q2));
}
