/**
 * Curso propio "Robótica de manipuladores", escrito en el formato de paquete de contenido.
 *
 * Los textos son propios. Las referencias apuntan a capítulos de los libros donde se amplía
 * cada tema; no se copia texto ni enunciados de ellos (el repositorio es público).
 * Todas las respuestas de los ejercicios se calculan con los motores de `src/core`.
 */
import { closedLoop, overshoot, pdGains, reflectedInertia } from '../../core/control/pd';
import { G, gravityTorque, torque } from '../../core/dynamics/link1';
import {
  jacobian as jacobian2r, jacobianDeterminant, type Serial2RParams,
} from '../../core/kinematics/serial2r';
import {
  dhMatrix, forwardKinematics as fk6, inverseKinematics as ik6, toolOrientation, wristCenter, type Joints6R,
} from '../../core/kinematics/serial6r';
import { deg2rad, rad2deg } from '../../core/math/angles';
import {
  fromRotationPosition, invert4, mul3, mul4, positionOf, rotationAngle, rotX, rotZ, transformPoint,
} from '../../core/math/homogeneous';
import { EPSON_C3 } from '../../core/robots/epsonC3';
import { cubicAt, cubicCoefficients, quinticPeakVelocity } from '../../core/trajectory/polynomial';
import { EX } from './exerciseData';
import { introCourse } from './introduccion';
import { PACK_FORMAT, PACK_VERSION, type ContentPack, type PackCourse, type PackExercise, type PackField } from './pack';

const mm = (m: number) => m * 1000;
const f = (key: string, label: string, unit: string, expected: number, tolerance: number): PackField => ({ key, label, unit, expected, tolerance });
const fmt = (v: number, d = 3) => String(Number(v.toFixed(d)));

const REF = {
  transformaciones: 'Craig, cap. 2 · Niku, cap. 2 · Barrientos, cap. 3',
  dh: 'Craig, cap. 3 (usa la variante modificada) · Niku, cap. 2 · Barrientos, sec. 4.1',
  directa: 'Craig, cap. 3 · Niku, cap. 2 · Barrientos, sec. 4.1',
  inversa: 'Craig, cap. 4 · Niku, cap. 2 · Barrientos, sec. 4.2',
  jacobiano: 'Craig, cap. 5 · Niku, cap. 3 · Barrientos, sec. 4.3',
  dinamica: 'Craig, cap. 6 · Niku, cap. 4 · Barrientos, cap. 5',
  trayectorias: 'Craig, cap. 7 · Niku, cap. 5 · Barrientos, cap. 6',
  control: 'Craig, caps. 9 y 10 · Niku, caps. 6 y 7 · Barrientos, cap. 7',
};

// ---------------------------------------------------------------- ejercicios (valores del motor)

function transformExercises(): PackExercise[] {
  const tAB = fromRotationPosition(rotZ(deg2rad(EX.tr1.yaw)), EX.tr1.origin);
  const pA = transformPoint(tAB, EX.tr1.p);
  const tAC = fromRotationPosition(rotX(deg2rad(EX.tr2.roll)), EX.tr2.origin);
  const pC = transformPoint(invert4(tAC), EX.tr2.p);
  const ang = rad2deg(rotationAngle(mul3(rotZ(deg2rad(EX.tr3.yaw)), rotX(deg2rad(EX.tr3.roll)))));
  return [
    {
      id: 'tr-1',
      title: 'Cambiar un punto de sistema',
      ref: REF.transformaciones,
      statement: 'El sistema {B} está girado 30° alrededor del eje $z$ de {A} y su origen está en $(1,\\;0.5,\\;0)$ m. Un punto tiene coordenadas ${}^{B}p = (0.3,\\;0.1,\\;0.2)$ m. ¿Cuáles son sus coordenadas en {A}?',
      hint: '{}^{A}p = {}^{A}R_{B}\\,{}^{B}p + {}^{A}p_{B\\,org}',
      fields: [f('x', 'x', 'm', pA.x, 0.002), f('y', 'y', 'm', pA.y, 0.002), f('z', 'z', 'm', pA.z, 0.002)],
    },
    {
      id: 'tr-2',
      title: 'Usar la inversa',
      ref: REF.transformaciones,
      statement: 'El sistema {C} está girado 90° alrededor del eje $x$ de {A} y su origen está en $(0,\\;1,\\;2)$ m. ¿Qué coordenadas tiene en {C} el punto ${}^{A}p = (1,\\;1,\\;1)$ m?',
      hint: '{}^{C}T_{A} = \\begin{bmatrix} R^{T} & -R^{T}p \\\\ 0 & 1 \\end{bmatrix}',
      fields: [f('x', 'x', 'm', pC.x, 0.002), f('y', 'y', 'm', pC.y, 0.002), f('z', 'z', 'm', pC.z, 0.002)],
    },
    {
      id: 'tr-3',
      title: 'Ángulo equivalente',
      ref: REF.transformaciones,
      statement: 'Primero se gira 90° alrededor de $z$ y luego 90° alrededor del nuevo eje $x$, es decir $R = R_z(90°)\\,R_x(90°)$. Esa rotación equivale a un único giro alrededor de algún eje. ¿De cuántos grados es ese giro?',
      hint: '\\cos\\theta = \\dfrac{r_{11} + r_{22} + r_{33} - 1}{2}',
      fields: [f('theta', 'θ', '°', ang, 0.5)],
    },
  ];
}

