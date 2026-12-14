import { describe, expect, it } from 'vitest';
import { buildExercises, gradeField } from './exercises2r';

describe('ejercicios 2R', () => {
  const ex = buildExercises();

  it('valores esperados coinciden con el cálculo a mano', () => {
    const fk = ex.find((e) => e.id === 'fk-1')!;
    // x = 0.4·cos30° + 0.3·cos90° = 0.34641 ; y = 0.4·sin30° + 0.3·sin90° = 0.5
    expect(fk.fields[0].expected).toBeCloseTo(0.4 * Math.sqrt(3) / 2, 10);
    expect(fk.fields[1].expected).toBeCloseTo(0.5, 10);
    const ws = ex.find((e) => e.id === 'ws-1')!;
    expect(ws.fields[0].expected).toBeCloseTo(0.1, 12);
    expect(ws.fields[1].expected).toBeCloseTo(0.7, 12);
  });

  it('IK: q2 en rama codo abajo es positivo y q1, q2 llevan al objetivo', () => {
    const ik = ex.find((e) => e.id === 'ik-1')!;
    const q1 = (ik.fields[0].expected * Math.PI) / 180;
    const q2 = (ik.fields[1].expected * Math.PI) / 180;
    expect(q2).toBeGreaterThan(0);
    expect(0.4 * Math.cos(q1) + 0.3 * Math.cos(q1 + q2)).toBeCloseTo(0.5, 9);
    expect(0.4 * Math.sin(q1) + 0.3 * Math.sin(q1 + q2)).toBeCloseTo(0.2, 9);
  });

  it('corrige con tolerancia y acepta coma decimal', () => {
    const f = { key: 'x', label: 'x', unit: 'm', expected: 0.3464, tolerance: 0.005 };
    expect(gradeField(f, '')).toBe('empty');
    expect(gradeField(f, 'abc')).toBe('invalid');
    expect(gradeField(f, '0,346')).toBe('correct');
    expect(gradeField(f, '0.36')).toBe('wrong');
  });
});
