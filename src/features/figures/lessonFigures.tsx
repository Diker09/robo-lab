/** Figura de cada lección del curso de introducción. Son esquemas sin escala, salvo que el pie diga otra cosa. */
import type { ReactNode } from 'react';
import { ArchThumb } from './ArchThumb';
import { Arc, Arrow, C, Dot, Fig, Ground, Label, Line, Link, Path, Pivot, shift, type Px } from './draw';

/** Lienzo en píxeles, con y hacia abajo. */
const Px480 = ({ h, title, children }: { h: number; title: string; children: ReactNode }) => (
  <Fig box={[0, 0, 480, h]} title={title}>{() => children}</Fig>
);
const DARK = '#2A292D';

function Box({ x, y, w, h = 48, text, sub, color = C.ink }: { x: number; y: number; w: number; h?: number; text: string; sub?: string; color?: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={9} fill={DARK} stroke={color} strokeWidth={2} />
      <Label at={[x + w / 2, y + h / 2 - (sub ? 9 : 0)]} color={color} bold>{text}</Label>
      {sub && <Label at={[x + w / 2, y + h / 2 + 12]} color={C.muted} size={14}>{sub}</Label>}
    </g>
  );
}

const queEs = () => (
  <Px480 h={250} title="Ciclo de un robot: percibir con sensores, decidir con el controlador y actuar con motores sobre el entorno, que se vuelve a medir.">
    <Box x={16} y={22} w={130} h={60} text="Percibir" sub="sensores" color={C.ok} />
    <Box x={175} y={22} w={130} h={60} text="Decidir" sub="controlador" color={C.link} />
    <Box x={334} y={22} w={130} h={60} text="Actuar" sub="motores" color={C.accent} />
    <Arrow a={[146, 52]} b={[175, 52]} /><Arrow a={[305, 52]} b={[334, 52]} />
    <Box x={110} y={176} w={260} h={54} text="Entorno" sub="objetos, personas, el propio robot" color={C.metal} />
    <Path pts={[[399, 82], [399, 203]]} color={C.ink} w={2.5} /><Arrow a={[399, 203]} b={[370, 203]} />
    <Path pts={[[110, 203], [81, 203]]} color={C.ink} w={2.5} /><Arrow a={[81, 203]} b={[81, 82]} />
    <Label at={[240, 130]} color={C.muted}>se repite muchas veces por segundo</Label>
  </Px480>
);

const HITOS: [number, string][] = [[1920, 'La palabra «robot»'], [1961, 'Unimate, en la fábrica'], [1966, 'Shakey, móvil que razona'], [1978, 'PUMA y SCARA'], [1985, 'Robot Delta'], [1997, 'Sojourner, en Marte'], [2008, 'Se vende el primer UR5'], [2021, 'Ingenuity vuela en Marte']];
function historia() {
  const y = (i: number) => 26 + i * 40;
  return (
    <Px480 h={330} title={`Línea de tiempo: ${HITOS.map(([a, t]) => `${a}, ${t}`).join('; ')}.`}>
      <Line a={[150, 14]} b={[150, 318]} color={C.link} w={4} />
      {HITOS.map(([a, t], i) => <g key={a}>
        <Dot at={[150, y(i)]} color={i < 1 ? C.metal : i < 5 ? C.link : C.accent} r={7} />
        <Label at={[130, y(i)]} anchor="end" bold color={C.link}>{String(a)}</Label>
        <Label at={[174, y(i)]} anchor="start">{t}</Label>
      </g>)}
    </Px480>
  );
}

const ramas = () => (
  <Px480 h={300} title="La robótica en el centro, unida a mecánica, electrónica, control e informática, con las ramas por uso alrededor.">
    {([[92, 70, 'Mecánica', 'cuerpo'], [388, 70, 'Electrónica', 'nervios'], [92, 230, 'Control', 'reflejos'], [388, 230, 'Informática', 'decisiones']] as const).map(([x, y, a, b]) => <g key={a}>
      <Line a={[240, 150]} b={[x, y]} color={C.metal} w={3} />
      <Box x={x - 76} y={y - 30} w={152} h={60} text={a} sub={b} color={C.link} />
    </g>)}
    <circle cx={240} cy={150} r={54} fill={C.accent} stroke={C.ink} strokeWidth={2} />
    <Label at={[240, 150]} bold>Robótica</Label>
  </Px480>
);

