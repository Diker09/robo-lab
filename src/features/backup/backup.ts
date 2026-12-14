/**
 * Exportar e importar los datos guardados (v0.2).
 *
 * Formato del archivo (JSON, versionado):
 *
 *   {
 *     "format": "robolab-backup",
 *     "version": 1,
 *     "exportedAt": "2026-12-14T10:00:00.000Z",
 *     "app": "0.2.1",
 *     "data": {
 *       "robots.2r":  [{ "id": "…", "name": "…", "l1": 0.4, "l2": 0.3 }],
 *       "lab.params": { "l1": 0.4, "l2": 0.3 },
 *       "progress":   { "lessonsRead": ["…"], "exercisesSolved": ["…"] }
 *     }
 *   }
 *
 * Importar nunca escribe nada hasta haber validado el archivo entero, y escribe todas
 * las claves en una sola operación (`saveMany`): si algo falla, los datos que había quedan igual.
 * Este módulo no usa React ni el DOM: se prueba en Node.
 */
import type { KeyValueStore } from '../../app/storage';
import { validateParams, type Serial2RParams } from '../../core/kinematics/serial2r';
import { LAB_PARAMS_KEY } from '../lab/labState';
import { ROBOTS_KEY, type Saved2R } from '../myrobots/robots';
import { EMPTY_PROGRESS, type Progress } from '../progress';

export const BACKUP_FORMAT = 'robolab-backup';
export const BACKUP_VERSION = 1;
export const APP_VERSION = '0.2.1';
export const PROGRESS_KEY = 'progress';

/** Límites para no aceptar archivos absurdos (y no colgar el teléfono leyéndolos). */
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_ROBOTS = 1000;
export const MAX_NAME = 80;
export const MAX_ID = 64;
export const MAX_PROGRESS_IDS = 1000;

export interface BackupData {
  [ROBOTS_KEY]?: Saved2R[];
  [LAB_PARAMS_KEY]?: Serial2RParams;
  [PROGRESS_KEY]?: Progress;
}

export interface Backup {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  app: string;
  data: BackupData;
}

export const BACKUP_KEYS = [ROBOTS_KEY, LAB_PARAMS_KEY, PROGRESS_KEY] as const;

// ---------------------------------------------------------------- exportar

export async function createBackup(store: KeyValueStore, now: Date = new Date()): Promise<Backup> {
  const present = new Set(await store.keys());
  const data: BackupData = {};
  // Se exporta lo que pasa la misma validación que la importación: el archivo siempre se puede volver a leer.
  if (present.has(ROBOTS_KEY)) data[ROBOTS_KEY] = validRobots(await store.load<unknown>(ROBOTS_KEY, [])).items;
  if (present.has(LAB_PARAMS_KEY)) {
    const p = validLabParams(await store.load<unknown>(LAB_PARAMS_KEY, null));
    if (p) data[LAB_PARAMS_KEY] = p;
  }
  if (present.has(PROGRESS_KEY)) {
    const p = validProgress(await store.load<unknown>(PROGRESS_KEY, null));
    if (p) data[PROGRESS_KEY] = p;
  }
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: now.toISOString(), app: APP_VERSION, data };
}

export function serializeBackup(b: Backup): string {
  return JSON.stringify(b, null, 2) + '\n';
}

/** `robolab-respaldo-2026-12-14.json` (fecha local). */
export function backupFileName(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `robolab-respaldo-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.json`;
}

// ---------------------------------------------------------------- leer y validar

export type ParseResult =
  | { ok: true; backup: Backup; warnings: string[] }
  | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

function validRobots(raw: unknown): { items: Saved2R[]; dropped: number } {
  if (!Array.isArray(raw)) return { items: [], dropped: 0 };
  const items: Saved2R[] = [];
  const ids = new Set<string>();
  let dropped = 0;
  for (const r of raw.slice(0, MAX_ROBOTS)) {
    const ok = isObj(r)
      && typeof r.id === 'string' && r.id.length > 0 && r.id.length <= MAX_ID && !ids.has(r.id)
      && typeof r.name === 'string' && r.name.trim().length > 0 && r.name.length <= MAX_NAME
      && typeof r.l1 === 'number' && typeof r.l2 === 'number' && validateParams({ l1: r.l1, l2: r.l2 });
    if (!ok) {
      dropped++;
      continue;
    }
    ids.add(r.id as string);
    items.push({ id: r.id as string, name: (r.name as string).trim(), l1: r.l1 as number, l2: r.l2 as number });
  }
  return { items, dropped: dropped + Math.max(0, raw.length - MAX_ROBOTS) };
}

