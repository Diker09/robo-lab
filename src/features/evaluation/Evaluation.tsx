import { useMemo, useState, type ReactNode } from 'react';
import { buildExercises, gradeField, type FieldVerdict, type NumericField } from '../../core/assessment/exercises2r';
import { Tex } from '../../ui/Tex';
import { Blocks, RichText } from '../content/RichText';
import { progressId, type Block } from '../content/pack';
import { useAllPacks } from '../content/useContent';
import { exerciseFigure } from '../figures/exerciseFigures';
import { useProgress } from '../progress';

interface CardData {
  pid: string;
  title: string;
  statement: string;
  /** Figura propia (solo los ejercicios de la app; los paquetes traen las suyas en `data`). */
  figure?: ReactNode;
  data?: Block[];
  ref?: string;
  hint?: string;
  fields: NumericField[];
  solution?: Block[];
}

/** Muestra un número sin ceros de más y con las cifras que pide la tolerancia. */
function fmt(v: number, tol: number): string {
  const d = Math.min(6, Math.max(0, Math.ceil(-Math.log10(tol)) + 1));
  return String(Number(v.toFixed(d)));
}

function ExerciseCard({ ex, solved, onSolved }: { ex: CardData; solved: boolean; onSolved: () => void }) {
  const [vals, setVals] = useState<Record<string, string>>({});
  const [verdicts, setVerdicts] = useState<Record<string, FieldVerdict> | null>(null);
  const [hint, setHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [tries, setTries] = useState(0);
  const numeric = ex.fields.length > 0;

  const check = () => {
    const v: Record<string, FieldVerdict> = {};
    for (const f of ex.fields) v[f.key] = gradeField(f, vals[f.key] ?? '');
    setVerdicts(v);
    setTries((t) => t + 1);
    if (Object.values(v).every((x) => x === 'correct')) onSolved();
  };
  const allOk = verdicts && Object.values(verdicts).every((x) => x === 'correct');
  const revealNumbers = numeric && tries >= 2 && !allOk;

  return (
    <article className="card exercise">
      <div className="arch-top"><h2>{ex.title}</h2>{(solved || allOk) && <span className="badge badge-available">Resuelto</span>}</div>
      {ex.ref && <p className="small ex-ref">Para ampliar: {ex.ref}</p>}
      <p><RichText text={ex.statement} /></p>
      {ex.figure && <figure className="fig">{ex.figure}</figure>}
      {ex.data && <Blocks blocks={ex.data} />}
      {numeric && (
        <div className="ex-fields">
          {ex.fields.map((f) => (
            <label key={f.key} className={`field ${verdicts?.[f.key] ?? ''}`}>
              <span><RichText text={f.label} />{f.unit ? ` (${f.unit})` : ''}</span>
              <input inputMode="decimal" value={vals[f.key] ?? ''} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
              {verdicts?.[f.key] === 'wrong' && <em>Revisa este valor</em>}
              {verdicts?.[f.key] === 'invalid' && <em>Escribe un número</em>}
            </label>
          ))}
        </div>
      )}
      <div className="actions">
        {numeric && <button className="btn" onClick={check}>Comprobar</button>}
        {ex.hint && <button className="btn ghost" onClick={() => setHint(!hint)}>{hint ? 'Ocultar fórmula' : 'Ver fórmula'}</button>}
        {ex.solution && (!numeric || revealNumbers || allOk) && (
          <button className="btn ghost" onClick={() => setShowSolution(!showSolution)}>{showSolution ? 'Ocultar solución' : 'Ver solución'}</button>
        )}
        {!numeric && !solved && <button className="btn ghost" onClick={onSolved}>Marcar como resuelto</button>}
      </div>
      {hint && ex.hint && <Tex block math={ex.hint} />}
      {revealNumbers && (
        <p className="small">Solución: <RichText text={ex.fields.map((f) => `${f.label} = ${fmt(f.expected, f.tolerance)}${f.unit ? ` ${f.unit}` : ''} (± ${fmt(f.tolerance, f.tolerance)})`).join(' · ')} />.</p>
      )}
      {showSolution && ex.solution && <div className="lesson"><Blocks blocks={ex.solution} /></div>}
    </article>
  );
}

function Section({ title, note, cards, solvedIds, mark }: {
  title: string;
  note?: ReactNode;
  cards: CardData[];
  solvedIds: string[];
  mark: (id: string) => void;
}) {
  const done = cards.filter((c) => solvedIds.includes(c.pid)).length;
  return (
    <section className="eval-section">
      <h2>{title}</h2>
      {note && <p className="small">{note}</p>}
      <div className="progress-line">
        <div className="meter-bar"><div style={{ width: `${cards.length ? (done / cards.length) * 100 : 0}%` }} /></div>
        <span className="small">{done} de {cards.length} resueltos</span>
      </div>
      {cards.map((c) => (
        <ExerciseCard key={c.pid} ex={c} solved={solvedIds.includes(c.pid)} onSolved={() => mark(c.pid)} />
      ))}
    </section>
  );
}

export function Evaluation() {
  const twoR = useMemo<CardData[]>(() => buildExercises().map((e) => ({ ...e, pid: e.id, figure: exerciseFigure(e.id) })), []);
  const { packs } = useAllPacks();
  const [progress, mark] = useProgress();
  const markSolved = (id: string) => mark('exercisesSolved', id);
  const sections = useMemo(() => packs.flatMap((pack) => pack.courses.filter((c) => c.exercises.length).map((course) => ({
    key: `${pack.id}/${course.id}`,
    title: course.title,
    note: pack.id === 'robolab' ? undefined : `Paquete privado: ${pack.title}. Se compara con las respuestas que trae el paquete.`,
    cards: course.exercises.map<CardData>((e) => ({ ...e, pid: progressId(pack.id, course.id, e.id), fields: e.fields ?? [], figure: pack.id === 'robolab' ? exerciseFigure(e.id) : undefined })),
  }))), [packs]);
  return (
    <div className="page narrow">
      <header className="page-head">
        <h1>Evaluación</h1>
        <p className="lede">Las respuestas de los retos de la app se calculan con el motor matemático, no se escriben a mano.</p>
      </header>
      <Section title="Brazo 2R" cards={twoR} solvedIds={progress.exercisesSolved} mark={markSolved} />
      {sections.map((s) => (
        <Section key={s.key} title={s.title} note={s.note} cards={s.cards} solvedIds={progress.exercisesSolved} mark={markSolved} />
      ))}
    </div>
  );
}