function anatomia() {
  const [b, s, e, w, t]: Px[] = [[110, 250], [110, 170], [210, 80], [330, 120], [372, 160]];
  return (
    <Px480 h={290} title="Partes de un manipulador: base, hombro, codo, muñeca, eslabones y efector final.">
      <Ground at={[110, 262]} half={56} />
      <Link a={b} b={s} color={C.metal} w={24} /><Link a={s} b={e} w={18} /><Link a={e} b={w} w={15} /><Link a={w} b={t} color={C.accent} w={10} />
      <Path pts={[[380, 146], [404, 158], [400, 180]]} color={C.ink} w={5} /><Path pts={[[362, 170], [368, 194], [390, 198]]} color={C.ink} w={5} />
      <Pivot at={s} r={14} /><Pivot at={e} r={12} /><Pivot at={w} r={10} />
      <Label at={[140, 226]} anchor="start">base</Label><Label at={[84, 160]} anchor="end">hombro</Label>
      <Label at={[210, 50]}>codo</Label><Label at={[340, 92]}>muñeca</Label>
      <Label at={[176, 142]} anchor="start" color={C.link}>eslabón</Label>
      <Label at={[384, 226]} color={C.ask} bold>efector final</Label>
      <Arc c={s} r={34} from={-20} to={-75} color={C.ok} /><Label at={[156, 196]} anchor="start" color={C.ok}>articulación (R)</Label>
    </Px480>
  );
}

const TIPOS: [string, string][] = [['cartesian', 'Cartesiano'], ['scara', 'SCARA'], ['serial-6r', 'Articulado (6R)'], ['delta', 'Paralelo (Delta)']];
const manipuladores = () => <div className="thumb-grid">{TIPOS.map(([id, name]) => <div key={id}><ArchThumb id={id} name={name} /><span>{name}</span></div>)}</div>;

function moviles() {
  const wheel = (x: number, y: number, a = 0, mec = false) => <g key={`${x},${y}`} transform={`rotate(${a} ${x} ${y})`}>
    <rect x={x - 7} y={y - 17} width={14} height={34} rx={4} fill={C.accent} stroke={C.ink} />
    {mec && [-9, 0, 9].map((d) => <Line key={d} a={[x - 6, y + d + 4]} b={[x + 6, y + d - 4]} color={C.ink} />)}
  </g>;
  const body = (x: number) => <rect x={x - 34} y={66} width={68} height={100} rx={12} fill={C.link} stroke={C.ink} strokeWidth={1.5} />;
  return (
    <Px480 h={250} title="Tres bases móviles vistas desde arriba: diferencial, que avanza y gira; Ackermann, con ruedas delanteras que se orientan; y omnidireccional, que también va de lado.">
      {body(80)}{wheel(42, 116)}{wheel(118, 116)}<Dot at={[80, 82]} r={5} color={C.ink} />
      <Arrow a={[80, 60]} b={[80, 24]} color={C.ok} w={3} /><Arc c={[80, 116]} r={24} from={-40} to={220} color="#161517" w={3} />
      {body(240)}{wheel(204, 88, 24)}{wheel(276, 88, 24)}{wheel(204, 146)}{wheel(276, 146)}
      <Path pts={[[240, 60], [244, 46], [252, 36]]} color={C.ok} w={3} /><Arrow a={[250, 38]} b={[272, 20]} color={C.ok} w={3} />
      {body(400)}{wheel(364, 88, 0, true)}{wheel(436, 88, 0, true)}{wheel(364, 146, 0, true)}{wheel(436, 146, 0, true)}
      <Arrow a={[400, 60]} b={[400, 24]} color={C.ok} w={3} /><Arrow a={[446, 117]} b={[474, 117]} color={C.ok} w={3} /><Arrow a={[354, 117]} b={[326, 117]} color={C.ok} w={3} />
      <Label at={[80, 192]} bold>Diferencial</Label><Label at={[80, 214]} size={14} color={C.muted}>avanza y gira</Label>
      <Label at={[240, 192]} bold>Ackermann</Label><Label at={[240, 214]} size={14} color={C.muted}>gira en curva</Label>
      <Label at={[400, 192]} bold>Omnidireccional</Label><Label at={[400, 214]} size={14} color={C.muted}>también va de lado</Label>
    </Px480>
  );
}

