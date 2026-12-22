// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./licenceCheck.js', import.meta.url));

const FUTURE = '2999-12-31';
const PAST = '2000-01-01';

let dir;

// Forme di licenza che un SBOM CycloneDX può contenere.
const id = (spdx) => [{ license: { id: spdx } }];
const named = (name) => [{ license: { name } }];
const expression = (expr) => [{ expression: expr }];

const component = (name, licenses, version = '1.0.0') => ({
  type: 'library',
  name,
  version,
  ...(licenses && { licenses }),
});

const POLICY = {
  allowed: ['MIT', 'ISC', 'Apache-2.0'],
  never_excepted: ['GPL-*', 'AGPL-*', 'SSPL-*', 'BUSL-*'],
  exceptions: [],
};

const run = ({ components, policy = POLICY, args, report }) => {
  const sbomPath = join(dir, 'sbom.json');
  const policyPath = join(dir, 'policy.json');
  writeFileSync(
    sbomPath,
    JSON.stringify({
      bomFormat: 'CycloneDX',
      specVersion: '1.5',
      metadata: { component: { type: 'library', name: 'root-app', version: '0.0.1' } },
      components,
    }),
  );
  writeFileSync(policyPath, typeof policy === 'string' ? policy : JSON.stringify(policy));
  const reportArgs = report ? ['--report', report] : [];
  const result = spawnSync('node', [SCRIPT, ...(args ?? ['--sbom', sbomPath, '--policy', policyPath]), ...reportArgs], {
    encoding: 'utf8',
  });
  return { status: result.status, output: result.stdout + result.stderr };
};

// Come `run`, ma con --report: aggiunge il testo del report e il suo contenuto, se è stato scritto.
const runWithReport = (options) => {
  const path = join(dir, 'report.json');
  const result = run({ ...options, report: path });
  const text = existsSync(path) ? readFileSync(path, 'utf8') : undefined;
  return { ...result, text, report: text && JSON.parse(text) };
};

