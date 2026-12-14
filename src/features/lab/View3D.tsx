import { Component, lazy, Suspense, type ReactNode } from 'react';
import type { SceneModel } from './sceneModel';

const Viewer3D = lazy(() => import('./Viewer3D'));

function hasWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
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
