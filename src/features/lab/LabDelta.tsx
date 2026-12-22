import { useState } from 'react';
import { deg2rad, rad2deg } from '../../core/math/angles';
import { det } from '../../core/math/vec3';
import {
  ELBOWS_OUT, elbowsOf, forwardKinematics, inverseKinematics, jacobian, maxHeight, singularityIndices, validateParams,
  type ElbowsDelta, type JointsDelta,
} from '../../core/kinematics/deltaInverted';
import { f1, Meter, ModeTabs, ModelNote, Slider, type LabMode } from './controls';
import { DimensionForm, sameDims, useDims } from './dimensions';
import { modelDelta } from './sceneModel';
import { View3D } from './View3D';

/** Medidas de ejemplo: no son las de BRAD-4 ni las de un robot real. */
export const PARAMS_DELTA = { R: 0.12, r: 0.05, L: 0.15, l: 0.3 };

const mm = (m: number) => (Math.abs(m) < 5e-5 ? 0 : m * 1000).toFixed(1);
const HOME = [45, 45, 45];

export function LabDelta() {
  const [p, setP] = useDims('delta-inverted', PARAMS_DELTA, validateParams);
  const [mode, setMode] = useState<LabMode>('fk');
  const [qd, setQd] = useState<number[]>(HOME);
  const [t, setT] = useState({ x: 0, y: 0, z: 0 });
  const [elbows, setElbows] = useState<ElbowsDelta>(ELBOWS_OUT);
  const [badArms, setBadArms] = useState<number[]>([]);
  const [stuck, setStuck] = useState(false);

  const q = qd.map(deg2rad) as JointsDelta;
  const fk = forwardKinematics(p, q);
  const reach = Math.round((p.L + p.l + Math.abs(p.R - p.r)) * 1000);
  const top = maxHeight(p);

  /** Mueve los motores solo si con esos ángulos el robot se puede armar. */
  const move = (next: number[]) => {
    const ok = forwardKinematics(p, next.map(deg2rad) as JointsDelta).ok;
    setStuck(!ok);
    if (ok) setQd(next);
  };
  const solve = (nt: typeof t) => {
    setT(nt);
    const r = inverseKinematics(p, { x: nt.x / 1000, y: nt.y / 1000, z: nt.z / 1000 }, elbows);
    setBadArms(r.ok ? [] : r.reason === 'out-of-reach' ? r.arms : [0, 1, 2]);
    if (r.ok) setQd(r.joints.map(rad2deg));
  };
  /** Con medidas nuevas se vuelve a una postura que exista: la plataforma centrada, a media altura. */
  const apply = (d: typeof p) => {
    setP(d);
    setMode('fk');
    setStuck(false);
    setBadArms([]);
    setElbows(ELBOWS_OUT);
    if (!forwardKinematics(d, q).ok) setQd(homeOf(d));
  };

  // Al leer medidas guardadas, la postura inicial puede no existir con ellas.
  const shownQ = fk.ok ? q : (homeOf(p).map(deg2rad) as JointsDelta);
  const shown = fk.ok ? fk : forwardKinematics(p, shownQ);
  if (!shown.ok) return null;
  const { pose } = shown;
  const angles = shownQ.map(rad2deg);
  const e = pose.effector;
  const J = jacobian(p, shownQ, pose);
  const sing = singularityIndices(p, shownQ, pose);
  const target = mode === 'ik' ? { at: { x: t.x / 1000, y: t.y / 1000, z: t.z / 1000 }, ok: badArms.length === 0 } : undefined;

  return (
    <div className="lab">
      <section className="lab-canvas card">
        <View3D model={modelDelta(p, pose, target)} label={`Delta invertido con los motores en ${angles.map(f1).join(', ')} grados`} />
        <ModelNote>
          Visualización cinemática (solo geometría) de un Delta clásico invertido, de tres brazos rotativos a 120°, con antebrazos en
          paralelogramo. No es una simulación física: no incluye masas, pares, topes de los motores, ángulo de las rótulas ni
          choques. No es el modelo de BRAD-4, que se basa en el GUS Simpson. {sameDims(p, PARAMS_DELTA) ? 'Las medidas son de ejemplo.' : 'Usa las medidas que has puesto.'}
        </ModelNote>
      </section>
      <section className="lab-panel">
        <ModeTabs mode={mode} setMode={(m) => {
          // Al pasar a IK, el objetivo arranca en la pose actual y conserva la rama de cada codo: nada salta.
          if (m === 'ik') {
            setT({ x: e.x * 1000, y: e.y * 1000, z: e.z * 1000 });
            setElbows(elbowsOf(p, shownQ, e));
            setQd(angles);
            setBadArms([]);
          }
          setStuck(false);
          setMode(m);
        }} />
        {mode === 'fk' ? (
          <div className="card controls">
            {angles.map((v, i) => (
              <Slider key={i} label={<>θ<sub>{i + 1}</sub></>} value={v} min={-90} max={180} step={0.5} unit="°"
                onChange={(nv) => move(angles.map((o, k) => (k === i ? nv : o)))} />
            ))}
            <p className="small">0° deja el brazo horizontal hacia fuera y 90°, vertical. El rango es del deslizador, no de un motor real.</p>
            {stuck && <p className="warn">Con esos ángulos los tres antebrazos no llegan a unirse en la plataforma. Se muestra la última postura posible.</p>}
          </div>
        ) : (
          <div className="card controls">
            <p className="small">Fija el centro de la plataforma. El motor resuelve cada brazo por separado.</p>
            <Slider label="x" value={t.x} min={-reach} max={reach} step={1} unit="mm" onChange={(v) => solve({ ...t, x: v })} />
            <Slider label="y" value={t.y} min={-reach} max={reach} step={1} unit="mm" onChange={(v) => solve({ ...t, y: v })} />
            <Slider label="z" value={t.z} min={0} max={Math.ceil(top * 1000) + 20} step={1} unit="mm" onChange={(v) => solve({ ...t, z: v })} />
            {badArms.length > 0 && (
              <p className="warn">Fuera de alcance para {badArms.length === 1 ? 'el brazo' : 'los brazos'} {badArms.map((i) => i + 1).join(', ')}. Se muestra la última solución válida.</p>
            )}
          </div>
        )}
        <div className="card readout">
          <h2>Resultado del motor</h2>
          <dl>
            <dt>Plataforma x, y, z</dt><dd className="num">{mm(e.x)}, {mm(e.y)}, {mm(e.z)} mm</dd>
            <dt>θ₁, θ₂, θ₃</dt><dd className="num">{angles.map(f1).join('°, ')}°</dd>
            <dt>det J</dt><dd className="num">{J ? `${det(J).toExponential(3)} m³` : 'no definido'}</dd>
          </dl>
          <Meter value={sing.serial} text="Brazo y antebrazo sin alinear" />
          <Meter value={sing.parallel} text="Antebrazos fuera de un mismo plano" />
          <p className="small">Altura máxima en el centro: {mm(top)} mm, medida desde los ejes de los motores.</p>
        </div>
        <DimensionForm unit="mm" dims={p} defaults={PARAMS_DELTA} validate={validateParams} onApply={apply}
          invalid="Las cuatro medidas deben ser mayores que cero, y brazo más antebrazo deben cubrir la diferencia entre los dos radios."
          fields={[
            { key: 'R', label: 'R · radio de la base' }, { key: 'r', label: 'r · radio de la plataforma' },
            { key: 'L', label: 'L · brazo' }, { key: 'l', label: 'l · antebrazo' },
          ]}>
          <p className="small">R va del centro al eje de cada motor; r, del centro a la unión del antebrazo. L y l se miden entre centros de articulación.</p>
        </DimensionForm>
      </section>
    </div>
  );
}

/** Ángulos (grados) con la plataforma centrada y los codos a medio plegar. Existe para cualquier medida válida. */
export function homeOf(p: typeof PARAMS_DELTA): number[] {
  const lo = Math.sqrt(Math.max(0, (p.L - p.l) ** 2 - (p.R - p.r) ** 2));
  const r = inverseKinematics(p, { x: 0, y: 0, z: lo + (maxHeight(p) - lo) * 0.6 });
  return r.ok ? r.joints.map(rad2deg) : HOME;
}
