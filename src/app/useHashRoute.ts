import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_ROUTE, ROUTES, type RouteId } from './routes';

/**
 * Enrutador mínimo por hash con nombres simples (#laboratorio).
 * Se evita #/ruta porque algunos visores (artifacts de claude.ai) solo
 * conservan un #nombre plano.
 */
function parse(): RouteId {
  const h = window.location.hash.replace(/^#/, '');
  return (ROUTES.find((r) => r.id === h)?.id ?? DEFAULT_ROUTE) as RouteId;
}

export function useHashRoute(): [RouteId, (r: RouteId) => void] {
  const [route, setRoute] = useState<RouteId>(parse);
  useEffect(() => {
    const on = () => setRoute(parse());
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const go = useCallback((r: RouteId) => {
    if (window.location.hash !== `#${r}`) window.location.hash = r;
    else setRoute(r);
    window.scrollTo({ top: 0 });
  }, []);
  return [route, go];
}
