import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: '/public/vos-monitor-dashboard/',
  build: {
    outDir: 'vos-monitor-dashboard',
    emptyOutDir: true,
  },
});
