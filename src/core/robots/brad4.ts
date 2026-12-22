/**
 * BRAD-4 — Robot Delta invertido de tres brazos (proyecto de grado).
 *
 * IMPORTANTE: aquí NO hay dimensiones ni topología definitivas.
 * Cada parámetro queda 'pending' hasta que se incorpore el esquema mecánico real.
 * No escribir valores supuestos en este archivo.
 */

export type ParamValue =
  | { status: 'pending'; needed: string }
  | { status: 'measured'; value: number; unit: string; source: string };

export interface DeltaInvertedSpec {
  id: 'brad-4';
  name: string;
  /** Hechos conceptuales que sí dio el autor del proyecto. */
  concept: {
    geometry: 'ground/inverted';
    support: 'base';
    motorsLocation: 'near-base';
    workspaceDirection: 'upward';
    arms: 3;
    /** Diseño en el que se basa, según el autor del proyecto. No es un Delta clásico de paralelogramos. */
    basedOn: string;
  };
  params: Record<string, { label: string; value: ParamValue }>;
  openQuestions: string[];
}

const pending = (needed: string): ParamValue => ({ status: 'pending', needed });

export const BRAD4: DeltaInvertedSpec = {
  id: 'brad-4',
  name: 'BRAD-4 · Delta invertido',
  concept: {
    geometry: 'ground/inverted',
    support: 'base',
    motorsLocation: 'near-base',
    workspaceDirection: 'upward',
    arms: 3,
    basedOn: 'GUS Simpson, de Nicholas Seward (RepRap)',
  },
  params: {
    baseRadius: { label: 'Radio de la base (centro → eje de cada motor)', value: pending('Plano de la base') },
    effectorRadius: { label: 'Radio de la plataforma móvil (centro → articulación)', value: pending('Plano del efector') },
    upperArm: { label: 'Longitud del brazo accionado', value: pending('Pieza del brazo, centro a centro') },
    forearm: { label: 'Longitud del antebrazo (paralelogramo)', value: pending('Pieza del antebrazo, centro a centro') },
    armAngles: { label: 'Ángulo entre brazos en planta', value: pending('Confirmar 120° o distinto') },
    motorAxis: { label: 'Orientación del eje de cada motor', value: pending('Esquema: tangente a la base u otra') },
    jointLimits: { label: 'Rango de giro de cada motor', value: pending('Datos del actuador y topes mecánicos') },
  },
  openQuestions: [
    '¿Qué articulaciones tiene cada brazo, de la base a la plataforma, y hacia dónde apunta cada eje?',
    '¿Qué mueve cada motor: el hombro, el codo o la distancia entre hombro y plataforma?',
    '¿La plataforma gira al desplazarse?',
    '¿Dónde se ubica el origen del sistema de coordenadas y hacia dónde apunta Z?',
    '¿Qué carga y qué área de trabajo debe cubrir el efector?',
  ],
};

export function pendingCount(spec: DeltaInvertedSpec): number {
  return Object.values(spec.params).filter((p) => p.value.status === 'pending').length;
}
