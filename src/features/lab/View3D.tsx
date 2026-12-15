import { Component, lazy, Suspense, type ReactNode } from 'react';
import type { SceneModel } from './sceneModel';

const Viewer3D = lazy(() => import('./Viewer3D'));

/**
 * ¿Hay WebGL? Se averigua UNA sola vez por página y el contexto de prueba se libera enseguida.
 * Antes se comprobaba en cada render (cada movimiento de un slider) y cada prueba abría un contexto WebGL nuevo:
 * el navegador, al pasar su límite (~16), cerraba el más antiguo, que era el del visor, y la vista se congelaba.
 */
let webglSupport: boolean | undefined;
export function hasWebGL(): boolean {
  if (webglSupport !== undefined) return webglSupport;
  if (typeof document === 'undefined') return false; // render en servidor / pruebas: no se guarda
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    webglSupport = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <Unavailable /> : this.props.children;
  }
}

function Unavailable() {
  return <div className="viewer3d viewer3d-msg"><p>La vista 3D necesita WebGL y este navegador no lo ofrece. Los resultados del motor siguen en el panel.</p></div>;
}

/** Vista 3D cargada bajo demanda. Sin WebGL (o durante el render en servidor) muestra un aviso. */
export function View3D({ model, label }: { model: SceneModel; label: string }) {
  if (!hasWebGL()) return <Unavailable />;
  return (
    <Boundary>
      <Suspense fallback={<div className="viewer3d viewer3d-msg"><p>Cargando la vista 3D…</p></div>}>
        <Viewer3D model={model} label={label} />
      </Suspense>
    </Boundary>
  );
}
