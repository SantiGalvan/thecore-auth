// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { actionMajors, readWorkflowSteps, unpinnedUses } from './workflowSteps.js';

// Config contract test su tutti i workflow GitHub Actions: checkout e setup-node restano almeno alla
// major 7 (#340), ogni action è fissata a un commit SHA (#478) e il runtime è Node 26, come nel
// devcontainer (#399, #447). Si leggono tutti i file della cartella, così anche un workflow nuovo è coperto.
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

  it('pins every action to a full commit SHA with its version in a comment', () => {
    expect(unpinnedUses(workflow)).toEqual([]);
  });

  it.each(['actions/checkout', 'actions/setup-node'])('uses %s at major 7 or later', (action) => {
    const majors = actionMajors(workflow, action);
    // Ogni workflow fa checkout e setup di Node: un `uses:` mancante fa fallire il test.
    expect(majors).not.toHaveLength(0);
    for (const major of majors) expect(major).toBeGreaterThanOrEqual(7);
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
  const majors = workflows.flatMap((name) => actionMajors(readWorkflowSteps(name).workflow, 'actions/upload-artifact'));

  it('is used by the workflows that keep run artifacts, at major 7 or later', () => {
    // Senza nessun uso il ciclo sotto passerebbe a vuoto.
    expect(majors).not.toHaveLength(0);
    for (const major of majors) expect(major).toBeGreaterThanOrEqual(7);
  });
});

describe('the commit SHA rule', () => {
  const SHA = '3d3c42e5aac5ba805825da76410c181273ba90b1';

  it.each([
    `        uses: actions/checkout@${SHA} # v7.0.1`,
    `      - uses: github/codeql-action/init@${SHA} # v7.0.1`,
    '        # uses: actions/checkout@v7',
  ])('accepts "%s"', (line) => {
    expect(unpinnedUses(`steps:\n${line}\n`)).toEqual([]);
  });

  it.each([
    ['a tag', 'uses: actions/checkout@v7'],
    ['a tag with a version comment', 'uses: actions/checkout@v7.0.1 # v7.0.1'],
    ['a branch', 'uses: actions/checkout@main # v7.0.1'],
    ['a short SHA', `uses: actions/checkout@${SHA.slice(0, 7)} # v7.0.1`],
    ['a missing version comment', `uses: actions/checkout@${SHA}`],
    ['a comment with the major only', `uses: actions/checkout@${SHA} # v7`],
    ['no ref at all', 'uses: actions/checkout'],
    ['a tag in a list item', '- uses: actions/checkout@v7'],
    ['a tag in a flow mapping', '- { name: Checkout, uses: actions/checkout@v7 }'],
    ['a tag in a flow sequence', 'steps: [uses: actions/checkout@v7]'],
    ['a tag behind a YAML anchor', '- &checkout uses: actions/checkout@v7'],
    ['a tag behind a quoted key', '"uses": actions/checkout@v7'],
  ])('refuses %s', (_, line) => {
    expect(unpinnedUses(`steps:\n      ${line}\n`)).toEqual([line]);
  });
});
