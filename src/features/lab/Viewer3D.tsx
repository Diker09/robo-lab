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
import { mix } from '../../core/color';
import type { Vec3 } from '../../core/math/vec3';
import { currentPalette, stageColors } from '../appearance/palette';
import { toThree, type LinkKind, type SceneGear, type SceneJoint, type SceneModel } from './sceneModel';

/** Escena siempre sobre fondo oscuro en ambos temas. Fondo, eslabones y acento salen de la paleta en uso. */
const SCENE = {
  get bg() { return stageColors(currentPalette()).bg; },
  get link() { return stageColors(currentPalette()).link; },
  get accent() { return stageColors(currentPalette()).accent; },
  column: '#A5A196',
  frame: '#77747C',
  housing: '#3B393F',
  get floor() { return mix(this.bg, '#FFFFFF', 0.07); },
  joint: '#F5EFD6',
  base: '#6E6A62',
  gridMain: '#5A585E',
  get workspace() { return this.link; },
  ok: '#5FD49A',
  axes: ['#E4572E', '#5FD49A', '#4EA8FF'] as const,
};

// Geometrías unitarias compartidas por todas las piezas (se escalan por instancia).
const GEO = {
  bar: new THREE.CylinderGeometry(1, 1, 1, 24),
  /** Eslabón: algo más ancho en el extremo de donde sale. */
  taper: new THREE.CylinderGeometry(0.72, 1, 1, 28),
  drum: new THREE.CylinderGeometry(1, 1, 1, 40),
  cone: new THREE.ConeGeometry(1, 1, 24),
  disc: new THREE.CircleGeometry(1, 72),
  sphere: new THREE.SphereGeometry(1, 24, 16),
  cube: new THREE.BoxGeometry(1, 1, 1),
  torus: new THREE.TorusGeometry(1, 0.15, 10, 32),
};

/** Medio engranaje de radio primitivo 1, en el plano XY con los dientes hacia +Y. Los dientes son solo dibujo. */
const TEETH = 18;
const gearGeometry = (() => {
  const s = new THREE.Shape();
  const N = TEETH * 12;
  s.moveTo(1, -0.22);
  for (let i = 0; i <= N; i++) {
    const a = (Math.PI * i) / N;
    const r = 1 + 0.035 * Math.cos(2 * TEETH * a);
    s.lineTo(r * Math.cos(a), r * Math.sin(a));
  }
  s.lineTo(-1, -0.22);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
})();

const v3 = (p: Vec3) => new THREE.Vector3(...toThree(p));
const UP = new THREE.Vector3(0, 1, 0);

/** Pieza entre dos puntos: una geometría unitaria escalada (radio, largo, radio). */
function Bar({ from, to, radius, color, shape = 'bar' }: { from: Vec3; to: Vec3; radius: number; color: string; shape?: 'bar' | 'taper' | 'cone' | 'drum' }) {
  const a = v3(from);
  const b = v3(to);
  const d = b.clone().sub(a);
  const len = d.length();
  if (len < 1e-9) return null;
  const quat = new THREE.Quaternion().setFromUnitVectors(UP, d.normalize());
  return (
    <mesh geometry={GEO[shape]} position={a.add(b).multiplyScalar(0.5)} quaternion={quat} scale={[radius, len, radius]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.42} metalness={0.1} />
    </mesh>
  );
}

const along = (p: Vec3, d: Vec3, t: number): Vec3 => ({ x: p.x + d.x * t, y: p.y + d.y * t, z: p.z + d.z * t });

/** Texturas de las etiquetas, una por texto y color: se crean una vez y se reutilizan. */
const labelCache = new Map<string, THREE.CanvasTexture>();
function labelTexture(text: string, color: string): THREE.CanvasTexture {
  const key = `${text}|${color}|${SCENE.bg}`;
  let tex = labelCache.get(key);
  if (!tex) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 96;
    const g = c.getContext('2d');
    if (g) {
      g.font = '600 60px Inter, system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 14;
      g.strokeStyle = SCENE.bg;
      g.strokeText(text, 128, 48);
      g.fillStyle = color;
      g.fillText(text, 128, 48);
    }
    tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    labelCache.set(key, tex);
  }
  return tex;
}

function Label({ at, text, size, color = SCENE.joint }: { at: Vec3; text: string; size: number; color?: string }) {
  return (
    <sprite position={toThree(at)} scale={[size * 2.67, size, 1]} renderOrder={10}>
      <spriteMaterial map={labelTexture(text, color)} transparent depthTest={false} depthWrite={false} />
    </sprite>
  );
}