function humanoides() {
  const person = (x: number, lean: number, ok: boolean) => {
    const hip: Px = [x + lean * 0.5, 150];
    const neck: Px = [x + lean, 80];
    const com: Px = [x + lean * 0.75, 122];
    const color = ok ? C.ok : C.accent;
    return <g>
      <Line a={[x - 60, 240]} b={[x + 90, 240]} color={C.metal} w={3} />
      <Link a={hip} b={[x - 22, 196]} w={10} /><Link a={[x - 22, 196]} b={[x - 24, 234]} w={10} />
      <Link a={hip} b={[x + 20, 194]} w={10} /><Link a={[x + 20, 194]} b={[x + 20, 234]} w={10} />
      <Link a={neck} b={hip} w={18} />
      <Link a={shift(neck, 0, 8)} b={shift(neck, -28, 46)} w={7} color={C.metal} /><Link a={shift(neck, 0, 8)} b={shift(neck, 30, 42)} w={7} color={C.metal} />
      <circle cx={neck[0]} cy={neck[1] - 24} r={16} fill={C.link} stroke={C.ink} strokeWidth={2} />
      <Line a={com} b={[com[0], 240]} dash color={color} w={2.5} /><Dot at={com} color={color} r={7} />
      <Line a={[x - 38, 246]} b={[x + 36, 246]} color={C.z} w={7} />
      <Dot at={[com[0], 246]} color={color} r={5} />
    </g>;
  };
  return (
    <Px480 h={300} title="Dos humanoides: en el primero la vertical del centro de masas cae dentro del apoyo; en el segundo, inclinado, cae fuera y se vuelca.">
      {person(120, 6, true)}{person(330, 88, false)}
      <Label at={[126, 22]} color={C.ok} bold>estable</Label><Label at={[300, 22]} color={C.ask} bold>se vuelca</Label>
      <Label at={[240, 280]} size={15} color={C.z}>azul: apoyo · punto: centro de masas y su vertical</Label>
    </Px480>
  );
}

function drones() {
  const c: Px = [240, 138];
  const R: [number, number, boolean][] = [[-88, -72, true], [88, -72, false], [88, 72, true], [-88, 72, false]];
  return (
    <Px480 h={280} title="Cuadricóptero visto desde arriba: los rotores en diagonal giran en el mismo sentido y las dos parejas en sentidos contrarios.">
      {R.map(([x, y]) => <Link key={`${x}${y}`} a={c} b={shift(c, x, y)} color={C.metal} w={12} />)}
      <rect x={210} y={110} width={60} height={56} rx={12} fill={C.link} stroke={C.ink} strokeWidth={2} />
      <Arrow a={[240, 104]} b={[240, 58]} color={C.ok} /><Label at={[240, 42]} color={C.ok} size={15}>frente</Label>
      {R.map(([x, y, cw]) => { const q = shift(c, x, y); const color = cw ? C.accent : C.z; return <g key={`r${x}${y}`}>
        <circle cx={q[0]} cy={q[1]} r={46} fill={color} fillOpacity={0.16} stroke={color} strokeWidth={1.5} />
        <Arc c={q} r={30} from={cw ? 150 : 30} to={cw ? -100 : 280} color={color} w={3} /><Pivot at={q} r={6} />
      </g>; })}
      <Label at={[8, 128]} anchor="start" color={C.ask} size={15}>rosa: horario</Label><Label at={[8, 150]} anchor="start" color={C.z} size={15}>azul: antihorario</Label>
      <Label at={[472, 128]} anchor="end" size={15} color={C.muted}>los pares</Label><Label at={[472, 150]} anchor="end" size={15} color={C.muted}>se cancelan</Label>
    </Px480>
  );
}

