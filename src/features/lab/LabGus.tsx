import { useState } from 'react';
import { rad2deg } from '../../core/math/angles';
import {
  baseRadius, centerHeight, forwardKinematics, inverseKinematics, jacobian, singularityIndex, validateParams,
  type FKGusResult, type GusParams, type JointsGus,
} from '../../core/kinematics/gusSimpson';
import { det } from '../../core/math/vec3';
import { GUS_SIMPSON } from '../../core/robots/gusSimpson';
import { f1, Meter, ModeTabs, ModelNote, Slider, type LabMode } from './controls';
import { DimensionForm, sameDims, useDims } from './dimensions';
import { modelGus } from './sceneModel';
import { View3D } from './View3D';

const mm = (m: number) => (Math.abs(m) < 5e-5 ? 0 : m * 1000).toFixed(1);
/** Medidas del formulario como diccionario simple; el tipo del motor lleva documentación de cada una. */
const DEFAULTS = { ...GUS_SIMPSON } as Record<keyof GusParams, number>;

/** Postura centrada, a medio recorrido. Existe para cualquier medida válida. */
export function homeOfGus(p: GusParams): JointsGus {
  const D = (Math.max(p.g, Math.hypot(baseRadius(p), p.h)) + p.dMax) / 2;
  return [D, D, D];
}

const names = (arms: number[]) => `${arms.length === 1 ? 'el brazo' : 'los brazos'} ${arms.map((i) => i + 1).join(', ')}`;

function fkWarning(r: FKGusResult): string {
  if (r.ok) return '';
  if (r.reason === 'below-bed') return 'Con esas longitudes la boquilla quedaría por debajo de la cama.';
  if (r.reason === 'length-limit') return `Longitud fuera de rango en ${names(r.arms)}.`;
  return 'Con esas longitudes los tres brazos no llegan a unirse en el cubo.';
}

