import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { createStorage, type KeyValueStore } from '../../app/storage';
import {
  applyBackup, BACKUP_FORMAT, BACKUP_VERSION, backupFileName, createBackup, MAX_FILE_BYTES, parseBackup,
  planImport, serializeBackup, type BackupData,
} from './backup';

const A = { id: 'a', name: 'Brazo A', l1: 0.4, l2: 0.3 };
const B = { id: 'b', name: 'Brazo B', l1: 0.5, l2: 0.25 };
const fresh = () => createStorage({ idb: new IDBFactory(), legacy: null });
const file = (data: unknown, extra: Record<string, unknown> = {}) =>
  JSON.stringify({ format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: '2026-12-14T00:00:00.000Z', app: '0.2.1', data, ...extra });
let n = 0;
const ids = () => `nuevo-${++n}`;

async function snapshot(s: KeyValueStore) {
  const out: Record<string, unknown> = {};
  for (const k of await s.keys()) out[k] = await s.load(k, null);
  return out;
}

describe('exportar', () => {
  it('produce un archivo versionado con lo guardado', async () => {
    const s = fresh();
    await s.save('robots.2r', [A]);
    await s.save('lab.params', { l1: 0.5, l2: 0.2 });
    await s.save('progress', { lessonsRead: ['fk-2r'], exercisesSolved: [] });
    await s.save('otra.cosa', 1);
    const b = await createBackup(s, new Date('2026-12-14T10:00:00Z'));
    expect(b).toEqual({
      format: 'robolab-backup', version: 1, exportedAt: '2026-12-14T10:00:00.000Z', app: '0.2.1',
      data: { 'robots.2r': [A], 'lab.params': { l1: 0.5, l2: 0.2 }, progress: { lessonsRead: ['fk-2r'], exercisesSolved: [] } },
    });
  });

  it('omite las claves que no existen y no exporta robots inválidos', async () => {
    const s = fresh();
    await s.save('robots.2r', [A, { id: 'x', name: 'malo', l1: -1, l2: 1 }]);
    const b = await createBackup(s);
    expect(b.data).toEqual({ 'robots.2r': [A] });
  });

  it('ida y vuelta: exportar e importar en otro dispositivo deja los mismos datos', async () => {
    const s = fresh();
    await s.save('robots.2r', [A, B]);
    await s.save('lab.params', { l1: 0.7, l2: 0.1 });
    await s.save('progress', { lessonsRead: ['a'], exercisesSolved: ['e1'] });
    const text = serializeBackup(await createBackup(s));
    const r = parseBackup(text);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.warnings).toEqual([]);
    const other = fresh();
    await applyBackup(other, r.backup.data, 'merge', ids);
    expect(await snapshot(other)).toEqual(await snapshot(s));
  });

  it('nombre de archivo con la fecha', () => {
    expect(backupFileName(new Date(2026, 0, 5))).toBe('robolab-respaldo-2026-01-05.json');
  });
});

