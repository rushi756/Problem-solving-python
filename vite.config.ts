import 'dotenv/config';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function skillSwapLocalApiPlugin(): Plugin {
  return {
    name: 'skillswap-local-neon-api',
    configureServer(server) {
      server.middlewares.use('/api/state', async (req, res, next) => {
        if (req.url && req.url !== '/' && !req.url.startsWith('/?')) {
          return next();
        }
        const mod = await server.ssrLoadModule('/api/state.ts');
        await mod.default(req, res);
      });
      server.middlewares.use('/api/action', async (req, res, next) => {
        if (req.url && req.url !== '/' && !req.url.startsWith('/?')) {
          return next();
        }
        const mod = await server.ssrLoadModule('/api/action.ts');
        await mod.default(req, res);
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), skillSwapLocalApiPlugin()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
  },
});
