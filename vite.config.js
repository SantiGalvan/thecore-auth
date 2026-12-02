import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite';
import svgr from 'vite-plugin-svgr';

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
      external: ['react', 'react-dom', 'axios', 'react-router-dom', 'react-icons', 'jwt-decode'],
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
      thresholds: {
        autoUpdate: true,
        lines: 47.74,
        functions: 36.15,
        branches: 27.54,
        statements: 46.42
      }
    }
  }
});

