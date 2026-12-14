// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';

// La config si verifica tramite la Node API di ESLint, non leggendone il testo: conta quello che
// `npm run lint` ignora davvero.
const root = fileURLToPath(new URL('..', import.meta.url));
const eslint = new ESLint({ cwd: root });

describe('ESLint config of thecore-auth', () => {
  it.each(['dist/thecore-auth.esm.js', 'coverage/prettify.js'])('ignores the generated file "%s"', async (file) => {
    expect(await eslint.isPathIgnored(file)).toBe(true);
  });

  it('still lints the source files', async () => {
    expect(await eslint.isPathIgnored('src/index.js')).toBe(false);
  });
});
