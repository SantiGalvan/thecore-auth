// @vitest-environment node
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readWorkflowSteps } from './workflowSteps.js';

// Config contract test su tutti i workflow GitHub Actions: checkout e setup-node restano almeno alla
// major 7 (#340). Si leggono tutti i file della cartella, così anche un workflow nuovo è coperto.
const workflows = readdirSync(new URL('../.github/workflows/', import.meta.url)).filter((name) =>
  /\.ya?ml$/.test(name),
);

it('finds the workflow files', () => {
  // Una cartella vuota o spostata non registrerebbe nessun test sotto e il file risulterebbe verde.
  expect(workflows).not.toHaveLength(0);
});

describe.each(workflows)('workflow %s', (name) => {
  const { workflow } = readWorkflowSteps(name);

  it.each(['actions/checkout', 'actions/setup-node'])('uses %s at major 7 or later', (action) => {
    const versions = [...workflow.matchAll(new RegExp(`uses: ${action}@v(\\d+)`, 'g'))];
    // Ogni workflow fa checkout e setup di Node: un `uses:` mancante o senza tag vN fa fallire il test.
    expect(versions).not.toHaveLength(0);
    expect(workflow.match(new RegExp(`uses: ${action}@`, 'g'))).toHaveLength(versions.length);
    for (const [, major] of versions) expect(Number(major)).toBeGreaterThanOrEqual(7);
  });
});
