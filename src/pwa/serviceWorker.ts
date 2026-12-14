/**
 * Generador del service worker de ROBO LAB (se ejecuta al construir, no en el navegador).
 *
 * Estrategia:
 * - Precaché de todo el build (HTML, JS, CSS, íconos, manifiesto) al instalar: la app abre sin conexión.
 * - Navegación: red primero y, si no hay red, el index.html guardado (las rutas son por hash).
 * - Resto del mismo origen: caché primero.
 * - Tipografías de Google Fonts: se guardan al instalar (solo subconjuntos latinos) y se sirven
 *   desde caché; si fallan, la hoja de estilos ya cae a fuentes del sistema.
 * - Cada build tiene su versión; al activarse uno nuevo se borran las cachés viejas.
 */

/**
 * Archivos del build que van al precaché. Las fuentes de KaTeX en .woff y .ttf quedan fuera:
 * los navegadores actuales usan .woff2, y si alguno pide otra, se guarda al primer uso.
 */
export function shouldPrecache(file: string): boolean {
  return file !== 'sw.js' && !file.endsWith('.map') && !file.startsWith('.')
    && !/\.(woff|ttf)$/.test(file);
}

/** Huella corta y estable de la lista de archivos con su contenido (FNV-1a de 32 bits). */
export function buildVersion(entries: Array<[string, string | Uint8Array]>): string {
  let h = 0x811c9dc5;
  const feed = (b: number) => {
    h ^= b;
    h = Math.imul(h, 0x01000193) >>> 0;
  };
  for (const [name, content] of [...entries].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    for (let i = 0; i < name.length; i++) feed(name.charCodeAt(i) & 0xff);
    if (typeof content === 'string') for (let i = 0; i < content.length; i++) feed(content.charCodeAt(i) & 0xff);
    else for (const b of content) feed(b);
  }
  return h.toString(16).padStart(8, '0');
}

/** URLs de hojas de estilo de Google Fonts enlazadas en un HTML. */
export function fontStylesheets(html: string): string[] {
  const out = [...html.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
  return [...new Set(out)];
}

export interface ServiceWorkerOptions {
  version: string;
  /** Rutas relativas al directorio del build, p. ej. `assets/index-abc.js`. */
  files: string[];
  /** URLs de hojas de estilo de fuentes externas que se guardan al instalar. */
  fontCss?: string[];
}

export function buildServiceWorker({ version, files, fontCss = [] }: ServiceWorkerOptions): string {
  const precache = ['./', ...[...new Set(files)].filter(shouldPrecache).sort().map((f) => `./${f}`)];
  return `/* ROBO LAB service worker · generado al construir · no editar */
const VERSION = ${JSON.stringify(version)};
const APP_CACHE = 'robolab-app-' + VERSION;
const FONT_CACHE = 'robolab-fonts-v1';
const PRECACHE = ${JSON.stringify(precache)};
const FONT_CSS = ${JSON.stringify(fontCss)};
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

async function cacheFonts() {
  const cache = await caches.open(FONT_CACHE);
  for (const href of FONT_CSS) {
    try {
      const res = await fetch(href, { mode: 'cors' });
      if (!res.ok) continue;
      const css = await res.clone().text();
      await cache.put(href, res);
      // Solo los bloques latinos: el resto de alfabetos no se usa en la interfaz.
      const blocks = css.split('/* ').filter((b) => b.startsWith('latin */') || b.startsWith('latin-ext */'));
      const urls = blocks.flatMap((b) => [...b.matchAll(/url\\((https:[^)]+)\\)/g)].map((m) => m[1]));
      await Promise.all(urls.map((u) => fetch(u, { mode: 'cors' }).then((r) => (r.ok ? cache.put(u, r) : undefined)).catch(() => undefined)));
    } catch (e) {
      /* sin red o sin CORS: la app usa fuentes del sistema */
    }
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    await cache.addAll(PRECACHE);
    await cacheFonts();
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((n) => n.startsWith('robolab-app-') && n !== APP_CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (req.mode === 'navigate' && url.origin === self.location.origin) {
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) (await caches.open(APP_CACHE)).put('./', res.clone());
        return res;
      } catch (e) {
        const cache = await caches.open(APP_CACHE);
        return (await cache.match('./')) || (await cache.match('./index.html')) || Response.error();
      }
    })());
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(APP_CACHE);
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    })());
    return;
  }

  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith((async () => {
      const cache = await caches.open(FONT_CACHE);
      const hit = await cache.match(req);
      const fresh = fetch(req).then((res) => {
        if (res.ok || res.type === 'opaque') cache.put(req, res.clone());
        return res;
      });
      if (hit) {
        fresh.catch(() => undefined);
        return hit;
      }
      return fresh;
    })());
  }
});
`;
}
