import { validateParams } from '../../core/kinematics/serial2r';

export const ROBOTS_KEY = 'robots.2r';

export interface Saved2R { id: string; name: string; l1: number; l2: number }

/** Conserva solo los diseños guardados que siguen siendo válidos. */
export function sanitizeRobots(raw: unknown): Saved2R[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((r): r is Saved2R =>
    !!r && typeof r === 'object' && typeof r.id === 'string' && typeof r.name === 'string'
    && validateParams({ l1: r.l1, l2: r.l2 }));
}
