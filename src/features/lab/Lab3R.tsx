import { useState } from 'react';
import { deg2rad, rad2deg } from '../../core/math/angles';
import {
  forwardKinematics, inverseKinematics, jacobianDeterminant, singularityIndex, validateParams, workspaceRadii,
  type Branch3R,
} from '../../core/kinematics/serial3r';
import { f1, f3, Meter, ModeTabs, ModelNote, Slider, type LabMode } from './controls';
import { DimensionForm, useDims } from './dimensions';
import { model3R } from './sceneModel';
import { View3D } from './View3D';

/** Dimensiones de ejemplo (no corresponden a un robot real). */
export const PARAMS_3R = { l1: 0.4, l2: 0.3, l3: 0.15 };

export function Lab3R() {
  const [p, setP] = useDims('serial-3r', PARAMS_3R, validateParams);
  const [mode, setMode] = useState<LabMode>('fk');
  const [q, setQ] = useState({ q1: 30, q2: 50, q3: -40 });
  const [branch, setBranch] = useState<Branch3R>('sin-q2-pos');
  const [t, setT] = useState({ x: 0.45, y: 0.3, phi: 0 });
  const [reach, setReach] = useState(true);

  const joints = { q1: deg2rad(q.q1), q2: deg2rad(q.q2), q3: deg2rad(q.q3) };
  const pose = forwardKinematics(p, joints);
  const ws = workspaceRadii(p);

  const solve = (nt: typeof t, b: Branch3R) => {
    setT(nt);
    const r = inverseKinematics(p, { x: nt.x, y: nt.y, phi: deg2rad(nt.phi) }, b);
    setReach(r.ok);
    if (r.ok) setQ({ q1: rad2deg(r.joints.q1), q2: rad2deg(r.joints.q2), q3: rad2deg(r.joints.q3) });
  };

  const model = model3R(p, joints, mode === 'ik' ? { x: t.x, y: t.y, ok: reach } : undefined);
  const R = ws.rMax;

  return (
    <div className="lab">
      <section className="lab-canvas card">
        <View3D model={model} label={`Brazo 3R con q1 ${f1(q.q1)}, q2 ${f1(q.q2)} y q3 ${f1(q.q3)} grados`} />
        <ModelNote>
          Visualización cinemática en 3D de un brazo plano (z = 0). No es una simulación física: no incluye masas,
          torques, fricción, límites articulares ni colisiones. Medidas: l₁ = {p.l1} m, l₂ = {p.l2} m, l₃ = {p.l3} m.
        </ModelNote>
      </section>
      <section className="lab-panel">
        <ModeTabs mode={mode} setMode={(m) => {
          // Al pasar a IK, el objetivo arranca en la pose actual: nada salta.
          if (m === 'ik') { setT({ x: pose.effector.x, y: pose.effector.y, phi: rad2deg(pose.phi) }); setReach(true); }
          setMode(m);
        }} />
        {mode === 'fk' ? (
          <div className="card controls">
            {(['q1', 'q2', 'q3'] as const).map((k, i) => (
              <Slider key={k} label={<>q<sub>{i + 1}</sub></>} value={q[k]} min={-180} max={180} step={0.5} unit="°"
                onChange={(v) => setQ({ ...q, [k]: v })} />
            ))}
          </div>
        ) : (
          <div className="card controls">
            <p className="small">Fija la pose del efector: posición (x, y) y orientación φ. El motor calcula q₁, q₂, q₃.</p>
            <Slider label="x" value={t.x} min={-R} max={R} step={0.005} unit="m" format={f3} onChange={(v) => solve({ ...t, x: v }, branch)} />
            <Slider label="y" value={t.y} min={-R} max={R} step={0.005} unit="m" format={f3} onChange={(v) => solve({ ...t, y: v }, branch)} />
            <Slider label="φ" value={t.phi} min={-180} max={180} step={1} unit="°" onChange={(v) => solve({ ...t, phi: v }, branch)} />
            <div className="seg small-seg" aria-label="Rama de la solución">
              {(['sin-q2-pos', 'sin-q2-neg'] as const).map((b) => (
                <button key={b} aria-pressed={branch === b} onClick={() => { setBranch(b); solve(t, b); }}>
                  {b === 'sin-q2-pos' ? 'Rama sin q₂ ≥ 0' : 'Rama sin q₂ ≤ 0'}
                </button>
              ))}
            </div>
            {!reach && (
              <p className="warn">La pose ({f3(t.x)}, {f3(t.y)}, {f1(t.phi)}°) no es alcanzable: la muñeca, a l₃ del efector
                en la dirección φ, queda fuera del anillo de los dos primeros eslabones. Se muestra la última solución válida.</p>
            )}
          </div>
        )}
        <div className="card readout">
          <h2>Resultado del motor</h2>
          <dl>
            <dt>Efector x</dt><dd className="num">{f3(pose.effector.x)} m</dd>
            <dt>Efector y</dt><dd className="num">{f3(pose.effector.y)} m</dd>
            <dt>φ = q₁ + q₂ + q₃</dt><dd className="num">{f1(rad2deg(pose.phi))}°</dd>
            <dt>q₁, q₂, q₃</dt><dd className="num">{f1(q.q1)}°, {f1(q.q2)}°, {f1(q.q3)}°</dd>
            <dt>det J</dt><dd className="num">{jacobianDeterminant(p, joints).toFixed(4)} m²</dd>
          </dl>
          <Meter value={singularityIndex(joints)} text="|sin q₂|" />
          <p className="small">Alcance de la punta: {f3(ws.rMin)} m a {f3(ws.rMax)} m. Para (x, y) sin fijar φ hay
            infinitas soluciones: el brazo es redundante en posición.</p>
        </div>
        <DimensionForm unit="m" dims={p} defaults={PARAMS_3R} validate={validateParams} invalid="Cada eslabón debe medir más de 0 y hasta 10 m."
          onApply={(d) => { setP(d); setMode('fk'); }}
          fields={[{ key: 'l1', label: 'l₁' }, { key: 'l2', label: 'l₂' }, { key: 'l3', label: 'l₃' }]} />
      </section>
    </div>
  );
}