describe('validar al importar', () => {
  it.each([
    ['texto que no es JSON', '{no', 'no es JSON'],
    ['JSON de otra cosa', '{"hola":1}', 'no es un respaldo'],
    ['un arreglo', '[]', 'no es un respaldo'],
    ['sin versión', JSON.stringify({ format: BACKUP_FORMAT, data: {} }), 'versión de formato válida'],
    ['versión no entera', file({}, { version: 1.5 }), 'versión de formato válida'],
    ['versión futura', file({ 'robots.2r': [A] }, { version: 99 }), 'más nueva'],
    ['sin datos', file(null), 'no tiene datos'],
    ['datos vacíos', file({}), 'no contiene datos'],
    ['robots que no son lista', file({ 'robots.2r': { a: 1 } }), 'dañada'],
  ])('rechaza %s', (_n, text, msg) => {
    const r = parseBackup(text);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toContain(msg);
  });

  it('rechaza archivos demasiado grandes sin intentar leerlos', () => {
    const r = parseBackup(' '.repeat(MAX_FILE_BYTES + 1));
    expect(r.ok).toBe(false);
  });

  it('acepta la marca BOM que agregan algunos editores', () => {
    expect(parseBackup('﻿' + file({ 'robots.2r': [A] })).ok).toBe(true);
  });

  it('descarta robots inválidos con aviso y conserva los buenos', () => {
    const r = parseBackup(file({
      'robots.2r': [A, { ...B, l1: 0 }, { ...B, l2: 'x' }, { ...B, name: '  ' }, { ...B, id: 'a' }, null, { ...B, l1: Infinity }, B],
    }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.backup.data['robots.2r']).toEqual([A, B]);
    expect(r.warnings[0]).toContain('6 robot(s)');
  });

  it('ignora con aviso longitudes, progreso dañado y claves desconocidas', () => {
    const r = parseBackup(file({ 'robots.2r': [A], 'lab.params': { l1: -2, l2: 1 }, progress: { lessonsRead: 'x' }, futuro: 1 }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.backup.data).toEqual({ 'robots.2r': [A] });
    expect(r.warnings).toHaveLength(3);
    expect(r.warnings[2]).toContain('futuro');
  });

  it('no acepta números escritos como texto en las longitudes', () => {
    const r = parseBackup(file({ 'lab.params': { l1: '0.4', l2: '0.3' } }));
    expect(r.ok).toBe(false);
  });
});

describe('aplicar la importación', () => {
  const current = { robots: [A], lab: { l1: 0.4, l2: 0.3 }, progress: { lessonsRead: ['x'], exercisesSolved: [] } };

  it('combinar: agrega lo nuevo, salta duplicados, conserva el laboratorio y une el progreso', () => {
    const data: BackupData = {
      'robots.2r': [{ ...A }, B],
      'lab.params': { l1: 0.9, l2: 0.9 },
      progress: { lessonsRead: ['x', 'y'], exercisesSolved: ['e'] },
    };
    const { writes, summary } = planImport(current, data, 'merge', ids);
    expect(Object.fromEntries(writes)).toEqual({
      'robots.2r': [A, B],
      progress: { lessonsRead: ['x', 'y'], exercisesSolved: ['e'] },
    });
    expect(summary).toEqual({ robotsAdded: 1, robotsSkipped: 1, robotsTotal: 2, labChanged: false, progressChanged: true });
  });

  it('combinar: un id repetido con otro contenido no pisa al existente', () => {
    const other = { ...B, id: 'a' };
    const { writes } = planImport(current, { 'robots.2r': [other] }, 'merge', () => 'id-nuevo');
    expect(writes[0][1]).toEqual([A, { ...B, id: 'id-nuevo' }]);
  });

  it('combinar: usa las longitudes del archivo si no había ninguna', () => {
    const { writes, summary } = planImport({ ...current, lab: null }, { 'lab.params': { l1: 0.9, l2: 0.1 } }, 'merge', ids);
    expect(writes).toEqual([['lab.params', { l1: 0.9, l2: 0.1 }]]);
    expect(summary.labChanged).toBe(true);
  });

  it('reemplazar: sustituye solo las claves que trae el archivo', async () => {
    const s = fresh();
    await s.save('robots.2r', [A]);
    await s.save('progress', { lessonsRead: ['x'], exercisesSolved: [] });
    const summary = await applyBackup(s, { 'robots.2r': [B] }, 'replace', ids);
    expect(await s.load('robots.2r', null)).toEqual([B]);
    expect(await s.load('progress', null)).toEqual({ lessonsRead: ['x'], exercisesSolved: [] });
    expect(summary.robotsTotal).toBe(1);
  });

  it('un archivo rechazado no cambia nada', async () => {
    const s = fresh();
    await s.save('robots.2r', [A]);
    const before = await snapshot(s);
    const r = parseBackup(file({ 'robots.2r': 'roto' }));
    expect(r.ok).toBe(false);
    expect(await snapshot(s)).toEqual(before);
  });

  it('si la escritura falla, los datos existentes quedan intactos', async () => {
    const s = fresh();
    await s.save('robots.2r', [A]);
    await s.save('progress', { lessonsRead: ['x'], exercisesSolved: [] });
    const before = await snapshot(s);
    // Un valor que IndexedDB no puede clonar hace abortar la transacción entera.
    const poisoned = { 'robots.2r': [B], progress: { lessonsRead: [() => 0], exercisesSolved: [] } } as unknown as BackupData;
    await expect(applyBackup(s, poisoned, 'replace', ids)).rejects.toBeTruthy();
    expect(await snapshot(s)).toEqual(before);
  });
});
