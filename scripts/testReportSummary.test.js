// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('./testReportSummary.js', import.meta.url));

// Report JUnit nel formato del reporter junit di vitest: un test passato, uno saltato, uno todo
// (anch'esso <skipped/>) e uno fallito, in due file.
const JUNIT = `<?xml version="1.0" encoding="UTF-8" ?>
<testsuites name="vitest tests" tests="5" failures="1" errors="0" time="0.01">
    <testsuite name="src/a.test.js" tests="3" failures="0" errors="0" skipped="2" time="0.01">
        <testcase classname="src/a.test.js" name="suite &gt; passes" time="0.001">
        </testcase>
        <testcase classname="src/a.test.js" name="skipped one" time="0">
            <skipped/>
        </testcase>
        <testcase classname="src/a.test.js" name="todo one" time="0">
            <skipped/>
        </testcase>
    </testsuite>
    <testsuite name="src/b.test.js" tests="2" failures="1" errors="0" skipped="0" time="0.01">
        <testcase classname="src/b.test.js" name="passes too" time="0.001">
        </testcase>
        <testcase classname="src/b.test.js" name="login &gt; shows &lt;b&gt; &amp; &quot;alerts&quot;" time="0.004">
            <failure message="expected 1 to be 2" type="AssertionError">
AssertionError: expected 1 to be 2
            </failure>
        </testcase>
    </testsuite>
</testsuites>
`;

const metric = (total, covered) => ({ total, covered, skipped: 0, pct: Math.round((covered / total) * 10000) / 100 });

// Coverage summary nel formato json-summary di istanbul (coverage/coverage-summary.json).
const COVERAGE = {
  total: {
    lines: metric(200, 200),
    statements: metric(210, 210),
    functions: metric(50, 49),
    branches: metric(80, 78),
    branchesTrue: { total: 0, covered: 0, skipped: 0, pct: 100 },
  },
  'src/a.js': { lines: metric(10, 10) },
};

let dir;
let junitPath;
let coveragePath;

const summary = ({ junit = JUNIT, coverage = COVERAGE } = {}) => {
  if (junit !== null) writeFileSync(junitPath, junit);
  if (coverage !== null) writeFileSync(coveragePath, typeof coverage === 'string' ? coverage : JSON.stringify(coverage));
  const result = spawnSync('node', [SCRIPT, '--junit', junitPath, '--coverage', coveragePath], { encoding: 'utf8' });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
};

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'test-report-summary-'));
  junitPath = join(dir, 'junit.xml');
  coveragePath = join(dir, 'coverage-summary.json');
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('test report summary CLI', () => {
  it('prints a Markdown table with passed, failed and skipped tests and the coverage', () => {
    const { status, stdout } = summary();

    expect(status).toBe(0);
    expect(stdout).toContain('| Tests passed | 2 |');
    expect(stdout).toContain('| Tests failed | 1 |');
    expect(stdout).toContain('| Tests skipped | 2 |');
    expect(stdout).toContain('| Lines | 100% (200/200) |');
    expect(stdout).toContain('| Branches | 97.5% (78/80) |');
    expect(stdout).toContain('| Functions | 98% (49/50) |');
    expect(stdout).toContain('| Statements | 100% (210/210) |');
  });

  it('lists the failing tests with their file and full name', () => {
    const { stdout } = summary();

    expect(stdout).toContain('### Failing tests');
    expect(stdout).toContain('- `src/b.test.js › login > shows <b> & "alerts"`');
    expect(stdout).not.toContain('passes too`');
  });

  it('counts an <error> as a failure and a self-closing testcase as passed', () => {
    const junit = `<testsuites>
      <testcase classname="src/c.test.js" name="loads" time="0"/>
      <testcase classname="src/c.test.js" name="crashes \`here\`" time="0"><error message="boom"/></testcase>
    </testsuites>`;

    const { stdout } = summary({ junit });

    expect(stdout).toContain('| Tests passed | 1 |');
    expect(stdout).toContain('| Tests failed | 1 |');
    expect(stdout).toContain("- `src/c.test.js › crashes 'here'`");
  });

  it('leaves out the failing tests section when every test passes', () => {
    const { stdout } = summary({ junit: '<testsuites><testcase classname="a" name="ok"></testcase></testsuites>' });

    expect(stdout).toContain('| Tests failed | 0 |');
    expect(stdout).not.toContain('Failing tests');
  });

  it('reports a missing JUnit report without crashing and still prints the coverage', () => {
    const { status, stdout } = summary({ junit: null });

    expect(status).toBe(0);
    expect(stdout).toContain('| Tests passed | not available |');
    expect(stdout).toContain(`JUnit report not found: \`${junitPath}\``);
    expect(stdout).toContain('| Lines | 100% (200/200) |');
  });

  it('reports a missing coverage summary without crashing and still prints the tests', () => {
    const { status, stdout } = summary({ coverage: null });

    expect(status).toBe(0);
    expect(stdout).toContain('| Lines | not available |');
    expect(stdout).toContain(`Coverage summary not found: \`${coveragePath}\``);
    expect(stdout).toContain('| Tests passed | 2 |');
  });

  it('reports a coverage summary that is not valid JSON without crashing', () => {
    const { status, stdout } = summary({ coverage: '{"total": ' });

    expect(status).toBe(0);
    expect(stdout).toContain('| Branches | not available |');
    expect(stdout).toContain('Coverage summary is not a valid json-summary');
  });

  it('reports a coverage summary without totals', () => {
    const { stdout } = summary({ coverage: { 'src/a.js': {} } });

    expect(stdout).toContain('| Statements | not available |');
    expect(stdout).toContain('Coverage summary is not a valid json-summary');
  });

  it('reads reports/junit.xml and coverage/coverage-summary.json by default', () => {
    const result = spawnSync('node', [SCRIPT], { cwd: dir, encoding: 'utf8' });

    expect(result.status).toBe(0);
    expect(result.stdout).toContain('JUnit report not found: `reports/junit.xml`');
    expect(result.stdout).toContain('Coverage summary not found: `coverage/coverage-summary.json`');
  });
});
