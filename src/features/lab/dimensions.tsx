/** Medidas editables de cada robot del laboratorio: se guardan en el navegador, una clave por robot. */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { usePersistentState } from '../../app/usePersistentState';

export type Dims<K extends string> = Record<K, number>;
export interface DimField<K extends string> { key: K; label: ReactNode }

/** Ninguna medida pasa de 10 m: más allá suele ser una unidad equivocada. */
export const MAX_DIM = 10;
export const dimsKey = (id: string) => `lab.dims.${id}`;

export function dimsOk<K extends string>(d: Dims<K>, validate: (d: Dims<K>) => boolean): boolean {
  return (Object.values(d) as number[]).every((v) => Number.isFinite(v) && v >= 0 && v <= MAX_DIM) && validate(d);
}

export function sanitizeDims<K extends string>(raw: unknown, defaults: Dims<K>, validate: (d: Dims<K>) => boolean): Dims<K> {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const keys = Object.keys(defaults) as K[];
  if (!keys.every((k) => typeof r[k] === 'number')) return defaults;
  const d = Object.fromEntries(keys.map((k) => [k, r[k]])) as Dims<K>;
  return dimsOk(d, validate) ? d : defaults;
}

export const sameDims = <K extends string>(a: Dims<K>, b: Dims<K>) => (Object.keys(b) as K[]).every((k) => a[k] === b[k]);

export function useDims<K extends string>(id: string, defaults: Dims<K>, validate: (d: Dims<K>) => boolean) {
  const [dims, setDims] = usePersistentState<Dims<K>>(dimsKey(id), defaults, (v) => sanitizeDims(v, defaults, validate));
  return [dims, setDims] as const;
}

const parse = (s: string) => (s.trim() === '' ? NaN : Number(s.replace(',', '.')));

export function DimensionForm<K extends string>({ fields, dims, defaults, validate, unit, onApply, invalid, children }: {
  fields: DimField<K>[]; dims: Dims<K>; defaults: Dims<K>; validate: (d: Dims<K>) => boolean; unit: 'm' | 'mm';
  onApply: (d: Dims<K>) => void; invalid: string; children?: ReactNode;
}) {
  const k = unit === 'mm' ? 1000 : 1;
  const text = (d: Dims<K>) => Object.fromEntries(fields.map((f) => [f.key, String(+(d[f.key] * k).toFixed(6))])) as Record<K, string>;
  const [draft, setDraft] = useState(() => text(dims));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setDraft(text(dims)), [dims]);
  const next = useMemo(
    () => Object.fromEntries(fields.map((f) => [f.key, parse(draft[f.key]) / k])) as Dims<K>,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draft],
  );
  const ok = dimsOk(next, validate);
  return (
    <form className="card controls" onSubmit={(e) => { e.preventDefault(); if (ok) onApply(next); }}>
      <h2>Medidas</h2>
      <div className="row2">
        {fields.map((f) => (
          <label key={f.key} className="field"><span>{f.label} ({unit})</span>
            <input inputMode="decimal" value={draft[f.key]} onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })} /></label>
        ))}
      </div>
      {!ok && <p className="warn">{invalid}</p>}
      <div className="actions">
        <button className="btn" type="submit" disabled={!ok}>Aplicar</button>
        <button className="btn ghost" type="button" disabled={sameDims(dims, defaults)} onClick={() => onApply(defaults)}>Restablecer</button>
      </div>
      {children}
    </form>
  );
}
