import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { createStorage, LEGACY_PREFIX, type LegacyStorage } from './storage';

/** Doble de localStorage en memoria. */
function memoryLegacy(init: Record<string, string> = {}): LegacyStorage & { data: Map<string, string> } {
  const data = new Map(Object.entries(init));
  return {
    data,
    getItem: (k) => (data.has(k) ? data.get(k)! : null),
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('almacén local con IndexedDB', () => {
  it('devuelve el valor por defecto si la clave no existe', async () => {
    const s = createStorage({ idb: new IDBFactory(), legacy: null });
    expect(await s.load('nada', 42)).toBe(42);
    expect(await s.backend()).toBe('indexeddb');
  });

  it('guarda y lee objetos sin perder la estructura', async () => {
    const s = createStorage({ idb: new IDBFactory(), legacy: null });
    const value = { lessonsRead: ['fk-2r'], exercisesSolved: [], n: 0.25 };
    await s.save('progress', value);
    expect(await s.load('progress', null)).toEqual(value);
  });

  it('los datos sobreviven a cerrar y volver a abrir la app', async () => {
    const idb = new IDBFactory();
    await createStorage({ idb, legacy: null }).save('robots.2r', [{ id: '1', name: 'A', l1: 0.4, l2: 0.3 }]);
    const reopened = createStorage({ idb, legacy: null });
    expect(await reopened.load('robots.2r', [])).toEqual([{ id: '1', name: 'A', l1: 0.4, l2: 0.3 }]);
  });

  it('sobrescribe, borra y lista claves', async () => {
    const s = createStorage({ idb: new IDBFactory(), legacy: null });
    await s.save('b', 1);
    await s.save('a', 1);
    await s.save('a', 2);
    expect(await s.load('a', 0)).toBe(2);
    expect(await s.keys()).toEqual(['a', 'b']);
    await s.remove('a');
    expect(await s.load('a', 0)).toBe(0);
    expect(await s.keys()).toEqual(['b']);
  });

  it('migra lo que la v0.1 guardó en localStorage y borra la copia vieja', async () => {
    const idb = new IDBFactory();
    const legacy = memoryLegacy({ [LEGACY_PREFIX + 'lab.params']: JSON.stringify({ l1: 0.5, l2: 0.2 }) });
    const s = createStorage({ idb, legacy });
    expect(await s.load('lab.params', null)).toEqual({ l1: 0.5, l2: 0.2 });
    expect(legacy.data.size).toBe(0);
    // Ya vive en IndexedDB: otra instancia sin localStorage lo encuentra.
    expect(await createStorage({ idb, legacy: null }).load('lab.params', null)).toEqual({ l1: 0.5, l2: 0.2 });
  });

  it('IndexedDB gana sobre una copia vieja en localStorage', async () => {
    const idb = new IDBFactory();
    const legacy = memoryLegacy({ [LEGACY_PREFIX + 'x']: '"viejo"' });
    const s = createStorage({ idb, legacy });
    await s.save('x', 'nuevo');
    expect(await s.load('x', '')).toBe('nuevo');
  });

  it('ignora una copia vieja corrupta', async () => {
    const legacy = memoryLegacy({ [LEGACY_PREFIX + 'x']: '{no es json' });
    const s = createStorage({ idb: new IDBFactory(), legacy });
    expect(await s.load('x', 'defecto')).toBe('defecto');
  });
});

describe('respaldo sin IndexedDB', () => {
  it('usa localStorage con el prefijo de la v0.1', async () => {
    const legacy = memoryLegacy();
    const s = createStorage({ idb: null, legacy });
    expect(await s.backend()).toBe('localstorage');
    await s.save('progress', { lessonsRead: ['a'] });
    expect(legacy.data.get(LEGACY_PREFIX + 'progress')).toBe('{"lessonsRead":["a"]}');
    expect(await createStorage({ idb: null, legacy }).load('progress', null)).toEqual({ lessonsRead: ['a'] });
  });

  it('si IndexedDB no abre, cae a localStorage', async () => {
    const broken = { open: () => { throw new Error('bloqueado'); } } as unknown as IDBFactory;
    const legacy = memoryLegacy();
    const s = createStorage({ idb: broken, legacy });
    await s.save('k', 7);
    expect(await s.load('k', 0)).toBe(7);
    expect(await s.backend()).toBe('localstorage');
  });

  it('sin ningún almacenamiento sigue funcionando en memoria', async () => {
    const s = createStorage({ idb: null, legacy: null });
    expect(await s.backend()).toBe('memory');
    await s.save('k', 'v');
    expect(await s.load('k', '')).toBe('v');
  });
});

describe('guardar varias claves de una vez', () => {
  it('IndexedDB: escribe todas en una transacción', async () => {
    const s = createStorage({ idb: new IDBFactory(), legacy: null });
    await s.saveMany([['a', 1], ['b', { x: 2 }]]);
    expect(await s.load('a', 0)).toBe(1);
    expect(await s.load('b', null)).toEqual({ x: 2 });
  });

  it('IndexedDB: si una falla, no se escribe ninguna', async () => {
    const s = createStorage({ idb: new IDBFactory(), legacy: null });
    await s.save('a', 'viejo');
    await expect(s.saveMany([['a', 'nuevo'], ['b', () => 0]])).rejects.toBeTruthy();
    expect(await s.load('a', '')).toBe('viejo');
    expect(await s.keys()).toEqual(['a']);
  });

  it('localStorage: si se llena a mitad, restaura lo anterior', async () => {
    const legacy = memoryLegacy({ [LEGACY_PREFIX + 'a']: '"viejo"' });
    let writes = 0;
    const full: LegacyStorage = {
      ...legacy,
      setItem: (k, v) => {
        if (++writes === 2) throw new Error('QuotaExceededError');
        legacy.setItem(k, v);
      },
    };
    const s = createStorage({ idb: null, legacy: full });
    await expect(s.saveMany([['a', 'nuevo'], ['b', 1]])).rejects.toThrow('Quota');
    expect(legacy.data.get(LEGACY_PREFIX + 'a')).toBe('"viejo"');
    expect(legacy.data.has(LEGACY_PREFIX + 'b')).toBe(false);
    expect(await s.load('a', '')).toBe('viejo');
  });
});
