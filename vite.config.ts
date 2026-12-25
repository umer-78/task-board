import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The site is served from https://umer-78.github.io/task-board/, so assets need
// that prefix in production and "/" during local development.
export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/task-board/' : '/',
  plugins: [react()],
  // three.js (the 3D backdrop) is its own chunk, loaded after first paint; it is bigger than Vite's default warning size
  build: { chunkSizeWarningLimit: 600 },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    coverage: {
      include: ['src/**'],
      // the 3D model needs a real graphics card, so it is looked at, not unit tested
      exclude: ['src/main.tsx', 'src/lib/boardScene.ts', 'src/test/**', 'src/**/*.d.ts'],
      thresholds: { lines: 90, statements: 88 },
    },
  },
}));
