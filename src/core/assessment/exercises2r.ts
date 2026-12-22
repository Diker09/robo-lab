/**
 * Ejercicios autocorregidos del 2R. Las respuestas se calculan con el motor
 * (no están escritas a mano), así no puede haber un "resultado inventado".
 */
import { deg2rad, rad2deg } from '../math/angles';
import { forwardKinematics, inverseKinematics, workspaceRadii, type Serial2RParams } from '../kinematics/serial2r';

export interface NumericField {
  key: string;
  label: string;
  unit: string;
  expected: number;
  tolerance: number;
}

export interface Exercise {
  id: string;
  title: string;
  statement: string;
  /** Fórmula LaTeX de apoyo (opcional). */
  hint?: string;
  fields: NumericField[];
}

/** Datos de partida; las figuras de los retos dibujan estos mismos valores. */
export const EXERCISE_2R = { params: { l1: 0.4, l2: 0.3 }, q1: 30, q2: 60, target: { x: 0.5, y: 0.2 } } as const;
const P: Serial2RParams = EXERCISE_2R.params;

export function buildExercises(): Exercise[] {
  const q = { q1: deg2rad(EXERCISE_2R.q1), q2: deg2rad(EXERCISE_2R.q2) };
  const fk = forwardKinematics(P, q).effector;
  const ws = workspaceRadii(P);
  const { target } = EXERCISE_2R;
  const ik = inverseKinematics(P, target, 'elbow-down');
  if (!ik.ok) throw new Error('Ejercicio 3 mal planteado: objetivo inalcanzable');
  return [
    {
      id: 'fk-1',
      title: 'Cinemática directa',
      statement: `Un brazo 2R tiene l₁ = ${P.l1} m y l₂ = ${P.l2} m. Con q₁ = 30° y q₂ = 60°, ¿dónde queda el efector?`,
      hint: 'x = l_1\\cos q_1 + l_2\\cos(q_1+q_2),\\quad y = l_1\\sin q_1 + l_2\\sin(q_1+q_2)',
      fields: [
        { key: 'x', label: 'x', unit: 'm', expected: fk.x, tolerance: 0.005 },
        { key: 'y', label: 'y', unit: 'm', expected: fk.y, tolerance: 0.005 },
      ],
    },
    {
      id: 'ws-1',
      title: 'Espacio de trabajo',
      statement: `Para el mismo brazo (l₁ = ${P.l1} m, l₂ = ${P.l2} m) y sin límites articulares, ¿cuáles son el radio mínimo y el máximo que alcanza el efector?`,
      hint: 'r_{\\min} = |l_1 - l_2|,\\quad r_{\\max} = l_1 + l_2',
      fields: [
        { key: 'rmin', label: 'r mín', unit: 'm', expected: ws.rMin, tolerance: 0.001 },
        { key: 'rmax', label: 'r máx', unit: 'm', expected: ws.rMax, tolerance: 0.001 },
      ],
    },
    {
      id: 'ik-1',
      title: 'Cinemática inversa',
      statement: `Mismo brazo. Lleva el efector a (x, y) = (${target.x}, ${target.y}) m con la rama codo abajo (sin q₂ ≥ 0). Da q₁ y q₂ en grados.`,
      hint: 'c_2 = \\frac{x^2+y^2-l_1^2-l_2^2}{2 l_1 l_2},\\; q_2 = \\operatorname{atan2}(\\sqrt{1-c_2^2},\\,c_2),\\; q_1 = \\operatorname{atan2}(y,x) - \\operatorname{atan2}(l_2 s_2,\\, l_1 + l_2 c_2)',
      fields: [
        { key: 'q1', label: 'q₁', unit: '°', expected: rad2deg(ik.joints.q1), tolerance: 0.5 },
        { key: 'q2', label: 'q₂', unit: '°', expected: rad2deg(ik.joints.q2), tolerance: 0.5 },
      ],
    },
  ];
}

export type FieldVerdict = 'empty' | 'invalid' | 'correct' | 'wrong';

/** Acepta coma o punto decimal. */
export function gradeField(field: NumericField, raw: string): FieldVerdict {
  const s = raw.trim().replace(',', '.');
  if (s === '') return 'empty';
  const v = Number(s);
  if (!Number.isFinite(v)) return 'invalid';
  return Math.abs(v - field.expected) <= field.tolerance ? 'correct' : 'wrong';
}
