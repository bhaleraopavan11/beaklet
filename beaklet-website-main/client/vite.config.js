import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The React dev server proxies /api and /uploads to the Express server, so the browser only ever talks to one origin.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:4000', '/uploads': 'http://localhost:4000' },
  },
  build: { outDir: 'dist', sourcemap: false },
});
