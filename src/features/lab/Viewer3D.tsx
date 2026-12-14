/**
 * Vista 3D (Three.js + React Three Fiber). Dibuja un SceneModel: no calcula cinemática ni anima física.
 * Se carga de forma diferida (React.lazy) para no engordar la primera carga de la app.
 * Coordenadas del modelo: Z hacia arriba; toThree() las pasa a Y hacia arriba.
 */
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Vec3 } from '../../core/math/vec3';
import { toThree, type LinkKind, type SceneModel } from './sceneModel';

interface Palette { ink: string; pri: string; acc: string; ok: string; muted: string; line: string; bg: string }

const FALLBACK: Palette = { ink: '#10131a', pri: '#0b4f8a', acc: '#c1121f', ok: '#1f7a4d', muted: '#566070', line: '#dfe3ea', bg: '#ffffff' };

/** Lee los colores del tema (variables CSS) para que la escena siga el modo claro/oscuro. */
function usePalette(): Palette {
  const read = (): Palette => {
    if (typeof document === 'undefined') return FALLBACK;
    const probe = document.createElement('span');
    document.body.appendChild(probe);
    const get = (v: string, fb: string) => {
      probe.style.color = `var(${v})`;
      return getComputedStyle(probe).color || fb;
    };
    const p = {
      ink: get('--ink', FALLBACK.ink), pri: get('--pri', FALLBACK.pri), acc: get('--acc', FALLBACK.acc),
      ok: get('--ok', FALLBACK.ok), muted: get('--muted', FALLBACK.muted), line: get('--line', FALLBACK.line), bg: get('--bg', FALLBACK.bg),
    };
    probe.remove();
    return p;
  };
  const [pal, setPal] = useState<Palette>(read);
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const on = () => setPal(read());
    mq?.addEventListener?.('change', on);
    return () => mq?.removeEventListener?.('change', on);
  }, []);
  return pal;
}

const v3 = (p: Vec3) => new THREE.Vector3(...toThree(p));
const UP = new THREE.Vector3(0, 1, 0);

/** Cilindro entre dos puntos. */
function Bar({ from, to, radius, color }: { from: Vec3; to: Vec3; radius: number; color: string }) {
  const { pos, quat, len } = useMemo(() => {
    const a = v3(from);
    const b = v3(to);
    const d = b.clone().sub(a);
    const l = d.length();
    const q = new THREE.Quaternion();
    if (l > 1e-12) q.setFromUnitVectors(UP, d.clone().normalize());
    return { pos: a.add(b).multiplyScalar(0.5), quat: q, len: l };
  }, [from, to]);
  if (len < 1e-9) return null;
  return (
    <mesh position={pos} quaternion={quat}>
      <cylinderGeometry args={[radius, radius, len, 20]} />
      <meshStandardMaterial color={color} roughness={0.55} metalness={0.1} />
    </mesh>
  );
}

function Controls({ target }: { target: [number, number, number] }) {
  const { camera, gl, invalidate } = useThree();
  useEffect(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.target.set(...target);
    c.enableDamping = false;
    c.update();
    const redraw = () => invalidate();
    c.addEventListener('change', redraw);
    return () => {
      c.removeEventListener('change', redraw);
      c.dispose();
    };
  }, [camera, gl, invalidate, target[0], target[1], target[2]]);
  return null;
}

function BoxEdges({ size, color }: { size: [number, number, number]; color: string }) {
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(...size)), [size[0], size[1], size[2]]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color={color} transparent opacity={0.6} />
    </lineSegments>
  );
}

function Workspace({ m, color }: { m: SceneModel; color: string }) {
  const w = m.workspace;
  const mat = <meshBasicMaterial color={color} transparent opacity={0.1} side={THREE.DoubleSide} depthWrite={false} />;
  if (w.kind === 'ring') {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, w.z + 1e-4, 0]}>
        <ringGeometry args={[w.rMin, w.rMax, 96]} />
        {mat}
      </mesh>
    );
  }
  if (w.kind === 'cylinder') {
    const h = w.zMax - w.zMin;
    const y = (w.zMax + w.zMin) / 2;
    return (
      <group>
        <mesh position={[0, y, 0]}><cylinderGeometry args={[w.rMax, w.rMax, h, 96, 1, true]} />{mat}</mesh>
        {w.rMin > 1e-6 && <mesh position={[0, y, 0]}><cylinderGeometry args={[w.rMin, w.rMin, h, 64, 1, true]} />{mat}</mesh>}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, w.zMin, 0]}><ringGeometry args={[w.rMin, w.rMax, 96]} />{mat}</mesh>
      </group>
    );
  }
  const a = toThree(w.min);
  const b = toThree(w.max);
  const size: [number, number, number] = [Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), Math.abs(b[2] - a[2])];
  const mid: [number, number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  return (
    <group position={mid}>
      <mesh><boxGeometry args={size} />{mat}</mesh>
      <BoxEdges size={size} color={color} />
    </group>
  );
}

