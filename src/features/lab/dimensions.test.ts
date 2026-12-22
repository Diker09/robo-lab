import { describe, expect, it } from 'vitest';
import { forwardKinematics, validateParams } from '../../core/kinematics/deltaInverted';
import { deg2rad } from '../../core/math/angles';
import { sanitizeDims } from './dimensions';
import { homeOf, PARAMS_DELTA } from './LabDelta';
import { modelDelta } from './sceneModel';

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
});
