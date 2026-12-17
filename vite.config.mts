import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';
import { devPorts } from './scripts/worktree-env.ts';

export default defineConfig(({ mode }) => {
  // The ports come from the shell, then the repo's .env, so a worktree (worktrees.md) proxies to
  // its own API. Read from the repo root: Vite's own envDir is `root` (src/client).
  const ports = devPorts(process.env, loadEnv(mode, import.meta.dirname, ''));
  const api = `http://localhost:${String(ports.port)}`;
  return {
    root: 'src/client',
    plugins: [react(), tailwindcss()],
    build: {
      outDir: '../../dist/client',
      emptyOutDir: true,
      assetsDir: 'assets',
    },
    server: {
      port: ports.vitePort,
      strictPort: true,
      proxy: {
        // The API paths (framework.md); '/session' also covers '/sessions'.
        '/auth': api,
        '/session': api,
        '/health': api,
      },
    },
  };
});
