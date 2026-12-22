/**
 * Miniatura de cada arquitectura. Las que tienen motor se dibujan proyectando su modelo de escena; las planificadas
 * son esquemas sin escala. El Delta clásico usa medidas de ejemplo y el GUS
 * Simpson, las del original; ninguna es de BRAD-4.
 */
import type { ReactNode } from 'react';
import { deg2rad } from '../../core/math/angles';
import type { Joints6R } from '../../core/kinematics/serial6r';
import { forwardKinematics as fkGus } from '../../core/kinematics/gusSimpson';
import { forwardKinematics as fkDelta } from '../../core/kinematics/deltaInverted';
import { EPSON_C3 } from '../../core/robots/epsonC3';
import { GUS_SIMPSON } from '../../core/robots/gusSimpson';
import { model2R, model3R, model6R, modelCartesian, modelDelta, modelGus, modelScara, type LinkKind, type SceneGear, type SceneModel } from '../lab/sceneModel';
import { C, iso, Label, Line, Link, Path, Pivot, Dot, type Px } from './draw';

const W = 320;
const H = 170;
const d = deg2rad;

const MODELS: Partial<Record<string, () => SceneModel>> = {
  'serial-2r': () => model2R({ l1: 0.4, l2: 0.3 }, { q1: d(75), q2: d(60) }),
  'serial-3r': () => model3R({ l1: 0.4, l2: 0.3, l3: 0.15 }, { q1: d(130), q2: d(-60), q3: d(-50) }),
  'serial-6r': () => model6R(EPSON_C3, [60, -35, -5, 0, -50, 0].map(d) as Joints6R),
  'gus-simpson': () => {
    const f = fkGus(GUS_SIMPSON, [0.21, 0.24, 0.2]);
    if (!f.ok) throw new Error('Postura de la miniatura no válida');
    return modelGus(GUS_SIMPSON, f.pose);
  },
  'delta-inverted': () => {
    const p = { R: 0.12, r: 0.05, L: 0.15, l: 0.3 };
    const f = fkDelta(p, [d(55), d(30), d(50)]);
    if (!f.ok) throw new Error('Postura de la miniatura no válida');
    return modelDelta(p, f.pose);
  },
  scara: () => modelScara({ l1: 0.4, l2: 0.3, h: 0.5, dMin: 0, dMax: 0.2 }, { q1: d(50), q2: d(60), d3: 0.1, q4: 0 }),
  cartesian: () => modelCartesian({ origin: { x: -0.25, y: -0.2, z: 0.05 }, stroke: { x: 0.5, y: 0.4, z: 0.3 } }, { d1: 0.25, d2: 0.24, d3: 0.12 }),
};

const COLOR: Record<LinkKind, string> = { link: C.link, 'link-accent': C.accent, column: C.metal, frame: '#77747C', tool: C.metal, rod: C.accent };
const WIDTH: Record<LinkKind, number> = { link: 10, 'link-accent': 8, column: 13, frame: 4, tool: 4, rod: 2.5 };

/** Contorno liso del medio engranaje, sin dientes. */
const gearOutline = (g: SceneGear) => Array.from({ length: 25 }, (_, i) => {
  const [c, s] = [g.radius * Math.cos((i * Math.PI) / 24), g.radius * Math.sin((i * Math.PI) / 24)];
  return iso({ x: g.at.x + c * g.dir.x + s * g.side.x, y: g.at.y + c * g.dir.y + s * g.side.y, z: g.at.z + c * g.dir.z + s * g.side.z });
});

