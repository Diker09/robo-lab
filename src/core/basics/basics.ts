/**
 * Cálculos de introducción a la robótica: movilidad, sensores, reductores y condiciones estáticas sencillas.
 * Fórmulas cerradas; cada función dice qué supone. Unidades SI, ángulos en radianes.
 */

const positive = (...v: number[]) => {
  if (!v.every((x) => Number.isFinite(x) && x > 0)) throw new Error('Los datos deben ser positivos');
};

/**
 * Grados de libertad de un mecanismo (Grübler-Kutzbach): M = m·(N − 1 − J) + Σfᵢ.
 * N cuenta la base; m = 3 en el plano y 6 en el espacio. Falla en mecanismos con restricciones redundantes.
 */
export function mobility(space: 3 | 6, links: number, jointFreedoms: readonly number[]): number {
  if (!Number.isInteger(links) || links < 1) throw new Error('Número de eslabones no válido');
  return space * (links - 1 - jointFreedoms.length) + jointFreedoms.reduce((a, b) => a + b, 0);
}

/** Ángulo del eje de salida por cuenta de un encoder incremental en el motor, con decodificación en cuadratura (×4). */
export function encoderResolution(pulsesPerRev: number, reduction: number): number {
  positive(pulsesPerRev, reduction);
  return (2 * Math.PI) / (4 * pulsesPerRev * reduction);
}

/** Salida de un reductor N:1 con rendimiento η: baja la velocidad y sube el par. */
export function gearOutput(torque: number, speed: number, N: number, efficiency: number): { torque: number; speed: number } {
  positive(N, efficiency);
  if (efficiency > 1) throw new Error('El rendimiento no puede superar 1');
  return { torque: torque * N * efficiency, speed: speed / N };
}

/** Empuje de cada rotor de un multirrotor en vuelo estacionario, con el peso repartido por igual. */
export function hoverThrust(mass: number, rotors: number, g = 9.81): number {
  positive(mass, rotors, g);
  return (mass * g) / rotors;
}

/** Inclinación del suelo a la que vuelca un cuerpo rígido quieto: el centro de masas llega a la vertical del borde. */
export function tippingAngle(halfBase: number, comHeight: number): number {
  positive(halfBase, comHeight);
  return Math.atan2(halfBase, comHeight);
}

/**
 * Separación mínima persona-robot, versión didáctica sin márgenes de medida ni de intrusión:
 * lo que avanza la persona mientras el sistema reacciona y para, más lo que avanza el robot al reaccionar y al frenar.
 */
export function separationDistance(p: { vHuman: number; vRobot: number; tReact: number; tStop: number; brake: number }): number {
  positive(p.vHuman, p.vRobot, p.tReact, p.tStop, p.brake);
  return p.vHuman * (p.tReact + p.tStop) + p.vRobot * p.tReact + p.brake;
}
