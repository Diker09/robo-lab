/**
 * Figura de cada ejercicio propio. Muestran los datos del enunciado y marcan con «?» lo que se pide; no escriben
 * el resultado. Las posturas salen de los motores y los datos, de las mismas constantes que las respuestas.
 */
import type { ReactNode } from 'react';
import { EXERCISE_2R } from '../../core/assessment/exercises2r';
import { closedLoop, stepResponse } from '../../core/control/pd';
import { forwardKinematics as fk2, inverseKinematics as ik2, jacobian, workspaceRadii } from '../../core/kinematics/serial2r';
import { inverseKinematics as ik6, toolOrientation, wristCenter, type Joints6R } from '../../core/kinematics/serial6r';
import { deg2rad, rad2deg } from '../../core/math/angles';
import { column, fromRotationPosition, identity4, mul3, rotX, rotZ, transformPoint, type Mat4 } from '../../core/math/homogeneous';
import type { Vec2 } from '../../core/math/vec2';
import type { Vec3 } from '../../core/math/vec3';
import { EPSON_C3 as E } from '../../core/robots/epsonC3';
import { cubicAt, quinticAt, quinticPeakVelocity } from '../../core/trajectory/polynomial';
import { EX } from '../content/exerciseData';
import { model6R } from '../lab/sceneModel';
import { Arc, Arrow, C, Dim, Dot, Fig, Ground, iso, isoX, Label, Line, Link, mid, Path, Pivot, shift, type Project, type Px } from './draw';

const v = (x: number, y: number, z = 0): Vec3 => ({ x, y, z });
const O = v(0, 0);
const range = (k: number, a: number, b: number) => Array.from({ length: k + 1 }, (_, i) => a + ((b - a) * i) / k);
const mm = (m: number) => Math.round(m * 1000);

// ---------------------------------------------------------------- brazo 2R

interface Arm { l1: number; l2: number }

function arm2R(p: Project, a: Arm, q1: number, q2: number, opt: { ghost?: boolean; t1?: string; t2?: string; lengths?: boolean } = {}) {
  const f = fk2(a, { q1: deg2rad(q1), q2: deg2rad(q2) });
  const [o, e, t] = [p(f.base), p(f.elbow), p(f.effector)];
  const out = q1 + q2;
  const ext = shift(e, 70 * Math.cos(deg2rad(q1)), -70 * Math.sin(deg2rad(q1)));
  // Las cotas van al lado de fuera del codo.
  const s = q2 >= 0 ? -1 : 1;
  return (
    <g>
      {!opt.ghost && <>
        <Line a={o} b={shift(o, 120, 0)} dash />
        <Line a={e} b={ext} dash />
      </>}
      <Link a={o} b={e} ghost={opt.ghost} />
      <Link a={e} b={t} color={C.accent} w={11} ghost={opt.ghost} />
      {!opt.ghost && <>
        <Ground at={shift(o, 0, 14)} />
        <Pivot at={o} />
        <Pivot at={e} r={8} />
        <Dot at={t} />
        {opt.lengths !== false && <>
          <Dim a={o} b={e} off={-26 * s} text={`l₁ = ${a.l1} m`} />
          <Label at={shift(mid(e, t), 14 * s, 0)} anchor={s < 0 ? 'end' : 'start'}>{`l₂ = ${a.l2} m`}</Label>
        </>}
        {opt.t1 && <Arc c={o} r={58} from={0} to={q1} text={opt.t1} />}
        {opt.t2 && <Arc c={e} r={42} from={q1} to={out} text={opt.t2} />}
      </>}
    </g>
  );
}

const tipOf = (a: Arm, q1: number, q2: number): Vec2 => fk2(a, { q1: deg2rad(q1), q2: deg2rad(q2) }).effector;
const P2 = EXERCISE_2R.params;
const A2 = EX.arm2r;
const ARM_BOX = [-0.17, -0.09, 0.71, 0.6] as const;
const JTITLE = `Brazo 2R con l₁ = ${A2.l1} m, l₂ = ${A2.l2} m, q₁ = ${A2.q1}° y q₂ = ${A2.q2}°`;

function fk1() {
  const { q1, q2 } = EXERCISE_2R;
  return (
    <Fig box={ARM_BOX} title={`Brazo 2R con q₁ = ${q1}° y q₂ = ${q2}°. Se pide la posición del efector.`}>
      {(p) => <>
        {arm2R(p, P2, q1, q2, { t1: `q₁ = ${q1}°`, t2: `q₂ = ${q2}°` })}
        <Label at={shift(p(tipOf(P2, q1, q2)), 0, -24)} color={C.ask} bold>(x, y) = ?</Label>
      </>}
    </Fig>
  );
}

function ws1() {
  const { rMin, rMax } = workspaceRadii(P2);
  const k = 1.12 * rMax;
  return (
    <Fig box={[-1.45 * k, -k, 1.45 * k, k]} title="Anillo que alcanza el brazo 2R. Se piden el radio interior y el exterior.">
      {(p) => {
        const c = p(O);
        const R = p(v(rMax, 0))[0] - c[0];
        const r = p(v(rMin, 0))[0] - c[0];
        const at = (rr: number, d: number): Px => shift(c, rr * Math.cos(deg2rad(d)), -rr * Math.sin(deg2rad(d)));
        return <>
          <circle cx={c[0]} cy={c[1]} r={(R + r) / 2} fill="none" stroke={C.link} strokeOpacity={0.14} strokeWidth={R - r} />
          <circle cx={c[0]} cy={c[1]} r={R} fill="none" stroke={C.link} strokeWidth={1.5} />
          <circle cx={c[0]} cy={c[1]} r={r} fill="none" stroke={C.link} strokeWidth={1.5} />
          {arm2R(p, P2, 100, 65, { lengths: false })}
          <Label at={shift(mid(c, p(fk2(P2, { q1: deg2rad(100), q2: 0 }).elbow)), 16, -6)} anchor="start">{`l₁ = ${P2.l1} m`}</Label>
          <Label at={shift(p(tipOf(P2, 100, 65)), 0, 26)}>{`l₂ = ${P2.l2} m`}</Label>
          <Arrow a={c} b={at(R, -32)} color={C.ask} />
          <Label at={shift(at(R * 0.62, -32), 10, -12)} color={C.ask} bold anchor="start">r máx = ?</Label>
          <Arrow a={c} b={at(r, -125)} color={C.ask} />
          <Label at={shift(at(r, -125), -4, 20)} color={C.ask} bold>r mín = ?</Label>
        </>;
      }}
    </Fig>
  );
}

