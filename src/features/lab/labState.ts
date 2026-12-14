import { load, save } from '../../app/storage';
import type { Serial2RParams } from '../../core/kinematics/serial2r';

export const DEFAULT_PARAMS: Serial2RParams = { l1: 0.4, l2: 0.3 };

export function loadLabParams(): Serial2RParams {
  const p = load<Serial2RParams>('lab.params', DEFAULT_PARAMS);
  return p.l1 > 0 && p.l2 > 0 ? p : DEFAULT_PARAMS;
}

export function saveLabParams(p: Serial2RParams) {
  save('lab.params', p);
}
