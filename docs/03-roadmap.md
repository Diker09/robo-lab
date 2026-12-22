# ROBO LAB — Roadmap

Cada fase es pequeña y verificable: termina con pruebas en verde y una versión publicada.

| Versión | Contenido | Cómo se verifica |
|---|---|---|
| **0.1 (hecha)** | Shell y navegación de 5 módulos; motor 2R (FK, IK dos ramas, espacio de trabajo, jacobiano); laboratorio 2R; 3 lecciones; 3 retos; catálogo de 10 arquitecturas; ficha BRAD-4 con datos pendientes | 25 pruebas Vitest; build de producción |
| **0.2 (hecha)** | Repositorio en GitHub + despliegue en GitHub Pages; PWA offline; IndexedDB; exportar/importar diseños a un archivo JSON versionado (0.2.1) | Instalar en Android y abrir sin conexión |
| **0.3 (hecha)** | Vista 3D (React Three Fiber); motores 3R planar, SCARA y cartesiano; selector de arquitectura en el laboratorio | Pruebas de cada motor (a mano, FK∘IK, jacobiano vs. diferencias finitas, fuera de alcance); el modelo de escena 3D se prueba contra la FK y contra los puntos de la vista 2D |
| **0.3.1 (hecha)** | Paleta amarillo / negro / rosa; arreglo del congelamiento de la vista 3D (contextos WebGL) con aviso y reanudación | Prueba de regresión; 300 movimientos de slider sin pérdida de contexto |
| 0.4 | **Delta invertido BRAD-4**: modelo propio a partir del esquema mecánico real; IK, FK, espacio de trabajo | Pruebas con casos medidos en el prototipo físico |
| 0.5 | Delta convencional, comparativo con el invertido | Pruebas; comparación de espacios de trabajo |
| **0.6 (parte 1)** | Serial 6R con DH: EPSON C3-A601S en el laboratorio (FK, IK cerrada por desacoplo con 8 soluciones y rangos del manual, jacobiano 6×6, vista 3D). Pendiente: robot móvil diferencial | Cotas del manual en la posición de cero; soluciones de la pose A del informe de laboratorio; FK∘IK; jacobiano vs. diferencias finitas; fuera de alcance |
| **0.6.1 (visual)** | Escena 3D con carcasas orientadas según los ejes del motor, sombras, etiquetas y vistas rápidas; el robot sigue a la vista al mover los controles; figura en los 27 ejercicios propios; miniaturas en el explorador; imágenes incrustadas en los paquetes privados | Ejes dibujados contra el jacobiano; cada figura se renderiza sin NaN y con sus textos dentro del marco; revisión en navegador |
| **Contenido 1** | Paquetes de contenido (formato `robolab-contenido`, importación privada al dispositivo); curso propio *Robótica de manipuladores*: 8 lecciones y 24 ejercicios con referencias a Craig, Niku y Barrientos; motores de trayectorias polinómicas, dinámica de un eslabón y control PD | Validación del formato; respuestas calculadas por los motores y comprobadas a mano; conservación de energía; respuesta al escalón contra el sobreimpulso teórico |
| **Contenido 2 (0.6.2)** | Curso *Introducción a la robótica*: 14 lecciones con figura (qué es un robot, historia, ramas, tipos de robots, sensores, actuadores, modelos, control, IA y ética) y 18 ejercicios; preguntas de opción múltiple en los paquetes; filtro por tema en Evaluación | Cálculos de `src/core/basics` comprobados a mano y con mecanismos conocidos; validación del formato; figuras con los textos dentro del marco |
| **Colores (0.6.3)** | Tres hex elegidos por el usuario con reparto 60 / 30 / 10 en toda la app, figuras y vista 3D | Contraste de textos ≥ 4.5:1 en 2197 combinaciones y ambos temas; revisión en navegador |
| **Medidas y Delta (0.6.4)** | Medidas editables en todos los robots; motor del Delta invertido clásico (IK, FK, jacobiano, singularidades) con medidas de ejemplo; ícono 3D nuevo. No sustituye a la 0.4: BRAD-4 se basa en el GUS Simpson y necesita su propio motor | Valores a mano (3-4-5), FK∘IK, jacobiano vs. diferencias finitas, fuera de alcance; revisión en navegador |
| **GUS Simpson (0.6.5)** | Motor propio del GUS Simpson (IK, FK, jacobiano, singularidad), codo de engranajes en 3D, medidas del original y editables, ícono nuevo. Es el modelo de referencia de BRAD-4; la 0.4 sigue pendiente de sus medidas | Valores a mano (3-4-5), cierre de las piezas, proporción cable–longitud, FK∘IK, jacobiano vs. diferencias finitas, fuera de alcance; revisión en navegador |
| 0.7 | Stewart-Gough (IK cerrada, FK numérica) | Pruebas de convergencia y múltiples soluciones |
| 0.8 | Arquitecturas personalizadas (cadenas seriales por DH) | Pruebas con cadenas conocidas |
| 0.9 | Dinámica básica (solo donde haya modelo probado), trayectorias | Conservación de energía y casos analíticos |
| 1.x | Electrónica de Potencia | — |

Prioridad: la 0.4 (BRAD-4) se adelanta en cuanto lleguen las medidas reales.