function dhExercises(): PackExercise[] {
  const row = { ...EX.dh1, theta: deg2rad(EX.dh1.theta), alpha: deg2rad(EX.dh1.alpha) };
  const o = positionOf(dhMatrix(row));
  const p2r: Serial2RParams = EX.arm2r;
  const T = mul4(
    dhMatrix({ theta: deg2rad(EX.arm2r.q1), d: 0, a: p2r.l1, alpha: 0 }),
    dhMatrix({ theta: deg2rad(EX.arm2r.q2), d: 0, a: p2r.l2, alpha: 0 }),
  );
  const phi = rad2deg(Math.atan2(T[1][0], T[0][0]));
  const zero = fk6(EPSON_C3, [0, 0, 0, 0, 0, 0]);
  return [
    {
      id: 'dh-1',
      title: 'Una fila de la tabla',
      ref: REF.dh,
      statement: 'Una fila de una tabla DH clásica vale $\\theta = 30°$, $d = 0.2$ m, $a = 0.5$ m, $\\alpha = 90°$. ¿Dónde queda el origen del sistema $i$ visto desde el sistema $i-1$?',
      hint: '{}^{i-1}p_{i} = (a\\cos\\theta,\\; a\\sin\\theta,\\; d)',
      fields: [f('x', 'x', 'm', o.x, 0.002), f('y', 'y', 'm', o.y, 0.002), f('z', 'z', 'm', o.z, 0.002)],
    },
    {
      id: 'dh-2',
      title: 'El brazo 2R con DH',
      ref: REF.dh,
      statement: `Escribe la tabla DH del brazo planar 2R con $l_1 = ${p2r.l1}$ m y $l_2 = ${p2r.l2}$ m (dos filas con $d = 0$ y $\\alpha = 0$). Con $q_1 = 30°$ y $q_2 = 60°$, multiplica las dos matrices. ¿Dónde queda el efector y con qué ángulo $\\varphi$ apunta su eje $x$?`,
      hint: '{}^{0}T_{2} = A_1(q_1)\\,A_2(q_2)',
      fields: [f('x', 'x', 'm', T[0][3], 0.002), f('y', 'y', 'm', T[1][3], 0.002), f('phi', 'φ', '°', phi, 0.5)],
    },
    {
      id: 'dh-3',
      title: 'La tabla del EPSON C3',
      ref: REF.dh,
      statement: 'Con la tabla DH del EPSON C3-A601S de la lección y todas las articulaciones en cero, ¿a qué altura queda el centro de la muñeca y a qué distancia horizontal del eje de J1?',
      hint: 'p_w = (a_1 + d_4\\ \\text{en magnitud},\\; 0,\\; d_1 + a_2)',
      fields: [f('r', 'Distancia horizontal', 'mm', mm(zero.wrist.x), 1), f('z', 'Altura', 'mm', mm(zero.wrist.z), 1)],
    },
  ];
}

