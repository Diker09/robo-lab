import { useCallback } from 'react';
import { usePersistentState } from '../app/usePersistentState';

export interface Progress {
  lessonsRead: string[];
  exercisesSolved: string[];
}

export const EMPTY_PROGRESS: Progress = { lessonsRead: [], exercisesSolved: [] };

/** Normaliza un progreso leído del almacén (puede venir incompleto o de una versión anterior). */
export function normalizeProgress(raw: unknown): Progress {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Progress, unknown>>;
  const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === 'string'))] : []);
  return { lessonsRead: ids(r.lessonsRead), exercisesSolved: ids(r.exercisesSolved) };
}

/** Marca una lección o ejercicio; devuelve el mismo objeto si ya estaba marcado. */
export function markProgress(prev: Progress, kind: keyof Progress, id: string): Progress {
  if (prev[kind].includes(id)) return prev;
  return { ...prev, [kind]: [...prev[kind], id] };
}

export function useProgress(): [Progress, (kind: keyof Progress, id: string) => void] {
  const [p, setP] = usePersistentState<Progress>('progress', EMPTY_PROGRESS, normalizeProgress);
  const mark = useCallback((kind: keyof Progress, id: string) => setP((prev) => markProgress(prev, kind, id)), [setP]);
  return [p, mark];
}
