import { defineConfig } from 'vite';

// Relative base so the build works on GitHub Pages under /kiwi-shooter/.
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 2000 },
});
