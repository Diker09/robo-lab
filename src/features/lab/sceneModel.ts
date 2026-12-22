/**
 * Modelo de escena 3D: traduce la salida de cada motor cinemático a segmentos, articulaciones y volúmenes
 * para dibujarlos. No calcula cinemática propia: toda posición sale de forwardKinematics del motor.
 * Sin React ni Three.js, para poder probarlo.
 *
 * Coordenadas: las del motor (Z hacia arriba, metros). La conversión al sistema de Three.js (Y hacia arriba)
 * está en toThree().
 */
import * as cart from '../../core/kinematics/cartesian';
import * as delta from '../../core/kinematics/deltaInverted';
import * as gus from '../../core/kinematics/gusSimpson';
import * as scara from '../../core/kinematics/scara';
import * as s2r from '../../core/kinematics/serial2r';
import * as s3r from '../../core/kinematics/serial3r';
import * as s6r from '../../core/kinematics/serial6r';
import { column, positionOf } from '../../core/math/homogeneous';
import type { Vec3 } from '../../core/math/vec3';

/** 'rod': barra fina, como las dos de un paralelogramo. */
export type LinkKind = 'link' | 'link-accent' | 'column' | 'frame' | 'tool' | 'rod';
/** 'axial': giro alrededor del propio eslabón (J4 y J6 de un 6R); se dibuja como un anillo. */
export type JointKind = 'revolute' | 'prismatic' | 'base' | 'axial';

/** Medio engranaje. `dir` va del centro al extremo del brazo; los dientes están del lado de `side`. */
export interface SceneGear { at: Vec3; radius: number; dir: Vec3; side: Vec3; kind: LinkKind }

export interface SceneLink { from: Vec3; to: Vec3; kind: LinkKind }
export interface SceneJoint {
  at: Vec3;
  kind: JointKind;
  /** Eje de giro o de deslizamiento (unitario), según el motor. */
  axis: Vec3;
  label?: string;
}

export type SceneWorkspace =
  | { kind: 'ring'; rMin: number; rMax: number; z: number }
  | { kind: 'cylinder'; rMin: number; rMax: number; zMin: number; zMax: number }
  | { kind: 'box'; min: Vec3; max: Vec3 }
  /** Sin volumen dibujado: el espacio de trabajo real del 6R no se reduce a una figura simple. */
  | { kind: 'none' };

export interface SceneModel {
  links: SceneLink[];
  joints: SceneJoint[];
  gears?: SceneGear[];
  /** Contorno de una placa horizontal, a la altura de sus puntos. */
  plate?: Vec3[];
  effector: Vec3;
  /** Dirección de la herramienta en el plano XY (ángulo desde +X), si la arquitectura la tiene. */
  toolAngle?: number;
  /** Dirección 3D de la herramienta (unitaria), para brazos espaciales. */
  toolAxis?: Vec3;
  target?: { at: Vec3; ok: boolean };
  workspace: SceneWorkspace;
  /** Tamaño característico de la escena, para la cuadrícula y el grosor de los eslabones. */
  extent: number;
  /** Esfera que encuadra la cámara (solo dibujo). */
  frame: { center: Vec3; radius: number };
  /** Altura a la que se dibuja el suelo. En los brazos planos va algo por debajo de z = 0 para no cortar los eslabones. */
  floor: number;
}

const p3 = (x: number, y: number, z = 0): Vec3 => ({ x, y, z });
const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => p3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
const sub = (a: Vec3, b: Vec3): Vec3 => p3(a.x - b.x, a.y - b.y, a.z - b.z);
const unit = (v: Vec3): Vec3 => { const n = Math.hypot(v.x, v.y, v.z); return p3(v.x / n, v.y / n, v.z / n); };
const X = p3(1, 0, 0);
const Y = p3(0, 1, 0);
const Z = p3(0, 0, 1);
const planar = (rMax: number) => ({ extent: rMax, frame: { center: p3(0, 0, 0), radius: rMax * 0.98 }, floor: -0.07 * rMax });

/** Z arriba (motor) → Y arriba (Three.js): (x, y, z) ↦ (x, z, −y). Es una rotación propia (det = +1). */
export function toThree(v: Vec3): [number, number, number] {
  return [v.x, v.z, -v.y];
}

