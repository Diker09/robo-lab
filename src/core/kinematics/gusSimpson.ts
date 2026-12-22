/**
 * GUS Simpson (Nicholas Seward, ConceptFORGE): tres brazos de longitud variable que salen de la base y sostienen el
 * cabezal desde fuera y por encima de la cama. No es un Delta de paralelogramos.
 *
 * Fuente: github.com/NicholasSeward/ConceptFORGE, revisión cc9d8b2, carpeta «GUS Simpson». Se han usado hechos y
 * cotas; el código es propio. Qué sale de cada archivo:
 *  - «simpson segmentize.py»: el control manda tres longitudes hombro–cubo y la posición es la intersección de tres
 *    esferas con centro en los hombros. De ahí salen también 250 mm entre hombros, unos 70 mm de altura y unos
 *    300 mm de longitud máxima.
 *  - STEP de SHOULDER y HUB: cada pieza tiene un eje vertical y otro horizontal, separados 50 mm.
 *  - STEP de MOTOR ARM y SLAVE ARM: 112.5 mm del centro del engranaje al eje del extremo.
 *  - «STRINGING ILLUSTRATION»: en el codo, dos medios engranajes iguales ruedan uno sobre otro, unidos por cable.
 *    Medidos en el dibujo, sus centros quedan a 100 mm.
 *
 * Deducción propia (comprobada en las pruebas):
 *  - Hombro y cubo se desplazan lo mismo y hacia el mismo lado, así que los 50 mm se cancelan: la distancia entre
 *    ejes horizontales es la que hay entre los ejes verticales, más la altura.
 *  - Los engranajes son iguales, así que las dos mitades del brazo giran lo mismo: D = g + 2·b·sin β, con β = 0 plegado.
 *  - Los ejes horizontales de cada brazo son paralelos y el cubo no se inclina. Sus tres piezas giran por separado
 *    alrededor del eje vertical, cada una con su brazo; la boquilla va fija a una de ellas.
 *
 * Origen en el centro de la cama; Z hacia arriba; metros y radianes. Los hombros se sitúan a la altura de la cama:
 * es una convención, porque solo cuenta la suma P.z + h.
 *
 * Alcance del modelo: solo geometría. No incluye choques entre brazos, holguras, tensión del cable, masas ni fuerzas.
 */
import { cross3, dot3 } from '../math/homogeneous';
import type { Vec3 } from '../math/vec3';

export interface GusParams {
  /** Distancia entre ejes verticales de dos hombros (lado del triángulo de la base). */
  s: number;
  /** Separación entre el eje vertical y el horizontal, igual en el hombro y en el cubo. */
  a: number;
  /** Medio brazo: del centro del engranaje al eje de su extremo. */
  b: number;
  /** Distancia entre los centros de los dos engranajes del codo. */
  g: number;
  /** Altura del eje horizontal del cubo sobre el del hombro cuando la boquilla toca la cama. */
  h: number;
  /** Longitud máxima del brazo, de eje a eje. */
  dMax: number;
}

/** Longitud de cada brazo, del eje horizontal del hombro al del cubo. Es lo que controla cada motor. */
export type JointsGus = [number, number, number];

export interface ArmGus {
  /** Eje vertical del hombro, a la altura del eje horizontal. */
  base: Vec3;
  /** Eje horizontal del hombro. */
  shoulder: Vec3;
  /** Centro del engranaje del lado del hombro y del lado del cubo. */
  gear1: Vec3;
  gear2: Vec3;
  /** Eje horizontal del cubo. */
  hub: Vec3;
  /** Dirección de los ejes horizontales (unitaria). */
  axis: Vec3;
  /** Giro del brazo sobre el eje vertical, desde +X. */
  yaw: number;
  /** Giro de cada mitad desde la postura plegada: 0 plegado, 90° recto. */
  beta: number;
}

export interface PoseGus {
  /** Punta de la boquilla. */
  effector: Vec3;
  /** Eje vertical del cubo, a la altura de los ejes horizontales. */
  hub: Vec3;
  arms: ArmGus[];
}

export type FKGusResult =
  | { ok: true; pose: PoseGus }
  | { ok: false; reason: 'invalid-params' | 'no-assembly' | 'below-bed' }
  | { ok: false; reason: 'length-limit'; arms: number[] };
export type IKGusResult =
  | { ok: true; joints: JointsGus }
  | { ok: false; reason: 'invalid-params' | 'below-bed' }
  | { ok: false; reason: 'out-of-reach'; arms: number[] };

const ARMS = [0, 1, 2] as const;
const EPS = 1e-9;
/** Posición de cada hombro, en el mismo orden y con la misma orientación que el programa original. */
const PHI = [-150, -30, 90].map((d) => (d * Math.PI) / 180);

/** Radio de la circunferencia que pasa por los tres ejes verticales. */
export const baseRadius = (p: GusParams): number => p.s / Math.sqrt(3);

/** Altura de la boquilla en el centro con los tres brazos a la misma longitud D. */
export const centerHeight = (p: GusParams, D: number): number => Math.sqrt(D * D - baseRadius(p) ** 2) - p.h;

/** Medidas con las que el brazo se puede plegar y extender, y la boquilla llega al centro de la cama. */
export function validateParams(p: GusParams): boolean {
  return [p.s, p.b, p.g, p.dMax].every((v) => Number.isFinite(v) && v > 0)
    && [p.a, p.h].every((v) => Number.isFinite(v) && v >= 0)
    && p.dMax > p.g && p.dMax <= p.g + 2 * p.b
    && p.dMax > Math.hypot(baseRadius(p), p.h);
}

