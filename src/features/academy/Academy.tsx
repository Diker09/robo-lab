import { useState } from 'react';
import type { RouteId } from '../../app/routes';
import { PackPanel } from '../content/PackPanel';
import { Blocks } from '../content/RichText';
import { progressId, type ContentPack, type PackCourse, type PackLesson } from '../content/pack';
import { useAllPacks } from '../content/useContent';
import { introFigure } from '../figures/lessonFigures';
import { useProgress } from '../progress';
import { COURSES, type Lesson } from './lessons';

type Open =
  | { kind: 'legacy'; lesson: Lesson }
  | { kind: 'pack'; pack: ContentPack; course: PackCourse; lesson: PackLesson; pid: string };

function LessonRow({ n, title, status, disabled, onOpen }: { n: number; title: string; status: string; disabled?: boolean; onOpen: () => void }) {
  return (
    <li>
      <button className="lesson-row" disabled={disabled} onClick={onOpen}>
        <span className="lesson-n num">{n}</span>
        <span className="lesson-t">{title}</span>
        <span className="lesson-s">{status}</span>
      </button>
    </li>
  );
}

export function Academy({ go }: { go: (r: RouteId) => void }) {
  const [progress, mark] = useProgress();
  const { packs, imported, setImported } = useAllPacks();
  const [open, setOpen] = useState<Open | null>(null);
  const legacy = COURSES[0];
  // Al abrir o cambiar de lección se empieza a leer desde arriba.
  const openLesson = (o: Open) => {
    setOpen(o);
    window.scrollTo(0, 0);
  };

  if (open) {
    const pid = open.kind === 'legacy' ? open.lesson.id : open.pid;
    const done = progress.lessonsRead.includes(pid);
    const back = open.kind === 'legacy' ? legacy.title : open.course.title;
    const minutes = open.lesson.minutes;
    const intro = open.kind === 'pack' && open.pack.id === 'robolab' && open.course.id === 'introduccion';
    const figure = intro ? introFigure(open.lesson.id) : null;
    const next = open.kind === 'pack' ? open.course.lessons[open.course.lessons.indexOf(open.lesson) + 1] : undefined;
    const ref = open.kind === 'legacy'
      ? <>Referencia: Spong, Hutchinson y Vidyasagar, <i>Robot Modeling and Control</i>.</>
      : open.lesson.ref ? <>Para ampliar: {open.lesson.ref}.</> : open.pack.source ? <>Fuente: {open.pack.source}.</> : null;
    return (
      <div className="page narrow">
        <button className="link-btn" onClick={() => setOpen(null)}>← {back}</button>
        <article className="lesson">
          <h1>{open.lesson.title}</h1>
          <p className="small">{minutes ? `Lectura de ${minutes} minutos · ` : ''}{ref}</p>
          {figure && <figure className="fig">{figure}</figure>}
          {open.kind === 'legacy' ? open.lesson.body : <Blocks blocks={open.lesson.blocks} />}
        </article>
        <div className="actions">
          {open.kind === 'pack' && next && (
            <button className="btn" onClick={() => {
              mark('lessonsRead', pid);
              openLesson({ ...open, lesson: next, pid: progressId(open.pack.id, open.course.id, next.id) });
            }}>Siguiente: {next.title}</button>
          )}
          {!intro && <button className={`btn${next ? ' ghost' : ''}`} onClick={() => go('laboratorio')}>Probar en el laboratorio</button>}
          {open.kind === 'pack' && <button className="btn ghost" onClick={() => go('evaluacion')}>Ir a los ejercicios</button>}
          <button className="btn ghost" disabled={done} onClick={() => mark('lessonsRead', pid)}>
            {done ? 'Leída' : 'Marcar como leída'}
          </button>
        </div>
      </div>
    );
  }

  // La introducción va primero; después, los fundamentos de cinemática y el resto de cursos.
  type Card = { pack: ContentPack; course: PackCourse };
  const cards: Card[] = packs.flatMap((pack) => pack.courses.filter((c) => c.lessons.length).map((course) => ({ pack, course })));
  const isIntro = ({ pack, course }: Card) => pack.id === 'robolab' && course.id === 'introduccion';
  const courseCard = ({ pack, course }: Card) => (
    <section className="card" key={`${pack.id}/${course.id}`}>
      <h2>{course.title}</h2>
      {course.summary && <p>{course.summary}</p>}
      {pack.id !== 'robolab' && <p className="small">Paquete privado: {pack.title}{pack.source ? ` · ${pack.source}` : ''}</p>}
      <ol className="lesson-list">
        {course.lessons.map((l, i) => {
          const pid = progressId(pack.id, course.id, l.id);
          const read = progress.lessonsRead.includes(pid);
          return (
            <LessonRow key={l.id} n={i + 1} title={l.title}
              status={read ? 'Leída' : l.minutes ? `${l.minutes} min` : ''}
              onOpen={() => openLesson({ kind: 'pack', pack, course, lesson: l, pid })} />
          );
        })}
      </ol>
    </section>
  );

  return (
    <div className="page">
      <header className="page-head">
        <h1>Academia</h1>
        <p className="lede">Empieza por la introducción si es tu primer contacto con los robots. Robótica primero; Electrónica de Potencia llega después.</p>
      </header>
      {cards.filter(isIntro).map(courseCard)}
      <section className="card">
        <h2>{legacy.title}</h2>
        <p>{legacy.summary}</p>
        <ol className="lesson-list">
          {legacy.lessons.map((l, i) => {
            const read = progress.lessonsRead.includes(l.id);
            return (
              <LessonRow key={l.id} n={i + 1} title={l.title} disabled={!l.body}
                status={!l.body ? 'Próximamente' : read ? 'Leída' : `${l.minutes} min`}
                onOpen={() => openLesson({ kind: 'legacy', lesson: l })} />
            );
          })}
        </ol>
      </section>
      {cards.filter((c) => !isIntro(c)).map(courseCard)}
      <PackPanel imported={imported} setImported={setImported} />
      <section className="card muted-card">
        <h2>Electrónica de Potencia</h2>
        <p>Se incorporará en una fase posterior, cuando el núcleo de robótica esté estable.</p>
      </section>
    </div>
  );
}