function ik1() {
  const t = EXERCISE_2R.target;
  const s = (b: 'elbow-down' | 'elbow-up') => {
    const r = ik2(P2, t, b);
    return r.ok ? { q1: rad2deg(r.joints.q1), q2: rad2deg(r.joints.q2) } : { q1: 0, q2: 0 };
  };
  const d = s('elbow-down');
  const u = s('elbow-up');
  return (
    <Fig box={[-0.14, -0.24, 0.76, 0.44]} title={`Las dos posturas del brazo 2R que llegan a (${t.x}, ${t.y}) m. Se piden los ángulos de la de codo abajo.`}>
      {(p) => {
        const T = p(t);
        const ground = p({ x: t.x, y: 0 });
        const e = p(fk2(P2, { q1: deg2rad(d.q1), q2: 0 }).elbow);
        const up = p(fk2(P2, { q1: deg2rad(u.q1), q2: 0 }).elbow);
        return <>
          <Line a={T} b={ground} dash color={C.ok} />
          {arm2R(p, P2, u.q1, u.q2, { ghost: true })}
          {arm2R(p, P2, d.q1, d.q2, { lengths: false })}
          <Label at={shift(up, 0, -18)} color={C.muted}>codo arriba (otra solución)</Label>
          <Label at={shift(e, 6, 26)}>codo abajo</Label>
          <Label at={shift(p(O), 44, -16)} color={C.ask} bold anchor="start">q₁ = ?</Label>
          <Arc c={e} r={44} from={d.q1} to={d.q1 + d.q2} color={C.ask} text="q₂ = ?" />
          <Dot at={T} color={C.ok} />
          <Label at={shift(T, 12, -16)} color={C.ok} anchor="start">{`(${t.x}, ${t.y}) m`}</Label>
        </>;
      }}
    </Fig>
  );
}

function dh2() {
  const tip = tipOf(A2, A2.q1, A2.q2);
  const phi = A2.q1 + A2.q2;
  return (
    <Fig box={ARM_BOX} title={`${JTITLE}. Se piden la posición y el ángulo del sistema 2.`}>
      {(p) => {
        const t = p(tip);
        const o = p(O);
        const dir = (d: number, l: number) => shift(t, l * Math.cos(deg2rad(d)), -l * Math.sin(deg2rad(d)));
        return <>
          {arm2R(p, A2, A2.q1, A2.q2, { t1: `q₁ = ${A2.q1}°`, t2: `q₂ = ${A2.q2}°` })}
          <Arrow a={o} b={shift(o, 160, 0)} color={C.x} /><Label at={shift(o, 178, 0)} color={C.x}>x₀</Label>
          <Arrow a={o} b={shift(o, 0, -100)} color={C.y} /><Label at={shift(o, 0, -114)} color={C.y}>y₀</Label>
          <Arrow a={t} b={dir(phi, 52)} color={C.x} /><Label at={shift(dir(phi, 52), 18, 4)} color={C.x}>x₂</Label>
          <Arrow a={t} b={dir(phi + 90, 52)} color={C.y} /><Label at={shift(dir(phi + 90, 52), -6, 18)} color={C.y}>y₂</Label>
          <Label at={shift(t, 34, 0)} color={C.ask} bold anchor="start">x, y, φ = ?</Label>
        </>;
      }}
    </Fig>
  );
}

function curved(c: Px, r: number, sign: number, text: string, color: string, side: 'left' | 'below') {
  const [from, to] = side === 'left' ? [140, 220] : [-80, 0];
  return <Arc c={c} r={r} from={sign > 0 ? from : to} to={sign > 0 ? to : from} text={text} color={color} w={2.5} />;
}

function jac(kind: 1 | 2 | 3) {
  const tip = tipOf(A2, A2.q1, A2.q2);
  const elbow = fk2(A2, { q1: deg2rad(A2.q1), q2: 0 }).elbow;
  const [w1, w2] = EX.jac1.qd;
  const title = {
    1: `${JTITLE}. Las articulaciones giran a ${w1} y ${w2} rad/s; se pide la velocidad del efector.`,
    2: `${JTITLE}. El efector empuja hacia arriba con ${EX.jac2.F[1]} N; se piden los pares.`,
    3: `${JTITLE}. Las columnas del jacobiano forman un paralelogramo cuya área es el valor absoluto del determinante.`,
  }[kind];
  return (
    <Fig box={kind === 3 ? [-0.56, -0.09, 0.7, 0.96] : [-0.4, -0.13, 0.75, kind === 2 ? 0.72 : 0.6]} title={title}>
      {(p) => {
        const [o, e, t] = [p(O), p(elbow), p(tip)];
        if (kind === 3) {
          const J = jacobian(A2, { q1: deg2rad(A2.q1), q2: deg2rad(A2.q2) });
          const add = (...cs: (0 | 1)[]) => p(cs.reduce((a, c) => ({ x: a.x + J[0][c], y: a.y + J[1][c] }), tip));
          return <>
            <Path pts={[t, add(0), add(0, 1), add(1), t]} color={C.ok} fill="rgb(95 212 154/.2)" />
            {arm2R(p, A2, A2.q1, A2.q2, { t2: `q₂ = ${A2.q2}°`, t1: `q₁ = ${A2.q1}°` })}
            <Arrow a={t} b={add(0)} color={C.ok} /><Label at={shift(add(0), 16, -4)} color={C.ok} anchor="start">columna 1 de J</Label>
            <Arrow a={t} b={add(1)} color={C.ok} /><Label at={shift(add(1), 4, 18)} color={C.ok}>columna 2</Label>
            <Label at={shift(add(0, 1), 0, -20)} color={C.ask} bold anchor="start">área = |det J| = ?</Label>
          </>;
        }
        return <>
          {arm2R(p, A2, A2.q1, A2.q2, { t1: `${A2.q1}°`, t2: `${A2.q2}°` })}
          {kind === 1 ? <>
            {curved(o, 30, w1, `q̇₁ = ${w1} rad/s`, C.ok, 'left')}
            {curved(e, 28, w2, `q̇₂ = −${-w2} rad/s`, C.ok, 'below')}
            <Label at={shift(t, 0, -24)} color={C.ask} bold>v = (vx, vy) = ?</Label>
          </> : <>
            <Arrow a={t} b={shift(t, 0, -66)} color={C.ok} w={4} />
            <Label at={shift(t, 14, -48)} color={C.ok} anchor="start">{`F = ${EX.jac2.F[1]} N`}</Label>
            {curved(o, 30, 1, 'τ₁ = ?', C.ask, 'left')}
            {curved(e, 28, 1, 'τ₂ = ?', C.ask, 'below')}
          </>}
        </>;
      }}
    </Fig>
  );
}