const withException = (exception) => ({
  ...POLICY,
  exceptions: [{ note: 'reviewed by the maintainer', expires: FUTURE, ...exception }],
});

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'licence-check-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('licence check CLI', () => {
  it('passes when every runtime dependency has an allowed licence', () => {
    const { status, output } = run({
      components: [component('left-pad', id('MIT')), component('right-pad', id('ISC'))],
    });

    expect(status).toBe(0);
    expect(output).toContain('2 runtime dependencies');
  });

  it('fails on a licence outside the allowlist, naming package, version, licence and reason', () => {
    const { status, output } = run({
      components: [component('left-pad', id('MIT')), component('odd-pkg', id('WTFPL'), '2.3.4')],
    });

    expect(status).toBe(1);
    expect(output).toContain('odd-pkg@2.3.4');
    expect(output).toContain('WTFPL');
    expect(output).toContain('not in the allowlist');
    expect(output).not.toContain('left-pad');
  });

  it('fails on a licence given only as a free-text name, which is not an SPDX id', () => {
    const { status, output } = run({ components: [component('custom-pkg', named('Custom licence'))] });

    expect(status).toBe(1);
    expect(output).toContain('custom-pkg@1.0.0');
    expect(output).toContain('Custom licence');
  });

  it('matches allowed ids regardless of case, as SPDX does', () => {
    const { status } = run({ components: [component('left-pad', id('mit'))] });

    expect(status).toBe(0);
  });

  it('fails, reporting every package, when a licence entry is empty', () => {
    const { status, output } = run({
      components: [component('empty-pkg', [{ license: {} }]), component('odd-pkg', id('WTFPL'))],
    });

    expect(status).toBe(1);
    expect(output).toContain('empty-pkg@1.0.0 — licence: (none) — no licence declared');
    expect(output).toContain('odd-pkg@1.0.0');
  });

  it('fails on a package without a declared licence', () => {
    const { status, output } = run({ components: [component('bare-pkg', undefined, '0.1.0')] });

    expect(status).toBe(1);
    expect(output).toContain('bare-pkg@0.1.0');
    expect(output).toContain('no licence declared');
  });

  describe('SPDX expressions', () => {
    it.each([
      ['OR with one allowed alternative', 'WTFPL OR MIT'],
      ['AND with every term allowed', 'MIT AND ISC'],
      ['parentheses', '(WTFPL OR MIT) AND (ISC OR GPL-3.0-only)'],
      ['WITH judged on its base licence', 'Apache-2.0 WITH LLVM-exception'],
      ['lower-case operators', 'wtfpl or MIT'],
    ])('passes with %s: %s', (_, expr) => {
      const { status } = run({ components: [component('dual-pkg', expression(expr))] });

      expect(status).toBe(0);
    });

    it.each([
      ['OR with no allowed alternative', 'WTFPL OR Zlib'],
      ['AND with one term outside the allowlist', 'MIT AND WTFPL'],
      ['parentheses', '(WTFPL OR Zlib) AND MIT'],
      ['WITH on a base licence outside the allowlist', 'GPL-2.0-only WITH Classpath-exception-2.0'],
    ])('fails with %s: %s', (_, expr) => {
      const { status, output } = run({ components: [component('dual-pkg', expression(expr))] });

      expect(status).toBe(1);
      expect(output).toContain(`dual-pkg@1.0.0 — licence: ${expr}`);
    });

    it('fails on a malformed expression', () => {
      const { status, output } = run({ components: [component('broken-pkg', expression('(MIT OR'))] });

      expect(status).toBe(1);
      expect(output).toContain('broken-pkg@1.0.0');
      expect(output).toContain('invalid SPDX expression');
    });

    it('requires every entry when a component lists several licences', () => {
      const { status } = run({
        components: [component('multi-pkg', [{ license: { id: 'MIT' } }, { license: { id: 'WTFPL' } }])],
      });

      expect(status).toBe(1);
    });
  });

  describe('never-excepted licences', () => {
    it.each(['GPL-3.0-only', 'AGPL-3.0-or-later', 'SSPL-1.0', 'BUSL-1.1'])('fails on %s with the never-excepted reason', (licence) => {
      const { status, output } = run({ components: [component('copyleft-pkg', id(licence))] });

      expect(status).toBe(1);
      expect(output).toContain(`copyleft-pkg@1.0.0 — licence: ${licence}`);
      expect(output).toContain('never excepted');
    });

    it.each([
      ['a lower-case id', id('gpl-3.0-only')],
      ['the bare family name', named('GPL')],
    ])('recognises the family in %s', (_, licenses) => {
      const { status, output } = run({ components: [component('copyleft-pkg', licenses)] });

      expect(status).toBe(1);
      expect(output).toContain('never excepted');
    });

    it('does not treat LGPL as part of the GPL family', () => {
      const { output } = run({ components: [component('lesser-pkg', id('LGPL-3.0-only'))] });

      expect(output).toContain('not in the allowlist');
      expect(output).not.toContain('never excepted');
    });

    it('fails even when an exception names the package', () => {
      const { status, output } = run({
        components: [component('copyleft-pkg', id('AGPL-3.0-or-later'))],
        policy: withException({ package: 'copyleft-pkg', licence: 'WTFPL' }),
      });

      expect(status).toBe(1);
      expect(output).toContain('never excepted');
    });

    it('lets a dual licence pass through its allowed alternative', () => {
      const { status } = run({ components: [component('dual-pkg', expression('GPL-2.0-or-later OR MIT'))] });

      expect(status).toBe(0);
    });
  });

  describe('exceptions', () => {
    it('passes a package whose licence is covered by a valid exception', () => {
      const { status } = run({
        components: [component('odd-pkg', id('WTFPL'))],
        policy: withException({ package: 'odd-pkg', licence: 'WTFPL' }),
      });

      expect(status).toBe(0);
    });

    it('covers a free-text licence name too', () => {
      const { status } = run({
        components: [component('custom-pkg', named('Custom licence'))],
        policy: withException({ package: 'custom-pkg', licence: 'Custom licence' }),
      });

      expect(status).toBe(0);
    });

    it('covers one term of an expression, leaving the others to the allowlist', () => {
      const { status } = run({
        components: [component('mixed-pkg', expression('MIT AND WTFPL'))],
        policy: withException({ package: 'mixed-pkg', licence: 'WTFPL' }),
      });

      expect(status).toBe(0);
    });

    it('fails when the exception has expired, naming the expiry date', () => {
      const { status, output } = run({
        components: [component('odd-pkg', id('WTFPL'))],
        policy: withException({ package: 'odd-pkg', licence: 'WTFPL', expires: PAST }),
      });

      expect(status).toBe(1);
      expect(output).toContain('odd-pkg@1.0.0 — licence: WTFPL');
      expect(output).toContain(`exception expired on ${PAST}`);
    });

    it('stays valid on its expiry day', () => {
      const today = new Date().toISOString().slice(0, 10);
      const { status } = run({
        components: [component('odd-pkg', id('WTFPL'))],
        policy: withException({ package: 'odd-pkg', licence: 'WTFPL', expires: today }),
      });

      expect(status).toBe(0);
    });

    it('applies only to versions inside its range', () => {
      const policy = withException({ package: 'odd-pkg', version: '^2.0.0', licence: 'WTFPL' });

      expect(run({ components: [component('odd-pkg', id('WTFPL'), '2.5.0')], policy }).status).toBe(0);
      const outside = run({ components: [component('odd-pkg', id('WTFPL'), '3.0.0')], policy });
      expect(outside.status).toBe(1);
      expect(outside.output).toContain('odd-pkg@3.0.0');
    });

    it('does not apply to another package or another licence', () => {
      const policy = withException({ package: 'odd-pkg', licence: 'WTFPL' });

      expect(run({ components: [component('other-pkg', id('WTFPL'))], policy }).status).toBe(1);
      expect(run({ components: [component('odd-pkg', id('Zlib'))], policy }).status).toBe(1);
    });
  });

  describe('invalid policy', () => {
    const exception = { package: 'odd-pkg', licence: 'WTFPL', note: 'reviewed by the maintainer', expires: FUTURE };
    const without = (key) => Object.fromEntries(Object.entries(exception).filter(([k]) => k !== key));

    it.each([
      ['an exception without note', { ...POLICY, exceptions: [without('note')] }, 'note'],
      ['an exception with an empty note', { ...POLICY, exceptions: [{ ...exception, note: '  ' }] }, 'note'],
      ['an exception without expires', { ...POLICY, exceptions: [without('expires')] }, 'expires'],
      ['an exception with a non-ISO expires', { ...POLICY, exceptions: [{ ...exception, expires: '31/12/2999' }] }, 'expires'],
      ['an exception with an impossible date', { ...POLICY, exceptions: [{ ...exception, expires: '2999-02-30' }] }, 'expires'],
      ['an exception with an out-of-range month and day', { ...POLICY, exceptions: [{ ...exception, expires: '2999-13-45' }] }, 'expires'],
      ['an exception without package', { ...POLICY, exceptions: [without('package')] }, 'package'],
      ['an exception without licence', { ...POLICY, exceptions: [without('licence')] }, 'licence'],
      ['an exception with an invalid version range', { ...POLICY, exceptions: [{ ...exception, version: 'not a range' }] }, 'version'],
      ['an exception naming a never-excepted licence', { ...POLICY, exceptions: [{ ...exception, licence: 'GPL-3.0-only' }] }, 'never excepted'],
      ['an exception naming a never-excepted licence in lower case', { ...POLICY, exceptions: [{ ...exception, licence: 'agpl-3.0-only' }] }, 'never excepted'],
      ['an exception naming a bare never-excepted family', { ...POLICY, exceptions: [{ ...exception, licence: 'GPL' }] }, 'never excepted'],
      ['an allowed licence that is never excepted', { ...POLICY, allowed: ['MIT', 'AGPL-3.0-only'] }, 'never excepted'],
      ['a missing allowed list', { never_excepted: [], exceptions: [] }, 'allowed'],
      ['a missing never_excepted list', { allowed: ['MIT'], exceptions: [] }, 'never_excepted'],
      ['a missing exceptions list', { allowed: ['MIT'], never_excepted: [] }, 'exceptions'],
      ['a file that is not JSON', '{ not json', 'policy'],
    ])('exits 2 on %s, saying what is wrong', (_, policy, detail) => {
      const { status, output } = run({ components: [component('left-pad', id('MIT'))], policy });

      expect(status).toBe(2);
      expect(output).toContain('Invalid licence policy');
      expect(output).toContain(detail);
    });

    it('exits 2 when the policy file does not exist', () => {
      const { status, output } = run({
        components: [component('left-pad', id('MIT'))],
        args: ['--sbom', join(dir, 'sbom.json'), '--policy', join(dir, 'missing.json')],
      });

      expect(status).toBe(2);
      expect(output).toContain('Invalid licence policy');
      expect(output).toContain('missing.json');
    });
  });

  it('exits 3 when the SBOM cannot be read', () => {
    const { status, output } = run({
      components: [],
      args: ['--sbom', join(dir, 'missing-sbom.json'), '--policy', join(dir, 'policy.json')],
    });

    expect(status).toBe(3);
    expect(output).toContain('Invalid SBOM');
    expect(output).toContain('missing-sbom.json');
  });

  it('exits 3 when the SBOM has no components list', () => {
    const { status, output } = run({ components: undefined });

    expect(status).toBe(3);
    expect(output).toContain('Invalid SBOM');
    expect(output).toContain('components');
  });

  describe('--dir (#482)', () => {
    it('judges the runtime dependencies of that directory instead of those of the repository', () => {
      const target = join(dir, 'fresh');
      const bin = join(dir, 'bin');
      mkdirSync(target);
      mkdirSync(bin);
      // `npm sbom` finto: risponde con il file della directory da cui è lanciato.
      writeFileSync(join(bin, 'npm'), '#!/bin/sh\ncat "$1.json"\n');
      chmodSync(join(bin, 'npm'), 0o755);
      const manifest = { name: 'root-app', version: '0.0.1', dependencies: { 'fresh-lib': '^2.0.0' } };
      const packages = { '': manifest, 'node_modules/fresh-lib': { version: '2.0.0' } };
      const metadata = { component: { 'bom-ref': 'root-app@0.0.1' } };
      writeFileSync(join(target, 'package.json'), JSON.stringify(manifest));
      writeFileSync(join(target, 'package-lock.json'), JSON.stringify({ packages }));
      writeFileSync(
        join(target, 'sbom.json'),
        JSON.stringify({ metadata, components: [component('fresh-lib', id('AGPL-3.0-only'), '2.0.0')] }),
      );

      const result = spawnSync(process.execPath, [SCRIPT, '--dir', target], {
        encoding: 'utf8',
        env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
      });

      expect(result.status).toBe(1);
      expect(result.stderr).toContain('fresh-lib@2.0.0');
    });

    it('exits 3 when the directory does not exist', () => {
      const { status, output } = run({ components: [], args: ['--dir', join(dir, 'missing')] });

      expect(status).toBe(3);
      expect(output).toContain('Invalid SBOM');
    });
  });

  describe('JSON report (#479)', () => {
    it('lists every runtime dependency with version, licence, verdict and reason', () => {
      const { status, report } = runWithReport({
        components: [
          component('left-pad', id('MIT'), '1.3.0'),
          component('dual-pkg', expression('GPL-2.0-or-later OR MIT')),
          component('odd-pkg', id('WTFPL')),
          component('bad-pkg', expression('MIT AND Zlib')),
          component('bare-pkg', undefined),
        ],
        policy: withException({ package: 'odd-pkg', licence: 'WTFPL' }),
      });

      expect(status).toBe(1);
      expect(report).toEqual({
        result: 'failed',
        runtimeDependencies: 5,
        packages: [
          { package: 'left-pad', version: '1.3.0', licence: 'MIT', verdict: 'compliant', reason: 'MIT: in the allowlist' },
          {
            package: 'dual-pkg',
            version: '1.0.0',
            licence: 'GPL-2.0-or-later OR MIT',
            verdict: 'compliant',
            reason: 'MIT: in the allowlist',
          },
          {
            package: 'odd-pkg',
            version: '1.0.0',
            licence: 'WTFPL',
            verdict: 'compliant',
            reason: `WTFPL: exception valid until ${FUTURE} (reviewed by the maintainer)`,
          },
          {
            package: 'bad-pkg',
            version: '1.0.0',
            licence: 'MIT AND Zlib',
            verdict: 'violation',
            reason: 'Zlib: not in the allowlist',
          },
          { package: 'bare-pkg', version: '1.0.0', licence: null, verdict: 'violation', reason: 'no licence declared' },
        ],
      });
    });

    it('is written when the check passes', () => {
      const { status, report } = runWithReport({ components: [component('left-pad', id('MIT'))] });

      expect(status).toBe(0);
      expect(report.result).toBe('passed');
      expect(report.packages).toHaveLength(1);
    });

    it('leaves text output and exit code as without the option, and holds no path', () => {
      const options = { components: [component('left-pad', id('MIT')), component('odd-pkg', id('WTFPL'))] };
      const plain = run(options);
      const { status, output, text } = runWithReport(options);

      expect({ status, output }).toEqual(plain);
      expect(text).not.toContain(dir);
    });

    it.each([
      ['policy', { policy: '{ not json' }, 2],
      ['SBOM', { components: undefined }, 3],
    ])('is not written when the %s cannot be read', (_label, broken, code) => {
      const { status, text } = runWithReport({ components: [component('left-pad', id('MIT'))], ...broken });

      expect(status).toBe(code);
      expect(text).toBeUndefined();
    });

    it('exits 4, not as a violation, when the report cannot be written', () => {
      const { status, output } = run({
        components: [component('left-pad', id('MIT'))],
        report: join(dir, 'missing', 'report.json'),
      });

      expect(status).toBe(4);
      expect(output).toContain('Cannot write the report');
    });
  });
});