function directExercises(): PackExercise[] {
  const deg = (q: readonly number[]) => q.map(deg2rad) as Joints6R;
  const a = fk6(EPSON_C3, deg([0, 0, 0, 0, 0, 0]), EX.fk1.tool).tip;
  const b = fk6(EPSON_C3, deg(EX.fk2.q)).tip;
  const c = fk6(EPSON_C3, deg(EX.fk3.q)).tip;
  return [
    {
      id: 'fk6-1',
      title: 'Herramienta en la brida',
      ref: REF.directa,
      statement: 'El EPSON C3 está en su posición de cero y lleva una herramienta recta de 100 mm sobre el eje de la brida. ¿Dónde queda la punta de la herramienta?',
      hint: 'd_6 = -(65 + L)\\ \\text{mm}',
      fields: [f('x', 'x', 'mm', mm(a.x), 1), f('y', 'y', 'mm', mm(a.y), 1), f('z', 'z', 'mm', mm(a.z), 1)],
    },
    {
      id: 'fk6-2',
      title: 'Girar la base',
      ref: REF.directa,
      statement: 'Sin herramienta, el EPSON C3 tiene $q_1 = 90°$ y las demás articulaciones en cero. ¿Dónde queda la brida?',
      fields: [f('x', 'x', 'mm', mm(b.x), 1), f('y', 'y', 'mm', mm(b.y), 1), f('z', 'z', 'mm', mm(b.z), 1)],
    },
    {
      id: 'fk6-3',
      title: 'Una postura cualquiera',
      ref: REF.directa,
      statement: 'Sin herramienta, el EPSON C3 tiene $q = (0°,\\,-45°,\\,30°,\\,0°,\\,45°,\\,0°)$. Multiplica las seis matrices de la tabla. ¿Dónde queda la brida? Puedes comprobarlo en el laboratorio.',
      hint: 'T = A_1 A_2 A_3 A_4 A_5 A_6',
      fields: [f('x', 'x', 'mm', mm(c.x), 1), f('y', 'y', 'mm', mm(c.y), 1), f('z', 'z', 'mm', mm(c.z), 1)],
    },
  ];
}

function inverseExercises(): PackExercise[] {
  const R = toolOrientation(EPSON_C3, deg2rad(EX.ik.heading), deg2rad(EX.ik.tilt), deg2rad(EX.ik.roll));
  const pos = EX.ik.pos;
  const pw = wristCenter(EPSON_C3, R, pos);
  const sols = ik6(EPSON_C3, R, pos);
  const fu = sols.find((s) => s.status === 'ok' && s.config.shoulder === 'front' && s.config.elbow === 'up');
  if (!fu || fu.status !== 'ok') throw new Error('Ejercicio de inversa mal planteado');
  const ok = sols.filter((s) => s.status === 'ok').length;
  const pose = 'la brida en $(350,\\;150,\\;200)$ mm, apuntando hacia abajo y con su eje $x$ paralelo al $X_0$ de la base';
  return [
    {
      id: 'ik6-1',
      title: 'Centro de la muñeca',
      ref: REF.inversa,
      statement: `Se quiere el EPSON C3 (sin herramienta) con ${pose}. La brida está a 65 mm del centro de la muñeca, sobre el eje de J6. ¿Dónde está el centro de la muñeca?`,
      hint: 'p_w = p + (l_6 + L)\\,\\hat a \\quad(\\hat a\\ \\text{apunta de la brida a la muñeca})',
      fields: [f('x', 'x', 'mm', mm(pw.x), 1), f('y', 'y', 'mm', mm(pw.y), 1), f('z', 'z', 'mm', mm(pw.z), 1)],
    },
    {
      id: 'ik6-2',
      title: 'Hombro delante, codo arriba',
      ref: REF.inversa,
      statement: `Para la misma pose (${pose}), resuelve el brazo con el hombro delante y el codo arriba. ¿Cuánto valen $q_1$ y $q_3$?`,
      hint: 'S_3 = \\dfrac{u^2 + v^2 - a_2^2 - d_4^2}{2\\,a_2\\,d_4},\\quad u = C_1 x_w + S_1 y_w - a_1,\\; v = z_w - d_1',
      fields: [f('q1', 'q₁', '°', rad2deg(fu.joints[0]), 0.5), f('q3', 'q₃', '°', rad2deg(fu.joints[2]), 0.5)],
    },
    {
      id: 'ik6-3',
      title: '¿Cuántas sirven?',
      ref: REF.inversa,
      statement: `La inversa de esa misma pose tiene 8 combinaciones (hombro, codo y signo de $\\sin q_5$). Con los rangos articulares del manual, ¿cuántas se pueden usar de verdad? El laboratorio del EPSON las lista todas.`,
      fields: [f('n', 'Soluciones válidas', '', ok, 0.4)],
    },
  ];
}