// ---------------------------------------------------------------- sistemas de referencia

/** Terna de ejes en perspectiva. */
function triad(p: Project, T: Mat4, len: number, name: string, opt: { suffix?: string; nameAt?: Px; view?: (q: Vec3) => Vec2 } = {}) {
  const o: Vec3 = { x: T[0][3], y: T[1][3], z: T[2][3] };
  const P = (q: Vec3) => p((opt.view ?? iso)(q));
  return (
    <g>
      {([C.x, C.y, C.z] as const).map((color, i) => {
        const d = column(T, i);
        const end = P(v(o.x + d.x * len, o.y + d.y * len, o.z + d.z * len));
        const lab = P(v(o.x + d.x * len * 1.18, o.y + d.y * len * 1.18, o.z + d.z * len * 1.18));
        return <g key={i}><Arrow a={P(o)} b={end} color={color} w={3} /><Label at={lab} color={color}>{'xyz'[i] + (opt.suffix ?? '')}</Label></g>;
      })}
      <Dot at={P(o)} r={4} color={C.ink} />
      {name && <Label at={shift(P(o), ...(opt.nameAt ?? [-16, 16]) as [number, number])} bold>{name}</Label>}
    </g>
  );
}

function tr1() {
  const { yaw, origin, p: b } = EX.tr1;
  const pA = transformPoint(fromRotationPosition(rotZ(deg2rad(yaw)), origin), b);
  const at = (d: number, l: number): Vec3 => v(origin.x + l * Math.cos(deg2rad(d)), origin.y + l * Math.sin(deg2rad(d)));
  return (
    <Fig box={[-0.2, -0.24, 1.75, 1.15]} title={`Vista desde arriba: {B} girado ${yaw}° respecto a {A}, con origen en (${origin.x}, ${origin.y}) m, y el punto p. Se piden las coordenadas de p en {A}.`}>
      {(p) => {
        const [oA, oB, P] = [p(O), p(origin), p(pA)];
        const foot = p(at(yaw, b.x));
        return <>
          <Arrow a={oA} b={p(v(1.5, 0))} color={C.x} w={3} /><Label at={shift(p(v(1.5, 0)), 20, 0)} color={C.x}>x_A</Label>
          <Arrow a={oA} b={p(v(0, 0.9))} color={C.y} w={3} /><Label at={shift(p(v(0, 0.9)), 0, -14)} color={C.y}>y_A</Label>
          <Label at={shift(oA, -18, 18)} bold>{'{A}'}</Label>
          <Dim a={oA} b={p(v(origin.x, 0))} off={-20} text={`${origin.x} m`} />
          <Line a={p(v(origin.x, 0))} b={oB} dash />
          <Label at={shift(mid(p(v(origin.x, 0)), oB, 0.4), 10, 0)} anchor="start">{`${origin.y} m`}</Label>
          <Line a={oB} b={shift(oB, 95, 0)} dash />
          <Arrow a={oB} b={p(at(yaw, 0.55))} color={C.x} w={3} /><Label at={p(at(yaw, 0.64))} color={C.x}>x_B</Label>
          <Arrow a={oB} b={p(at(yaw + 90, 0.45))} color={C.y} w={3} /><Label at={p(at(yaw + 90, 0.53))} color={C.y}>y_B</Label>
          <Label at={shift(oB, -20, 6)} bold>{'{B}'}</Label>
          <Arc c={oB} r={62} from={0} to={yaw} text={`${yaw}°`} />
          <Path pts={[foot, P, p(at(yaw + 90, b.y))]} dash />
          <Dot at={P} />
          <Label at={shift(P, 6, -22)} color={C.ask} bold>{'p en {A} = ?'}</Label>
          <Label at={[474, 16]} color={C.muted} anchor="end" size={15}>{`Vista desde +z. p está a z = ${b.z} m`}</Label>
        </>;
      }}
    </Fig>
  );
}

function tr2() {
  const { roll, origin: o, p: a } = EX.tr2;
  const T = fromRotationPosition(rotX(deg2rad(roll)), o);
  return (
    <Fig box={[-1.35, -0.92, 2.25, 2.65]} title={`{C} girado ${roll}° alrededor de x respecto a {A}, con origen en (${o.x}, ${o.y}, ${o.z}) m, y el punto p. Se piden las coordenadas de p en {C}.`}>
      {(p) => {
        const P = (q: Vec3) => p(iso(q));
        return <>
          <Path pts={[P(O), P(v(a.x, 0)), P(v(a.x, a.y)), P(a)]} dash />
          <Path pts={[P(v(0, 0)), P(v(0, o.y)), P(o)]} dash />
          {triad(p, identity4(), 0.72, '{A}', { suffix: '_A' })}
          {triad(p, T, 0.8, '{C}', { suffix: '_C', nameAt: [22, -16] })}
          <Label at={shift(P(v(0, o.y, o.z * 0.45)), 10, 0)} anchor="start">{`${o.z} m`}</Label>
          <Dot at={P(a)} />
          <Label at={shift(P(a), 0, -18)}>p</Label>
          <Label at={[8, 430]} anchor="start">{`p en {A} = (${a.x}, ${a.y}, ${a.z}) m`}</Label>
          <Label at={[8, 454]} anchor="start" color={C.ask} bold>{'p en {C} = ?'}</Label>
          <Label at={[8, 18]} color={C.muted} anchor="start" size={15}>{`{C}: ${roll}° alrededor de x_A`}</Label>
        </>;
      }}
    </Fig>
  );
}

