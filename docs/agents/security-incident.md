# Security incident

What the agent does when a vulnerability in thecore-auth is reported to it, handed to it, or found
by it. The procedure itself, deadlines and template included, is
[`docs/en/security/vulnerability-handling.md`](../en/security/vulnerability-handling.md): this file
only adds how the agent runs it.

## Embargo

Until the maintainer publishes the advisory, the vulnerability lives only in the draft GitHub
Security Advisory, its temporary private fork, and the conversation with the maintainer. That
changes the usual flow:

- **The draft advisory replaces the GitHub Issue** of AGENTS.md §2.5; no public issue, PR, branch
  name or discussion.
- **Neutral wording** in commit messages, branch names, Odoo task titles and descriptions: say
  *what* changes ("validate the origin of the renewed token"), never that it closes a vulnerability.
- **The changelog entry** names the advisory only after publication.

## Steps

1. **Escalate now.** Tell the maintainer, in the conversation, what was found and its first
   severity guess. If it may be **actively exploited**, or a release or the npm token may be
   compromised, say so first: the 24-hour alert to the company CRA owner (Art. 14 path) is the
   maintainer's, and the clock already runs.
2. **Draft advisory.** If none exists, create it (the maintainer confirms the text first):

   ```bash
   gh api -X POST repos/{owner}/{repo}/security-advisories --input advisory.json
   ```

   `advisory.json`, written outside the working copy, carries `summary`, `description`, `severity` or `cvss_vector_string`,
   `vulnerabilities` (package `thecore-auth`, ecosystem `npm`, affected range).
3. **Triage**: reproduce on the latest release, list the affected supported lines, propose the
   CVSS vector. Done when the maintainer has confirmed or rejected it.
4. **Fix in the private fork**: `gh api -X POST repos/{owner}/{repo}/security-advisories/<ghsa_id>/forks`
   gives the fork; clone it outside the working copy and fix there with `tdd` (the test goes red on
   the vulnerability first). Pushes go to the fork only, never to `origin`.
5. **Hand over.** Draft for the maintainer, ready to paste: the [notice to downstream
   products](../en/security/vulnerability-handling.md#notice-to-downstream-products), the advisory
   fields, and, on the Art. 14 path, the facts for the CRA owner. The maintainer merges, bumps,
   publishes the advisory, requests the CVE and sends the notice; the agent stops here.

The ENISA notifications are filed only by the company CRA owner. The agent never contacts ENISA, a
CSIRT, the reporter or a downstream product directly.
