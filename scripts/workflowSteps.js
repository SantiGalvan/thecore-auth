import { readFileSync } from 'node:fs';

// Helper dei config contract test sui workflow GitHub Actions. Il workflow si legge come testo:
// niente parser YAML tra le dipendenze solo per i test.
export const readWorkflowSteps = (name) => {
  const path = `.github/workflows/${name}`;
  const workflow = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

  // Gli step in ordine: da ogni riga `- name:` del job fino alla successiva. Le righe di commento
  // (che descrivono lo step seguente ma cadono in coda al blocco precedente) si tolgono prima.
  // Uno step finisce anche dove finisce il suo job (riga con al più quattro spazi).
  const code = workflow.replace(/^\s*#.*\n/gm, '');
  const steps = code
    .split(/^ {6}- name: /m)
    .slice(1)
    .map((s) => s.replace(/\n {0,4}\S[\s\S]*$/, '\n'));

  // Il testo di ogni job, senza commenti, per nome: `{ build: '…', stage: '…' }`.
  const [, ...jobParts] = (code.split(/^jobs:\n/m)[1] ?? '').split(/^ {2}([\w-]+):\n/m);
  const jobs = Object.fromEntries(jobParts.flatMap((part, i) => (i % 2 ? [] : [[part, jobParts[i + 1]]])));

  // Indice del primo step il cui `run` (anche multilinea) contiene `command`; uno step assente fa
  // fallire il test.
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stepIndex = (command) => {
    const index = steps.findIndex((s) => new RegExp(`run:[\\s\\S]*${escape(command)}`).test(s));
    if (index === -1) throw new Error(`no step running "${command}" in ${path}`);
    return index;
  };
  const step = (command) => steps[stepIndex(command)];

  // Indice dello step con il `name:` dato, per gli step senza `run` (es. `uses:` di un'action).
  const namedIndex = (name) => {
    const index = steps.findIndex((s) => s.split('\n', 1)[0].trim() === name);
    if (index === -1) throw new Error(`no step named "${name}" in ${path}`);
    return index;
  };
  const named = (name) => steps[namedIndex(name)];

  return { workflow, steps, jobs, stepIndex, step, namedIndex, named };
};

// Le righe `uses:` di un workflow che non fissano l'action a un commit SHA completo seguito dalla
// versione completa in un commento (`owner/repo@<40 hex> # vX.Y.Z`): un tag o un branch si possono
// spostare su altro codice (ADR 0007, decisione 8). Ogni riga non di commento
// con `uses:` deve avere la forma canonica: anche chiavi tra virgolette e forme flow sono rifiutate.
export const unpinnedUses = (workflow) =>
  workflow
    .split('\n')
    .filter((line) => !/^\s*#/.test(line) && /\buses["']?\s*:/.test(line))
    .filter((line) => !/^\s*(?:- )?uses: [\w.-]+(?:\/[\w.-]+)+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/.test(line))
    .map((line) => line.trim());

// Le major di ogni uso di `action`, lette dal commento di versione accanto al commit SHA; NaN se il
// commento manca.
export const actionMajors = (workflow, action) =>
  [...workflow.matchAll(new RegExp(`uses: ${action}@(.*)$`, 'gm'))].map(([, ref]) => Number(ref.match(/ # v(\d+)\./)?.[1]));
