/**
 * Persistencia local (v0.2): IndexedDB con un almacén clave-valor.
 *
 * - Los datos viven solo en este navegador; nada sale del dispositivo.
 * - La primera vez que se lee una clave que no está en IndexedDB, se busca la copia
 *   que guardaba la v0.1 en localStorage (prefijo `robolab:`) y se migra.
 * - Si IndexedDB no existe o no abre (modo privado, navegador antiguo), se usa
 *   localStorage, y si tampoco hay, memoria: la app sigue funcionando.
 */

export const DB_NAME = 'robolab';
export const DB_VERSION = 1;
export const STORE = 'kv';
export const LEGACY_PREFIX = 'robolab:';

/** Lo mínimo de localStorage que se usa; permite inyectar un doble en pruebas. */
export interface LegacyStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type Backend = 'indexeddb' | 'localstorage' | 'memory';

export interface KeyValueStore {
  load<T>(key: string, fallback: T): Promise<T>;
  save<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
  /**
   * Guarda varias claves de una vez: o se escriben todas o ninguna.
   * En IndexedDB es una sola transacción; en los respaldos se deshace lo escrito si algo falla.
   */
  saveMany(entries: ReadonlyArray<readonly [string, unknown]>): Promise<void>;
  /** Todas las claves guardadas, ordenadas. */
  keys(): Promise<string[]>;
  /** Qué respaldo quedó activo. */
  backend(): Promise<Backend>;
}

export interface StorageOptions {
  /** `null` fuerza a no usar IndexedDB. Sin definir: el del navegador. */
  idb?: IDBFactory | null;
  /** `null` fuerza a no usar localStorage. Sin definir: el del navegador. */
  legacy?: LegacyStorage | null;
  dbName?: string;
}

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function openDb(idb: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = idb.open(name, DB_VERSION);
    r.onupgradeneeded = () => {
      if (!r.result.objectStoreNames.contains(STORE)) r.result.createObjectStore(STORE);
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.onblocked = () => reject(new Error('IndexedDB bloqueada por otra pestaña'));
  });
}

function readLegacy<T>(legacy: LegacyStorage | null, key: string): T | undefined {
  if (!legacy) return undefined;
  try {
    const raw = legacy.getItem(LEGACY_PREFIX + key);
    return raw === null ? undefined : (JSON.parse(raw) as T);
  } catch {
    return undefined;
  }
}

