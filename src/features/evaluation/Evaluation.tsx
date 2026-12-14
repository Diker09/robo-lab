import { useMemo, useState } from 'react';
import { buildExercises, gradeField, type Exercise, type FieldVerdict } from '../../core/assessment/exercises2r';
import { Tex } from '../../ui/Tex';
import { useProgress } from '../progress';

function ExerciseCard({ ex, solved, onSolved }: { ex: Exercise; solved: boolean; onSolved: () => void }) {
  const [vals, setVals] = useState<Record<string, string>>({});
  const [verdicts, setVerdicts] = useState<Record<string, FieldVerdict> | null>(null);
  const [hint, setHint] = useState(false);
  const [tries, setTries] = useState(0);

  const check = () => {
    const v: Record<string, FieldVerdict> = {};
    for (const f of ex.fields) v[f.key] = gradeField(f, vals[f.key] ?? '');
    setVerdicts(v);
    setTries((t) => t + 1);
    if (Object.values(v).every((x) => x === 'correct')) onSolved();
  };
  const allOk = verdicts && Object.values(verdicts).every((x) => x === 'correct');

  return (
    <article className="card exercise">
      <div className="arch-top"><h2>{ex.title}</h2>{(solved || allOk) && <span className="badge badge-available">Resuelto</span>}</div>
      <p>{ex.statement}</p>
      <div className="ex-fields">
        {ex.fields.map((f) => (
          <label key={f.key} className={`field ${verdicts?.[f.key] ?? ''}`}>
            <span>{f.label} ({f.unit})</span>
            <input inputMode="decimal" value={vals[f.key] ?? ''} onChange={(e) => setVals({ ...vals, [f.key]: e.target.value })} />
            {verdicts?.[f.key] === 'wrong' && <em>Revisa este valor</em>}
            {verdicts?.[f.key] === 'invalid' && <em>Escribe un número</em>}
          </label>
        ))}
      </div>
      <div className="actions">
        <button className="btn" onClick={check}>Comprobar</button>
        {ex.hint && <button className="btn ghost" onClick={() => setHint(!hint)}>{hint ? 'Ocultar fórmula' : 'Ver fórmula'}</button>}
      </div>
      {hint && ex.hint && <Tex block math={ex.hint} />}
      {tries >= 2 && !allOk && (
        <p className="small">Solución: {ex.fields.map((f) => `${f.label} = ${f.expected.toFixed(3)} ${f.unit}`).join(' · ')}
          {' '}(tolerancia ± {ex.fields[0].tolerance} {ex.fields[0].unit}).</p>
      )}
    </article>
  );
}

export function Evaluation() {
  const exercises = useMemo(buildExercises, []);
  const [progress, mark] = useProgress();
  const done = exercises.filter((e) => progress.exercisesSolved.includes(e.id)).length;
  return (
    <div className="page narrow">
      <header className="page-head">
        <h1>Evaluación</h1>
        <p className="lede">Las respuestas se comparan con el motor matemático, no con valores escritos a mano.</p>
      </header>
      <div className="progress-line">
        <div className="meter-bar"><div style={{ width: `${(done / exercises.length) * 100}%` }} /></div>
        <span className="small">{done} de {exercises.length} retos del 2R resueltos</span>
      </div>
      {exercises.map((ex) => (
        <ExerciseCard key={ex.id} ex={ex} solved={progress.exercisesSolved.includes(ex.id)} onSolved={() => mark('exercisesSolved', ex.id)} />
      ))}
    </div>
  );
}
