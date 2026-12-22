/**
 * Paquetes de contenido: cursos con lecciones y ejercicios en un archivo JSON.
 *
 * Sirven para dos cosas:
 * - Los cursos propios de la app (`introduccion.ts`, `manipuladores.ts`) se escriben en este mismo formato.
 * - Un paquete privado se importa desde un archivo y se guarda solo en el dispositivo
 *   (IndexedDB, clave `content.packs`). Nunca se sube al repositorio ni a GitHub Pages,
 *   y no entra en los respaldos.
 *
 * Formato (versión 1):
 *
 *   {
 *     "format": "robolab-contenido",
 *     "version": 1,
 *     "id": "niku-problemas",
 *     "title": "Problemas de Niku",
 *     "source": "Niku, Introduction to Robotics",          (opcional)
 *     "courses": [{
 *       "id": "posicion", "title": "…", "summary": "…",     (summary opcional)
 *       "lessons":   [{ "id", "title", "minutes"?, "ref"?, "blocks": [Bloque] }],
 *       "exercises": [{ "id", "title", "ref"?, "statement", "data"?: [Bloque], "hint"?, "fields"?: [Campo], "choice"?: Opciones, "solution"?: [Bloque] }]
 *     }]
 *   }
 *
 *   Bloque: { "type": "p" | "note" | "pre", "text" }  ·  { "type": "math", "tex" }
 *           { "type": "list", "items": [texto] }  ·  { "type": "table", "head"?: [texto], "rows": [[texto]] }
 *           { "type": "image", "src": "data:image/png;base64,…", "alt", "caption"? }  (PNG, JPEG o WebP incrustado)
 *   Opciones: { "options": [texto], "answer": índice desde 0, "explain"?: texto }  (una sola correcta)
 *   Campo:  { "key", "label", "unit", "expected", "tolerance" }
 *
 * En los textos, lo que va entre $…$ se dibuja como fórmula (KaTeX); el resto es texto plano.
 * Un ejercicio sin campos se autoevalúa: se ve la solución y se marca como resuelto a mano.
 *
 * Este módulo no usa React ni el DOM: se prueba en Node.
 */

export const PACK_FORMAT = 'robolab-contenido';
export const PACK_VERSION = 1;
export const PACKS_KEY = 'content.packs';

export const MAX_PACK_BYTES = 4 * 1024 * 1024;
export const MAX_PACKS = 20;
export const MAX_COURSES = 30;
export const MAX_ITEMS = 400;
export const MAX_BLOCKS = 200;
export const MAX_FIELDS = 12;
export const MAX_OPTIONS = 8;
export const MAX_TEXT = 8000;
export const MAX_TITLE = 160;
export const MAX_IMAGE_CHARS = 1_500_000;

export type Block =
  | { type: 'p'; text: string }
  | { type: 'note'; text: string }
  | { type: 'math'; tex: string }
  | { type: 'pre'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'table'; head?: string[]; rows: string[][] }
  | { type: 'image'; src: string; alt: string; caption?: string };

export interface PackField {
  key: string;
  label: string;
  unit: string;
  expected: number;
  tolerance: number;
}

/** Pregunta de opción múltiple con una sola respuesta. */
export interface PackChoice {
  options: string[];
  /** Posición de la correcta, desde 0. */
  answer: number;
  explain?: string;
}

export interface PackLesson {
  id: string;
  title: string;
  minutes?: number;
  ref?: string;
  blocks: Block[];
}

export interface PackExercise {
  id: string;
  title: string;
  ref?: string;
  statement: string;
  /** Bloques que completan el enunciado (datos, matrices, tablas); se ven siempre. */
  data?: Block[];
  /** Fórmula LaTeX de apoyo. */
  hint?: string;
  fields?: PackField[];
  choice?: PackChoice;
  solution?: Block[];
}

export interface PackCourse {
  id: string;
  title: string;
  summary?: string;
  lessons: PackLesson[];
  exercises: PackExercise[];
}

