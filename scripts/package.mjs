/**
 * Stages one self-contained folder per program under build/<app>/ so
 * electron-builder can package it (core/ is copied next to the app).
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.resolve(import.meta.dirname, '..');
const apps = [
  { dir: 'reception', name: 'Noor Dental Reception' },
  { dir: 'doctor', name: 'Noor Dental Chairside' },
  { dir: 'assistant', name: 'Noor Dental Assistant' },
];

function copyDir(from, to, skip = []) {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (skip.includes(entry.name)) continue;
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dst, skip);
    else fs.copyFileSync(src, dst);
  }
}

for (const app of apps) {
  const out = path.join(ROOT, 'build', app.dir);
  fs.rmSync(out, { recursive: true, force: true });
  copyDir(path.join(ROOT, 'apps', app.dir), out, ['node_modules']);
  copyDir(path.join(ROOT, 'core'), path.join(out, 'core'));
  const builderYml = path.join(ROOT, 'apps', app.dir, 'electron-builder.yml');
  if (fs.existsSync(builderYml)) fs.copyFileSync(builderYml, path.join(out, 'electron-builder.yml'));
  const pkg = {
    name: app.dir === 'doctor' ? 'noor-dental-chairside' : `noor-dental-${app.dir}`,
    productName: app.name,
    version: '1.0.0',
    main: 'main.js',
    description: `${app.name} — part of Noor Dental Suite (shared SQLite database)`,
    author: 'Noor Dental Suite',
    repository: { type: 'git', url: 'https://github.com/rosie-builds/noor-dental.git' },
    dependencies: { 'better-sqlite3': '^11.7.0' },
  };
  fs.writeFileSync(path.join(out, 'package.json'), JSON.stringify(pkg, null, 2));
  console.log('staged', path.relative(ROOT, out));
}
