/**
 * Manipulador serial planar 2R (dos articulaciones de revolución, ejes paralelos).
 *
 * Convención (la misma de Spong, Hutchinson y Vidyasagar, "Robot Modeling and Control"):
 *  - Base en el origen, plano XY, eje Y hacia arriba.
 *  - q1: ángulo del eslabón 1 medido desde +X.
 *  - q2: ángulo del eslabón 2 relativo al eslabón 1.
 *  - Ángulos en radianes, longitudes en cualquier unidad coherente.
 *
 * Alcance de este modelo (v0.1): solo cinemática (geometría).
 * No modela límites articulares, masas, fuerzas, dinámica ni colisiones.
 */
import type { Vec2 } from '../math/vec2';
import { wrapToPi } from '../math/angles';

export interface Serial2RParams {
  l1: number;
  l2: number;
}

export interface Joints2R {
  q1: number;
  q2: number;
}

export interface Pose2R {
  base: Vec2;
  elbow: Vec2;
  effector: Vec2;
}

/**
 * Rama de la solución inversa.
 *  - 'elbow-down': sin(q2) ≥ 0
 *  - 'elbow-up':   sin(q2) ≤ 0
 * Los nombres siguen la convención del libro con Y hacia arriba; para objetivos con x < 0
 * la apariencia "arriba/abajo" se invierte, por eso el criterio real es el signo de sin(q2).
 */
export type IKBranch = 'elbow-down' | 'elbow-up';

export type IKResult =
  | { ok: true; joints: Joints2R; branch: IKBranch }
  | { ok: false; reason: 'out-of-reach' | 'invalid-params' };

const EPS = 1e-9;

export function validateParams(p: Serial2RParams): boolean {
  return Number.isFinite(p.l1) && Number.isFinite(p.l2) && p.l1 > 0 && p.l2 > 0;
}

/** Cinemática directa: x = l1 c1 + l2 c12, y = l1 s1 + l2 s12. */
export function forwardKinematics(p: Serial2RParams, q: Joints2R): Pose2R {
  const elbow = { x: p.l1 * Math.cos(q.q1), y: p.l1 * Math.sin(q.q1) };
  const q12 = q.q1 + q.q2;
  return {
    base: { x: 0, y: 0 },
    elbow,
    effector: { x: elbow.x + p.l2 * Math.cos(q12), y: elbow.y + p.l2 * Math.sin(q12) },
  };
}

/** Radios del espacio de trabajo alcanzable sin límites articulares (anillo). */
export function workspaceRadii(p: Serial2RParams): { rMin: number; rMax: number } {
  return { rMin: Math.abs(p.l1 - p.l2), rMax: p.l1 + p.l2 };
}

export function isReachable(p: Serial2RParams, target: Vec2, tol = 1e-9): boolean {
  const r = Math.hypot(target.x, target.y);
  const { rMin, rMax } = workspaceRadii(p);
  return r <= rMax + tol && r >= rMin - tol;
}

/**
 * Cinemática inversa analítica:
 *   c2 = (x² + y² − l1² − l2²) / (2 l1 l2)
 *   q2 = atan2(±√(1 − c2²), c2)
 *   q1 = atan2(y, x) − atan2(l2 s2, l1 + l2 c2)
 * Si el objetivo está en el origen con l1 = l2 hay infinitas soluciones para q1;
 * en ese caso atan2(0,0) = 0 y se devuelve q1 = 0 (una de ellas).
 */
export function inverseKinematics(p: Serial2RParams, target: Vec2, branch: IKBranch = 'elbow-down'): IKResult {
  if (!validateParams(p)) return { ok: false, reason: 'invalid-params' };
  const { x, y } = target;
  const c2raw = (x * x + y * y - p.l1 * p.l1 - p.l2 * p.l2) / (2 * p.l1 * p.l2);
  if (c2raw > 1 + 1e-9 || c2raw < -1 - 1e-9) return { ok: false, reason: 'out-of-reach' };
  const c2 = Math.min(1, Math.max(-1, c2raw));
  const s2abs = Math.sqrt(Math.max(0, 1 - c2 * c2));
  const s2 = branch === 'elbow-down' ? s2abs : -s2abs;
  const q2 = Math.atan2(s2, c2);
  const q1 = wrapToPi(Math.atan2(y, x) - Math.atan2(p.l2 * s2, p.l1 + p.l2 * c2));
  return { ok: true, joints: { q1, q2 }, branch };
}

/** Jacobiano geométrico (parte lineal) J = ∂(x,y)/∂(q1,q2). */
export function jacobian(p: Serial2RParams, q: Joints2R): [[number, number], [number, number]] {
  const s1 = Math.sin(q.q1);
  const c1 = Math.cos(q.q1);
  const s12 = Math.sin(q.q1 + q.q2);
  const c12 = Math.cos(q.q1 + q.q2);
  return [
    [-p.l1 * s1 - p.l2 * s12, -p.l2 * s12],
    [p.l1 * c1 + p.l2 * c12, p.l2 * c12],
  ];
}

/** det J = l1 l2 sin(q2). Cero ⇔ brazo extendido o plegado (singularidad). */
export function jacobianDeterminant(p: Serial2RParams, q: Joints2R): number {
  return p.l1 * p.l2 * Math.sin(q.q2);
}

/** Índice normalizado en [0,1]: |sin q2|. 0 = singular. */
export function singularityIndex(q: Joints2R): number {
  return Math.abs(Math.sin(q.q2));
}

export const SERIAL_2R_EPS = EPS;
