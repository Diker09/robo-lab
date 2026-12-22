import { useMemo } from 'react';
import { usePersistentState } from '../../app/usePersistentState';
import { buildOwnPack } from './manipuladores';
import { PACKS_KEY, sanitizePacks, type ContentPack } from './pack';

let builtin: ContentPack | null = null;
/** Los cursos propios se construyen una vez (calcula las respuestas con el motor). */
export function builtinPack(): ContentPack {
  return (builtin ??= buildOwnPack());
}

/** Paquetes importados, guardados solo en este dispositivo. */
export function useImportedPacks() {
  return usePersistentState<ContentPack[]>(PACKS_KEY, [], sanitizePacks as (v: ContentPack[]) => ContentPack[]);
}

/** Todos los paquetes: primero el propio, luego los importados. */
export function useAllPacks(): { packs: ContentPack[]; imported: ContentPack[]; setImported: ReturnType<typeof useImportedPacks>[1] } {
  const [imported, setImported] = useImportedPacks();
  const packs = useMemo(() => [builtinPack(), ...imported], [imported]);
  return { packs, imported, setImported };
}
