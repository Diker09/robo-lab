import { useState } from 'react';
import { deg2rad, rad2deg } from '../../core/math/angles';
import { positionOf, rotationOf } from '../../core/math/homogeneous';
import { det } from '../../core/math/vec3';
import {
  closestSolution, forwardKinematics, inverseKinematics, jacobian, orientationAngles, singularityIndices, toolOrientation, validateParams,
  type Config6R, type IKSolution, type Joints6R,
} from '../../core/kinematics/serial6r';
import { EPSON_C3, EPSON_C3_INFO } from '../../core/robots/epsonC3';
import { f1, Meter, ModeTabs, ModelNote, Slider, type LabMode } from './controls';
import { DimensionForm, sameDims, useDims } from './dimensions';
import { model6R } from './sceneModel';
import { View3D } from './View3D';

const mm = (m: number) => (Math.abs(m) < 5e-7 ? 0 : m * 1000).toFixed(1);
const f3s = (v: number) => (Math.abs(v) < 5e-4 ? 0 : v).toFixed(3);

/** Solución 2 de la pose A del informe: codo arriba, sin voltear la muñeca. */
const START: number[] = [23.199, -45.99, -20.186, 0, -23.825, -23.199];

const CONFIG_TEXT = (c: Config6R) =>
  `${c.shoulder === 'front' ? 'Hombro delante' : 'Hombro detrás'} · ${c.elbow === 'up' ? 'codo arriba' : 'codo abajo'} · sin q₅ ${c.wrist === 'pos' ? '≥ 0' : '≤ 0'}`;

const sameConfig = (a: Config6R, b: Config6R) => a.shoulder === b.shoulder && a.elbow === b.elbow && a.wrist === b.wrist;

function statusText(s: IKSolution) {
  if (s.status === 'ok') return s.wristSingular ? 'Válida (muñeca singular)' : 'Válida';
  if (s.status === 'out-of-limits') return `Fuera de rango en ${s.violated.map((i) => `J${i + 1}`).join(', ')}`;
  return 'Fuera de alcance';
}

/** Medidas del manual. Los rangos de giro no se editan. */
const REAL = { d1: EPSON_C3.d1, a1: EPSON_C3.a1, a2: EPSON_C3.a2, l4: EPSON_C3.l4, l6: EPSON_C3.l6 };
const full = (d: typeof REAL) => ({ ...d, limits: EPSON_C3.limits });
const valid = (d: typeof REAL) => validateParams(full(d));
const mm0 = (m: number) => +(m * 1000).toFixed(1);

