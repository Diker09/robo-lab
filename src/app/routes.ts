export type RouteId = 'inicio' | 'academia' | 'laboratorio' | 'explorador' | 'mis-robots' | 'evaluacion';

export interface RouteInfo {
  id: RouteId;
  label: string;
  short: string;
  icon: 'home' | 'book' | 'arm' | 'grid' | 'robot' | 'check';
}

export const ROUTES: RouteInfo[] = [
  { id: 'inicio', label: 'Inicio', short: 'Inicio', icon: 'home' },
  { id: 'academia', label: 'Academia', short: 'Academia', icon: 'book' },
  { id: 'laboratorio', label: 'Laboratorio', short: 'Lab', icon: 'arm' },
  { id: 'explorador', label: 'Arquitecturas', short: 'Explorar', icon: 'grid' },
  { id: 'mis-robots', label: 'Mis robots', short: 'Robots', icon: 'robot' },
  { id: 'evaluacion', label: 'Evaluación', short: 'Retos', icon: 'check' },
];

export const DEFAULT_ROUTE: RouteId = 'inicio';