/** Articulación: la carcasa se orienta con el eje que da el motor. */
function Joint({ j, r }: { j: SceneJoint; r: number }) {
  if (j.kind === 'prismatic') {
    const quat = new THREE.Quaternion().setFromUnitVectors(UP, v3(j.axis).normalize());
    return (
      <mesh geometry={GEO.cube} position={toThree(j.at)} quaternion={quat} scale={[r * 3, r * 4, r * 3]} castShadow receiveShadow>
        <meshStandardMaterial color={SCENE.joint} roughness={0.5} />
      </mesh>
    );
  }
  // Carcasa oscura, tapas claras: se lee de un vistazo alrededor de qué eje gira.
  const [R, h] = j.kind === 'axial' ? [r * 1.28, r * 0.42] : [r * 1.75, r * 1.5];
  if (j.kind === 'axial') return <Bar from={along(j.at, j.axis, -h)} to={along(j.at, j.axis, h)} radius={R} color={SCENE.joint} shape="drum" />;
  return (
    <>
      <Bar from={along(j.at, j.axis, -h)} to={along(j.at, j.axis, h)} radius={R} color={SCENE.housing} shape="drum" />
      <Bar from={along(j.at, j.axis, -h * 1.22)} to={along(j.at, j.axis, h * 1.22)} radius={R * 0.68} color={SCENE.joint} shape="drum" />
    </>
  );
}

function Gear({ g, width, color }: { g: SceneGear; width: number; color: string }) {
  const [x, y] = [v3(g.dir), v3(g.side)];
  const quat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)));
  return (
    <mesh geometry={gearGeometry} position={toThree(g.at)} quaternion={quat} scale={[g.radius, g.radius, width]} castShadow receiveShadow>
      <meshStandardMaterial color={color} roughness={0.42} metalness={0.1} />
    </mesh>
  );
}

function Plate({ pts, thickness }: { pts: Vec3[]; thickness: number }) {
  const key = pts.map((p) => `${p.x.toFixed(5)},${p.y.toFixed(5)}`).join(' ');
  const geo = useMemo(
    () => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, p.y))), { depth: 1, bevelEnabled: false }),
    // El contorno solo cambia con las medidas, no al mover el robot.
    [key],
  );
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} rotation={[-Math.PI / 2, 0, 0]} position={[0, pts[0].z - thickness, 0]} scale={[1, 1, thickness]} castShadow receiveShadow>
      <meshStandardMaterial color={SCENE.housing} roughness={0.7} />
    </mesh>
  );
}

export type ViewName = 'iso' | 'front' | 'side' | 'top';
/** Dirección desde la que mira la cámara, en ejes del motor (Z arriba). */
const VIEW_DIR: Record<ViewName, Vec3> = {
  iso: { x: 0.62, y: -0.62, z: 0.48 },
  front: { x: 1, y: 0, z: 0.02 },
  side: { x: 0, y: -1, z: 0.02 },
  top: { x: 0, y: -0.002, z: 1 },
};
const FOV = 38;

function cameraPosition(frame: SceneModel['frame'], view: ViewName): THREE.Vector3 {
  const dist = (frame.radius * 1.06) / Math.sin(THREE.MathUtils.degToRad(FOV / 2));
  return v3(VIEW_DIR[view]).normalize().multiplyScalar(dist).add(v3(frame.center));
}

/** `view.n` cambia en cada pulsación: repetir la misma vista vuelve a encuadrar. */
function Controls({ frame, view }: { frame: SceneModel['frame']; view: { name: ViewName; n: number } }) {
  const { camera, gl, invalidate } = useThree();
  const { x, y, z } = frame.center;
  useEffect(() => {
    camera.position.copy(cameraPosition(frame, view.name));
    const c = new OrbitControls(camera, gl.domElement);
    c.target.set(...toThree(frame.center));
    c.enableDamping = false;
    c.maxPolarAngle = Math.PI / 2; // no se mira desde debajo del suelo
    c.minDistance = frame.radius * 0.6;
    c.maxDistance = frame.radius * 8;
    c.update();
    invalidate();
    const redraw = () => invalidate();
    c.addEventListener('change', redraw);
    return () => {
      c.removeEventListener('change', redraw);
      c.dispose();
    };
    // Solo se vuelve a encuadrar si cambia el robot o se pide una vista: mover un eje no toca la cámara.
  }, [camera, gl, invalidate, x, y, z, frame.radius, view.name, view.n]);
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
  const mat = <meshBasicMaterial color={SCENE.workspace} transparent opacity={0.1} side={THREE.DoubleSide} depthWrite={false} />;
  if (w.kind === 'ring') {
    return (
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, w.z + m.floor + m.extent * 0.004, 0]}>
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
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, w.zMin + m.extent * 0.004, 0]}><ringGeometry args={[w.rMin, w.rMax, 96]} />{mat}</mesh>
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

