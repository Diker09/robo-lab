import { describe, expect, it } from 'vitest';
import { deg2rad } from '../math/angles';
import { energy, gravityTorque, inertia, torque } from './link1';

describe('eslabón en plano vertical', () => {
  it('valores a mano: barra de 2 kg y 0.5 m', () => {
    const p = { m: 2, l: 0.5 };
    expect(inertia(p)).toBeCloseTo(2 * 0.25 / 3, 12);
    expect(gravityTorque(p, 0)).toBeCloseTo(2 * 9.81 * 0.25, 12); // 4.905 N·m
    expect(gravityTorque(p, deg2rad(90))).toBeCloseTo(0, 12);
  });

  it('con carga en la punta', () => {
    const p = { m: 2, l: 0.5, payload: 1 };
    const q = deg2rad(30);
    const expected = (2 * 0.25 / 3 + 0.25) * 3 + (0.5 + 0.5) * 9.81 * Math.cos(q);
    expect(torque(p, q, 3)).toBeCloseTo(expected, 12);
  });

  it('sin par del motor, la energía se conserva al integrar el movimiento libre', () => {
    const p = { m: 1.5, l: 0.8, payload: 0.4 };
    let q = deg2rad(60);
    let qd = 0;
    const e0 = energy(p, q, qd);
    const dt = 1e-4;
    const acc = (qq: number) => -gravityTorque(p, qq) / inertia(p);
    for (let i = 0; i < 20000; i++) {
      // Verlet de velocidades
      const a0 = acc(q);
      q += qd * dt + 0.5 * a0 * dt * dt;
      qd += 0.5 * (a0 + acc(q)) * dt;
    }
    expect(energy(p, q, qd)).toBeCloseTo(e0, 6);
  });

  it('rechaza parámetros imposibles', () => {
    expect(() => inertia({ m: 1, l: 0 })).toThrow();
    expect(() => gravityTorque({ m: -1, l: 1 }, 0)).toThrow();
  });
});
