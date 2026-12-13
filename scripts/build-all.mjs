/** Builds the three renderer bundles. */
import { execSync } from 'child_process';
import path from 'path';
import fs from 'fs';

const ROOT = path.resolve(import.meta.dirname, '..');
const apps = ['reception', 'doctor', 'assistant'];

for (const app of apps) {
  const dir = path.join(ROOT, 'apps', app);
  process.stdout.write(`building ${app} ... `);
  execSync('npx vite build --logLevel warn', { cwd: dir, stdio: 'inherit' });
  const dist = path.join(dir, 'dist', 'index.html');
  console.log(fs.existsSync(dist) ? 'ok' : 'MISSING dist/index.html');
}
