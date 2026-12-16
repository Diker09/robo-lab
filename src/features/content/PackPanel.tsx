import { useRef, useState } from 'react';
import { countItems, MAX_PACK_BYTES, parsePack, removePack, upsertPack, type ContentPack } from './pack';

type Status = { kind: 'ok' | 'error'; text: string } | null;

function describe(p: ContentPack): string {
  const n = countItems(p);
  return `${p.courses.length} curso(s) · ${n.lessons} lecciones · ${n.exercises} ejercicios`;
}

/**
 * Importar y quitar paquetes privados. Lo importado queda solo en este navegador
 * (no se sube a ningún sitio y no entra en los respaldos).
 */
export function PackPanel({ imported, setImported }: {
  imported: ContentPack[];
  setImported: (next: ContentPack[] | ((prev: ContentPack[]) => ContentPack[])) => void;
}) {
  const [status, setStatus] = useState<Status>(null);
  const [pending, setPending] = useState<{ pack: ContentPack; file: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const pick = async (file: File | undefined) => {
    setPending(null);
    setStatus(null);
    if (!file) return;
    if (file.size > MAX_PACK_BYTES) {
      setStatus({ kind: 'error', text: 'El archivo es demasiado grande (máximo 4 MB).' });
      return;
    }
    const r = parsePack(await file.text());
    if (!r.ok) setStatus({ kind: 'error', text: r.error });
    else if (r.pack.id === 'robolab') setStatus({ kind: 'error', text: 'Ese id está reservado para los cursos de la app.' });
    else setPending({ pack: r.pack, file: file.name });
  };

  const confirm = () => {
    if (!pending) return;
    try {
      const replacing = imported.some((p) => p.id === pending.pack.id);
      setImported((prev) => upsertPack(prev, pending.pack));
      setStatus({ kind: 'ok', text: `${replacing ? 'Actualizado' : 'Importado'}: ${pending.pack.title} (${describe(pending.pack)}).` });
    } catch (e) {
      setStatus({ kind: 'error', text: e instanceof Error ? e.message : 'No se pudo importar.' });
    }
    setPending(null);
    if (input.current) input.current.value = '';
  };

  return (
    <section className="card">
      <h2>Contenido privado</h2>
      <p className="small">
        Importa un paquete de lecciones y ejercicios (archivo .json con formato <code>robolab-contenido</code>). Se guarda
        solo en este dispositivo: no se publica ni entra en los respaldos.
      </p>
      <div className="row-actions wrap">
        <label className="btn">
          Importar paquete…
          {/* Sin `accept`: en Android un .json descargado a veces llega como octet-stream. */}
          <input ref={input} className="visually-hidden" type="file" onChange={(e) => void pick(e.target.files?.[0])} />
        </label>
      </div>
      {pending && (
        <div className="import-preview" role="group" aria-label="Confirmar importación">
          <p><b>{pending.pack.title}</b>{pending.pack.source ? ` · ${pending.pack.source}` : ''}</p>
          <p className="small">{pending.file} · {describe(pending.pack)}
            {imported.some((p) => p.id === pending.pack.id) && ' · sustituye al paquete con el mismo id'}</p>
          <div className="row-actions">
            <button className="btn" type="button" onClick={confirm}>Guardar en este dispositivo</button>
            <button className="btn ghost" type="button" onClick={() => { setPending(null); if (input.current) input.current.value = ''; }}>Cancelar</button>
          </div>
        </div>
      )}
      {status && <p className={status.kind === 'ok' ? 'note' : 'warn'} role="status">{status.text}</p>}
      {imported.length > 0 && (
        <ul className="pack-list">
          {imported.map((p) => (
            <li key={p.id}>
              <div><b>{p.title}</b><span className="small"> · {describe(p)}</span></div>
              {confirmDelete === p.id ? (
                <span className="row-actions">
                  <button className="btn small-btn" onClick={() => { setImported((prev) => removePack(prev, p.id)); setConfirmDelete(null); }}>Quitar</button>
                  <button className="btn ghost small-btn" onClick={() => setConfirmDelete(null)}>No</button>
                </span>
              ) : (
                <button className="btn ghost small-btn" onClick={() => setConfirmDelete(p.id)}>Quitar…</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