function validLabParams(raw: unknown): Serial2RParams | null {
  if (!isObj(raw) || typeof raw.l1 !== 'number' || typeof raw.l2 !== 'number') return null;
  const p = { l1: raw.l1, l2: raw.l2 };
  return validateParams(p) ? p : null;
}

function validProgress(raw: unknown): Progress | null {
  if (!isObj(raw)) return null;
  const ids = (v: unknown): string[] | null => {
    if (v === undefined) return [];
    if (!Array.isArray(v)) return null;
    return [...new Set(v.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= MAX_ID))]
      .slice(0, MAX_PROGRESS_IDS);
  };
  const lessonsRead = ids(raw.lessonsRead);
  const exercisesSolved = ids(raw.exercisesSolved);
  if (!lessonsRead || !exercisesSolved) return null;
  return { lessonsRead, exercisesSolved };
}

/**
 * Migraciones de formato: cada entrada lleva un archivo de la versión `n` a la `n + 1`.
 * Hoy solo existe la versión 1; cuando cambie el formato se agrega aquí y se prueba.
 */
const MIGRATIONS: Record<number, (doc: Record<string, unknown>) => Record<string, unknown>> = {};

/** Valida un archivo de respaldo. No toca el almacén. */
export function parseBackup(text: string): ParseResult {
  if (text.length > MAX_FILE_BYTES) return { ok: false, error: 'El archivo es demasiado grande para ser un respaldo de ROBO LAB.' };
  let doc: unknown;
  try {
    doc = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    return { ok: false, error: 'El archivo no es JSON válido.' };
  }
  if (!isObj(doc) || doc.format !== BACKUP_FORMAT) {
    return { ok: false, error: 'El archivo no es un respaldo de ROBO LAB.' };
  }
  let version = doc.version;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, error: 'El respaldo no indica una versión de formato válida.' };
  }
  if (version > BACKUP_VERSION) {
    return { ok: false, error: `El respaldo es de una versión más nueva del formato (${version}). Actualiza ROBO LAB para importarlo.` };
  }
  while (version < BACKUP_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) return { ok: false, error: `No se sabe convertir el formato ${version}.` };
    doc = step(doc as Record<string, unknown>);
    version++;
  }
  const d = (doc as Record<string, unknown>).data;
  if (!isObj(d)) return { ok: false, error: 'El respaldo no tiene datos.' };

  const warnings: string[] = [];
  const data: BackupData = {};

  if (ROBOTS_KEY in d) {
    if (!Array.isArray(d[ROBOTS_KEY])) return { ok: false, error: 'La lista de robots del respaldo está dañada.' };
    const { items, dropped } = validRobots(d[ROBOTS_KEY]);
    if (dropped > 0) warnings.push(`${dropped} robot(s) del archivo no son válidos y se ignoran.`);
    data[ROBOTS_KEY] = items;
  }
  if (LAB_PARAMS_KEY in d) {
    const p = validLabParams(d[LAB_PARAMS_KEY]);
    if (p) data[LAB_PARAMS_KEY] = p;
    else warnings.push('Las longitudes del laboratorio del archivo no son válidas y se ignoran.');
  }
  if (PROGRESS_KEY in d) {
    const p = validProgress(d[PROGRESS_KEY]);
    if (p) data[PROGRESS_KEY] = p;
    else warnings.push('El progreso del archivo está dañado y se ignora.');
  }
  const unknown = Object.keys(d).filter((k) => !(BACKUP_KEYS as readonly string[]).includes(k));
  if (unknown.length > 0) warnings.push(`Se ignoran datos que esta versión no conoce: ${unknown.join(', ')}.`);

  if (Object.keys(data).length === 0) return { ok: false, error: 'El respaldo no contiene datos que se puedan importar.' };

  const exportedAt = typeof (doc as Record<string, unknown>).exportedAt === 'string' ? (doc as Record<string, string>).exportedAt : '';
  const app = typeof (doc as Record<string, unknown>).app === 'string' ? (doc as Record<string, string>).app : '';
  return { ok: true, backup: { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt, app, data }, warnings };
}