function jacobianExercises(): PackExercise[] {
  const p: Serial2RParams = EX.arm2r;
  const q = { q1: deg2rad(EX.arm2r.q1), q2: deg2rad(EX.arm2r.q2) };
  const J = jacobian2r(p, q);
  const { qd } = EX.jac1;
  const v = [J[0][0] * qd[0] + J[0][1] * qd[1], J[1][0] * qd[0] + J[1][1] * qd[1]];
  const { F } = EX.jac2;
  const tau = [J[0][0] * F[0] + J[1][0] * F[1], J[0][1] * F[0] + J[1][1] * F[1]];
  const det = jacobianDeterminant(p, q);
  const arm = `Un brazo 2R con $l_1 = ${p.l1}$ m y $l_2 = ${p.l2}$ m está en $q_1 = 30°$, $q_2 = 60°$.`;
  return [
    {
      id: 'jac-1',
      title: 'Velocidad del efector',
      ref: REF.jacobiano,
      statement: `${arm} Las articulaciones giran a $\\dot q_1 = 0.5$ rad/s y $\\dot q_2 = -0.2$ rad/s. ¿Qué velocidad tiene el efector?`,
      hint: '\\dot{p} = J(q)\\,\\dot q',
      fields: [f('vx', '$v_x$', 'm/s', v[0], 0.002), f('vy', '$v_y$', 'm/s', v[1], 0.002)],
    },
    {
      id: 'jac-2',
      title: 'Fuerza estática',
      ref: REF.jacobiano,
      statement: `${arm} El efector debe empujar hacia arriba con una fuerza $F = (0,\\;10)$ N sobre lo que tiene encima, sin moverse. ¿Qué pares tienen que dar los motores?`,
      hint: '\\tau = J^{T}(q)\\,F',
      fields: [f('t1', 'τ₁', 'N·m', tau[0], 0.01), f('t2', 'τ₂', 'N·m', tau[1], 0.01)],
    },
    {
      id: 'jac-3',
      title: 'Qué tan lejos de la singularidad',
      ref: REF.jacobiano,
      statement: `${arm} ¿Cuánto vale el determinante del jacobiano? ¿Con qué valor de $q_2$ entre 0° y 180° se anularía (escribe el mayor)?`,
      hint: '\\det J = l_1 l_2 \\sin q_2',
      fields: [f('det', 'det J', 'm²', det, 0.001), f('q2', 'q₂ singular', '°', 180, 0.5)],
    },
  ];
}

function dynamicsExercises(): PackExercise[] {
  const bar = EX.din;
  const t0 = gravityTorque(bar, 0);
  const t1 = torque({ ...bar, payload: EX.din2.payload }, deg2rad(EX.din2.q), EX.din2.qdd);
  const { tauMax } = EX.din3;
  const maxPayload = (tauMax - t0) / (G * bar.l);
  return [
    {
      id: 'din-1',
      title: 'Sostener un eslabón',
      ref: REF.dinamica,
      statement: `Un eslabón es una barra uniforme de ${bar.m} kg y ${bar.l} m que gira en un plano vertical alrededor de un extremo. ¿Qué par necesita el motor para sostenerlo quieto en horizontal ($q = 0$)? Usa $g = 9.81$ m/s².`,
      hint: '\\tau_g = m\\,g\\,\\tfrac{l}{2}\\cos q',
      fields: [f('tau', 'τ', 'N·m', t0, 0.01)],
    },
    {
      id: 'din-2',
      title: 'Acelerar con carga',
      ref: REF.dinamica,
      statement: `El mismo eslabón lleva 1 kg en la punta. En $q = 30°$ se quiere una aceleración $\\ddot q = 3$ rad/s² partiendo del reposo. ¿Qué par hace falta?`,
      hint: '\\tau = \\left(\\tfrac{1}{3}m l^2 + M l^2\\right)\\ddot q + \\left(m\\tfrac{l}{2} + M l\\right) g \\cos q',
      fields: [f('tau', 'τ', 'N·m', t1, 0.02)],
    },
    {
      id: 'din-3',
      title: 'Carga máxima',
      ref: REF.dinamica,
      statement: `El motor del eslabón (sin la carga anterior) da como máximo ${tauMax} N·m. ¿Qué masa puntual máxima se puede colgar en la punta y aún sostenerla quieta en horizontal?`,
      fields: [f('M', 'M', 'kg', maxPayload, 0.005)],
    },
  ];
}

