/**
 * Catálogo de arquitecturas robóticas.
 * Cada arquitectura tendrá su PROPIO motor matemático en src/core/kinematics/<id>.ts.
 * Nunca se reutiliza un algoritmo de otra arquitectura por comodidad.
 */

export type ArchitectureFamily = 'serial' | 'parallel' | 'cartesian' | 'mobile' | 'custom';
export type ArchitectureStatus = 'available' | 'planned' | 'waiting-data';

export interface ArchitectureInfo {
  id: string;
  name: string;
  family: ArchitectureFamily;
  /** Grados de libertad típicos de la configuración de referencia (null si depende del diseño). */
  dof: number | null;
  status: ArchitectureStatus;
  /** Versión del roadmap en la que se planea su primer motor cinemático. */
  plannedVersion: string;
  /** Qué modelo matemático le corresponde (no se comparte entre familias). */
  model: string;
  summary: string;
  /** Módulo del motor, si existe. */
  engine?: string;
}

export const ARCHITECTURES: readonly ArchitectureInfo[] = [
  {
    id: 'serial-2r',
    name: 'Serial planar 2R',
    family: 'serial',
    dof: 2,
    status: 'available',
    plannedVersion: '0.1',
    model: 'FK trigonométrica, IK analítica de dos ramas, jacobiano 2×2',
    summary: 'Dos eslabones en un plano. Es la base para entender cinemática directa, inversa y singularidades.',
    engine: 'src/core/kinematics/serial2r.ts',
  },
  {
    id: 'serial-3r',
    name: 'Serial planar 3R',
    family: 'serial',
    dof: 3,
    status: 'available',
    plannedVersion: '0.3',
    model: 'FK por composición de eslabones; IK analítica de la pose (x, y, φ) por punto de muñeca, dos ramas; jacobiano 3×3',
    summary: 'Agrega orientación del efector en el plano y el primer caso de redundancia.',
    engine: 'src/core/kinematics/serial3r.ts',
  },
  {
    id: 'serial-6r',
    name: 'Serial espacial 6R',
    family: 'serial',
    dof: 6,
    status: 'available',
    plannedVersion: '0.6',
    model: 'Denavit-Hartenberg clásico, matrices homogéneas 4×4; IK cerrada por desacoplo (muñeca esférica) con 8 soluciones y rangos; jacobiano geométrico 6×6',
    summary: 'Brazo industrial de seis ejes. En el laboratorio, el EPSON C3-A601S con sus medidas y rangos del manual.',
    engine: 'src/core/kinematics/serial6r.ts',
  },
  {
    id: 'scara',
    name: 'SCARA',
    family: 'serial',
    dof: 4,
    status: 'available',
    plannedVersion: '0.3',
    model: 'RRPR: IK horizontal propia de dos ramas + eje prismático vertical lineal + giro de herramienta; jacobiano 4×4',
    summary: 'Rígido en Z y compliante en el plano. Muy usado en ensamble.',
    engine: 'src/core/kinematics/scara.ts',
  },
  {
    id: 'cartesian',
    name: 'Cartesiano (gantry)',
    family: 'cartesian',
    dof: 3,
    status: 'available',
    plannedVersion: '0.3',
    model: 'Tres ejes prismáticos ortogonales; FK e IK lineales con límites de carrera; jacobiano identidad',
    summary: 'Como una impresora 3D o una CNC. Cinemática trivial, buen punto de comparación.',
    engine: 'src/core/kinematics/cartesian.ts',
  },
  {
    id: 'delta',
    name: 'Delta convencional',
    family: 'parallel',
    dof: 3,
    status: 'planned',
    plannedVersion: '0.5',
    model: 'Cadena cerrada de 3 brazos; IK analítica por intersección esfera-círculo, FK por intersección de tres esferas',
    summary: 'Robot paralelo colgado, rápido, para pick-and-place.',
  },
  {
    id: 'gus-simpson',
    name: 'GUS Simpson (delta invertido)',
    family: 'parallel',
    dof: 3,
    status: 'available',
    plannedVersion: '0.6.5',
    model: 'Tres brazos de longitud variable con codo de engranajes; IK cerrada por brazo, FK por intersección de tres esferas, jacobiano 3×3',
    summary: 'El diseño de Nicholas Seward en el que se basa BRAD-4, con sus medidas originales y editables. Solo usa articulaciones de giro, sin paralelogramos.',
    engine: 'src/core/kinematics/gusSimpson.ts',
  },
  {
    id: 'delta-inverted',
    name: 'Delta invertido clásico',
    family: 'parallel',
    dof: 3,
    status: 'available',
    plannedVersion: '0.6.4',
    model: 'Tres brazos rotativos a 120° con antebrazos en paralelogramo; IK cerrada por brazo, FK por intersección de tres esferas, jacobiano 3×3',
    summary: 'El Delta de paralelogramos montado hacia arriba, con medidas editables. BRAD-4 es distinto: se basa en el GUS Simpson.',
    engine: 'src/core/kinematics/deltaInverted.ts',
  },
  {
    id: 'stewart-gough',
    name: 'Plataforma Stewart-Gough',
    family: 'parallel',
    dof: 6,
    status: 'planned',
    plannedVersion: '0.7',
    model: 'IK cerrada (longitud de cada pata); FK numérica (Newton-Raphson) con múltiples soluciones',
    summary: 'Seis actuadores lineales. Simuladores de vuelo y posicionadores de precisión.',
  },
  {
    id: 'differential-drive',
    name: 'Móvil diferencial',
    family: 'mobile',
    dof: 3,
    status: 'planned',
    plannedVersion: '0.6',
    model: 'Modelo cinemático no holónomo (unicycle); integración de odometría',
    summary: 'Dos ruedas motrices. Primer contacto con restricciones no holónomas.',
  },
  {
    id: 'custom',
    name: 'Arquitectura personalizada',
    family: 'custom',
    dof: null,
    status: 'planned',
    plannedVersion: '0.8',
    model: 'Cadena serial descrita por el usuario (DH); las paralelas personalizadas requieren modelo propio',
    summary: 'Diseña tu propia cadena y estudia su cinemática.',
  },
];

export function getArchitecture(id: string): ArchitectureInfo | undefined {
  return ARCHITECTURES.find((a) => a.id === id);
}
