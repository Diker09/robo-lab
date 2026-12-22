# Paquetes de contenido

ROBO LAB muestra cursos en la Academia y ejercicios en la Evaluación a partir de **paquetes**: archivos JSON
con el formato `robolab-contenido`. Hay dos clases:

| Clase | Dónde vive | Quién lo ve |
|---|---|---|
| Cursos propios (`introduccion.ts` y `manipuladores.ts`, en `src/features/content/`) | En el repositorio | Cualquiera que abra la app |
| Paquete privado (archivo `.json`) | Solo en el dispositivo donde se importa (IndexedDB, clave `content.packs`) | Solo ese dispositivo |

El repositorio es público y la app se publica en GitHub Pages. Por eso **el texto de libros con derechos de autor
nunca va en el repositorio**: el curso propio está escrito con palabras propias y solo cita capítulos
(Craig, Niku, Barrientos). Los enunciados exactos de un libro, si se quieren tener, van en un paquete privado que se guarda
fuera del repositorio (por ejemplo, en Google Drive) y se importa desde Academia → Contenido privado.

Un paquete privado no entra en los respaldos (Mis robots → Respaldo): para pasarlo a otro dispositivo se vuelve a
importar el mismo archivo. Importar un paquete con el mismo `id` lo sustituye. El progreso se guarda con ids
`pack:<paquete>/<curso>/<elemento>`, así que se conserva al actualizar un paquete si los ids no cambian.

## Formato (versión 1)

```json
{
  "format": "robolab-contenido",
  "version": 1,
  "id": "niku-problemas",
  "title": "Problemas de Niku",
  "source": "Niku, Introduction to Robotics",
  "courses": [
    {
      "id": "cap2",
      "title": "Posición: transformaciones y DH",
      "summary": "Opcional",
      "lessons": [
        { "id": "l1", "title": "…", "minutes": 10, "ref": "Opcional", "blocks": [ … ] }
      ],
      "exercises": [
        {
          "id": "p2-1",
          "title": "Problema 2.1",
          "ref": "Opcional",
          "statement": "Texto con fórmulas entre $…$",
          "data": [ … ],
          "hint": "Fórmula LaTeX opcional",
          "fields": [{ "key": "x", "label": "x", "unit": "m", "expected": 0.5, "tolerance": 0.005 }],
          "solution": [ … ]
        }
      ]
    }
  ]
}
```

Bloques (`blocks`, `data` y `solution`):

- `{ "type": "p", "text": "…" }` párrafo; `{ "type": "note", "text": "…" }` nota destacada.
- `{ "type": "math", "tex": "…" }` fórmula en bloque (LaTeX, KaTeX).
- `{ "type": "pre", "text": "…" }` texto con espacios fijos, tal cual (sin fórmulas), para matrices copiadas de un PDF.
- `{ "type": "list", "items": ["…"] }`.
- `{ "type": "table", "head": ["…"], "rows": [["…"]] }`.
- `{ "type": "image", "src": "data:image/png;base64,…", "alt": "…", "caption": "…" }` figura incrustada (PNG, JPEG o
  WebP, hasta 1,5 millones de caracteres). `alt` es obligatorio y `caption` opcional. No se admiten direcciones web ni SVG.
  En un ejercicio va en `data`, para que se vea con el enunciado.

En cualquier texto, lo que va entre `$…$` se dibuja como fórmula; `\$` es un signo de dólar. El texto nunca se
interpreta como HTML.

`data` son bloques que completan el enunciado (una matriz, una tabla) y se ven siempre. Un ejercicio necesita `fields` (se comprueba con la tolerancia de cada campo), `choice` (opción múltiple: `{ "options": ["…", "…"], "answer": 0, "explain": "…" }`, de 2 a 8 opciones, `answer` desde 0; no se mezcla con `fields`), `solution` (se autoevalúa: se ve la
solución y se marca como resuelto) o una combinación. Los ids de paquete, curso, lección y ejercicio usan minúsculas,
números, `.`, `-` y `_`; las claves de campo, letras sin tilde, números y `_`. El id `robolab` está reservado.

Límites: 4 MB por archivo, 20 paquetes, 30 cursos por paquete, 400 lecciones o ejercicios por curso. La validación
completa está en `src/features/content/pack.ts` y se prueba en `pack.test.ts`.