export interface ContentPack {
  format: typeof PACK_FORMAT;
  version: typeof PACK_VERSION;
  id: string;
  title: string;
  source?: string;
  courses: PackCourse[];
}

// ---------------------------------------------------------------- validación

const ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;

const IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

class PackError extends Error {}

function fail(path: string, msg: string): never {
  throw new PackError(`${path}: ${msg}`);
}

function obj(v: unknown, path: string): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) fail(path, 'debe ser un objeto');
  return v as Record<string, unknown>;
}

function arr(v: unknown, path: string, max: number): unknown[] {
  if (!Array.isArray(v)) fail(path, 'debe ser una lista');
  if (v.length > max) fail(path, `tiene más de ${max} elementos`);
  return v;
}

function str(v: unknown, path: string, max: number): string {
  if (typeof v !== 'string') fail(path, 'debe ser texto');
  if (v.length > max) fail(path, `supera ${max} caracteres`);
  return v;
}

function optStr(v: unknown, path: string, max: number): string | undefined {
  return v === undefined ? undefined : str(v, path, max);
}

function id(v: unknown, path: string): string {
  const s = str(v, path, 64);
  if (!ID.test(s)) fail(path, 'solo minúsculas, números, punto, guion y guion bajo');
  return s;
}

function fieldKey(v: unknown, path: string): string {
  const s = str(v, path, 32);
  if (!/^[A-Za-z0-9_]+$/.test(s)) fail(path, 'solo letras sin tilde, números y guion bajo');
  return s;
}

function num(v: unknown, path: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) fail(path, 'debe ser un número');
  return v;
}

function unique(ids: string[], path: string) {
  const seen = new Set<string>();
  for (const i of ids) {
    if (seen.has(i)) fail(path, `el id "${i}" está repetido`);
    seen.add(i);
  }
}

function block(v: unknown, path: string): Block {
  const b = obj(v, path);
  switch (b.type) {
    case 'p':
    case 'note':
      return { type: b.type, text: str(b.text, `${path}.text`, MAX_TEXT) };
    case 'math':
      return { type: 'math', tex: str(b.tex, `${path}.tex`, MAX_TEXT) };
    case 'pre':
      return { type: 'pre', text: str(b.text, `${path}.text`, MAX_TEXT) };
    case 'list':
      return { type: 'list', items: arr(b.items, `${path}.items`, 50).map((x, i) => str(x, `${path}.items[${i}]`, MAX_TEXT)) };
    case 'table': {
      const row = (r: unknown, p: string) => arr(r, p, 12).map((x, i) => str(x, `${p}[${i}]`, 400));
      const t: Block = { type: 'table', rows: arr(b.rows, `${path}.rows`, 40).map((r, i) => row(r, `${path}.rows[${i}]`)) };
      if (b.head !== undefined) t.head = row(b.head, `${path}.head`);
      return t;
    }
    case 'image': {
      // Solo imágenes incrustadas: sin direcciones externas (la app funciona sin conexión) ni SVG.
      const src = str(b.src, `${path}.src`, MAX_IMAGE_CHARS);
      if (!IMAGE.test(src)) fail(`${path}.src`, 'debe ser una imagen PNG, JPEG o WebP incrustada (data:image/…;base64,…)');
      const alt = str(b.alt, `${path}.alt`, 600);
      if (!alt.trim()) fail(`${path}.alt`, 'describe la imagen con texto');
      const im: Block = { type: 'image', src, alt };
      const caption = optStr(b.caption, `${path}.caption`, 600);
      if (caption !== undefined) im.caption = caption;
      return im;
    }
    default:
      return fail(`${path}.type`, 'debe ser p, note, math, pre, list, table o image');
  }
}

function blocks(v: unknown, path: string): Block[] {
  return arr(v, path, MAX_BLOCKS).map((b, i) => block(b, `${path}[${i}]`));
}

