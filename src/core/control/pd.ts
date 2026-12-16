/**
 * Control PD de una articulación modelada como J·q̈ + b·q̇ = τ.
 *
 * Con τ = Kp·(qd − q) − Kd·q̇ el lazo cerrado es J·s² + (b + Kd)·s + Kp = 0, es decir
 * ωn = √(Kp/J) y ζ = (b + Kd) / (2·√(Kp·J)).
 */

export interface Joint1 {
  /** Inercia vista por el actuador (kg·m²). */
  J: number;
  /** Fricción viscosa (N·m·s/rad). */
  b: number;
}

function check(p: Joint1) {
  if (!(p.J > 0 && p.b >= 0)) throw new Error('Parámetros de la articulación no válidos');
}

/** Ganancias para una frecuencia natural y un amortiguamiento deseados. */
export function pdGains(p: Joint1, wn: number, zeta: number): { kp: number; kd: number } {
  check(p);
  if (!(wn > 0 && zeta >= 0)) throw new Error('ωn debe ser positiva y ζ no negativa');
  return { kp: p.J * wn ** 2, kd: 2 * zeta * wn * p.J - p.b };
}

/** ωn y ζ que resultan de unas ganancias. */
export function closedLoop(p: Joint1, kp: number, kd: number): { wn: number; zeta: number } {
  check(p);
  if (!(kp > 0)) throw new Error('Kp debe ser positiva');
  return { wn: Math.sqrt(kp / p.J), zeta: (p.b + kd) / (2 * Math.sqrt(kp * p.J)) };
}

/** Sobreimpulso ante un escalón, en tanto por uno (0 si ζ ≥ 1). */
export function overshoot(zeta: number): number {
  if (zeta >= 1) return 0;
  if (zeta <= 0) return 1;
  return Math.exp((-zeta * Math.PI) / Math.sqrt(1 - zeta ** 2));
}

/** Inercia vista por el motor a través de una reducción N:1 (N > 1 reduce la velocidad). */
export function reflectedInertia(motorJ: number, loadJ: number, N: number): number {
  if (!(motorJ >= 0 && loadJ >= 0 && N > 0)) throw new Error('Parámetros no válidos');
  return motorJ + loadJ / N ** 2;
}

/** Respuesta a un escalón unitario (sistema subamortiguado, críticamente o sobreamortiguado). */
export function stepResponse(wn: number, zeta: number, t: number): number {
  if (t <= 0) return 0;
  if (Math.abs(zeta - 1) < 1e-9) return 1 - (1 + wn * t) * Math.exp(-wn * t);
  if (zeta < 1) {
    const wd = wn * Math.sqrt(1 - zeta ** 2);
    return 1 - Math.exp(-zeta * wn * t) * (Math.cos(wd * t) + (zeta / Math.sqrt(1 - zeta ** 2)) * Math.sin(wd * t));
  }
  const r = Math.sqrt(zeta ** 2 - 1);
  const s1 = -wn * (zeta - r);
  const s2 = -wn * (zeta + r);
  return 1 + (s2 * Math.exp(s1 * t) - s1 * Math.exp(s2 * t)) / (s1 - s2);
}
