#!/usr/bin/env node
// Genera lo scheletro di una voce di changelog (AGENTS.md §2.9): i file EN + IT e la riga di indice
// in CHANGELOG.md. --issue e --odoo si possono ripetere.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

// Il template sta nel doc delle convenzioni del changelog, così c'è un'unica fonte di verità.
const TEMPLATE_DOC = new URL('../docs/agents/changelog.md', import.meta.url);
const USAGE = 'Usage: npm run changelog -- "<Title>" [--issue N] [--odoo N]';
const ODOO_TASK_URL = 'https://odoo.labs.bancolini.com/odoo/project.task/';

const readTemplate = () => {
  const doc = readFileSync(TEMPLATE_DOC, 'utf8');
  const match = doc.match(/## Template\s+```markdown\n([\s\S]*?)\n```/);
  if (!match) throw new Error(`no template block found in ${TEMPLATE_DOC.pathname}`);
  return `${match[1]}\n`;
};

const replaceSection = (text, heading, body) =>
  text.replace(new RegExp(`(## ${heading}\\n)[\\s\\S]*?(?=\\n## |$)`), (_, head) => `${head}${body}\n`);

// Una funzione di sostituzione lascia `$&`, `$1`… letterali nel titolo.
const setTitle = (text, title) => text.replace(/^# .*$/m, () => `# ${title}`);

const pad = (n) => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Inserisce `line` dopo l'ultima riga non vuota della sezione `## <version>`. Se la sezione manca viene
// creata sopra il primo heading di versione (dal più recente), o in fondo se non ce n'è ancora nessuno.
const addIndexLine = (changelog, version, line) => {
  const lines = changelog.split('\n');
  const heading = lines.indexOf(`## ${version}`);
  if (heading === -1) {
    const newest = lines.findIndex((l) => l.startsWith('## '));
    if (newest === -1) return `${changelog.trimEnd()}\n\n## ${version}\n\n${line}\n`;
    lines.splice(newest, 0, `## ${version}`, '', line, '');
    return lines.join('\n');
  }
  let end = lines.findIndex((l, i) => i > heading && l.startsWith('## '));
  if (end === -1) end = lines.length;
  while (lines[end - 1].trim() === '') end--;
  lines.splice(end, 0, line);
  return lines.join('\n');
};

// Le righe di tracking non dipendono dalla lingua, quindi EN e IT le condividono; senza id resta il placeholder.
const trackingBody = (repositoryUrl, issues, odooTasks) => {
  const links = (ids, base) => ids.map((id) => `[#${id}](${base}${id})`).join(', ');
  const lines = [];
  if (issues.length > 0) {
    if (!repositoryUrl) throw new Error('--issue needs repository.url in package.json to build the link');
    const repo = repositoryUrl.replace(/^git\+/, '').replace(/\.git$/, '');
    lines.push(`- GitHub Issue: ${links(issues, `${repo}/issues/`)}`);
  }
  if (odooTasks.length > 0) lines.push(`- Odoo: ${links(odooTasks, ODOO_TASK_URL)}`);
  return lines.join('\n');
};

const main = () => {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      issue: { type: 'string', multiple: true, default: [] },
      odoo: { type: 'string', multiple: true, default: [] },
    },
  });
  const [title] = positionals;
  if (!title) throw new Error(`missing title\n${USAGE}`);

  const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
  // I path sono relativi alla root del repository, da qualunque cartella venga lanciato il comando.
  const root = git('rev-parse', '--show-toplevel');
  const atRoot = (path) => join(root, path);

  const { version, repository } = JSON.parse(readFileSync(atRoot('package.json'), 'utf8'));
  const branch = git('branch', '--show-current');
  if (!branch) throw new Error('no current branch (detached HEAD): check out the feature branch first');
  const branchSlug = branch.replaceAll('/', '-');
  const filename = `${today()}-${version}-${branchSlug}.md`;
  const enPath = `docs/en/changelog/${filename}`;
  const itPath = `docs/it/changelog/${filename}`;

  // Tutti i controlli girano prima della prima scrittura, così un rifiuto lascia il repo intatto.
  const existing = [enPath, itPath].filter((path) => existsSync(atRoot(path)));
  if (existing.length > 0) throw new Error(`entry already exists: ${existing.join(', ')}`);

  let skeleton = replaceSection(
    readTemplate(),
    'Branch & Version',
    `- **Branch:** \`${branch}\`\n- **Version:** \`${version}\``,
  );
  const tracking = trackingBody(repository?.url ?? '', values.issue, values.odoo);
  if (tracking) skeleton = replaceSection(skeleton, 'Tracking', tracking);
  const changelog = addIndexLine(
    readFileSync(atRoot('CHANGELOG.md'), 'utf8'),
    version,
    `- [${branchSlug}](${enPath}) — ${title}`,
  );

  writeFileSync(atRoot(enPath), setTitle(skeleton, title));
  // Il titolo italiano è lasciato al translator invece di indovinarlo qui.
  writeFileSync(atRoot(itPath), setTitle(skeleton, 'TODO'));
  writeFileSync(atRoot('CHANGELOG.md'), changelog);
  console.log(`Created ${enPath}\nCreated ${itPath}\nIndexed in CHANGELOG.md under ## ${version}`);
};

try {
  main();
} catch (error) {
  console.error(`changelog: ${error.message}`);
  process.exit(1);
}
