import { useState } from 'react';
import type { RouteId } from '../../app/routes';
import { useProgress } from '../progress';
import { COURSES } from './lessons';

export function Academy({ go }: { go: (r: RouteId) => void }) {
  const [progress, mark] = useProgress();
  const [open, setOpen] = useState<string | null>(null);
  const course = COURSES[0];
  const lesson = course.lessons.find((l) => l.id === open && l.body);

  if (lesson) {
    const done = progress.lessonsRead.includes(lesson.id);
    return (
      <div className="page narrow">
        <button className="link-btn" onClick={() => setOpen(null)}>← {course.title}</button>
        <article className="lesson">
          <h1>{lesson.title}</h1>
          <p className="small">Lectura de {lesson.minutes} minutos · Referencia: Spong, Hutchinson y Vidyasagar, <i>Robot Modeling and Control</i>.</p>
          {lesson.body}
        </article>
        <div className="actions">
          <button className="btn" onClick={() => go('laboratorio')}>Probar en el laboratorio</button>
          <button className="btn ghost" disabled={done} onClick={() => mark('lessonsRead', lesson.id)}>
            {done ? 'Leída' : 'Marcar como leída'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <header className="page-head">
        <h1>Academia</h1>
        <p className="lede">Cursos cortos con fórmulas verificables. Robótica primero; Electrónica de Potencia llega después.</p>
      </header>
      <section className="card">
        <h2>{course.title}</h2>
        <p>{course.summary}</p>
        <ol className="lesson-list">
          {course.lessons.map((l, i) => {
            const read = progress.lessonsRead.includes(l.id);
            return (
              <li key={l.id}>
                <button className="lesson-row" disabled={!l.body} onClick={() => setOpen(l.id)}>
                  <span className="lesson-n num">{i + 1}</span>
                  <span className="lesson-t">{l.title}</span>
                  <span className="lesson-s">{!l.body ? 'Próximamente' : read ? 'Leída' : `${l.minutes} min`}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="card muted-card">
        <h2>Electrónica de Potencia</h2>
        <p>Se incorporará en una fase posterior, cuando el núcleo de robótica esté estable.</p>
      </section>
    </div>
  );
}