function tr3() {
  const R1 = rotZ(deg2rad(EX.tr3.yaw));
  const R2 = mul3(R1, rotX(deg2rad(EX.tr3.roll)));
  const cap = ['Inicio', `1. ${EX.tr3.yaw}° sobre z`, `2. ${EX.tr3.roll}° sobre x`];
  return (
    <Fig box={[0, 0, 480, 215]} title={`Tres sistemas: el inicial, tras girar ${EX.tr3.yaw}° sobre z y tras girar ${EX.tr3.roll}° sobre el nuevo x. Se pide el ángulo del giro único equivalente.`}>
      {(p) => <>
        {[identity4(), fromRotationPosition(R1, O), fromRotationPosition(R2, O)].map((T, i) => {
          const local: Project = (q) => p({ x: 78 + i * 160 + q.x * 52, y: 105 + q.y * 52 });
          return <g key={i}>{triad(local, T, 1, '')}<Label at={[78 + i * 160, 18]} size={15}>{cap[i]}</Label></g>;
        })}
        <Arrow a={[138, 156]} b={[178, 156]} color={C.muted} /><Arrow a={[298, 156]} b={[338, 156]} color={C.muted} />
        <Path pts={[[78, 176], [78, 186], [398, 186], [398, 176]]} color={C.ask} />
        <Label at={[238, 202]} color={C.ask} bold>un solo giro: θ = ?</Label>
      </>}
    </Fig>
  );
}

function dh1() {
  const { theta, d, a, alpha } = EX.dh1;
  const c = Math.cos(deg2rad(theta));
  const s = Math.sin(deg2rad(theta));
  const top = v(0, 0, d);
  const o = v(a * c, a * s, d);
  const T = fromRotationPosition(mul3(rotZ(deg2rad(theta)), rotX(deg2rad(alpha))), o);
  return (
    <Fig box={[-0.24, -0.17, 0.82, 0.46]} title={`Paso del sistema i−1 al i con θ = ${theta}°, d = ${d} m, a = ${a} m y α = ${alpha}°. Se pide el origen del sistema i.`}>
      {(p) => {
        const P = (q: Vec3) => p(isoX(q));
        const arc = range(12, 0, deg2rad(theta)).map((t) => P(v(0.24 * Math.cos(t), 0.24 * Math.sin(t), d)));
        return <>
          <Line a={P(top)} b={P(v(0.36, 0, d))} dash />
          {triad(p, identity4(), 0.3, '{i−1}', { nameAt: [-22, 16], view: isoX })}
          <Link a={P(O)} b={P(top)} color={C.metal} w={9} />
          <Link a={P(top)} b={P(o)} w={9} />
          <Label at={shift(P(v(0, 0, d / 2)), -12, 0)} anchor="end">{`d = ${d} m`}</Label>
          <Label at={shift(mid(P(top), P(o), 0.5), 0, -18)}>{`a = ${a} m`}</Label>
          <Path pts={arc} color={C.ink} w={2} />
          <Label at={shift(arc[0], 40, 6)} anchor="start">{`θ = ${theta}°`}</Label>
          {triad(p, T, 0.16, '{i}', { nameAt: [16, 20], view: isoX })}
          <Label at={shift(P(o), 14, -36)} color={C.ask} bold anchor="start">(x, y, z) = ?</Label>
          <Label at={[474, 18]} color={C.muted} anchor="end" size={15}>{`α = ${alpha}°: z gira alrededor de xᵢ`}</Label>
        </>;
      }}
    </Fig>
  );
}

// ---------------------------------------------------------------- EPSON C3

type Plane = (q: Vec3) => Vec2;
const side: Plane = (q) => ({ x: q.x, y: q.z });
const topView: Plane = (q) => ({ x: q.x, y: q.y });

function epson(p: Project, q: readonly number[], plane: Plane, opt: { tool?: number; ghost?: boolean; ground?: number } = {}) {
  const m = model6R(E, q.map(deg2rad) as Joints6R, opt.tool ?? 0);
  const P = (x: Vec3) => p(plane(x));
  const colors = [C.metal, C.metal, C.link, C.link, C.accent];
  return (
    <g>
      {!opt.ghost && plane !== topView && <Ground at={P(O)} half={opt.ground ?? 48} />}
      {m.links.map((l, i) => <Link key={i} a={P(l.from)} b={P(l.to)} color={colors[i]} ghost={opt.ghost} w={i === 4 ? 9 : 14} />)}
      {!opt.ghost && m.joints.filter((j) => j.kind === 'revolute').map((j, i) => <Pivot key={i} at={P(j.at)} r={8} />)}
      {!opt.ghost && <Dot at={P(m.effector)} r={5} />}
    </g>
  );
}

const J2 = v(E.a1, 0, E.d1);
const J3 = v(E.a1, 0, E.d1 + E.a2);
const W0 = v(E.a1 + E.l4, 0, E.d1 + E.a2);
const F0 = v(E.a1 + E.l4 + E.l6, 0, E.d1 + E.a2);
const ZERO = [0, 0, 0, 0, 0, 0];

/** Cotas del EPSON en la posición de cero, vista lateral. */
function epsonZero(p: Project) {
  const P = (q: Vec3) => p(side(q));
  return <>
    <Dim a={P(O)} b={P(v(0, 0, E.d1))} off={26} text={`${mm(E.d1)}`} />
    <Dim a={P(v(0, 0, E.d1))} b={P(J2)} off={24} text={`${mm(E.a1)}`} />
    <Dim a={P(J2)} b={P(J3)} off={-24} text={`${mm(E.a2)}`} />
    <Dim a={P(J3)} b={P(W0)} off={24} text={`${mm(E.l4)}`} />
    <Dim a={P(W0)} b={P(F0)} off={24} text={`${mm(E.l6)}`} />
  </>;
}

function epsonSideFig(kind: 'wrist' | 'tool') {
  const tool = kind === 'tool' ? EX.fk1.tool : 0;
  return (
    <Fig box={[-0.22, -0.05, 0.72, 0.7]} title={kind === 'wrist'
      ? 'EPSON C3 de perfil con todas las articulaciones en cero y sus cotas en milímetros. Se pide dónde queda el centro de la muñeca.'
      : `EPSON C3 de perfil en su posición de cero, con una herramienta de ${mm(tool)} mm. Se pide dónde queda la punta.`}>
      {(p) => {
        const P = (q: Vec3) => p(side(q));
        const tip = v(F0.x + tool, 0, F0.z);
        return <>
          {epson(p, ZERO, side, { tool })}
          {epsonZero(p)}
          {kind === 'tool' && <Dim a={P(F0)} b={P(tip)} off={24} text={`${mm(tool)}`} color={C.ok} />}
          <Label at={shift(P(kind === 'tool' ? tip : W0), 0, 28)} color={C.ask} bold>{kind === 'tool' ? 'punta = ?' : 'muñeca = ?'}</Label>
          <Label at={[474, P(O)[1] - 14]} color={C.muted} anchor="end" size={15}>Vista lateral · cotas en mm</Label>
        </>;
      }}
    </Fig>
  );
}

