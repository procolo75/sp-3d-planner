import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// Card per Home Assistant: un solo file, senza React. Finisce in public/ha, così il sito la pubblica insieme al planner.
export default defineConfig({
  publicDir: false,
  resolve: { alias: [{ find: /^react$/, replacement: fileURLToPath(new URL('./src/ha3d/react-stub.ts', import.meta.url)) }] },
  build: {
    outDir: 'public/ha',
    emptyOutDir: true,
    // i tablet Fire hanno spesso un WebView vecchio
    target: 'es2019',
    lib: { entry: 'src/ha3d/card.ts', formats: ['es'], fileName: () => 'sp-3d-card.js' },
  },
})
