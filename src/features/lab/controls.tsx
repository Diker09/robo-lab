import type { ReactNode } from 'react';

export const f3 = (v: number) => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3);
export const f1 = (v: number) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1);

export function Slider({ label, value, min, max, step, unit, onChange, format = f1 }: {
  label: ReactNode; value: number; min: number; max: number; step: number; unit: string;
  onChange: (v: number) => void; format?: (v: number) => string;
}) {
  return (
    <label className="slider">
      <span><span>{label}</span> <b className="num">{format(value)} {unit}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
    </label>
  );
}

export type LabMode = 'fk' | 'ik';

export function ModeTabs({ mode, setMode }: { mode: LabMode; setMode: (m: LabMode) => void }) {
  return (
    <div className="seg" role="tablist" aria-label="Modo">
      <button role="tab" aria-selected={mode === 'fk'} onClick={() => setMode('fk')}>Cinemática directa</button>
      <button role="tab" aria-selected={mode === 'ik'} onClick={() => setMode('ik')}>Cinemática inversa</button>
    </div>
  );
}

export function Meter({ value, text }: { value: number; text: string }) {
  const low = value < 0.08;
  return (
    <div className="meter" aria-label="Distancia a la singularidad">
      <div className="meter-bar"><div style={{ width: `${value * 100}%` }} className={low ? 'low' : ''} /></div>
      <span className="small">{text} = {value.toFixed(3)}{low ? ' · cerca de una singularidad' : ''}</span>
    </div>
  );
}

/** Aviso obligatorio de cada vista: qué modela y qué no. */
export function ModelNote({ children }: { children: ReactNode }) {
  return <p className="note">{children}</p>;
}