/** Luz principal con sombra. La zona de sombra se ajusta al tamaño de la escena. */
function KeyLight({ e }: { e: number }) {
  return (
    <directionalLight key={e} position={[e * 1.2, e * 3, e * 1.6]} intensity={2.5} castShadow shadow-mapSize={[1024, 1024]}
      shadow-bias={-0.0006} shadow-normalBias={e * 0.006}
      shadow-camera-left={-e * 1.6} shadow-camera-right={e * 1.6} shadow-camera-top={e * 1.6} shadow-camera-bottom={-e * 1.6}
      shadow-camera-near={e * 0.5} shadow-camera-far={e * 7} />
  );
}

function Scene({ m, showWorkspace, showLabels }: { m: SceneModel; showWorkspace: boolean; showLabels: boolean }) {
  const e = m.extent;
  const r = e * 0.03;
  const linkColor: Record<LinkKind, string> = { link: SCENE.link, 'link-accent': SCENE.accent, column: SCENE.column, frame: SCENE.frame, tool: SCENE.column, rod: SCENE.accent };
  const linkRadius: Record<LinkKind, number> = { link: r * 1.15, 'link-accent': r * 0.95, column: r * 1.5, frame: r * 0.5, tool: r * 0.45, rod: r * 0.38 };
  const eff = m.effector;
  const dir = m.toolAxis ?? (m.toolAngle === undefined ? undefined : { x: Math.cos(m.toolAngle), y: Math.sin(m.toolAngle), z: 0 });
  const axisLen = e * 0.32;
  const O = { x: 0, y: 0, z: m.floor + r * 0.3 };
  const axes = [{ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 }];
  // Con columna, el eje Z sobresale por encima de ella; si no, quedaría tapado.
  const columnTop = Math.max(0, ...m.links.filter((l) => l.kind === 'column').map((l) => l.to.z));
  const lengths = [axisLen, axisLen, columnTop > 0 ? columnTop + e * 0.24 : axisLen];
  const base = m.joints.find((j) => j.kind === 'base');
  const labelSize = e * 0.1;
  return (
    <>
      <hemisphereLight args={['#FFFFFF', '#6A6258', 1.5]} />
      <KeyLight e={e} />
      <directionalLight position={[-e * 2, e * 1.2, -e * 2]} intensity={0.9} />
      {/* Suelo translúcido: recibe la sombra y deja ver lo que quede por debajo de z = 0. */}
      <mesh geometry={GEO.disc} rotation={[-Math.PI / 2, 0, 0]} position={[0, m.floor, 0]} scale={e * 1.9} receiveShadow>
        <meshStandardMaterial color={SCENE.floor} roughness={1} transparent opacity={0.82} depthWrite={false} />
      </mesh>
      <gridHelper args={[2.6, 13, SCENE.gridMain, SCENE.gridMain]} scale={e} position={[0, m.floor + e * 0.002, 0]}
        material-transparent material-opacity={0.45} />
      {/* Ejes del motor: X rojo, Y verde, Z azul (Z hacia arriba). */}
      {axes.map((d, i) => (
        <group key={i}>
          <Bar from={O} to={along(O, d, lengths[i])} radius={r * 0.2} color={SCENE.axes[i]} />
          <Bar from={along(O, d, lengths[i])} to={along(O, d, lengths[i] + r * 1.8)} radius={r * 0.55} color={SCENE.axes[i]} shape="cone" />
          {showLabels && <Label at={along(O, d, lengths[i] + r * 4)} text={'XYZ'[i]} size={labelSize * 0.9} color={SCENE.axes[i]} />}
        </group>
      ))}
      {showWorkspace && <Workspace m={m} />}
      {base && (
        <>
          <Bar from={{ ...base.at, z: m.floor }} to={{ ...base.at, z: m.floor + r * 0.7 }} radius={r * 3.6} color={SCENE.base} shape="drum" />
          <Bar from={{ ...base.at, z: m.floor }} to={{ ...base.at, z: base.at.z + r * 1.5 }} radius={r * 2.3} color={SCENE.housing} shape="drum" />
        </>
      )}
      {m.links.map((l, i) => (
        <Bar key={i} from={l.from} to={l.to} radius={linkRadius[l.kind]} color={linkColor[l.kind]}
          shape={l.kind === 'link' || l.kind === 'link-accent' ? 'taper' : 'bar'} />
      ))}
      {m.gears?.map((g, i) => <Gear key={i} g={g} width={r * 2.2} color={linkColor[g.kind]} />)}
      {m.plate && <Plate pts={m.plate} thickness={r * 0.8} />}
      {m.joints.map((j, i) => (
        <group key={i}>
          {j.kind !== 'base' && <Joint j={j} r={r} />}
          {showLabels && j.label && <Label at={{ ...j.at, z: j.at.z + r * 4.2 }} text={j.label} size={labelSize} />}
        </group>
      ))}
      <mesh geometry={GEO.sphere} position={toThree(eff)} scale={r * 1.1} castShadow>
        <meshStandardMaterial color={SCENE.accent} emissive={SCENE.accent} emissiveIntensity={0.25} />
      </mesh>
      {dir && (
        <>
          <Bar from={eff} to={along(eff, dir, e * 0.1)} radius={r * 0.35} color={SCENE.joint} />
          <Bar from={along(eff, dir, e * 0.1)} to={along(eff, dir, e * 0.1 + r * 1.8)} radius={r * 0.8} color={SCENE.joint} shape="cone" />
        </>
      )}
      {m.target && (
        <mesh geometry={GEO.torus} position={toThree(m.target.at)} rotation={[Math.PI / 2, 0, 0]} scale={r * 2.4}>
          <meshBasicMaterial color={m.target.ok ? SCENE.ok : SCENE.accent} />
        </mesh>
      )}
    </>
  );
}

