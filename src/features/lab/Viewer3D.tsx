/**
 * Vista 3D (Three.js + React Three Fiber). Dibuja un SceneModel: no calcula cinemática ni anima física.
 * Se carga de forma diferida (React.lazy) para no engordar la primera carga de la app.
 * Coordenadas del modelo: Z hacia arriba; toThree() las pasa a Y hacia arriba.
 *
 * Robustez (0.3.1):
 *  - Geometrías unitarias compartidas: mover un slider cambia posición, giro y escala, nunca crea geometrías nuevas
 *    en la GPU.
 *  - Si el navegador libera el contexto WebGL (memoria gráfica, app en segundo plano), se avisa y se ofrece
 *    reanudar; si el navegador lo restaura solo, se redibuja.
 *  - Al volver a la pestaña se fuerza un redibujado (frameloop "demand" solo dibuja cuando algo cambia).
 */
import { Canvas, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Vec3 } from '../../core/math/vec3';
import { toThree, type LinkKind, type SceneModel } from './sceneModel';

/** Escena siempre sobre fondo oscuro (#161517) en ambos temas: amarillo y rosa de la paleta de ROBO LAB. */
const SCENE = {
  bg: '#161517',
  link: '#F3CF1F',
  accent: '#FF2A95',
  column: '#8E8A80',
  frame: '#4A484D',
  joint: '#F5EFD6',
  base: '#6E6A62',
  gridMain: '#5A585E',
  grid: '#2C2B2F',
  workspace: '#F3CF1F',
  ok: '#5FD49A',
  axes: ['#E4572E', '#5FD49A', '#4EA8FF'] as const,
};

// Geometrías unitarias compartidas por todas las piezas (se escalan por instancia).
const GEO = {
  bar: new THREE.CylinderGeometry(1, 1, 1, 20),
  sphere: new THREE.SphereGeometry(1, 24, 16),
  cube: new THREE.BoxGeometry(1, 1, 1),
  torus: new THREE.TorusGeometry(1, 0.15, 10, 32),
};

const v3 = (p: Vec3) => new THREE.Vector3(...toThree(p));
const UP = new THREE.Vector3(0, 1, 0);

/** Cilindro entre dos puntos: una geometría unitaria escalada (radio, largo, radio). */
function Bar({ from, to, radius, color }: { from: Vec3; to: Vec3; radius: number; color: string }) {
  const a = v3(from);
  const b = v3(to);
  const d = b.clone().sub(a);
  const len = d.length();
  if (len < 1e-9) return null;
  const quat = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  return (
    <mesh geometry={GEO.bar} position={a.add(b).multiplyScalar(0.5)} quaternion={quat} scale={[radius, len, radius]}>
      <meshStandardMaterial color={color} roughness={0.5} metalness={0.15} />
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

/** Vigila el contexto WebGL y la visibilidad de la página. */
function Watchdog({ onLost, onRestored }: { onLost: () => void; onRestored: () => void }) {
  const { gl, invalidate } = useThree();
  useEffect(() => {
    const canvas = gl.domElement;
    const lost = (e: Event) => {
      e.preventDefault(); // permite que el navegador restaure el contexto
      onLost();
    };
    const restored = () => {
      onRestored();
      invalidate();
    };
    const visible = () => {
      if (document.visibilityState === 'visible') invalidate();
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    document.addEventListener('visibilitychange', visible);
    window.addEventListener('pageshow', visible);
    return () => {
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      document.removeEventListener('visibilitychange', visible);
      window.removeEventListener('pageshow', visible);
    };
  }, [gl, invalidate, onLost, onRestored]);
  return null;
}

function BoxEdges({ size, color }: { size: [number, number, number]; color: string }) {
  const geo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(...size)), [size[0], size[1], size[2]]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial color={color} transparent opacity={0.55} />
    </lineSegments>
  );
}

function Workspace({ m }: { m: SceneModel }) {
  const w = m.workspace;
  if (w.kind === 'none') return null;
  const mat = <meshBasicMaterial color={SCENE.workspace} transparent opacity={0.08} side={THREE.DoubleSide} depthWrite={false} />;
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
      <mesh geometry={GEO.cube} scale={size}>{mat}</mesh>
      <BoxEdges size={size} color={SCENE.workspace} />
    </group>
  );
}