export function LabEpson() {
  const [dims, setDims] = useDims('epson-c3', REAL, valid);
  const P = full(dims);
  const real = sameDims(dims, REAL);
  const reach = Math.round((P.a1 + P.a2 + P.l4 + P.l6) * 20 + 0.5) * 50;
  const zTop = Math.ceil((P.d1 + P.a2 + P.l4 + P.l6) * 20) * 50 + 50;
  const [mode, setMode] = useState<LabMode>('fk');
  const [qd, setQd] = useState<number[]>(START);
  const [toolMm, setToolMm] = useState(0);
  const [t, setT] = useState({ x: 350, y: 150, z: 200, heading: 0, tilt: 90, roll: 0 });
  const [sols, setSols] = useState<IKSolution[] | null>(null);
  const [chosen, setChosen] = useState<Config6R | null>(null);

  const tool = toolMm / 1000;
  const q = qd.map(deg2rad) as Joints6R;
  const pose = forwardKinematics(P, q, tool);
  const R = rotationOf(pose.T);
  const sing = singularityIndices(P, q);
  const detJ = det(jacobian(P, q, tool));

  const solve = (nt: typeof t, prefer: Config6R | null, L = tool) => {
    setT(nt);
    const Rd = toolOrientation(P, deg2rad(nt.heading), deg2rad(nt.tilt), deg2rad(nt.roll));
    const all = inverseKinematics(P, Rd, { x: nt.x / 1000, y: nt.y / 1000, z: nt.z / 1000 }, L, q);
    setSols(all);
    const keep = prefer && all.find((s) => s.status === 'ok' && sameConfig(s.config, prefer));
    const pick = keep && keep.status === 'ok' ? keep : closestSolution(all, q);
    if (pick) {
      setChosen(pick.config);
      setQd(pick.joints.map(rad2deg));
    }
  };

  const anyOk = sols?.some((s) => s.status === 'ok') ?? true;
  const model = model6R(P, q, tool, mode === 'ik' ? { at: { x: t.x / 1000, y: t.y / 1000, z: t.z / 1000 }, ok: anyOk } : undefined);
  const wrist = pose.wrist;
  const shoulder = positionOf(pose.frames[1]);

  return (
    <div className="lab">
      <section className="lab-canvas card">
        <View3D model={model} label={`EPSON C3 con q1 a q6 = ${qd.map(f1).join(', ')} grados`} />
        <ModelNote>
          {real
            ? <>Visualización cinemática en 3D del {EPSON_C3_INFO.name} con sus medidas y rangos reales ({EPSON_C3_INFO.source}).</>
            : <>Visualización cinemática en 3D de un brazo 6R con medidas cambiadas: ya no es el {EPSON_C3_INFO.name} real, aunque conserva sus rangos de giro.</>}{' '}
          No es una simulación física: no incluye masas, torques ni choques del brazo con él mismo o con la mesa. Los
          eslabones se dibujan como barras entre los ejes; la base y las articulaciones son genéricas, no las carcasas reales.
        </ModelNote>
      </section>
      <section className="lab-panel">
        <ModeTabs mode={mode} setMode={(m) => {
          // Al pasar a IK, el objetivo arranca en la pose actual: nada salta.
          if (m === 'ik') {
            const ang = orientationAngles(P, R);
            solve({
              x: Math.round(pose.tip.x * 1000), y: Math.round(pose.tip.y * 1000), z: Math.round(pose.tip.z * 1000),
              heading: Math.round(rad2deg(ang.heading)), tilt: Math.round(rad2deg(ang.tilt)), roll: Math.round(rad2deg(ang.roll)),
            }, null);
          }
          setMode(m);
        }} />
        {mode === 'fk' ? (
          <div className="card controls">
            {qd.map((v, i) => (
              <Slider key={i} label={<>q<sub>{i + 1}</sub></>} value={v} min={rad2deg(P.limits[i][0])} max={rad2deg(P.limits[i][1])}
                step={0.5} unit="°" onChange={(nv) => setQd(qd.map((o, k) => (k === i ? nv : o)))} />
            ))}
            <Slider label="Herramienta L" value={toolMm} min={0} max={150} step={1} unit="mm" onChange={setToolMm} />
            <p className="small">Cada deslizador va de un extremo al otro del rango real de su eje (manual, sección 2.6.1).</p>
          </div>
        ) : (
          <div className="card controls">
            <p className="small">
              Fija dónde va la punta (x, y, z) y hacia dónde apunta la herramienta. El motor separa el problema en dos
              (desacoplo cinemático): primero lleva el centro de la muñeca con q₁, q₂, q₃ y después orienta con q₄, q₅, q₆.
            </p>
            <Slider label="x" value={t.x} min={-reach} max={reach} step={1} unit="mm" onChange={(v) => solve({ ...t, x: v }, chosen)} />
            <Slider label="y" value={t.y} min={-reach} max={reach} step={1} unit="mm" onChange={(v) => solve({ ...t, y: v }, chosen)} />
            <Slider label="z" value={t.z} min={-Math.round(reach / 3.5)} max={zTop} step={1} unit="mm" onChange={(v) => solve({ ...t, z: v }, chosen)} />
            <Slider label="Rumbo (giro sobre Z₀)" value={t.heading} min={-180} max={180} step={1} unit="°" onChange={(v) => solve({ ...t, heading: v }, chosen)} />
            <Slider label="Inclinación (90° = hacia abajo)" value={t.tilt} min={-180} max={180} step={1} unit="°" onChange={(v) => solve({ ...t, tilt: v }, chosen)} />
            <Slider label="Giro sobre el eje de la herramienta" value={t.roll} min={-180} max={180} step={1} unit="°" onChange={(v) => solve({ ...t, roll: v }, chosen)} />
            <Slider label="Herramienta L" value={toolMm} min={0} max={150} step={1} unit="mm" onChange={(v) => { setToolMm(v); solve(t, chosen, v / 1000); }} />
            {sols && (
              <div className="solutions">
                <h3>Las ocho combinaciones</h3>
                <ul className="small">
                  {sols.map((s) => {
                    const active = chosen && sameConfig(s.config, chosen) && s.status === 'ok';
                    return (
                      <li key={CONFIG_TEXT(s.config)}>
                        <span>{CONFIG_TEXT(s.config)}: <b>{statusText(s)}</b></span>
                        {s.status === 'ok' && (
                          <button className="btn small-btn" aria-pressed={!!active} onClick={() => { setChosen(s.config); setQd(s.joints.map(rad2deg)); }}>
                            {active ? 'En uso' : 'Usar'}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
                {!anyOk && <p className="warn">Ninguna combinación llega a esa pose dentro de los rangos. Se muestra la última solución válida.</p>}
                <p className="small">Al mover el objetivo se mantiene la combinación en uso; si deja de servir, se elige la que menos mueve los ejes.</p>
              </div>
            )}
          </div>
        )}
        <div className="card readout">
          <h2>Resultado del motor</h2>
          <dl>
            <dt>Punta p</dt><dd className="num">({mm(pose.tip.x)}, {mm(pose.tip.y)}, {mm(pose.tip.z)}) mm</dd>
            <dt>n (eje x₆)</dt><dd className="num">({f3s(R[0][0])}, {f3s(R[1][0])}, {f3s(R[2][0])})</dd>
            <dt>o (eje y₆)</dt><dd className="num">({f3s(R[0][1])}, {f3s(R[1][1])}, {f3s(R[2][1])})</dd>
            <dt>a (eje z₆, hacia la muñeca)</dt><dd className="num">({f3s(R[0][2])}, {f3s(R[1][2])}, {f3s(R[2][2])})</dd>
            <dt>Centro de la muñeca</dt><dd className="num">({mm(wrist.x)}, {mm(wrist.y)}, {mm(wrist.z)}) mm</dd>
            <dt>Eje de J2</dt><dd className="num">({mm(shoulder.x)}, {mm(shoulder.y)}, {mm(shoulder.z)}) mm</dd>
            <dt>q₁ … q₆</dt><dd className="num">{qd.map(f1).join('°, ')}°</dd>
            <dt>det J</dt><dd className="num">{detJ.toExponential(3)} m³</dd>
          </dl>
          <Meter value={sing.wrist} text="Muñeca |sin q₅|" />
          <Meter value={sing.elbow} text="Codo |cos q₃|" />
          <Meter value={sing.shoulder} text="Hombro: distancia de la muñeca al eje de J1 / alcance" />
          <p className="small">
            Modelo D-H: d₁ = {mm0(P.d1)} mm, a₁ = {mm0(P.a1)} mm, a₂ = {mm0(P.a2)} mm, d₄ = −{mm0(P.l4)} mm, d₆ = −({mm0(P.l6)} + L) mm;
            θ₂ = q₂ + 90°. Con q = 0 la brida queda en ({mm0(P.a1 + P.l4 + P.l6)}, 0, {mm0(P.d1 + P.a2)}) mm.
            {real && ' Datos del manual verificados en el informe de laboratorio del grupo 1380.'}
          </p>
        </div>
        <DimensionForm unit="mm" dims={dims} defaults={REAL} validate={valid} invalid="a₂ y l₄ deben ser mayores que 0; ninguna medida puede ser negativa ni pasar de 10 000 mm."
          onApply={(d) => { setDims(d); setMode('fk'); setSols(null); setChosen(null); }}
          fields={[
            { key: 'd1', label: 'd₁ · altura de J2' }, { key: 'a1', label: 'a₁ · de J1 a J2' }, { key: 'a2', label: 'a₂ · brazo' },
            { key: 'l4', label: 'l₄ · antebrazo' }, { key: 'l6', label: 'l₆ · muñeca a brida' },
          ]}>
          <p className="small">«Restablecer» vuelve a las medidas reales del EPSON C3.</p>
        </DimensionForm>
      </section>
    </div>
  );
}
