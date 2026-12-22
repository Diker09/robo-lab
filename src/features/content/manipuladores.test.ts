import { describe, expect, it } from 'vitest';
import { buildOwnPack } from './manipuladores';
import { validatePack } from './pack';

const pack = buildOwnPack();
const course = pack.courses.find((c) => c.id === 'manipuladores')!;
const ex = (id: string) => {
  const e = course.exercises.find((x) => x.id === id);
  if (!e?.fields) throw new Error(id);
  return Object.fromEntries(e.fields.map((f) => [f.key, f.expected]));
};

describe('curso propio de manipuladores', () => {
  it('pasa la misma validación que un paquete importado (se podría exportar como JSON)', () => {
    expect(validatePack(JSON.parse(JSON.stringify(pack)))).toEqual(pack);
  });

  it('8 lecciones con referencia y al menos 3 ejercicios por lección, todos con respuesta numérica finita', () => {
    expect(course.lessons).toHaveLength(8);
    expect(course.lessons.every((l) => l.ref && l.blocks.length >= 3)).toBe(true);
    expect(course.exercises.length).toBeGreaterThanOrEqual(24);
    for (const e of course.exercises) {
      expect(e.fields?.length, e.id).toBeGreaterThan(0);
      for (const f of e.fields!) expect(Number.isFinite(f.expected), `${e.id}.${f.key}`).toBe(true);
    }
  });

  it('valores a mano', () => {
    expect(ex('tr-3').theta).toBeCloseTo(120, 6);
    expect(ex('dh-1')).toEqual({ x: expect.closeTo(0.4330, 4), y: expect.closeTo(0.25, 6), z: expect.closeTo(0.2, 9) });
    expect(ex('dh-2').phi).toBeCloseTo(90, 6);
    expect(ex('dh-3')).toEqual({ r: expect.closeTo(350, 6), z: expect.closeTo(570, 6) });
    expect(ex('fk6-1')).toEqual({ x: expect.closeTo(515, 6), y: expect.closeTo(0, 6), z: expect.closeTo(570, 6) });
    expect(ex('fk6-2')).toEqual({ x: expect.closeTo(0, 6), y: expect.closeTo(415, 6), z: expect.closeTo(570, 6) });
    expect(ex('jac-3').det).toBeCloseTo(0.12 * Math.sin(Math.PI / 3), 9);
    expect(ex('din-1').tau).toBeCloseTo(4.905, 9);
    expect(ex('tray-1')).toEqual({ a2: expect.closeTo(10.3125, 9), a3: expect.closeTo(-1.71875, 9) });
    expect(ex('tray-3').v).toBeCloseTo(37.5, 9);
    expect(ex('ctl-1')).toEqual({ kp: expect.closeTo(50, 9), kd: expect.closeTo(9.9, 9) });
    expect(ex('ctl-3').j).toBeCloseTo(0.0022, 9);
  });

  it('la inversa del EPSON reproduce la solución del informe de laboratorio', () => {
    expect(ex('ik6-1')).toEqual({ x: expect.closeTo(350, 6), y: expect.closeTo(150, 6), z: expect.closeTo(265, 6) });
    expect(ex('ik6-2').q1).toBeCloseTo(23.199, 2);
    expect(ex('ik6-2').q3).toBeCloseTo(-20.186, 2);
    expect(ex('ik6-3').n).toBe(4);
  });

  it('las estática y velocidad del 2R son coherentes: potencia τ·q̇ = F·v', () => {
    const v = ex('jac-1');
    const t = ex('jac-2');
    expect(t.t1 * 0.5 + t.t2 * -0.2).toBeCloseTo(0 * v.vx + 10 * v.vy, 9);
  });
});
