# Security policy

> **Versione italiana:** [docs/it/SECURITY.md](docs/it/SECURITY.md) | **Versión española:** [docs/es/SECURITY.md](docs/es/SECURITY.md)

thecore-auth is a component of products sold to customers, so vulnerabilities in it are handled
as the EU Cyber Resilience Act requires of a manufacturer. How a report is handled, step by step:
[vulnerability handling](docs/en/security/vulnerability-handling.md).

## Reporting a vulnerability

Report privately. Please do not open a public issue, pull request or discussion about it.

1. **GitHub private vulnerability reporting** (preferred):
   [Report a vulnerability](https://github.com/SantiGalvan/thecore-auth/security/advisories/new).
   The report stays private and is tracked as a draft security advisory.
2. **Email**, if you have no GitHub account: write to both
   `santiagogalvancolorado@gmail.com` and `s.galvancolorado@bancolini.com`.

Include, as far as you can:

- the affected version(s) of thecore-auth;
- a description of the vulnerability and its impact;
- the steps or a proof of concept to reproduce it;
- whether you know it to be actively exploited.

## What happens next

| Step | Within |
|------|--------|
| Acknowledgement of your report | 5 working days |
| Assessment: confirmed or rejected, with a severity (CVSS) | 10 working days |
| Fix released, for critical and high severity | 30 days from the assessment |

Medium and low severity issues are fixed in a following release. We keep you informed until the
fix is out, publish a GitHub Security Advisory (with a CVE when applicable), and credit you unless
you ask us not to.

## Supported versions

| Version | Security fixes |
|---------|----------------|
| Latest 0.x version | Yes, until 1.0.0 is released |
| Any older version, 0.0.x included | No: update to the latest 0.x version |

Fixes are released as a new patch of the latest version; update to it rather than expecting a fix on an
older minor or patch.

## Support period

- **Each major version** (from 1.0.0 on) receives security fixes for **five years from its first
  release**, also after a newer major comes out.
- **Maintenance line 0.x**: when 1.0.0 is released, the last 0.x version starts a maintenance
  line, published under its own npm dist-tag, which receives security fixes and critical bug fixes
  for **five years from that last 0.x version**, or until no supported product still embeds the
  0.x line, if that comes first.

A support period can be extended if a product embedding thecore-auth is sold with a longer support
commitment; this file is updated when that happens.
