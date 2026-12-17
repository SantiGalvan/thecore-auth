import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite';
import svgr from 'vite-plugin-svgr';
import pkg from './package.json' with { type: 'json' };
import { createLibraryExternal } from './scripts/libraryExternals.js';

// Target fissato al default di Vite 6: alcune Host app girano su terminali RFID con WebView datate e
// un target più recente toglie dal CSS i prefissi -webkit-/-moz- (#344). Allargarlo è una decisione esplicita.
const BROWSER_TARGET = ['es2020', 'edge88', 'firefox78', 'chrome87', 'safari14'];

// Test di src/ che stubbano window.location: girano su forks, non su vmForks (#418).
const SRC_FORKS_TESTS = [
  'src/pages/login/DefaultAutoLoginFallback.test.jsx',
  'src/test/sessionAutologin.test.jsx',
];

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
    target: BROWSER_TARGET,
    cssTarget: BROWSER_TARGET,
    rolldownOptions: {
      // Ogni dependency e peer dependency, subpath inclusi, resta un import del bundle.
      external: createLibraryExternal(pkg),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './vitest.setup.js',
    // Tre progetti, ciascuno eredita le opzioni qui sopra (#418, docs/agents/testing.md).
    projects: [
      {
        extends: true,
        test: {
          name: 'src',
          include: ['src/**/*.test.{js,jsx}'],
          exclude: SRC_FORKS_TESTS,
          // vmForks crea jsdom una volta per worker e un contesto vm nuovo per ogni file: l'isolamento tra
          // file resta, e un processo per worker tiene valido process.env.TZ (src/test/timeZone.js).
          pool: 'vmForks',
        },
      },
      {
        extends: true,
        // Dentro un contesto vm window.location non è ridefinibile: questi file lo stubbano (guardia di #212).
        test: { name: 'src-forks', include: SRC_FORKS_TESTS, pool: 'forks' },
      },
      {
        extends: true,
        test: { name: 'node', include: ['scripts/**/*.test.js', '.githooks/**/*.test.js'], environment: 'node' },
      },
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      // Asset, stili, helper di test condivisi e i test stessi non sono codice sotto test (ADR 0002).
      exclude: ['src/**/*.svg', 'src/**/*.css', 'src/test/**', 'src/**/*.test.{js,jsx}'],
      reportsDirectory: './coverage',
      // json-summary scrive coverage/coverage-summary.json, letto da test-report:summary e allegato come
      // Release evidence (ADR 0008).
      reporter: ['text', 'html', 'json-summary'],
      // Report scritti anche quando un test fallisce: l'artifact test-reports di una run rossa porta
      // la coverage oltre al JUnit (ADR 0008). Le soglie fanno fallire la run comunque.
      reportOnFailure: true,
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

