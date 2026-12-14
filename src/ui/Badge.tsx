import type { ArchitectureStatus } from '../core/architectures/registry';

const TEXT: Record<ArchitectureStatus, string> = {
  available: 'Disponible',
  planned: 'Planificado',
  'waiting-data': 'Esperando datos',
};

export function StatusBadge({ status }: { status: ArchitectureStatus }) {
  return <span className={`badge badge-${status}`}>{TEXT[status]}</span>;
}
