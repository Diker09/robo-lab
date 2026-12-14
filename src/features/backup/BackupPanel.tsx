import { useRef, useState } from 'react';
import { storage, type KeyValueStore } from '../../app/storage';
import { LAB_PARAMS_KEY } from '../lab/labState';
import { ROBOTS_KEY } from '../myrobots/robots';
import {
  applyBackup, backupFileName, createBackup, MAX_FILE_BYTES, parseBackup, PROGRESS_KEY, serializeBackup,
  type Backup, type ImportMode,
} from './backup';

type Status = { kind: 'ok' | 'error'; text: string } | null;

/** Descarga un archivo. Funciona en Chrome de Android (va a Descargas) y de escritorio. */
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Android tarda en empezar la descarga: se libera la URL después.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

function describe(b: Backup): string {
  const d = b.data;
  const parts: string[] = [];
  if (d[ROBOTS_KEY]) parts.push(`${d[ROBOTS_KEY]!.length} robot(s) 2R`);
  if (d[LAB_PARAMS_KEY]) parts.push(`longitudes del laboratorio (l₁ ${d[LAB_PARAMS_KEY]!.l1} m, l₂ ${d[LAB_PARAMS_KEY]!.l2} m)`);
  if (d[PROGRESS_KEY]) parts.push(`progreso (${d[PROGRESS_KEY]!.lessonsRead.length} lecciones, ${d[PROGRESS_KEY]!.exercisesSolved.length} retos)`);
  return parts.join(' · ');
}

export function BackupPanel({ onImported, store = storage }: { onImported: () => void; store?: KeyValueStore }) {
  const [status, setStatus] = useState<Status>(null);
  const [pending, setPending] = useState<{ backup: Backup; warnings: string[]; file: string } | null>(null);
  const [mode, setMode] = useState<ImportMode>('merge');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const exportNow = async () => {
    setBusy(true);
    try {
      const now = new Date();
      const b = await createBackup(store, now);
      const name = backupFileName(now);
      download(name, serializeBackup(b));
      setStatus({ kind: 'ok', text: `Exportado: ${name} (${describe(b) || 'sin datos guardados'}).` });
    } catch {
      setStatus({ kind: 'error', text: 'No se pudo exportar.' });
    } finally {
      setBusy(false);
    }
  };

  const pick = async (file: File | undefined) => {
    setPending(null);
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      setStatus({ kind: 'error', text: 'El archivo es demasiado grande para ser un respaldo de ROBO LAB.' });
      return;
    }
    let text: string;
    try {
      text = await file.text();
    } catch {
      setStatus({ kind: 'error', text: 'No se pudo leer el archivo.' });
      return;
    }
    const r = parseBackup(text);
    if (!r.ok) {
      setStatus({ kind: 'error', text: `${r.error} No se cambió nada.` });
      return;
    }
    setStatus(null);
    setPending({ backup: r.backup, warnings: r.warnings, file: file.name });
  };

  const confirm = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      const s = await applyBackup(store, pending.backup.data, mode);
      const bits = [`${s.robotsAdded} robot(s) agregados`];
      if (s.robotsSkipped) bits.push(`${s.robotsSkipped} ya estaban`);
      if (s.labChanged) bits.push('longitudes del laboratorio actualizadas');
      if (s.progressChanged) bits.push('progreso actualizado');
      setStatus({ kind: 'ok', text: `Importado: ${bits.join(' · ')}.` });
      setPending(null);
      onImported();
    } catch {
      setStatus({ kind: 'error', text: 'No se pudo guardar. Tus datos quedaron como estaban.' });
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };

  const cancel = () => {
    setPending(null);
    if (input.current) input.current.value = '';
  };

  return (
    <section className="card">
      <h2>Respaldo</h2>
      <p className="small">
        Exporta tus robots, las longitudes del laboratorio y tu progreso a un archivo <code>.json</code> para
        guardarlo o pasarlo a otro dispositivo. Importar valida el archivo antes de escribir nada.
      </p>
      <div className="row-actions wrap">
        <button className="btn" type="button" onClick={() => void exportNow()} disabled={busy}>Exportar</button>
        <label className={`btn ghost${busy ? ' disabled' : ''}`}>
          Importar…
          {/* Sin `accept`: en Android un .json descargado a veces llega como octet-stream y quedaría bloqueado. */}
          <input ref={input} className="visually-hidden" type="file" disabled={busy}
            onChange={(e) => void pick(e.target.files?.[0])} />
        </label>
      </div>

      {pending && (
        <div className="import-preview" role="group" aria-label="Confirmar importación">
          <p><b>{pending.file}</b>{pending.backup.exportedAt && <span className="small"> · exportado {pending.backup.exportedAt.slice(0, 10)}</span>}</p>
          <p className="small">Contiene: {describe(pending.backup)}.</p>
          {pending.warnings.map((w) => <p key={w} className="warn">{w}</p>)}
          <fieldset className="modes">
            <legend className="small">¿Cómo importar?</legend>
            <label><input type="radio" name="mode" checked={mode === 'merge'} onChange={() => setMode('merge')} />
              {' '}Combinar: agrega lo nuevo y conserva lo que ya tienes</label>
            <label><input type="radio" name="mode" checked={mode === 'replace'} onChange={() => setMode('replace')} />
              {' '}Reemplazar lo que trae el archivo</label>
          </fieldset>
          <div className="row-actions">
            <button className="btn" type="button" onClick={() => void confirm()} disabled={busy}>Importar</button>
            <button className="btn ghost" type="button" onClick={cancel} disabled={busy}>Cancelar</button>
          </div>
        </div>
      )}

      {status && <p className={status.kind === 'ok' ? 'note' : 'warn'} role="status">{status.text}</p>}
    </section>
  );
}