function trajectoryExercises(): PackExercise[] {
  const j = EX.tray1;
  const [, , a2, a3] = cubicCoefficients(j.q0, j.qf, j.tf);
  const s = cubicAt(j.q0, j.qf, j.tf, j.t);
  const vq = quinticPeakVelocity(EX.tray3.q0, EX.tray3.qf, EX.tray3.tf);
  return [
    {
      id: 'tray-1',
      title: 'Coeficientes de una cúbica',
      ref: REF.trayectorias,
      statement: 'Una articulación debe ir de 20° a 75° en 4 s, saliendo y llegando en reposo, con un polinomio de tercer grado $q(t) = a_0 + a_1 t + a_2 t^2 + a_3 t^3$. ¿Cuánto valen $a_2$ y $a_3$?',
      hint: 'a_2 = \\dfrac{3\\,(q_f - q_0)}{t_f^2},\\quad a_3 = -\\dfrac{2\\,(q_f - q_0)}{t_f^3}',
      fields: [f('a2', 'a₂', '°/s²', a2, 0.01), f('a3', 'a₃', '°/s³', a3, 0.01)],
    },
    {
      id: 'tray-2',
      title: 'Dónde va al primer segundo',
      ref: REF.trayectorias,
      statement: 'Con la misma trayectoria cúbica, ¿qué ángulo y qué velocidad tiene la articulación en $t = 1$ s?',
      fields: [f('q', 'q', '°', s.q, 0.05), f('qd', 'q̇', '°/s', s.qd, 0.05)],
    },
    {
      id: 'tray-3',
      title: 'Pico de velocidad de una quíntica',
      ref: REF.trayectorias,
      statement: 'Otra articulación va de 0° a 60° en 3 s con un polinomio de quinto grado (velocidad y aceleración nulas en los extremos). ¿Cuál es su velocidad máxima?',
      hint: '\\dot q_{\\max} = \\dot q\\!\\left(\\tfrac{t_f}{2}\\right) = \\dfrac{15\\,(q_f - q_0)}{8\\,t_f}',
      fields: [f('v', 'q̇ máx', '°/s', vq, 0.05)],
    },
  ];
}

function controlExercises(): PackExercise[] {
  const g = pdGains({ J: 0.5, b: 0.1 }, 10, 1);
  const cl = closedLoop(EX.ctl2, EX.ctl2.kp, EX.ctl2.kd);
  const jr = reflectedInertia(EX.ctl3.jm, EX.ctl3.jl, EX.ctl3.N);
  return [
    {
      id: 'ctl-1',
      title: 'Ajustar un PD',
      ref: REF.control,
      statement: 'Una articulación se modela como $J\\ddot q + b\\dot q = \\tau$ con $J = 0.5$ kg·m² y $b = 0.1$ N·m·s/rad. Con $\\tau = K_p(q_d - q) - K_d\\dot q$, ¿qué ganancias dan $\\omega_n = 10$ rad/s con amortiguamiento crítico ($\\zeta = 1$)?',
      hint: 'J s^2 + (b + K_d)\\,s + K_p = 0 \\;\\Rightarrow\\; K_p = J\\omega_n^2,\\; K_d = 2\\zeta\\omega_n J - b',
      fields: [f('kp', 'Kp', 'N·m/rad', g.kp, 0.05), f('kd', 'Kd', 'N·m·s/rad', g.kd, 0.05)],
    },
    {
      id: 'ctl-2',
      title: 'Leer unas ganancias',
      ref: REF.control,
      statement: 'Otra articulación tiene $J = 0.2$ kg·m², sin fricción, y un PD con $K_p = 20$ y $K_d = 1$. ¿Qué amortiguamiento tiene el lazo y qué sobreimpulso (en %) dará ante un escalón?',
      hint: '\\zeta = \\dfrac{b + K_d}{2\\sqrt{K_p J}},\\quad M_p = e^{-\\zeta\\pi/\\sqrt{1-\\zeta^2}}',
      fields: [f('zeta', 'ζ', '', cl.zeta, 0.005), f('mp', 'Sobreimpulso', '%', overshoot(cl.zeta) * 100, 0.2)],
    },
    {
      id: 'ctl-3',
      title: 'Inercia a través de la reducción',
      ref: REF.control,
      statement: 'Un motor con rotor de 0.002 kg·m² mueve un brazo de 0.5 kg·m² a través de una reducción 50:1. ¿Qué inercia total "siente" el motor?',
      hint: 'J_{ef} = J_m + \\dfrac{J_L}{N^2}',
      fields: [f('j', 'J efectiva', 'kg·m²', jr, 0.00002)],
    },
  ];
}

// ---------------------------------------------------------------- lecciones (texto propio)

const t = (text: string) => ({ type: 'p' as const, text });
const m = (tex: string) => ({ type: 'math' as const, tex });
const note = (text: string) => ({ type: 'note' as const, text });

