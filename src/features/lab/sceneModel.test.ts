/**
 * La vista 3D dibuja exactamente lo que calcula el motor: se compara el modelo de escena con forwardKinematics
 * y, para el 2R, con los mismos puntos que usa la vista 2D (ArmView).
 */
import { describe, expect, it } from 'vitest';
import * as cart from '../../core/kinematics/cartesian';
import * as scara from '../../core/kinematics/scara';
import * as s2r from '../../core/kinematics/serial2r';
import * as s3r from '../../core/kinematics/serial3r';
import * as s6r from '../../core/kinematics/serial6r';
import { EPSON_C3 } from '../../core/robots/epsonC3';
import { det } from '../../core/math/vec3';
import { model2R, model3R, model6R, modelCartesian, modelScara, toThree } from './sceneModel';

describe('modelo de escena 3D', () => {
  it('2R: mismos puntos en 2D y 3D (z = 0)', () => {
    const p = { l1: 0.4, l2: 0.3 };
    for (const q of [{ q1: 0, q2: 0 }, { q1: 0.6, q2: 0.9 }, { q1: -2.1, q2: 2.8 }]) {
      const f = s2r.forwardKinematics(p, q);
      const m = model2R(p, q);
      expect(m.links[0].to).toEqual({ x: f.elbow.x, y: f.elbow.y, z: 0 });
      expect(m.effector).toEqual({ x: f.effector.x, y: f.effector.y, z: 0 });
      expect(m.workspace).toEqual({ kind: 'ring', ...s2r.workspaceRadii(p), z: 0 });
    }
  });

  it('3R: efector, articulaciones y orientación vienen del motor', () => {
    const p = { l1: 0.4, l2: 0.3, l3: 0.15 };
    const q = { q1: 0.3, q2: -1.1, q3: 0.7 };
    const f = s3r.forwardKinematics(p, q);
    const m = model3R(p, q);
    expect(m.effector).toEqual({ x: f.effector.x, y: f.effector.y, z: 0 });
    expect(m.joints[2].at).toEqual({ x: f.j3.x, y: f.j3.y, z: 0 });
    expect(m.toolAngle).toBe(f.phi);
  });

  it('Epson C3: la punta, la muñeca y la dirección de la herramienta vienen de la FK', () => {
    const q = [0.4, -0.8, -0.35, 0.2, -0.4, 0.1] as s6r.Joints6R;
    const f = s6r.forwardKinematics(EPSON_C3, q, 0.05);
    const m = model6R(EPSON_C3, q, 0.05);
    expect(m.effector).toEqual(f.tip);
    expect(m.links[4]).toEqual({ from: f.wrist, to: f.tip, kind: 'link-accent' });
    // La herramienta apunta de la muñeca hacia la punta.
    const d = Math.hypot(f.tip.x - f.wrist.x, f.tip.y - f.wrist.y, f.tip.z - f.wrist.z);
    expect(m.toolAxis!.x).toBeCloseTo((f.tip.x - f.wrist.x) / d, 12);
    expect(m.toolAxis!.z).toBeCloseTo((f.tip.z - f.wrist.z) / d, 12);
    expect(m.workspace).toEqual({ kind: 'none' });
  });

  it('Epson C3: los ejes dibujados son los que usa el jacobiano y los rotacionales son perpendiculares a su eslabón', () => {
    const q = [0.4, -0.8, -0.35, 0.2, -0.4, 0.1] as s6r.Joints6R;
    const J = s6r.jacobian(EPSON_C3, q);
    const m = model6R(EPSON_C3, q);
    expect(m.joints).toHaveLength(6);
    m.joints.forEach((j, i) => {
      expect(j.axis.x).toBeCloseTo(J[3][i], 12);
      expect(j.axis.y).toBeCloseTo(J[4][i], 12);
      expect(j.axis.z).toBeCloseTo(J[5][i], 12);
    });
    const arm = m.links[2];
    const d = [arm.to.x - arm.from.x, arm.to.y - arm.from.y, arm.to.z - arm.from.z];
    expect(d[0] * m.joints[1].axis.x + d[1] * m.joints[1].axis.y + d[2] * m.joints[1].axis.z).toBeCloseTo(0, 12);
    // Alargar la herramienta no cambia la escala de la escena.
    expect(model6R(EPSON_C3, q, 0.15).extent).toBe(m.extent);
  });

  it('SCARA: la punta y los ejes coinciden con la FK', () => {
    const p = { l1: 0.4, l2: 0.3, h: 0.5, dMin: 0, dMax: 0.2 };
    const q = { q1: 0.5, q2: 1.2, d3: 0.12, q4: -0.4 };
    const f = scara.forwardKinematics(p, q);
    const m = modelScara(p, q);
    expect(m.effector).toEqual(f.effector);
    expect(m.links[1]).toEqual({ from: f.shoulder, to: f.elbow, kind: 'link' });
    expect(m.toolAngle).toBe(f.psi);
  });

  it('Cartesiano: la punta coincide con la FK y la caja con el espacio de trabajo', () => {
    const p = { origin: { x: 0, y: 0, z: 0.05 }, stroke: { x: 0.5, y: 0.4, z: 0.3 } };
    const q = { d1: 0.2, d2: 0.35, d3: 0.1 };
    const m = modelCartesian(p, q);
    expect(m.effector).toEqual(cart.forwardKinematics(p, q).effector);
    expect(m.workspace).toEqual({ kind: 'box', ...cart.workspaceBox(p) });
  });

  it('toThree es una rotación propia: conserva distancias y la orientación (det = +1)', () => {
    const cols = [toThree({ x: 1, y: 0, z: 0 }), toThree({ x: 0, y: 1, z: 0 }), toThree({ x: 0, y: 0, z: 1 })];
    const M = [0, 1, 2].map((r) => cols.map((c) => c[r]));
    expect(det(M)).toBeCloseTo(1, 12);
    expect(toThree({ x: 0, y: 0, z: 2 })).toEqual([0, 2, -0]);
  });
});
