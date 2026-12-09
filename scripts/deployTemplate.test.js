// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

// The template setup-deploy copies into host apps as their .gitlab-ci.yml.
const template = readFileSync(new URL('../deploy-scripts/templates/.gitlab-ci.yml', import.meta.url), 'utf8');
const commands = template
  .split('\n')
  .map((line) => line.trim())
  .filter((line) => line.startsWith('- '))
  .map((line) => line.slice(2).trim());

describe('GitLab CI deploy template', () => {
  it('does not set NODE_ENV for the whole job', () => {
    expect(template).not.toMatch(/^\s*NODE_ENV\s*:/m);
  });

  it('installs dependencies without a production NODE_ENV, so devDependencies (Vite) are installed', () => {
    expect(commands).toContain('npm install');
  });

  it('builds the host app in production mode', () => {
    expect(commands).toContain('NODE_ENV=production npm run build');
    expect(commands).not.toContain('npm run build');
  });
});
