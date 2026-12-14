import { readFileSync } from 'node:fs';

// Helper dei config contract test sui workflow GitHub Actions. Il workflow si legge come testo:
// niente parser YAML tra le dipendenze solo per i test.
export const readWorkflowSteps = (name) => {
  const path = `.github/workflows/${name}`;
  const workflow = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

  // Gli step in ordine: da ogni riga `- name:` del job fino alla successiva. Le righe di commento
  // (che descrivono lo step seguente ma cadono in coda al blocco precedente) si tolgono prima.
  const steps = workflow
    .replace(/^\s*#.*\n/gm, '')
    .split(/^ {6}- name: /m)
    .slice(1);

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

  return { workflow, steps, stepIndex, step, namedIndex, named };
};
