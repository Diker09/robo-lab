import { describe, expect, it } from 'vitest';
import { buildOwnPack } from './manipuladores';

const course = buildOwnPack().courses.find((c) => c.id === 'introduccion')!;
const val = (id: string) => Object.fromEntries(course.exercises.find((e) => e.id === id)!.fields!.map((f) => [f.key, f.expected]));

describe('curso de introducción', () => {
  it('va primero y cada lección trae contenido', () => {
    expect(buildOwnPack().courses[0]).toEqual(course);
    expect(course.lessons).toHaveLength(14);
    for (const l of course.lessons) expect(l.blocks.length, l.id).toBeGreaterThanOrEqual(4);
  });

  it('valores numéricos a mano', () => {
    expect(val('n-gdl').m).toBe(6);
    expect(val('n-vuelco').a).toBeCloseTo(8.5308, 3);
    expect(val('n-dron').t).toBeCloseTo(3.924, 9);
    expect(val('n-separacion').s).toBeCloseTo(0.95, 9);
    expect(val('n-encoder').dq).toBeCloseTo(0.0018, 9);
    expect(val('n-reductor')).toEqual({ t: expect.closeTo(30, 9), w: expect.closeTo(30, 9) });
  });

  it('las preguntas explican la respuesta y la correcta no está siempre en el mismo sitio', () => {
    const q = course.exercises.flatMap((e) => (e.choice ? [e.choice] : []));
    expect(q.every((c) => c.options.length === 4 && c.explain)).toBe(true);
    for (const i of [0, 1, 2, 3]) expect(q.filter((c) => c.answer === i).length).toBeGreaterThanOrEqual(2);
  });
});
