/**
 * Modelo de escena 3D: traduce la salida de cada motor cinemático a segmentos, articulaciones y volúmenes
 * para dibujarlos. No calcula cinemática propia: toda posición sale de forwardKinematics del motor.
 * Sin React ni Three.js, para poder probarlo.
 *
 * Coordenadas: las del motor (Z hacia arriba, metros). La conversión al sistema de Three.js (Y hacia arriba)
 * está en toThree().
 */
import * as cart from '../../core/kinematics/cartesian';
import * as scara from '../../core/kinematics/scara';
import * as s2r from '../../core/kinematics/serial2r';
import * as s3r from '../../core/kinematics/serial3r';
import * as s6r from '../../core/kinematics/serial6r';
import { column, positionOf } from '../../core/math/homogeneous';
import type { Vec3 } from '../../core/math/vec3';

export type LinkKind = 'link' | 'link-accent' | 'column' | 'frame' | 'tool';
export type JointKind = 'revolute' | 'prismatic' | 'base';

export interface SceneLink { from: Vec3; to: Vec3; kind: LinkKind }
export interface SceneJoint { at: Vec3; kind: JointKind }

export type SceneWorkspace =
  | { kind: 'ring'; rMin: number; rMax: number; z: number }
  | { kind: 'cylinder'; rMin: number; rMax: number; zMin: number; zMax: number }
  | { kind: 'box'; min: Vec3; max: Vec3 }
  /** Sin volumen dibujado: el espacio de trabajo real del 6R no se reduce a una figura simple. */
  | { kind: 'none' };

export interface SceneModel {
  links: SceneLink[];
  joints: SceneJoint[];
  effector: Vec3;
  /** Dirección de la herramienta en el plano XY (ángulo desde +X), si la arquitectura la tiene. */
  toolAngle?: number;
  /** Dirección 3D de la herramienta (unitaria), para brazos espaciales. */
  toolAxis?: Vec3;
  target?: { at: Vec3; ok: boolean };
  workspace: SceneWorkspace;
  /** Tamaño característico de la escena, para la cámara, la cuadrícula y el grosor de los eslabones. */
  extent: number;
}

const p3 = (x: number, y: number, z = 0): Vec3 => ({ x, y, z });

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
    joints: [{ at: base, kind: 'base' }, { at: elbow, kind: 'revolute' }],
    effector: eff,
    target: target ? { at: p3(target.x, target.y), ok: target.ok } : undefined,
    workspace: { kind: 'ring', rMin: ws.rMin, rMax: ws.rMax, z: 0 },
    extent: ws.rMax,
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
    joints: [{ at: base, kind: 'base' }, { at: j2, kind: 'revolute' }, { at: j3, kind: 'revolute' }],
    effector: eff,
    toolAngle: f.phi,
    target: target ? { at: p3(target.x, target.y), ok: target.ok } : undefined,
    workspace: { kind: 'ring', rMin: ws.rMin, rMax: ws.rMax, z: 0 },
    extent: ws.rMax,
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
    joints: [{ at: f.base, kind: 'base' }, { at: f.shoulder, kind: 'revolute' }, { at: f.elbow, kind: 'revolute' }, { at: f.quill, kind: 'prismatic' }],
    effector: f.effector,
    toolAngle: f.psi,
    target,
    workspace: { kind: 'cylinder', ...ws },
    extent: Math.max(ws.rMax, p.h + p.dMax * 0.5),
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
    joints: [{ at: bridgeL, kind: 'prismatic' }, { at: carriage, kind: 'prismatic' }],
    effector: e,
    target,
    workspace: { kind: 'box', min, max },
    extent: Math.max(span, top),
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
      { at: o[0], kind: 'base' },
      { at: o[1], kind: 'revolute' },
      { at: o[2], kind: 'revolute' },
      { at: f.wrist, kind: 'revolute' },
    ],
    effector: f.tip,
    // La herramienta apunta al revés de a (a va de la brida hacia la muñeca).
    toolAxis: { x: -a.x, y: -a.y, z: -a.z },
    target,
    workspace: { kind: 'none' },
    extent: p.a1 + p.a2 + p.l4 + p.l6 + tool,
  };
}
