# 17. Trusted, staged publishing to npm

Date: 2026-12-22

## Status

Accepted. Reverses the "one job" option of ADR 0008 and replaces the npm token of ADR 0007.

## Context

`publish.yml` publishes with `NPM_TOKEN`, a granular access token that bypasses 2FA. npm is targeting
2027-02-28 to end direct publishing with these tokens and will expire them
([GitHub changelog, 2026-12-14](https://blog.github.com/changelog/2026-12-14-npm-ending-bypass-2fa-direct-publishing-feb-28-2027-whats-next-ga/)).
The token was already a weak point: whoever steals it can publish from anywhere, and it expires every
90 days at most, which stopped the publish of 0.0.219.

npm offers two replacements that can be combined. With
[trusted publishing](https://docs.npmjs.com/trusted-publishers) npm accepts the short-lived identity
GitHub gives to one workflow, with no stored secret. With
[staged publishing](https://docs.npmjs.com/staged-publishing) the workflow uploads a version that
nobody can install until a maintainer approves it with 2FA.

With trusted publishing, any code running in a job with `id-token: write` can ask for that identity.
Today that is the whole workflow, including `npm ci`, the tests and the build, which run the code of
the devDependencies.

## Decision

1. **Trusted publishing, no token.** The workflow authenticates to npm only through OIDC. No token
   stays as a fallback: npm would use it silently and hide a wrong configuration.
2. **Staged, approved with 2FA.** The workflow runs `npm stage publish` and creates a **staged
   version** (`CONTEXT.md`). The trusted publisher does not allow `npm publish`. The maintainer
   approves on npmjs.com after comparing version, commit and integrity with the job summary.
3. **Three jobs**, in this order:

   | Job | What it does | Permissions |
   |---|---|---|
   | Build | `npm ci`, the gates of ADR 0008, tests, build; hands over `dist/` and the evidence files | `contents: read` |
   | Stage | Draft Release with the release evidence, then `npm stage publish`. Installs no dependency and runs no package script | `contents: write`, `id-token: write` |
   | Release | Marks the draft as staged, waits for the version on npm, makes the Release public | `contents: write` |

4. **The run waits 30 minutes for the approval.** After that the release job fails, which sends the
   maintainer an email; once the version is approved, "Re-run failed jobs" repeats only that job. It
   makes the Release public only if the integrity on npm is the one that was staged. The workflow can
   also be started by hand, for a version whose run is missing or too old to re-run.
5. **Only `main`.** npm recognises the workflow by its file name, not by its branch. The stage job runs
   in the GitHub environment `npm`, which accepts only `main`, and the trusted publisher names that
   environment.
6. **A run never touches a draft marked as staged.** A workflow cannot ask npm for the staged
   versions: only a logged-in maintainer can. The mark on the draft tells the runs: an HTML
   comment in its notes, `<!-- staged-integrity: sha512-… -->`, so that a later run can also compare
   the integrity on npm with the staged one. This table
   replaces the one of ADR 0008:

   | Version on npm | Release `vX.Y.Z` | What the run does |
   |---|---|---|
   | no | none | Normal path: draft, stage, wait, make public |
   | no | draft, not marked | Deletes the draft and creates it again, then as above |
   | no | draft, marked as staged | Nothing, and the run ends green: the version waits for approval |
   | no | public | Fails: that Release cannot hold the evidence of this run |
   | yes | draft with all seven assets uploaded | Makes that draft public, unless its mark has another integrity: then fails |
   | yes | draft, incomplete | Fails and lists what is missing; the maintainer decides |
   | yes | public | Nothing, and the run ends green |
   | yes | none | Creates the Release with the evidence of this run |

   To give up a staged version, the maintainer rejects it on npm and deletes its draft.
7. **Manual publishing only in an emergency.** If GitHub or trusted publishing is down and an urgent
   security fix cannot wait, the maintainer publishes from their own machine with 2FA. That version
   has no provenance; the workflow then creates its Release (last row of the table).
8. **Closing the old way.** After the first version published this way, the maintainer revokes the npm
   token, deletes the `NPM_TOKEN` secret and sets "Require two-factor authentication and disallow
   tokens" on the package.

## Considered options

- **Direct publishing with trusted publishing**: rejected. Whoever obtains the maintainer's GitHub
  credentials could publish to every host app at once.
- **Direct publishing with a required reviewer on the GitHub environment**: rejected. The same stolen
  credentials can give that approval.
- **Staged publishing with a token**: rejected. It keeps a secret to protect and renew.
- **One job, as ADR 0008 decided**: rejected now. Its reason was simplicity, when the only secret was
  passed to a single step. The OIDC identity is available to the whole job, so the code of the
  devDependencies must run in another one.
- **A manual re-run to make every Release public**: rejected as the normal path. Forgotten once, it
  leaves a version on npm without its public evidence.
- **No manual publishing at all**: rejected. A known vulnerability left open is worse than one version
  without provenance.

## Consequences

- A release needs the maintainer twice: the version bump and the approval. A stolen GitHub account
  alone no longer reaches host apps.
- There is no npm secret to renew every 90 days.
- A compromised devDependency can no longer publish by itself, but it can still alter `dist/` in the
  build job. The approval does not detect that; the lockfile, the pinned actions and Dependabot
  remain the defence.
- A run that stops between staging and marking the draft leaves an unmarked draft. The next run
  creates it again and npm refuses the duplicate version: the maintainer rejects the staged version
  and re-runs.
- A new trusted publisher expires after 2 days without a successful publish, and npm does not check it
  when it is saved. It is created on the day of a release, and that release is approved at once.
- A maintenance line published from its own branch will need that branch in the environment `npm`.
- npm emails the maintainer when a version is staged, with the version, the shasum and a link to the
  run (seen with 0.0.240; npm does not document it). An email for a version nobody asked for means
  someone else started the workflow: that version is not approved.
- npm does not document whether a staged version expires, or whether a rejected version number can be
  staged again. The email mentions no expiry. The answers are recorded here once a release shows them.
