import { useState } from 'react';
import type { RouteId } from '../../app/routes';
import { storage } from '../../app/storage';
import { ARCHITECTURES, type ArchitectureFamily } from '../../core/architectures/registry';
import { LAB_ARCH_KEY, sanitizeLabArch } from '../lab/Lab';
import { ArchThumb } from '../figures/ArchThumb';
import { StatusBadge } from '../../ui/Badge';

const FAMILIES: { id: ArchitectureFamily | 'all'; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'serial', label: 'Seriales' },
  { id: 'parallel', label: 'Paralelas' },
  { id: 'cartesian', label: 'Cartesianas' },
  { id: 'mobile', label: 'Móviles' },
  { id: 'custom', label: 'Personalizadas' },
];

export function Explorer({ go }: { go: (r: RouteId) => void }) {
  const [fam, setFam] = useState<ArchitectureFamily | 'all'>('all');
  const list = ARCHITECTURES.filter((a) => fam === 'all' || a.family === fam);
  return (
    <div className="page">
      <header className="page-head">
        <h1>Explorador de arquitecturas</h1>
        <p className="lede">Cada arquitectura tiene su propio modelo matemático. Ninguna reutiliza el algoritmo de otra.</p>
      </header>
      <div className="chips scroll" role="tablist" aria-label="Familia">
        {FAMILIES.map((f) => (
          <button key={f.id} role="tab" aria-selected={fam === f.id} onClick={() => setFam(f.id)}>{f.label}</button>
        ))}
      </div>
      <div className="arch-grid">
        {list.map((a) => (
          <article key={a.id} className={`card arch ${a.id === 'delta-inverted' ? 'featured' : ''}`}>
            <ArchThumb id={a.id} name={a.name} />
            <div className="arch-top">
              <h2>{a.name}</h2>
              <StatusBadge status={a.status} />
            </div>
            <p>{a.summary}</p>
            <dl className="mini">
              <dt>GDL</dt><dd>{a.dof ?? 'Según diseño'}</dd>
              <dt>Modelo</dt><dd>{a.model}</dd>
              <dt>Versión</dt><dd>{a.status === 'available' ? `Desde ${a.plannedVersion}` : `Prevista ${a.plannedVersion}`}</dd>
            </dl>
            {a.status === 'available' && (
              <button className="btn" onClick={() => { void storage.save(LAB_ARCH_KEY, sanitizeLabArch(a.id)).finally(() => go('laboratorio')); }}>
                Abrir en el laboratorio
              </button>
            )}
            {a.id === 'delta-inverted' && <button className="btn ghost" onClick={() => go('mis-robots')}>Ver datos pendientes</button>}
          </article>
        ))}
      </div>
    </div>
  );
}
