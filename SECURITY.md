# Security Policy — gdrive-portfolio

## Secrets Model

All credentials, access tokens, and API secrets are strictly managed as environment variables or secure secrets:

1. **Google Drive API Secrets**: The Google Service Account private key JSON (`GOOGLE_DRIVE_SERVICE_ACCOUNT_KEY`) and target folder ID (`GOOGLE_DRIVE_FOLDER_ID`) must never be committed to source control. They are loaded locally via `.dev.vars` (which is gitignored) and set in production via `wrangler secret put`.
2. **REST API Authorization**: The service is protected by two distinct authorization tokens:
   - `API_SECRET`: Grants access to read the photo catalog and perform on-demand responsive image rendering.
   - `ADMIN_API_SECRET`: Grants access to write actions, metadata edits, and queueing background synchronization/render jobs.
3. **Admin Console Access**: In production, the `/admin` console should be protected behind Cloudflare Access (Access-Control policies) rather than relying solely on the secret tokens.

## Reporting a Vulnerability

If you discover a security vulnerability in this project, please **do not** open a public issue. Instead, report it privately to the maintainers by emailing the contacts listed on the repository landing page or organization profile.

We will acknowledge your report within 48 hours and work with you to coordinate a security fix and release.
