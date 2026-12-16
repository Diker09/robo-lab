/**
 * Matrices de rotación 3×3 y transformaciones homogéneas 4×4. Sin dependencias de UI.
 * Las matrices se guardan por filas: m[fila][columna].
 */
import type { Vec3 } from './vec3';

export type Mat3 = number[][];
export type Mat4 = number[][];

export const identity4 = (): Mat4 => [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
  [0, 0, 0, 1],
];

export function mul4(a: Mat4, b: Mat4): Mat4 {
  const r: Mat4 = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[i][k] * b[k][j];
      r[i][j] = s;
    }
  return r;
}

export function mul3(a: Mat3, b: Mat3): Mat3 {
  const r: Mat3 = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) r[i][j] = a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j];
  return r;
}

export const transpose3 = (m: Mat3): Mat3 => [0, 1, 2].map((i) => [m[0][i], m[1][i], m[2][i]]);

/** Submatriz de rotación de una homogénea. */
export const rotationOf = (t: Mat4): Mat3 => [0, 1, 2].map((i) => [t[i][0], t[i][1], t[i][2]]);

/** Vector de traslación de una homogénea. */
export const positionOf = (t: Mat4): Vec3 => ({ x: t[0][3], y: t[1][3], z: t[2][3] });

/** Columna j de una matriz de rotación (o de la parte de rotación de una homogénea) como vector. */
export const column = (m: Mat3 | Mat4, j: number): Vec3 => ({ x: m[0][j], y: m[1][j], z: m[2][j] });

export function rotZ(t: number): Mat3 {
  const c = Math.cos(t);
  const s = Math.sin(t);
  return [[c, -s, 0], [s, c, 0], [0, 0, 1]];
}

export function rotY(t: number): Mat3 {
  const c = Math.cos(t);
  const s = Math.sin(t);
  return [[c, 0, s], [0, 1, 0], [-s, 0, c]];
}

export function rotX(t: number): Mat3 {
  const c = Math.cos(t);
  const s = Math.sin(t);
  return [[1, 0, 0], [0, c, -s], [0, s, c]];
}

export const cross3 = (a: Vec3, b: Vec3): Vec3 => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});

export const dot3 = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;

/** Transformación homogénea a partir de una rotación y una posición. */
export function fromRotationPosition(r: Mat3, p: Vec3): Mat4 {
  return [
    [r[0][0], r[0][1], r[0][2], p.x],
    [r[1][0], r[1][1], r[1][2], p.y],
    [r[2][0], r[2][1], r[2][2], p.z],
    [0, 0, 0, 1],
  ];
}

/** Inversa de una transformación homogénea: [Rᵀ, −Rᵀp]. */
export function invert4(t: Mat4): Mat4 {
  const rt = transpose3(rotationOf(t));
  const p = positionOf(t);
  return fromRotationPosition(rt, {
    x: -(rt[0][0] * p.x + rt[0][1] * p.y + rt[0][2] * p.z),
    y: -(rt[1][0] * p.x + rt[1][1] * p.y + rt[1][2] * p.z),
    z: -(rt[2][0] * p.x + rt[2][1] * p.y + rt[2][2] * p.z),
  });
}

/** Aplica una transformación a un punto: T·[p; 1]. */
export function transformPoint(t: Mat4, p: Vec3): Vec3 {
  return {
    x: t[0][0] * p.x + t[0][1] * p.y + t[0][2] * p.z + t[0][3],
    y: t[1][0] * p.x + t[1][1] * p.y + t[1][2] * p.z + t[1][3],
    z: t[2][0] * p.x + t[2][1] * p.y + t[2][2] * p.z + t[2][3],
  };
}

/** Ángulo (rad, 0…π) de la rotación equivalente eje-ángulo: cos θ = (traza − 1)/2. */
export function rotationAngle(r: Mat3): number {
  const c = (r[0][0] + r[1][1] + r[2][2] - 1) / 2;
  return Math.acos(Math.min(1, Math.max(-1, c)));
}
