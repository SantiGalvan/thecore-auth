import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite';
import svgr from 'vite-plugin-svgr';
import pkg from './package.json' with { type: 'json' };
import { createLibraryExternal } from './scripts/libraryExternals.js';

// https://vite.dev/config/
export default defineConfig({
  plugins: [svgr(), react(), tailwindcss()],
  optimizeDeps: {
    include: ['jwt-decode']
  },
  build: {
    lib: {
      entry: './src/index.js',
      name: 'thecore-auth',
      fileName: (format) => `thecore-auth.${format}.js`,
      formats: ['esm', 'cjs']
    },
    // Target fissato al default di Vite 6: alcune Host app girano su terminali RFID con WebView datate e
    // un target più recente toglie dal CSS i prefissi -webkit-/-moz- (#344). Allargarlo è una decisione esplicita.
    target: ['es2020', 'edge88', 'firefox78', 'chrome87', 'safari14'],
    cssTarget: ['es2020', 'edge88', 'firefox78', 'chrome87', 'safari14'],
    rolldownOptions: {
      // Ogni dependency e peer dependency, subpath inclusi, resta un import del bundle.
      external: createLibraryExternal(pkg),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './vitest.setup.js',
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      // Asset, stili, helper di test condivisi e i test stessi non sono codice sotto test (ADR 0002).
      exclude: ['src/**/*.svg', 'src/**/*.css', 'src/test/**', 'src/**/*.test.{js,jsx}'],
      reportsDirectory: './coverage',
      reporter: ['text', 'html'],
      // La coverage completa è il gate di ogni modifica (ADR 0002): escludi codice solo con un v8 ignore motivato.
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100
      }
    }
  }
});

