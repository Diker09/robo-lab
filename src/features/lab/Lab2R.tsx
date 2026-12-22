import { useEffect, useMemo, useState } from 'react';
import { usePersistentState } from '../../app/usePersistentState';
import { deg2rad, rad2deg } from '../../core/math/angles';
import type { Vec2 } from '../../core/math/vec2';
import {
  forwardKinematics, inverseKinematics, jacobianDeterminant, singularityIndex, validateParams, workspaceRadii,
  type IKBranch, type Serial2RParams,
} from '../../core/kinematics/serial2r';
import { ArmView } from '../../ui/ArmView';
import { DEFAULT_PARAMS, LAB_PARAMS_KEY, sanitizeLabParams } from './labState';
import { model2R } from './sceneModel';
import { View3D } from './View3D';

type Mode = 'fk' | 'ik';
const f3 = (v: number) => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3);
const f1 = (v: number) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1);

export function Lab2R() {
  const [params, setParams] = usePersistentState<Serial2RParams>(LAB_PARAMS_KEY, DEFAULT_PARAMS, sanitizeLabParams);
  const [draft, setDraft] = useState({ l1: String(params.l1), l2: String(params.l2) });
  useEffect(() => setDraft({ l1: String(params.l1), l2: String(params.l2) }), [params]);
  const [mode, setMode] = useState<Mode>('fk');
  const [q1, setQ1] = useState(35);
  const [q2, setQ2] = useState(55);
  const [branch, setBranch] = useState<IKBranch>('elbow-down');
  const [target, setTarget] = useState<Vec2 | null>(null);
  const [reach, setReach] = useState(true);
  const [view, setView] = useState<'2d' | '3d'>('2d');

  const joints = { q1: deg2rad(q1), q2: deg2rad(q2) };
  const pose = forwardKinematics(params, joints);
  const det = jacobianDeterminant(params, joints);
  const sing = singularityIndex(joints);
  const ws = workspaceRadii(params);

  const solve = (t: Vec2, b: IKBranch) => {
    setTarget(t);
    const r = inverseKinematics(params, t, b);
    setReach(r.ok);
    if (r.ok) {
      setQ1(rad2deg(r.joints.q1));
      setQ2(rad2deg(r.joints.q2));
    }
  };

  const applyLengths = () => {
    const p = { l1: Number(draft.l1.replace(',', '.')), l2: Number(draft.l2.replace(',', '.')) };
    if (!validateParams(p)) return;
    setParams(p);
    setTarget(null);
  };

  const lengthsValid = useMemo(() => validateParams({
    l1: Number(draft.l1.replace(',', '.')), l2: Number(draft.l2.replace(',', '.')),
  }), [draft]);

  return (
    <div className="lab">
      <section className="lab-canvas card">
        <div className="seg small-seg view-toggle" aria-label="Vista">
          <button aria-pressed={view === '2d'} onClick={() => setView('2d')}>Vista 2D</button>
          <button aria-pressed={view === '3d'} onClick={() => setView('3d')}>Vista 3D</button>
        </div>
        {view === '2d' ? (
          <ArmView params={params} joints={joints} target={mode === 'ik' ? target : null} targetReachable={reach} showAngles
            onPick={mode === 'ik' ? (p) => solve(p, branch) : undefined}
            label={`Brazo 2R con q1 ${f1(q1)} grados y q2 ${f1(q2)} grados`} />
        ) : (
          <View3D model={model2R(params, joints, mode === 'ik' && target ? { ...target, ok: reach } : undefined)}
            label={`Brazo 2R en 3D con q1 ${f1(q1)} grados y q2 ${f1(q2)} grados`} />
        )}
        <p className="note">
          Visualización cinemática (solo geometría). No es una simulación física: no incluye masas, torques, fricción,
          límites articulares ni colisiones. Las vistas 2D y 3D dibujan los mismos puntos que calcula el motor.
        </p>
      </section>

      <section className="lab-panel">
        <div className="seg" role="tablist" aria-label="Modo">
          <button role="tab" aria-selected={mode === 'fk'} onClick={() => setMode('fk')}>Cinemática directa</button>
          <button role="tab" aria-selected={mode === 'ik'} onClick={() => setMode('ik')}>Cinemática inversa</button>
        </div>

        {mode === 'fk' ? (
          <div className="card controls">
            <label className="slider">
              <span>q₁ <b className="num">{f1(q1)}°</b></span>
              <input type="range" min={-180} max={180} step={0.5} value={q1} onChange={(e) => setQ1(+e.target.value)} />
            </label>
            <label className="slider">
              <span>q₂ <b className="num">{f1(q2)}°</b></span>
              <input type="range" min={-180} max={180} step={0.5} value={q2} onChange={(e) => setQ2(+e.target.value)} />
            </label>
          </div>
        ) : (
          <div className="card controls">
            <p className="small">Toca o arrastra sobre el lienzo 2D para fijar el objetivo.</p>
            <div className="seg small-seg" aria-label="Rama de la solución">
              {(['elbow-down', 'elbow-up'] as const).map((b) => (
                <button key={b} aria-pressed={branch === b}
                  onClick={() => { setBranch(b); if (target) solve(target, b); }}>
                  {b === 'elbow-down' ? 'Codo abajo (sin q₂ ≥ 0)' : 'Codo arriba (sin q₂ ≤ 0)'}
                </button>
              ))}
            </div>
            {target && !reach && (
              <p className="warn">El punto ({f3(target.x)}, {f3(target.y)}) m está fuera del alcance. Debe cumplirse
                {' '}{f3(ws.rMin)} ≤ r ≤ {f3(ws.rMax)} m.</p>
            )}
          </div>
        )}

        <div className="card readout">
          <h2>Resultado del motor</h2>
          <dl>
            <dt>Efector x</dt><dd className="num">{f3(pose.effector.x)} m</dd>
            <dt>Efector y</dt><dd className="num">{f3(pose.effector.y)} m</dd>
            <dt>q₁</dt><dd className="num">{f1(q1)}°</dd>
            <dt>q₂</dt><dd className="num">{f1(q2)}°</dd>
            <dt>det J</dt><dd className="num">{det.toFixed(4)} m²</dd>
          </dl>
          <div className="meter" aria-label="Distancia a la singularidad">
            <div className="meter-bar"><div style={{ width: `${sing * 100}%` }} className={sing < 0.08 ? 'low' : ''} /></div>
            <span className="small">|sin q₂| = {sing.toFixed(3)}{sing < 0.08 ? ' · cerca de una singularidad' : ''}</span>
          </div>
        </div>

        <form className="card controls" onSubmit={(e) => { e.preventDefault(); applyLengths(); }}>
          <h2>Longitudes</h2>
          <div className="row2">
            <label className="field"><span>l₁ (m)</span>
              <input inputMode="decimal" value={draft.l1} onChange={(e) => setDraft({ ...draft, l1: e.target.value })} /></label>
            <label className="field"><span>l₂ (m)</span>
              <input inputMode="decimal" value={draft.l2} onChange={(e) => setDraft({ ...draft, l2: e.target.value })} /></label>
          </div>
          <button className="btn" type="submit" disabled={!lengthsValid}>Aplicar</button>
          <p className="small">Alcance: {f3(ws.rMin)} m a {f3(ws.rMax)} m del origen.</p>
        </form>
      </section>
    </div>
  );
}
