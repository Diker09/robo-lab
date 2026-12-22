import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { buildExercises } from '../../core/assessment/exercises2r';
import { buildOwnPack } from '../content/manipuladores';
import { FIG_W } from './draw';
import { exerciseFigure } from './exerciseFigures';
import { introFigure } from './lessonFigures';

const ids = [...buildExercises(), ...buildOwnPack().courses.find((c) => c.id === 'manipuladores')!.exercises].map((e) => e.id);

const lessonIds = buildOwnPack().courses.find((c) => c.id === 'introduccion')!.lessons.map((l) => l.id);

function checkFigure(html: string) {
  expect(html).toContain('<svg');
  expect(html).toMatch(/aria-label="[^"]{30,}"/);
  expect(html).not.toMatch(/NaN|Infinity|undefined/);
  const H = Number(/viewBox="0 0 \d+ (\d+)"/.exec(html)![1]);
  const texts = [...html.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"[^>]*font-size="([\d.]+)" text-anchor="(\w+)"[^>]*>([^<]*)</g)];
  expect(texts.length).toBeGreaterThan(1);
  for (const [, x, y, size, anchor, s] of texts) {
    const w = s.length * Number(size) * 0.5; // ancho aproximado
    const left = Number(x) - (anchor === 'middle' ? w / 2 : anchor === 'end' ? w : 0);
    expect(left, s).toBeGreaterThan(-2);
    expect(left + w, s).toBeLessThan(FIG_W + 2);
    expect(Number(y), s).toBeGreaterThan(6);
    expect(Number(y), s).toBeLessThan(H - 4);
  }
}

describe('figuras de los ejercicios', () => {
  it.each(ids)('%s tiene figura con descripción, sin NaN y con los textos dentro del marco', (id) => {
    const html = renderToStaticMarkup(<>{exerciseFigure(id)}</>);
    checkFigure(html);
    expect(html).toContain('?');
  });

  it.each(lessonIds)('lección %s: figura con descripción y textos dentro del marco', (id) => {
    const html = renderToStaticMarkup(<>{introFigure(id)}</>);
    if (id === 'manipuladores') expect(html.match(/<svg/g)).toHaveLength(4); // miniaturas del explorador
    else checkFigure(html);
  });

  it('un id desconocido no tiene figura', () => {
    expect(exerciseFigure('no-existe')).toBeNull();
    expect(exerciseFigure('constructor')).toBeNull();
    expect(introFigure('constructor')).toBeNull();
  });
});
