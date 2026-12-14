/**
 * Manipulador serial planar 3R (tres articulaciones de revolución, ejes paralelos a Z).
 *
 * Convención:
 *  - Base en el origen, el brazo se mueve en el plano XY (z = 0).
 *  - q1 desde +X; q2 relativo al eslabón 1; q3 relativo al eslabón 2. Radianes.
 *  - Orientación del efector: φ = q1 + q2 + q3 (ángulo del eslabón 3 respecto a +X).
 *
 * Tarea completa (x, y, φ): 3 GDL para 3 incógnitas, con dos ramas de solución.
 * Tarea solo de posición (x, y): el brazo es redundante (infinitas soluciones, una por cada φ alcanzable).
 *
 * Alcance del modelo: solo cinemática (geometría). No modela límites articulares, masas, fuerzas ni colisiones.
 */
import type { Vec2 } from '../math/vec2';
import { wrapToPi } from '../math/angles';

export interface Serial3RParams {
  l1: number;
  l2: number;
  l3: number;
}

export interface Joints3R {
  q1: number;
  q2: number;
  q3: number;
}

export interface Pose3R {
  base: Vec2;
  /** Articulación 2 (extremo del eslabón 1). */
  j2: Vec2;
  /** Articulación 3, la "muñeca" (extremo del eslabón 2). */
  j3: Vec2;
  effector: Vec2;
  /** Orientación del efector, envuelta a (−π, π]. */
  phi: number;
}

export interface Target3R {
  x: number;
  y: number;
  phi: number;
}

/** Rama según el signo de sin(q2). */
export type Branch3R = 'sin-q2-pos' | 'sin-q2-neg';

export type IK3RResult =
  | { ok: true; joints: Joints3R; branch: Branch3R }
  | { ok: false; reason: 'out-of-reach' | 'invalid-params' };

export function validateParams(p: Serial3RParams): boolean {
  return [p.l1, p.l2, p.l3].every((l) => Number.isFinite(l) && l > 0);
}

/**
 * FK por composición: cada eslabón suma l_i·(cos θ_i, sin θ_i), con θ_i el ángulo absoluto
 * θ1 = q1, θ2 = q1 + q2, θ3 = q1 + q2 + q3.
 */
export function forwardKinematics(p: Serial3RParams, q: Joints3R): Pose3R {
  const t1 = q.q1;
  const t2 = t1 + q.q2;
  const t3 = t2 + q.q3;
  const j2 = { x: p.l1 * Math.cos(t1), y: p.l1 * Math.sin(t1) };
  const j3 = { x: j2.x + p.l2 * Math.cos(t2), y: j2.y + p.l2 * Math.sin(t2) };
  const effector = { x: j3.x + p.l3 * Math.cos(t3), y: j3.y + p.l3 * Math.sin(t3) };
  return { base: { x: 0, y: 0 }, j2, j3, effector, phi: wrapToPi(t3) };
}

/**
 * Radios alcanzables por la punta, para alguna orientación (sin límites articulares).
 * rMax = l1 + l2 + l3. rMin = max(0, l_mayor − suma de los otros dos).
 */
export function workspaceRadii(p: Serial3RParams): { rMin: number; rMax: number } {
  const ls = [p.l1, p.l2, p.l3];
  const sum = ls[0] + ls[1] + ls[2];
  const big = Math.max(...ls);
  return { rMin: Math.max(0, big - (sum - big)), rMax: sum };
}

/** Punto de muñeca: el efector retrocedido l3 en la dirección φ. */
export function wristPoint(p: Serial3RParams, t: Target3R): Vec2 {
  return { x: t.x - p.l3 * Math.cos(t.phi), y: t.y - p.l3 * Math.sin(t.phi) };
}

/** ¿Existe solución para la pose (x, y, φ)? La muñeca debe quedar en el anillo de l1, l2. */
export function isPoseReachable(p: Serial3RParams, t: Target3R, tol = 1e-9): boolean {
  const w = wristPoint(p, t);
  const r = Math.hypot(w.x, w.y);
  return r <= p.l1 + p.l2 + tol && r >= Math.abs(p.l1 - p.l2) - tol;
}