function course(): PackCourse {
  const c = EPSON_C3;
  return {
    id: 'manipuladores',
    title: 'Robótica de manipuladores',
    summary: 'De las transformaciones homogéneas al control de una articulación. Cada tema remite a los capítulos de Craig y Niku donde se amplía; los ejercicios se comprueban con el motor de la app.',
    lessons: [
      {
        id: 'transformaciones',
        title: 'Posición y orientación: transformaciones homogéneas',
        minutes: 12,
        ref: REF.transformaciones,
        blocks: [
          t('Para mover piezas y herramientas hay que decir dónde están y hacia dónde miran. A cada cuerpo se le pega un sistema de referencia y se describe ese sistema respecto a otro.'),
          t('La orientación de {B} respecto a {A} es una matriz de rotación ${}^{A}R_{B}$: sus columnas son los ejes unitarios de {B} escritos en {A}. Por eso es ortonormal, su determinante vale 1 y su inversa es su traspuesta.'),
          m('R_z(\\theta) = \\begin{bmatrix} \\cos\\theta & -\\sin\\theta & 0 \\\\ \\sin\\theta & \\cos\\theta & 0 \\\\ 0 & 0 & 1 \\end{bmatrix},\\qquad R^{-1} = R^{T}'),
          t('Posición y orientación juntas caben en una matriz 4×4. Con ella, cambiar un punto de sistema es una sola multiplicación, y encadenar sistemas es multiplicar matrices:'),
          m('{}^{A}T_{B} = \\begin{bmatrix} {}^{A}R_{B} & {}^{A}p_{B} \\\\ 0\\;0\\;0 & 1 \\end{bmatrix},\\qquad {}^{A}p = {}^{A}T_{B}\\,{}^{B}p,\\qquad {}^{A}T_{C} = {}^{A}T_{B}\\,{}^{B}T_{C}'),
          t('La inversa no exige invertir la 4×4: basta con trasponer la rotación y corregir la posición.'),
          m('{}^{B}T_{A} = \\begin{bmatrix} R^{T} & -R^{T}p \\\\ 0 & 1 \\end{bmatrix}'),
          note('El orden importa. Si cada giro se hace sobre los ejes ya girados, las matrices se multiplican por la derecha; si se hace sobre los ejes fijos de la base, por la izquierda.'),
          t('Cualquier rotación equivale a un único giro $\\theta$ alrededor de algún eje. El ángulo sale de la traza: $\\cos\\theta = (r_{11} + r_{22} + r_{33} - 1)/2$.'),
        ],
      },
      {
        id: 'denavit-hartenberg',
        title: 'La convención de Denavit-Hartenberg',
        minutes: 14,
        ref: REF.dh,
        blocks: [
          t('Una cadena serial se describe con cuatro números por articulación. La convención DH clásica coloca los sistemas así: el eje $z_{i-1}$ va sobre el eje de la articulación $i$, y $x_i$ va sobre la perpendicular común entre $z_{i-1}$ y $z_i$.'),
          {
            type: 'list',
            items: [
              '$\\theta_i$: giro alrededor de $z_{i-1}$, de $x_{i-1}$ a $x_i$ (la variable si la articulación es de rotación).',
              '$d_i$: desplazamiento a lo largo de $z_{i-1}$ (la variable si es prismática).',
              '$a_i$: distancia entre $z_{i-1}$ y $z_i$, medida sobre $x_i$.',
              '$\\alpha_i$: giro alrededor de $x_i$, de $z_{i-1}$ a $z_i$.',
            ],
          },
          m('A_i = R_z(\\theta_i)\\,T_z(d_i)\\,T_x(a_i)\\,R_x(\\alpha_i) = \\begin{bmatrix} C\\theta & -S\\theta\\,C\\alpha & S\\theta\\,S\\alpha & a\\,C\\theta \\\\ S\\theta & C\\theta\\,C\\alpha & -C\\theta\\,S\\alpha & a\\,S\\theta \\\\ 0 & S\\alpha & C\\alpha & d \\\\ 0 & 0 & 0 & 1 \\end{bmatrix}'),
          t('Tabla del EPSON C3-A601S usada en el laboratorio (clásica, distancias en mm; L es el largo de la herramienta):'),
          {
            type: 'table',
            head: ['i', 'θ', 'd', 'a', 'α'],
            rows: [
              ['1', '$q_1$', fmt(mm(c.d1), 0), fmt(mm(c.a1), 0), '+90°'],
              ['2', '$q_2 + 90°$', '0', fmt(mm(c.a2), 0), '0'],
              ['3', '$q_3$', '0', '0', '−90°'],
              ['4', '$q_4$', `−${fmt(mm(c.l4), 0)}`, '0', '+90°'],
              ['5', '$q_5$', '0', '0', '−90°'],
              ['6', '$q_6$', `−(${fmt(mm(c.l6), 0)} + L)`, '0', '0'],
            ],
          },
          note('Craig usa la variante modificada, que pone el sistema $i$ en la articulación $i$ y cambia el orden de las operaciones. Las dos describen el mismo robot, pero no se pueden mezclar filas de una y otra.'),
        ],
      },
      {
        id: 'directa-serial',
        title: 'Cinemática directa de una cadena serial',
        minutes: 10,
        ref: REF.directa,
        blocks: [
          t('Con la tabla escrita, la posición y orientación del extremo es el producto de las matrices de cada fila, en orden desde la base:'),
          m('{}^{0}T_{n} = A_1(q_1)\\,A_2(q_2)\\cdots A_n(q_n) = \\begin{bmatrix} n & o & a & p \\\\ 0 & 0 & 0 & 1 \\end{bmatrix}'),
          t('Las tres primeras columnas son los ejes del extremo vistos desde la base y la cuarta es su posición. Los productos parciales ${}^{0}T_{i}$ dan dónde está cada articulación, que es lo que dibuja la vista 3D.'),
          t(`En el EPSON con todo en cero, la brida queda en $(${fmt(mm(c.a1 + c.a2 + c.l4 + c.l6), 0)},\\;0,\\;${fmt(mm(c.d1 + c.a2), 0)})$ mm: el brazo y el antebrazo forman una L horizontal a ${fmt(mm(c.d1 + c.a2), 0)} mm del suelo, y la brida apunta hacia afuera. Son las cotas del manual.`),
          note('Comprueba siempre una tabla nueva en la posición de cero contra el dibujo del fabricante antes de usarla.'),
        ],
      },
      {
        id: 'inversa-serial',
        title: 'Cinemática inversa y desacoplo de la muñeca',
        minutes: 14,
        ref: REF.inversa,
        blocks: [
          t('La pregunta inversa (qué ángulos llevan el extremo a una pose dada) puede tener varias respuestas o ninguna. Hay dos caminos: una fórmula cerrada, cuando la geometría lo permite, o un método numérico que itera desde una estimación.'),
          t('Cuando los tres últimos ejes se cortan en un punto (muñeca esférica), el problema se parte en dos. El centro de la muñeca no depende de $q_4$, $q_5$, $q_6$, y está a una distancia fija del extremo sobre el eje de la última articulación:'),
          m('p_w = p - (d_6 + L)\\,a\\quad\\text{(en el EPSON el eje } z_6 \\text{ apunta hacia la muñeca, así que el signo cambia)}'),
          t('Con $p_w$ se resuelve el brazo: $q_1$ con atan2, y $q_2$, $q_3$ con la ley de cosenos en el plano del brazo. Salen hasta cuatro combinaciones (hombro delante o detrás, codo arriba o abajo).'),
          m('{}^{3}R_{6} = \\left({}^{0}R_{3}\\right)^{T} R'),
          t('De esa matriz salen $q_4$, $q_5$, $q_6$, con dos soluciones según el signo de $\\sin q_5$. En total, hasta 8 soluciones; los rangos articulares descartan varias.'),
          note('Usa atan2 y no arcsen o arccos: devuelve el cuadrante correcto. Cuando $\\sin q_5 = 0$ la muñeca es singular y solo se conoce la suma de $q_4$ y $q_6$.'),
        ],
      },
      {
        id: 'jacobiano-serial',
        title: 'Jacobiano, velocidades y fuerzas',
        minutes: 12,
        ref: REF.jacobiano,
        blocks: [
          t('El jacobiano relaciona las velocidades de las articulaciones con la velocidad lineal y angular del extremo. Para articulaciones de rotación, cada columna sale de la cinemática directa:'),
          m('\\begin{bmatrix} v \\\\ \\omega \\end{bmatrix} = J(q)\\,\\dot q,\\qquad J_i = \\begin{bmatrix} z_{i-1} \\times (p - o_{i-1}) \\\\ z_{i-1} \\end{bmatrix}'),
          t('Donde $\\det J = 0$ el robot pierde una dirección de movimiento: es una singularidad. Cerca de ella, mover el extremo despacio exige velocidades articulares muy grandes. El EPSON tiene tres tipos: muñeca ($\\sin q_5 = 0$), codo (brazo estirado, $\\cos q_3 = 0$) y hombro (muñeca sobre el eje de J1).'),
          t('El mismo jacobiano da los pares que equilibran una fuerza en el extremo, por el principio del trabajo virtual:'),
          m('\\tau = J^{T}(q)\\,F'),
          note('El laboratorio del EPSON muestra det J y los tres indicadores de singularidad mientras mueves el robot.'),
        ],
      },
      {
        id: 'dinamica',
        title: 'Dinámica: de las fuerzas al movimiento',
        minutes: 12,
        ref: REF.dinamica,
        blocks: [
          t('La cinemática no mira fuerzas. La dinámica dice qué pares hacen falta para un movimiento dado (problema inverso) o cómo se mueve el robot con unos pares dados (problema directo).'),
          t('Con Lagrange se parte de la energía cinética $K$ y la potencial $P$ de todo el robot:'),
          m('\\tau_i = \\frac{d}{dt}\\frac{\\partial \\mathcal{L}}{\\partial \\dot q_i} - \\frac{\\partial \\mathcal{L}}{\\partial q_i},\\qquad \\mathcal{L} = K - P'),
          t('Para cualquier manipulador el resultado tiene la misma forma: una matriz de inercia que cambia con la postura, términos de Coriolis y centrífugos, y gravedad.'),
          m('M(q)\\,\\ddot q + C(q,\\dot q)\\,\\dot q + g(q) = \\tau'),
          t('El caso más simple es un eslabón que gira en un plano vertical, una barra de masa $m$ y largo $l$ con una carga $M$ en la punta, y $q$ medido desde la horizontal:'),
          m('\\tau = \\left(\\tfrac{1}{3} m l^2 + M l^2\\right)\\ddot q + \\left(m\\tfrac{l}{2} + M l\\right) g\\cos q'),
          note('Newton-Euler recursivo llega a lo mismo y es más rápido de calcular para muchos eslabones. La app todavía no simula dinámica: llegará en la fase 0.9, solo con modelos probados.'),
        ],
      },
      {
        id: 'trayectorias',
        title: 'Generación de trayectorias',
        minutes: 10,
        ref: REF.trayectorias,
        blocks: [
          t('Una trayectoria dice dónde debe estar cada articulación en cada instante. Planificar en el espacio articular es simple y no pasa por singularidades; planificar en el espacio cartesiano (por ejemplo, una recta) exige resolver la inversa en cada punto.'),
          t('Para ir de $q_0$ a $q_f$ en $t_f$ segundos saliendo y llegando en reposo, basta un polinomio de tercer grado:'),
          m('q(t) = q_0 + \\frac{3\\,\\Delta}{t_f^2}\\,t^2 - \\frac{2\\,\\Delta}{t_f^3}\\,t^3,\\qquad \\Delta = q_f - q_0'),
          t('La cúbica arranca con un salto de aceleración. Si también se fija aceleración nula en los extremos, hace falta un polinomio de quinto grado, más suave para los motores y la estructura.'),
          m('q(t) = q_0 + \\Delta\\left(10\\,\\tau^3 - 15\\,\\tau^4 + 6\\,\\tau^5\\right),\\qquad \\tau = t/t_f'),
          note('Con puntos intermedios se encadenan tramos o se usan segmentos lineales con transiciones parabólicas, que mantienen velocidad constante en el centro.'),
        ],
      },
      {
        id: 'control-articular',
        title: 'Control de una articulación',
        minutes: 12,
        ref: REF.control,
        blocks: [
          t('Si cada articulación se trata por separado, el motor y su carga se parecen a una inercia con fricción: $J\\ddot q + b\\dot q = \\tau$. Un controlador PD corrige el error de posición y frena con la velocidad:'),
          m('\\tau = K_p\\,(q_d - q) - K_d\\,\\dot q \\;\\Longrightarrow\\; J s^2 + (b + K_d)\\,s + K_p = 0'),
          t('Ese lazo es un sistema de segundo orden. Sus ganancias fijan la frecuencia natural y el amortiguamiento:'),
          m('\\omega_n = \\sqrt{K_p/J},\\qquad \\zeta = \\frac{b + K_d}{2\\sqrt{K_p J}},\\qquad M_p = e^{-\\zeta\\pi/\\sqrt{1-\\zeta^2}}'),
          t('En robótica se busca casi siempre $\\zeta = 1$ (amortiguamiento crítico): llega lo más rápido posible sin pasarse, porque pasarse puede significar chocar.'),
          t('La reducción entre motor y eslabón ayuda: la inercia del brazo llega al motor dividida por el cuadrado de la relación, así que los cambios de postura le afectan poco.'),
          m('J_{ef} = J_m + J_L / N^2'),
          note('La gravedad y el acoplamiento entre eslabones son perturbaciones para este modelo. El control por par calculado usa el modelo dinámico completo para cancelarlas.'),
        ],
      },
    ],
    exercises: [
      ...transformExercises(),
      ...dhExercises(),
      ...directExercises(),
      ...inverseExercises(),
      ...jacobianExercises(),
      ...dynamicsExercises(),
      ...trajectoryExercises(),
      ...controlExercises(),
    ],
  };
}

/** Los cursos propios como paquete (no se guarda: se construye al cargar la app). */
export function buildOwnPack(): ContentPack {
  return {
    format: PACK_FORMAT,
    version: PACK_VERSION,
    id: 'robolab',
    title: 'Cursos de ROBO LAB',
    courses: [introCourse(), course()],
  };
}
