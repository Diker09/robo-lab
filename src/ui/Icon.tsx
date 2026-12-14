import type { RouteInfo } from '../app/routes';

const PATHS: Record<RouteInfo['icon'], string> = {
  home: 'M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 21V5M8 7h7',
  arm: 'M4 20h8M8 20v-3M8 17l5-8M13 9l6 2M19 11l1 3',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  robot: 'M5 9h14v10H5zM12 4v5M9 14h.01M15 14h.01M3 13v3M21 13v3',
  check: 'M4 12l5 5L20 6',
};

export function Icon({ name, size = 22 }: { name: RouteInfo['icon']; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
      {name === 'arm' && (<><circle cx="8" cy="17" r="1.6" /><circle cx="13" cy="9" r="1.6" /></>)}
    </svg>
  );
}
