---
title: CLI
description: Operate KrillSwitch from a terminal or coding agent with stable JSON output.
---

# CLI

## Build and run

The CLI is private. Build it from the workspace root. On macOS or Linux, put
`~/.local/bin` on your shell’s startup `PATH` and create the link once. The
same link works after rebuilding and in new shells.

```sh
pnpm --dir packages/cli build
mkdir -p "$HOME/.local/bin"
ln -s "$PWD/packages/cli/dist/index.js" "$HOME/.local/bin/krillswitch"
krillswitch --help
krillswitch --version
```

You can also run `node packages/cli/dist/index.js --help` directly.
`--version` (or `-v`) prints the application version embedded at build time.

Management commands accept `--json` for scripts. Errors exit nonzero and diagnostics go to stderr. Interactive commands can prompt for missing project and environment keys.

## Onboard

Mint an editor or viewer token in the dashboard, then store it in OS secure storage:

```sh
krillswitch onboard \
  --base-url https://switch.openclaw.ai \
  --token ksat_...
```

Non-secret settings live in `~/.krillswitch.json`. The token lives in macOS Keychain, Windows Credential Manager, or the Linux keyring.

With `onboard --json`, stdout contains only the JSON result on success and
stays empty on failure. Interactive prompts go to stderr. When piping input,
provide each missing value on its own line, URL first and then token.

## Common commands

```sh
krillswitch projects list --json
krillswitch refs . -p clawhub -e development --json
krillswitch flags list -p clawhub -e production --json
krillswitch flags get souls -p clawhub -e production --json
krillswitch flags toggle souls -p clawhub -e production --off --json
krillswitch eval -p clawhub -e production -k user-123 --attr role=admin --json
krillswitch log tail --project clawhub --limit 75 --json
```

`refs [dir]` scans a source tree for the environment’s flag keys. It defaults to the current directory.

For `flags create`, repeat `--variation` to define the values in order. Both `--default-index` and `--off-index` are zero-based. They default to the first and last variation respectively.

Use `krillswitch completion install zsh`, `bash`, or `fish` for persistent shell completion.

## Configuration precedence

Token: command flag → `KRILLSWITCH_TOKEN` → secure-storage reference → legacy plaintext config.

An explicit `--token` or `KRILLSWITCH_TOKEN` skips secure storage entirely,
so either override works even when the saved keychain is unavailable.

Base URL: command flag → `KRILLSWITCH_URL` → config file → `http://localhost:8799`.

API requests, including response-body reads, abort after 30 seconds. Set `KRILLSWITCH_TIMEOUT_MS` to a decimal integer from `1` to `2147483647` to use a different deadline in milliseconds, or `0` to disable it and retain the previous unlimited wait. Existing slow API or Cloudflare Access paths may need a higher value after upgrading. Invalid values are reported as configuration errors. A timeout does not mean a mutation was rolled back; check its result before retrying.

Changing the stored base URL without a new token clears the old token reference. This prevents a credential minted for one origin from being sent to another.

## Cloudflare Access

The production admin host also requires a Cloudflare Access service token for non-browser automation:

```sh
export KRILLSWITCH_CF_ACCESS_CLIENT_ID=...
export KRILLSWITCH_CF_ACCESS_CLIENT_SECRET=...
krillswitch projects list --json
```

Those credentials satisfy only the edge gate. KrillSwitch still requires a valid editor or viewer access token.

## Roles

Viewer tokens read flags, projects, environments, and the change log. Editor tokens can also create and change flags. Tokens cannot create projects, manage environments, rotate eval keys, grant roles, or mint admin authority.

See [Access tokens](access-tokens.md) and [Auth and roles](auth-and-roles.md).
