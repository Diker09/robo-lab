/**
 * Piezas SVG para las figuras de los ejercicios. Las figuras se dibujan con los datos del enunciado y los motores
 * de `src/core`; aquí solo hay dibujo.
 *
 * <Fig box> fija una ventana en unidades del problema (y hacia arriba) y entrega `p`, que pasa un punto a píxeles.
 * El resto de piezas trabaja ya en píxeles, así el texto y los trazos miden lo mismo en todas las figuras.
 */
import type { ReactNode } from 'react';
import { deg2rad } from '../../core/math/angles';
import type { Vec2 } from '../../core/math/vec2';
import type { Vec3 } from '../../core/math/vec3';

export type Px = readonly [number, number];
export type Project = (v: { x: number; y: number }) => Px;

export const FIG_W = 480;
/** Fondo, eslabón y acento siguen la paleta del usuario (tokens de lienzo en styles.css); el resto es fijo. */
export const C = { ink: '#F5EFD6', muted: '#B8B09A', link: 'var(--yellow)', accent: 'var(--pink)', ask: 'var(--ask)', bg: 'var(--black)', box: 'var(--dark-raise)', ok: '#5FD49A', x: '#FF7A5C', y: '#5FD49A', z: '#6DB8FF', metal: '#8E8A80', faint: '#4A484D' };
const FONT = 17;

/** `box` = [xmín, ymín, xmáx, ymáx]. La escala es igual en los dos ejes salvo que se pida `stretch` (gráficas). */
export function Fig({ box, title, stretch, children }: {
  box: readonly [number, number, number, number]; title: string; stretch?: number; children: (p: Project) => ReactNode;
}) {
  const [x0, y0, x1, y1] = box;
  const sx = FIG_W / (x1 - x0);
  const sy = stretch ? stretch / (y1 - y0) : sx;
  const H = Math.round((y1 - y0) * sy);
  const p: Project = (v) => [(v.x - x0) * sx, (y1 - v.y) * sy];
  return (
    <svg className="figure-svg" viewBox={`0 0 ${FIG_W} ${H}`} role="img" aria-label={title}>
      {children(p)}
    </svg>
  );
}

const n = (v: number) => +v.toFixed(2);
const sub = (a: Px, b: Px): Px => [a[0] - b[0], a[1] - b[1]];
export const shift = (a: Px, dx: number, dy: number): Px => [a[0] + dx, a[1] + dy];
export const mid = (a: Px, b: Px, t = 0.5): Px => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

interface Stroke { color?: string; w?: number; dash?: boolean; opacity?: number }

export function Line({ a, b, color = C.muted, w = 1.5, dash, opacity }: { a: Px; b: Px } & Stroke) {
  return <line x1={n(a[0])} y1={n(a[1])} x2={n(b[0])} y2={n(b[1])} stroke={color} strokeWidth={w} strokeLinecap="round" strokeDasharray={dash ? '5 6' : undefined} opacity={opacity} />;
}

export function Path({ pts, color = C.muted, w = 1.5, dash, opacity, fill = 'none' }: { pts: Px[]; fill?: string } & Stroke) {
  return <path d={pts.map((q, i) => `${i ? 'L' : 'M'}${n(q[0])} ${n(q[1])}`).join('')} fill={fill} stroke={color} strokeWidth={w} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={dash ? '5 6' : undefined} opacity={opacity} />;
}

function Head({ at, dir, color, size = 9 }: { at: Px; dir: Px; color: string; size?: number }) {
  const l = Math.hypot(dir[0], dir[1]) || 1;
  const [ux, uy] = [dir[0] / l, dir[1] / l];
  const q = (f: number, s: number) => `${n(at[0] - ux * f - uy * s)},${n(at[1] - uy * f + ux * s)}`;
  return <polygon points={`${n(at[0])},${n(at[1])} ${q(size, size * 0.45)} ${q(size, -size * 0.45)}`} fill={color} />;
}

export function Arrow({ a, b, color = C.ink, w = 2.5, both, dash }: { a: Px; b: Px; both?: boolean } & Stroke) {
  const d = sub(b, a);
  const l = Math.hypot(d[0], d[1]) || 1;
  const k = Math.min(0.45, 6 / l);
  return (
    <g>
      <Line a={both ? mid(a, b, k) : a} b={mid(a, b, 1 - k)} color={color} w={w} dash={dash} />
      <Head at={b} dir={d} color={color} size={7 + w} />
      {both && <Head at={a} dir={sub(a, b)} color={color} size={7 + w} />}
    </g>
  );
}

/** Texto con borde oscuro para que se lea encima de los trazos. */
export function Label({ at, children, color = C.ink, anchor = 'middle', size = FONT, bold }: {
  at: Px; children: string; color?: string; anchor?: 'start' | 'middle' | 'end'; size?: number; bold?: boolean;
}) {
  return <text x={n(at[0])} y={n(at[1])} fill={color} fontSize={size} textAnchor={anchor} dominantBaseline="central" fontWeight={bold ? 700 : 500}>{children}</text>;
}

