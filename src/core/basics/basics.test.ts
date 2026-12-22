import { describe, expect, it } from 'vitest';
import { encoderResolution, gearOutput, hoverThrust, mobility, separationDistance, tippingAngle } from './basics';

const ones = (n: number) => Array<number>(n).fill(1);

describe('cálculos de introducción', () => {
  it('movilidad de mecanismos conocidos', () => {
    expect(mobility(3, 3, ones(2))).toBe(2); // 2R plano
    expect(mobility(3, 4, ones(4))).toBe(1); // cuadrilátero articulado
    expect(mobility(6, 7, ones(6))).toBe(6); // brazo 6R
    // Stewart-Gough: base, plataforma y 2 piezas por pata; universal (2), prismática (1) y esférica (3) en cada una.
    expect(mobility(6, 14, Array.from({ length: 6 }, () => [2, 1, 3]).flat())).toBe(6);
    expect(mobility(3, 1, [])).toBe(0);
  });

  it('encoder: una vuelta de salida son 4·PPR·N cuentas', () => {
    expect(encoderResolution(1000, 1) * 4000).toBeCloseTo(2 * Math.PI, 12);
    expect((encoderResolution(500, 100) * 180) / Math.PI).toBeCloseTo(0.0018, 12);
  });

  it('reductor: conserva la potencia salvo el rendimiento', () => {
    const o = gearOutput(0.5, 300, 100, 0.8);
    expect(o).toEqual({ torque: 40, speed: 3 });
    expect(o.torque * o.speed).toBeCloseTo(0.8 * 0.5 * 300, 12);
  });

  it('vuelo estacionario, vuelco y separación, a mano', () => {
    expect(hoverThrust(1.2, 4)).toBeCloseTo(2.943, 12);
    expect(tippingAngle(1, 1)).toBeCloseTo(Math.PI / 4, 12);
    expect(separationDistance({ vHuman: 1.6, vRobot: 1, tReact: 0.1, tStop: 0.3, brake: 0.15 })).toBeCloseTo(0.89, 12);
  });

  it('rechaza datos sin sentido', () => {
    expect(() => encoderResolution(0, 1)).toThrow();
    expect(() => gearOutput(1, 1, 10, 1.2)).toThrow();
    expect(() => hoverThrust(-1, 4)).toThrow();
    expect(() => tippingAngle(1, 0)).toThrow();
    expect(() => mobility(6, 0, [])).toThrow();
  });
});
