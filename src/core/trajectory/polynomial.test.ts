import { describe, expect, it } from 'vitest';
import {
  cubicAt, cubicCoefficients, cubicPeakVelocity, quinticAt, quinticCoefficients, quinticPeakVelocity,
} from './polynomial';

describe('trayectoria cúbica', () => {
  it('coeficientes a mano: de 20° a 75° en 4 s', () => {
    const [a0, a1, a2, a3] = cubicCoefficients(20, 75, 4);
    expect(a0).toBe(20);
    expect(a1).toBe(0);
    expect(a2).toBeCloseTo(3 * 55 / 16, 12); // 10.3125
    expect(a3).toBeCloseTo(-2 * 55 / 64, 12); // −1.71875
  });

  it('cumple las condiciones de contorno y es simétrica', () => {
    for (const [q0, qf, tf] of [[20, 75, 4], [-1, 2, 0.5], [3, -3, 7]]) {
      expect(cubicAt(q0, qf, tf, 0)).toEqual({ q: q0, qd: 0, qdd: 0 });
      const end = cubicAt(q0, qf, tf, tf - 1e-12);
      expect(end.q).toBeCloseTo(qf, 6);
      expect(end.qd).toBeCloseTo(0, 6);
      expect(cubicAt(q0, qf, tf, tf / 2).q).toBeCloseTo((q0 + qf) / 2, 12);
      expect(cubicAt(q0, qf, tf, tf / 2).qd).toBeCloseTo(cubicPeakVelocity(q0, qf, tf), 12);
    }
  });

  it('la velocidad es la derivada de la posición (diferencias finitas)', () => {
    const h = 1e-6;
    for (const t of [0.3, 1.1, 2.7]) {
      const fd = (cubicAt(20, 75, 4, t + h).q - cubicAt(20, 75, 4, t - h).q) / (2 * h);
      expect(cubicAt(20, 75, 4, t).qd).toBeCloseTo(fd, 5);
      const fa = (cubicAt(20, 75, 4, t + h).qd - cubicAt(20, 75, 4, t - h).qd) / (2 * h);
      expect(cubicAt(20, 75, 4, t).qdd).toBeCloseTo(fa, 4);
    }
  });

  it('rechaza duraciones no positivas', () => {
    expect(() => cubicCoefficients(0, 1, 0)).toThrow();
    expect(() => quinticCoefficients(0, 1, -2)).toThrow();
    expect(() => cubicCoefficients(0, 1, Number.NaN)).toThrow();
  });
});

describe('trayectoria quíntica', () => {
  it('aceleración nula en los extremos y pico de velocidad 15Δ/(8tf)', () => {
    const q0 = 10;
    const qf = 90;
    const tf = 2;
    const a = quinticCoefficients(q0, qf, tf);
    expect(a[3]).toBeCloseTo(100, 12); // 10·80/8
    expect(quinticAt(q0, qf, tf, 1e-9).qdd).toBeCloseTo(0, 5);
    const end = quinticAt(q0, qf, tf, tf - 1e-9);
    expect(end.q).toBeCloseTo(qf, 6);
    expect(end.qd).toBeCloseTo(0, 5);
    expect(end.qdd).toBeCloseTo(0, 4);
    expect(quinticAt(q0, qf, tf, 1).qd).toBeCloseTo(quinticPeakVelocity(q0, qf, tf), 12);
    expect(quinticPeakVelocity(q0, qf, tf)).toBeCloseTo(75, 12);
  });
});