function fk6b() {
  return (
    <Fig box={[-0.36, -0.13, 0.56, 0.53]} title={`EPSON C3 desde arriba: en trazos con q₁ = 0 y en firme con q₁ = ${EX.fk2.q[0]}°. Se pide dónde queda la brida.`}>
      {(p) => {
        const P = (q: Vec3) => p(topView(q));
        const o = P(O);
        return <>
          <Arrow a={o} b={P(v(0.5, 0))} color={C.x} /><Label at={shift(P(v(0.5, 0)), 16, 0)} color={C.x}>x₀</Label>
          {epson(p, ZERO, topView, { ghost: true })}
          <Dim a={o} b={P(F0)} off={-26} text={`${mm(E.a1)} + ${mm(E.l4)} + ${mm(E.l6)} mm`} />
          {epson(p, EX.fk2.q, topView)}
          <Pivot at={o} r={13} />
          <Arc c={o} r={105} from={0} to={EX.fk2.q[0]} text={`q₁ = ${EX.fk2.q[0]}°`} />
          <Label at={shift(P(v(0, F0.x)), 18, 0)} color={C.ask} bold anchor="start">brida = ?</Label>
          <Label at={shift(P(v(0, F0.x)), -18, 0)} color={C.y} anchor="end">hacia +y₀</Label>
          <Label at={[6, 16]} color={C.muted} anchor="start" size={15}>Vista desde arriba</Label>
        </>;
      }}
    </Fig>
  );
}

function fk6c() {
  const q = EX.fk3.q;
  const m = model6R(E, q.map(deg2rad) as Joints6R);
  return (
    <Fig box={[-0.24, -0.05, 0.72, 0.67]} title={`EPSON C3 de perfil con q₂ = ${q[1]}°, q₃ = ${q[2]}° y q₅ = ${q[4]}°. Se pide dónde queda la brida.`}>
      {(p) => {
        const at = (i: number) => p(side(m.joints[i].at));
        return <>
          {epson(p, ZERO, side, { ghost: true })}
          {epson(p, q, side)}
          <Label at={shift(at(1), -14, -18)} anchor="end">{`q₂ = −${-q[1]}°`}</Label>
          <Label at={shift(at(2), 6, -22)}>{`q₃ = ${q[2]}°`}</Label>
          <Label at={shift(at(4), 4, 26)}>{`q₅ = ${q[4]}°`}</Label>
          <Label at={shift(p(side(m.effector)), 0, -22)} color={C.ask} bold>brida = ?</Label>
          <Label at={[474, p(O)[1] - 14]} color={C.muted} anchor="end" size={15}>En trazos: posición de cero</Label>
        </>;
      }}
    </Fig>
  );
}

const ikPose = () => {
  const R = toolOrientation(E, deg2rad(EX.ik.heading), deg2rad(EX.ik.tilt), deg2rad(EX.ik.roll));
  return { wrist: wristCenter(E, R, EX.ik.pos), sols: ik6(E, R, EX.ik.pos) };
};

function ik6a() {
  const b = EX.ik.pos;
  const w = ikPose().wrist;
  return (
    <Fig box={[-0.12, -0.17, 0.62, 0.34]} title={`Brida del EPSON C3 en (${mm(b.x)}, ${mm(b.y)}, ${mm(b.z)}) mm apuntando hacia abajo, con el centro de la muñeca ${mm(E.l6)} mm por encima. Se pide el centro de la muñeca.`}>
      {(p) => {
        const P = (q: Vec3) => p(isoX(q));
        return <>
          {triad(p, identity4(), 0.24, '', { suffix: '₀', view: isoX })}
          <Path pts={[P(O), P(v(b.x, 0)), P(v(b.x, b.y)), P(b)]} dash />
          <Path pts={[P(v(0, b.y)), P(v(b.x, b.y))]} dash />
          <Label at={shift(P(v(b.x * 0.9, 0)), -8, 18)}>{`${mm(b.x)}`}</Label>
          <Label at={shift(P(v(b.x, b.y / 2)), 10, 14)} anchor="start">{`${mm(b.y)}`}</Label>
          <Label at={shift(P(v(b.x, b.y, b.z / 2)), 10, 0)} anchor="start">{`${mm(b.z)}`}</Label>
          <Link a={P(w)} b={P(b)} color={C.accent} w={12} />
          <Pivot at={P(w)} />
          <Dot at={P(b)} />
          <Label at={shift(P(b), 14, 8)} anchor="start">brida</Label>
          <Dim a={P(b)} b={P(w)} off={30} text={`${mm(E.l6)}`} />
          <Label at={shift(P(w), 0, -26)} color={C.ask} bold>centro de la muñeca = ?</Label>
          <Label at={[474, 16]} color={C.muted} anchor="end" size={15}>Cotas en mm</Label>
        </>;
      }}
    </Fig>
  );
}

/** Plano vertical del brazo: distancia horizontal al eje de J1 en la dirección de la muñeca, y altura. */
const armPlane = (w: Vec3): Plane => {
  const r = Math.hypot(w.x, w.y);
  return (q) => ({ x: (q.x * w.x + q.y * w.y) / r, y: q.z });
};

