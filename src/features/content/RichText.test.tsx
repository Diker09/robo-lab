/** Todas las fórmulas del curso propio compilan en KaTeX (sin cajas rojas de error) y el texto no se toma como HTML. */
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Tex } from '../../ui/Tex';
import { buildOwnPack } from './manipuladores';
import { Blocks, RichText } from './RichText';

const { courses } = buildOwnPack();

describe('dibujo del contenido', () => {
  it('la prueba detecta una fórmula rota', () => {
    expect(renderToString(<Tex math={'\\frac{1}{'} />)).toContain('katex-error');
  });

  it.each(courses.flatMap((c) => c.lessons.map((l) => [`${c.id}/${l.id}`, l] as const)))('lección %s sin errores de KaTeX', (_id, l) => {
    const html = renderToString(<Blocks blocks={l.blocks} />);
    expect(html).not.toContain('katex-error');
    expect(html).not.toContain('NaN');
  });

  it('enunciados y fórmulas de apoyo de los ejercicios sin errores de KaTeX', () => {
    for (const e of courses.flatMap((c) => c.exercises)) {
      const html = renderToString(<><RichText text={e.statement} />{e.hint && <Tex math={e.hint} />}</>);
      expect(html, e.id).not.toContain('katex-error');
      expect(html, e.id).not.toContain('NaN');
    }
  });

  it('el texto de un paquete se escapa: no se inyecta HTML', () => {
    const html = renderToString(<RichText text={'<img src=x onerror=alert(1)> y $\\href{javascript:alert(1)}{x}$'} />);
    expect(html).not.toContain('<img');
    expect(html).not.toContain('href="javascript');
  });
});
