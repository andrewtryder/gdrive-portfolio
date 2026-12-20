# Changelog

All notable changes to this project will be documented in this file.

## [0.1.0] - 2026-06-19

### Added

- First public release of `gdrive-portfolio`.
- Google Drive original JPEG catalog synchronization into D1 database cache.
- Web Assembly (Photon) image processing pipeline for devotional profiles.
- Background task queues (sync, render, metadata patch) with logs.
- Admin SPA Console built with React & Vite.
- Test suites covering drive authentication, catalog sync, render specs, and auth middleware.
- Github Actions CI and Deploy workflows.
- Community and contribution guidelines (`CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`).

### Changed

- Batched remote database operations in `syncDriveCatalog` and `markMissingPhotosArchived` to prevent hitting Worker subrequest limits on large photo directories.
- Removed non-functional frontend stubs for API Keys manager.
- Genericized environment configuration settings in `wrangler.jsonc` and `.dev.vars`.
