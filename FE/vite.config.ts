import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const target = env.VITE_PROXY_TARGET?.trim() || 'http://localhost:5019';

  return {
    plugins: [react()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      port: 5173,
      // Dev: gọi API cùng origin, Vite chuyển tiếp sang BE (không cần CORS).
      proxy: {
        '/api': { target, changeOrigin: true },
        '/img': { target, changeOrigin: true },
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (
              /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom)[\\/]/.test(
                id,
              )
            )
              return 'vendor-react';
            if (/[\\/]node_modules[\\/](zod|react-hook-form|@hookform)[\\/]/.test(id))
              return 'vendor-forms';
            if (/[\\/]node_modules[\\/](@tanstack|axios|jwt-decode)[\\/]/.test(id))
              return 'vendor-data';
            return undefined;
          },
        },
      },
    },
  };
});