// ---------------------------------------------------------------- aplicar

/**
 * - `merge` (por defecto): agrega los robots que no estén, une el progreso y conserva las
 *   longitudes actuales del laboratorio (solo usa las del archivo si no hay ninguna).
 * - `replace`: lo que trae el archivo sustituye a lo guardado en esas claves; las claves que el
 *   archivo no trae no se tocan.
 */
export type ImportMode = 'merge' | 'replace';

export interface CurrentData {
  robots: Saved2R[];
  lab: Serial2RParams | null;
  progress: Progress;
}

export interface ImportSummary {
  robotsAdded: number;
  robotsSkipped: number;
  robotsTotal: number;
  labChanged: boolean;
  progressChanged: boolean;
}

export interface ImportPlan {
  writes: Array<[string, unknown]>;
  summary: ImportSummary;
}

const sameRobot = (a: Saved2R, b: Saved2R) => a.name === b.name && a.l1 === b.l1 && a.l2 === b.l2;

/** Calcula qué se va a escribir. Función pura. */
export function planImport(current: CurrentData, data: BackupData, mode: ImportMode, newId: () => string): ImportPlan {
  const writes: Array<[string, unknown]> = [];
  const summary: ImportSummary = { robotsAdded: 0, robotsSkipped: 0, robotsTotal: current.robots.length, labChanged: false, progressChanged: false };

  const incoming = data[ROBOTS_KEY];
  if (incoming) {
    let robots: Saved2R[];
    if (mode === 'replace') {
      robots = incoming.map((r) => ({ ...r }));
      summary.robotsAdded = robots.length;
    } else {
      robots = current.robots.map((r) => ({ ...r }));
      const ids = new Set(robots.map((r) => r.id));
      for (const r of incoming) {
        if (robots.some((x) => sameRobot(x, r))) {
          summary.robotsSkipped++;
          continue;
        }
        let id = r.id;
        // Mismo id con otro contenido: se conserva el existente y el importado recibe id nuevo.
        while (ids.has(id)) id = newId();
        ids.add(id);
        robots.push({ ...r, id });
        summary.robotsAdded++;
      }
    }
    summary.robotsTotal = robots.length;
    writes.push([ROBOTS_KEY, robots]);
  }

  const lab = data[LAB_PARAMS_KEY];
  if (lab && (mode === 'replace' || current.lab === null)) {
    summary.labChanged = !current.lab || current.lab.l1 !== lab.l1 || current.lab.l2 !== lab.l2;
    writes.push([LAB_PARAMS_KEY, { ...lab }]);
  }

  const prog = data[PROGRESS_KEY];
  if (prog) {
    const next: Progress = mode === 'replace'
      ? { lessonsRead: [...prog.lessonsRead], exercisesSolved: [...prog.exercisesSolved] }
      : {
          lessonsRead: [...new Set([...current.progress.lessonsRead, ...prog.lessonsRead])],
          exercisesSolved: [...new Set([...current.progress.exercisesSolved, ...prog.exercisesSolved])],
        };
    summary.progressChanged = JSON.stringify(next) !== JSON.stringify(current.progress);
    writes.push([PROGRESS_KEY, next]);
  }
  return { writes, summary };
}

export async function readCurrent(store: KeyValueStore): Promise<CurrentData> {
  const present = new Set(await store.keys());
  return {
    robots: validRobots(await store.load<unknown>(ROBOTS_KEY, [])).items,
    lab: present.has(LAB_PARAMS_KEY) ? validLabParams(await store.load<unknown>(LAB_PARAMS_KEY, null)) : null,
    progress: validProgress(await store.load<unknown>(PROGRESS_KEY, null)) ?? EMPTY_PROGRESS,
  };
}

let idCounter = 0;
const defaultId = () => `${Date.now().toString(36)}-${(idCounter++).toString(36)}`;

/** Lee lo actual, calcula el plan y lo escribe de una vez. Si la escritura falla, lanza y no cambia nada. */
export async function applyBackup(
  store: KeyValueStore,
  data: BackupData,
  mode: ImportMode = 'merge',
  newId: () => string = defaultId,
): Promise<ImportSummary> {
  const plan = planImport(await readCurrent(store), data, mode, newId);
  await store.saveMany(plan.writes);
  return plan.summary;
}