export function createStorage(opts: StorageOptions = {}): KeyValueStore {
  const idb = opts.idb === undefined ? defaultIdb() : opts.idb;
  const legacy = opts.legacy === undefined ? defaultLegacy() : opts.legacy;
  const name = opts.dbName ?? DB_NAME;
  const memory = new Map<string, unknown>();

  let dbPromise: Promise<IDBDatabase | null> | null = null;
  const db = () => {
    if (!dbPromise) {
      dbPromise = idb ? openDb(idb, name).catch(() => null) : Promise.resolve(null);
    }
    return dbPromise;
  };

  const objectStore = async (mode: IDBTransactionMode) => {
    const d = await db();
    return d ? d.transaction(STORE, mode).objectStore(STORE) : null;
  };

  const fallbackLoad = <T>(key: string, fallback: T): T => {
    if (memory.has(key)) return memory.get(key) as T;
    const old = readLegacy<T>(legacy, key);
    return old === undefined ? fallback : old;
  };

  return {
    async load<T>(key: string, fallback: T): Promise<T> {
      try {
        const store = await objectStore('readonly');
        if (store) {
          const v = await req(store.get(key));
          if (v !== undefined) return v as T;
          const old = readLegacy<T>(legacy, key);
          if (old === undefined) return fallback;
          // Migración desde la v0.1: se copia a IndexedDB y se borra la copia vieja.
          const w = await objectStore('readwrite');
          if (w) await req(w.put(old, key));
          try {
            legacy?.removeItem(LEGACY_PREFIX + key);
          } catch {
            /* la copia vieja queda; no afecta */
          }
          return old;
        }
      } catch {
        /* cae al respaldo */
      }
      return fallbackLoad(key, fallback);
    },

    async save<T>(key: string, value: T): Promise<void> {
      try {
        const store = await objectStore('readwrite');
        if (store) {
          await req(store.put(value, key));
          return;
        }
      } catch {
        /* cae al respaldo */
      }
      memory.set(key, value);
      try {
        legacy?.setItem(LEGACY_PREFIX + key, JSON.stringify(value));
      } catch {
        /* sin almacenamiento: queda en memoria mientras la pestaña siga abierta */
      }
    },

    async saveMany(entries: ReadonlyArray<readonly [string, unknown]>): Promise<void> {
      if (entries.length === 0) return;
      const d = await db();
      if (d) {
        // Una sola transacción: si cualquier escritura falla, IndexedDB la aborta entera.
        await new Promise<void>((resolve, reject) => {
          let tx: IDBTransaction | null = null;
          try {
            tx = d.transaction(STORE, 'readwrite');
            const st = tx.objectStore(STORE);
            for (const [k, v] of entries) st.put(v, k);
          } catch (e) {
            // Un `put` que lanza (valor no clonable) no aborta solo: hay que abortar lo ya encolado.
            try {
              tx?.abort();
            } catch {
              /* ya estaba terminada */
            }
            reject(e);
            return;
          }
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error ?? new Error('No se pudo guardar'));
          tx.onabort = () => reject(tx.error ?? new Error('Escritura cancelada'));
        });
        return;
      }
      // Respaldo: se serializa todo antes de tocar nada y se restaura si falla a mitad.
      const raws = entries.map(([k, v]) => [k, JSON.stringify(v)] as const);
      const before = entries.map(([k]) => {
        let raw: string | null = null;
        try {
          raw = legacy?.getItem(LEGACY_PREFIX + k) ?? null;
        } catch {
          raw = null;
        }
        return { k, had: memory.has(k), mem: memory.get(k), raw };
      });
      try {
        for (const [k, raw] of raws) legacy?.setItem(LEGACY_PREFIX + k, raw);
      } catch (e) {
        for (const b of before) {
          try {
            if (b.raw === null) legacy?.removeItem(LEGACY_PREFIX + b.k);
            else legacy?.setItem(LEGACY_PREFIX + b.k, b.raw);
          } catch {
            /* sin más que hacer */
          }
        }
        // Sin localStorage útil solo queda la memoria, que no falla.
        if (legacy) throw e;
      }
      for (const [k, v] of entries) memory.set(k, v);
    },

    async remove(key: string): Promise<void> {
      memory.delete(key);
      try {
        legacy?.removeItem(LEGACY_PREFIX + key);
      } catch {
        /* nada que hacer */
      }
      try {
        const store = await objectStore('readwrite');
        if (store) await req(store.delete(key));
      } catch {
        /* nada que hacer */
      }
    },

    async keys(): Promise<string[]> {
      try {
        const store = await objectStore('readonly');
        if (store) return (await req(store.getAllKeys())).map(String).sort();
      } catch {
        /* cae al respaldo */
      }
      return [...memory.keys()].sort();
    },

    async backend(): Promise<Backend> {
      if (await db()) return 'indexeddb';
      return legacy ? 'localstorage' : 'memory';
    },
  };
}

function defaultIdb(): IDBFactory | null {
  try {
    return typeof indexedDB === 'undefined' ? null : indexedDB;
  } catch {
    return null;
  }
}

function defaultLegacy(): LegacyStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Almacén único de la app. */
export const storage: KeyValueStore = createStorage();

/** Pide al navegador que no borre los datos por falta de espacio (Chrome lo concede a PWA instaladas). */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      return (await navigator.storage.persisted()) || (await navigator.storage.persist());
    }
  } catch {
    /* sin soporte */
  }
  return false;
}
