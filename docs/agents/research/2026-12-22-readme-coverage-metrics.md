# Coverage and quality metrics in the README: what to show and how to keep it true

Research date: 2026-12-22. Input for a decision; nothing here is implemented. The maintainer has already
chosen to show **tests passed, bundle size and npm provenance** next to the coverage table.

Figures are those of release [0.0.240][rel]. Badge URLs were requested with `curl` on the research date.

## Conclusion

1. **Use a static table labelled with its version, updated at the version bump.** npm changes the README on
   the package page only when a version is published ([npm][npm-readme]), so each version's README should
   describe that version. A table does; a "latest" badge may not.
2. **Coverage is 100% on all four metrics, with five `v8 ignore` hints.** Say so in the README: "100%"
   covers `src/` minus those hints, not the repository's scripts.
3. **The three extra rows are real today**: 1,866 tests passed; 179,319 B of initial JavaScript, minified and
   not gzipped; SLSA provenance on npm. The size is **not** release evidence yet.
4. **The Release's files do not exist when the README is written.** The bump pushes the docs first and the
   workflow makes the evidence later. The figures must come from a local run on the same code, then be
   compared with the Release.
5. **Do not use the `test.yml` badge.** That workflow runs only on pull requests, so its badge shows the last
   PR run, not `main`. Codecov and Coveralls add a third party for a number that cannot move.

## Figures for 0.0.240

| Metric | Value | Source |
|---|---|---|
| Statements | 100% (1892/1892) | [`coverage-summary.json`][a-cov] |
| Branches, functions, lines | 100% (1132/1132, 477/477, 1660/1660) | same |
| Tests | 1,866 passed, 0 failed, 0 skipped | [`junit.xml`][a-junit]: 1,348 in `src/`, 501 in `scripts/`, 17 in `.githooks/` |
| Initial JavaScript | 179,319 B, minified, not gzipped | `npm run size-check` |
| CSS | 72,973 B, minified, not gzipped | `npm run size-check`; same size as the file in the npm tarball |
| Provenance | SLSA v1: `publish.yml`, commit `4f8507d` | [npm attestations][attest] |

