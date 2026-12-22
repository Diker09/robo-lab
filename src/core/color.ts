/** Color en sRGB y contraste WCAG 2. Puro: sin DOM. Los colores son `#RRGGBB` en mayúsculas. */
type Rgb = [number, number, number];

/** Acepta `#F3CF1F`, `f3cf1f`, `#FC2` o `fc2`; devuelve `#RRGGBB` o null. */
export function parseHex(text: string): string | null {
  const h = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(text.trim())?.[1];
  if (!h) return null;
  return `#${h.length === 3 ? [...h].map((c) => c + c).join('') : h}`.toUpperCase();
}

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;

/** Mezcla `a` con una fracción `t` de `b`. */
export function mix(a: string, b: string, t: number): string {
  const [p, q] = [rgb(a), rgb(b)];
  return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** Luminancia relativa WCAG, de 0 (negro) a 1 (blanco). */
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const worst = (color: string, backgrounds: readonly string[]) => Math.min(...backgrounds.map((b) => contrast(color, b)));

/**
 * El color más parecido a `color` que se lee sobre todos los fondos con ese contraste. Si ya se lee, no cambia; si no,
 * se acerca al blanco o al negro, el que más contraste. Si ni ese llega, devuelve ese extremo.
 */
export function readable(color: string, backgrounds: readonly string[], ratio = 4.5): string {
  if (worst(color, backgrounds) >= ratio) return color;
  const pole = worst('#FFFFFF', backgrounds) > worst('#000000', backgrounds) ? '#FFFFFF' : '#000000';
  for (let t = 0.04; t < 1; t += 0.04) {
    const c = mix(color, pole, t);
    if (worst(c, backgrounds) >= ratio) return c;
  }
  return pole;
}
