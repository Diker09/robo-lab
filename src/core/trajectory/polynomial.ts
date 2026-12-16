/**
 * Trayectorias polinómicas de una articulación, de reposo a reposo.
 *
 * - Cúbica: posición y velocidad fijadas en los extremos (velocidad cero).
 * - Quíntica: además aceleración cero en los extremos.
 *
 * q(t) = a0 + a1 t + a2 t² + a3 t³ (+ a4 t⁴ + a5 t⁵), con 0 ≤ t ≤ tf.
 * Fuera de [0, tf] la articulación está quieta en q0 o qf.
 */

export interface JointSample {
  q: number;
  qd: number;
  qdd: number;
}

function check(tf: number) {
  if (!(Number.isFinite(tf) && tf > 0)) throw new Error('La duración debe ser positiva');
}

/** Coeficientes [a0, a1, a2, a3] de la cúbica de reposo a reposo. */
export function cubicCoefficients(q0: number, qf: number, tf: number): [number, number, number, number] {
  check(tf);
  const d = qf - q0;
  return [q0, 0, (3 * d) / tf ** 2, (-2 * d) / tf ** 3];
}

/** Coeficientes [a0 … a5] de la quíntica de reposo a reposo. */
export function quinticCoefficients(q0: number, qf: number, tf: number): [number, number, number, number, number, number] {
  check(tf);
  const d = qf - q0;
  return [q0, 0, 0, (10 * d) / tf ** 3, (-15 * d) / tf ** 4, (6 * d) / tf ** 5];
}

function evaluate(a: number[], t: number): JointSample {
  let q = 0;
  let qd = 0;
  let qdd = 0;
  for (let i = 0; i < a.length; i++) {
    q += a[i] * t ** i;
    if (i >= 1) qd += i * a[i] * t ** (i - 1);
    if (i >= 2) qdd += i * (i - 1) * a[i] * t ** (i - 2);
  }
  return { q, qd, qdd };
}

function sample(a: number[], q0: number, qf: number, tf: number, t: number): JointSample {
  if (t <= 0) return { q: q0, qd: 0, qdd: 0 };
  if (t >= tf) return { q: qf, qd: 0, qdd: 0 };
  return evaluate(a, t);
}

export const cubicAt = (q0: number, qf: number, tf: number, t: number): JointSample =>
  sample(cubicCoefficients(q0, qf, tf), q0, qf, tf, t);

export const quinticAt = (q0: number, qf: number, tf: number, t: number): JointSample =>
  sample(quinticCoefficients(q0, qf, tf), q0, qf, tf, t);

/** Velocidad máxima (en t = tf/2): 1.5·Δ/tf en la cúbica y 1.875·Δ/tf en la quíntica. */
export const cubicPeakVelocity = (q0: number, qf: number, tf: number): number => (1.5 * (qf - q0)) / tf;
export const quinticPeakVelocity = (q0: number, qf: number, tf: number): number => (15 * (qf - q0)) / (8 * tf);