function cobots() {
  const o: Px = [150, 140];
  return (
    <Px480 h={280} title="Vigilancia de velocidad y separación: lejos, el robot va a velocidad normal; más cerca, reduce; en la zona interior, se detiene.">
      {([[124, C.ok], [88, C.link], [50, C.accent]] as const).map(([r, color]) => <circle key={r} cx={o[0]} cy={o[1]} r={r} fill={color} fillOpacity={0.14} stroke={color} strokeWidth={2} />)}
      <Link a={o} b={[176, 118]} w={11} /><Link a={[176, 118]} b={[166, 96]} w={9} color={C.accent} /><Pivot at={o} r={11} /><Pivot at={[176, 118]} r={6} />
      <circle cx={392} cy={96} r={13} fill={C.ink} /><path d="M370 158 q0 -44 22 -44 q22 0 22 44 z" fill={C.ink} />
      <Arrow a={[362, 136]} b={[292, 136]} color={C.ink} /><Label at={[392, 176]} size={15}>persona</Label>
      <Dot at={[306, 206]} color={C.ok} /><Label at={[322, 206]} anchor="start" size={15}>lejos: normal</Label>
      <Dot at={[306, 232]} color={C.link} /><Label at={[322, 232]} anchor="start" size={15}>cerca: reduce</Label>
      <Dot at={[306, 258]} color={C.accent} /><Label at={[322, 258]} anchor="start" size={15}>muy cerca: para</Label>
    </Px480>
  );
}

function sensores() {
  const wave = (y: number, phase: number) => {
    const pts: Px[] = [];
    let level = false;
    pts.push([70, y]);
    for (let x = 70 + phase; x <= 440; x += 40) { pts.push([x, level ? y - 40 : y]); level = !level; pts.push([x, level ? y - 40 : y]); }
    pts.push([450, level ? y - 40 : y]);
    return pts;
  };
  return (
    <Px480 h={230} title="Señales A y B de un encoder incremental, desfasadas un cuarto de ciclo. Cada ciclo tiene cuatro flancos que se pueden contar.">
      <Label at={[40, 56]} bold color={C.link}>A</Label><Path pts={wave(76, 20)} color={C.link} w={3.5} />
      <Label at={[40, 126]} bold color={C.z}>B</Label><Path pts={wave(146, 40)} color={C.z} w={3.5} />
      {[90, 110, 130, 150, 170].map((x) => <Line key={x} a={[x, 26]} b={[x, 164]} dash color={C.faint} />)}
      {[1, 2, 3, 4].map((n) => <Label key={n} at={[70 + n * 20, 178]} color={C.ok} bold size={15}>{String(n)}</Label>)}
      <Label at={[190, 178]} anchor="start" color={C.ok} size={15}>4 flancos = 1 pulso</Label>
      <Label at={[240, 208]} color={C.muted} size={15}>A va antes que B: gira en un sentido; si va B antes, en el otro</Label>
    </Px480>
  );
}

const actuadores = () => (
  <Px480 h={230} title="El motor da mucha velocidad y poco par; tras el reductor, la articulación recibe poca velocidad y mucho par.">
    <Line a={[130, 74]} b={[350, 74]} color={C.metal} w={9} />
    <Box x={14} y={42} w={124} h={64} text="Motor" color={C.ink} /><Box x={178} y={42} w={124} h={64} text="Reductor" sub="N : 1" color={C.link} /><Box x={342} y={42} w={124} h={64} text="Articulación" color={C.accent} />
    <Label at={[240, 136]} size={15} color={C.z}>velocidad</Label><Label at={[240, 186]} size={15} color={C.ask}>par</Label>
    <rect x={16} y={128} width={120} height={16} rx={4} fill={C.z} /><rect x={344} y={128} width={20} height={16} rx={4} fill={C.z} />
    <rect x={16} y={178} width={20} height={16} rx={4} fill={C.accent} /><rect x={344} y={178} width={108} height={16} rx={4} fill={C.accent} />
    <Label at={[240, 216]} size={14} color={C.muted}>barras orientativas, sin escala</Label>
  </Px480>
);

