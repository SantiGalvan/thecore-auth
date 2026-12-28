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

// Gli export che il README indica per il setup consigliato: provider più PackageRoutes.
const RECOMMENDED_SETUP = 'PackageRoutes, ConfigProvider, AuthProvider, LoadingProvider, AlertProvider, LoginFormProvider, ModalProvider, RouteProvider';

const escapeRegExp = (name) => name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const dynamicImportOf = (name) => new RegExp(`\\bimport\\(\\s*["'\`]${escapeRegExp(name)}["'\`]\\s*\\)`);
const staticImportOf = (name) => new RegExp(`from\\s*["']${escapeRegExp(name)}["']|import\\s*["']${escapeRegExp(name)}["']`);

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

// Il bundle di una host app che importa `exports` dal bundle ESM della libreria.
let hostApps = 0;
const bundleHostApp = async (exports) => {
  const { build } = await import('vite');
  hostApps += 1;
  const entry = join(outDir, `host-app-${hostApps}.js`);
  writeFileSync(entry, `export { ${exports} } from './thecore-auth.esm.js';\n`);
  const result = await build({
    configFile: false,
    logLevel: 'silent',
    root: outDir,
    build: {
      write: false,
      minify: false,
      lib: { entry, formats: ['es'], fileName: 'host-app' },
      // Come in una host app, le dipendenze restano moduli a sé: qui conta solo come vengono importate.
      // Gli esterni senza side effect fanno cadere gli import nudi del bundle di libreria non usati
      // dagli export scelti.
      rolldownOptions: {
        external: (id) => !id.startsWith('.') && !isAbsolute(id),
        treeshake: { moduleSideEffects: (_id, external) => !external },
      },
    },
  });
  return [result].flat().flatMap(({ output }) => output).map(({ code = '' }) => code).join('\n');
};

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

  // Deprecate solo nella documentazione: restano definite fino alla 1.0.0, ma nessuna regola le legge.
  it.each([
    '--height-card-form-landscape',
    '--login-logo-landscape-width',
    '--login-logo-landscape-max-width',
  ])('keeps the deprecated %s, which no rule reads (#524)', (variable) => {
    expect(css).toContain(`${variable}:`);
    expect(css).not.toContain(`var(${variable}`);
  });

  it.each(['react/jsx-runtime', 'ua-parser-js', 'react-icons/fa', 'react-icons/fi'])(
    'imports %s instead of bundling it',
    (name) => {
      expect(esm.includes(`from "${name}"`), `ESM bundle imports ${name}`).toBe(true);
      expect(cjs.includes(`require("${name}")`), `CJS bundle requires ${name}`).toBe(true);
    },
  );

  // Una host app che usa il setup consigliato non scarica all'avvio né sileo né ua-parser-js (#423, #424).
  it.each([
    ['useToast and the default layout', 'sileo', 'useToast, DefaultLayout'],
    ['the recommended setup', 'sileo', RECOMMENDED_SETUP],
    ['the recommended setup', 'ua-parser-js', RECOMMENDED_SETUP],
  ])('lets a host app using %s reach %s only through a dynamic import', async (_setup, name, exports) => {
    const hostApp = await bundleHostApp(exports);

    expect(hostApp).toMatch(dynamicImportOf(name));
    expect(hostApp).not.toMatch(staticImportOf(name));
  }, 60_000);

  it('keeps the static import of ua-parser-js for a host app using useDevice', async () => {
    const hostApp = await bundleHostApp('useDevice');

    expect(hostApp).toMatch(staticImportOf('ua-parser-js'));
  }, 60_000);

  // sileo arriva solo on demand (ADR 0013); ua-parser-js anche on demand, oltre all'import statico di useDevice.
  it.each(['sileo', 'ua-parser-js'])('keeps %s external in both builds, through its dynamic import too', (name) => {
    expect(esm).toMatch(dynamicImportOf(name));
    expect(cjs).toMatch(dynamicImportOf(name));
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

  it('ships the visual options of Login in a form old WebViews understand (#521)', () => {
    // Senza il prefisso Safari 14 perde la sfocatura; con inset o color-mix i target più vecchi perdono lo sfondo.
    expect(css).toMatch(/-webkit-backdrop-filter:\s*blur\(14px\)/);
    expect(css).toMatch(/[;{]backdrop-filter:\s*blur\(14px\)/);
    const rules = css.match(/[^{}]*\.login-(?:card-glass|background|divider)[^{}]*\{[^}]*\}/g).join('');
    expect(rules).not.toMatch(/color-mix|[;{]inset:/);
    // La velatura parte opaca e diventa trasparente solo dove la sfocatura è supportata.
    expect(css).toMatch(/@supports[^{]*backdrop-filter[^{]*\{(?:[^{}]*\{[^}]*\})?\.login-card-glass:{1,2}before\{opacity:\s*\.82\}/);
  });

  it('runs the entrance animation of Login only without a reduced motion preference (#521)', () => {
    const uses = css.match(/\.login-card-entrance/g);
    expect(uses).toHaveLength(1);
    expect(css).toMatch(/@media \(prefers-reduced-motion:\s*no-preference\)\s*\{\.login-card-entrance\{animation:/);
  });

  it('gives the accessible login defaults no precedence over the host app (ADR 0018)', () => {
    // Stesso layer e stessa specificità di :root: un selettore più specifico vincerebbe sulla host app.
    const themeLayer = css.slice(css.indexOf('@layer theme{'), css.indexOf('@layer base{'));
    const [defaults, ...others] = css.match(/[^{}]*\[data-accessible-login\][^{]*\{[^}]*\}/g);
    expect(defaults).toMatch(/^\[data-accessible-login\]\{--color-input-border:\s*#6b7280/);
    // Il bottone resta nei colori di default, per scelta (ADR 0018).
    expect(defaults).not.toContain('--color-primary');
    expect(themeLayer).toContain(defaults);
    // Gli altri usi annullano soltanto il --padding-input delle media query, che stanno fuori dal layer.
    expect(others).toEqual(Array(2).fill('[data-accessible-login]{--padding-input:revert-layer}'));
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
