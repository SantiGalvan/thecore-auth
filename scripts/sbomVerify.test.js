// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCRIPT_TIMEOUTS } from './scriptTestTimeouts.js';

// Genera l'SBOM runtime con `npm sbom`: sotto il carico della coverage supera i 5 s di default (#365).
vi.setConfig(SCRIPT_TIMEOUTS);

const SCRIPT = fileURLToPath(new URL('./sbomVerify.js', import.meta.url));
const RUNTIME_SBOM = fileURLToPath(new URL('./runtimeSbom.js', import.meta.url));

const MANIFEST = { name: 'app', version: '1.2.3', dependencies: { dep: '^1.0.0' } };
const LOCK = {
  name: 'app',
  version: '1.2.3',
  lockfileVersion: 3,
  requires: true,
  packages: { '': MANIFEST, 'node_modules/dep': { version: '1.0.0', license: 'MIT' } },
};

let dir;
let sbomPath;

const sbom = (component = { type: 'library', name: 'app', version: '1.2.3' }, extra = {}) => ({
  bomFormat: 'CycloneDX',
  specVersion: '1.5',
  metadata: { component },
  components: [],
  ...extra,
});

// Scrive l'SBOM e, salvo `sha256: false`, il suo .sha256 nel formato di `sha256sum`.
const writeSha256 = () => {
  const result = spawnSync('sha256sum', [basename(sbomPath)], { cwd: dir, encoding: 'utf8' });
  writeFileSync(`${sbomPath}.sha256`, result.stdout);
};

const writeSbom = (content, { sha256 = true } = {}) => {
  writeFileSync(sbomPath, typeof content === 'string' ? content : JSON.stringify(content));
  if (sha256) writeSha256();
};

const verify = (...args) => {
  const result = spawnSync('node', [SCRIPT, ...(args.length ? args : [sbomPath])], { cwd: dir, encoding: 'utf8' });
  return { status: result.status, stdout: result.stdout, output: result.stdout + result.stderr };
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'sbom-verify-'));
  sbomPath = join(dir, 'app-1.2.3.cdx.json');
  writeFileSync(join(dir, 'package.json'), JSON.stringify(MANIFEST));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('SBOM verify CLI', () => {
  it('passes on a freshly generated runtime SBOM and its .sha256, printing the SBOM path', () => {
    writeFileSync(join(dir, 'package-lock.json'), JSON.stringify(LOCK));
    expect(spawnSync('node', [RUNTIME_SBOM, '--out', sbomPath], { cwd: dir }).status).toBe(0);
    writeSha256();

    const { status, stdout } = verify();

    expect(status).toBe(0);
    expect(stdout).toContain(sbomPath);
  });

  it('passes on a hand-written SBOM naming the package at its version', () => {
    writeSbom(sbom());

    expect(verify().status).toBe(0);
  });

  it('fails when the SBOM is missing', () => {
    const { status, output } = verify();

    expect(status).not.toBe(0);
    expect(output).toContain(`${sbomPath} not found`);
  });

  it('fails when the SBOM is empty', () => {
    writeSbom('');

    const { status, output } = verify();

    expect(status).not.toBe(0);
    expect(output).toContain(`${sbomPath} is empty`);
  });

  it('fails when no SBOM path is given', () => {
    const result = spawnSync('node', [SCRIPT], { cwd: dir, encoding: 'utf8' });

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('missing SBOM path');
  });

  it('fails when the .sha256 is missing', () => {
    writeSbom(sbom(), { sha256: false });

    const { status, output } = verify();

    expect(status).not.toBe(0);
    expect(output).toContain(`${sbomPath}.sha256 not found`);
  });

  it('fails when the SBOM no longer matches its .sha256', () => {
    writeSbom(sbom());
    writeFileSync(sbomPath, JSON.stringify(sbom({ type: 'library', name: 'app', version: '9.9.9' })));

    const { status, output } = verify();

    expect(status).not.toBe(0);
    expect(output).toContain('checksum mismatch');
  });

  it('fails when the .sha256 is empty', () => {
    writeSbom(sbom());
    writeFileSync(`${sbomPath}.sha256`, '');

    const { status, output } = verify();

    expect(status).not.toBe(0);
    expect(output).toContain('checksum mismatch');
  });

  it('fails when the SBOM is not JSON', () => {
    writeSbom('not json');

    const { status, output } = verify();

    expect(status).not.toBe(0);
    expect(output).toContain('is not valid JSON');
  });

  it('fails when bomFormat is not CycloneDX', () => {
    writeSbom(sbom(undefined, { bomFormat: 'SPDX' }));

    const { status, output } = verify();

    expect(status).not.toBe(0);
    expect(output).toContain('bomFormat is "SPDX", expected "CycloneDX"');
  });

  it('fails when metadata.component names another package', () => {
    writeSbom(sbom({ type: 'library', name: 'other-app', version: '1.2.3' }));

    const { status, output } = verify();

    expect(status).not.toBe(0);
    expect(output).toContain('metadata.component.name is "other-app", expected "app"');
  });

  it('fails when the SBOM has no metadata.component', () => {
    writeSbom({ bomFormat: 'CycloneDX', specVersion: '1.5', components: [] });

    const { status, output } = verify();

    expect(status).not.toBe(0);
    expect(output).toContain('metadata.component.name is undefined, expected "app"');
  });

  it('fails when metadata.component is at another version than package.json', () => {
    writeSbom(sbom({ type: 'library', name: 'app', version: '1.2.2' }));

    const { status, output } = verify();

    expect(status).not.toBe(0);
    expect(output).toContain('metadata.component.version is "1.2.2", expected "1.2.3"');
  });
});
