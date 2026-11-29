# Changelog

All notable changes to JobNPH are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Contributing guide, pull request template and this changelog.

## [1.0.0] - 2026-11-29

First public release, live at https://jobnph.click.

### Added
- **Candidates:** accent-insensitive job search with filters; CV upload (PDF) or online CV
  builder with 3 templates and in-browser PDF export; applications with status tracking and
  withdrawal; saved jobs; company follows and reviews; interview schedule; real-time notifications.
- **Employers:** company profile with verification; job lifecycle (draft → review → published →
  closed / expired); applicant board with drag-and-drop by status; interview scheduling;
  statistics dashboard.
- **Admins:** company and job moderation with rejection reasons; user lock/unlock with
  immediate session revocation; categories and skills management; review moderation;
  system dashboard.
- **API:** NestJS REST API with Swagger docs, short-lived access tokens, rotating refresh
  tokens in `httpOnly` cookies with reuse detection, login rate limiting, and Socket.IO events
  emitted only after the database transaction commits.
- **Search:** PostgreSQL `unaccent` + `pg_trgm` with GIN indexes, tested against 1M candidates.
- **Testing:** 450+ automated tests — API unit and e2e against real PostgreSQL, frontend unit
  tests, frontend–API contract tests, Playwright E2E, and production smoke tests after each deploy.
- **Delivery:** ARM64 Docker images on GHCR, full production stack rehearsed in CI before deploy,
  automatic deploy to Oracle Cloud over SSH, auto-renewing HTTPS, nightly backups.

### Security
- Public demo accounts cannot edit company profiles, images, addresses, reviews or avatars
  (`DEMO_LOCK`).
- Production SSH accepts key-based login only; password and root login are disabled.
- The VM host is read from GitHub Secrets instead of being stored in the repository.

[Unreleased]: https://github.com/PhuHuy04/jobnph/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/PhuHuy04/jobnph/releases/tag/v1.0.0
