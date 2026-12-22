// Genera public/icons/ con Three.js en Chromium. Uso: npx vite --port 5199 & node scripts/icon/render.cjs (necesita Playwright).
const { chromium } = require('playwright');
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const OUT = join(__dirname, '../../public/icons');
// El maskable y el de iOS van a sangre (el sistema recorta); los demás llevan ya las esquinas redondeadas.
const FILES = [['delta-192.png', 192, 1, 1], ['delta-512.png', 512, 1, 1], ['delta-maskable-512.png', 512, 0.8, 0], ['delta-apple-180.png', 180, 0.94, 0]];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  p.on('pageerror', (e) => console.error(e.message));
  for (const [name, size, zoom, round] of FILES) {
    await p.goto(`http://localhost:5199/scripts/icon/icon.html?zoom=${zoom}&round=${round}`);
    await p.waitForFunction(() => window.icon, null, { timeout: 45000 });
    const url = await p.evaluate((n) => window.icon(n), size);
    writeFileSync(join(OUT, name), Buffer.from(url.split(',')[1], 'base64'));
  }
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
