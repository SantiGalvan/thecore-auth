// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Esegue davvero la build della libreria: gli externals mostrano il loro effetto solo nel bundle generato.
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const VITE = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');

let outDir;
let esm;
let cjs;
let css;

beforeAll(() => {
  outDir = mkdtempSync(join(tmpdir(), 'thecore-auth-build-'));
  const result = spawnSync(process.execPath, [VITE, 'build', '--outDir', outDir, '--emptyOutDir', '--logLevel', 'error'], {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'production' },
  });
  if (result.status !== 0) throw new Error(`vite build failed:\n${result.stdout}${result.stderr}`);
  esm = readFileSync(join(outDir, 'thecore-auth.esm.js'), 'utf8');
  cjs = readFileSync(join(outDir, 'thecore-auth.cjs.js'), 'utf8');
  css = readFileSync(join(outDir, 'thecore-auth.css'), 'utf8');
}, 120_000);

afterAll(() => {
  if (outDir) rmSync(outDir, { recursive: true, force: true });
});

describe('library build', () => {
  it('emits exactly the ESM, CJS and CSS files', () => {
    // I file di public/ sono copiati così come sono e restano fuori dal pacchetto (campo files).
    // public/ contiene solo config.json, ignorato da git: in CI la cartella manca e Vite non copia nulla (#355).
    const publicDir = join(ROOT, 'public');
    const publicFiles = existsSync(publicDir) ? readdirSync(publicDir) : [];
    const emitted = readdirSync(outDir).filter((file) => !publicFiles.includes(file));

    expect(emitted.sort()).toEqual(['thecore-auth.cjs.js', 'thecore-auth.css', 'thecore-auth.esm.js']);
  });

  // Alcune Host app girano su terminali RFID con WebView datate: i prefissi devono restare (#344).
  it.each(['-webkit-appearance', '-moz-appearance', '-moz-tab-size'])('keeps the %s prefix in the CSS', (prefix) => {
    expect(css).toContain(`${prefix}:`);
  });

  it.each(['react/jsx-runtime', 'sileo', 'ua-parser-js', 'react-icons/fa', 'react-icons/fi'])(
    'imports %s instead of bundling it',
    (name) => {
      expect(esm.includes(`from "${name}"`), `ESM bundle imports ${name}`).toBe(true);
      expect(cjs.includes(`require("${name}")`), `CJS bundle requires ${name}`).toBe(true);
    },
  );

  it('re-exports the whole react-router-dom API from the external package, without bundling it (#241)', () => {
    expect(esm).toMatch(/export \* from "react-router-dom"/);
    expect(cjs).toContain('require("react-router-dom")');
    // Un messaggio dal sorgente di react-router: presente solo se il router è finito nel bundle.
    for (const bundle of [esm, cjs]) {
      expect(bundle).not.toContain('You cannot render a <Router> inside another <Router>');
    }
  });

  it('ships no holiday calendar: neither bundles nor imports date-holidays (#237)', () => {
    expect(esm).not.toContain('date-holidays');
    expect(cjs).not.toContain('date-holidays');
  });

  it("does not carry React's JSX runtime switch between development and production", () => {
    for (const [format, bundle] of [['ESM', esm], ['CJS', cjs]]) {
      expect(bundle.includes('jsxDEV'), `${format} bundle contains jsxDEV`).toBe(false);
      expect(bundle.includes('process.env.NODE_ENV'), `${format} bundle reads process.env.NODE_ENV`).toBe(false);
    }
  });
});