function Scene({ m, pal }: { m: SceneModel; pal: Palette }) {
  const e = m.extent;
  const r = e * 0.025;
  const linkColor: Record<LinkKind, string> = { link: pal.ink, 'link-accent': pal.pri, column: pal.muted, frame: pal.line, tool: pal.muted };
  const linkRadius: Record<LinkKind, number> = { link: r, 'link-accent': r * 0.85, column: r * 1.6, frame: r * 0.5, tool: r * 0.45 };
  const eff = m.effector;
  const dir = m.toolAngle;
  const axisLen = e * 0.35;
  const O = { x: 0, y: 0, z: 0 };
  return (
    <>
      <ambientLight intensity={0.75} />
      <directionalLight position={[e * 2, e * 3, e * 2]} intensity={1.6} />
      <gridHelper args={[e * 3, 12, pal.muted, pal.line]} />
      {/* Ejes del motor: X rojo, Y verde, Z azul (Z hacia arriba). */}
      <Bar from={O} to={{ x: axisLen, y: 0, z: 0 }} radius={r * 0.25} color="#d33" />
      <Bar from={O} to={{ x: 0, y: axisLen, z: 0 }} radius={r * 0.25} color="#2a2" />
      <Bar from={O} to={{ x: 0, y: 0, z: axisLen }} radius={r * 0.25} color="#36c" />
      <Workspace m={m} color={pal.pri} />
      {m.links.map((l, i) => <Bar key={i} from={l.from} to={l.to} radius={linkRadius[l.kind]} color={linkColor[l.kind]} />)}
      {m.joints.map((j, i) => (
        <mesh key={i} position={toThree(j.at)}>
          {j.kind === 'prismatic' ? <boxGeometry args={[r * 3, r * 3, r * 3]} /> : <sphereGeometry args={[j.kind === 'base' ? r * 2 : r * 1.5, 24, 16]} />}
          <meshStandardMaterial color={j.kind === 'base' ? pal.muted : pal.bg} roughness={0.6} />
        </mesh>
      ))}
      <mesh position={toThree(eff)}>
        <sphereGeometry args={[r * 1.2, 20, 14]} />
        <meshStandardMaterial color={pal.acc} />
      </mesh>
      {dir !== undefined && (
        <Bar from={eff} to={{ x: eff.x + Math.cos(dir) * e * 0.12, y: eff.y + Math.sin(dir) * e * 0.12, z: eff.z }} radius={r * 0.35} color={pal.acc} />
      )}
      {m.target && (
        <mesh position={toThree(m.target.at)}>
          <torusGeometry args={[r * 2.4, r * 0.35, 10, 32]} />
          <meshBasicMaterial color={m.target.ok ? pal.ok : pal.acc} />
        </mesh>
      )}
    </>
  );
}

export interface Viewer3DProps {
  model: SceneModel;
  label: string;
}

export default function Viewer3D({ model, label }: Viewer3DProps) {
  const pal = usePalette();
  const e = model.extent;
  const center: [number, number, number] = [0, model.workspace.kind === 'ring' ? 0 : e * 0.35, 0];
  return (
    <div className="viewer3d" role="img" aria-label={label}>
      <Canvas frameloop="demand" dpr={[1, 2]} camera={{ position: [e * 1.6, e * 1.3, e * 1.9], fov: 45, near: e / 100, far: e * 100 }}>
        <Controls target={center} />
        <Scene m={model} pal={pal} />
      </Canvas>
      <p className="viewer3d-hint">Arrastra para girar · pellizca o usa la rueda para acercar</p>
    </div>
  );
}
