import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: './',
  plugins: [react()],
  resolve: { alias: { '@core': path.resolve(here, '../../core') } },
  server: { port: 5174, strictPort: false, fs: { allow: [path.resolve(here, '../..')] } },
  build: { outDir: 'dist', emptyOutDir: true, target: 'chrome120', chunkSizeWarningLimit: 2000 },
});