function field(v: unknown, path: string): PackField {
  const f = obj(v, path);
  const tolerance = num(f.tolerance, `${path}.tolerance`);
  if (!(tolerance > 0)) fail(`${path}.tolerance`, 'debe ser mayor que cero');
  return {
    key: fieldKey(f.key, `${path}.key`),
    label: str(f.label, `${path}.label`, 60),
    unit: str(f.unit, `${path}.unit`, 30),
    expected: num(f.expected, `${path}.expected`),
    tolerance,
  };
}

function choice(v: unknown, path: string): PackChoice {
  const c = obj(v, path);
  const options = arr(c.options, `${path}.options`, MAX_OPTIONS).map((o, i) => str(o, `${path}.options[${i}]`, 600));
  if (options.length < 2) fail(`${path}.options`, 'necesita al menos dos opciones');
  unique(options, `${path}.options`);
  const answer = num(c.answer, `${path}.answer`);
  if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) fail(`${path}.answer`, 'debe señalar una de las opciones, desde 0');
  const out: PackChoice = { options, answer };
  const explain = optStr(c.explain, `${path}.explain`, MAX_TEXT);
  if (explain !== undefined) out.explain = explain;
  return out;
}

function lesson(v: unknown, path: string): PackLesson {
  const l = obj(v, path);
  const out: PackLesson = { id: id(l.id, `${path}.id`), title: str(l.title, `${path}.title`, MAX_TITLE), blocks: blocks(l.blocks, `${path}.blocks`) };
  if (l.minutes !== undefined) {
    const m = num(l.minutes, `${path}.minutes`);
    if (m < 0 || m > 600) fail(`${path}.minutes`, 'fuera de rango');
    out.minutes = m;
  }
  const ref = optStr(l.ref, `${path}.ref`, 400);
  if (ref !== undefined) out.ref = ref;
  return out;
}

function exercise(v: unknown, path: string): PackExercise {
  const e = obj(v, path);
  const out: PackExercise = {
    id: id(e.id, `${path}.id`),
    title: str(e.title, `${path}.title`, MAX_TITLE),
    statement: str(e.statement, `${path}.statement`, MAX_TEXT),
  };
  const ref = optStr(e.ref, `${path}.ref`, 400);
  if (ref !== undefined) out.ref = ref;
  const hint = optStr(e.hint, `${path}.hint`, MAX_TEXT);
  if (hint !== undefined) out.hint = hint;
  if (e.fields !== undefined) {
    out.fields = arr(e.fields, `${path}.fields`, MAX_FIELDS).map((f, i) => field(f, `${path}.fields[${i}]`));
    unique(out.fields.map((f) => f.key), `${path}.fields`);
  }
  if (e.choice !== undefined) {
    if (out.fields?.length) fail(path, 'usa campos u opciones, no ambos');
    out.choice = choice(e.choice, `${path}.choice`);
  }
  if (e.data !== undefined) out.data = blocks(e.data, `${path}.data`);
  if (e.solution !== undefined) out.solution = blocks(e.solution, `${path}.solution`);
  if (!out.fields?.length && !out.choice && !out.solution?.length) fail(path, 'necesita campos para comprobar o una solución, u opciones');
  return out;
}

function course(v: unknown, path: string): PackCourse {
  const c = obj(v, path);
  const out: PackCourse = {
    id: id(c.id, `${path}.id`),
    title: str(c.title, `${path}.title`, MAX_TITLE),
    lessons: c.lessons === undefined ? [] : arr(c.lessons, `${path}.lessons`, MAX_ITEMS).map((l, i) => lesson(l, `${path}.lessons[${i}]`)),
    exercises: c.exercises === undefined ? [] : arr(c.exercises, `${path}.exercises`, MAX_ITEMS).map((e, i) => exercise(e, `${path}.exercises[${i}]`)),
  };
  const summary = optStr(c.summary, `${path}.summary`, 1000);
  if (summary !== undefined) out.summary = summary;
  unique(out.lessons.map((l) => l.id), `${path}.lessons`);
  unique(out.exercises.map((e) => e.id), `${path}.exercises`);
  return out;
}

