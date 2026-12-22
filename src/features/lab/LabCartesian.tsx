import { useState } from 'react';
import { forwardKinematics, inverseKinematics, validateParams, workspaceBox, type CartesianParams } from '../../core/kinematics/cartesian';
import { f3, ModeTabs, ModelNote, Slider, type LabMode } from './controls';
import { DimensionForm, useDims } from './dimensions';
import { modelCartesian } from './sceneModel';
import { View3D } from './View3D';

/** Dimensiones de ejemplo (no corresponden a una máquina real). */
export const PARAMS_CART = { x: 0.5, y: 0.4, z: 0.3 };
/** La caja de trabajo queda centrada en X e Y y empieza a 5 cm del suelo. */
const full = (s: typeof PARAMS_CART): CartesianParams => ({ origin: { x: -s.x / 2, y: -s.y / 2, z: 0.05 }, stroke: s });
const valid = (s: typeof PARAMS_CART) => validateParams(full(s));

export function LabCartesian() {
  const [dims, setDims] = useDims('cartesian', PARAMS_CART, valid);
  const p = full(dims);
  const box = workspaceBox(p);
  const [mode, setMode] = useState<LabMode>('fk');
  const [qs, setQ] = useState({ d1: 0.25, d2: 0.2, d3: 0.1 });
  // Una carrera más corta recorta el desplazamiento.
  const q = { d1: Math.min(qs.d1, dims.x), d2: Math.min(qs.d2, dims.y), d3: Math.min(qs.d3, dims.z) };
  const [t, setT] = useState({ x: 0, y: 0, z: 0.15 });
  const [bad, setBad] = useState<string[]>([]);

  const e = forwardKinematics(p, q).effector;

  const solve = (nt: typeof t) => {
    setT(nt);
    const r = inverseKinematics(p, nt);
    if (r.ok) {
      setQ(r.joints);
      setBad([]);
    } else setBad(r.reason === 'out-of-reach' ? r.axes : ['parámetros']);
  };

  const model = modelCartesian(p, q, mode === 'ik' ? { at: t, ok: bad.length === 0 } : undefined);
  const m = 0.05;

  return (
    <div className="lab">
      <section className="lab-canvas card">
        <View3D model={model} label={`Robot cartesiano con la punta en x ${f3(e.x)}, y ${f3(e.y)}, z ${f3(e.z)} metros`} />
        <ModelNote>
          Visualización cinemática (solo geometría). No es una simulación física: no incluye masas, fuerzas, flexión del
          pórtico ni colisiones. El pórtico se dibuja solo como referencia. Carreras: {p.stroke.x} × {p.stroke.y} × {p.stroke.z} m.
        </ModelNote>
      </section>
      <section className="lab-panel">
        <ModeTabs mode={mode} setMode={(m) => {
          if (m === 'ik') { setT(e); setBad([]); }
          setMode(m);
        }} />
        {mode === 'fk' ? (
          <div className="card controls">
            <Slider label={<>d<sub>1</sub> (eje X)</>} value={q.d1} min={0} max={p.stroke.x} step={0.002} unit="m" format={f3} onChange={(v) => setQ({ ...q, d1: v })} />
            <Slider label={<>d<sub>2</sub> (eje Y)</>} value={q.d2} min={0} max={p.stroke.y} step={0.002} unit="m" format={f3} onChange={(v) => setQ({ ...q, d2: v })} />
            <Slider label={<>d<sub>3</sub> (eje Z)</>} value={q.d3} min={0} max={p.stroke.z} step={0.002} unit="m" format={f3} onChange={(v) => setQ({ ...q, d3: v })} />
          </div>
        ) : (
          <div className="card controls">
            <p className="small">Fija la posición de la punta. El motor resta el origen: d = p − origen.</p>
            <Slider label="x" value={t.x} min={box.min.x - m} max={box.max.x + m} step={0.002} unit="m" format={f3} onChange={(v) => solve({ ...t, x: v })} />
            <Slider label="y" value={t.y} min={box.min.y - m} max={box.max.y + m} step={0.002} unit="m" format={f3} onChange={(v) => solve({ ...t, y: v })} />
            <Slider label="z" value={t.z} min={box.min.z - m} max={box.max.z + m} step={0.002} unit="m" format={f3} onChange={(v) => solve({ ...t, z: v })} />
            {bad.length > 0 && <p className="warn">Fuera de la carrera en el eje {bad.join(', ')}. Se muestra la última solución válida.</p>}
          </div>
        )}
        <div className="card readout">
          <h2>Resultado del motor</h2>
          <dl>
            <dt>Punta x, y, z</dt><dd className="num">{f3(e.x)}, {f3(e.y)}, {f3(e.z)} m</dd>
            <dt>d₁, d₂, d₃</dt><dd className="num">{f3(q.d1)}, {f3(q.d2)}, {f3(q.d3)} m</dd>
            <dt>Jacobiano</dt><dd className="num">I₃ (det = 1)</dd>
          </dl>
          <p className="small">El jacobiano es la identidad en todo el espacio de trabajo: no hay singularidades, y cada
            eje mueve la punta solo en su dirección.</p>
        </div>
        <DimensionForm unit="m" dims={dims} defaults={PARAMS_CART} validate={valid} invalid="Cada carrera debe ser mayor que 0 y de hasta 10 m."
          onApply={(d) => { setDims(d); setMode('fk'); setBad([]); }}
          fields={[{ key: 'x', label: 'Carrera X' }, { key: 'y', label: 'Carrera Y' }, { key: 'z', label: 'Carrera Z' }]} />
      </section>
    </div>
  );
}
