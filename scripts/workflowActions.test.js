// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Config contract test su tutti i workflow GitHub Actions: checkout e setup-node restano almeno alla
// major 7 (#340). Si leggono tutti i file della cartella, così anche un workflow nuovo è coperto.
const folder = new URL('../.github/workflows/', import.meta.url);
const workflows = readdirSync(folder).filter((name) => /\.ya?ml$/.test(name));

describe.each(workflows)('workflow %s', (name) => {
  const workflow = readFileSync(new URL(name, folder), 'utf8');

  it.each(['actions/checkout', 'actions/setup-node'])('uses %s at major 7 or later', (action) => {
    const versions = [...workflow.matchAll(new RegExp(`uses: ${action}@v(\\d+)`, 'g'))];
    // Ogni workflow fa checkout e setup di Node: un `uses:` mancante o senza tag vN fa fallire il test.
    expect(versions).not.toHaveLength(0);
    expect(workflow.match(new RegExp(`uses: ${action}@`, 'g'))).toHaveLength(versions.length);
    for (const [, major] of versions) expect(Number(major)).toBeGreaterThanOrEqual(7);
  });
});
