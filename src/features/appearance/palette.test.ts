import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast, luminance } from '../../core/color';
import { DEFAULT_PALETTE, paletteVars, paletteWarnings, parseThree, sanitizePalette, stageColors, themeTokens, type Palette } from './palette';

const SAMPLES = ['#FFFFFF', '#000000', '#777777', '#F3CF1F', '#161517', '#FF2A95', '#0B3D91', '#3366CC', '#2E8B57', '#E63946', '#F1FAEE', '#7B2CBF', '#00B4D8'];
const ALL: Palette[] = SAMPLES.flatMap((main) => SAMPLES.flatMap((second) => SAMPLES.map((accent) => ({ main, second, accent }))));

describe('paleta', () => {
  it('la original no sustituye nada y coincide con la hoja de estilos', () => {
    expect(paletteVars(DEFAULT_PALETTE)).toEqual({});
    const css = readFileSync('src/styles.css', 'utf8');
    expect(css).toContain(`--yellow:${DEFAULT_PALETTE.main};--black:${DEFAULT_PALETTE.second};--pink:${DEFAULT_PALETTE.accent}`);
    expect(paletteWarnings(DEFAULT_PALETTE)).toEqual([]);
  });

  it('los tres hex se usan tal cual en el fondo, la navegación y el acento', () => {
    for (const p of ALL.filter((x) => JSON.stringify(x) !== JSON.stringify(DEFAULT_PALETTE))) {
      const v = paletteVars(p);
      expect(v['--bg'].startsWith(`light-dark(${p.main},`)).toBe(true);
      expect([v['--black'], v['--acc']]).toEqual([p.second, p.accent]);
    }
  });

  it('con cualquier combinación los textos llegan a 4.5:1 en ambos temas', () => {
    const bad: string[] = [];
    const check = (p: Palette, what: string, a: string, b: string, min = 4.5) => {
      if (contrast(a, b) < min) bad.push(`${Object.values(p).join(' ')} ${what} ${contrast(a, b).toFixed(2)}`);
    };
    for (const p of ALL) {
      for (const dark of [false, true]) {
        const t = themeTokens(p, dark);
        for (const s of ['bg', 'panel', 'pri-soft', 'acc-soft', 'ok-soft'] as const) check(p, `ink/${s}`, t.ink, t[s]);
        for (const s of ['bg', 'panel'] as const) for (const k of ['muted', 'pri', 'acc-text', 'ok'] as const) check(p, `${k}/${s}`, t[k], t[s]);
        check(p, 'pri-ink/pri', t['pri-ink'], t.pri);
      }
      const v = paletteVars(p);
      if (!v['--black']) continue;
      for (const z of ['--black', '--dark-raise']) for (const k of ['--yellow', '--dark-ink', '--dark-muted', '--pink-text']) check(p, `${k}/${z}`, v[k], v[z]);
      check(p, 'acc-ink/acc', v['--acc-ink'], v['--acc']);
      const s = stageColors(p);
      expect(luminance(s.bg)).toBeLessThanOrEqual(0.02);
      check(p, 'eslabón', s.link, s.bg);
      check(p, 'acento', s.accent, s.bg);
    }
    expect(bad.slice(0, 10)).toEqual([]);
  });

  it('lee tres códigos pegados juntos y descarta datos guardados dañados', () => {
    expect(parseThree('#0b3d91, fff  #E63946')).toEqual({ main: '#0B3D91', second: '#FFFFFF', accent: '#E63946' });
    expect(parseThree('#0b3d91 #fff')).toBeNull();
    expect(parseThree('#0b3d91 #fff nada')).toBeNull();
    expect(sanitizePalette({ main: '#fff', second: 'x', accent: '#000' })).toEqual(DEFAULT_PALETTE);
    expect(sanitizePalette(null)).toEqual(DEFAULT_PALETTE);
  });

  it('avisa si dos colores se confunden', () => {
    expect(paletteWarnings({ main: '#FFFFFF', second: '#F1FAEE', accent: '#FFFFFF' })).toHaveLength(3);
  });
});
