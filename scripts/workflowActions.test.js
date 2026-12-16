// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readWorkflowSteps } from './workflowSteps.js';

// Config contract test su tutti i workflow GitHub Actions: checkout e setup-node restano almeno alla
// major 7 (#340) e il runtime è Node 24, come nel devcontainer (#399). Si leggono tutti i file della
// cartella, così anche un workflow nuovo è coperto.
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

  // Sviluppo, CI e publish girano sulla stessa Node 24 (#399): un workflow rimasto su un'altra
  // versione farebbe passare una migrazione parziale del runtime. Si legge il valore, non il formato:
  // `24`, `"24"`, `'24'` e `24.x` sono tutti Node 24.
  it('runs setup-node on Node 24', () => {
    const setups = workflow.match(/uses: actions\/setup-node@/g) ?? [];
    const versions = [...workflow.matchAll(/^[ \t]*node-version:[ \t]*['"]?([^'"\s#]+)/gm)].map(([, v]) => v);

    // Uno step setup-node senza node-version, o un node-version fuori posto, cambia il conteggio.
    expect(setups).not.toHaveLength(0);
    expect(versions).toHaveLength(setups.length);
    for (const version of versions) expect(version).toMatch(/^24(?:\.|$)/);
  });
});

describe('devcontainer', () => {
  const devcontainer = readFileSync(new URL('../.devcontainer/devcontainer.json', import.meta.url), 'utf8');

  // Il devcontainer usa l'immagine javascript-node flottante di Node 24 (`24` o `24-<debian>`), la
  // stessa major della CI (#399).
  it('uses a Node 24 javascript-node image', () => {
    const images = [...devcontainer.matchAll(/^\s*"image":\s*"([^"]+)"/gm)].map(([, image]) => image);

    expect(images).toEqual([expect.stringMatching(/^mcr\.microsoft\.com\/devcontainers\/javascript-node:24(?:-[a-z]+)?$/)]);
  });
});

describe('actions/upload-artifact', () => {
  const uses = workflows.flatMap((name) => [...readWorkflowSteps(name).workflow.matchAll(/uses: actions\/upload-artifact@(\S+)/g)]);

  it('is used by the workflows that keep run artifacts', () => {
    // Senza nessun uso il test sotto passerebbe a vuoto.
    expect(uses).not.toHaveLength(0);
  });

  it('is pinned to a vN tag at major 7 or later', () => {
    // Stessa convenzione di checkout e setup-node (#340): tag di major, aggiornato da Dependabot.
    for (const [, ref] of uses) {
      expect(ref).toMatch(/^v\d+$/);
      expect(Number(ref.slice(1))).toBeGreaterThanOrEqual(7);
    }
  });
});
