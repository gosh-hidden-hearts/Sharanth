import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const isVercelBuild = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const basePath = process.env.VITE_APP_BASE_PATH || (isVercelBuild ? '/' : '/Sharanth/');

export default defineConfig({
  base: basePath,
  define: {
    'import.meta.env.VITE_VERCEL_BUILD': JSON.stringify(isVercelBuild ? '1' : ''),
  },
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:4001',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{js,jsx}'],
  },
});