/**
 * IK analítica para la pose completa (x, y, φ). Derivación:
 *  1. La muñeca w = (x − l3 cos φ, y − l3 sin φ) depende solo de q1 y q2.
 *  2. Triángulo base–articulación 2–muñeca, ley de cosenos con el ángulo interior α en la articulación 2:
 *       |w|² = l1² + l2² − 2 l1 l2 cos α,   y   q2 = ±(π − α).
 *  3. Ángulo interior β en la base, otra vez por ley de cosenos:
 *       l2² = l1² + |w|² − 2 l1 |w| cos β,  q1 = atan2(w_y, w_x) ∓ β  (signo opuesto a q2).
 *  4. q3 = φ − q1 − q2.
 * Si |w| = 0 (solo posible con l1 = l2), q1 queda libre: se devuelve la que apunta hacia +X.
 */
export function inverseKinematics(p: Serial3RParams, t: Target3R, branch: Branch3R = 'sin-q2-pos'): IK3RResult {
  if (!validateParams(p)) return { ok: false, reason: 'invalid-params' };
  if (![t.x, t.y, t.phi].every(Number.isFinite)) return { ok: false, reason: 'out-of-reach' };
  const w = wristPoint(p, t);
  const r2 = w.x * w.x + w.y * w.y;
  const r = Math.sqrt(r2);
  const tol = 1e-9 * (p.l1 + p.l2);
  if (r > p.l1 + p.l2 + tol || r < Math.abs(p.l1 - p.l2) - tol) return { ok: false, reason: 'out-of-reach' };

  const clamp = (v: number) => Math.min(1, Math.max(-1, v));
  const cosAlpha = clamp((p.l1 * p.l1 + p.l2 * p.l2 - r2) / (2 * p.l1 * p.l2));
  const alpha = Math.acos(cosAlpha);
  const sign = branch === 'sin-q2-pos' ? 1 : -1;
  const q2 = sign * (Math.PI - alpha);
  const beta = r < 1e-12 ? 0 : Math.acos(clamp((p.l1 * p.l1 + r2 - p.l2 * p.l2) / (2 * p.l1 * r)));
  const q1 = wrapToPi(Math.atan2(w.y, w.x) - sign * beta);
  const q3 = wrapToPi(t.phi - q1 - q2);
  return { ok: true, joints: { q1, q2: wrapToPi(q2), q3 }, branch };
}

/**
 * Jacobiano de la tarea (x, y, φ) respecto a (q1, q2, q3). Con s1 = sin q1, s12 = sin(q1+q2), s123 = sin(q1+q2+q3):
 *   [ −l1 s1 − l2 s12 − l3 s123   −l2 s12 − l3 s123   −l3 s123 ]
 *   [  l1 c1 + l2 c12 + l3 c123    l2 c12 + l3 c123    l3 c123 ]
 *   [  1                           1                   1       ]
 */
export function jacobian(p: Serial3RParams, q: Joints3R): number[][] {
  const t1 = q.q1;
  const t2 = t1 + q.q2;
  const t3 = t2 + q.q3;
  const a3x = -p.l3 * Math.sin(t3);
  const a3y = p.l3 * Math.cos(t3);
  const a2x = a3x - p.l2 * Math.sin(t2);
  const a2y = a3y + p.l2 * Math.cos(t2);
  const a1x = a2x - p.l1 * Math.sin(t1);
  const a1y = a2y + p.l1 * Math.cos(t1);
  return [
    [a1x, a2x, a3x],
    [a1y, a2y, a3y],
    [1, 1, 1],
  ];
}

/**
 * det J = l1 l2 sin q2. Se obtiene restando columnas (c1 − c2, c2 − c3): l3 desaparece y queda el determinante
 * del 2R formado por l1 y l2. Singular ⇔ eslabones 1 y 2 alineados (extendidos o plegados).
 */
export function jacobianDeterminant(p: Serial3RParams, q: Joints3R): number {
  return p.l1 * p.l2 * Math.sin(q.q2);
}

/** Índice normalizado en [0,1]: |sin q2|. 0 = singular para la tarea (x, y, φ). */
export function singularityIndex(q: Joints3R): number {
  return Math.abs(Math.sin(q.q2));
}
