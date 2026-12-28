# Security Policy

## Supported versions

The default branch is the supported development line.

## Reporting a vulnerability

Please do not publish exploitable vulnerability details in a public issue. Use GitHub's private vulnerability reporting feature for this repository, when available, or contact the repository owner privately through the contact information on the GitHub profile.

Include the affected URL or file, impact, steps to reproduce, and any safe proof-of-concept. Do not include real user data, credentials, session cookies, API keys, or private account information.

## Security controls

- Keep credentials out of the repository and use GitHub Actions secrets for CI-only credentials.
- Use least-privilege workflow permissions.
- Run CodeQL on JavaScript and GitHub Actions workflows.
- Run regression tests and browser-based security checks before releases.
- Review Dependabot pull requests before merging.
- Do not grant automated agents permission to publish, delete, or change account settings without explicit owner approval.