const VIEWS: { id: ViewName; label: string }[] = [
  { id: 'iso', label: '3D' },
  { id: 'front', label: 'Frente' },
  { id: 'side', label: 'Lado' },
  { id: 'top', label: 'Arriba' },
];

export interface Viewer3DProps {
  model: SceneModel;
  label: string;
}

export default function Viewer3D({ model, label }: Viewer3DProps) {
  const [lost, setLost] = useState(false);
  const [generation, setGeneration] = useState(0);
  const [view, setView] = useState<{ name: ViewName; n: number }>({ name: 'iso', n: 0 });
  const [showWorkspace, setShowWorkspace] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const { extent: e, frame } = model;
  const onLost = useMemo(() => () => setLost(true), []);
  const onRestored = useMemo(() => () => setLost(false), []);
  return (
    <div className="viewer3d">
      <div className="viewer3d-canvas" role="img" aria-label={label}>
        <Canvas key={generation} frameloop="demand" dpr={[1, 1.75]} shadows="percentage" flat
          gl={{ antialias: true, powerPreference: 'default', preserveDrawingBuffer: false }}
          camera={{ position: cameraPosition(frame, 'iso'), fov: FOV, near: e / 50, far: e * 40 }}>
          <Watchdog onLost={onLost} onRestored={onRestored} />
          <Controls frame={frame} view={view} />
          <Scene m={model} showWorkspace={showWorkspace} showLabels={showLabels} />
        </Canvas>
      </div>
      {lost ? (
        <div className="viewer3d-lost" role="alert">
          <p>El navegador pausó la vista 3D para liberar memoria gráfica. Los cálculos del panel siguen siendo válidos.</p>
          <button className="btn" onClick={() => { setLost(false); setGeneration((g) => g + 1); }}>Reanudar la vista 3D</button>
        </div>
      ) : (
        <>
          <div className="viewer3d-bar" role="group" aria-label="Punto de vista">
            {VIEWS.map((v) => <button key={v.id} onClick={() => setView({ name: v.id, n: view.n + 1 })}>{v.label}</button>)}
          </div>
          <div className="viewer3d-bar viewer3d-toggles" role="group" aria-label="Qué se muestra">
            {model.workspace.kind !== 'none' && (
              <button aria-pressed={showWorkspace} onClick={() => setShowWorkspace(!showWorkspace)}>Alcance</button>
            )}
            <button aria-pressed={showLabels} onClick={() => setShowLabels(!showLabels)}>Etiquetas</button>
          </div>
          <p className="viewer3d-hint">Arrastra para girar · pellizca o usa la rueda para acercar</p>
        </>
      )}
    </div>
  );
}
