/**
 * Robot cartesiano (gantry) PPP: tres ejes prismáticos ortogonales, alineados con X, Y y Z.
 *
 * Convención de ROBO LAB (Z hacia arriba):
 *  - d1, d2, d3: desplazamiento de cada carro desde su tope de inicio, en metros. 0 ≤ d_i ≤ carrera_i.
 *  - origin: posición de la punta cuando d = (0, 0, 0) (el "home" de la máquina).
 *  - Punta: p = origin + (d1, d2, d3). La orientación de la herramienta es fija (no hay ejes de giro).
 *
 * Alcance del modelo: solo cinemática (geometría). No modela masas, fuerzas, flexión del pórtico ni colisiones.
 */
import type { Vec3 } from '../math/vec3';

export interface CartesianParams {
  origin: Vec3;
  /** Carrera de cada eje (> 0). */
  stroke: Vec3;
}

export interface JointsCartesian {
  d1: number;
  d2: number;
  d3: number;
}

export type Axis = 'x' | 'y' | 'z';

export type IKCartesianResult =
  | { ok: true; joints: JointsCartesian }
  | { ok: false; reason: 'out-of-reach'; axes: Axis[] }
  | { ok: false; reason: 'invalid-params' };

export function validateParams(p: CartesianParams): boolean {
  const o = [p.origin.x, p.origin.y, p.origin.z];
  const s = [p.stroke.x, p.stroke.y, p.stroke.z];
  return o.every(Number.isFinite) && s.every((v) => Number.isFinite(v) && v > 0);
}

/** FK lineal: p = origin + d. */
export function forwardKinematics(p: CartesianParams, q: JointsCartesian): { effector: Vec3 } {
  return { effector: { x: p.origin.x + q.d1, y: p.origin.y + q.d2, z: p.origin.z + q.d3 } };
}

/** Espacio de trabajo: la caja [origin, origin + stroke]. */
export function workspaceBox(p: CartesianParams): { min: Vec3; max: Vec3 } {
  return {
    min: { ...p.origin },
    max: { x: p.origin.x + p.stroke.x, y: p.origin.y + p.stroke.y, z: p.origin.z + p.stroke.z },
  };
}

export function jointsWithinStroke(p: CartesianParams, q: JointsCartesian, tol = 1e-9): boolean {
  return q.d1 >= -tol && q.d1 <= p.stroke.x + tol
    && q.d2 >= -tol && q.d2 <= p.stroke.y + tol
    && q.d3 >= -tol && q.d3 <= p.stroke.z + tol;
}

/** IK lineal: d = p − origin. Si algún eje sale de su carrera, se informa cuál. Solución única. */
export function inverseKinematics(p: CartesianParams, target: Vec3, tol = 1e-9): IKCartesianResult {
  if (!validateParams(p)) return { ok: false, reason: 'invalid-params' };
  const d = { d1: target.x - p.origin.x, d2: target.y - p.origin.y, d3: target.z - p.origin.z };
  const axes: Axis[] = [];
  const check = (v: number, s: number, a: Axis) => {
    if (!Number.isFinite(v) || v < -tol || v > s + tol) axes.push(a);
  };
  check(d.d1, p.stroke.x, 'x');
  check(d.d2, p.stroke.y, 'y');
  check(d.d3, p.stroke.z, 'z');
  if (axes.length) return { ok: false, reason: 'out-of-reach', axes };
  const clamp = (v: number, s: number) => Math.min(s, Math.max(0, v));
  return { ok: true, joints: { d1: clamp(d.d1, p.stroke.x), d2: clamp(d.d2, p.stroke.y), d3: clamp(d.d3, p.stroke.z) } };
}

/** Jacobiano ∂(x,y,z)/∂(d1,d2,d3) = identidad 3×3: constante, det = 1, sin singularidades. */
export function jacobian(): number[][] {
  return [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
}
