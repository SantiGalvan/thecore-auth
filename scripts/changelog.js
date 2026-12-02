#!/usr/bin/env node
// Scaffolds a changelog entry (AGENTS.md §2.9): the EN + IT skeletons and the CHANGELOG.md index
// line. --issue and --odoo can be repeated.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { parseArgs } from 'node:util';

// The template lives in the changelog conventions doc, so there is a single source of truth.
const TEMPLATE_DOC = new URL('../docs/agents/changelog.md', import.meta.url);
const USAGE = 'Usage: npm run changelog -- "<Title>" [--issue N] [--odoo N]';
const ODOO_TASK_URL = 'https://odoo.labs.bancolini.com/odoo/project.task/';

const readTemplate = () => {
  const doc = readFileSync(TEMPLATE_DOC, 'utf8');
  const match = doc.match(/## Template\s+```markdown\n([\s\S]*?)\n```/);
  if (!match) throw new Error(`no template block found in ${TEMPLATE_DOC.pathname}`);
  return match[1];
};

const replaceSection = (text, heading, body) =>
  text.replace(new RegExp(`(## ${heading}\\n)[\\s\\S]*?(?=\\n## |$)`), `$1${body}\n`);

const pad = (n) => String(n).padStart(2, '0');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Inserts `line` after the last non-blank line of the `## <version>` section. A missing section is
// created above the first version heading (newest first), or at the end if there is none yet.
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

// Tracking lines are language-neutral, so EN and IT share them; without ids the placeholder stays.
const trackingBody = (repositoryUrl, issues, odooTasks) => {
  const links = (ids, base) => ids.map((id) => `[#${id}](${base}${id})`).join(', ');
  const lines = [];
  if (issues.length > 0) {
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

  const { version, repository } = JSON.parse(readFileSync('package.json', 'utf8'));
  const branch = execFileSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).trim();
  const entryName = branch.replaceAll('/', '-');
  const filename = `${today()}-${version}-${entryName}.md`;
  const enPath = `docs/en/changelog/${filename}`;
  const itPath = `docs/it/changelog/${filename}`;

  // Every check runs before the first write, so a refusal leaves the repo untouched.
  const existing = [enPath, itPath].filter((path) => existsSync(path));
  if (existing.length > 0) throw new Error(`entry already exists: ${existing.join(', ')}`);

  let skeleton = replaceSection(
    readTemplate(),
    'Branch & Version',
    `- **Branch:** \`${branch}\`\n- **Version:** \`${version}\``,
  );
  const tracking = trackingBody(repository?.url ?? '', values.issue, values.odoo);
  if (tracking) skeleton = replaceSection(skeleton, 'Tracking', tracking);
  const setTitle = (text, heading) => text.replace(/^# .*$/m, `# ${heading}`);
  const summary = title.charAt(0).toLowerCase() + title.slice(1);
  const changelog = addIndexLine(
    readFileSync('CHANGELOG.md', 'utf8'),
    version,
    `- [${entryName}](${enPath}) — ${summary}`,
  );

  writeFileSync(enPath, setTitle(skeleton, title));
  // The Italian title is left for the translator rather than guessed here.
  writeFileSync(itPath, setTitle(skeleton, 'TODO'));
  writeFileSync('CHANGELOG.md', changelog);
  console.log(`Created ${enPath}\nCreated ${itPath}\nIndexed in CHANGELOG.md under ## ${version}`);
};

try {
  main();
} catch (error) {
  console.error(`changelog: ${error.message}`);
  process.exit(1);
}
