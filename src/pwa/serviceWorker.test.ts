import { describe, expect, it } from 'vitest';
import { buildServiceWorker, buildVersion, fontStylesheets, shouldPrecache } from './serviceWorker';

describe('service worker generado', () => {
  const files = ['index.html', 'assets/index-abc.js', 'assets/index-def.css', 'manifest.webmanifest', 'icons/icon-192.png'];

  it('precachea todo el build con rutas relativas (sirve en /robo-lab/ de GitHub Pages)', () => {
    const sw = buildServiceWorker({ version: 'v1', files });
    const list = JSON.parse(sw.match(/const PRECACHE = (\[.*\]);/)![1]) as string[];
    expect(list).toContain('./');
    for (const f of files) expect(list).toContain(`./${f}`);
    expect(list.every((u) => u.startsWith('./'))).toBe(true);
  });

  it('no se precachea a sí mismo ni mapas de código', () => {
    expect(shouldPrecache('sw.js')).toBe(false);
    expect(shouldPrecache('assets/x.js.map')).toBe(false);
    expect(shouldPrecache('assets/x.js')).toBe(true);
    expect(shouldPrecache('assets/KaTeX_Main-Regular.woff2')).toBe(true);
    expect(shouldPrecache('assets/KaTeX_Main-Regular.woff')).toBe(false);
    expect(shouldPrecache('assets/KaTeX_Main-Regular.ttf')).toBe(false);
  });

  it('la versión cambia si cambia el contenido y no depende del orden', () => {
    const a = buildVersion([['a.js', 'uno'], ['b.js', 'dos']]);
    expect(buildVersion([['b.js', 'dos'], ['a.js', 'uno']])).toBe(a);
    expect(buildVersion([['a.js', 'uno!'], ['b.js', 'dos']])).not.toBe(a);
    expect(a).toMatch(/^[0-9a-f]{8}$/);
  });

  it('la versión queda en el nombre de la caché', () => {
    expect(buildServiceWorker({ version: 'cafe1234', files })).toContain('const VERSION = "cafe1234"');
  });

  it('encuentra la hoja de Google Fonts del index.html', () => {
    const html = '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400&amp;display=swap" rel="stylesheet" />';
    expect(fontStylesheets(html)).toEqual(['https://fonts.googleapis.com/css2?family=Inter:wght@400&display=swap']);
  });

  it('el código generado es JavaScript válido', () => {
    const sw = buildServiceWorker({ version: 'v1', files, fontCss: ['https://fonts.googleapis.com/css2?family=Inter'] });
    expect(() => new Function(sw)).not.toThrow();
  });
});
