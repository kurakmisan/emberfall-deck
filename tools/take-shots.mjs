// EMBERFALL DECK — screenshot tool (development only, not part of the game).
// Serves game/ locally, loads each ?shot= pose in headless Chromium and
// saves a real render of the game's own code as a 1280x480 JPEG.
// Usage: PLAYWRIGHT_FROM=/path/to/node_modules node tools/take-shots.mjs
import { createServer } from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const gameRoot = fileURLToPath(new URL('../game', import.meta.url));
const shotsDir = fileURLToPath(new URL('../screenshots', import.meta.url));
const pwFrom = process.env.PLAYWRIGHT_FROM || '/home/hatch/.npm/_npx/e41f203b7505f1fb/node_modules';
const require = createRequire(pwFrom + '/');
const { chromium } = require('playwright');

const SHOTS = [
  ['1-cover-combat.jpg', 'cover'],
  ['2-map-of-rooms.jpg', 'map'],
  ['3-title-deck.jpg', 'title'],
  ['4-drowned-shop.jpg', 'shop'],
];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (path.endsWith('/')) path += 'index.html';
  try {
    const body = readFileSync(join(gameRoot, normalize(path)));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;

mkdirSync(shotsDir, { recursive: true });
const browser = await chromium.launch();
let problems = 0;
for (const [file, pose] of SHOTS) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 480 } });
  const errors = [];
  const external = [];
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('request', (req) => {
    if (!req.url().startsWith(`http://127.0.0.1:${port}`) && !req.url().startsWith('data:')) external.push(req.url());
  });
  await page.goto(`http://127.0.0.1:${port}/index.html?shot=${pose}`);
  await page.waitForTimeout(900);
  await page.screenshot({ path: join(shotsDir, file), type: 'jpeg', quality: 84 });
  console.log(file, 'errors:', errors.length, 'external:', external.length, errors.join('; '), external.join('; '));
  problems += errors.length + external.length;
  await page.close();
}
await browser.close();
server.close();
process.exit(problems ? 1 : 0);