export function model2R(p: s2r.Serial2RParams, q: s2r.Joints2R, target?: { x: number; y: number; ok: boolean }): SceneModel {
  const f = s2r.forwardKinematics(p, q);
  const ws = s2r.workspaceRadii(p);
  const base = p3(f.base.x, f.base.y);
  const elbow = p3(f.elbow.x, f.elbow.y);
  const eff = p3(f.effector.x, f.effector.y);
  return {
    links: [{ from: base, to: elbow, kind: 'link' }, { from: elbow, to: eff, kind: 'link-accent' }],
    joints: [{ at: base, kind: 'base', axis: Z, label: 'q₁' }, { at: elbow, kind: 'revolute', axis: Z, label: 'q₂' }],
    effector: eff,
    target: target ? { at: p3(target.x, target.y), ok: target.ok } : undefined,
    workspace: { kind: 'ring', rMin: ws.rMin, rMax: ws.rMax, z: 0 },
    ...planar(ws.rMax),
  };
}

export function model3R(p: s3r.Serial3RParams, q: s3r.Joints3R, target?: { x: number; y: number; ok: boolean }): SceneModel {
  const f = s3r.forwardKinematics(p, q);
  const ws = s3r.workspaceRadii(p);
  const base = p3(f.base.x, f.base.y);
  const j2 = p3(f.j2.x, f.j2.y);
  const j3 = p3(f.j3.x, f.j3.y);
  const eff = p3(f.effector.x, f.effector.y);
  return {
    links: [
      { from: base, to: j2, kind: 'link' },
      { from: j2, to: j3, kind: 'link' },
      { from: j3, to: eff, kind: 'link-accent' },
    ],
    joints: [
      { at: base, kind: 'base', axis: Z, label: 'q₁' },
      { at: j2, kind: 'revolute', axis: Z, label: 'q₂' },
      { at: j3, kind: 'revolute', axis: Z, label: 'q₃' },
    ],
    effector: eff,
    toolAngle: f.phi,
    target: target ? { at: p3(target.x, target.y), ok: target.ok } : undefined,
    workspace: { kind: 'ring', rMin: ws.rMin, rMax: ws.rMax, z: 0 },
    ...planar(ws.rMax),
  };
}

export function modelScara(p: scara.ScaraParams, q: scara.JointsScara, target?: { at: Vec3; ok: boolean }): SceneModel {
  const f = scara.forwardKinematics(p, q);
  const ws = scara.workspace(p);
  // El eje prismático se dibuja con su longitud total (dMax) por encima de la punta.
  const quillTop = { ...f.quill, z: f.effector.z + p.dMax };
  return {
    links: [
      { from: f.base, to: f.shoulder, kind: 'column' },
      { from: f.shoulder, to: f.elbow, kind: 'link' },
      { from: f.elbow, to: f.quill, kind: 'link-accent' },
      { from: quillTop, to: f.effector, kind: 'tool' },
    ],
    joints: [
      { at: f.base, kind: 'base', axis: Z },
      { at: f.shoulder, kind: 'revolute', axis: Z, label: 'q₁' },
      { at: f.elbow, kind: 'revolute', axis: Z, label: 'q₂' },
      { at: f.quill, kind: 'prismatic', axis: Z, label: 'd₃, q₄' },
    ],
    effector: f.effector,
    toolAngle: f.psi,
    target,
    workspace: { kind: 'cylinder', ...ws },
    extent: Math.max(ws.rMax, p.h + p.dMax * 0.5),
    frame: { center: p3(0, 0, p.h * 0.6), radius: ws.rMax },
    floor: 0,
  };
}