The size was measured at `e05f92a`, which differs from tag `v0.0.240` only in Markdown files. The CI log of
[that commit's PR run][ci-run] prints the same bytes.

## The three chosen rows

| | Tests passed | Bundle size | Provenance |
|---|---|---|---|
| Release evidence today? | Yes, `junit.xml` | **No** | Not a Release asset; npm stores it |
| Live badge? | No ready source: the JUnit file is XML with a versioned name | None that worked (below) | npm's own page shows a check mark |
| How to update | At the bump | At the bump | Text stays the same; check after publishing |
| Honest wording | "1,866 passed", for the whole repository | "minified, before gzip", with what is excluded | "published with provenance", not "secure" |

**Tests.** The count includes 518 tests of scripts and git hooks, while coverage measures only `src/`. Do not
write "1,866 tests give 100% coverage". A count shows volume, not quality.

**Size.** [`size-budget.json`](../../../size-budget.json) holds the **limits** (184,283 B and 76,576 B, the
measured size plus 5%), not the size. The figure to show is the one `size-check` measures. The
[script](../../../scripts/sizeCheck.js) bundles the README's recommended setup and:

- **includes** the library and the dependencies it loads at start, plus a tiny fixture app;
- **excludes** React, React DOM and React Router, which the host app loads anyway, and 138,857 B of on-demand
  chunks (toasts and device detection).

To make the size release evidence, `publish.yml` would have to run `size-check` (today only `test.yml` does),
the script would need JSON output, and the asset list would grow to eight. That touches the workflow, the
README's asset table and ADR 0008. It is optional: anyone can repeat the measurement from the tag.

**Provenance.** The attestation names this repository, `.github/workflows/publish.yml`, commit `4f8507d` and
[the run][run]. npm says provenance [does not guarantee the absence of malicious code][npm-prov]; it is a
verifiable link to source and build. Users check it with [`npm audit signatures`][npm-view]. Trusted publishing
[generates it automatically][npm-prov], so the row stays true unless a version is published by hand in an
emergency. In that case, remove it.

## Ways to show coverage

Security is a 1-10 **judgement** for this repository (10 = most secure), not a measurement. "Protected `main`"
asks whether the option works without pushing to `main` from CI.

| Option | Access needed | Protected `main` | Staleness | Maintenance | Security |
|---|---|---|---|---|---|
| **Static table, by hand** | None | Yes, inside the bump's docs commit | Fixed per version; typing errors possible | Three files per release | **10** |
| **Static table, by local script** | None | Yes, same commit | Fixed per version; no typing errors | One script and its test | **10** |
| Static badge "coverage 100%" | shields.io serves the image | Yes | Wrong only if the thresholds change | None | 9 |
| GitHub workflow badge | None beyond GitHub | Yes | Live, but shows pass/fail, not coverage | None | 9 |
| shields dynamic JSON badge | shields.io reads a public file | Yes | Breaks at each release with today's names | Unversioned asset, or URL edit per release | 8 |
| GitHub Pages HTML report | `pages: write`, `id-token: write` | Yes, with a workflow | Live | New workflow and public site | 7 |
| shields endpoint badge | Gist token, or CI writing to a branch | Yes, on another branch | Live | Token or extra branch | 5 |
| Coveralls | Third-party service; `GITHUB_TOKEN` passed to its action | Yes | Live | Account and action updates | 5 |
| Codecov | Third-party service; token or OIDC | Yes | Live | Account and action updates | 4 |

**GitHub badge.** By default it shows the default branch and, [with no run there, the latest run on any
branch][gh-badge]. For `test.yml` the plain badge says "passing" and `?branch=main` says "no status". The
`publish.yml` badge does cover `main` and re-runs the 100% gate, but it also turns red when the maintainer
does not approve the npm version within 30 minutes. It is a release badge, not a test badge.

**shields dynamic JSON.** It [reads a JSON URL with a JSONPath query][sh-dyn], and it does follow
`releases/latest/download/…`:

- with the 0.0.240 asset name it returned "coverage: 100%";
- with the 0.0.239 name on the same `latest` URL it returned "resource not found".

GitHub's `latest` link [needs the exact asset name][gh-latest], so an unversioned copy such as
`coverage-summary.json` would be required. It must be attached to the draft: assets of an
[immutable release are locked][gh-immutable] once published.

**shields endpoint.** It [rejects `github.com` URLs][sh-end] (tested: "domain is blocked"), so it cannot read a
Release asset. The JSON would have to live on a gist, a raw branch file or another host.

**Codecov.** A public repository [needs a token for commits on a protected branch][cc-token] unless the owner
turns that off; the action also [supports OIDC][cc-oidc]. **Coveralls** [uses the GitHub token][cv-action].
**Pages** needs [two write permissions][gh-pages] in its deploy job.

**On npmjs.com.** npm documents that the root README is shown on the package page, but the
[page][npm-readme] says nothing about external images or badges. Markdown tables and text are the safe choice.
The npm website refused automated requests (403), so badge rendering there was not checked.

## What the four metrics mean

Since Vitest 3.2, the v8 provider [produces the same reports as Istanbul][vt-v8], so Istanbul's definitions
apply. They come from [`file-coverage.js`][ist-src]:

| Metric | Counts | Adds information? |
|---|---|---|
| Statements | Statements run at least once | Base metric |
| Branches | Each arm of `if`, `?:`, `&&`, `switch`… taken at least once | **Yes, the most demanding of the four** |
| Functions | Functions called at least once | A little |
| Lines | Lines on which a statement starts, computed **from** statements | No: 100% statements implies 100% lines |

At 100% everywhere, the four rows say one thing. The useful parts are the denominators and the
[enforced thresholds][vt-thr]. The table can stay, since it is the requested format; one row reading "100%
statements, branches, functions and lines" would be enough. Coverage shows that code ran, not that the tests
check the right result.

## Coverage exclusions in this repository

- [`vite.config.js`](../../../vite.config.js) measures `src/**` and excludes four patterns: SVG files, CSS
  files, `src/test/**` and test files. None is library logic. The 0.0.240 summary lists 75 files, equal to the
  75 remaining tracked files in `src/`.
- **Five `v8 ignore` hints**, all in
  [`ConfigContext.jsx`](../../../src/contexts/config/ConfigContext.jsx) (lines 165, 186, 261, 269, 292): four
  `next`, one `else`. All cover IndexedDB failures that only a real browser produces, and each has a comment
  giving the reason.
- `scripts/`, `.githooks/` and `deploy-scripts/` are outside the measurement. `deploy-scripts/` **is** in the
  npm package, so "100% of the package" would be false; "100% of `src/`" is true.

## Other metrics

| Metric | Live source | Verdict |
|---|---|---|
| npm version | [Badge][b-ver] works | Useful on GitHub; repeats the page on npmjs.com |
| Licence | [Badge][b-lic] works | Optional; the README header already says MIT |
| CI status | `publish.yml` badge | Optional, with the limit above |
| Bundle size badge | shields via Bundlephobia: "rate limited"; via bundlejs: "timeout" (every try) | Avoid: unreliable, and measures something else |
| npm unpacked size | shields: 370.7 kB | Misleading: counts both the ESM and CJS builds, README and deploy scripts |
| Runtime dependencies | npm registry: 5 | Fine as text; peer dependencies must be named apart |
| Downloads | shields: 6.8k/month | Popularity, not quality; includes automated installs |
| OpenSSF Scorecard | No score yet (API 404) | Worth a separate decision: needs [an action that publishes results][sc-action] |
| OpenSSF Best Practices | None yet | [Self-certified][bp]; a separate task |

## What other libraries show

READMEs read at the linked commit.

| Library | Badges | Coverage? |
|---|---|---|
| [React][r-react] | Licence, npm version, two CI workflows, PRs welcome | No |
| [React Router][r-rr] | npm version, build | No |
| [TanStack Query][r-tq] | Downloads, stars, bundle size, semantic-release | No |
| [Redux][r-redux] | Build, npm version, downloads, Discord | No |
| [Zustand][r-zus] | Build, bundle size, version, downloads, Discord | No |
| [React Testing Library][r-rtl] | Build, **Codecov coverage**, version, downloads, licence | **Yes**, a badge (100% today) |

Only one of six shows coverage, and none has a coverage table. Version and build are the common choices. A
table with absolute counts would be unusual, but more informative than a badge.

## Recommendation

**Add a "Quality metrics" section with a static, versioned table, refreshed at step 4 of the version bump by a
small local script.** No badge is required.

1. The script would run the tests with coverage and `size-check`, then write the same numbers in `README.md`,
   `DOCUMENTATION_IT.md` and `DOCUMENTATION_ES.md`. Updating by hand works too, but means about ten numbers in
   three files.
2. After publishing, compare the table with the Release's `coverage-summary.json` and `junit.xml`.
3. Leave the size as a repeatable measurement; making it an eighth asset is a separate decision (ADR 0008).

Ready to paste, after "What is thecore-auth?":

```markdown
## Quality metrics

Measured on version 0.0.240.

| Metric | Result |
|---|---|
| Statement coverage | 100% (1892/1892) |
| Branch coverage | 100% (1132/1132) |
| Function coverage | 100% (477/477) |
| Line coverage | 100% (1660/1660) |
| Tests | 1,866 passed, 0 failed, 0 skipped |
| Initial JavaScript | 179.3 kB minified, before gzip |
| CSS | 73.0 kB minified, before gzip |
| Provenance | Published with [npm provenance](https://docs.npmjs.com/viewing-package-provenance) |

- **Coverage** is measured on `src/`. Five hints exclude IndexedDB failures that only a real browser can
  produce. Every pull request and every release must stay at 100%, or the check fails.
- **Tests** include those of the repository's own scripts. The coverage summary and the test report are
  attached to the [GitHub Release](https://github.com/SantiGalvan/thecore-auth/releases/tag/v0.0.240).
- **Initial JavaScript** is the recommended setup with its dependencies. It excludes React, React DOM, React
  Router and 138.9 kB loaded only on demand. Measure it with `npm run size-check` in this repository.
- **Provenance** links the package to the commit and workflow that built it. Check it in your app with
  `npm audit signatures`.
```

**Change class** (`CLAUDE.md` §1.0): `docs`, because it adds a README section and changes the bump steps in
`docs/agents/release-tracking.md`. It follows Steps 1-5, starting with `/grill-with-docs`; it is not `trivial`.

## Limits

- Not checked: how npmjs.com renders badges, and whether it proxies their images.
- Bundlephobia and bundlejs may only have been down that day. The script measures no gzip size.
- Codecov, Coveralls and Pages were assessed from their documentation, not tried.

[rel]: https://github.com/SantiGalvan/thecore-auth/releases/tag/v0.0.240
[a-cov]: https://github.com/SantiGalvan/thecore-auth/releases/download/v0.0.240/thecore-auth-0.0.240-coverage-summary.json
[a-junit]: https://github.com/SantiGalvan/thecore-auth/releases/download/v0.0.240/thecore-auth-0.0.240-junit.xml
[attest]: https://registry.npmjs.org/-/npm/v1/attestations/thecore-auth@0.0.240
[run]: https://github.com/SantiGalvan/thecore-auth/actions/runs/51045332897
[ci-run]: https://github.com/SantiGalvan/thecore-auth/actions/runs/51061358727
[npm-readme]: https://docs.npmjs.com/about-package-readme-files
[npm-prov]: https://docs.npmjs.com/generating-provenance-statements
[npm-view]: https://docs.npmjs.com/viewing-package-provenance
[gh-badge]: https://docs.github.com/en/actions/how-tos/monitor-workflows/add-a-status-badge
[gh-latest]: https://docs.github.com/en/repositories/releasing-projects-on-github/linking-to-releases
[gh-immutable]: https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases
[gh-pages]: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
[sh-dyn]: https://github.com/badges/shields/blob/master/services/dynamic/dynamic-json.service.js
[sh-end]: https://github.com/badges/shields/blob/master/services/endpoint/endpoint.service.js
[cc-token]: https://docs.codecov.com/docs/codecov-tokens
[cc-oidc]: https://github.com/codecov/codecov-action/blob/main/README.md#using-oidc
[cv-action]: https://github.com/coverallsapp/github-action/blob/main/README.md
[vt-v8]: https://vitest.dev/guide/coverage.html#v8-provider
[vt-thr]: https://vitest.dev/config/coverage#coverage-thresholds
[ist-src]: https://github.com/istanbuljs/istanbuljs/blob/main/packages/istanbul-lib-coverage/lib/file-coverage.js
[b-ver]: https://img.shields.io/npm/v/thecore-auth
[b-lic]: https://img.shields.io/npm/l/thecore-auth
[sc-action]: https://github.com/ossf/scorecard-action/blob/main/README.md#scorecard-badge
[bp]: https://www.bestpractices.dev/en
[r-react]: https://github.com/facebook/react/blob/0572957be4b113c763d7345f58ccfa79de80bc0e/README.md
[r-rr]: https://github.com/remix-run/react-router/blob/73d99955992183b040325c294c308e23fc0d6b48/README.md
[r-tq]: https://github.com/TanStack/query/blob/40991b1632e48d50b43c0016fdf4253bd78bc62e/README.md
[r-redux]: https://github.com/reduxjs/redux/blob/82edd722b27385c2a42713d4ce4b30c8cf512b5b/README.md
[r-zus]: https://github.com/pmndrs/zustand/blob/599b8d288c51ce2b395bbeb27f2f6f53bef2fbc9/README.md
[r-rtl]: https://github.com/testing-library/react-testing-library/blob/20ce75f2907ca0e5c5a8ae595c0e9a4e368c7800/README.md
