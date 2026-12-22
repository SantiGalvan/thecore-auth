# Security incident

What the agent does when a vulnerability in thecore-auth is reported to it, handed to it, or found
by it. The procedure (confidentiality, deadlines, triage, fix, notice template, Art. 14 path) is
[`docs/en/security/vulnerability-handling.md`](../en/security/vulnerability-handling.md): read it
first. This file adds only how the agent runs it, and the emergency manual publish.

## Confidentiality in the agent's flow

The procedure's [Confidentiality](../en/security/vulnerability-handling.md#confidentiality) rule
reshapes AGENTS.md §2 until the advisory is published:

- **The draft advisory stands in for the GitHub Issue** of AGENTS.md §2.5 and §7; the work happens
  in the advisory's private fork, with no public issue, PR or discussion.
- **Commit messages, branch names and Odoo task titles and descriptions say what the code does**
  ("validate the origin of the renewed token"), in neutral terms.
- **The changelog entry** names the advisory once it is published.

## Steps

1. **Escalate.** Tell the maintainer what was found and a first severity guess. If it may be
   actively exploited, or a release or the maintainer's npm or GitHub account may be compromised,
   lead with that: the maintainer forwards the report to the CRA contact within 24 hours of becoming aware ([Art. 14
   path](../en/security/vulnerability-handling.md#art-14-path)), and the ENISA early warning has the
   same 24 hours from the same moment, so the maintainer forwards at once. Give the maintainer the
   facts that path lists under "What to send", ready to paste, without waiting for steps 2–4. Done
   when the maintainer has answered.
2. **Draft advisory.** If none exists, write `advisory.json` outside the working copy (`summary`,
   `description`, `cvss_vector_string`, `vulnerabilities` with package `thecore-auth`, ecosystem
   `npm`, affected range), show it to the maintainer, then:

   ```bash
   gh api -X POST repos/{owner}/{repo}/security-advisories --input advisory.json
   ```

   Done when the draft advisory has a GHSA id.
3. **Triage** as in the procedure. Done when the maintainer has confirmed or rejected it.
4. **Fix in the private fork**: `gh api -X POST repos/{owner}/{repo}/security-advisories/<ghsa_id>/forks`
   creates it; clone it outside the working copy and fix there with `tdd`. Push to the fork.
   Done when the fork carries a test that is red before the fix and green after it, for every
   affected supported line.
5. **Hand over** to the maintainer, ready to paste: the [notice to downstream
   products](../en/security/vulnerability-handling.md#notice-to-downstream-products), the advisory
   fields, and, on the Art. 14 path, what changed since the report was forwarded to the CRA contact
   (step 1). Then stop: the maintainer merges, bumps, publishes the advisory, requests the CVE,
   sends the notice, and handles every contact outside the conversation (reporter, downstream
   products, CRA contact, CSIRT, ENISA).

## Emergency manual publish

Only when GitHub or npm trusted publishing is down **and** an urgent security fix cannot wait
(ADR 0017, decision 7). The maintainer decides and runs it; the agent only prepares the commands
(`npm publish` is forbidden to it, AGENTS.md §2.8).

1. If a staged version with the same number exists, the maintainer rejects it on npmjs.com and
   deletes its draft Release: its integrity would not match the version published by hand.
2. From a clean checkout of the version bump commit, on the maintainer's machine:

   ```bash
   npm ci && npm run lint && npm run test:coverage && npm run build
   npm login
   npm publish --access public
   ```

   npm asks for 2FA. Publish from the folder, not from a tarball: npm records the commit (`gitHead`)
   the workflow needs for the Release.
3. This version has **no provenance**: say so in the release notes and in the notice to downstream
   products.
4. When GitHub is back, start `publish.yml` by hand on `main` (Actions → Build and Publish to npm →
   Run workflow), before any other version bump: it works on the version in `package.json`. It finds the
   version on npm without a Release and creates it with the evidence. Done when
   `gh release view vX.Y.Z --json isDraft` says `false`.
