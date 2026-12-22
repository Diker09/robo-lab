# ROBO LAB — Arquitectura de software

## Pila
React 18 + TypeScript + Vite 5 · Vitest · KaTeX · IndexedDB · PWA (service worker propio, generado al construir).
Three.js + React Three Fiber v8 (3D, desde 0.3; v8 es la rama compatible con React 18). Planificado: Math.js (álgebra lineal donde haga falta).

## Capas
```
src/
  core/            Matemática pura. Sin React, sin DOM. 100 % probada.
    math/          Ángulos, vectores (luego: matrices, transformaciones homogéneas)
    kinematics/    Un archivo por arquitectura: serial2r.ts, serial3r.ts, scara.ts, cartesian.ts, (luego) delta-inverted.ts…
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

## Vista 3D (0.3)
- `features/lab/sceneModel.ts` (sin React ni Three.js) traduce la salida de `forwardKinematics` de cada motor a
  segmentos, articulaciones y el volumen de trabajo. No calcula cinemática propia. `sceneModel.test.ts` comprueba que
  los puntos coinciden con la FK y, para el 2R, con los de la vista 2D.
- Coordenadas del motor: Z hacia arriba, metros. `toThree()` las pasa al sistema de Three.js (Y hacia arriba) con una
  rotación propia (x, y, z) ↦ (x, z, −y).
- `features/lab/Viewer3D.tsx` dibuja el modelo (cámara orbital, `frameloop="demand"`: solo redibuja al cambiar algo).
  Se carga con `React.lazy` desde `View3D.tsx`, así la primera carga no trae Three.js. Sin WebGL muestra un aviso.
- El pórtico del cartesiano y la columna del SCARA son solo dibujo de referencia; las dimensiones de los tres robots
  nuevos son de ejemplo y lo dicen en pantalla.
- Medidas editables (0.6.4): cada robot guarda las suyas en `lab.dims.<id>` (el 2R, en `lab.params`) con
  `features/lab/dimensions.tsx`, que valida con el `validateParams` de su motor. Si se cambian las del EPSON C3, la nota
  dice que ya no es el robot real; sus rangos de giro no se editan. Estas claves no entran todavía en el respaldo.
- Delta invertido (0.6.4): `kinematics/deltaInverted.ts` supone tres brazos rotativos a 120° y antebrazos en
  paralelogramo. Las medidas iniciales son de ejemplo. No es el modelo de BRAD-4.
- GUS Simpson (0.6.5): `kinematics/gusSimpson.ts`, el diseño de Nicholas Seward en el que se basa BRAD-4. Las
  articulaciones son las tres longitudes hombro–cubo, que es lo que manda cada motor. Topología y cotas salen del repositorio
  público ConceptFORGE (revisión cc9d8b2); la cabecera del motor dice qué sale de cada archivo y qué es deducción propia.
  Ese repositorio es GPL: aquí solo hay hechos y cotas, con código propio. Las medidas del original están en
  `robots/gusSimpson.ts`; las de BRAD-4 siguen en `pending` en `robots/brad4.ts`. Que el codo quede hacia arriba y hacia fuera y
  que el hombro esté a la altura de la cama son supuestos del dibujo: no cambian la relación entre longitudes y posición.
- Laboratorio: selector 2R · GUS Simpson · Delta invertido clásico · 3R · SCARA · Cartesiano · EPSON C3 (se guarda en `lab.arch`). El 2R tiene vista 2D y 3D con los
  mismos datos. Cada vista lleva su nota de qué modela y que no es una simulación física.

### Robustez de la vista 3D (0.3.1)
Síntoma reportado: a veces el visor se congelaba o dejaba de dibujar. Causa encontrada y reproducida con Playwright:
la comprobación de WebGL (`hasWebGL`) abría un contexto WebGL nuevo en cada render, es decir, en cada movimiento de un
slider. Al pasar el límite del navegador (~16 contextos) aparecía "Too many active WebGL contexts. Oldest context will
be lost" y el contexto perdido era el del visor. Cambios:
- `hasWebGL` se calcula una vez por página y libera su contexto de prueba (`WEBGL_lose_context`). Prueba de regresión:
  `features/lab/webgl.test.ts`.
- Geometrías unitarias compartidas y escaladas: mover un slider ya no crea geometrías nuevas en la GPU.
- Si el navegador aun así libera el contexto (falta de memoria gráfica, app en segundo plano), el visor muestra un aviso
  con el botón *Reanudar la vista 3D*; si el navegador lo restaura solo, se redibuja. Al volver a la pestaña se fuerza un
  redibujado. `dpr` limitado a 1.75.
Verificación: 300 movimientos de slider sin pérdidas de contexto (antes, 3 pérdidas en 60).

### Convenciones de los motores 0.3
- **3R planar** (`serial3r.ts`): φ = q1 + q2 + q3. IK de la pose (x, y, φ) por punto de muñeca y ley de cosenos;
  ramas por el signo de sin q2. det J = l1 l2 sin q2.
- **SCARA** (`scara.ts`, RRPR): brazos a la altura h, d3 baja desde h (z = h − d3, con dMin ≤ d3 ≤ dMax),
  ψ = q1 + q2 + q4 (Spong usa q1 + q2 − q4 por orientar Z hacia abajo). Ramas: codo a la derecha / izquierda vista
  desde arriba. Fallos distintos: fuera del anillo (`out-of-reach`) o de la carrera (`out-of-stroke`).
  det J = −l1 l2 sin q2.
- **Cartesiano** (`cartesian.ts`, PPP): p = origen + d, 0 ≤ d_i ≤ carrera_i. IK única; si falla dice qué ejes. J = I.

## Rutas
Hash con nombres simples (`#laboratorio`), no `#/ruta`, para que funcione dentro del visor de artifacts de
claude.ai y en GitHub Pages sin configuración de servidor.

