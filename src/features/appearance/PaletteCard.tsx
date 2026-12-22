import { useEffect, useState } from 'react';
import { usePersistentState } from '../../app/usePersistentState';
import { parseHex } from '../../core/color';
import { applyPalette, DEFAULT_PALETTE, PALETTE_KEY, paletteWarnings, parseThree, samePalette, sanitizePalette, type Palette } from './palette';

const ROLES: { key: keyof Palette; share: number; name: string; use: string }[] = [
  { key: 'main', share: 60, name: 'Principal', use: 'fondo y tarjetas' },
  { key: 'second', share: 30, name: 'Secundario', use: 'menú, botones y lienzos' },
  { key: 'accent', share: 10, name: 'Acento', use: 'detalles y avisos' },
];

export function PaletteCard() {
  const [palette, setPalette, loaded] = usePersistentState<Palette>(PALETTE_KEY, DEFAULT_PALETTE, sanitizePalette);
  /** Lo que se está escribiendo; mientras no sea un hex válido, el color aplicado no cambia. */
  const [draft, setDraft] = useState<Partial<Palette>>({});

  // Hasta leer lo guardado no se aplica nada: main.tsx ya puso la paleta del usuario.
  useEffect(() => {
    if (loaded) applyPalette(palette);
  }, [palette, loaded]);

  const change = (key: keyof Palette, text: string) => {
    const three = parseThree(text);
    if (three) {
      setDraft({});
      setPalette(three);
      return;
    }
    setDraft((d) => ({ ...d, [key]: text }));
    const hex = parseHex(text);
    // Con 3 cifras aún puede faltar por escribir: se aplica al salir del campo.
    if (hex && text.replace('#', '').trim().length === 6) setPalette((p) => ({ ...p, [key]: hex }));
  };
  const leave = (key: keyof Palette) => {
    const hex = parseHex(draft[key] ?? '');
    if (!hex) return;
    setPalette((p) => ({ ...p, [key]: hex }));
    setDraft((d) => ({ ...d, [key]: undefined }));
  };

  return (
    <section className="card palette">
      <h2>Tus colores</h2>
      <p>Escribe tres códigos hex, o pega los tres juntos en cualquier casilla. El reparto 60 / 30 / 10 se mantiene.</p>
      <div className="palette-bar" aria-hidden="true">
        {ROLES.map((r) => <span key={r.key} style={{ flexGrow: r.share, background: palette[r.key] }} />)}
      </div>
      <div className="palette-fields">
        {ROLES.map((r) => {
          const text = draft[r.key] ?? palette[r.key];
          const invalid = parseHex(text) === null;
          return (
            <div key={r.key} className={`field${invalid ? ' invalid' : ''}`}>
              <label htmlFor={`color-${r.key}`}><b>{r.share} % · {r.name}</b><br />{r.use}</label>
              <div className="palette-input">
                <input type="color" aria-label={`Elegir color ${r.name.toLowerCase()}`} value={palette[r.key]}
                  onChange={(e) => change(r.key, e.target.value.toUpperCase())} />
                <input id={`color-${r.key}`} type="text" value={text} spellCheck={false} autoComplete="off" autoCapitalize="characters"
                  aria-invalid={invalid} onChange={(e) => change(r.key, e.target.value)} onBlur={() => leave(r.key)} />
              </div>
              {invalid && <em>Usa un código como #1A2B3C</em>}
            </div>
          );
        })}
      </div>
      {paletteWarnings(palette).map((w) => <p key={w} className="note" role="status">{w}</p>)}
      <div className="actions">
        <button className="btn ghost" disabled={samePalette(palette, DEFAULT_PALETTE) && !Object.values(draft).some((v) => v !== undefined)}
          onClick={() => { setDraft({}); setPalette(DEFAULT_PALETTE); }}>Volver a los colores originales</button>
      </div>
      <p className="small">Se guardan en este navegador. Con el dispositivo en modo oscuro, el secundario pasa a ser el fondo.</p>
    </section>
  );
}
