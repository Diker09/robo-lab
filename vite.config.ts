/// <reference types="vitest" />
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { buildServiceWorker, buildVersion, fontStylesheets, shouldPrecache } from './src/pwa/serviceWorker';

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

/** Escribe dist/sw.js con la lista de archivos del build ya terminado (incluye public/). */
function serviceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'robolab-service-worker',
    apply: 'build',
    configResolved(c) {
      outDir = c.build.outDir;
    },
    closeBundle() {
      const files = listFiles(outDir)
        .map((f) => relative(outDir, f).split(sep).join('/'))
        .filter(shouldPrecache);
      const version = buildVersion(files.map((f) => [f, readFileSync(join(outDir, f))]));
      const html = readFileSync(join(outDir, 'index.html'), 'utf8');
      writeFileSync(join(outDir, 'sw.js'), buildServiceWorker({ version, files, fontCss: fontStylesheets(html) }));
    },
  };
}

// base './' para que el build funcione servido desde cualquier carpeta
// (artifact de claude.ai, GitHub Pages en /robo-lab/, archivo local).
export default defineConfig({
  base: './',
  plugins: [react(), serviceWorker()],
  // El chunk de la vista 3D (Three.js) ronda 0.9 MB, pero se carga bajo demanda solo al abrirla.
  build: { outDir: 'dist', sourcemap: false, chunkSizeWarningLimit: 1000 },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
  },
});