## Persistencia
v0.2: IndexedDB, base `robolab`, almacén clave-valor `kv` (`app/storage.ts`, asíncrono). Las pantallas usan
`usePersistentState`, que arranca con el valor por defecto y aplica lo guardado al leerlo. Lo que la v0.1 dejó en
`localStorage` (prefijo `robolab:`) se migra la primera vez que se lee. Si IndexedDB no está disponible, cae a
`localStorage` y luego a memoria. Al arrancar se pide almacenamiento persistente para que el navegador no lo borre.

### Respaldo (exportar / importar)
`features/backup/backup.ts` (sin React ni DOM) y `BackupPanel.tsx` en *Mis robots*. Archivo JSON versionado:
`{ "format": "robolab-backup", "version": 1, "exportedAt", "app", "data": { "robots.2r", "lab.params", "progress" } }`.
- Exportar descarga `robolab-respaldo-AAAA-MM-DD.json` (en Chrome de Android va a Descargas).
- Importar valida todo el archivo antes de escribir: JSON, `format`, versión (una más nueva se rechaza; las
  anteriores pasan por `MIGRATIONS`), tamaño ≤ 2 MB, y cada dato con los mismos criterios que la app.
  Lo inválido se descarta con aviso; si no queda nada útil, se rechaza y no se toca nada.
- Modos: *combinar* (agrega robots nuevos, une el progreso, conserva las longitudes actuales) o *reemplazar*
  (sustituye solo las claves que trae el archivo).
- La escritura usa `storage.saveMany`: una sola transacción de IndexedDB; en `localStorage` se restaura lo
  anterior si falla a mitad. Un fallo deja los datos como estaban.
- El selector de archivo no usa `accept`: en Android un `.json` descargado puede llegar como `application/octet-stream`.

## PWA y publicación
- `public/manifest.webmanifest` e íconos en `public/icons/` (GUS Simpson estilizado en 3D; se generan con
  `scripts/icon/`, que necesita Playwright y no forma parte del build). Al cambiar el dibujo, cambiar también el nombre de
  los archivos: así los teléfonos con la app instalada detectan el ícono nuevo.
- `src/pwa/serviceWorker.ts` genera `dist/sw.js` al construir (plugin en `vite.config.ts`): precaché de todo el
  build salvo las fuentes KaTeX .woff/.ttf, navegación con respaldo al `index.html` guardado, caché de las fuentes
  de Google (subconjuntos latinos). Cada build tiene su versión y borra las cachés anteriores.
- El service worker se registra solo en producción (`main.tsx`) con ruta relativa, así funciona en `/robo-lab/`.
- `.github/workflows/deploy.yml`: pruebas y build en cada PR; en `main`, además, publica `dist/` en GitHub Pages
  (requiere Pages activado con origen "GitHub Actions").

## Identidad visual (0.3.1)
Paleta 60 / 30 / 10: amarillo `#F3CF1F` (fondo y superficies), negro `#161517` (navegación, botones, lienzos 2D y 3D),
rosa `#FF2A95` (acento: elemento activo, efector, avisos, foco sobre fondo oscuro). Tokens en `:root` de `styles.css`.
Contrastes WCAG medidos: negro sobre amarillo 11.9:1; rosa sobre negro 5.2:1; negro sobre rosa 5.2:1. El rosa sobre
amarillo da 2.3:1, así que nunca se usa como texto sobre amarillo (para eso existe `--acc-text`, `#9E0060`). Los lienzos
2D y 3D usan siempre fondo negro con eslabones amarillos y rosa, en ambos temas. Tema oscuro: fondo negro, amarillo
como color principal. Íconos de la PWA regenerados con la paleta.

**Colores del usuario (0.6.3).** En Inicio, «Tus colores» admite tres hex que ocupan los papeles 60 / 30 / 10 (clave
`palette` del almacén). `src/features/appearance/palette.ts` calcula los tokens y los escribe en `:root`: los tres colores
van exactos en fondos y rellenos, y los textos y trazos se aclaran u oscurecen solo si no llegan a 4.5:1. Los lienzos
siguen siendo oscuros aunque el segundo color sea claro. Con la paleta original no se sustituye nada. Las figuras no
deben escribir amarillo, negro o rosa a mano: usan `C.link`, `C.bg` y `C.accent`. Los íconos instalados no cambian, y
la paleta no entra todavía en el respaldo.

## Pedagogía
Ciclo por tema: **lección** (concepto + ecuación) → **laboratorio** (manipular y ver la ecuación en acción) →
**reto** (calcular y comprobar contra el motor). Progreso guardado por lección y por reto.

## Honestidad del modelo
Cada vista muestra qué modela. El laboratorio 2R dice explícitamente que es solo geometría: no incluye masas,
torques, fricción, límites articulares ni colisiones.
