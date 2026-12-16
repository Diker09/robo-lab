/**
 * Dinámica de un eslabón que gira en un plano vertical alrededor de un extremo.
 *
 * Modelo: barra uniforme de masa m y longitud l, más una carga puntual M en la punta.
 * q se mide desde la horizontal. Sin fricción. Ecuación (Lagrange):
 *
 *   τ = I·q̈ + (m·l/2 + M·l)·g·cos q,   con I = m·l²/3 + M·l²
 */

export const G = 9.81;

export interface Link1 {
  /** Masa de la barra (kg). */
  m: number;
  /** Longitud (m). */
  l: number;
  /** Carga puntual en la punta (kg). */
  payload?: number;
}

function check(p: Link1) {
  if (!(p.m >= 0 && p.l > 0 && (p.payload ?? 0) >= 0)) throw new Error('Parámetros del eslabón no válidos');
}

/** Inercia respecto al eje de giro (kg·m²). */
export function inertia(p: Link1): number {
  check(p);
  return (p.m * p.l ** 2) / 3 + (p.payload ?? 0) * p.l ** 2;
}

/** Par de gravedad (N·m) en la postura q (rad). */
export function gravityTorque(p: Link1, q: number, g = G): number {
  check(p);
  return (p.m * p.l * 0.5 + (p.payload ?? 0) * p.l) * g * Math.cos(q);
}

/** Par total que debe dar el motor para tener la aceleración qdd (rad/s²) en la postura q. */
export function torque(p: Link1, q: number, qdd: number, g = G): number {
  return inertia(p) * qdd + gravityTorque(p, q, g);
}

/** Energía total (cinética + potencial, cero en q = 0) para comprobar el modelo. */
export function energy(p: Link1, q: number, qd: number, g = G): number {
  return 0.5 * inertia(p) * qd ** 2 + (p.m * p.l * 0.5 + (p.payload ?? 0) * p.l) * g * Math.sin(q);
}
