# Changelog

All notable changes to JobNPH are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Staging environment at `staging.jobnph.click`: a separate compose project on the same VM (own database, uploads,
  `.env`, secrets) with demo data only. Pages require basic auth (API, Socket.IO and health do not), responses carry
  `X-Robots-Tag: noindex`, no `www.` site, email sending is disabled (`MAIL_DISABLED`), no backups or monitoring cron,
  smaller memory limits. After a merge, Deploy goes to staging automatically, verifies it (curl + Playwright through
  basic auth) and only then waits for production approval; enabled with the `STAGING_ENABLED` variable.
- Rollback can target staging or production.
- Network status banner on every page: offline notice that explains what happens to save/send actions, and a short
  "back online" notice (data refetches automatically).
- `POST /auth/session` restores the session on page load and answers "not signed in" with 200 instead of 401, so
  guests no longer see red 401 errors in the browser console. `/auth/refresh` keeps its 401 semantics.
- Production monitoring: `monitor.sh` (cron every 5 min) checks containers, crash restarts, host CPU/RAM/disk,
  per-container memory vs limit, backup age and certificate expiry, and emails an alert when the state changes
  (reminder every 6 h, "recovered" mail when fixed). Metrics are kept for 14 days.
- `ops.sh` on the VM: `status`, `logs`, `errors`, `metrics`, `test-alert` (output redacted).
- External uptime check (GitHub Actions, every 15 min) that opens/closes an `incident` issue.
- Optional Sentry error tracking for the API (5xx only) and the browser (lazy-loaded, no cost without a DSN),
  with personal data scrubbed. Configured at runtime via `SENTRY_DSN` / `SENTRY_DSN_WEB`.
- `GET /api/v1/health` reports the running `version` (commit SHA); the web app gets it via `/runtime-config.js`.
- Operations runbook: `docs/van-hanh.md`.
- Zero-downtime deploys: API and web are replaced blue/green (new container alongside the old one, old one
  stopped gracefully only after the new one is healthy). A new container that never becomes healthy is removed
  and the old version keeps serving; `.env` is restored. Nginx retries the other upstream on connect errors and
  Caddy retries for up to 10 s. The CI rehearsal asserts 0 failed requests during a deploy and a broken-image deploy.
- One-click rollback workflow (`Actions → Rollback`) that redeploys any commit already built on GHCR, with the
  same approval gate and post-deploy checks (including the reported version).
- Off-site backups: after the nightly local backup, the dump and uploads are encrypted (AES-256, PBKDF2) with
  `BACKUP_PASSPHRASE` and copied to S3-compatible storage (Oracle Object Storage) via rclone in a container,
  kept 30 days. Unencrypted upload is refused. Failures email an alert.
- Weekly `verify-backup.sh`: downloads the newest off-site backup, decrypts it and restores it into a throwaway
  Postgres to prove it is restorable; `monitor.sh` alerts when off-site copies or verification are overdue.
- `fetch-backup.sh` to download and decrypt any off-site backup for `restore.sh`; disaster-recovery steps in the runbook.
- Global API rate limit per IP (600/min, uploads 30/min; configurable with `THROTTLE_LIMIT` /
  `THROTTLE_UPLOAD_LIMIT`), returning 429 with a Vietnamese message. Health checks are exempt.
- Content-Security-Policy on the web app (scripts only from the site itself; WebAssembly allowed for the PDF
  builder), Permissions-Policy and Cross-Origin-Opener-Policy. The CI rehearsal now runs the production
  Playwright suite against the local stack and fails on any CSP violation.
- Bounded Postgres pool (`DB_POOL_MAX`, default 10) with `statement_timeout` (20 s), idle-in-transaction
  timeout (60 s) and a connection timeout for the API.
- Account self-service ("Tài khoản & dữ liệu" for candidates and employers): download all personal data as JSON
  (`GET /account/export`) and delete the account with password confirmation (`DELETE /account`). Deletion runs in
  one transaction: candidate profile, CVs (including builder content), avatar, saved jobs, follows and reviews are
  removed (company ratings recalculated); applications stay for employers without CV/cover letter and active ones
  become WITHDRAWN with history; upcoming interviews are cancelled; employers leave their company and its open jobs
  are closed if nobody is left; the email is freed; all sessions are revoked and files deleted after commit.
  Admin and public demo accounts cannot delete themselves.
- Privacy policy (`/chinh-sach-bao-mat`, per Personal Data Protection Law 91/2025/QH15) and terms of use
  (`/dieu-khoan-su-dung`), linked from the footer and the sign-up form.
- `LICENSE`: source available for viewing and evaluation, all other rights reserved.
- Redesigned home page: hero search, paged category menu, auto-rotating feature banners,
  "Việc làm nổi bật" grid (3 columns, quick filters by location / salary / experience /
  category, arrow pagination) and a logo grid of top companies.
