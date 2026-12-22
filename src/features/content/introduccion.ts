/**
 * Curso propio "Introducción a la robótica". Textos propios; las referencias solo apuntan a capítulos donde ampliar.
 * Las respuestas numéricas salen de `src/core/basics`.
 */
import { encoderResolution, gearOutput, hoverThrust, mobility, separationDistance, tippingAngle } from '../../core/basics/basics';
import { rad2deg } from '../../core/math/angles';
import type { Block, PackCourse, PackExercise, PackField, PackLesson } from './pack';

/** Datos de los ejercicios numéricos; el enunciado y la respuesta usan los mismos. */
export const INTRO = {
  gear: { torque: 0.4, speed: 3000, N: 100, eta: 0.75 },
  encoder: { ppr: 1000, N: 50 },
  drone: { mass: 1.6, rotors: 4 },
  tip: { half: 0.12, h: 0.8 },
  sep: { vHuman: 1.6, vRobot: 0.5, tReact: 0.1, tStop: 0.4, brake: 0.1 },
} as const;

const p = (text: string): Block => ({ type: 'p', text });
const m = (tex: string): Block => ({ type: 'math', tex });
const note = (text: string): Block => ({ type: 'note', text });
const list = (...items: string[]): Block => ({ type: 'list', items });
const table = (head: string[], ...rows: string[][]): Block => ({ type: 'table', head, rows });
const f = (key: string, label: string, unit: string, expected: number, tolerance: number): PackField => ({ key, label, unit, expected, tolerance });

const REF = {
  intro: 'Barrientos, cap. 1 · Craig, cap. 1 · Niku, cap. 1',
  morfologia: 'Barrientos, cap. 2 · Niku, cap. 1',
  gdl: 'Lynch y Park, cap. 2 · Barrientos, cap. 2',
  moviles: 'Siegwart, Nourbakhsh y Scaramuzza, caps. 2 y 3 · Lynch y Park, cap. 13',
  percepcion: 'Siegwart, Nourbakhsh y Scaramuzza, cap. 4 · Barrientos, cap. 2',
  control: 'Barrientos, cap. 7 · Lynch y Park, cap. 11',
};

