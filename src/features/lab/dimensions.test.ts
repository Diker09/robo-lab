import { describe, expect, it } from 'vitest';
import { forwardKinematics, validateParams } from '../../core/kinematics/deltaInverted';
import { deg2rad } from '../../core/math/angles';
import { sanitizeDims } from './dimensions';
import { forwardKinematics as fkGus, validateParams as okGus } from '../../core/kinematics/gusSimpson';
import { dist3 } from '../../core/math/vec3';
import { GUS_SIMPSON } from '../../core/robots/gusSimpson';
import { homeOfGus } from './LabGus';
import { homeOf, PARAMS_DELTA } from './LabDelta';
import { modelDelta, modelGus } from './sceneModel';

describe('medidas editables', () => {
  it('descarta medidas guardadas incompletas, absurdas o imposibles', () => {
    const ok = { R: 0.2, r: 0.04, L: 0.2, l: 0.4 };
    expect(sanitizeDims({ ...ok, extra: 1 }, PARAMS_DELTA, validateParams)).toEqual(ok);
    for (const bad of [null, { R: 0.2 }, { ...ok, L: '0.2' }, { ...ok, l: 400 }, { ...ok, R: 5 }]) {
      expect(sanitizeDims(bad, PARAMS_DELTA, validateParams)).toBe(PARAMS_DELTA);
    }
  });

  it('delta: la postura de inicio existe con cualquier medida válida', () => {
    const v = [0.03, 0.1, 0.25, 0.6];
    let n = 0;
    for (const R of v) for (const r of v) for (const L of v) for (const l of v) {
      const p = { R, r, L, l };
      if (!validateParams(p)) continue;
      n++;
      expect(forwardKinematics(p, homeOf(p).map(deg2rad) as [number, number, number]).ok, JSON.stringify(p)).toBe(true);
    }
    expect(n).toBeGreaterThan(150);
  });

  it('delta: la escena dibuja los puntos del motor', () => {
    const f = forwardKinematics(PARAMS_DELTA, [0.4, 0.8, 0.6]);
    if (!f.ok) throw new Error();
    const m = modelDelta(PARAMS_DELTA, f.pose);
    expect(m.effector).toEqual(f.pose.effector);
    expect(m.links.filter((l) => l.kind === 'link').map((l) => l.to)).toEqual(f.pose.elbows);
    expect(m.links.filter((l) => l.kind === 'rod')).toHaveLength(6);
  });

  it('GUS: la postura de inicio existe con cualquier medida válida', () => {
    let n = 0;
    for (const s of [0.05, 0.25, 0.5]) for (const b of [0.05, 0.12, 0.3]) for (const g of [0.02, 0.1, 0.3]) for (const h of [0, 0.07, 0.3]) for (const k of [0.3, 0.8, 1]) {
      const p = { s, a: 0.05, b, g, h, dMax: g + 2 * b * k };
      if (!okGus(p)) continue;
      n++;
      expect(fkGus(p, homeOfGus(p)).ok, JSON.stringify(p)).toBe(true);
    }
    expect(n).toBeGreaterThan(60);
  });

  it('GUS: la escena dibuja los puntos del motor y los engranajes se tocan sin solaparse', () => {
    const f = fkGus(GUS_SIMPSON, [0.21, 0.27, 0.23]);
    if (!f.ok) throw new Error(f.reason);
    const m = modelGus(GUS_SIMPSON, f.pose);
    expect(m.effector).toEqual(f.pose.effector);
    expect(m.links.filter((l) => l.kind === 'link').map((l) => l.to)).toEqual(f.pose.arms.map((a) => a.gear1));
    for (let i = 0; i < 6; i += 2) {
      const [a, b] = [m.gears![i], m.gears![i + 1]];
      expect(a.radius + b.radius).toBeCloseTo(dist3(a.at, b.at), 12);
      // Los dientes de cada medio engranaje miran al otro: el punto de contacto cae en la mitad dentada.
      for (const [x, y] of [[a, b], [b, a]]) expect((y.at.x - x.at.x) * x.side.x + (y.at.y - x.at.y) * x.side.y + (y.at.z - x.at.z) * x.side.z).toBeGreaterThan(0);
    }
  });
});