/** Valida un objeto ya leído; lanza un error con la ruta del primer problema. */
export function validatePack(v: unknown): ContentPack {
  const p = obj(v, 'paquete');
  if (p.format !== PACK_FORMAT) fail('format', `debe ser "${PACK_FORMAT}"`);
  if (p.version !== PACK_VERSION) fail('version', `solo se admite la versión ${PACK_VERSION}`);
  const out: ContentPack = {
    format: PACK_FORMAT,
    version: PACK_VERSION,
    id: id(p.id, 'id'),
    title: str(p.title, 'title', MAX_TITLE),
    courses: arr(p.courses, 'courses', MAX_COURSES).map((c, i) => course(c, `courses[${i}]`)),
  };
  const source = optStr(p.source, 'source', 400);
  if (source !== undefined) out.source = source;
  if (!out.courses.length) fail('courses', 'el paquete no trae cursos');
  unique(out.courses.map((c) => c.id), 'courses');
  return out;
}

export type ParseResult = { ok: true; pack: ContentPack } | { ok: false; error: string };

/** Lee el texto de un archivo. Nunca lanza: devuelve el error en español. */
export function parsePack(text: string): ParseResult {
  if (text.length > MAX_PACK_BYTES) return { ok: false, error: 'El archivo es demasiado grande (máximo 4 MB).' };
  let doc: unknown;
  try {
    doc = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    return { ok: false, error: 'El archivo no es un JSON válido.' };
  }
  try {
    return { ok: true, pack: validatePack(doc) };
  } catch (e) {
    if (e instanceof PackError) return { ok: false, error: `No es un paquete válido (${e.message}).` };
    throw e;
  }
}

/** Lo guardado en el dispositivo: descarta lo que ya no pase la validación. */
export function sanitizePacks(raw: unknown): ContentPack[] {
  if (!Array.isArray(raw)) return [];
  const out: ContentPack[] = [];
  for (const r of raw.slice(0, MAX_PACKS)) {
    try {
      const p = validatePack(r);
      if (!out.some((o) => o.id === p.id)) out.push(p);
    } catch {
      /* se descarta */
    }
  }
  return out;
}

/** Añade un paquete o sustituye el que tenga el mismo id. */
export function upsertPack(list: ContentPack[], pack: ContentPack): ContentPack[] {
  const i = list.findIndex((p) => p.id === pack.id);
  if (i >= 0) return list.map((p, j) => (j === i ? pack : p));
  if (list.length >= MAX_PACKS) throw new Error(`Solo caben ${MAX_PACKS} paquetes`);
  return [...list, pack];
}

export const removePack = (list: ContentPack[], packId: string): ContentPack[] => list.filter((p) => p.id !== packId);

/** Id con el que se guarda el progreso de una lección o ejercicio de un paquete. */
export const progressId = (packId: string, courseId: string, itemId: string): string => `pack:${packId}/${courseId}/${itemId}`;

export function countItems(pack: ContentPack): { lessons: number; exercises: number } {
  return pack.courses.reduce(
    (acc, c) => ({ lessons: acc.lessons + c.lessons.length, exercises: acc.exercises + c.exercises.length }),
    { lessons: 0, exercises: 0 },
  );
}

/** Corta un texto en trozos de texto plano y de fórmula ($…$). `\$` es un signo de dólar literal. */
export function splitMath(text: string): { math: boolean; s: string }[] {
  const out: { math: boolean; s: string }[] = [];
  let buf = '';
  let inMath = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\' && text[i + 1] === '$') {
      buf += inMath ? '\\$' : '$';
      i++;
    } else if (ch === '$') {
      if (buf) out.push({ math: inMath, s: buf });
      buf = '';
      inMath = !inMath;
    } else buf += ch;
  }
  if (buf) out.push({ math: false, s: inMath ? `$${buf}` : buf });
  return out;
}