function ik6b() {
  const { wrist, sols } = ikPose();
  const s = sols.find((x) => x.status === 'ok' && x.config.shoulder === 'front' && x.config.elbow === 'up');
  if (!s || s.status === 'out-of-reach') return null;
  const q = s.joints.map(rad2deg);
  return (
    <Fig box={[0, 0, 480, 290]} title="Solución con el hombro delante y el codo arriba, vista desde arriba y en el plano del brazo. Se piden q₁ y q₃.">
      {(px) => {
        const a: Project = (u) => px({ x: 26 + u.x * 430, y: 105 + u.y * 430 });
        const b: Project = (u) => px({ x: 262 + u.x * 390, y: 32 + u.y * 390 });
        const pl = armPlane(wrist);
        const m = model6R(E, s.joints);
        const o = a(O);
        const j3 = b(pl(m.joints[2].at));
        return <>
          <Label at={[8, 16]} anchor="start" color={C.muted} size={15}>Desde arriba</Label>
          <Arrow a={o} b={a(v(0.4, 0))} color={C.x} /><Label at={shift(a(v(0.4, 0)), 14, 0)} color={C.x}>x₀</Label>
          {epson(a, q, topView)}
          <Pivot at={o} r={12} />
          <Arc c={o} r={72} from={0} to={q[0]} color={C.ask} head={false} />
          <Label at={shift(o, 58, 22)} color={C.ask} bold>q₁ = ?</Label>
          <Label at={shift(a(topView(wrist)), 0, -24)}>muñeca</Label>
          <Line a={[232, 14]} b={[232, 276]} color={C.faint} />
          <Label at={[244, 16]} anchor="start" color={C.muted} size={15}>En el plano del brazo</Label>
          {epson(b, q, pl, { ground: 26 })}
          <Label at={shift(j3, 0, -24)} color={C.ask} bold>q₃ = ?</Label>
          <Label at={shift(b(pl(wrist)), -14, 8)} anchor="end">muñeca</Label>
        </>;
      }}
    </Fig>
  );
}

function ik6c() {
  const { wrist, sols } = ikPose();
  const arms = sols.filter((s) => s.config.wrist === 'pos' && s.status !== 'out-of-reach');
  const pl = armPlane(wrist);
  return (
    <Fig box={[-0.62, -0.05, 0.68, 0.66]} title="Posturas del brazo que llevan la muñeca al mismo punto, dibujadas en el plano del brazo: hombro delante o detrás, codo arriba o abajo. Cada una admite dos signos de sin q₅.">
      {(p) => {
        const W = p(pl(wrist));
        return <>
          <Ground at={p(O)} half={48} />
          {arms.map((s, i) => {
            if (s.status === 'out-of-reach') return null;
            const m = model6R(E, s.joints);
            const P = (q: Vec3) => p(pl(q));
            const color = s.config.shoulder === 'front' ? C.link : C.z;
            const e = P(m.joints[2].at);
            const up = s.config.elbow === 'up';
            return (
              <g key={i}>
                <Link a={P(O)} b={P(m.links[1].from)} color={C.metal} w={12} />
                <Link a={P(m.links[1].from)} b={P(m.links[1].to)} color={C.metal} w={10} />
                {[m.links[2], m.links[3]].map((l, k) => <Line key={k} a={P(l.from)} b={P(l.to)} color={color} w={7} opacity={0.9} />)}
                <Pivot at={P(m.joints[1].at)} r={7} />
                <Pivot at={e} r={7} />
                <Label at={shift(e, 0, up ? -20 : 22)} color={color} size={15} anchor={s.config.shoulder === 'back' && up ? 'end' : 'middle'}>{`codo ${up ? 'arriba' : 'abajo'}`}</Label>
              </g>
            );
          })}
          <Dot at={W} />
          <Label at={shift(W, 14, 0)} anchor="start">muñeca</Label>
          <Label at={[8, 16]} anchor="start" color={C.z} size={15}>Hombro detrás</Label>
          <Label at={[474, 16]} anchor="end" color={C.link} size={15}>Hombro delante</Label>
          <Label at={[8, p(O)[1] - 14]} anchor="start" color={C.ask} bold>¿cuántas válidas?</Label>
        </>;
      }}
    </Fig>
  );
}

// ---------------------------------------------------------------- dinámica

function din(kind: 1 | 2 | 3) {
  const { m, l } = EX.din;
  const q = kind === 2 ? EX.din2.q : 0;
  const title = {
    1: `Barra horizontal de ${m} kg y ${l} m sujeta por un extremo. Se pide el par del motor.`,
    2: `Barra de ${m} kg y ${l} m a ${q}° con ${EX.din2.payload} kg en la punta y aceleración ${EX.din2.qdd} rad/s². Se pide el par.`,
    3: `Barra horizontal de ${m} kg y ${l} m con una masa M colgada en la punta y un motor de ${EX.din3.tauMax} N·m. Se pide M.`,
  }[kind];
  return (
    <Fig box={kind === 2 ? [-0.2, -0.13, 0.66, 0.42] : [-0.2, -0.24, 0.66, 0.16]} title={title}>
      {(p) => {
        const at = (r: number): Px => p(v(r * Math.cos(deg2rad(q)), r * Math.sin(deg2rad(q))));
        const [o, c, t] = [at(0), at(l / 2), at(l)];
        return <>
          {kind === 2 && <Line a={o} b={shift(o, 190, 0)} dash />}
          <Path pts={[shift(o, -46, -44), shift(o, -46, 44)]} color={C.metal} w={3} />
          <Line a={shift(o, -46, 0)} b={o} color={C.metal} w={12} />
          <Link a={o} b={t} w={16} />
          <Pivot at={o} r={11} />
          <Arrow a={c} b={shift(c, 0, 62)} color={C.x} w={3} />
          <Label at={shift(c, 12, 52)} anchor="start" color={C.x}>{`m·g (${m} kg)`}</Label>
          <Dot at={c} r={4} color={C.ink} />
          <Dim a={o} b={t} off={kind === 2 ? 34 : 40} text={`l = ${l} m`} />
          {kind !== 2 && <Label at={shift(c, -4, -18)} size={15} color={C.muted}>l/2</Label>}
          {kind === 1 && <Label at={shift(o, 0, 34)} color={C.ask} bold>τ = ?</Label>}
          {kind === 2 && <>
            <Dot at={t} r={14} color={C.accent} />
            <Label at={shift(t, 22, 6)} anchor="start">{`${EX.din2.payload} kg`}</Label>
            <Arc c={o} r={76} from={0} to={q} text={`${q}°`} />
            <Arrow a={shift(t, 0, -26)} b={shift(t, -26, -70)} color={C.ok} />
            <Label at={shift(t, -8, -62)} anchor="start" color={C.ok}>{`q̈ = ${EX.din2.qdd} rad/s²`}</Label>
            <Label at={shift(o, 0, 34)} color={C.ask} bold>τ = ?</Label>
          </>}
          {kind === 3 && <>
            <Line a={t} b={shift(t, 0, 46)} color={C.ink} />
            <rect x={t[0] - 22} y={t[1] + 46} width={44} height={36} rx={5} fill={C.accent} stroke={C.ink} strokeWidth={1.5} />
            <Label at={shift(t, 0, 98)} color={C.ask} bold>M = ?</Label>
            <Label at={shift(o, 10, 62)}>{`τ máx = ${EX.din3.tauMax} N·m`}</Label>
          </>}
        </>;
      }}
    </Fig>
  );
}

