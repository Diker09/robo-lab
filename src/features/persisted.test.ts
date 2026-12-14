import { describe, expect, it } from 'vitest';
import { DEFAULT_PARAMS, sanitizeLabParams } from './lab/labState';
import { sanitizeRobots } from './myrobots/MyRobots';
import { EMPTY_PROGRESS, markProgress, normalizeProgress } from './progress';

describe('progreso', () => {
  it('marca una lección una sola vez', () => {
    const a = markProgress(EMPTY_PROGRESS, 'lessonsRead', 'fk-2r');
    expect(a.lessonsRead).toEqual(['fk-2r']);
    expect(markProgress(a, 'lessonsRead', 'fk-2r')).toBe(a);
    expect(EMPTY_PROGRESS.lessonsRead).toEqual([]);
  });

  it('normaliza datos guardados incompletos o dañados', () => {
    expect(normalizeProgress(null)).toEqual(EMPTY_PROGRESS);
    expect(normalizeProgress({ lessonsRead: ['a', 'a', 3] })).toEqual({ lessonsRead: ['a'], exercisesSolved: [] });
  });
});

describe('datos guardados del laboratorio y de mis robots', () => {
  it('descarta longitudes inválidas', () => {
    expect(sanitizeLabParams({ l1: 0.5, l2: 0.2 })).toEqual({ l1: 0.5, l2: 0.2 });
    expect(sanitizeLabParams({ l1: -1, l2: 0.2 })).toEqual(DEFAULT_PARAMS);
    expect(sanitizeLabParams(undefined)).toEqual(DEFAULT_PARAMS);
  });

  it('conserva solo los robots válidos', () => {
    const ok = { id: '1', name: 'A', l1: 0.4, l2: 0.3 };
    expect(sanitizeRobots([ok, { id: '2', name: 'B', l1: 0, l2: 0.3 }, null, 'x'])).toEqual([ok]);
    expect(sanitizeRobots({})).toEqual([]);
  });
});
