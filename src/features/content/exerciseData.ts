/**
 * Datos de partida de los ejercicios del curso de manipuladores (ángulos en grados, longitudes en metros).
 * Los usan el cálculo de las respuestas (manipuladores.ts) y las figuras, para que no puedan discrepar.
 */
export const EX = {
  tr1: { yaw: 30, origin: { x: 1, y: 0.5, z: 0 }, p: { x: 0.3, y: 0.1, z: 0.2 } },
  tr2: { roll: 90, origin: { x: 0, y: 1, z: 2 }, p: { x: 1, y: 1, z: 1 } },
  tr3: { yaw: 90, roll: 90 },
  dh1: { theta: 30, d: 0.2, a: 0.5, alpha: 90 },
  /** Brazo 2R de los ejercicios de DH y jacobiano. */
  arm2r: { l1: 0.4, l2: 0.3, q1: 30, q2: 60 },
  fk1: { tool: 0.1 },
  fk2: { q: [90, 0, 0, 0, 0, 0] },
  fk3: { q: [0, -45, 30, 0, 45, 0] },
  ik: { pos: { x: 0.35, y: 0.15, z: 0.2 }, heading: 0, tilt: 90, roll: 0 },
  jac1: { qd: [0.5, -0.2] },
  jac2: { F: [0, 10] },
  din: { m: 2, l: 0.5 },
  din2: { payload: 1, q: 30, qdd: 3 },
  din3: { tauMax: 12 },
  tray1: { q0: 20, qf: 75, tf: 4, t: 1 },
  tray3: { q0: 0, qf: 60, tf: 3 },
  ctl2: { J: 0.2, b: 0, kp: 20, kd: 1 },
  ctl3: { jm: 0.002, jl: 0.5, N: 50 },
} as const;