const lessons: PackLesson[] = [
  {
    id: 'que-es-un-robot', title: '¿Qué es un robot?', minutes: 7, ref: REF.intro,
    blocks: [
      p('Un robot es una máquina programable que actúa sobre el mundo físico con cierta autonomía. La norma de vocabulario ISO 8373 va en esa línea: un mecanismo con actuadores, programado, con algún grado de autonomía, que se desplaza, manipula o posiciona. Su sistema de control forma parte del robot.'),
      p('Casi cualquier robot repite un ciclo de tres pasos, muchas veces por segundo:'),
      list('Percibir: los sensores miden el propio robot y su entorno.', 'Decidir: el controlador compara lo que mide con lo que quiere y elige una acción.', 'Actuar: los motores u otros actuadores mueven el mecanismo, y eso cambia lo que se medirá después.'),
      table(['Máquina', '¿Robot?', 'Por qué'],
        ['Brazo que suelda carrocerías', 'Sí', 'Es reprogramable y mueve varios ejes'],
        ['Aspiradora que recorre la casa', 'Sí', 'Percibe, decide y se desplaza'],
        ['Lavadora', 'Normalmente no', 'Sigue ciclos fijos y no manipula ni se desplaza'],
        ['Asistente de voz', 'No', 'Es software: no actúa con un mecanismo'],
        ['Dron pilotado a mano', 'Caso límite', 'Se estabiliza solo, pero una persona decide adónde va']),
      note('Autonomía no es todo o nada. Va desde la teleoperación, donde decide una persona, hasta cumplir una misión completa sin ayuda.'),
    ],
  },
  {
    id: 'historia', title: 'Breve historia de la robótica', minutes: 9, ref: REF.intro,
    blocks: [
      p('La palabra viene del teatro: Karel Čapek la usó en su obra R.U.R. a partir del checo robota, trabajo forzado. Las máquinas llegaron varias décadas después.'),
      table(['Año', 'Hito', 'Qué aportó'],
        ['1920', 'R.U.R., de Karel Čapek', 'La palabra «robot»'],
        ['1942', 'Isaac Asimov publica sus tres leyes', 'El debate ético, desde la ficción'],
        ['1954', 'George Devol solicita su patente', 'La idea del manipulador programable'],
        ['1961', 'Unimate trabaja en General Motors', 'Primer robot industrial en producción'],
        ['1966-1972', 'Shakey, en SRI', 'Un robot móvil que razona sobre sus acciones'],
        ['1973', 'Famulus, de KUKA', 'Seis ejes con motores eléctricos'],
        ['1978', 'PUMA y el primer prototipo SCARA', 'Brazos ligeros para ensamblar'],
        ['1985', 'Robot Delta, de Reymond Clavel', 'Robots paralelos muy rápidos'],
        ['1996', 'Colgate y Peshkin presentan el cobot', 'Trabajar junto a personas'],
        ['1997', 'Sojourner en Marte', 'Robótica móvil en otro planeta'],
        ['2000', 'ASIMO, de Honda', 'Un humanoide que camina con soltura'],
        ['2005', 'Stanley gana el DARPA Grand Challenge', 'Conducción autónoma en el desierto'],
        ['2008', 'Universal Robots vende su primer UR5', 'El cobot llega al mercado'],
        ['2021', 'Ingenuity vuela en Marte', 'Primer vuelo propulsado y controlado en otro planeta']),
      p('Hay un hilo común: primero se repitieron movimientos en fábricas cerradas, después se añadieron sensores para salir de ellas y hoy el reto es compartir espacio con las personas.'),
      note('Las fechas varían entre fuentes según se cuente el diseño, el prototipo o la venta.'),
    ],
  },
  {
    id: 'ramas', title: 'Tipos de robótica: sus ramas', minutes: 8, ref: REF.intro,
    blocks: [
      p('La robótica se puede dividir por el uso que se da al robot o por la disciplina desde la que se estudia. Por su uso, estas son las ramas más habituales:'),
      table(['Rama', 'Qué hace', 'Reto típico'],
        ['Industrial', 'Suelda, pinta, ensambla, paletiza', 'Rapidez y repetibilidad'],
        ['De servicio', 'Limpia, reparte, atiende', 'Entornos sin preparar'],
        ['Médica', 'Asiste cirugías y rehabilitación', 'Seguridad y precisión'],
        ['Agrícola', 'Siembra, vigila, cosecha', 'Terreno y clima variables'],
        ['Espacial', 'Explora y repara', 'Retraso en las comunicaciones'],
        ['Submarina', 'Inspecciona y cartografía', 'Sin GPS y con poca visibilidad'],
        ['Aérea', 'Observa y transporta', 'Peso y batería'],
        ['Social y educativa', 'Enseña, acompaña', 'Interacción natural']),
      p('Otras ramas se definen por cómo es el robot:'),
      list('Robótica blanda: cuerpos flexibles que se adaptan a lo que tocan.', 'Robótica de enjambre: muchos robots sencillos que cooperan con reglas locales.', 'Bioinspirada: copia soluciones de animales, como patas o aletas.', 'Vestible: exoesqueletos y prótesis que se mueven con la persona.'),
      p('Ninguna rama es de una sola carrera. Un robot junta mecánica, electrónica, control e informática, y quien diseña una parte necesita entender las demás.'),
    ],
  },
  {
    id: 'anatomia', title: 'Anatomía de un robot y grados de libertad', minutes: 11, ref: REF.gdl,
    blocks: [
      p('Un manipulador es una serie de eslabones rígidos unidos por articulaciones. La base lo fija al suelo y en el otro extremo va el efector final: una pinza, una ventosa, una antorcha de soldadura.'),
      list('Articulación de rotación (R): gira alrededor de un eje.', 'Articulación prismática (P): se desliza a lo largo de un eje.', 'Muñeca: las últimas articulaciones, que orientan la herramienta.'),
      p('Los grados de libertad (GDL) son los movimientos independientes. Un objeto suelto en el espacio tiene 6: tres para la posición y tres para la orientación. En el plano tiene 3. Para un mecanismo se cuentan con la fórmula de Grübler:'),
      m('M = m\\,(N - 1 - J) + \\sum_{i=1}^{J} f_i'),
      p('Aquí $m$ es 6 en el espacio o 3 en el plano, $N$ es el número de eslabones contando la base, $J$ el de articulaciones y $f_i$ la libertad de cada una (1 para R y P).'),
      p('La hoja de datos de un robot usa además estos términos:'),
      table(['Término', 'Significado'],
        ['Espacio de trabajo', 'Puntos que alcanza el efector'],
        ['Carga útil', 'Masa que mueve, contando la herramienta'],
        ['Repetibilidad', 'Cuánto varía al volver al mismo punto'],
        ['Exactitud', 'Cuánto se aleja del punto pedido']),
      note('Repetibilidad y exactitud son distintas: un robot puede volver siempre al mismo sitio y que ese sitio esté a un milímetro del pedido.'),
    ],
  },
  {
    id: 'manipuladores', title: 'Tipos de robots manipuladores', minutes: 9, ref: REF.morfologia,
    blocks: [
      p('Los manipuladores se clasifican por sus primeras articulaciones, que fijan la forma del espacio de trabajo. R es rotación y P es prismática.'),
      table(['Tipo', 'Ejes', 'Espacio de trabajo', 'Uso típico'],
        ['Cartesiano', 'PPP', 'Caja', 'CNC, impresión 3D'],
        ['Cilíndrico', 'RPP', 'Cilindro hueco', 'Carga de máquinas'],
        ['Esférico', 'RRP', 'Porción de esfera', 'Los primeros Unimate'],
        ['SCARA', 'RRP', 'Cilindro de poca altura', 'Ensamble vertical'],
        ['Articulado', 'RRR', 'Casi una esfera', 'Soldadura, pintura'],
        ['Paralelo', 'Varias cadenas', 'Pequeño', 'Empaque muy rápido']),
      p('En un robot serial cada motor carga con los que vienen después: alcanza lejos, pero los errores se suman. En uno paralelo varias cadenas sostienen la misma plataforma y se reparten la carga: es rígido, con menos alcance. En el Delta los motores van además en la base, y por eso es tan rápido.'),
      p('También se invierte la dificultad. En los seriales la cinemática directa es inmediata y la inversa cuesta; en muchos paralelos es al revés.'),
      note('Puedes mover un 2R, un 3R, un SCARA, un cartesiano, un EPSON C3 y un Delta invertido clásico en el Laboratorio, y cambiar sus medidas.'),
    ],
  },
  {
    id: 'moviles', title: 'Robots móviles', minutes: 9, ref: REF.moviles,
    blocks: [
      p('Un robot móvil no está atornillado al suelo: su base se desplaza. Eso amplía su espacio de trabajo y trae una pregunta que el manipulador no tiene: ¿dónde estoy?'),
      table(['Locomoción', 'Ventaja', 'Límite'],
        ['Diferencial', 'Sencilla, gira en el sitio', 'No se mueve de lado'],
        ['Ackermann (coche)', 'Estable a velocidad', 'Necesita radio de giro'],
        ['Omnidireccional', 'Se mueve en cualquier dirección', 'Pide suelo liso'],
        ['Orugas', 'Agarre en terreno difícil', 'Patina y gasta al girar'],
        ['Patas', 'Supera escalones', 'Control complejo']),
      p('Un robot diferencial tiene 3 variables de pose $(x, y, \\theta)$ pero solo dos velocidades que mandar, avance $v$ y giro $\\omega$:'),
      m('\\dot x = v\\cos\\theta,\\qquad \\dot y = v\\sin\\theta,\\qquad \\dot\\theta = \\omega'),
      p('Como las ruedas no deslizan de lado, hay direcciones prohibidas en cada instante, aunque maniobrando se llegue a cualquier pose. A esa restricción se le llama no holónoma: es la razón por la que un coche tiene que maniobrar para aparcar.'),
      p('Navegar junta tres problemas: localizarse, hacer un mapa y planear un camino. Cuando se resuelven a la vez la localización y el mapa se habla de SLAM.'),
      note('Contar vueltas de rueda (odometría) acumula error sin límite. Por eso se corrige con otros sensores, como cámaras, láser o GPS.'),
    ],
  },
  {
    id: 'humanoides', title: 'Humanoides y robots con patas', minutes: 8, ref: 'Siegwart, Nourbakhsh y Scaramuzza, cap. 2',
    blocks: [
      p('Un humanoide imita la forma del cuerpo: torso, brazos, piernas y cabeza. La razón es práctica, porque puertas, escaleras y herramientas están hechas para personas. El precio es alto: muchas articulaciones, mucho consumo y un equilibrio delicado.'),
      p('Quieto, un robot no vuelca si la vertical de su centro de masas cae dentro del polígono de apoyo, el contorno que encierra sus puntos de contacto con el suelo.'),
      list('Equilibrio estático: el centro de masas siempre está sobre el apoyo. Es seguro y lento.', 'Equilibrio dinámico: el robot se deja caer un poco y coloca el pie a tiempo, como al caminar o correr.'),
      p('Con aceleraciones, el centro de masas ya no basta y se usa el punto de momento cero (ZMP): el punto del suelo donde la reacción no produce momento de vuelco. Para que el pie no gire sobre un borde, debe quedar dentro del apoyo.'),
      table(['Patas', 'Rasgo'],
        ['1', 'Solo se sostiene saltando'],
        ['2', 'Versátil, equilibrio difícil'],
        ['4', 'Buen compromiso entre agilidad y estabilidad'],
        ['6', 'Puede apoyar siempre tres patas']),
      note('Si el suelo se inclina, un cuerpo rígido quieto vuelca cuando $\\tan\\alpha = b/h$, con $b$ la distancia del centro al borde del apoyo y $h$ la altura del centro de masas.'),
    ],
  },
  {
    id: 'drones', title: 'Drones y robots aéreos', minutes: 8,
    blocks: [
      p('Dron es el nombre común de una aeronave sin piloto a bordo. Los de ala fija aprovechan la sustentación y llegan lejos, pero no pueden pararse en el aire. Los multirrotores despegan en vertical y se quedan quietos, a cambio de gastar energía todo el tiempo.'),
      p('Un cuadricóptero se controla solo con la velocidad de sus cuatro rotores. Dos giran en un sentido y dos en el contrario, para que sus pares se cancelen:'),
      list('Subir o bajar: los cuatro aceleran o frenan por igual.', 'Alabeo y cabeceo: acelera un lado y frena el opuesto; el dron se inclina y se desplaza.', 'Guiñada: acelera la pareja que gira en un sentido y frena la otra.'),
      p('En vuelo estacionario el empuje total iguala el peso:'),
      m('n\\,T = m\\,g'),
      p('Tiene 6 grados de libertad y solo 4 entradas. Es un sistema subactuado: para avanzar tiene que inclinarse.'),
      note('Un multirrotor no es estable por sí mismo. Una unidad inercial mide giros y aceleraciones, y el control corrige cientos de veces por segundo. Antes de volar, consulta las normas de tu país.'),
    ],
  },
  {
    id: 'cobots', title: 'Cobots: robots que trabajan con personas', minutes: 8,
    blocks: [
      p('Un robot industrial clásico trabaja dentro de una valla porque no nota si golpea a alguien. Un robot colaborativo, o cobot, está pensado para compartir espacio: suele ser ligero, de formas redondeadas, y mide o estima las fuerzas de contacto.'),
      p('La especificación ISO/TS 15066 describe cuatro formas de colaborar:'),
      list('Parada de seguridad vigilada: el robot se detiene cuando la persona entra.', 'Guiado manual: la persona lo mueve con la mano.', 'Vigilancia de velocidad y separación: frena según se acerca alguien.', 'Limitación de potencia y fuerza: puede haber contacto, pero sin superar límites.'),
      table(['', 'Industrial', 'Cobot'],
        ['Velocidad', 'Alta', 'Moderada'],
        ['Carga', 'Hasta cientos de kilos', 'Por lo general, decenas o menos'],
        ['Programación', 'Especialista', 'A menudo, guiándolo con la mano'],
        ['Instalación', 'Celda fija', 'Fácil de cambiar de puesto']),
      note('Que el brazo sea un cobot no hace segura la aplicación. Si lleva un cuchillo, el conjunto es peligroso: siempre se evalúan los riesgos de la tarea completa.'),
    ],
  },
  {
    id: 'sensores', title: 'Sensores: cómo percibe un robot', minutes: 10, ref: REF.percepcion,
    blocks: [
      p('Los sensores propioceptivos miden el propio robot; los exteroceptivos, lo que lo rodea.'),
      table(['Sensor', 'Mide', 'Clase'],
        ['Encoder', 'Ángulo de un eje', 'Propioceptivo'],
        ['IMU', 'Velocidad angular y aceleración', 'Propioceptivo'],
        ['Corriente del motor', 'Par, de forma indirecta', 'Propioceptivo'],
        ['Fuerza/par en la muñeca', 'Contacto', 'Exteroceptivo'],
        ['Ultrasonidos', 'Distancia, por eco', 'Exteroceptivo'],
        ['LiDAR', 'Distancias, con láser', 'Exteroceptivo'],
        ['Cámara', 'Imagen', 'Exteroceptivo'],
        ['GPS', 'Posición en exteriores', 'Exteroceptivo']),
      p('El más común es el encoder incremental. Da dos señales cuadradas, A y B, desfasadas un cuarto de ciclo: contando flancos se sabe cuánto giró el eje, y según cuál va primero, hacia dónde. Con $P$ pulsos por vuelta, cuatro flancos por pulso y una reducción $N$, cada cuenta equivale en la salida a:'),
      m('\\Delta q = \\frac{360°}{4\\,P\\,N}'),
      p('Un encoder incremental no sabe dónde está al encenderse y tiene que buscar una referencia. Uno absoluto sí lo sabe.'),
      note('Resolución no es exactitud: contar pasos muy finos no corrige una holgura del reductor. Como todo sensor falla a su manera, se combinan varios; a eso se le llama fusión de sensores.'),
    ],
  },
  {
    id: 'actuadores', title: 'Actuadores y transmisiones', minutes: 9, ref: REF.morfologia,
    blocks: [
      p('Los actuadores convierten energía en movimiento.'),
      table(['Tipo', 'A favor', 'En contra'],
        ['Eléctrico', 'Preciso, limpio, fácil de controlar', 'Suele necesitar reductor'],
        ['Hidráulico', 'Muchísima fuerza', 'Fugas, ruido, mantenimiento'],
        ['Neumático', 'Barato, rápido, simple', 'Difícil de parar a medio camino']),
      p('Entre los eléctricos, el motor paso a paso avanza en pasos fijos, el de continua es simple de manejar y el síncrono sin escobillas domina en robots industriales. Un servomotor es un motor con sensor y control que sigue una consigna.'),
      p('Los motores giran rápido y con poco par, justo lo contrario de lo que pide un brazo. El reductor lo arregla. Con relación $N$ y rendimiento $\\eta$:'),
      m('\\tau_s = \\eta\\,N\\,\\tau_m,\\qquad \\omega_s = \\frac{\\omega_m}{N}'),
      p('La potencia no aumenta: se cambia velocidad por par y se pierde algo en el camino. En brazos se usan mucho los reductores armónicos y cicloidales, por su gran relación y muy poca holgura.'),
      note('En el extremo va el efector final: pinzas, ventosas, electroimanes o herramientas. Elegirlo bien suele importar tanto como elegir el robot.'),
    ],
  },
  {
    id: 'modelos', title: 'Modelos: describir un robot con matemáticas', minutes: 9, ref: REF.intro,
    blocks: [
      p('Un modelo es una descripción simplificada que sirve para predecir. No hay uno correcto para todo: se elige el más simple que responda a la pregunta.'),
      table(['Modelo', 'Pregunta que responde', 'Qué ignora'],
        ['Geométrico', '¿Qué forma y medidas tiene?', 'El movimiento'],
        ['Cinemático', '¿Dónde está y a qué velocidad va?', 'Las fuerzas'],
        ['Dinámico', '¿Qué pares hacen falta?', 'Según el caso, holguras o flexión'],
        ['Del actuador', '¿Qué par da con esta corriente?', 'El resto del robot'],
        ['Del sensor', '¿Qué mediré, y con cuánto error?', 'Las causas del error'],
        ['Del entorno', '¿Qué hay alrededor?', 'Lo que aún no se ha visto']),
      p('En cinemática y dinámica hay dos sentidos. El directo va de causas a efectos: con estos ángulos, el efector está aquí; con estos pares, acelera así. El inverso va del objetivo a lo que hay que mandar, y es el que se usa para que el robot haga algo.'),
      p('Los modelos se escriben a partir de la física, se ajustan con medidas (identificación) o se aprenden de datos. Lo habitual es mezclar: física para la estructura y medidas para los números.'),
      note('Las vistas 3D del Laboratorio usan modelos cinemáticos: muestran dónde está el robot, no las fuerzas. Un simulador físico añade el modelo dinámico y los contactos.'),
    ],
  },
  {
    id: 'control', title: 'Control: que el robot haga lo que se le pide', minutes: 9, ref: REF.control,
    blocks: [
      p('En lazo abierto se manda una orden y se confía en que salga bien, como una tostadora con temporizador. En lazo cerrado se mide el resultado y se corrige el error, como un termostato. Los robots usan sobre todo lazo cerrado.'),
      m('e(t) = q_d(t) - q(t)'),
      p('El regulador más extendido es el PID, que suma tres correcciones:'),
      list('Proporcional: empuja más cuanto mayor es el error.', 'Integral: acumula el error pasado y elimina el que se queda fijo, por ejemplo por la gravedad.', 'Derivativa: reacciona a la rapidez con que cambia el error y amortigua.'),
      p('El control se organiza por niveles. Arriba se decide la tarea, en medio se calcula la trayectoria y abajo cada motor la sigue. Cuanto más abajo, más rápido va el lazo.'),
      table(['Nivel', 'Ejemplo', 'Ritmo orientativo'],
        ['Tarea', 'Coger la pieza y ponerla en la caja', 'Segundos'],
        ['Trayectoria', 'Puntos por los que pasa la pinza', 'Decenas de milisegundos'],
        ['Articulación', 'Par o corriente de cada motor', 'Un milisegundo o menos']),
      note('Más ganancia no siempre es mejor: demasiada produce oscilaciones. Si hay contacto, controlar solo la posición puede romper algo, y se controla también la fuerza.'),
    ],
  },
  {
    id: 'software-etica', title: 'Programación, inteligencia artificial y ética', minutes: 9, ref: REF.intro,
    blocks: [
      p('Un robot se puede programar guiándolo por los puntos, escribiendo código en el lenguaje del fabricante o preparando el trabajo fuera de línea en un simulador. En investigación y robótica móvil es muy común ROS, un conjunto de herramientas libres donde cada función es un programa que intercambia mensajes con los demás.'),
      p('Inteligencia artificial y robótica no son lo mismo. Un brazo que repite puntos no necesita IA, y un programa que juega al ajedrez no es un robot. Se cruzan cuando el robot debe reconocer objetos, planear o aprender:'),
      list('Visión: encontrar la pieza en la imagen.', 'Planificación: elegir una secuencia de acciones.', 'Aprendizaje por imitación: copiar demostraciones de una persona.', 'Aprendizaje por refuerzo: probar y mejorar con una recompensa, casi siempre primero en simulación.'),
      p('Un robot mueve masa real, así que un error de software puede hacer daño. Antes de ponerlo a trabajar conviene preguntarse:'),
      list('Seguridad: ¿qué pasa si falla un sensor o alguien entra en la zona?', 'Responsabilidad: ¿quién responde de una decisión autónoma?', 'Privacidad: ¿qué graban sus cámaras y quién lo ve?', 'Trabajo: ¿a quién afecta y cómo se le prepara para el cambio?'),
      note('Las tres leyes de Asimov son un recurso literario. En la práctica la seguridad se consigue con evaluación de riesgos, normas técnicas y paradas de emergencia.'),
    ],
  },
];

