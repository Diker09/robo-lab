import { describe, expect, it } from 'vitest';
import { contrast, luminance, mix, parseHex, readable } from './color';

describe('color', () => {
  it('lee hex con y sin #, corto y largo', () => {
    expect(['#f3cf1f', ' F3CF1F ', '#fc2'].map(parseHex)).toEqual(['#F3CF1F', '#F3CF1F', '#FFCC22']);
    for (const bad of ['', '#12', '#12345', 'rojo', '#GG0000', '#F3CF1F80']) expect(parseHex(bad), bad).toBeNull();
  });

  it('luminancia y contraste conocidos', () => {
    expect(luminance('#FFFFFF')).toBeCloseTo(1, 12);
    expect(luminance('#FF0000')).toBeCloseTo(0.2126, 12);
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 12);
    expect(contrast('#767676', '#FFFFFF')).toBeCloseTo(4.54, 2);
    expect(contrast('#161517', '#F3CF1F')).toBeCloseTo(11.9, 1); // medido en docs/02-arquitectura.md
  });

  it('mezcla y ajuste de legibilidad', () => {
    expect(mix('#000000', '#FFFFFF', 0.5)).toBe('#808080');
    expect(readable('#161517', ['#F3CF1F'])).toBe('#161517');
    expect(contrast(readable('#FF2A95', ['#F3CF1F']), '#F3CF1F')).toBeGreaterThanOrEqual(4.5);
  });
});
