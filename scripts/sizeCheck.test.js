// @vitest-environment node
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Esegue davvero la build della libreria e il bundle della host app di fixture: ogni run dura qualche secondo.
const SCRIPT = fileURLToPath(new URL('./sizeCheck.js', import.meta.url));
const RUN_TIMEOUT = 60_000;
// Lo script builda dentro il repo, così le dipendenze della libreria si risolvono dal node_modules della root.
const CACHE = fileURLToPath(new URL('../node_modules/.cache', import.meta.url));
const buildDirs = () => (existsSync(CACHE) ? readdirSync(CACHE).filter((name) => name.startsWith('size-check-')) : []);

// Budget così larghi o così stretti che nessuna misura reale li tocca.
const HUGE = 100_000_000;
const TINY = 1;

let dir;

const run = ({ budget, args = [] } = {}) => {
  const extra = [];
  if (budget !== undefined) {
    const budgetPath = join(dir, 'budget.json');
    writeFileSync(budgetPath, typeof budget === 'string' ? budget : JSON.stringify(budget));
    extra.push('--budget', budgetPath);
  }
  const result = spawnSync(process.execPath, [SCRIPT, ...extra, ...args], { encoding: 'utf8' });
  return { status: result.status, output: result.stdout + result.stderr };
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'size-check-'));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('size check CLI', () => {
  it('passes under budget, printing measured size, budget and difference', () => {
    const { status, output } = run({ budget: { initialChunk: HUGE, css: HUGE } });

    expect(status).toBe(0);
    expect(output).toMatch(/Initial chunk: [\d,]+ B \(budget 100,000,000 B, difference -[\d,]+ B\)/);
    expect(output).toMatch(/CSS: [\d,]+ B \(budget 100,000,000 B, difference -[\d,]+ B\)/);
    expect(output).toContain('Size check passed');
  }, RUN_TIMEOUT);

  // readme-metrics legge le misure da qui invece che dal testo stampato (#494).
  it('writes the measured sizes in bytes to --report, over budget too', () => {
    const report = join(dir, 'size.json');
    const { status, output } = run({ budget: { initialChunk: TINY, css: HUGE }, args: ['--report', report] });
    const printed = (label) => Number(output.match(new RegExp(`${label}: ([\\d,]+) B`))[1].replaceAll(',', ''));

    expect(status).toBe(1);
    expect(JSON.parse(readFileSync(report, 'utf8'))).toEqual({
      initialChunk: printed('Initial chunk'),
      css: printed('CSS'),
      onDemand: printed('On-demand chunks \\(excluded\\)'),
    });
  }, RUN_TIMEOUT);

  it.each([
    ['the initial chunk', { initialChunk: TINY, css: HUGE }, /✗ Initial chunk: [\d,]+ B \(budget 1 B, difference \+[\d,]+ B\)/],
    ['the CSS', { initialChunk: HUGE, css: TINY }, /✗ CSS: [\d,]+ B \(budget 1 B, difference \+[\d,]+ B\)/],
  ])('fails when %s is over budget, printing measured size, budget and difference', (_part, budget, line) => {
    const { status, output } = run({ budget });

    expect(status).toBe(1);
    expect(output).toContain('Size check failed');
    expect(output).toMatch(line);
    expect(output).toContain('size-budget.json');
  }, RUN_TIMEOUT);

  it.each([
    ['is not JSON', '{ not json'],
    ['misses a key', JSON.stringify({ initialChunk: HUGE })],
    ['holds a value that is not a positive integer', JSON.stringify({ initialChunk: '180 kB', css: HUGE })],
  ])('rejects a budget that %s', (_case, budget) => {
    const { status, output } = run({ budget });

    expect(status).toBe(2);
    expect(output).toContain('Invalid size budget');
  });

  it('fails when the host app cannot be built, leaving no build behind', () => {
    const before = buildDirs();
    const { status, output } = run({ budget: { initialChunk: HUGE, css: HUGE }, args: ['--fixture', join(dir, 'missing.js')] });

    expect(status).toBe(3);
    expect(output).toContain('Size check could not build');
    expect(buildDirs().filter((name) => !before.includes(name))).toEqual([]);
  }, RUN_TIMEOUT);
});

describe('size budget of the repository', () => {
  // Il budget del repo vale per il setup consigliato così com'è: è la stessa misura dello step di CI.
  // Una sola run per i due test: ognuna builda la libreria da capo.
  let repository;
  beforeAll(() => {
    repository = run();
  }, RUN_TIMEOUT);

  it('keeps the recommended setup within the budget', () => {
    expect(repository.status, repository.output).toBe(0);
  });

  // sileo, motion e ua-parser-js arrivano on demand (ADR 0013): pesano, ma fuori dal chunk iniziale.
  it('counts only the initial chunk, leaving out the on-demand toast chunk', () => {
    const onDemand = Number(repository.output.match(/On-demand chunks \(excluded\): ([\d,]+) B/)[1].replaceAll(',', ''));

    expect(onDemand).toBeGreaterThan(100_000);
  });

  // Un import statico di sileo nell'alert provider o nel layout di default lo riporterebbe nel chunk iniziale.
  it('fails a host app that reaches sileo through a static import', () => {
    const fixture = fileURLToPath(new URL('./fixtures/sizeCheck/staticSileo.js', import.meta.url));
    const { status, output } = run({ args: ['--fixture', fixture] });

    expect(status).toBe(1);
    expect(output).toMatch(/✗ Initial chunk/);
  }, RUN_TIMEOUT);
});
