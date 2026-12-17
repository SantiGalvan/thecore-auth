// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';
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
    // In CI public/ manca (config.json è ignorato da git) e Vite non copia nulla (#355).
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

  // Una host app che usa solo i toast diretti e il layout di default non scarica sileo all'avvio (#423).
  it('lets a host app reach sileo from useToast and the default layout only through a dynamic import', async () => {
    const { build } = await import('vite');
    const entry = join(outDir, 'host-app.js');
    writeFileSync(entry, "export { useToast, DefaultLayout } from './thecore-auth.esm.js';\n");
    const result = await build({
      configFile: false,
      logLevel: 'silent',
      root: outDir,
      build: {
        write: false,
        minify: false,
        lib: { entry, formats: ['es'], fileName: 'host-app' },
        // Come in una host app, le dipendenze restano moduli a sé: qui conta solo come vengono importate.
        // Gli esterni senza side effect fanno cadere gli import nudi del bundle di libreria non usati da
        // useToast e dal layout, come l'import statico che l'alert provider tiene fino al ticket successivo.
        rolldownOptions: {
          external: (id) => !id.startsWith('.') && !isAbsolute(id),
          treeshake: { moduleSideEffects: (_id, external) => !external },
        },
      },
    });
    const hostApp = [result].flat().flatMap(({ output }) => output).map(({ code = '' }) => code).join('\n');

    expect(hostApp).toMatch(/\bimport\(\s*["'`]sileo["'`]\s*\)/);
    expect(hostApp).not.toMatch(/from\s*["']sileo["']|import\s*["']sileo["']/);
  }, 60_000);

  it('keeps sileo external in the CJS build, through its dynamic import too', () => {
    expect(cjs).toMatch(/\bimport\(\s*["'`]sileo["'`]\s*\)/);
  });

  // Logo e favicon di default nascono dallo stesso sorgente MyWarehouse.svg: la build ne tiene una copia (#425).
  it('ships the MyWarehouse icon once, shared by the default logo and the default favicon', () => {
    // L'inizio del primo tracciato, proprio di MyWarehouse (MyTrack condivide il viewBox), compare una volta
    // per copia, come markup o come data URI codificato.
    for (const [format, bundle] of [['ESM', esm], ['CJS', cjs]]) {
      const copies = bundle.match(/M103\.624(?:\s|%20)105\.014/g) ?? [];
      expect(copies, `${format} bundle`).toHaveLength(1);
    }
  });

  // Il markup è caricato solo da chi usa PackageRoutes: una host app che importa solo useStorage non lo scarica (#425).
  it('lets a host app that does not use PackageRoutes drop the MyWarehouse icon', async () => {
    const { build } = await import('vite');
    const entry = join(outDir, 'storage-host-app.js');
    writeFileSync(entry, "export { useStorage } from './thecore-auth.esm.js';\n");
    const result = await build({
      configFile: false,
      logLevel: 'silent',
      root: outDir,
      build: {
        write: false,
        minify: false,
        lib: { entry, formats: ['es'], fileName: 'storage-host-app' },
        rolldownOptions: {
          external: (id) => !id.startsWith('.') && !isAbsolute(id),
          treeshake: { moduleSideEffects: (_id, external) => !external },
        },
      },
    });
    const hostApp = [result].flat().flatMap(({ output }) => output).map(({ code = '' }) => code).join('\n');

    expect(hostApp).toContain('useStorage');
    expect(hostApp).not.toMatch(/M103\.624(?:\s|%20)105\.014/);
  }, 60_000);

  // Il base64 pesa un terzo in più del data URI codificato: lo sfondo di login resta inline, senza base64 (#425).
  it('inlines the default login background as an SVG data URI, not as base64', () => {
    expect(css).not.toContain('data:image/svg+xml;base64');
    expect(css).toMatch(/--bg-image:\s*url\(["']?data:image\/svg\+xml,/);
  });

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
