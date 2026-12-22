/**
 * Paleta elegida por el usuario: tres colores hex con reparto 60 / 30 / 10. El reparto lo fija el diseño (qué pieza usa
 * qué token en `styles.css`); aquí solo se calculan los tokens. Los tres colores se usan tal cual en fondos y rellenos;
 * los textos, y los eslabones de los lienzos, se aclaran u oscurecen lo justo cuando con el color exacto no se leerían.
 */
import { contrast, luminance, mix, parseHex, readable } from '../../core/color';

export interface Palette {
  /** 60 %: fondo y superficies. */
  main: string;
  /** 30 %: navegación, botones y lienzos. */
  second: string;
  /** 10 %: elemento activo, efector y avisos. */
  accent: string;
}

export const PALETTE_KEY = 'palette';
export const DEFAULT_PALETTE: Palette = { main: '#F3CF1F', second: '#161517', accent: '#FF2A95' };

export const samePalette = (a: Palette, b: Palette) => a.main === b.main && a.second === b.second && a.accent === b.accent;

/** Paleta leída del almacén; si está dañada, la original. */
export function sanitizePalette(raw: unknown): Palette {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const hex = (v: unknown) => (typeof v === 'string' ? parseHex(v) : null);
  const [main, second, accent] = [hex(r.main), hex(r.second), hex(r.accent)];
  return main && second && accent ? { main, second, accent } : DEFAULT_PALETTE;
}

/** Tres hex escritos o pegados juntos, en orden 60, 30, 10. */
export function parseThree(text: string): Palette | null {
  const parts = text.trim().split(/[\s,;/]+/).filter(Boolean).map(parseHex);
  const [main, second, accent] = parts;
  return parts.length === 3 && main && second && accent ? { main, second, accent } : null;
}

const WHITE = '#FFFFFF';
const BLACK = '#000000';
const CREAM = '#F5EFD6';

/** Fondo de lienzos y del tema oscuro: el segundo color, oscurecido si hace falta para que se vean sus trazos. */
function stageOf(second: string): string {
  let c = second;
  for (let t = 0.04; luminance(c) > 0.02 && t <= 1; t += 0.04) c = mix(second, BLACK, t);
  return c;
}

/** Colores de los lienzos 2D y 3D, siempre sobre fondo oscuro. */
export function stageColors(p: Palette) {
  const bg = stageOf(p.second);
  const raise = mix(bg, WHITE, 0.08);
  return { bg, raise, link: readable(p.main, [bg, raise]), accent: readable(p.accent, [bg, raise]) };
}

/** Los tokens que dependen del tema: con el principal de fondo (claro) o con el segundo (oscuro). */
export function themeTokens(p: Palette, dark: boolean) {
  const stage = stageColors(p);
  const bg = dark ? stage.bg : p.main;
  // Las superficies se apartan del fondo en el sentido que mejora el contraste del texto.
  const inkIsDark = contrast(bg, BLACK) >= contrast(bg, WHITE);
  const panel = dark ? mix(bg, WHITE, 0.05) : inkIsDark ? mix(bg, WHITE, 0.48) : mix(bg, BLACK, 0.22);
  const priSoft = dark ? mix(bg, p.main, 0.08) : mix(bg, panel, 0.6);
  const accSoft = inkIsDark ? mix(p.accent, WHITE, 0.75) : mix(p.accent, BLACK, 0.78);
  const okSoft = inkIsDark ? '#D6E8B4' : '#14301F';
  const page = [bg, panel];
  const all = [bg, panel, priSoft, accSoft, okSoft];
  const ink = readable(dark ? CREAM : p.second, all, 7);
  const pri = readable(dark ? p.main : p.second, [bg, panel, priSoft]);
  return {
    bg, panel, line: mix(bg, ink, 0.22), ink,
    muted: readable(mix(ink, bg, 0.25), page),
    pri, 'pri-ink': bg, 'pri-soft': priSoft,
    'acc-text': readable(p.accent, page), 'acc-soft': accSoft,
    ok: readable(inkIsDark ? '#1F6B3F' : '#5FD49A', [bg, panel, okSoft]), 'ok-soft': okSoft,
  };
}

/** Propiedades CSS que sustituyen a las de `styles.css`. Con la paleta original no hay nada que sustituir. */
export function paletteVars(p: Palette): Record<string, string> {
  if (samePalette(p, DEFAULT_PALETTE)) return {};
  const light = themeTokens(p, false);
  const dark = themeTokens(p, true);
  const stage = stageColors(p);
  const vars: Record<string, string> = {};
  for (const k of Object.keys(light) as (keyof typeof light)[]) vars[`--${k}`] = `light-dark(${light[k]},${dark[k]})`;
  // Zonas del segundo color (navegación, tarjeta destacada): `raise` es su variante al pasar o activar.
  const raise = mix(p.second, contrast(p.second, WHITE) < 7 && contrast(p.second, WHITE) > contrast(p.second, BLACK) ? BLACK : WHITE, 0.08);
  const zone = [p.second, raise];
  return {
    ...vars,
    '--acc': p.accent,
    '--acc-ink': readable(p.second, [p.accent]),
    '--black': p.second,
    '--dark-raise': raise,
    '--yellow': readable(p.main, zone),
    '--pink': readable(p.accent, zone, 3),
    '--pink-text': readable(mix(p.accent, WHITE, 0.25), zone),
    '--dark-ink': readable(CREAM, zone, 7),
    '--dark-muted': readable('#B8B09A', zone),
    '--stage': stage.bg,
    '--stage-raise': stage.raise,
    '--stage-link': stage.link,
    '--stage-accent': stage.accent,
    '--stage-ask': readable(mix(stage.accent, WHITE, 0.4), [stage.bg, stage.raise]),
  };
}

/** Avisos cuando dos colores se parecen tanto que la app tiene que ajustar tonos. */
export function paletteWarnings(p: Palette): string[] {
  const out: string[] = [];
  if (contrast(p.main, p.second) < 4.5) out.push('El principal y el secundario tienen un brillo parecido. En textos y botones se usa un tono más claro o más oscuro para que se lean.');
  if (contrast(p.accent, p.main) < 1.25) out.push('El acento casi no se distingue del principal.');
  if (contrast(p.accent, p.second) < 1.25) out.push('El acento casi no se distingue del secundario.');
  return out;
}

let current = DEFAULT_PALETTE;
let applied: string[] = [];
/** Paleta en uso; la vista 3D la lee aquí porque Three.js no entiende variables CSS. */
export const currentPalette = () => current;

export function applyPalette(p: Palette, root: HTMLElement = document.documentElement): void {
  const vars = paletteVars(p);
  for (const k of applied) if (!(k in vars)) root.style.removeProperty(k);
  for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
  applied = Object.keys(vars);
  current = p;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.second);
}
