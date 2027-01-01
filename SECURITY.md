# Security Policy

## Supported Versions

Security fixes are released for the latest minor/patch version of `@psenger/express-auto-router`:

| Version | Supported |
| ------- | --------- |
| `1.0.x` | Yes       |
| `< 1.0` | No        |

## Reporting a Vulnerability

**Please do not report security vulnerabilities through public GitHub issues.**

Instead, please report them privately using one of the following channels:

1. **GitHub Security Advisories** *(preferred)*: Open a private advisory at
   https://github.com/psenger/express-auto-router/security/advisories/new
2. **Email**: Contact the maintainer at `philip.a.senger@cngrgroup.com` with `[SECURITY]` in the subject line.

Please include as much of the following as you can:
- A clear description of the vulnerability and potential impact
- Steps to reproduce (minimal route directory layout and Express app snippet if applicable)
- Affected `@psenger/express-auto-router`, Express, and Node.js versions
- Any suggested fix or mitigation

## What to Expect

- **Acknowledgement:** Within 72 hours of your report
- **Assessment:** Initial triage and severity evaluation within 7 days
- **Resolution:** Fixes are prioritized based on severity and published as a patch release on npm along with a security advisory when appropriate

## Scope

Security reports relevant to this package include:
- Path traversal or unintended file loading during route/middleware discovery
- Route or middleware ordering bypasses affecting access control
- Prototype pollution, arbitrary code execution, or denial-of-service in route compilation
- Unintended files or secrets included in published npm packages

Vulnerabilities in user-authored route handlers or middleware outside of `express-auto-router` are out of scope.
