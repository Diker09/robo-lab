import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ARCHITECTURES } from './registry';

const ROOT = resolve(__dirname, '../../..');

describe('catálogo de arquitecturas', () => {
  it('ids únicos', () => {
    const ids = ARCHITECTURES.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('las disponibles declaran un motor que existe; las demás no', () => {
    for (const a of ARCHITECTURES) {
      if (a.status === 'available') {
        expect(a.engine, a.id).toBeDefined();
        expect(existsSync(join(ROOT, a.engine!)), a.engine).toBe(true);
      } else {
        expect(a.engine, a.id).toBeUndefined();
      }
    }
  });
});

describe('separación motor / interfaz', () => {
  it('ningún archivo de src/core importa React, KaTeX ni archivos de UI', () => {
    const files: string[] = [];
    const walk = (d: string) => {
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(f)) files.push(p);
      }
    };
    walk(join(ROOT, 'src/core'));
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      const src = readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/from ['"](react|react-dom|katex)['"]/);
      expect(src, f).not.toMatch(/from ['"][./]*\.\.\/(features|ui|app)\//);
      expect(f.endsWith('.tsx'), f).toBe(false);
    }
  });
});
