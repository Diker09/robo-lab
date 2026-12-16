/**
 * EPSON C3-A601S (modelo estándar S/C, montaje sobre mesa): brazo industrial de 6 ejes rotacionales con muñeca
 * esférica.
 *
 * Fuente de los datos: manual del manipulador C3 de Seiko Epson Corporation (dimensiones en las secciones 2.4.1 y
 * 2.5.1, rangos en la 2.6.1), tal como los leyó y comprobó con cotas independientes del mismo manual el informe de
 * laboratorio "Cinemática inversa del robot EPSON C3-A601S" (grupo 1380, 26/11/2026). Las longitudes se pasan aquí a
 * metros. El modelo D-H que usa el motor reproduce las cotas del manual en la posición de cero: brida en
 * (415, 0, 570) mm.
 */
import { deg2rad } from '../math/angles';
import type { Serial6RParams } from '../kinematics/serial6r';

export const EPSON_C3: Serial6RParams = {
  /** Altura del eje de J2 sobre la cara de montaje de la base (cota "320"). */
  d1: 0.32,
  /** Distancia horizontal del eje de J1 al eje de J2 (cota "100"). */
  a1: 0.1,
  /** Brazo inferior, del eje de J2 al eje de J3 (cota "250"). */
  a2: 0.25,
  /** Antebrazo, del eje de J3 al centro de la muñeca (cota "250"). */
  l4: 0.25,
  /** Del centro de la muñeca a la cara de la brida (cota "65"). */
  l6: 0.065,
  /** Rangos de J1 a J6 (manual C3, sección 2.6.1), en radianes. */
  limits: [
    [deg2rad(-170), deg2rad(170)],
    [deg2rad(-160), deg2rad(65)],
    [deg2rad(-51), deg2rad(225)],
    [deg2rad(-200), deg2rad(200)],
    [deg2rad(-135), deg2rad(135)],
    [deg2rad(-360), deg2rad(360)],
  ],
};

export const EPSON_C3_INFO = {
  name: 'EPSON C3-A601S',
  payload: 'Carga nominal 1 kg, máxima 3 kg',
  repeatability: '±0,02 mm',
  source: 'Manual del manipulador C3 (Seiko Epson), secciones 2.4.1, 2.5.1 y 2.6.1',
};
