import type { ReactNode } from 'react';
import { Tex } from '../../ui/Tex';

export interface Lesson {
  id: string;
  title: string;
  minutes: number;
  body?: ReactNode;
}

export interface Course {
  id: string;
  title: string;
  summary: string;
  lessons: Lesson[];
}

export const COURSES: Course[] = [
  {
    id: 'cinematica-basica',
    title: 'Fundamentos de cinemática',
    summary: 'Del brazo de dos eslabones al jacobiano. Cada fórmula se puede comprobar en el laboratorio.',
    lessons: [
      {
        id: 'fk-2r',
        title: 'Cinemática directa del brazo 2R',
        minutes: 8,
        body: (
          <>
            <p>
              La cinemática directa responde: si conozco los ángulos de las articulaciones, ¿dónde está el efector?
              En el brazo planar 2R hay dos eslabones de longitudes <Tex math="l_1" /> y <Tex math="l_2" />.
              El ángulo <Tex math="q_1" /> se mide desde el eje <Tex math="x" /> y <Tex math="q_2" /> es relativo al
              primer eslabón.
            </p>
            <p>El codo queda en la punta del primer eslabón y el efector suma el segundo:</p>
            <Tex block math="x = l_1\cos q_1 + l_2\cos(q_1+q_2)" />
            <Tex block math="y = l_1\sin q_1 + l_2\sin(q_1+q_2)" />
            <p>
              Ejemplo: con <Tex math="l_1 = l_2 = 1" />, <Tex math="q_1 = 0" /> y <Tex math="q_2 = 90^\circ" /> el
              efector queda en <Tex math="(1,\,1)" />. Compruébalo moviendo los deslizadores del laboratorio.
            </p>
          </>
        ),
      },
      {
        id: 'ik-2r',
        title: 'Cinemática inversa: dos soluciones',
        minutes: 10,
        body: (
          <>
            <p>
              La pregunta inversa es: quiero el efector en <Tex math="(x,y)" />, ¿qué ángulos necesito? Por la ley de
              cosenos sobre el triángulo base, codo y efector:
            </p>
            <Tex block math="c_2 = \cos q_2 = \frac{x^2 + y^2 - l_1^2 - l_2^2}{2\,l_1 l_2}" />
            <p>
              Solo hay solución si <Tex math="|c_2| \le 1" />, que equivale a
              <Tex math="\;|l_1 - l_2| \le \sqrt{x^2+y^2} \le l_1 + l_2" />: ese anillo es el espacio de trabajo.
              Dentro de él hay dos soluciones, una por cada signo de <Tex math="\sin q_2" />:
            </p>
            <Tex block math="q_2 = \operatorname{atan2}\!\left(\pm\sqrt{1-c_2^2},\; c_2\right)" />
            <Tex block math="q_1 = \operatorname{atan2}(y,x) - \operatorname{atan2}\!\left(l_2\sin q_2,\; l_1 + l_2\cos q_2\right)" />
            <p>
              Usar <Tex math="\operatorname{atan2}" /> y no <Tex math="\arccos" /> evita perder el cuadrante. En el
              laboratorio, cambia entre "codo abajo" y "codo arriba" con el mismo objetivo y verás las dos posturas.
            </p>
          </>
        ),
      },
      {
        id: 'jacobiano-2r',
        title: 'Jacobiano y singularidades',
        minutes: 10,
        body: (
          <>
            <p>
              El jacobiano relaciona velocidades articulares con la velocidad del efector:
              <Tex math="\;\dot{\mathbf{p}} = J(\mathbf{q})\,\dot{\mathbf{q}}" />. Derivando la cinemática directa:
            </p>
            <Tex block math="J = \begin{bmatrix} -l_1 s_1 - l_2 s_{12} & -l_2 s_{12} \\ l_1 c_1 + l_2 c_{12} & l_2 c_{12} \end{bmatrix},\qquad \det J = l_1 l_2 \sin q_2" />
            <p>
              Cuando <Tex math="\sin q_2 = 0" /> (brazo totalmente extendido o plegado) el determinante es cero: el
              robot pierde la capacidad de moverse en la dirección radial y, cerca de ese punto, pequeñas velocidades
              del efector exigen velocidades articulares muy grandes. Esas posturas están justo en los bordes del anillo.
            </p>
            <p>
              El laboratorio muestra <Tex math="|\sin q_2|" /> como indicador. Acerca el efector al borde y mira cómo
              baja.
            </p>
          </>
        ),
      },
      { id: 'homogeneas', title: 'Transformaciones homogéneas', minutes: 0 },
      { id: 'dh', title: 'Denavit-Hartenberg', minutes: 0 },
      { id: 'paralelos', title: 'Introducción a robots paralelos', minutes: 0 },
      { id: 'delta-invertido', title: 'El Delta invertido (BRAD-4)', minutes: 0 },
    ],
  },
];

export const AVAILABLE_LESSONS = COURSES.flatMap((c) => c.lessons.filter((l) => l.body));
