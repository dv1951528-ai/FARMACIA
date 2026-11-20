import { build } from '../../web/frontend/node_modules/vite/dist/node/index.js';
import { fileURLToPath } from 'node:url';

// Bundle the actual React application, so mobile cannot drift into a reduced UI.
await build({
  root: fileURLToPath(new URL('../../web/frontend', import.meta.url)),
  base: './',
  define: { 'import.meta.env.VITE_MOBILE_BUNDLE': JSON.stringify('true') },
  build: {
    outDir: fileURLToPath(new URL('../app/assets/site', import.meta.url)),
    emptyOutDir: true,
  },
});
