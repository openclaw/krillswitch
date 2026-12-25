# Changelog

All notable changes to Krillswitch are documented in this file.

## [Unreleased]

### Changed

- Update dashboard select and dialog controls, query caching, Better Auth, and Hono. Keep the Better Auth schema generator on the runtime version. Thanks @dependabot.

## [v0.7.0] - 2026-12-22

**Highlights:** Scripts can now parse `krillswitch onboard --json` output without filtering out prompts. Run `krillswitch --version` to check the application version built into the CLI.

### Fixed

- Keep prompts out of `krillswitch onboard --json` output so scripts can parse the result and receive empty stdout on failure.

### Added

- Run `krillswitch --version` or `krillswitch -v` to see which application version the CLI was built from.

### Changed

- Run dashboard and benchmark tests in `pnpm test`, typecheck dashboard tests, and update TypeScript to 7.1.2, Vite to 8.4.4 and React types to 19.3.4. Thanks @dependabot (#258).

- Use pnpm 12.30.1 and workerd 1.20261217.1 for local development. Run native pnpm directly when packing SDKs, align CI with Node.js 24.24.0 and use npm 12.2.3 only in the SDK publisher. The Node.js minimum stays at 22.22.0.

## [v0.6.5] - 2026-12-21

**Highlights:** Hosted dashboard examples now use the public evaluation host, both change-log filters clear together, and benchmarks report the measured p95.

### Fixed

- Use the public evaluation host in hosted dashboard examples, clear both change-log filters together, and correct the editor role description on local sign-in.

- Point `pnpm bench` at the local Worker on port 8799 and report the measured 95th percentile instead of Autocannon’s p97.5.

### Changed

- Update dashboard React Router to 8.5.5 for navigation and fetcher fixes. Thanks @dependabot.

- Upgrade the API Worker from Hono 4 to Hono 5.0.3. Thanks @dependabot.

- Refresh compatible authentication, HTTP, dashboard, Worker, and test dependencies and CodeQL while preserving the Node.js floor, security overrides, and two-day cooldown; align the Better Auth schema generator with its runtime. Thanks @dependabot.

- Update the Worker tools and React DOM tests to Undici 7.30.5 and 8.14.1. Pin pnpm 11.28.13 so installs recheck the dependency cooldown after registry changes.

- Use Node.js 24.24.0 for release packaging, documentation, Worker builds, and native keyring checks. Update the SDK publisher to npm 11.21.3. The minimum supported Node.js version stays at 22.22.0.

- Refresh the pinned GitHub Pages artifact uploader to 5.0.1. Thanks @dependabot.

## [v0.6.4] - 2026-12-05

**Highlights:** Patch automatic-pong memory exhaustion in Worker tooling and refresh compatible authentication, HTTP, dashboard, and test dependencies.

### Security

- Require ws 8.23.0 in Worker development and test tooling to prevent memory exhaustion from automatic pong responses (GHSA-37g9-w4hg-h9qr).

### Changed

- Refresh compatible application, Worker, dashboard, and test dependencies, align the Better Auth schema generator with its runtime, and update setup-node to 7.2.0 while preserving the runtime floor, security overrides, and two-day cooldown. Thanks @dependabot (#220, #223, #224).

- Keep full weekly CodeQL analysis without duplicate main-push scans and isolate scheduled and manual runs while preserving required PR checks.
- Refresh compatible authentication, HTTP, dashboard, Worker, and test dependencies under the two-day cooldown; align the auth schema generator and preserve security overrides. Thanks @dependabot (#210, #211).
- Update Autocannon to 9 and report the installed benchmark tool version in result files. Thanks @dependabot (#207).

## [v0.6.3] - 2026-11-15

**Highlights:** Refresh authentication, HTTP handling, and dashboard query dependencies while preserving patched overrides and the two-day dependency cooldown.

### Changed

- Refresh Better Auth, Hono, React Query, CLI prompts, Worker tooling, Vite, and CodeQL; align the auth schema generator and preserve patched overrides and the two-day cooldown. Thanks @dependabot.

- Refresh pnpm/action-setup to 6.1.1 for application and SDK releases and paired CodeQL actions to 4.39.2, preserving the existing package-manager pin and release gates. Thanks @dependabot.

## [v0.6.2] - 2026-11-05

**Highlights:** Harden webhook destinations against SSRF with literal-address and DNS preflight checks, preserve legacy subscribers with migration warnings, and refresh dependencies.

### Security

- Validate literal and resolved webhook destinations at registration and before delivery; preserve legacy HTTP and redirect subscribers with migration warnings, protect queued entries, and document the Workers DNS-rebinding limitation. Thanks @SebTardif (#175, #75).

Cloudflare Workers resolve the destination again when connecting. DNS preflight does not stop DNS rebinding between validation and connection; deployments requiring that guarantee need an egress proxy that validates the connected IP address.

### Changed

- Refresh application and Worker test dependencies, align the Better Auth schema generator, and retain patched Undici with a current workerd pin under the two-day cooldown. Thanks @dependabot.

- Restore default code-owner review routing after the maintainer team rename.

- Trust the current vincentkoc SSH signing key for release tags while retaining existing trusted keys.

- Refresh Better Auth, Hono, Biome, and Cloudflare types while keeping the auth schema generator aligned, preserving the two-day dependency cooldown and patched Undici overrides. Thanks @dependabot.

## [v0.6.1] - 2026-10-26

**Highlights:** Patch the Undici integrity bypass and workerd's compromised-key verifier, with refreshed compatible tooling.

### Security

- Raise the Undici and Zod security overrides to patched versions, unblocking Dependabot security updates for Worker tooling.
- Pin local Worker tooling to workerd 1.20261021.1 to reject compromised eMudhra keys. Thanks @joshavant.

### Changed

- Refresh Carapace, Biome, Vite, Cloudflare types, and CodeQL while preserving the two-day dependency cooldown and Node.js runtime floor. Thanks @dependabot.

## [v0.6.0] - 2026-10-23

**Highlights:** More reliable flag evaluation and React refreshes, bounded CLI and webhook requests, and patched Node.js and tooling security vulnerabilities.

### Fixed

- Use fixed Node.js patches for build, CI, and release tooling to reject the disclosed eMudhra incident keys. Thanks @joshavant.

- Refresh React SDK flag values when an event stream connects or reconnects, including changes missed while disconnected.
- Keep inherited JavaScript properties out of segment lookup, attribute targeting, and SDK defaults so keys such as `constructor` do not crash evaluation or select unintended values.
- Apply project segment rules on operator flag evaluation, so the same context matches the public eval result. Thanks @SebTardif.
- Strip a trailing slash from the React event-stream URL so a base URL ending in `/` connects to `/v1/stream`. Thanks @SebTardif.
- Bound GitHub organization membership checks to five seconds during sign-in, including response-body reads, while preserving cached membership on network failure. Thanks @SebTardif.
- Abort webhook deliveries after two seconds, record timeout status, and keep unattempted entries queued without delaying other subscribers. Thanks @SebTardif.
- Abort CLI API requests and response-body reads after a new 30-second default deadline, report timeout errors clearly, and support `KRILLSWITCH_TIMEOUT_MS` overrides (`0` restores unlimited waits). Thanks @SebTardif.
- Honor CLI token overrides without accessing OS secure storage, so `--token` and `KRILLSWITCH_TOKEN` still work when the keychain is unavailable.

### Added

- Published `@openclaw/krillswitch-core` and
  `@openclaw/krillswitch-react` v0.0.1 in lockstep from the protected
  `sdk-v0.0.1` tag through retained, integrity-checked tarballs and npm trusted
  publishing.

### Changed

- Refresh compatible application, Cloudflare tooling, and jsdom dependencies while keeping Better Auth's schema generator aligned with the runtime and retaining the two-day dependency cooldown. Thanks @dependabot.
- Refresh Better Auth, TanStack Query, Vitest, and CodeQL while keeping the auth schema generator aligned with its runtime and preserving the runtime floor and two-day dependency cooldown. Thanks @dependabot.
- Authenticate ClawSweeper dispatch with short-lived GitHub OIDC tokens instead of stored App credentials, preserving independent webhook delivery and retryable intake failures.
- Run native macOS keyring compatibility on the Apple Silicon macOS 27 runner.
- Refresh React and Better Auth patch versions, keeping the auth schema generator aligned with the runtime and checking OAuth membership, failed writes, and session revocation against local D1 (thanks @vincentkoc).
- Refresh the Cloudflare Vitest plugin, Workers types, and Wrangler together while preserving the Node.js floor and two-day dependency cooldown.
- Upgrade the CLI secure-storage binding to keyring 2: unavailable or unreadable credentials now report an error instead of appearing absent. Explicit `--token` and `KRILLSWITCH_TOKEN` overrides bypass secure storage.
- Refresh Vite, Cloudflare test tooling, Wrangler, and Node.js types while preserving the existing runtime floor and dependency cooldown.
- Reject oversized segment context-key and flag variation arrays before parsing their entries, retaining the existing 500-key and 20-variation limits.

- Validate the application package version before creating release archives.

- Add signed-tag application releases and no-publish SDK rehearsals with retained tarballs, changelog notes, and checksums.

- Refresh Hono, Radix, Vite, Cloudflare tooling, and GitHub Actions within compatible versions while preserving the Node.js floor and two-day dependency cooldown.

- Use one shared autoreview installation from `openclaw/agent-skills`; repository entrypoints receive upstream fixes without copied helpers or tests.
- Refresh compatible application and development dependencies and CodeQL pins, keeping the Better Auth schema generator aligned with its runtime and preserving the Node.js floor and two-day dependency cooldown.
- Refresh workspace dependencies and GitHub Actions pins, including pnpm 11.24, Carapace 0.6.2, and Cloudflare's renamed Vitest plugin while retaining the two-day dependency release cooldown.

### Security

- Require Sharp 0.35.5 and source-map-js 1.2.2 to address GHSA-wq5f-xc86-pv6w and GHSA-68fv-2mgg-jv7q while preserving the dependency cooldown.
- Update Sharp to 0.35.4 and require the patched version in dependency overrides to address libheif advisory GHSA-rgj7-g3m4-5g8c.
- Require patched Undici 7.29.1 and 8.10.2 in tooling dependencies so exact transitive pins cannot block security updates; retain the two-day release cooldown.

## [v0.5.0] - 2026-07-30

### Added

- Let server-rendered React applications evaluate manifest-typed flags before rendering and hydrate with the same bootstrap values.

### Fixed

- Prevent touch interactions from leaving persistent hover tint on dashboard table rows.

## [v0.4.0] - 2026-07-29

### Added

- Serve OpenFeature Remote Evaluation Protocol (OFREP) single and bulk evaluations through the public Worker, including ETag and CORS support.
- Support negation, string, numeric, semantic-version, and date operators in flag and segment targeting rules.
- Stream configuration changes over server-sent events and let the React SDK opt in to immediate refetches when changes arrive.
- Mark flags as permanent, surface stale temporary flags in the dashboard, and scan source trees for flag-key references with the CLI.

### Fixed

- Keep dashboard navigation and layouts usable in mobile webviews, including safe-area spacing and compact rule controls.

## [v0.3.0] - 2026-07-29

### Added

- Complete Connect guidance with copyable SDK examples and live first-request status.

### Fixed

- Derive member roles consistently for Cloudflare Access identities and end Access sessions during sign-out.
- Keep the light dashboard hero legible and table scroll edges visually flat.

### Changed

- Update to Carapace v0.6.0, use its plain identity badges and theme-toggle primitive, and consume the canonical OKLCH application themes without a copied local palette.

## [v0.2.0] - 2026-07-29

### Added

- Production guardrail: saves and toggles in production require a confirm dialog with an audit comment; change-log entries carry optional operator comments end to end.
- Segments: reusable project-scoped audiences (pinned context keys plus attribute rules) referenced from any flag's targeting rules, with typed `segment` evaluation reasons.
- Flag archive lifecycle: archived flags leave the admin list but keep serving evaluations, with restore and full audit coverage.
- Usage analytics: per-environment eval counters and daily request series power SDK-freshness badges, a home usage chart, and per-project and per-flag sparklines.
- Webhooks: admin-managed URLs receive every change-log entry as JSON through a cursor-driven outbox drained after each mutation.
- Command palette (⌘K) over pages, projects, and flags; a Connect page with copyable curl/JavaScript eval snippets and a live first-request status; scoped log-stream viewers on project and flag pages; a tabbed Settings page.

### Changed

- The admin console now consumes the Carapace design system (`@openclaw/carapace`) as a dependency — tokens, themes, and components — with a collapsible navigation rail, the krillswitch brand mark, environment and variation color identity, inline flag toggles, copy-first keys, and a LaunchDarkly-density visual pass across every page.

## [v0.1.2] - 2026-07-27

### Fixed

- Update reusable Cloudflare Access policies through their account-level API so repeat admin deployments remain idempotent.

### Security

- Update React Router to 8.3.0 to resolve its RSC action CSRF bypass advisory.
- Accept verified Cloudflare Access JWTs as production dashboard identities so
  `switch.openclaw.ai` does not require a second GitHub OAuth login after the
  Access gate.
- Default the admin Cloudflare Access policy to the OpenClaw GitHub organization instead of the `openclaw.ai` email domain.

## [v0.1.1] - 2026-07-15

### Fixed

- Record access-token mint and revoke operations in the atomic audit trail without storing plaintext tokens.
- Honor CLI change-log limits and normalize configured API origins before appending request paths.
- Publish the dashboard and evaluation Worker through Cloudflare Custom Domains so their DNS records and certificates are managed automatically.

### Changed

- Update workspace and GitHub Actions dependencies, including TypeScript 7, React Router 8, and the Node.js 22.22 minimum required by the updated toolchain.
- Add the full Markdown documentation site at `krillswitch.com` with GitHub Pages deployment, searchable navigation, operator guides, SDK references, and production runbooks.
- Publish the repository under the MIT license with public source, contribution workflows, and GitHub-native security reporting.

### Security

- Update and override vulnerable transitive tooling dependencies so the workspace audit reports no known advisories.
- Enable real CodeQL analysis, secret scanning, push protection, and private vulnerability reporting for the public repository.

## [v0.1.0] - 2026-06-19

### Added

- Self-hosted feature flag evaluation on Cloudflare Workers with D1-backed
  configuration, in-isolate caching, ETags, and `Server-Timing` telemetry.
- An admin dashboard for projects, environments, flags, targeting rules,
  rollout variations, access tokens, role grants, and an append-only change
  log.
- Typed core evaluation and React SDK packages, plus a CLI for reading and
  managing flags, projects, and access credentials.
- Cloudflare deployment automation, Access provisioning, GitHub CI, CodeQL,
  Dependabot, stale issue management, and code ownership.

### Security

- Enforce that at least one administrator remains through D1 role-change
  guards and audited role updates.
- Scope Cloudflare Access provisioning to an exact application id and root
  hostname, rejecting ambiguous or path-scoped applications.
- Protect role-scoped API tokens, GitHub organization-derived viewer access,
  and Cloudflare Access service-token credentials.

### Changed

- Standardize local development, CI, and deployment commands on pnpm.

[Unreleased]: https://github.com/openclaw/krillswitch/compare/v0.7.0...HEAD
[v0.7.0]: https://github.com/openclaw/krillswitch/compare/v0.6.5...v0.7.0
[v0.6.5]: https://github.com/openclaw/krillswitch/compare/v0.6.4...v0.6.5
[v0.6.4]: https://github.com/openclaw/krillswitch/compare/v0.6.3...v0.6.4
[v0.6.3]: https://github.com/openclaw/krillswitch/compare/v0.6.2...v0.6.3
[v0.6.2]: https://github.com/openclaw/krillswitch/compare/v0.6.1...v0.6.2
[v0.6.1]: https://github.com/openclaw/krillswitch/compare/v0.6.0...v0.6.1
[v0.6.0]: https://github.com/openclaw/krillswitch/compare/v0.5.0...v0.6.0
[v0.5.0]: https://github.com/openclaw/krillswitch/compare/v0.4.0...v0.5.0
[v0.4.0]: https://github.com/openclaw/krillswitch/compare/v0.3.0...v0.4.0
[v0.3.0]: https://github.com/openclaw/krillswitch/compare/v0.2.0...v0.3.0
[v0.2.0]: https://github.com/openclaw/krillswitch/releases/tag/v0.2.0
[v0.1.2]: https://github.com/openclaw/krillswitch/releases/tag/v0.1.2
[v0.1.1]: https://github.com/openclaw/krillswitch/releases/tag/v0.1.1
[v0.1.0]: https://github.com/openclaw/krillswitch/releases/tag/v0.1.0