const quiz = (id: string, title: string, statement: string, options: string[], answer: number, explain: string): PackExercise =>
  ({ id, title, statement, choice: { options, answer, explain } });

function exercises(): PackExercise[] {
  const { gear, encoder, drone, tip, sep } = INTRO;
  const out = gearOutput(gear.torque, gear.speed, gear.N, gear.eta);
  const legs = Array.from({ length: 6 }, () => [2, 1, 3]).flat();
  return [
    quiz('q-robot', '¿Cuál es un robot?', '¿Cuál de estos encaja mejor en la definición de robot?',
      ['Un programa que responde correos', 'Una aspiradora que mide su entorno y elige por dónde ir', 'Un ventilador con tres velocidades', 'Un taladro de mano'], 1,
      'Tiene actuadores, está programada y decide a partir de lo que mide. El programa no actúa sobre el mundo físico, y el ventilador y el taladro no tienen autonomía.'),
    quiz('q-historia', 'El primero en la fábrica', '¿Qué robot fue el primero en trabajar en una línea de producción, en 1961?',
      ['Shakey', 'ASIMO', 'PUMA', 'Unimate'], 3, 'Unimate empezó en General Motors. Shakey era un robot móvil de investigación, y PUMA y ASIMO llegaron después.'),
    quiz('q-ramas', 'Reconocer la rama', 'Cientos de robots sencillos se reparten una zona hablando solo con sus vecinos. ¿Qué rama lo estudia?',
      ['Robótica de enjambre', 'Robótica blanda', 'Robótica vestible', 'Robótica médica'], 0, 'En un enjambre el comportamiento del grupo surge de reglas locales, sin un jefe que controle a todos.'),
    {
      id: 'n-gdl', title: 'Contar grados de libertad', ref: REF.gdl,
      statement: 'Una plataforma Stewart-Gough tiene 14 eslabones contando la base (base, plataforma y dos piezas por pata) y 6 patas. Cada pata tiene una articulación universal ($f = 2$), una prismática ($f = 1$) y una esférica ($f = 3$). ¿Cuántos grados de libertad tiene?',
      hint: 'M = 6\\,(N - 1 - J) + \\sum f_i',
      fields: [f('m', 'GDL', '', mobility(6, 14, legs), 0.4)],
    },
    quiz('q-repetibilidad', 'Repetible o exacto', 'Un robot vuelve diez veces al mismo punto con 0.02 mm de variación, pero ese punto está a 1 mm del pedido. ¿Cómo es?',
      ['Exacto y repetible', 'Exacto, pero poco repetible', 'Repetible, pero poco exacto', 'Ni exacto ni repetible'], 2,
      'Varía muy poco, así que es repetible; está lejos de lo pedido, así que no es exacto. Ese error se corrige calibrando.'),
    quiz('q-manipuladores', 'Elegir el brazo', 'Hay que insertar piezas desde arriba en una placa horizontal, muy rápido y sin que el eje vertical ceda. ¿Qué tipo encaja mejor?',
      ['Esférico', 'SCARA', 'Cilíndrico', 'Un móvil diferencial'], 1, 'El SCARA es rígido en vertical y cede un poco en el plano, justo lo que ayuda a encajar piezas desde arriba.'),
    quiz('q-moviles', 'Restricción de las ruedas', '¿Por qué un robot diferencial no puede moverse directamente de lado?',
      ['Porque le falta potencia', 'Porque solo tiene un motor', 'Porque no conoce su posición', 'Porque sus ruedas no deslizan de lado: es una restricción no holónoma'], 3,
      'Puede llegar a esa pose maniobrando, pero en cada instante solo avanza en la dirección de las ruedas o gira.'),
    {
      id: 'n-vuelco', title: 'Cuándo vuelca',
      statement: `Un robot quieto tiene el centro de masas a ${tip.h} m de altura, sobre el centro de un apoyo que se extiende ${tip.half} m hacia cada lado. Si el suelo se inclina y no resbala, ¿a partir de qué ángulo vuelca?`,
      hint: '\\tan\\alpha = \\frac{b}{h}', fields: [f('a', 'α', '°', rad2deg(tippingAngle(tip.half, tip.h)), 0.1)],
    },
    {
      id: 'n-dron', title: 'Quieto en el aire',
      statement: `Un cuadricóptero de ${drone.mass} kg se mantiene quieto en el aire. ¿Qué empuje da cada rotor si se reparten el peso por igual? Usa $g = 9.81$ m/s².`,
      hint: 'T = \\frac{m\\,g}{n}', fields: [f('t', 'T', 'N', hoverThrust(drone.mass, drone.rotors), 0.02)],
    },
    quiz('q-drones', 'Avanzar con un cuadricóptero', '¿Cómo avanza en horizontal un cuadricóptero normal?',
      ['Se inclina, y parte del empuje tira hacia delante', 'Gira un rotor trasero que lo empuja', 'Acelera los cuatro rotores por igual', 'Mueve unos alerones'], 0, 'Tiene cuatro entradas para seis grados de libertad: para desplazarse debe inclinar el empuje. Acelerar los cuatro por igual solo lo hace subir.'),
    quiz('q-cobots', 'Colaborar con seguridad', 'Un cobot lleva una herramienta cortante. ¿Qué afirmación es correcta?',
      ['Es seguro, porque el brazo es un cobot', 'Es seguro si va pintado de un color visible', 'Hay que evaluar los riesgos de toda la aplicación, herramienta incluida', 'Los cobots no pueden llevar herramientas'], 2,
      'La seguridad es de la aplicación completa: brazo, herramienta, pieza, velocidad y entorno.'),
    {
      id: 'n-separacion', title: 'Distancia para frenar a tiempo',
      statement: `Una persona se acerca a $v_h = ${sep.vHuman}$ m/s a un robot que se mueve hacia ella a $v_r = ${sep.vRobot}$ m/s. El sistema tarda $t_r = ${sep.tReact}$ s en reaccionar y $t_s = ${sep.tStop}$ s en parar, y el robot recorre $d = ${sep.brake}$ m mientras frena. Con este modelo simplificado, ¿qué separación mínima hace falta?`,
      data: [note('Es un cálculo didáctico: la norma añade márgenes por la medida y por el alcance del cuerpo. No sirve para diseñar una celda real.')],
      hint: 'S = v_h\\,(t_r + t_s) + v_r\\,t_r + d', fields: [f('s', 'S', 'm', separationDistance(sep), 0.005)],
    },
    {
      id: 'n-encoder', title: 'Resolución de un encoder', ref: REF.percepcion,
      statement: `Un motor lleva un encoder incremental de ${encoder.ppr} pulsos por vuelta, leído con cuatro flancos por pulso, y un reductor ${encoder.N}:1. ¿Cuánto gira la articulación por cada cuenta?`,
      hint: '\\Delta q = \\frac{360°}{4\\,P\\,N}', fields: [f('dq', 'Δq', '°', rad2deg(encoderResolution(encoder.ppr, encoder.N)), 0.00005)],
    },
    quiz('q-sensores', 'Dentro o fuera', '¿Cuál de estos sensores es propioceptivo?',
      ['Cámara', 'Encoder de una articulación', 'LiDAR', 'Ultrasonidos'], 1, 'El encoder mide el propio robot. Los demás miden el entorno.'),
    {
      id: 'n-reductor', title: 'Par a cambio de velocidad', ref: REF.morfologia,
      statement: `Un motor da ${gear.torque} N·m a ${gear.speed} rpm y mueve una articulación con un reductor ${gear.N}:1 de rendimiento ${gear.eta * 100} %. ¿Qué par y qué velocidad hay a la salida?`,
      hint: '\\tau_s = \\eta\\,N\\,\\tau_m,\\quad \\omega_s = \\omega_m / N',
      fields: [f('t', 'Par', 'N·m', out.torque, 0.1), f('w', 'Velocidad', 'rpm', out.speed, 0.1)],
    },
    quiz('q-modelos', 'Elegir el modelo', 'Quieres saber qué par necesita cada motor para levantar una caja en un segundo. ¿Qué modelo usas?',
      ['Geométrico', 'Cinemático', 'Del entorno', 'Dinámico'], 3, 'El par depende de masas, inercias y gravedad, que solo aparecen en el modelo dinámico.'),
    quiz('q-control', 'Un error que no se va', 'Un brazo con control proporcional se queda siempre un poco por debajo del punto pedido, por su peso. ¿Qué acción elimina ese error fijo?',
      ['La integral', 'La derivativa', 'Quitar el sensor', 'Pasar a lazo abierto'], 0, 'La acción integral crece mientras quede error, hasta compensar el peso. También se puede sumar un término que calcule la gravedad.'),
    quiz('q-ia', 'Robótica e IA', '¿Qué frase es correcta?',
      ['Todo robot usa inteligencia artificial', 'La IA solo existe dentro de robots', 'Un robot puede funcionar sin IA, y la IA puede existir sin robot', 'Son dos nombres de lo mismo'], 2, 'Un brazo que repite puntos no necesita IA. Se combinan cuando hay que percibir, planear o aprender.'),
  ];
}

export function introCourse(): PackCourse {
  return {
    id: 'introduccion',
    title: 'Introducción a la robótica',
    summary: 'Qué es un robot, de dónde viene, qué tipos hay y cómo percibe, se mueve y decide. No hace falta saber nada antes.',
    lessons,
    exercises: exercises(),
  };
}
