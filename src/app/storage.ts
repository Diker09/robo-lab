/**
 * Persistencia local mínima (v0.1: localStorage con try/catch).
 * En v0.2 se reemplaza por IndexedDB detrás de esta misma interfaz.
 */
const PREFIX = 'robolab:';

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function save<T>(key: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* sin almacenamiento disponible: la app sigue funcionando en memoria */
  }
}
