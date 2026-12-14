import type { KeyValueStore } from '../../app/storage';
import { storage } from '../../app/storage';
import { validateParams, type Serial2RParams } from '../../core/kinematics/serial2r';

export const DEFAULT_PARAMS: Serial2RParams = { l1: 0.4, l2: 0.3 };
export const LAB_PARAMS_KEY = 'lab.params';

/** Descarta longitudes guardadas que no sirven. */
export function sanitizeLabParams(raw: unknown): Serial2RParams {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Serial2RParams;
  const p = { l1: r.l1, l2: r.l2 };
  return validateParams(p) ? p : DEFAULT_PARAMS;
}

export function saveLabParams(p: Serial2RParams, store: KeyValueStore = storage): Promise<void> {
  return store.save(LAB_PARAMS_KEY, p);
}
