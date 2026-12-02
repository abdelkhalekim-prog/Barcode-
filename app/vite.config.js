import { defineConfig } from 'vite';

// The source lives in app/, the built page is written to the repository root, next to the data files
// (data.pack, sw.js, fonts, icons) that GitHub Actions keeps updating. Cloudflare Pages keeps serving
// the repository root with no build step, so its settings do not change.
export default defineConfig({
  base: './',
  publicDir: false,
  worker: {
    format: 'iife',
    rollupOptions: { output: { entryFileNames: 'assets/worker.js' } },
  },
  build: {
    outDir: '..',
    emptyOutDir: false,
    target: 'es2020',
    assetsInlineLimit: 0,
    rollupOptions: {
      output: {
        // fixed names so sw.js can list them
        entryFileNames: 'assets/app.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/app[extname]',
      },
    },
  },
});
