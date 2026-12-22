import { ROUTES, type RouteId } from '../../app/routes';
import { APP_VERSION } from '../../app/version';
import { ARCHITECTURES } from '../../core/architectures/registry';
import { deg2rad } from '../../core/math/angles';
import { BRAD4, pendingCount } from '../../core/robots/brad4';
import { buildExercises } from '../../core/assessment/exercises2r';
import { Icon } from '../../ui/Icon';
import { ArmView } from '../../ui/ArmView';
import { AVAILABLE_LESSONS } from '../academy/lessons';
import { PaletteCard } from '../appearance/PaletteCard';
import { progressId } from '../content/pack';
import { useAllPacks } from '../content/useContent';
import { DEFAULT_PARAMS } from '../lab/labState';
import { useProgress } from '../progress';

const MODULES: { id: RouteId; title: string; text: string; state: string }[] = [
  { id: 'academia', title: 'Academia', text: 'Qué es un robot, tipos, sensores y control; después, cinemática y manipuladores.', state: 'Disponible' },
  { id: 'laboratorio', title: 'Laboratorio', text: '2R, 3R, SCARA, cartesiano, EPSON C3 y Delta invertido, con medidas editables.', state: 'Disponible' },
  { id: 'explorador', title: 'Arquitecturas', text: 'Diez arquitecturas con su modelo y su versión prevista.', state: 'Catálogo' },
  { id: 'mis-robots', title: 'Mis robots', text: 'BRAD-4 y tus brazos 2R guardados.', state: 'Parcial' },
  { id: 'evaluacion', title: 'Evaluación', text: 'Preguntas y retos con figura que se corrigen solos.', state: 'Disponible' },
];

export function Dashboard({ go }: { go: (r: RouteId) => void }) {
  const [progress] = useProgress();
  const { packs } = useAllPacks();
  const lessonIds = new Set([
    ...AVAILABLE_LESSONS.map((l) => l.id),
    ...packs.flatMap((p) => p.courses.flatMap((c) => c.lessons.map((l) => progressId(p.id, c.id, l.id)))),
  ]);
  const exerciseIds = new Set([
    ...buildExercises().map((e) => e.id),
    ...packs.flatMap((p) => p.courses.flatMap((c) => c.exercises.map((e) => progressId(p.id, c.id, e.id)))),
  ]);
  const read = progress.lessonsRead.filter((id) => lessonIds.has(id)).length;
  const solved = progress.exercisesSolved.filter((id) => exerciseIds.has(id)).length;
  const available = ARCHITECTURES.filter((a) => a.status === 'available').length;
  return (
    <div className="page">
      <section className="hero">
        <div className="hero-text">
          <p className="kicker">ROBO LAB · versión {APP_VERSION}</p>
          <h1>Aprende robótica moviendo robots, no leyendo PDFs</h1>
          <p className="lede">
            Empieza por qué es un robot y qué tipos hay. Después, mueve brazos y aprende la cinemática que usarás en tu Delta invertido.
          </p>
          <div className="actions">
            <button className="btn" onClick={() => go('laboratorio')}>Abrir el laboratorio</button>
            <button className="btn ghost" onClick={() => go('academia')}>Empezar la primera lección</button>
          </div>
          <div className="stats">
            <div><b className="num">{read}/{lessonIds.size}</b><span>lecciones leídas</span></div>
            <div><b className="num">{solved}/{exerciseIds.size}</b><span>retos resueltos</span></div>
            <div><b className="num">{available}/{ARCHITECTURES.length}</b><span>arquitecturas con motor</span></div>
          </div>
        </div>
        <figure className="hero-fig">
          <ArmView params={DEFAULT_PARAMS} joints={{ q1: deg2rad(35), q2: deg2rad(55) }} showGrid showAngles
            label="Brazo 2R en q1 35 grados y q2 55 grados" />
          <figcaption>Pose calculada por el motor 2R: q₁ = 35°, q₂ = 55°, l₁ = 0.4 m, l₂ = 0.3 m.</figcaption>
        </figure>
      </section>

      <section className="modules">
        {MODULES.map((m) => (
          <button key={m.id} className="card module" onClick={() => go(m.id)}>
            <span className="module-icon"><Icon name={ROUTES.find((r) => r.id === m.id)!.icon} size={26} /></span>
            <span className="module-state">{m.state}</span>
            <h2>{m.title}</h2>
            <p>{m.text}</p>
          </button>
        ))}
      </section>

      <section className="card featured brad-strip">
        <div>
          <h2>{BRAD4.name}</h2>
          <p>Tu proyecto de grado tiene prioridad. Ya puedes mover un Delta invertido con tus medidas en el laboratorio. Al modelo real de
            BRAD-4 le faltan {pendingCount(BRAD4)} datos.</p>
        </div>
        <button className="btn" onClick={() => go('mis-robots')}>Ver qué falta</button>
      </section>

      <PaletteCard />
    </div>
  );
}
