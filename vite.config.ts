import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  // Each public page gets its own HTML file with its own canonical/title/description
  // baked in at build time; the app itself still loads from the root index.html.
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        privacy: 'privacy/index.html',
        terms: 'terms/index.html',
        disclaimer: 'disclaimer/index.html',
        contact: 'contact/index.html',
      },
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