function Scene({ m }: { m: SceneModel }) {
  const e = m.extent;
  const r = e * 0.025;
  const linkColor: Record<LinkKind, string> = { link: SCENE.link, 'link-accent': SCENE.accent, column: SCENE.column, frame: SCENE.frame, tool: SCENE.column };
  const linkRadius: Record<LinkKind, number> = { link: r, 'link-accent': r * 0.85, column: r * 1.6, frame: r * 0.5, tool: r * 0.45 };
  const eff = m.effector;
  const dir = m.toolAngle;
  const axisLen = e * 0.35;
  const O = { x: 0, y: 0, z: 0 };
  const axisEnds = [{ x: axisLen, y: 0, z: 0 }, { x: 0, y: axisLen, z: 0 }, { x: 0, y: 0, z: axisLen }];
  return (
    <>
      <ambientLight intensity={0.8} />
      <directionalLight position={[e * 2, e * 3, e * 2]} intensity={1.7} />
      <gridHelper args={[e * 3, 12, SCENE.gridMain, SCENE.grid]} />
      {/* Ejes del motor: X rojo, Y verde, Z azul (Z hacia arriba). */}
      {axisEnds.map((to, i) => <Bar key={i} from={O} to={to} radius={r * 0.25} color={SCENE.axes[i]} />)}
      <Workspace m={m} />
      {m.links.map((l, i) => <Bar key={i} from={l.from} to={l.to} radius={linkRadius[l.kind]} color={linkColor[l.kind]} />)}
      {m.joints.map((j, i) => {
        const s = j.kind === 'prismatic' ? r * 3 : j.kind === 'base' ? r * 2 : r * 1.5;
        return (
          <mesh key={i} geometry={j.kind === 'prismatic' ? GEO.cube : GEO.sphere} position={toThree(j.at)} scale={s}>
            <meshStandardMaterial color={j.kind === 'base' ? SCENE.base : SCENE.joint} roughness={0.6} />
          </mesh>
        );
      })}
      <mesh geometry={GEO.sphere} position={toThree(eff)} scale={r * 1.25}>
        <meshStandardMaterial color={SCENE.accent} emissive={SCENE.accent} emissiveIntensity={0.25} />
      </mesh>
      {dir !== undefined && (
        <Bar from={eff} to={{ x: eff.x + Math.cos(dir) * e * 0.12, y: eff.y + Math.sin(dir) * e * 0.12, z: eff.z }} radius={r * 0.35} color={SCENE.accent} />
      )}
      {m.toolAxis && (
        <Bar from={eff} to={{ x: eff.x + m.toolAxis.x * e * 0.12, y: eff.y + m.toolAxis.y * e * 0.12, z: eff.z + m.toolAxis.z * e * 0.12 }} radius={r * 0.35} color={SCENE.accent} />
      )}
      {m.target && (
        <mesh geometry={GEO.torus} position={toThree(m.target.at)} scale={r * 2.4}>
          <meshBasicMaterial color={m.target.ok ? SCENE.ok : SCENE.accent} />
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
  const [lost, setLost] = useState(false);
  const [generation, setGeneration] = useState(0);
  const e = model.extent;
  const center: [number, number, number] = [0, model.workspace.kind === 'ring' ? 0 : model.workspace.kind === 'none' ? e * 0.5 : e * 0.35, 0];
  const onLost = useMemo(() => () => setLost(true), []);
  const onRestored = useMemo(() => () => setLost(false), []);
  return (
    <div className="viewer3d" role="img" aria-label={label}>
      <Canvas key={generation} frameloop="demand" dpr={[1, 1.75]}
        gl={{ antialias: true, powerPreference: 'default', preserveDrawingBuffer: false }}
        camera={{ position: [e * 1.6, e * 1.3, e * 1.9], fov: 45, near: e / 100, far: e * 100 }}>
        <Watchdog onLost={onLost} onRestored={onRestored} />
        <Controls target={center} />
        <Scene m={model} />
      </Canvas>
      {lost ? (
        <div className="viewer3d-lost" role="alert">
          <p>El navegador pausó la vista 3D para liberar memoria gráfica. Los cálculos del panel siguen siendo válidos.</p>
          <button className="btn" onClick={() => { setLost(false); setGeneration((g) => g + 1); }}>Reanudar la vista 3D</button>
        </div>
      ) : (
        <p className="viewer3d-hint">Arrastra para girar · pellizca o usa la rueda para acercar</p>
      )}
    </div>
  );
}
