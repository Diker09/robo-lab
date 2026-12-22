/**
 * BRAD-4 — Robot Delta invertido de tres brazos (proyecto de grado).
 *
 * IMPORTANTE: aquí NO hay dimensiones ni topología definitivas. Los parámetros son los del modelo del GUS Simpson
 * (src/core/kinematics/gusSimpson.ts); las medidas del original no se copian aquí.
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
    shoulderSpacing: { label: 's · distancia entre los ejes verticales de dos hombros', value: pending('Plano de la base') },
    axisOffset: { label: 'a · separación entre el eje vertical y el horizontal, en el hombro y en el cubo', value: pending('Piezas del hombro y del cubo') },
    halfArm: { label: 'b · medio brazo, del centro del engranaje al eje del extremo', value: pending('Piezas del brazo, centro a centro') },
    gearDistance: { label: 'g · distancia entre los centros de los engranajes del codo', value: pending('Codo armado, centro a centro') },
    hubHeight: { label: 'h · altura del eje del cubo sobre el del hombro, con la herramienta en la cama', value: pending('Medida en el robot armado') },
    maxLength: { label: 'D máx · longitud del brazo extendido', value: pending('Tope del codo, medido en el robot') },
    jointLimits: { label: 'Recorrido de cada motor', value: pending('Datos del actuador y del cable') },
  },
  openQuestions: [
    '¿BRAD-4 conserva el codo de dos engranajes y cable del GUS Simpson, o cambia el mecanismo?',
    '¿El hombro y el cubo tienen la misma separación entre ejes? Si no, no se cancelan y hace falta otro modelo.',
    '¿Los tres brazos están a 120° y los hombros a la misma altura?',
    '¿A qué brazo va unida la herramienta? Gira con él al desplazarse.',
    '¿Dónde se ubica el origen del sistema de coordenadas y hacia dónde apunta Z?',
    '¿Qué carga y qué área de trabajo debe cubrir el efector?',
  ],
};

export function pendingCount(spec: DeltaInvertedSpec): number {
  return Object.values(spec.params).filter((p) => p.value.status === 'pending').length;
}
