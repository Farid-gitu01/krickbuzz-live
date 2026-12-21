import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function resolveBackendPort() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const serverEnvPath = path.resolve(__dirname, '../server/.env');
  try {
    const content = fs.readFileSync(serverEnvPath, 'utf8');
    const match = content.match(/^\s*PORT\s*=\s*(\d+)/m);
    if (match) {
      return Number(match[1]);
    }
  } catch {}
  return 5000;
}

const backendPort = resolveBackendPort();

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: `http://localhost:${backendPort}`,
        changeOrigin: true,
      },
      '/ws': {
        target: `ws://localhost:${backendPort}`,
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
