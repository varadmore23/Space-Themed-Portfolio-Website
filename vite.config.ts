import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
export default defineConfig({
  plugins: [preact()],
  build: { target: 'es2022', rollupOptions: { output: { manualChunks: (id) => (id.includes('node_modules/three') ? 'three' : undefined) } } },
  server: { host: '127.0.0.1' }, preview: { host: '127.0.0.1' },
});
