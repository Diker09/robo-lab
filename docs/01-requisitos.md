# ROBO LAB — Documento maestro de requisitos

Versión 0.1 · 2026-12-14 · Estado: borrador vivo

## 1. Propósito
Plataforma educativa interactiva para aprender Ingeniería Robótica desde cero, combinando teoría, experimentación
y evaluación. Prioridad académica: **robótica**. Electrónica de Potencia entra después (ver roadmap).

## 2. Usuarios
- **Estudiante principal**: estudiante de Ingeniería Mecatrónica que trabaja sobre todo desde un celular Android y
  desarrolla como proyecto de grado un robot Delta invertido de tres brazos (BRAD-4).
- **Estudiantes en general** (futuro): quien quiera aprender robótica con apoyo interactivo.

## 3. Módulos
| Módulo | Qué hace | Requisitos clave |
|---|---|---|
| Academia | Cursos, explicaciones, fundamentos matemáticos | Ecuaciones con KaTeX; cada fórmula enlaza a un experimento del laboratorio; referencias bibliográficas |
| Laboratorio | Experimentar con robots, articulaciones, geometría y movimiento | Usa solo los motores de `src/core`; muestra qué modela y qué no |
| Explorador de arquitecturas | Estudiar configuraciones robóticas | Cada arquitectura declara su propio modelo matemático y su estado |
| Mis robots | Diseñar y configurar robots propios | Parámetros con estado `pendiente` / `medido` y fuente; nunca valores supuestos |
| Evaluación | Ejercicios, retos y seguimiento | Respuestas calculadas por el motor, no escritas a mano; tolerancias explícitas |

## 4. Arquitecturas contempladas
Serial 2R, 3R y 6R · SCARA · Cartesiano · Delta convencional · **Delta invertido (prioridad especial)** ·
Stewart-Gough · Móvil diferencial · Personalizadas.

**Regla:** cada arquitectura tiene su propio motor (`src/core/kinematics/<id>.ts`) con sus restricciones. No se
reutiliza el algoritmo de otra arquitectura (por ejemplo, la IK de un serial no sirve para un Delta).

## 5. Requisitos funcionales (resumen)
- RF-01 Navegación entre los cinco módulos desde celular y computador.
- RF-02 Laboratorio 2R: cinemática directa, inversa (dos ramas), espacio de trabajo y singularidades.
- RF-03 Lecciones con ecuaciones renderizadas y enlace al laboratorio.
- RF-04 Ejercicios autocorregidos con tolerancia; progreso guardado localmente.
- RF-05 Catálogo de arquitecturas con estado (disponible / planificado / esperando datos).
- RF-06 Ficha de BRAD-4 con todos los parámetros pendientes y preguntas abiertas.
- RF-07 (0.2+) Persistencia en IndexedDB, exportar e importar diseños (JSON).
- RF-08 (0.2+) PWA instalable y uso sin conexión.
- RF-09 (0.3+) Vista 3D con Three.js / React Three Fiber.
- RF-10 (0.4+) Motor cinemático del Delta invertido, una vez llegue el esquema mecánico real.

## 6. Requisitos no funcionales
- **Rigor**: no se inventan resultados matemáticos ni dimensiones. Todo motor tiene pruebas automatizadas (Vitest).
- **Honestidad del modelo**: cada vista dice qué modela. Una animación cinemática no se presenta como simulación
  física. La dinámica (masas, torques, fricción) solo aparece cuando exista un modelo dinámico probado.
- **Separación**: `src/core` (matemática pura, sin React) vs. `src/features` y `src/ui` (interfaz). Hay una prueba que
  lo verifica.
- **Responsive**: usable desde 360 px de ancho; objetivos táctiles de 44 px.
- **Offline** (desde 0.2): PWA con caché de la app.
- **Accesibilidad**: tema claro y oscuro, foco visible, sin texto menor a 13 px.
- **Costo**: tareas repetitivas automatizadas con scripts y pruebas, no repetidas a mano.

## 7. Datos del proyecto de grado (BRAD-4)
Conocido (dado por el autor): geometría ground/inverted, apoyo en la base, motores cerca de la base, espacio de
trabajo hacia arriba, tres brazos.

**Pendiente** (no se inventa): radio de base, radio de plataforma, longitudes de brazo y antebrazo, ángulos entre
brazos, orientación de los ejes de motor, tipo de juntas, límites articulares, origen de coordenadas, carga y área de
trabajo requeridas. Ver `src/core/robots/brad4.ts`.

## 8. Fuera de alcance por ahora
Electrónica de Potencia, cuentas de usuario y sincronización en la nube, simulación dinámica, control en tiempo real
de hardware.
