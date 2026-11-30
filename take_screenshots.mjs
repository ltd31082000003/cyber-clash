// Capture 4 deterministic 1280x720 JPEG screenshots (<= 256 KiB each) using local Playwright
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { createReadStream, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const gameDir = resolve(here, 'game');
const shotsDir = resolve(here, 'screenshots');
const shots = JSON.parse(readFileSync(join(here, 'shots.json'), 'utf-8'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
};

const server = createServer((req, res) => {
  let urlPath = (req.url || '/').split('?')[0];
  if (urlPath === '/') urlPath = '/index.html';
  const filePath = join(gameDir, urlPath);
  try {
    const st = statSync(filePath);
    if (!st.isFile()) { res.writeHead(404).end('not found'); return; }
    res.writeHead(200, { 'content-type': MIME[extname(filePath)] || 'application/octet-stream', 'content-length': st.size });
    createReadStream(filePath).pipe(res);
  } catch {
    res.writeHead(404).end('not found');
  }
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
console.log(`Server running on port ${port}`);
const browser = await chromium.launch({ headless: true });

try {
  for (const shot of shots) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });

    console.log(`Navigating to http://127.0.0.1:${port}/${shot.query}`);
    await page.goto(`http://127.0.0.1:${port}/${shot.query}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);

    const outPath = join(shotsDir, shot.name);
    let quality = 85;
    while (quality >= 55) {
      await page.screenshot({ path: outPath, type: 'jpeg', quality });
      if (statSync(outPath).size <= 250000) break;
      quality -= 5;
    }
    const size = statSync(outPath).size;
    console.log(`Captured ${shot.name}: ${size} bytes (q=${quality}, errors=${errors.length})`);
    if (errors.length > 0) throw new Error(`Console errors on ${shot.name}: ${errors.join('; ')}`);
    await context.close();
  }
} finally {
  await browser.close();
  server.close();
}
