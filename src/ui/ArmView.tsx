import { useRef } from 'react';
import type { Vec2 } from '../core/math/vec2';
import { forwardKinematics, workspaceRadii, type Joints2R, type Serial2RParams } from '../core/kinematics/serial2r';

interface Props {
  params: Serial2RParams;
  joints: Joints2R;
  target?: Vec2 | null;
  targetReachable?: boolean;
  showWorkspace?: boolean;
  showGrid?: boolean;
  onPick?: (p: Vec2) => void;
  label?: string;
}

function niceStep(span: number): number {
  const raw = span / 5;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const m = raw / pow;
  return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * pow;
}

/** Vista 2D del brazo 2R. Solo dibuja lo que calcula el motor; no anima ni simula física. */
export function ArmView({ params, joints, target, targetReachable = true, showWorkspace = true, showGrid = true, onPick, label }: Props) {
  const g = useRef<SVGGElement>(null);
  const { rMin, rMax } = workspaceRadii(params);
  const R = rMax * 1.15;
  const w = R * 0.022;
  const pose = forwardKinematics(params, joints);
  const step = niceStep(R);
  const ticks: number[] = [];
  for (let v = -Math.floor(R / step) * step; v <= R + 1e-9; v += step) ticks.push(+v.toFixed(10));

  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!onPick || !g.current) return;
    if (e.type === 'pointermove' && e.buttons === 0) return;
    const svg = e.currentTarget;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const m = g.current.getScreenCTM();
    if (!m) return;
    const p = pt.matrixTransform(m.inverse());
    onPick({ x: p.x, y: p.y });
  };

  return (
    <svg className={`arm-view${onPick ? ' pickable' : ''}`} viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`}
      role="img" aria-label={label ?? 'Brazo planar 2R'}
      onPointerDown={(e) => { if (onPick) { (e.currentTarget as Element).setPointerCapture?.(e.pointerId); pick(e); } }}
      onPointerMove={pick}>
      <g ref={g} transform="scale(1,-1)">
        {showGrid && ticks.map((t) => (
          <g key={t} className={t === 0 ? 'axis' : 'grid'}>
            <line x1={t} y1={-R} x2={t} y2={R} strokeWidth={w * (t === 0 ? 0.25 : 0.15)} />
            <line x1={-R} y1={t} x2={R} y2={t} strokeWidth={w * (t === 0 ? 0.25 : 0.15)} />
          </g>
        ))}
        {showWorkspace && (
          <path className="workspace" fillRule="evenodd"
            d={`M ${rMax} 0 A ${rMax} ${rMax} 0 1 0 ${-rMax} 0 A ${rMax} ${rMax} 0 1 0 ${rMax} 0 Z ${rMin > 1e-6 ? `M ${rMin} 0 A ${rMin} ${rMin} 0 1 1 ${-rMin} 0 A ${rMin} ${rMin} 0 1 1 ${rMin} 0 Z` : ''}`}
            strokeWidth={w * 0.2} />
        )}
        <path className="link link1" d={`M 0 0 L ${pose.elbow.x} ${pose.elbow.y}`} strokeWidth={w * 2.4} />
        <path className="link link2" d={`M ${pose.elbow.x} ${pose.elbow.y} L ${pose.effector.x} ${pose.effector.y}`} strokeWidth={w * 1.9} />
        <rect className="base" x={-w * 3.2} y={-w * 3.4} width={w * 6.4} height={w * 2} rx={w * 0.4} />
        <circle className="joint" cx={0} cy={0} r={w * 1.6} strokeWidth={w * 0.6} />
        <circle className="joint" cx={pose.elbow.x} cy={pose.elbow.y} r={w * 1.3} strokeWidth={w * 0.55} />
        <circle className="effector" cx={pose.effector.x} cy={pose.effector.y} r={w * 0.9} />
        {target && (
          <g className={targetReachable ? 'target' : 'target bad'} strokeWidth={w * 0.5}>
            <circle cx={target.x} cy={target.y} r={w * 1.8} fill="none" />
            <line x1={target.x - w * 2.6} y1={target.y} x2={target.x + w * 2.6} y2={target.y} />
            <line x1={target.x} y1={target.y - w * 2.6} x2={target.x} y2={target.y + w * 2.6} />
          </g>
        )}
      </g>
      <text className="svg-label" x={pose.effector.x + w * 2} y={-pose.effector.y - w * 2} fontSize={w * 4.2}>efector</text>
      <text className="svg-label muted" x={-R + w * 2} y={R - w * 2} fontSize={w * 3.6}>
        {`cuadrícula ${step} m · zona sombreada = alcance`}
      </text>
    </svg>
  );
}
