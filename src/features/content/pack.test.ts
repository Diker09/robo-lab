import { describe, expect, it } from 'vitest';
import {
  countItems, MAX_PACKS, PACK_FORMAT, parsePack, progressId, removePack, sanitizePacks, splitMath, upsertPack,
  validatePack, type ContentPack,
} from './pack';

const minimal = (over: Record<string, unknown> = {}) => ({
  format: PACK_FORMAT,
  version: 1,
  id: 'prueba',
  title: 'Paquete de prueba',
  courses: [{
    id: 'c1',
    title: 'Curso',
    lessons: [{ id: 'l1', title: 'Lección', blocks: [{ type: 'p', text: 'Hola $x^2$' }, { type: 'math', tex: 'a=b' }, { type: 'pre', text: '⎡ 1 0 ⎤\n⎣ 0 1 ⎦' }] }],
    exercises: [
      { id: 'e1', title: 'Numérico', statement: '¿2+2?', fields: [{ key: 'r', label: 'r', unit: '', expected: 4, tolerance: 0.1 }] },
      { id: 'e2', title: 'Abierto', statement: 'Deduce…', data: [{ type: 'pre', text: '1 2' }], solution: [{ type: 'p', text: 'Así.' }] },
    ],
  }],
  ...over,
});

describe('paquetes de contenido', () => {
  it('acepta un paquete válido y cuenta sus elementos', () => {
    const r = parsePack(JSON.stringify(minimal()));
    expect(r.ok).toBe(true);
    if (r.ok) expect(countItems(r.pack)).toEqual({ lessons: 1, exercises: 2 });
  });

  it('acepta el BOM de Windows y quita campos desconocidos', () => {
    const r = parsePack('﻿' + JSON.stringify(minimal({ extra: 'x' })));
    expect(r.ok && 'extra' in r.pack).toBe(false);
  });

  it.each([
    ['JSON roto', '{', 'JSON válido'],
    ['otro formato', JSON.stringify(minimal({ format: 'robolab-backup' })), 'format'],
    ['otra versión', JSON.stringify(minimal({ version: 2 })), 'version'],
    ['id con mayúsculas', JSON.stringify(minimal({ id: 'Niku' })), 'id'],
    ['sin cursos', JSON.stringify(minimal({ courses: [] })), 'courses'],
  ])('rechaza %s', (_n, text, where) => {
    const r = parsePack(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain(where);
  });

  it('rechaza ejercicios sin forma de comprobarlos, tolerancias no positivas e ids repetidos', () => {
    const base = minimal();
    const bad1 = structuredClone(base);
    bad1.courses[0].exercises[1] = { id: 'e2', title: 'x', statement: 'y' } as never;
    expect(() => validatePack(bad1)).toThrow(/campos para comprobar o una solución/);
    const bad2 = structuredClone(base);
    (bad2.courses[0].exercises[0] as { fields: { tolerance: number }[] }).fields[0].tolerance = 0;
    expect(() => validatePack(bad2)).toThrow(/tolerance/);
    const bad3 = structuredClone(base);
    bad3.courses[0].exercises[1].id = 'e1';
    expect(() => validatePack(bad3)).toThrow(/repetido/);
    const bad4 = structuredClone(base);
    (bad4.courses[0].exercises[0] as { fields: { expected: unknown }[] }).fields[0].expected = 'cuatro';
    expect(() => validatePack(bad4)).toThrow(/número/);
    const bad5 = structuredClone(base);
    bad5.courses[0].lessons[0].blocks.push({ type: 'html', text: '<b>' } as never);
    expect(() => validatePack(bad5)).toThrow(/type/);
  });

  it('opción múltiple: exige dos opciones distintas y una respuesta que exista', () => {
    const withChoice = (choice: object, extra: object = {}) => {
      const p = structuredClone(minimal());
      p.courses[0].exercises = [{ id: 'q', title: 'Q', statement: '¿?', choice, ...extra }] as never;
      return () => validatePack(p);
    };
    const good = { options: ['sí', 'no'], answer: 1, explain: 'Porque no.' };
    expect(withChoice(good)().courses[0].exercises[0].choice).toEqual(good);
    expect(withChoice({ options: ['sí'], answer: 0 })).toThrow(/dos opciones/);
    expect(withChoice({ options: ['sí', 'sí'], answer: 0 })).toThrow(/repetido/);
    for (const answer of [2, -1, 0.5]) expect(withChoice({ options: ['a', 'b'], answer })).toThrow(/answer/);
    expect(withChoice(good, { fields: [{ key: 'r', label: 'r', unit: '', expected: 4, tolerance: 0.1 }] })).toThrow(/no ambos/);
  });

  it('acepta imágenes incrustadas y rechaza direcciones externas, SVG e imágenes sin descripción', () => {
    const withImage = (img: object) => {
      const p = structuredClone(minimal());
      p.courses[0].exercises[0] = { ...p.courses[0].exercises[0], data: [{ type: 'image', ...img }] } as never;
      return () => validatePack(p);
    };
    const src = 'data:image/png;base64,iVBORw0KGgo=';
    expect(withImage({ src, alt: 'Brazo', caption: 'Fig. 1' })().courses[0].exercises[0].data)
      .toEqual([{ type: 'image', src, alt: 'Brazo', caption: 'Fig. 1' }]);
    expect(withImage({ src: 'https://ejemplo.com/a.png', alt: 'x' })).toThrow(/src/);
    expect(withImage({ src: 'data:image/svg+xml;base64,PHN2Zz4=', alt: 'x' })).toThrow(/src/);
    expect(withImage({ src, alt: ' ' })).toThrow(/alt/);
  });

  it('rechaza archivos demasiado grandes sin leerlos', () => {
    const r = parsePack('x'.repeat(4 * 1024 * 1024 + 1));
    expect(r.ok).toBe(false);
  });

  it('sanitizePacks descarta lo inválido y los ids duplicados', () => {
    const good = validatePack(minimal());
    expect(sanitizePacks([good, { nope: 1 }, good, null])).toHaveLength(1);
    expect(sanitizePacks('basura')).toEqual([]);
  });

  it('upsert sustituye por id y respeta el máximo', () => {
    const a = validatePack(minimal());
    const b = { ...a, title: 'Nuevo título' };
    expect(upsertPack([a], b)).toEqual([b]);
    const many: ContentPack[] = Array.from({ length: MAX_PACKS }, (_, i) => ({ ...a, id: `p${i}` }));
    expect(() => upsertPack(many, { ...a, id: 'otro' })).toThrow();
    expect(removePack([a], 'prueba')).toEqual([]);
    expect(progressId('niku', 'cap2', 'p2-1')).toBe('pack:niku/cap2/p2-1');
  });
});

describe('texto con fórmulas', () => {
  it('separa texto y fórmulas', () => {
    expect(splitMath('Si $q_2 = 0$ el det es $0$.')).toEqual([
      { math: false, s: 'Si ' }, { math: true, s: 'q_2 = 0' }, { math: false, s: ' el det es ' }, { math: true, s: '0' }, { math: false, s: '.' },
    ]);
  });
  it('\\$ es un dólar literal y un $ sin cerrar queda como texto', () => {
    expect(splitMath('Cuesta \\$5')).toEqual([{ math: false, s: 'Cuesta $5' }]);
    expect(splitMath('a $b')).toEqual([{ math: false, s: 'a ' }, { math: false, s: '$b' }]);
  });
});
