import { _electron as electron } from 'playwright-core';
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(import.meta.dirname, '..');
const APP = process.argv[2] || 'reception';
const OUT = process.argv[3] || '/tmp/shots';
fs.mkdirSync(OUT, { recursive: true });

const DATA = process.env.NOOR_DATA_DIR || '/tmp/noor-data';

export async function launch(app = APP, dataDir = DATA) {
  const appDir = path.join(ROOT, 'apps', app);
  const env = { ...process.env, NOOR_DATA_DIR: dataDir, ELECTRON_DISABLE_SECURITY_WARNINGS: '1' };
  const electronApp = await electron.launch({
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu', '--disable-software-rasterizer', '.'],
    cwd: appDir,
    env,
    timeout: 60000,
  });
  const page = await electronApp.firstWindow();
  page.on('console', (m) => { if (m.type() === 'error') console.log('  [console.error]', m.text()); });
  page.on('pageerror', (e) => console.log('  [pageerror]', e.message));
  await page.waitForLoadState('domcontentloaded');
  return { electronApp, page };
}

async function main() {
  const { electronApp, page } = await launch();
  await page.setViewportSize({ width: 1500, height: 950 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT, `${APP}-login.png`) });
  console.log('login shot ok');
  const pin = { reception: '1111', doctor: '2222', assistant: '4444' }[APP];
  for (const digit of pin) await page.click(`[data-testid="pin-${digit}"]`);
  await page.waitForTimeout(1800);
  await page.screenshot({ path: path.join(OUT, `${APP}-home.png`) });
  console.log('home shot ok');
  const title = await page.textContent('.page-title');
  console.log('page title:', title);
  await electronApp.close();
}

main().catch((e) => { console.error('FAILED', e); process.exit(1); });