function Engine({ m }: { m: SceneModel }) {
  // La ventana se ajusta a la figura dibujada (robot y, en los planos, su anillo de alcance).
  const ws = m.workspace;
  const circle = (r: number) => Array.from({ length: 49 }, (_, i) => iso({ x: r * Math.cos((i * Math.PI) / 24), y: r * Math.sin((i * Math.PI) / 24), z: 0 }));
  const rings = ws.kind === 'ring' ? [circle(ws.rMax), circle(ws.rMin)] : [];
  const gears = (m.gears ?? []).map((g) => ({ pts: gearOutline(g), color: COLOR[g.kind] }));
  const plate = (m.plate ?? []).map((p) => iso(p));
  const all = [...plate, ...gears.flatMap((g) => g.pts), ...m.links.flatMap((l) => [iso(l.from), iso(l.to)]), ...rings.flat()];
  const [x0, x1] = [Math.min(...all.map((p) => p.x)), Math.max(...all.map((p) => p.x))];
  const [y0, y1] = [Math.min(...all.map((p) => p.y)), Math.max(...all.map((p) => p.y))];
  const k = Math.min((W - 60) / (x1 - x0), (H - 44) / (y1 - y0));
  const px = (p: { x: number; y: number }): Px => [W / 2 + (p.x - (x0 + x1) / 2) * k, H / 2 - (p.y - (y0 + y1) / 2) * k];
  return (
    <>
      {rings.map((r, i) => <Path key={i} pts={r.map(px)} color={C.link} w={1.2} opacity={0.6} fill={i === 0 ? 'color-mix(in srgb,var(--yellow) 8%,transparent)' : C.bg} />)}
      {plate.length > 0 && <Path pts={[...plate, plate[0]].map(px)} color={C.metal} w={1.5} fill={C.box} />}
      {m.links.map((l, i) => <Link key={i} a={px(iso(l.from))} b={px(iso(l.to))} color={COLOR[l.kind]} w={WIDTH[l.kind]} />)}
      {gears.map((g, i) => <Path key={i} pts={[...g.pts, g.pts[0]].map(px)} color={C.ink} w={1} fill={g.color} />)}
      {m.joints.filter((j) => j.kind !== 'axial').map((j, i) => <Pivot key={i} at={px(iso(j.at))} r={5} />)}
      <Dot at={px(iso(m.effector))} r={4} />
    </>
  );
}

const plate = (cx: number, cy: number, rx: number, ry: number, fill: string) => <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={fill} stroke={C.ink} strokeWidth={1.5} />;

const SCHEMES: Partial<Record<string, () => ReactNode>> = {
  delta: () => <>
    {plate(160, 34, 62, 13, C.metal)}
    {([[104, 36, 78, 78, 146, 132], [216, 36, 242, 78, 174, 132], [160, 46, 160, 92, 160, 138]] as const).map(([a, b, c, e, f, g], i) => <g key={i}>
      <Link a={[a, b]} b={[c, e]} w={8} /><Link a={[c, e]} b={[f, g]} color={C.accent} w={4} /><Pivot at={[a, b]} r={5} /><Pivot at={[c, e]} r={4} />
    </g>)}
    {plate(160, 136, 20, 6, C.ink)}
  </>,
  'stewart-gough': () => <>
    {plate(160, 136, 82, 17, C.metal)}
    {([[84, 132, 124, 46], [122, 150, 114, 42], [150, 152, 152, 54], [198, 150, 168, 54], [236, 132, 206, 42], [214, 124, 196, 46]] as const).map(([a, b, c, e], i) => <g key={i}>
      <Link a={[a, b]} b={[(a + c) / 2, (b + e) / 2]} w={8} /><Link a={[(a + c) / 2, (b + e) / 2]} b={[c, e]} color={C.accent} w={4} />
    </g>)}
    {plate(160, 42, 52, 11, C.ink)}
  </>,
  'differential-drive': () => <>
    <Path pts={[[40, 150], [90, 142], [130, 120], [160, 88]]} color={C.muted} dash />
    <g transform="rotate(-42 176 72)">
      <rect x={140} y={44} width={76} height={56} rx={10} fill={C.link} stroke={C.ink} strokeWidth={1.5} />
      <rect x={160} y={32} width={34} height={12} rx={4} fill={C.accent} /><rect x={160} y={100} width={34} height={12} rx={4} fill={C.accent} />
      <Line a={[177, 38]} b={[177, 106]} color={C.bg} w={2} /><circle cx={206} cy={72} r={5} fill={C.bg} />
    </g>
  </>,
  custom: () => <>
    {([[60, 130], [110, 70], [170, 96], [216, 44]] as Px[]).map((a, i, l) => (i < 3 ? <Link key={i} a={a} b={l[i + 1]} w={9} /> : null))}
    <Line a={[216, 44]} b={[266, 76]} color={C.accent} w={4} dash />
    {([[60, 130], [110, 70], [170, 96], [216, 44]] as Px[]).map((a, i) => <Pivot key={i} at={a} r={6} />)}
    <circle cx={270} cy={79} r={13} fill="none" stroke={C.accent} strokeWidth={2} /><Label at={[270, 79]} color={C.accent} bold>+</Label>
  </>,
};

export function ArchThumb({ id, name }: { id: string; name: string }) {
  const model = MODELS[id];
  const scheme = SCHEMES[id];
  if (!model && !scheme) return null;
  const label = model ? `${name}, postura calculada por su motor` : `${name}, esquema sin escala`;
  return (
    <svg className="arch-thumb" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {model ? <Engine m={model()} /> : scheme?.()}
      {!model && <Label at={[W - 8, 12]} anchor="end" size={12} color={C.muted}>esquema sin escala</Label>}
    </svg>
  );
}
