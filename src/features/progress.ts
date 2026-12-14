import { useCallback, useState } from 'react';
import { load, save } from '../app/storage';

export interface Progress {
  lessonsRead: string[];
  exercisesSolved: string[];
}

const EMPTY: Progress = { lessonsRead: [], exercisesSolved: [] };

export function useProgress(): [Progress, (kind: keyof Progress, id: string) => void] {
  const [p, setP] = useState<Progress>(() => ({ ...EMPTY, ...load<Progress>('progress', EMPTY) }));
  const mark = useCallback((kind: keyof Progress, id: string) => {
    setP((prev) => {
      if (prev[kind].includes(id)) return prev;
      const next = { ...prev, [kind]: [...prev[kind], id] };
      save('progress', next);
      return next;
    });
  }, []);
  return [p, mark];
}