- Hover preview on job titles (desktop): salary, location, experience, deadline, description and
  requirements, with "Ứng tuyển" (opens the apply dialog on the job page, or sign-in first) and
  "Xem chi tiết".
- Announcement bar on public pages that rotates every 5 s with live job/company counts; pauses on
  hover/focus and respects reduced motion.
- HOT / GẤP job badges (many views / deadline within 7 days); search results now include `viewCount`.
- Realistic demo company names (brand + industry, 16 industries) with matching domains and
  industry-specific descriptions. Existing demo companies with the old naming are renamed on deploy.
- Contributing guide, pull request template and this changelog.
- Mobile E2E project (Playwright, 360px touch viewport) that fails on any horizontal overflow
  across public, candidate, employer and admin pages.

- Remove buttons for company logo, company cover and candidate avatar (`DELETE` endpoints),
  returning to the default placeholder. Locked for public demo accounts.
- Illustrated demo images: a unique logo per demo company (14 designs × 16 palettes), matching
  cover art, and office-style avatars by gender for demo candidates. Generated server-side with
  `npm run seed:images` (idempotent, runs on every deploy, never touches real accounts).
- Candidate avatars shown in the employer applicant table, board and application detail.

### Changed
- Requests time out after 20 s (uploads 120 s) and the UI explains the cause: offline, timeout, server unreachable,
  server busy (HTML 502–504) or the API's own message. Mutations fail fast when offline instead of hanging and
  replaying later; queries no longer auto-retry timeouts.
- Double-submit protection completed: save/follow toggles ignore clicks while a request is in flight, employer job row
  actions (submit, duplicate) are disabled while one runs, avatar upload shows progress and locks the controls, and
  "mark all read" reports errors.
- Upload size limits come from one place and match on every layer: Nginx `client_max_body_size` = API hard limit
  (6 MB) > per-type limits (image 2 MB, CV 5 MB) = browser checks, enforced by a test. Oversized requests rejected
  by Nginx now return the API's JSON error format in Vietnamese instead of an HTML page.
- HSTS now includes subdomains.
- Local backups are validated before replacing older ones (dump header, gzip integrity) and the backup log is trimmed.
- The VM deploy and post-deploy verification moved to a reusable workflow (`deploy-vm.yml`) shared by Deploy and
  Rollback.
- Faster health checks while containers start (`start_interval`); the web health check now goes through Nginx to the API.
- UI consistency pass: one shared component per pattern. The home "Việc làm nổi bật" list now uses the
  same numbered `Pagination` as every other list (was "1 / 213 trang"); all prev/next arrows use
  `PrevButton`/`NextButton`; HOT/GẤP badges come from one `JobBadgeTag` and also appear on search results
  and the job page; section headings use `SectionTitle`; home blocks use `Card`/`SectionHeader`; "Công ty
  nổi bật" uses the same `CompanyCard` as /cong-ty; numbers go through `formatNumber`; province names on
  cards are shortened the same way everywhere. A source-scanning test enforces these rules.
- Job card headings contain only the job title (badges sit next to them, outside the heading).
- Demo company names no longer reuse well-known real brands (e.g. Hòa Phát, Phúc Long, Thiên Long);
  affected demo companies are renamed on deploy.
- Home banners all share one fixed height and rotate every 5 s (was 6 s); the category column
  matches the banner height and keeps room for 6 rows on every page. Carousel, category and
  announcement arrows no longer move between clicks, and announcement arrows are 32 px targets.
- The announcement bar sits below the main menu instead of the very top edge of the window, where
  some browsers and extensions (fullscreen toolbar, AI buttons) intercept clicks.
- The layout is fixed on phones: pinch-zoom and double-tap zoom are disabled.
- Admin company review cards keep the name readable on phones (actions on their own row).
- Mobile menu now lists the signed-in role's pages (applications, CVs, jobs, moderation…).
- Data tables (employer jobs, applicants, admin jobs and users) render as stacked cards on
  small screens, so status and actions are visible without horizontal scrolling.
- Dashboard section menu and filter tabs scroll horizontally with edge fades and keep the
  active item in view; dashboard stat cards use two columns on phones.

### Fixed
- Tabs opened before a deploy no longer break when navigating: the web container keeps JS/CSS files of previous builds
  (30 days) in a shared volume and serves them as a fallback, which also covers the few seconds where old and new
  containers run side by side. A missing chunk triggers one automatic reload (online) or a clear "offline, page not
  downloaded yet" message instead of the generic error page.
- Pages scrolled sideways on phones (home, job search, job detail, company detail, applicant
  detail) because grid columns could not shrink below long text such as company names and emails.
- Long job titles, emails and websites now wrap instead of pushing content off-screen.
- Applied-jobs list and interview schedule no longer squeeze titles behind status badges.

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
