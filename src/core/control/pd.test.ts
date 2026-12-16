import { describe, expect, it } from 'vitest';
import { closedLoop, overshoot, pdGains, reflectedInertia, stepResponse } from './pd';

describe('control PD de una articulación', () => {
  it('ganancias a mano para ωn = 10 rad/s y ζ = 1', () => {
    const g = pdGains({ J: 0.5, b: 0.1 }, 10, 1);
    expect(g.kp).toBeCloseTo(50, 12);
    expect(g.kd).toBeCloseTo(9.9, 12);
    const back = closedLoop({ J: 0.5, b: 0.1 }, g.kp, g.kd);
    expect(back.wn).toBeCloseTo(10, 12);
    expect(back.zeta).toBeCloseTo(1, 12);
  });

  it('ζ = 0.25 da un sobreimpulso del 44.4 %', () => {
    const r = closedLoop({ J: 0.2, b: 0 }, 20, 1);
    expect(r.wn).toBeCloseTo(10, 12);
    expect(r.zeta).toBeCloseTo(0.25, 12);
    expect(overshoot(r.zeta)).toBeCloseTo(0.4443, 4);
    expect(overshoot(1)).toBe(0);
  });

  it('el pico de la respuesta al escalón coincide con el sobreimpulso', () => {
    for (const zeta of [0.1, 0.25, 0.5, 0.8]) {
      const wn = 7;
      const tp = Math.PI / (wn * Math.sqrt(1 - zeta ** 2));
      expect(stepResponse(wn, zeta, tp) - 1).toBeCloseTo(overshoot(zeta), 10);
    }
  });

  it('crítico y sobreamortiguado: sin sobreimpulso y tienden a 1', () => {
    for (const zeta of [1, 1.5, 3]) {
      let max = 0;
      for (let t = 0; t <= 5; t += 0.01) max = Math.max(max, stepResponse(4, zeta, t));
      expect(max).toBeLessThanOrEqual(1 + 1e-12);
      expect(stepResponse(4, zeta, 30)).toBeCloseTo(1, 6);
      expect(stepResponse(4, zeta, 0)).toBe(0);
    }
  });

  it('inercia reflejada por una reducción 50:1 (a mano)', () => {
    expect(reflectedInertia(0.002, 0.5, 50)).toBeCloseTo(0.0022, 12);
    expect(() => reflectedInertia(0.002, 0.5, 0)).toThrow();
  });
});
