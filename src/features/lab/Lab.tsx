import { usePersistentState } from '../../app/usePersistentState';
import { Lab2R } from './Lab2R';
import { Lab3R } from './Lab3R';
import { LabCartesian } from './LabCartesian';
import { LabDelta } from './LabDelta';
import { LabEpson } from './LabEpson';
import { LabGus } from './LabGus';
import { LabScara } from './LabScara';

export const LAB_ARCHES = [
  { id: 'serial-2r', label: '2R planar', lede: 'Mueve las articulaciones o toca un punto (vista 2D) para que el motor calcule la cinemática inversa.' },
  { id: 'gus-simpson', label: 'GUS Simpson', lede: 'El delta invertido de Nicholas Seward, base de BRAD-4: tres brazos con codo de engranajes sostienen la boquilla desde la base.' },
  { id: 'delta-inverted', label: 'Delta invertido clásico', lede: 'Tres brazos con paralelogramos mueven desde el suelo una plataforma que no gira. BRAD-4 es distinto: se basa en el GUS Simpson.' },
  { id: 'serial-3r', label: '3R planar', lede: 'Tres eslabones en un plano: posición y orientación del efector, con dos ramas de solución.' },
  { id: 'scara', label: 'SCARA', lede: 'Dos giros horizontales, un eje vertical y el giro de la herramienta.' },
  { id: 'cartesian', label: 'Cartesiano', lede: 'Tres ejes lineales ortogonales: la cinemática más simple, para comparar.' },
  { id: 'epson-c3', label: 'Epson C3 (6R)', lede: 'Brazo industrial real de seis ejes: modelo de Denavit-Hartenberg, muñeca esférica y las ocho soluciones de la inversa.' },
] as const;

export type LabArch = (typeof LAB_ARCHES)[number]['id'];
export const LAB_ARCH_KEY = 'lab.arch';

export function sanitizeLabArch(v: unknown): LabArch {
  return LAB_ARCHES.some((a) => a.id === v) ? (v as LabArch) : 'serial-2r';
}

export function Lab({ initial }: { initial?: LabArch } = {}) {
  const [arch, setArch] = usePersistentState<LabArch>(LAB_ARCH_KEY, initial ?? 'serial-2r', sanitizeLabArch);
  const info = LAB_ARCHES.find((a) => a.id === arch)!;
  return (
    <div className="page">
      <header className="page-head">
        <h1>Laboratorio · {info.label}</h1>
        <p className="lede">{info.lede}</p>
      </header>
      <div className="chips scroll" role="tablist" aria-label="Arquitectura">
        {LAB_ARCHES.map((a) => (
          <button key={a.id} role="tab" aria-selected={arch === a.id} onClick={() => setArch(a.id)}>{a.label}</button>
        ))}
      </div>
      {arch === 'serial-2r' && <Lab2R />}
      {arch === 'gus-simpson' && <LabGus />}
      {arch === 'delta-inverted' && <LabDelta />}
      {arch === 'serial-3r' && <Lab3R />}
      {arch === 'scara' && <LabScara />}
      {arch === 'cartesian' && <LabCartesian />}
      {arch === 'epson-c3' && <LabEpson />}
    </div>
  );
}