// ---------------------------------------------------------------- trayectorias y control

/** Ejes de una gráfica: marcas con valores dados en el enunciado. */
function axes(p: Project, tMax: number, y0: number, y1: number, xs: [number, string][], ys: [number, string][], name: string, unit = 't (s)') {
  const o = p({ x: 0, y: y0 });
  const top = p({ x: 0, y: y1 });
  const end = p({ x: tMax, y: y0 });
  return <>
    <Arrow a={o} b={end} color={C.muted} w={1.5} /><Label at={shift(end, 0, -14)} color={C.muted} anchor="end" size={15}>{unit}</Label>
    <Arrow a={o} b={top} color={C.muted} w={1.5} /><Label at={shift(top, 10, 4)} color={C.muted} anchor="start" size={15}>{name}</Label>
    {xs.map(([x, s]) => <g key={x}><Line a={p({ x, y: y0 })} b={shift(p({ x, y: y0 }), 0, 6)} /><Label at={shift(p({ x, y: y0 }), 0, 20)} size={15}>{s}</Label></g>)}
    {ys.map(([y, s]) => <g key={s}><Line a={p({ x: 0, y })} b={p({ x: tMax * 0.93, y })} color={C.faint} dash /><Label at={shift(p({ x: 0, y }), -8, 0)} anchor="end" size={15}>{s}</Label></g>)}
  </>;
}

function tray12(kind: 1 | 2) {
  const { q0, qf, tf, t } = EX.tray1;
  const s = cubicAt(q0, qf, tf, t);
  return (
    <Fig box={[-0.65, -6, 4.85, 92]} stretch={270} title={kind === 1
      ? `Ángulo contra tiempo de una cúbica de ${q0}° a ${qf}° en ${tf} s, con pendiente nula en los extremos. Se piden los coeficientes a₂ y a₃.`
      : `La misma cúbica, con el instante t = ${t} s marcado. Se piden el ángulo y la velocidad en ese punto.`}>
      {(p) => {
        const at = p({ x: t, y: s.q });
        const tan = (dt: number) => p({ x: t + dt, y: s.q + s.qd * dt });
        return <>
          {axes(p, 4.6, 5, 88, [[0, '0'], ...(kind === 2 ? [[t, `${t}`] as [number, string]] : []), [tf, `${tf}`]], [[q0, `${q0}°`], [qf, `${qf}°`]], 'q')}
          <Path pts={range(60, 0, tf).map((x) => p({ x, y: cubicAt(q0, qf, tf, x).q }))} color={C.link} w={4} />
          <Dot at={p({ x: 0, y: q0 })} color={C.ink} r={5} /><Dot at={p({ x: tf, y: qf })} color={C.ink} r={5} />
          {kind === 1 ? <>
            <Label at={p({ x: 1.98, y: 34 })} anchor="start">q(t) = a₀ + a₁t + a₂t² + a₃t³</Label>
            <Label at={shift(p({ x: 1.98, y: 34 }), 0, 26)} anchor="start" color={C.ask} bold>a₂, a₃ = ?</Label>
            <Label at={shift(p({ x: 0, y: q0 }), 14, 20)} anchor="start" size={15} color={C.muted}>q̇ = 0</Label>
            <Label at={shift(p({ x: tf, y: qf }), -4, -18)} size={15} color={C.muted}>q̇ = 0</Label>
          </> : <>
            <Line a={p({ x: t, y: 5 })} b={at} dash />
            <Line a={tan(-0.5)} b={tan(0.75)} color={C.ok} w={2.5} />
            <Label at={shift(tan(0.75), 10, 10)} anchor="start" color={C.ask} bold>pendiente q̇ = ?</Label>
            <Dot at={at} />
            <Label at={shift(at, -10, -20)} anchor="end" color={C.ask} bold>q = ?</Label>
          </>}
        </>;
      }}
    </Fig>
  );
}

function tray3() {
  const { q0, qf, tf } = EX.tray3;
  const vmax = quinticPeakVelocity(q0, qf, tf);
  return (
    <Fig box={[-0.4, -0.18, 3.6, 1.3]} stretch={250} title={`Velocidad contra tiempo de una quíntica de ${q0}° a ${qf}° en ${tf} s: nula en los extremos y máxima a mitad. Se pide la velocidad máxima.`}>
      {(p) => {
        const top = p({ x: tf / 2, y: 1 });
        const pts = range(60, 0, tf).map((x) => p({ x, y: quinticAt(q0, qf, tf, x).qd / vmax }));
        return <>
          <Path pts={[...pts, pts[0]]} color="none" fill="color-mix(in srgb,var(--yellow) 12%,transparent)" />
          {axes(p, 3.45, 0, 1.22, [[0, '0'], [tf / 2, `${tf / 2}`], [tf, `${tf}`]], [], 'q̇ (°/s)')}
          <Path pts={pts} color={C.link} w={4} />
          <Line a={top} b={p({ x: tf / 2, y: 0 })} dash />
          <Dot at={top} />
          <Label at={shift(top, 0, -20)} color={C.ask} bold>q̇ máx = ?</Label>
          <Label at={p({ x: tf / 2, y: 0.32 })}>{`área = ${qf - q0}°`}</Label>
        </>;
      }}
    </Fig>
  );
}

function box(x: number, y: number, w: number, text: string, color: string = C.ink) {
  return <g><rect x={x} y={y - 23} width={w} height={46} rx={8} fill={C.box} stroke={color} strokeWidth={2} /><Label at={[x + w / 2, y]} color={color}>{text}</Label></g>;
}