export function modelCartesian(p: cart.CartesianParams, q: cart.JointsCartesian, target?: { at: Vec3; ok: boolean }): SceneModel {
  const e = cart.forwardKinematics(p, q).effector;
  const box = cart.workspaceBox(p);
  const { min, max } = box;
  // Pórtico: dos rieles en Y a lo alto de la caja; un puente en X que se mueve con d2; un carro con d1 y la
  // columna Z que baja hasta la punta. Las alturas del pórtico son solo de dibujo (no forman parte del modelo).
  const span = Math.max(max.x - min.x, max.y - min.y, max.z - min.z);
  const top = max.z + 0.25 * span;
  const x0 = min.x - 0.08 * span;
  const x1 = max.x + 0.08 * span;
  const links: SceneLink[] = [];
  for (const x of [x0, x1]) {
    links.push({ from: p3(x, min.y, 0), to: p3(x, min.y, top), kind: 'frame' });
    links.push({ from: p3(x, max.y, 0), to: p3(x, max.y, top), kind: 'frame' });
    links.push({ from: p3(x, min.y, top), to: p3(x, max.y, top), kind: 'frame' });
  }
  const bridgeL = p3(x0, e.y, top);
  const bridgeR = p3(x1, e.y, top);
  const carriage = p3(e.x, e.y, top);
  links.push({ from: bridgeL, to: bridgeR, kind: 'link' });
  links.push({ from: carriage, to: e, kind: 'link-accent' });
  return {
    links,
    joints: [
      { at: bridgeL, kind: 'prismatic', axis: Y, label: 'd₂' },
      { at: bridgeR, kind: 'prismatic', axis: Y },
      { at: carriage, kind: 'prismatic', axis: X, label: 'd₁, d₃' },
    ],
    effector: e,
    target,
    workspace: { kind: 'box', min, max },
    extent: Math.max(span, top),
    frame: { center: p3((min.x + max.x) / 2, (min.y + max.y) / 2, top * 0.5), radius: 0.5 * Math.hypot(x1 - x0, max.y - min.y, top) },
    floor: 0,
  };
}

export function modelDelta(p: delta.DeltaParams, pose: delta.PoseDelta, target?: { at: Vec3; ok: boolean }): SceneModel {
  const reach = delta.maxHeight(p);
  const extent = Math.max(p.R + p.L, reach) * 0.85;
  // Separación entre las dos barras de cada antebrazo: solo dibujo, no cambia la cinemática.
  const w = Math.min(0.035 * extent, 0.6 * p.r);
  const side = (at: Vec3, i: number, k: number): Vec3 => p3(at.x + delta.TANGENT[i].x * w * k, at.y + delta.TANGENT[i].y * w * k, at.z);
  const links: SceneLink[] = [];
  const joints: SceneJoint[] = [{ at: p3(0, 0, 0), kind: 'base', axis: Z }];
  pose.motors.forEach((m, i) => {
    const [e, u] = [pose.elbows[i], pose.wrists[i]];
    links.push({ from: p3(0, 0, 0), to: m, kind: 'column' }, { from: m, to: e, kind: 'link' });
    for (const k of [-1, 1]) links.push({ from: side(e, i, k), to: side(u, i, k), kind: 'rod' });
    links.push({ from: side(e, i, -1), to: side(e, i, 1), kind: 'tool' }, { from: side(u, i, -1), to: side(u, i, 1), kind: 'tool' });
    links.push({ from: u, to: pose.effector, kind: 'tool' }, { from: u, to: pose.wrists[(i + 1) % 3], kind: 'tool' });
    joints.push({ at: m, kind: 'revolute', axis: delta.TANGENT[i], label: `θ${'₁₂₃'[i]}` });
  });
  return {
    links, joints, effector: pose.effector, target,
    workspace: { kind: 'none' },
    extent,
    frame: { center: p3(0, 0, reach * 0.45), radius: Math.max(p.R + p.L, reach * 0.62) },
    floor: -0.09 * extent,
  };
}

/** Contorno de la cama: tres arcos, cada uno con centro en el hombro opuesto, como la placa del original. */
function bedOutline(p: gus.GusParams, corners: Vec3[]): Vec3[] {
  const r = p.s * 1.05;
  return corners.flatMap((c, i) => {
    const o = corners[(i + 2) % 3];
    const n = corners[(i + 1) % 3];
    const [a, b] = [Math.atan2(c.y - o.y, c.x - o.x), Math.atan2(n.y - o.y, n.x - o.x)];
    const sweep = Math.atan2(Math.sin(b - a), Math.cos(b - a));
    return Array.from({ length: 17 }, (_, k) => p3(o.x + r * Math.cos(a + (sweep * k) / 16), o.y + r * Math.sin(a + (sweep * k) / 16)));
  });
}

