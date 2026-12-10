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
    rollupOptions: {
      // Every dependency and peer dependency, subpaths included, stays an import of the bundle.
      external: createLibraryExternal(pkg),
      output: {
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          axios: 'axios',
          'react-router-dom': 'ReactRouterDOM',
        }
      }
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './vitest.setup.js',
    coverage: {
      provider: 'v8',
      include: ['src/**'],
      // Assets, styles, shared test helpers and the tests themselves are not code under test (ADR 0002).
      exclude: ['src/**/*.svg', 'src/**/*.css', 'src/test/**', 'src/**/*.test.{js,jsx}'],
      reportsDirectory: './coverage',
      reporter: ['text', 'html'],
      // Full coverage is the gate for every change (ADR 0002): exclude code only with a justified v8 ignore.
      thresholds: {
        lines: 100,
        functions: 100,
        branches: 100,
        statements: 100
      }
    }
  }
});

