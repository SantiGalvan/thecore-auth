# Security incident

What the agent does when a vulnerability in thecore-auth is reported to it, handed to it, or found
by it. The procedure (confidentiality, deadlines, triage, fix, notice template, Art. 14 path) is
[`docs/en/security/vulnerability-handling.md`](../en/security/vulnerability-handling.md): read it
first. This file adds only how the agent runs it.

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
   actively exploited, or a release or the npm token may be compromised, lead with that: the
   maintainer forwards the report to the CRA contact within 24 hours of becoming aware ([Art. 14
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
