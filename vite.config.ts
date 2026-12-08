import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// GitHub Pages serves the site under /isograph-construction-demo/.
export default defineConfig({
  base: '/isograph-construction-demo/',
  plugins: [react()],
});