function ctl1() {
  const sum = (x: number, y: number) => <circle cx={x} cy={y} r={12} fill={C.bg} stroke={C.ink} strokeWidth={2} />;
  return (
    <Fig box={[0, 0, 480, 200]} title="Diagrama de bloques: el error de posición pasa por Kp, se le resta Kd por la velocidad y el par resultante mueve la articulación J, b. Se piden Kp y Kd.">
      {() => <>
        <Arrow a={[12, 60]} b={[52, 60]} /><Label at={[22, 40]}>q_d</Label>
        {sum(64, 60)}<Label at={[46, 82]} size={15}>−</Label>
        <Arrow a={[76, 60]} b={[106, 60]} />{box(106, 60, 74, 'Kp = ?', C.ask)}
        <Arrow a={[180, 60]} b={[212, 60]} />{sum(224, 60)}<Label at={[206, 82]} size={15}>−</Label>
        <Arrow a={[236, 60]} b={[280, 60]} /><Label at={[256, 42]}>τ</Label>
        {box(280, 60, 130, 'J q̈ + b q̇ = τ', C.link)}
        <Arrow a={[410, 60]} b={[472, 60]} /><Label at={[462, 40]}>q</Label>
        <Path pts={[[345, 83], [345, 122], [318, 122]]} color={C.ink} w={2.5} /><Label at={[362, 106]}>q̇</Label>
        {box(246, 122, 72, 'Kd = ?', C.ask)}
        <Line a={[246, 122]} b={[224, 122]} color={C.ink} w={2.5} /><Arrow a={[224, 122]} b={[224, 72]} />
        <Path pts={[[436, 60], [436, 178], [64, 178]]} color={C.ink} w={2.5} /><Arrow a={[64, 178]} b={[64, 72]} />
      </>}
    </Fig>
  );
}

function ctl2() {
  const { wn, zeta } = closedLoop(EX.ctl2, EX.ctl2.kp, EX.ctl2.kd);
  const T = 2.4;
  const tp = Math.PI / (wn * Math.sqrt(1 - zeta ** 2));
  const y = stepResponse(wn, zeta, tp);
  return (
    <Fig box={[-0.3, -0.22, T + 0.2, 1.72]} stretch={260} title={`Respuesta a un escalón del lazo con Kp = ${EX.ctl2.kp} y Kd = ${EX.ctl2.kd}: sube, se pasa del valor pedido y oscila. Se piden el amortiguamiento y el sobreimpulso.`}>
      {(p) => {
        const peak = p({ x: tp, y });
        const ref = p({ x: tp, y: 1 });
        return <>
          {axes(p, T + 0.12, 0, 1.64, [[0, '0'], [1, '1'], [2, '2']], [[1, 'q_d']], 'q')}
          <Path pts={range(160, 0, T).map((x) => p({ x, y: stepResponse(wn, zeta, x) }))} color={C.link} w={4} />
          <Arrow a={ref} b={peak} both color={C.ask} w={2} />
          <Label at={shift(peak, 16, -14)} anchor="start" color={C.ask} bold>sobreimpulso = ?</Label>
          <Label at={p({ x: 1.35, y: 0.5 })}>{`Kp = ${EX.ctl2.kp}, Kd = ${EX.ctl2.kd}, J = ${EX.ctl2.J} kg·m²`}</Label>
          <Label at={shift(p({ x: 1.35, y: 0.5 }), 0, 28)} color={C.ask} bold>ζ = ?</Label>
        </>;
      }}
    </Fig>
  );
}

function ctl3() {
  const { jm, jl, N } = EX.ctl3;
  return (
    <Fig box={[0, 0, 480, 200]} title={`Motor con inercia ${jm} kg·m², reducción ${N} a 1 y brazo de ${jl} kg·m². Se pide la inercia total vista por el motor.`}>
      {() => <>
        <Line a={[110, 90]} b={[200, 90]} color={C.metal} w={9} />
        <Line a={[280, 90]} b={[330, 90]} color={C.metal} w={14} />
        <rect x={24} y={56} width={92} height={68} rx={10} fill={C.box} stroke={C.ink} strokeWidth={2} />
        {[42, 58, 74, 90].map((x) => <Line key={x} a={[x, 64]} b={[x, 116]} color={C.faint} />)}
        <Label at={[70, 40]}>motor</Label>
        <Label at={[70, 144]}>{`J_m = ${jm}`}</Label>
        <rect x={196} y={46} width={88} height={88} rx={8} fill={C.box} stroke={C.link} strokeWidth={2} />
        <circle cx={222} cy={90} r={13} fill="none" stroke={C.link} strokeWidth={4} strokeDasharray="4 3" />
        <circle cx={254} cy={90} r={22} fill="none" stroke={C.link} strokeWidth={4} strokeDasharray="4 3" />
        <Label at={[240, 30]} color={C.link}>{`N = ${N} : 1`}</Label>
        <Link a={[338, 90]} b={[440, 90]} color={C.accent} w={22} />
        <Pivot at={[338, 90]} r={12} />
        <Label at={[390, 56]}>brazo</Label>
        <Label at={[390, 124]}>{`J_L = ${jl} kg·m²`}</Label>
        <Path pts={[[24, 162], [24, 170], [456, 170], [456, 162]]} color={C.ask} />
        <Label at={[240, 186]} color={C.ask} bold>lo que siente el motor: J efectiva = ?</Label>
      </>}
    </Fig>
  );
}

const FIGURES: Record<string, () => ReactNode> = {
  'fk-1': fk1, 'ws-1': ws1, 'ik-1': ik1,
  'tr-1': tr1, 'tr-2': tr2, 'tr-3': tr3,
  'dh-1': dh1, 'dh-2': dh2, 'dh-3': () => epsonSideFig('wrist'),
  'fk6-1': () => epsonSideFig('tool'), 'fk6-2': fk6b, 'fk6-3': fk6c,
  'ik6-1': ik6a, 'ik6-2': ik6b, 'ik6-3': ik6c,
  'jac-1': () => jac(1), 'jac-2': () => jac(2), 'jac-3': () => jac(3),
  'din-1': () => din(1), 'din-2': () => din(2), 'din-3': () => din(3),
  'tray-1': () => tray12(1), 'tray-2': () => tray12(2), 'tray-3': tray3,
  'ctl-1': ctl1, 'ctl-2': ctl2, 'ctl-3': ctl3,
};

/** Figura de un ejercicio propio (por id), o null si no tiene. */
export function exerciseFigure(id: string): ReactNode {
  return Object.prototype.hasOwnProperty.call(FIGURES, id) ? FIGURES[id]() : null;
}
