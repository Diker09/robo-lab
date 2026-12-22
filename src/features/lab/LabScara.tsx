import { useState } from 'react';
import { deg2rad, rad2deg } from '../../core/math/angles';
import {
  forwardKinematics, inverseKinematics, jacobianDeterminant, singularityIndex, validateParams, workspace,
  type ScaraBranch,
} from '../../core/kinematics/scara';
import { f1, f3, Meter, ModeTabs, ModelNote, Slider, type LabMode } from './controls';
import { DimensionForm, useDims } from './dimensions';
import { modelScara } from './sceneModel';
import { View3D } from './View3D';

/** Dimensiones de ejemplo (no corresponden a un robot real). */
export const PARAMS_SCARA = { l1: 0.4, l2: 0.3, h: 0.5, dMax: 0.2 };
const full = (d: typeof PARAMS_SCARA) => ({ ...d, dMin: 0 });
const valid = (d: typeof PARAMS_SCARA) => validateParams(full(d));

const REASON = {
  'out-of-reach': 'el punto (x, y) está fuera del anillo que alcanzan los brazos',
  'out-of-stroke': 'la altura z pide una carrera d₃ fuera de sus límites',
  'invalid-params': 'los parámetros no son válidos',
} as const;

export function LabScara() {
  const [dims, setDims] = useDims('scara', PARAMS_SCARA, valid);
  const p = full(dims);
  const ws = workspace(p);
  const [mode, setMode] = useState<LabMode>('fk');
  const [qs, setQ] = useState({ q1: 20, q2: 60, d3: 0.1, q4: 0 });
  // Una carrera más corta recorta d₃.
  const q = { ...qs, d3: Math.min(qs.d3, p.dMax) };
  const [branch, setBranch] = useState<ScaraBranch>('right');
  const [t, setT] = useState({ x: 0.45, y: 0.25, z: 0.4, psi: 0 });
  const [fail, setFail] = useState<keyof typeof REASON | null>(null);

  const joints = { q1: deg2rad(q.q1), q2: deg2rad(q.q2), d3: q.d3, q4: deg2rad(q.q4) };
  const pose = forwardKinematics(p, joints);

  const solve = (nt: typeof t, b: ScaraBranch) => {
    setT(nt);
    const r = inverseKinematics(p, { ...nt, psi: deg2rad(nt.psi) }, b);
    setFail(r.ok ? null : r.reason);
    if (r.ok) setQ({ q1: rad2deg(r.joints.q1), q2: rad2deg(r.joints.q2), d3: r.joints.d3, q4: rad2deg(r.joints.q4) });
  };

  const model = modelScara(p, joints, mode === 'ik' ? { at: { x: t.x, y: t.y, z: t.z }, ok: !fail } : undefined);
  const R = ws.rMax;

  return (
    <div className="lab">
      <section className="lab-canvas card">
        <View3D model={model} label={`SCARA con q1 ${f1(q.q1)} grados, q2 ${f1(q.q2)} grados, d3 ${f3(q.d3)} metros`} />
        <ModelNote>
          Visualización cinemática (solo geometría). No es una simulación física: no incluye masas, torques, fricción,
          límites de los giros ni colisiones. Medidas: l₁ = {p.l1} m, l₂ = {p.l2} m, altura de los brazos
          h = {p.h} m, carrera d₃ de {p.dMin} a {p.dMax} m.
        </ModelNote>
      </section>
      <section className="lab-panel">
        <ModeTabs mode={mode} setMode={(m) => {
          if (m === 'ik') { setT({ ...pose.effector, psi: rad2deg(pose.psi) }); setFail(null); }
          setMode(m);
        }} />
        {mode === 'fk' ? (
          <div className="card controls">
            <Slider label={<>q<sub>1</sub></>} value={q.q1} min={-180} max={180} step={0.5} unit="°" onChange={(v) => setQ({ ...q, q1: v })} />
            <Slider label={<>q<sub>2</sub></>} value={q.q2} min={-180} max={180} step={0.5} unit="°" onChange={(v) => setQ({ ...q, q2: v })} />
            <Slider label={<>d<sub>3</sub> (baja)</>} value={q.d3} min={p.dMin} max={p.dMax} step={0.002} unit="m" format={f3} onChange={(v) => setQ({ ...q, d3: v })} />
            <Slider label={<>q<sub>4</sub></>} value={q.q4} min={-180} max={180} step={0.5} unit="°" onChange={(v) => setQ({ ...q, q4: v })} />
          </div>
        ) : (
          <div className="card controls">
            <p className="small">Fija la posición de la herramienta y su giro ψ. El motor calcula q₁, q₂, d₃ y q₄.</p>
            <Slider label="x" value={t.x} min={-R} max={R} step={0.005} unit="m" format={f3} onChange={(v) => solve({ ...t, x: v }, branch)} />
            <Slider label="y" value={t.y} min={-R} max={R} step={0.005} unit="m" format={f3} onChange={(v) => solve({ ...t, y: v }, branch)} />
            <Slider label="z" value={t.z} min={ws.zMin - 0.05} max={ws.zMax + 0.05} step={0.002} unit="m" format={f3} onChange={(v) => solve({ ...t, z: v }, branch)} />
            <Slider label="ψ" value={t.psi} min={-180} max={180} step={1} unit="°" onChange={(v) => solve({ ...t, psi: v }, branch)} />
            <div className="seg small-seg" aria-label="Rama de la solución">
              {(['right', 'left'] as const).map((b) => (
                <button key={b} aria-pressed={branch === b} onClick={() => { setBranch(b); solve(t, b); }}>
                  {b === 'right' ? 'Codo a la derecha (sin q₂ ≥ 0)' : 'Codo a la izquierda (sin q₂ ≤ 0)'}
                </button>
              ))}
            </div>
            {fail && <p className="warn">Sin solución: {REASON[fail]}. Se muestra la última solución válida.</p>}
          </div>
        )}
        <div className="card readout">
          <h2>Resultado del motor</h2>
          <dl>
            <dt>Herramienta x, y</dt><dd className="num">{f3(pose.effector.x)}, {f3(pose.effector.y)} m</dd>
            <dt>Herramienta z = h − d₃</dt><dd className="num">{f3(pose.effector.z)} m</dd>
            <dt>ψ = q₁ + q₂ + q₄</dt><dd className="num">{f1(rad2deg(pose.psi))}°</dd>
            <dt>det J</dt><dd className="num">{jacobianDeterminant(p, joints).toFixed(4)} m²</dd>
          </dl>
          <Meter value={singularityIndex(joints)} text="|sin q₂|" />
          <p className="small">Espacio de trabajo: cilindro hueco, r de {f3(ws.rMin)} a {f3(ws.rMax)} m y z de {f3(ws.zMin)} a {f3(ws.zMax)} m.</p>
        </div>
        <DimensionForm unit="m" dims={dims} defaults={PARAMS_SCARA} validate={valid} invalid="Cada medida debe ser mayor que 0 y de hasta 10 m."
          onApply={(d) => { setDims(d); setMode('fk'); setFail(null); }}
          fields={[{ key: 'l1', label: 'l₁' }, { key: 'l2', label: 'l₂' }, { key: 'h', label: 'h · altura' }, { key: 'dMax', label: 'Carrera de d₃' }]} />
      </section>
    </div>
  );
}