/** Cota paralela a a→b, separada `off` píxeles hacia la izquierda del sentido a→b en pantalla (negativo: derecha). */
export function Dim({ a, b, off, text, color = C.muted }: { a: Px; b: Px; off: number; text: string; color?: string }) {
  const d = sub(b, a);
  const l = Math.hypot(d[0], d[1]) || 1;
  const nx = d[1] / l;
  const ny = -d[0] / l;
  const s = Math.sign(off) || 1;
  const a1 = shift(a, nx * off, ny * off);
  const b1 = shift(b, nx * off, ny * off);
  // El texto se aparta lo justo para que su caja no pise la línea, sea cual sea la inclinación.
  const gap = 5 + Math.abs(nx) * text.length * FONT * 0.27 + Math.abs(ny) * FONT * 0.5;
  const at = shift(mid(a1, b1), nx * s * gap, ny * s * gap);
  return (
    <g>
      <Line a={shift(a, nx * s * 6, ny * s * 6)} b={shift(a1, nx * s * 4, ny * s * 4)} color={C.faint} w={1} />
      <Line a={shift(b, nx * s * 6, ny * s * 6)} b={shift(b1, nx * s * 4, ny * s * 4)} color={C.faint} w={1} />
      <Arrow a={a1} b={b1} both color={color} w={1.2} />
      <Label at={at} color={color === C.muted ? C.ink : color}>{text}</Label>
    </g>
  );
}

/** Arco de ángulo en pantalla: grados con y hacia arriba, de `from` a `to`, con flecha en el final. */
export function Arc({ c, r, from, to, text, color = C.ink, w = 2, gap = 18, head = true, dash }: {
  c: Px; r: number; from: number; to: number; text?: string; gap?: number; head?: boolean;
} & Stroke) {
  const at = (deg: number, rr = r): Px => [c[0] + rr * Math.cos(deg2rad(deg)), c[1] - rr * Math.sin(deg2rad(deg))];
  const steps = Math.max(2, Math.ceil(Math.abs(to - from) / 4));
  const pts = Array.from({ length: steps + 1 }, (_, i) => at(from + ((to - from) * i) / steps));
  const m = (from + to) / 2;
  const cos = Math.cos(deg2rad(m));
  return (
    <g>
      <Path pts={pts} color={color} w={w} dash={dash} />
      {head && Math.abs(to - from) * r > 500 && <Head at={pts[steps]} dir={sub(pts[steps], pts[steps - 1])} color={color} size={9} />}
      {text && <Label at={at(m, r + (Math.abs(cos) > 0.5 ? 8 : gap))} color={color} anchor={cos > 0.5 ? 'start' : cos < -0.5 ? 'end' : 'middle'}>{text}</Label>}
    </g>
  );
}

export function Dot({ at, r = 6, color = C.accent }: { at: Px; r?: number; color?: string }) {
  return <circle cx={n(at[0])} cy={n(at[1])} r={r} fill={color} stroke={C.ink} strokeWidth={1.5} />;
}

export function Pivot({ at, r = 9 }: { at: Px; r?: number }) {
  return <circle cx={n(at[0])} cy={n(at[1])} r={r} fill={C.bg} stroke={C.ink} strokeWidth={3} />;
}

/** Suelo rayado bajo un punto. */
export function Ground({ at, half = 34 }: { at: Px; half?: number }) {
  const xs = Array.from({ length: Math.floor((2 * half) / 12) + 1 }, (_, i) => at[0] - half + i * 12);
  return (
    <g>
      <Line a={shift(at, -half, 0)} b={shift(at, half, 0)} color={C.metal} w={3} />
      {xs.map((x) => <Line key={x} a={[x, at[1] + 2]} b={[x - 8, at[1] + 11]} color={C.metal} w={1.5} />)}
    </g>
  );
}

/** Eslabón con contorno, para que se distinga donde se cruza con otro. */
export function Link({ a, b, color = C.link, w = 13, ghost }: { a: Px; b: Px; color?: string; w?: number; ghost?: boolean }) {
  if (ghost) return <Line a={a} b={b} color={color} w={w * 0.4} dash opacity={0.75} />;
  return (
    <g>
      <Line a={a} b={b} color={C.bg} w={w + 5} />
      <Line a={a} b={b} color={color} w={w} />
      <Line a={shift(a, 0, -w * 0.2)} b={shift(b, 0, -w * 0.2)} color="#FFFFFF" w={w * 0.16} opacity={0.4} />
    </g>
  );
}

const EL = deg2rad(24);
/** Proyección ortográfica (Z arriba) vista desde el azimut `az`, en grados. */
const ortho = (az: number) => (v: Vec3): Vec2 => {
  const c = Math.cos(deg2rad(az));
  const s = Math.sin(deg2rad(az));
  return { x: v.y * c - v.x * s, y: v.z * Math.cos(EL) - (v.x * c + v.y * s) * Math.sin(EL) };
};
/** x hacia el lector, y a la derecha. */
export const iso = ortho(28);
/** x a la derecha, y hacia el fondo. */
export const isoX = ortho(-50);
