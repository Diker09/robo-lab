/**
 * Regresión del congelamiento de la vista 3D (0.3.1): la detección de WebGL abría un contexto nuevo en cada render.
 * Ahora debe abrir uno solo por página y liberarlo.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('detección de WebGL', () => {
  it('abre un solo contexto de prueba aunque se consulte muchas veces, y lo libera', async () => {
    const loseContext = vi.fn();
    const getContext = vi.fn(() => ({ getExtension: () => ({ loseContext }) }));
    vi.stubGlobal('document', { createElement: () => ({ getContext }) });
    const { hasWebGL } = await import('./View3D');
    for (let i = 0; i < 100; i++) expect(hasWebGL()).toBe(true);
    expect(getContext).toHaveBeenCalledTimes(1);
    expect(loseContext).toHaveBeenCalledTimes(1);
  });

  it('sin WebGL responde false y tampoco reintenta', async () => {
    const getContext = vi.fn(() => null);
    vi.stubGlobal('document', { createElement: () => ({ getContext }) });
    const { hasWebGL } = await import('./View3D');
    expect(hasWebGL()).toBe(false);
    expect(hasWebGL()).toBe(false);
    expect(getContext).toHaveBeenCalledTimes(2); // webgl2 y webgl, una sola vez
  });
});
