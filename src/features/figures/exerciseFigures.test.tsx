import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { buildExercises } from '../../core/assessment/exercises2r';
import { buildManipulatorsPack } from '../content/manipuladores';
import { FIG_W } from './draw';
import { exerciseFigure } from './exerciseFigures';

const ids = [...buildExercises(), ...buildManipulatorsPack().courses[0].exercises].map((e) => e.id);

describe('figuras de los ejercicios', () => {
  it.each(ids)('%s tiene figura con descripción, sin NaN y con los textos dentro del marco', (id) => {
    const html = renderToStaticMarkup(<>{exerciseFigure(id)}</>);
    expect(html).toContain('<svg');
    expect(html).toMatch(/aria-label="[^"]{30,}"/);
    expect(html).not.toMatch(/NaN|Infinity|undefined/);
    const H = Number(/viewBox="0 0 \d+ (\d+)"/.exec(html)![1]);
    const texts = [...html.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)"[^>]*font-size="([\d.]+)" text-anchor="(\w+)"[^>]*>([^<]*)</g)];
    expect(texts.length).toBeGreaterThan(1);
    expect(html).toContain('?');
    for (const [, x, y, size, anchor, s] of texts) {
      const w = s.length * Number(size) * 0.5; // ancho aproximado
      const left = Number(x) - (anchor === 'middle' ? w / 2 : anchor === 'end' ? w : 0);
      expect(left, s).toBeGreaterThan(-2);
      expect(left + w, s).toBeLessThan(FIG_W + 2);
      expect(Number(y), s).toBeGreaterThan(6);
      expect(Number(y), s).toBeLessThan(H - 4);
    }
  });

  it('un id desconocido no tiene figura', () => {
    expect(exerciseFigure('no-existe')).toBeNull();
    expect(exerciseFigure('constructor')).toBeNull();
  });
});