const basePoint = (p: GusParams, i: number): Vec3 =>
  ({ x: baseRadius(p) * Math.cos(PHI[i]), y: baseRadius(p) * Math.sin(PHI[i]), z: 0 });

/** Del eje del hombro al del cubo: los desplazamientos `a` se cancelan. */
function span(p: GusParams, i: number, P: Vec3): Vec3 {
  const B = basePoint(p, i);
  return { x: P.x - B.x, y: P.y - B.y, z: P.z + p.h };
}

const outOfRange = (p: GusParams, q: readonly number[]) =>
  ARMS.filter((i) => !(q[i] >= p.g - EPS && q[i] <= p.dMax + EPS));

function armAt(p: GusParams, i: number, D: number, P: Vec3): ArmGus {
  const base = basePoint(p, i);
  const v = span(p, i, P);
  const flat = Math.hypot(v.x, v.y);
  // Con el cubo justo encima del hombro el giro no está definido; se deja mirando al centro.
  const yaw = flat > EPS ? Math.atan2(v.y, v.x) : PHI[i] + Math.PI;
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const beta = Math.asin(Math.min(1, Math.max(0, (D - p.g) / (2 * p.b))));
  // Plano vertical del brazo: r a lo largo de su giro, z hacia arriba. El codo queda hacia fuera y hacia arriba.
  const [er, ez] = [flat / D, v.z / D];
  const at = (r: number, z: number): Vec3 => ({ x: base.x + c * r, y: base.y + s * r, z });
  const along = p.b * Math.sin(beta);
  const out = p.b * Math.cos(beta);
  const point = (d: number, n: number) => at(-p.a + d * er - n * ez, d * ez + n * er);
  return {
    base, shoulder: point(0, 0), gear1: point(along, out), gear2: point(along + p.g, out), hub: point(D, 0),
    axis: { x: -s, y: c, z: 0 }, yaw, beta,
  };
}

/** FK: intersección de tres esferas con centro bajo los hombros (a −h) y radio D_i; se toma la de arriba. */
export function forwardKinematics(p: GusParams, q: JointsGus): FKGusResult {
  if (!validateParams(p)) return { ok: false, reason: 'invalid-params' };
  const arms = outOfRange(p, q);
  if (arms.length) return { ok: false, reason: 'length-limit', arms };
  // Los centros están a la misma altura y a la misma distancia del origen: al restar esferas, z se elimina y queda
  // (B_j − B_0)·P = (D_0² − D_j²)/2, dos ecuaciones lineales en x, y.
  const [B0, B1, B2] = ARMS.map((i) => basePoint(p, i));
  const k1 = (q[0] ** 2 - q[1] ** 2) / 2;
  const k2 = (q[0] ** 2 - q[2] ** 2) / 2;
  const [a1, b1, a2, b2] = [B1.x - B0.x, B1.y - B0.y, B2.x - B0.x, B2.y - B0.y];
  const d = a1 * b2 - a2 * b1;
  const x = (k1 * b2 - k2 * b1) / d;
  const y = (a1 * k2 - a2 * k1) / d;
  const z2 = q[0] ** 2 - (x - B0.x) ** 2 - (y - B0.y) ** 2;
  if (z2 < -EPS * p.dMax ** 2) return { ok: false, reason: 'no-assembly' };
  const effector = { x, y, z: Math.sqrt(Math.max(0, z2)) - p.h };
  if (effector.z < -EPS) return { ok: false, reason: 'below-bed' };
  return {
    ok: true,
    pose: { effector, hub: { ...effector, z: effector.z + p.h }, arms: ARMS.map((i) => armAt(p, i, q[i], effector)) },
  };
}

/** IK: cada longitud es la distancia de la boquilla al centro de su esfera. Solución única. */
export function inverseKinematics(p: GusParams, P: Vec3): IKGusResult {
  if (!validateParams(p)) return { ok: false, reason: 'invalid-params' };
  if (P.z < -EPS) return { ok: false, reason: 'below-bed' };
  const joints = ARMS.map((i) => { const v = span(p, i, P); return Math.hypot(v.x, v.y, v.z); }) as JointsGus;
  const arms = outOfRange(p, joints);
  return arms.length ? { ok: false, reason: 'out-of-reach', arms } : { ok: true, joints };
}

const directions = (p: GusParams, P: Vec3): Vec3[] => ARMS.map((i) => {
  const v = span(p, i, P);
  const n = Math.hypot(v.x, v.y, v.z);
  return { x: v.x / n, y: v.y / n, z: v.z / n };
});

/**
 * Jacobiano 3×3 ∂P/∂D (sin unidades), o null en singularidad. Derivar |P − C_i| = D_i da e_i·v = Ḋ_i, con e_i la
 * dirección del brazo; el jacobiano es la inversa de la matriz de filas e_i.
 */
export function jacobian(p: GusParams, P: Vec3): number[][] | null {
  const e = directions(p, P);
  const d = dot3(e[0], cross3(e[1], e[2]));
  if (Math.abs(d) < 1e-9) return null;
  const cols = ARMS.map((i) => cross3(e[(i + 1) % 3], e[(i + 2) % 3]));
  return (['x', 'y', 'z'] as const).map((k) => cols.map((c) => c[k] / d));
}

/**
 * Volumen que forman las tres direcciones de los brazos, de 0 a 1. En 0 están en un mismo plano y los motores no
 * pueden sostener el cabezal en la dirección perpendicular; en 1 son perpendiculares entre sí.
 */
export function singularityIndex(p: GusParams, P: Vec3): number {
  const e = directions(p, P);
  return Math.abs(dot3(e[0], cross3(e[1], e[2])));
}
