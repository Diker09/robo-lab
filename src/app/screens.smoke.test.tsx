/**
 * Prueba de humo de la interfaz: cada pantalla se renderiza sin lanzar errores
 * y muestra su contenido clave. No reemplaza una revisión visual en navegador.
 */
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Academy } from '../features/academy/Academy';
import { Dashboard } from '../features/dashboard/Dashboard';
import { Evaluation } from '../features/evaluation/Evaluation';
import { Explorer } from '../features/explorer/Explorer';
import { Lab } from '../features/lab/Lab';
import { Lab2R } from '../features/lab/Lab2R';
import { Lab3R } from '../features/lab/Lab3R';
import { LabCartesian } from '../features/lab/LabCartesian';
import { LabGus } from '../features/lab/LabGus';
import { LabDelta } from '../features/lab/LabDelta';
import { LabEpson } from '../features/lab/LabEpson';
import { LabScara } from '../features/lab/LabScara';
import { MyRobots } from '../features/myrobots/MyRobots';

const go = () => {};

describe('pantallas', () => {
  it.each([
    ['Inicio', () => <Dashboard go={go} />, 'Abrir el laboratorio'],
    ['Inicio (colores)', () => <Dashboard go={go} />, 'Tus colores'],
    ['Academia', () => <Academy go={go} />, 'Cinemática directa del brazo 2R'],
    ['Laboratorio', () => <Lab />, 'No es una simulación física'],
    ['Laboratorio 2R', () => <Lab2R />, 'Vista 3D'],
    ['Laboratorio 3R', () => <Lab3R />, 'No es una simulación física'],
    ['Laboratorio SCARA', () => <LabScara />, 'No es una simulación física'],
    ['Laboratorio cartesiano', () => <LabCartesian />, 'No es una simulación física'],
    ['Laboratorio GUS Simpson', () => <LabGus />, 'no son las de BRAD-4'],
    ['Laboratorio Delta invertido', () => <LabDelta />, 'radio de la plataforma'],
    ['Medidas del 3R', () => <Lab3R />, 'Restablecer'],
    ['Laboratorio Epson C3', () => <LabEpson />, 'EPSON C3-A601S'],
    ['Arquitecturas', () => <Explorer go={go} />, 'BRAD-4 es distinto'],
    ['Mis robots', () => <MyRobots go={go} />, 'Exportar'],
    ['Evaluación', () => <Evaluation />, 'Comprobar'],
    ['Evaluación (curso de manipuladores)', () => <Evaluation />, 'Centro de la muñeca'],
    ['Academia (curso de manipuladores)', () => <Academy go={go} />, 'La convención de Denavit-Hartenberg'],
    ['Academia (contenido privado)', () => <Academy go={go} />, 'Importar paquete'],
  ])('%s se renderiza', (_n, el, text) => {
    const html = renderToString(el());
    expect(html).toContain(text);
    expect(html).not.toContain('NaN');
  });
});
