import type { GusParams } from '../kinematics/gusSimpson';

/**
 * Medidas del GUS Simpson original, en metros. No son las de BRAD-4.
 * Fuente: github.com/NicholasSeward/ConceptFORGE, revisión cc9d8b2, carpeta «GUS Simpson».
 */
export const GUS_SIMPSON: GusParams = {
  /** «simpson segmentize.py», SIZE. Coincide con los taladros de «_TOP PLATE.ipt.step». */
  s: 0.25,
  /** «SHOULDER.ipt.step» y las tres piezas «HUB». */
  a: 0.05,
  /** «MOTOR ARM.ipt.step» y «SLAVE ARM.ipt.step». */
  b: 0.1125,
  /** Medido en «STRINGING ILLUSTRATION», con los 70 mm entre pernos como escala. */
  g: 0.1,
  /** «simpson segmentize.py», BED_Z. El original lo llama aproximado: cada máquina lo calibra. */
  h: 0.07,
  /** «simpson segmentize.py», MAX_ARM_LENGTH. También aproximado. */
  dMax: 0.3,
};
