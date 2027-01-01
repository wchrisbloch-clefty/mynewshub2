import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// R181: room on the first load. Every lazy file listed React (the page has it before any of them) and itself (asked for in the same breath).
const shortLists = { name: 'short-lists', generateBundle: { order: 'post', handler(_, files) {
  for (const f of Object.values(files)) if (f.type === 'chunk') f.code = f.code.replace(/import\("\.\/([^"]+)"\),\["assets\/[^\]]*\]/g, (all, own) => all.replace(/"(assets\/[^"]+)",?/g, (x, d) => (/\/react-\w+\.js$/.test(d) || d === `assets/${own}` ? '' : x)).replace(/,\]$/, ']'));
} } };

export default defineConfig({
  plugins: [react(), shortLists],
  // N6: a build id the ?debug=1 "Copy report" blob can echo so CB's paste identifies the build.
  define: {
    __BUILD_ID__: JSON.stringify(new Date().toISOString().replace(/\.\d+Z$/, 'Z')),
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          // R181: small pieces several lazy pages share, in one file instead of four (each name stood in the first load several times)
          bits: ['./src/modules/links/xstate.js', './src/modules/trending-v2/filing.js', './src/modules/names/index.js', './src/modules/interests/onboarding.js'],
        },
      },
    },
    modulePreload: { polyfill: false }, // R181: room on the first load. An old Safari without preload fetches the same files when they are asked for.
    chunkSizeWarningLimit: 800,
    minify: 'esbuild',
    sourcemap: false,
  },
  server: {
    port: 3000,
  },
});
