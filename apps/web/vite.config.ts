import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const apiProxyTarget = process.env.VITE_API_PROXY_TARGET ?? 'http://127.0.0.1:3000';
function readAppVersion(): string {
  try {
    const fromRoot = fs
      .readFileSync(path.resolve(repoRoot, 'VERSION'), 'utf-8')
      .trim();
    if (fromRoot) return fromRoot;
  } catch {
    // Fallback when running in a container where root VERSION isn't mounted
  }
  try {
    const webPkg = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, 'package.json'), 'utf-8'),
    ) as { version?: string };
    if (webPkg.version) return webPkg.version;
  } catch {
    // Ignore
  }
  return '0.0.0';
}

const appVersion = readAppVersion();

export default defineConfig({
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@squirrel/core/hooks': path.resolve(repoRoot, 'packages/core/src/hooks/index.ts'),
      '@squirrel/core': path.resolve(repoRoot, 'packages/core/src/index.ts'),
      '@squirrel/ui/tokens.css': path.resolve(repoRoot, 'packages/ui/src/tokens/tokens.css'),
      '@squirrel/ui': path.resolve(repoRoot, 'packages/ui/src/index.ts'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/v1': {
        target: apiProxyTarget,
        changeOrigin: true,
      },
      '/health': {
        target: apiProxyTarget,
        changeOrigin: true,
      },
    },
    fs: {
      allow: [repoRoot],
    },
  },
});
