import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // The ports come from the shell, then the repo's .env, so a worktree (worktrees.md) proxies to
  // its own API. Read from the repo root: Vite's own envDir is `root` (src/client).
  const env = { ...loadEnv(mode, import.meta.dirname, ''), ...process.env };
  const api = `http://localhost:${env.PORT ?? '3000'}`;
  return {
    root: 'src/client',
    plugins: [react()],
    build: {
      outDir: '../../dist/client',
      emptyOutDir: true,
      assetsDir: 'assets',
    },
    server: {
      port: Number(env.VITE_PORT ?? 5173),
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
