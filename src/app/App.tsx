import { Academy } from '../features/academy/Academy';
import { Dashboard } from '../features/dashboard/Dashboard';
import { Evaluation } from '../features/evaluation/Evaluation';
import { Explorer } from '../features/explorer/Explorer';
import { Lab2R } from '../features/lab/Lab2R';
import { MyRobots } from '../features/myrobots/MyRobots';
import { Icon } from '../ui/Icon';
import { ROUTES } from './routes';
import { useHashRoute } from './useHashRoute';

export function App() {
  const [route, go] = useHashRoute();
  return (
    <div className="shell">
      <nav className="nav" aria-label="Módulos">
        <a className="brand" href="#inicio" onClick={(e) => { e.preventDefault(); go('inicio'); }}>
          <span className="brand-mark" aria-hidden="true" />ROBO LAB
        </a>
        <ul>
          {ROUTES.map((r) => (
            <li key={r.id}>
              <a href={`#${r.id}`} aria-current={route === r.id ? 'page' : undefined}
                onClick={(e) => { e.preventDefault(); go(r.id); }}>
                <Icon name={r.icon} />
                <span className="nav-long">{r.label}</span>
                <span className="nav-short">{r.short}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="nav-foot">v0.2.1 · prototipo</p>
      </nav>
      <main className="main">
        {route === 'inicio' && <Dashboard go={go} />}
        {route === 'academia' && <Academy go={go} />}
        {route === 'laboratorio' && <Lab2R />}
        {route === 'explorador' && <Explorer go={go} />}
        {route === 'mis-robots' && <MyRobots go={go} />}
        {route === 'evaluacion' && <Evaluation />}
      </main>
    </div>
  );
}
