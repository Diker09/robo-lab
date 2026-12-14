# ROBO LAB — Arquitectura de software

## Pila
React 18 + TypeScript + Vite 5 · Vitest · KaTeX · IndexedDB · PWA (service worker propio, generado al construir).
Planificado: Three.js + React Three Fiber (3D), Math.js (álgebra lineal donde haga falta).

## Capas
```
src/
  core/            Matemática pura. Sin React, sin DOM. 100 % probada.
    math/          Ángulos, vectores (luego: matrices, transformaciones homogéneas)
    kinematics/    Un archivo por arquitectura: serial2r.ts, (luego) serial3r.ts, delta-inverted.ts…
    architectures/ Catálogo: qué arquitecturas existen, su modelo y su estado
    robots/        Especificaciones de robots concretos (BRAD-4) con parámetros pendiente/medido
    assessment/    Ejercicios cuyas respuestas calcula el motor
  ui/              Componentes visuales reutilizables (ArmView, Tex, Icon, Badge)
  features/        Una carpeta por módulo: dashboard, academy, lab, explorer, myrobots, evaluation
  app/             Shell, rutas (#nombre), almacenamiento local
docs/              Requisitos, arquitectura, roadmap, MVP, plan de continuidad
```
Regla de dependencias: `features → ui → core`. `core` no importa nada de arriba. La prueba
`src/core/architectures/registry.test.ts` falla si `core` importa React, KaTeX o UI.

## Contrato de un motor cinemático
Cada `kinematics/<id>.ts` exporta, según aplique:
- `validateParams(p)`
- `forwardKinematics(p, q)` → pose
- `inverseKinematics(p, target, rama?)` → `{ ok: true, joints } | { ok: false, reason }`
- `workspace…` (radios, volumen o muestreo)
- `jacobian(p, q)` y un índice de singularidad

Las firmas son propias de cada arquitectura (un Delta devuelve tres ángulos de motor y tiene FK con varias
soluciones). Lo común es el estilo: funciones puras, resultados con `ok`/`reason`, unidades documentadas.

Cada motor viene con pruebas que incluyen: valores calculados a mano, ida y vuelta FK∘IK, comparación del jacobiano
con diferencias finitas y casos fuera de alcance.

## Rutas
Hash con nombres simples (`#laboratorio`), no `#/ruta`, para que funcione dentro del visor de artifacts de
claude.ai y en GitHub Pages sin configuración de servidor.

## Persistencia
v0.2: IndexedDB, base `robolab`, almacén clave-valor `kv` (`app/storage.ts`, asíncrono). Las pantallas usan
`usePersistentState`, que arranca con el valor por defecto y aplica lo guardado al leerlo. Lo que la v0.1 dejó en
`localStorage` (prefijo `robolab:`) se migra la primera vez que se lee. Si IndexedDB no está disponible, cae a
`localStorage` y luego a memoria. Al arrancar se pide almacenamiento persistente para que el navegador no lo borre.
Pendiente: exportar/importar JSON para no depender de un solo navegador.

## PWA y publicación
- `public/manifest.webmanifest` e íconos en `public/icons/` (generados, brazo 2R).
- `src/pwa/serviceWorker.ts` genera `dist/sw.js` al construir (plugin en `vite.config.ts`): precaché de todo el
  build salvo las fuentes KaTeX .woff/.ttf, navegación con respaldo al `index.html` guardado, caché de las fuentes
  de Google (subconjuntos latinos). Cada build tiene su versión y borra las cachés anteriores.
- El service worker se registra solo en producción (`main.tsx`) con ruta relativa, así funciona en `/robo-lab/`.
- `.github/workflows/deploy.yml`: pruebas y build en cada PR; en `main`, además, publica `dist/` en GitHub Pages
  (requiere Pages activado con origen "GitHub Actions").

## Pedagogía
Ciclo por tema: **lección** (concepto + ecuación) → **laboratorio** (manipular y ver la ecuación en acción) →
**reto** (calcular y comprobar contra el motor). Progreso guardado por lección y por reto.

## Honestidad del modelo
Cada vista muestra qué modela. El laboratorio 2R dice explícitamente que es solo geometría: no incluye masas,
torques, fricción, límites articulares ni colisiones.