const modelos = () => (
  <Px480 h={280} title="Tres modelos del mismo brazo: el geométrico muestra medidas, el cinemático ángulos y posición, y el dinámico añade masas, pares y gravedad.">
    {[0, 1, 2].map((k) => {
      const x = 80 + k * 160;
      const [o, e, t]: Px[] = [[x - 42, 180], [x - 6, 112], [x + 46, 92]];
      return <g key={k}>
        {k > 0 && <Line a={[x - 80, 20]} b={[x - 80, 262]} color={C.faint} />}
        <Ground at={shift(o, 0, 13)} half={24} /><Link a={o} b={e} w={11} /><Link a={e} b={t} w={9} color={C.accent} /><Pivot at={o} r={8} /><Pivot at={e} r={7} />
        <Label at={[x, 26]} bold color={C.link}>{['Geométrico', 'Cinemático', 'Dinámico'][k]}</Label>
        {k === 0 && <><Label at={[x - 36, 136]} anchor="end">l₁</Label><Label at={[x + 18, 78]}>l₂</Label></>}
        {k === 1 && <><Line a={o} b={shift(o, 60, 0)} dash /><Arc c={o} r={32} from={0} to={62} color={C.ok} text="q₁" /><Arrow a={t} b={shift(t, 6, -40)} color={C.ok} /><Label at={shift(t, -8, -34)} color={C.ok}>v</Label></>}
        {k === 2 && <><Arrow a={[x - 24, 146]} b={[x - 24, 190]} color={C.x} /><Arrow a={[x + 20, 102]} b={[x + 20, 146]} color={C.x} /><Label at={[x + 40, 140]} color={C.x}>m·g</Label><Arc c={o} r={24} from={120} to={220} color={C.ask} w={3} /><Label at={shift(o, 0, -44)} color={C.ask}>τ</Label></>}
        <Label at={[x, 226]} size={14} color={C.muted}>{['¿cómo es?', '¿dónde está?', '¿qué par hace falta?'][k]}</Label>
      </g>;
    })}
    <Arrow a={[60, 256]} b={[420, 256]} color={C.muted} w={2} /><Label at={[240, 270]} size={14} color={C.muted}>más detalle, más datos necesarios</Label>
  </Px480>
);

const control = () => (
  <Px480 h={200} title="Lazo cerrado: la referencia menos la medida da el error, que entra al controlador; este manda al robot y el sensor devuelve la medida.">
    <Label at={[30, 48]}>pedido</Label><Arrow a={[10, 70]} b={[60, 70]} /><circle cx={74} cy={70} r={14} fill="#161517" stroke={C.ink} strokeWidth={2} /><Label at={[54, 96]}>−</Label>
    <Arrow a={[88, 70]} b={[136, 70]} /><Label at={[110, 50]} color={C.ask}>error</Label>
    <Box x={136} y={46} w={120} text="Controlador" color={C.link} /><Arrow a={[256, 70]} b={[302, 70]} />
    <Box x={302} y={46} w={100} text="Robot" color={C.accent} /><Arrow a={[402, 70]} b={[472, 70]} /><Label at={[444, 48]}>real</Label>
    <Path pts={[[432, 70], [432, 156], [292, 156]]} color={C.ink} w={2.5} /><Box x={192} y={132} w={100} text="Sensor" color={C.ok} />
    <Path pts={[[192, 156], [74, 156]]} color={C.ink} w={2.5} /><Arrow a={[74, 156]} b={[74, 84]} />
  </Px480>
);

const software = () => (
  <Px480 h={270} title="Capas del software de un robot: tarea, percepción y planificación, control y hardware; la seguridad las cruza todas.">
    {([['Tarea', '«pon la pieza en la caja»', C.accent], ['Percibir y planear', 'visión, mapas, caminos', C.link], ['Control', 'seguir la trayectoria', C.ok], ['Hardware', 'sensores y motores', C.metal]] as const).map(([a, b, color], i) => <g key={a}>
      <Box x={20} y={14 + i * 64} w={320} h={50} text={a} sub={b} color={color} />
    </g>)}
    <rect x={364} y={14} width={96} height={242} rx={9} fill={DARK} stroke={C.x} strokeWidth={2} />
    <Label at={[412, 124]} color={C.x} bold>Seguridad</Label><Label at={[412, 148]} size={14} color={C.muted}>en todas</Label>
  </Px480>
);

const FIGURES: Record<string, () => ReactNode> = {
  'que-es-un-robot': queEs, historia, ramas, anatomia, manipuladores, moviles, humanoides, drones, cobots, sensores, actuadores, modelos, control, 'software-etica': software,
};

/** Figura de una lección del curso de introducción, o null. */
export function introFigure(id: string): ReactNode {
  return Object.prototype.hasOwnProperty.call(FIGURES, id) ? FIGURES[id]() : null;
}
