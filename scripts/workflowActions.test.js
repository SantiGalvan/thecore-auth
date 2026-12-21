// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readWorkflowSteps } from './workflowSteps.js';

// Config contract test su tutti i workflow GitHub Actions: checkout e setup-node restano almeno alla
// major 7 (#340) e il runtime è Node 26, come nel devcontainer (#399, #447). Si leggono tutti i file della
// cartella, così anche un workflow nuovo è coperto.
// Major di Node del toolchain (ADR 0015): alla revisione di ottobre si cambia solo qui.
const NODE_MAJOR = '26';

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

  // Sviluppo, CI e publish girano sulla stessa Node 26, l'Active LTS (#447, ADR 0015): un workflow
  // rimasto su un'altra versione farebbe passare una migrazione parziale del runtime. Si legge il
  // valore, non il formato: `26`, `"26"`, `'26'` e `26.x` sono tutti Node 26.
  it('runs setup-node on Node 26', () => {
    const setups = workflow.match(/uses: actions\/setup-node@/g) ?? [];
    const versions = [...workflow.matchAll(/^[ \t]*node-version:[ \t]*['"]?([^'"\s#]+)/gm)].map(([, v]) => v);

    // Uno step setup-node senza node-version, o un node-version fuori posto, cambia il conteggio.
    expect(setups).not.toHaveLength(0);
    expect(versions).toHaveLength(setups.length);
    for (const version of versions) expect(version).toMatch(new RegExp(`^${NODE_MAJOR}(?:\\.|$)`));
  });
});

describe('devcontainer', () => {
  const devcontainer = readFileSync(new URL('../.devcontainer/devcontainer.json', import.meta.url), 'utf8');

  // Il devcontainer usa l'immagine javascript-node di Node 26 con la major dell'immagine fissata
  // (`<major>-26` o `<major>-26-<debian>`), la stessa major della CI (#447, ADR 0015): un tag senza
  // major dell'immagine cambierebbe base o tool installati a ogni nuova release dell'immagine.
  it('uses a Node 26 javascript-node image with the image major pinned', () => {
    const images = [...devcontainer.matchAll(/^\s*"image":\s*"([^"]+)"/gm)].map(([, image]) => image);

    expect(images).toEqual([
      expect.stringMatching(new RegExp(`^mcr\\.microsoft\\.com/devcontainers/javascript-node:\\d+-${NODE_MAJOR}(?:-[a-z]+)?$`)),
    ]);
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
