import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const isVercelBuild = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);
const basePath = process.env.VITE_APP_BASE_PATH || (isVercelBuild ? '/' : '/Sharanth/');

function redirectBaseWithoutTrailingSlash(base) {
  const cleanBase = base.length > 1 && base.endsWith('/') ? base.slice(0, -1) : '';
  const attachRedirect = (server) => {
    if (!cleanBase) return;
    server.middlewares.use((req, res, next) => {
      if (req.url === cleanBase || req.url?.startsWith(`${cleanBase}?`)) {
        const suffix = req.url.slice(cleanBase.length);
        res.writeHead(302, { Location: `${base}${suffix}` });
        res.end();
        return;
      }
      next();
    });
  };
  return {
    name: 'redirect-base-without-trailing-slash',
    configureServer: attachRedirect,
    configurePreviewServer: attachRedirect,
  };
}

export default defineConfig({
  base: basePath,
  define: {
    'import.meta.env.VITE_VERCEL_BUILD': JSON.stringify(isVercelBuild ? '1' : ''),
  },
  plugins: [react(), redirectBaseWithoutTrailingSlash(basePath)],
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
