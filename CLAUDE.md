# ROBO LAB — guía para Claude Code

Plataforma educativa interactiva de robótica. Idioma de la interfaz y la documentación: español.

## Reglas
- `src/core` es matemática pura: sin React, sin DOM, sin KaTeX. Una prueba lo verifica.
- Cada arquitectura tiene su propio motor en `src/core/kinematics/<id>.ts`. No reutilizar el algoritmo de otra.
- Todo motor nuevo llega con pruebas Vitest: valores a mano, ida y vuelta FK∘IK, jacobiano vs. diferencias finitas,
  casos fuera de alcance.
- No inventar resultados matemáticos ni dimensiones. BRAD-4 (`src/core/robots/brad4.ts`) mantiene sus parámetros en
  `pending` hasta tener el esquema mecánico real, con su fuente.
- Una visualización cinemática no se presenta como simulación física. Cada vista dice qué modela.
- No afirmar que algo funciona sin haber corrido `npm test` y `npm run build`.
- Rutas por hash con nombres simples (`#laboratorio`), nunca `#/ruta`.
- Fases pequeñas, una por rama/PR, según `docs/03-roadmap.md`.

## Comandos
`npm test` · `npm run build` · `npm run dev`
