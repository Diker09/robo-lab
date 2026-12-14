import { useCallback, useEffect, useRef, useState } from 'react';
import { storage, type KeyValueStore } from './storage';

/**
 * Estado de React respaldado por el almacén local.
 *
 * Arranca con `fallback`, lee el valor guardado en segundo plano y lo aplica si el usuario
 * no ha cambiado nada mientras tanto. Cada cambio se guarda. `sanitize` descarta valores
 * guardados que ya no son válidos (por ejemplo, longitudes ≤ 0).
 */
export function usePersistentState<T>(
  key: string,
  fallback: T,
  sanitize: (v: T) => T = (v) => v,
  store: KeyValueStore = storage,
): [T, (next: T | ((prev: T) => T)) => void, boolean] {
  const [value, setValue] = useState<T>(fallback);
  const [loaded, setLoaded] = useState(false);
  const touched = useRef(false);
  const sanitizeRef = useRef(sanitize);
  sanitizeRef.current = sanitize;

  useEffect(() => {
    let alive = true;
    store.load<T>(key, fallback).then((v) => {
      if (!alive) return;
      if (!touched.current) setValue(sanitizeRef.current(v));
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
    // `fallback` se usa solo en la primera lectura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, store]);

  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      touched.current = true;
      setValue((prev) => {
        const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
        if (v !== prev) void store.save(key, v);
        return v;
      });
    },
    [key, store],
  );

  return [value, set, loaded];
}
