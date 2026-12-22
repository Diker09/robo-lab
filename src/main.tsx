import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { requestPersistence, storage } from './app/storage';
import { applyPalette, PALETTE_KEY, sanitizePalette } from './features/appearance/palette';
import './styles.css';

const render = () => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Los colores del usuario se ponen antes de pintar, para que no parpadeen los originales. Si el almacén tarda, no se espera.
let started = false;
const start = () => {
  if (!started) render();
  started = true;
};
void storage.load<unknown>(PALETTE_KEY, null).then((p) => applyPalette(sanitizePalette(p))).catch(() => undefined).finally(start);
setTimeout(start, 500);

// PWA: solo en el build de producción. Dentro de un visor que no permite service workers
// (por ejemplo, un iframe aislado) el registro falla en silencio y la app sigue igual.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => undefined);
    void requestPersistence();
  });
}
