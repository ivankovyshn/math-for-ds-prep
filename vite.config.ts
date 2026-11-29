import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Relative base so the build works under any GitHub Pages repository path.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  // The Python runner is a module worker: it imports Pyodide from the CDN on first use.
  worker: { format: 'es' },
});
