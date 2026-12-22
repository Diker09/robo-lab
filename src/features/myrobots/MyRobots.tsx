import { useState } from 'react';
import { storage } from '../../app/storage';
import type { RouteId } from '../../app/routes';
import { usePersistentState } from '../../app/usePersistentState';
import { validateParams, workspaceRadii } from '../../core/kinematics/serial2r';
import { BRAD4, pendingCount } from '../../core/robots/brad4';
import { BackupPanel } from '../backup/BackupPanel';
import { LAB_ARCH_KEY } from '../lab/Lab';
import { saveLabParams } from '../lab/labState';
import { ROBOTS_KEY, sanitizeRobots, type Saved2R } from './robots';

export { sanitizeRobots, type Saved2R } from './robots';

export function MyRobots({ go }: { go: (r: RouteId) => void }) {
  const [list, setList] = usePersistentState<Saved2R[]>(ROBOTS_KEY, [], sanitizeRobots);
  const [form, setForm] = useState({ name: '', l1: '0.4', l2: '0.3' });
  const num = (s: string) => Number(s.replace(',', '.'));
  const valid = form.name.trim() !== '' && validateParams({ l1: num(form.l1), l2: num(form.l2) });

  const persist = (next: Saved2R[]) => setList(next);
  const add = () => {
    if (!valid) return;
    persist([...list, { id: `${Date.now()}`, name: form.name.trim(), l1: num(form.l1), l2: num(form.l2) }]);
    setForm({ ...form, name: '' });
  };

  return (
    <div className="page">
      <header className="page-head">
        <h1>Mis robots</h1>
        <p className="lede">Tus diseños. BRAD-4 ya tiene modelo de referencia, el GUS Simpson; faltan sus propias medidas.</p>
      </header>

      <article className="card featured brad">
        <div className="arch-top">
          <h2>{BRAD4.name}</h2>
          <span className="badge badge-waiting-data">{pendingCount(BRAD4)} datos pendientes</span>
        </div>
        <ul className="facts">
          <li>Geometría: suelo / invertida</li>
          <li>Apoyo: base</li>
          <li>Motores: cerca de la base</li>
          <li>Espacio de trabajo: hacia arriba</li>
          <li>Brazos: {BRAD4.concept.arms}</li>
          <li>Basado en: {BRAD4.concept.basedOn}</li>
        </ul>
        <div className="scroll">
          <table className="stack">
            <thead><tr><th>Parámetro</th><th>Estado</th><th>De dónde sale</th></tr></thead>
            <tbody>
              {Object.entries(BRAD4.params).map(([k, p]) => (
                <tr key={k}>
                  <td>{p.label}</td>
                  <td>{p.value.status === 'pending' ? 'Pendiente' : `${p.value.value} ${p.value.unit}`}</td>
                  <td>{p.value.status === 'pending' ? p.value.needed : p.value.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>El laboratorio tiene el GUS Simpson, el diseño en el que se basa BRAD-4, con las medidas del original. Cuando midas tu robot, cámbialas ahí. Los resultados valen para BRAD-4 solo si conserva el mismo mecanismo.</p>
        <button className="btn" onClick={() => { void storage.save(LAB_ARCH_KEY, 'gus-simpson').finally(() => go('laboratorio')); }}>Abrir el GUS Simpson</button>
        <h3>Preguntas abiertas</h3>
        <ul>{BRAD4.openQuestions.map((q) => <li key={q}>{q}</li>)}</ul>
      </article>

      <section className="card">
        <h2>Brazos 2R guardados</h2>
        {list.length === 0 && <p className="small">Aún no hay ninguno. Se guardan solo en este navegador.</p>}
        <ul className="saved">
          {list.map((r) => {
            const ws = workspaceRadii(r);
            return (
              <li key={r.id}>
                <div><b>{r.name}</b><span className="small num"> l₁ {r.l1} m · l₂ {r.l2} m · alcance {ws.rMin.toFixed(3)}–{ws.rMax.toFixed(3)} m</span></div>
                <div className="row-actions">
                  <button className="btn small-btn" onClick={() => { void saveLabParams({ l1: r.l1, l2: r.l2 }).then(() => go('laboratorio')); }}>Abrir</button>
                  <button className="btn ghost small-btn" onClick={() => persist(list.filter((x) => x.id !== r.id))}>Borrar</button>
                </div>
              </li>
            );
          })}
        </ul>
        <form className="add-form" onSubmit={(e) => { e.preventDefault(); add(); }}>
          <label className="field"><span>Nombre</span>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Brazo de prueba" /></label>
          <label className="field"><span>l₁ (m)</span>
            <input inputMode="decimal" value={form.l1} onChange={(e) => setForm({ ...form, l1: e.target.value })} /></label>
          <label className="field"><span>l₂ (m)</span>
            <input inputMode="decimal" value={form.l2} onChange={(e) => setForm({ ...form, l2: e.target.value })} /></label>
          <button className="btn" type="submit" disabled={!valid}>Guardar</button>
        </form>
      </section>

      <BackupPanel onImported={() => { void storage.load<unknown>(ROBOTS_KEY, []).then((v) => setList(sanitizeRobots(v))); }} />
    </div>
  );
}