export function LabGus() {
  const [p, setP] = useDims('gus-simpson', DEFAULTS, validateParams);
  const [mode, setMode] = useState<LabMode>('fk');
  const [saved, setQ] = useState<JointsGus>(() => homeOfGus(p));
  const [t, setT] = useState({ x: 0, y: 0, z: 0 });
  const [warn, setWarn] = useState('');

  // Las medidas guardadas llegan después del primer dibujo: si la postura no existe con ellas, se vuelve a la centrada.
  const own = forwardKinematics(p, saved);
  const q = own.ok ? saved : homeOfGus(p);
  const shown = own.ok ? own : forwardKinematics(p, q);
  if (!shown.ok) return null;
  const { pose } = shown;
  const e = pose.effector;

  const move = (i: number, v: number) => {
    const next = q.map((o, k) => (k === i ? v / 1000 : o)) as JointsGus;
    const r = forwardKinematics(p, next);
    setWarn(fkWarning(r));
    if (r.ok) setQ(next);
  };
  const solve = (nt: typeof t) => {
    setT(nt);
    const r = inverseKinematics(p, { x: nt.x / 1000, y: nt.y / 1000, z: nt.z / 1000 });
    if (r.ok) setQ(r.joints);
    setWarn(r.ok ? '' : r.reason === 'out-of-reach' ? `Fuera de alcance para ${names(r.arms)}.` : 'Ese punto queda por debajo de la cama.');
  };
  const apply = (d: typeof p) => {
    setP(d);
    setMode('fk');
    setWarn('');
    if (!forwardKinematics(d, q).ok) setQ(homeOfGus(d));
  };

  const top = centerHeight(p, p.dMax);
  const span = Math.ceil(baseRadius(p) * 1000);
  const J = jacobian(p, e);
  const target = mode === 'ik' ? { at: { x: t.x / 1000, y: t.y / 1000, z: t.z / 1000 }, ok: warn === '' } : undefined;

  return (
    <div className="lab">
      <section className="lab-canvas card">
        <View3D model={modelGus(p, pose, target)} label={`GUS Simpson con los brazos a ${q.map(mm).join(', ')} milímetros`} />
        <ModelNote>
          Visualización cinemática (solo geometría) del GUS Simpson de Nicholas Seward, el diseño en el que se basa BRAD-4. No es una
          simulación física: no incluye masas, tensión del cable, holguras ni choques entre brazos. La forma de las piezas es
          simplificada. {sameDims(p, DEFAULTS)
            ? 'Las medidas son las del GUS original, según sus archivos en ConceptFORGE; no son las de BRAD-4.'
            : 'Usa las medidas que has puesto.'}
        </ModelNote>
      </section>
      <section className="lab-panel">
        <ModeTabs mode={mode} setMode={(m) => {
          // Al pasar a IK, el objetivo arranca en la pose actual: nada salta.
          if (m === 'ik') {
            setT({ x: e.x * 1000, y: e.y * 1000, z: e.z * 1000 });
            setQ(q);
          }
          setWarn('');
          setMode(m);
        }} />
        {mode === 'fk' ? (
          <div className="card controls">
            <p className="small">Cada motor cambia la longitud de un brazo, del hombro al cubo.</p>
            {q.map((v, i) => (
              <Slider key={i} label={<>D<sub>{i + 1}</sub></>} value={v * 1000} min={p.g * 1000} max={p.dMax * 1000} step={0.5} unit="mm"
                onChange={(nv) => move(i, nv)} />
            ))}
            {warn && <p className="warn">{warn} Se muestra la última postura posible.</p>}
          </div>
        ) : (
          <div className="card controls">
            <p className="small">Fija la punta de la boquilla. z = 0 es la cama.</p>
            <Slider label="x" value={t.x} min={-span} max={span} step={1} unit="mm" onChange={(v) => solve({ ...t, x: v })} />
            <Slider label="y" value={t.y} min={-span} max={span} step={1} unit="mm" onChange={(v) => solve({ ...t, y: v })} />
            <Slider label="z" value={t.z} min={0} max={Math.ceil(top * 1000) + 20} step={1} unit="mm" onChange={(v) => solve({ ...t, z: v })} />
            {warn && <p className="warn">{warn} Se muestra la última solución válida.</p>}
          </div>
        )}
        <div className="card readout">
          <h2>Resultado del motor</h2>
          <dl>
            <dt>Boquilla x, y, z</dt><dd className="num">{mm(e.x)}, {mm(e.y)}, {mm(e.z)} mm</dd>
            <dt>D₁, D₂, D₃</dt><dd className="num">{q.map(mm).join(', ')} mm</dd>
            <dt>Apertura del codo</dt><dd className="num">{pose.arms.map((a) => f1(rad2deg(a.beta))).join('°, ')}°</dd>
            <dt>Giro del brazo</dt><dd className="num">{pose.arms.map((a) => f1(rad2deg(a.yaw))).join('°, ')}°</dd>
            <dt>det J</dt><dd className="num">{J ? det(J).toFixed(3) : 'no definido'}</dd>
          </dl>
          <Meter value={singularityIndex(p, e)} text="Brazos fuera de un mismo plano" />
          <p className="small">Altura máxima en el centro: {mm(top)} mm sobre la cama.</p>
        </div>
        <div className="card">
          <h2>Cómo funciona</h2>
          <ul>
            <li>El codo son dos medios engranajes iguales que ruedan uno sobre otro. Las dos mitades del brazo giran lo mismo: D = g + 2b·sen β.</li>
            <li>El motor pasa cable de un lado del codo al otro. La longitud D cambia en proporción a ese cable.</li>
            <li>La boquilla está donde se cruzan tres esferas, una por hombro, de radios D₁, D₂ y D₃.</li>
            <li>El cubo se mantiene vertical, pero sus tres piezas giran con su brazo. La boquilla va fija a una de ellas y gira con ella.</li>
          </ul>
        </div>
        <DimensionForm unit="mm" dims={p} defaults={DEFAULTS} validate={validateParams} onApply={apply}
          invalid="Revisa las medidas: el brazo máximo debe quedar entre g y g + 2b, y llegar desde el hombro hasta el centro de la cama."
          fields={[
            { key: 's', label: 's · entre hombros' }, { key: 'a', label: 'a · entre ejes del hombro' },
            { key: 'b', label: 'b · medio brazo' }, { key: 'g', label: 'g · entre engranajes' },
            { key: 'h', label: 'h · altura del cubo' }, { key: 'dMax', label: 'D máx · brazo extendido' },
          ]}>
          <p className="small">a es la separación entre el eje vertical y el horizontal, igual en el hombro y en el cubo. h es la altura del eje
            horizontal del cubo sobre el del hombro con la boquilla en la cama. En el original, h y D máx son aproximadas.</p>
        </DimensionForm>
      </section>
    </div>
  );
}