export function modelGus(p: gus.GusParams, pose: gus.PoseGus, target?: { at: Vec3; ok: boolean }): SceneModel {
  const reach = gus.baseRadius(p) + p.a + p.b;
  const top = gus.centerHeight(p, p.dMax) + p.h;
  const extent = Math.max(reach, top) * 0.95;
  const floor = -0.14 * extent;
  const links: SceneLink[] = [{ from: pose.hub, to: pose.effector, kind: 'tool' }];
  const joints: SceneJoint[] = [];
  const gears: SceneGear[] = [];
  pose.arms.forEach((a, i) => {
    links.push(
      { from: { ...a.base, z: floor }, to: a.base, kind: 'column' },
      { from: a.base, to: a.shoulder, kind: 'column' },
      { from: a.shoulder, to: a.gear1, kind: 'link' },
      { from: a.gear2, to: a.hub, kind: 'link-accent' },
      { from: a.hub, to: pose.hub, kind: 'column' },
    );
    joints.push(
      { at: a.shoulder, kind: 'revolute', axis: a.axis, label: `D${'₁₂₃'[i]}` },
      { at: a.hub, kind: 'revolute', axis: a.axis },
    );
    // Los dientes miran al otro engranaje: la parte de la línea de centros perpendicular al medio brazo.
    const gear = (at: Vec3, end: Vec3, other: Vec3, kind: LinkKind): SceneGear => {
      const dir = unit(sub(end, at));
      const c = sub(other, at);
      const k = c.x * dir.x + c.y * dir.y + c.z * dir.z;
      return { at, radius: p.g / 2, dir, side: unit(p3(c.x - k * dir.x, c.y - k * dir.y, c.z - k * dir.z)), kind };
    };
    gears.push(gear(a.gear1, a.shoulder, a.gear2, 'link'), gear(a.gear2, a.hub, a.gear1, 'link-accent'));
  });
  return {
    links, joints, gears, effector: pose.effector, target,
    plate: bedOutline(p, pose.arms.map((a) => a.base)),
    workspace: { kind: 'none' },
    extent,
    frame: { center: p3(0, 0, top * 0.4), radius: Math.max(reach, top * 0.7) * 0.95 },
    floor,
  };
}

export function model6R(p: s6r.Serial6RParams, q: s6r.Joints6R, tool = 0, target?: { at: Vec3; ok: boolean }): SceneModel {
  const f = s6r.forwardKinematics(p, q, tool);
  const o = f.frames.map(positionOf);
  const shoulderTop = p3(0, 0, p.d1);
  const a = column(f.T, 2);
  return {
    links: [
      { from: o[0], to: shoulderTop, kind: 'column' },
      { from: shoulderTop, to: o[1], kind: 'column' },
      { from: o[1], to: o[2], kind: 'link' },
      { from: o[3], to: f.wrist, kind: 'link' },
      { from: f.wrist, to: f.tip, kind: 'link-accent' },
    ],
    joints: [
      // El eje de la articulación i es z de S(i−1). J4 y J6 giran sobre su eslabón: su sitio a lo largo de él es solo dibujo.
      { at: o[0], kind: 'base', axis: Z, label: 'J1' },
      { at: o[1], kind: 'revolute', axis: column(f.frames[1], 2), label: 'J2' },
      { at: o[2], kind: 'revolute', axis: column(f.frames[2], 2), label: 'J3' },
      { at: lerp(o[2], f.wrist, 0.45), kind: 'axial', axis: column(f.frames[3], 2), label: 'J4' },
      { at: f.wrist, kind: 'revolute', axis: column(f.frames[4], 2), label: 'J5' },
      { at: lerp(f.wrist, f.tip, p.l6 / (p.l6 + tool)), kind: 'axial', axis: column(f.frames[5], 2), label: 'J6' },
    ],
    effector: f.tip,
    // La herramienta apunta al revés de a (a va de la brida hacia la muñeca).
    toolAxis: { x: -a.x, y: -a.y, z: -a.z },
    target,
    workspace: { kind: 'none' },
    // Sin contar la herramienta: así la escena no cambia de escala al mover su deslizador.
    extent: p.a1 + p.a2 + p.l4 + p.l6,
    frame: { center: p3(0, 0, p.d1), radius: (p.a1 + p.a2 + p.l4 + p.l6) * 0.78 },
    floor: 0,
  };
}
