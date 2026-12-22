# @openclaw/krillswitch-cli

Manage feature flags from the terminal. The CLI is private. Build it from the workspace root. On macOS or Linux, put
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

## Auth and base URL

Mint a role-scoped token in the dashboard (Access → Access tokens; editor or
viewer). Then onboard once:

```sh
krillswitch onboard \
  --base-url http://localhost:8799 \
  --token ksat_...
```

`onboard` writes non-secret settings to `~/.krillswitch.json` and stores the
access token in OS secure storage (macOS Keychain, Windows Credential Manager,
or the Linux keyring).

With `onboard --json`, stdout contains only the JSON result on success and
stays empty on failure. Interactive prompts go to stderr. When piping input,
provide each missing value on its own line, URL first and then token.

To inspect or change the stored CLI config later:

```sh
krillswitch config show
krillswitch config set --base-url http://localhost:8799
krillswitch config set --token ksat_...
krillswitch config set --base-url https://krill.example --token ksat_...
```

Changing `--base-url` without a new `--token` clears any token reference tied
to the previous URL. This avoids sending a token minted for one API to another
API by accident.

You can still override settings for one command, in precedence order:

1. `--token <ksat_…>`
2. `KRILLSWITCH_TOKEN` env var
3. OS secure storage reference from `~/.krillswitch.json`
4. Legacy `~/.krillswitch.json` plaintext token

The base URL resolves `--base-url` > `KRILLSWITCH_URL` > config file > the local
default `http://localhost:8799`.

API requests, including response-body reads, time out after 30 seconds by
default. Set `KRILLSWITCH_TIMEOUT_MS` to a decimal integer from `0` through
`2147483647` to change the deadline in milliseconds; `0` restores unlimited
waits. Slow API or Cloudflare Access paths may need a higher value after
upgrading. Invalid values fail as configuration errors. A timed-out mutation
may already have completed; check its result before retrying.

When the admin hostname is behind Cloudflare Access, non-browser automation
also needs an Access service token. Keep those credentials in the environment;
they are deliberately not written to `~/.krillswitch.json`.

```sh
export KRILLSWITCH_CF_ACCESS_CLIENT_ID=...
export KRILLSWITCH_CF_ACCESS_CLIENT_SECRET=...
```

The client sends those credentials only to `https://switch.openclaw.ai`. Set
`KRILLSWITCH_CF_ACCESS_ORIGIN=https://admin.example.com` before using a
different HTTPS Access hostname.

```sh
krillswitch projects list \
  --base-url http://localhost:8799 \
  --token ksat_... \
  --json
```

## Shell completion

Install tab completion for commands, subcommands, and options:

```sh
krillswitch completion install zsh
```

Then open a new shell. For bash or fish:

```sh
krillswitch completion install bash
krillswitch completion install fish
```

If you only want to enable completion for the current shell session:

```sh
eval "$(krillswitch completion zsh)"
```

For bash or fish in the current session:

```sh
eval "$(krillswitch completion bash)"
krillswitch completion fish | source
```

Once enabled, examples like `krillswitch li<Tab>` and
`krillswitch flags l<Tab>` complete to `list`.

## Commands

```text
onboard            [--base-url <url>] [--token <ksat_...>] [--skip-verify]
config show
config set         [--base-url <url>] [--token <ksat_...>]
projects list
refs               [dir] --project <key> --env <key>
list               <project> <env>
flags list         <project> <env>
flags get <key>    --project <key> --env <key>
flags toggle <key> --project <key> --env <key> --on|--off
flags create <key> --project <key> --kind <boolean|string|number|json>
                   [--name <name>] [--variation <v> ...] [--enabled]
                   [--default-index <n>] [--off-index <n>]
flags targeting set <key> --project <key> --env <key> --targeting '<json>'
eval               --project <key> --env <key> --key <contextKey> [--attr k=v ...]
log tail           [--flag <key>] [--project <key>] [--limit <n>]
completion         <zsh|bash|fish>
completion install <zsh|bash|fish>
```

Use `-p` for `--project`, `-e` for `--env` and `-k` for `--key`. Management
commands accept `--json` for machine-readable output. Variation indices start
at zero. The default is the first variation and the off value is the last
unless you specify the corresponding index.

`refs` looks for flag keys in a source tree. The directory defaults to `.`.

When a command needs a project or environment and you leave it out, an
interactive terminal prompts from the live choices. Non-interactive runs print
the available keys and the exact usage instead.

### Roles

Tokens are `editor` or `viewer` (never admin). Viewer tokens read everything
and are refused on every mutation. Admin-only actions (role grants, projects,
environments, key rotation) stay in the dashboard.

### Targeting spec

`flags targeting set` replaces the environment's targeting from a JSON spec,
referencing variations by their index in `flags get`:

```sh
krillswitch flags targeting set souls -p clawhub -e production --targeting '{
  "allowlist": [{ "variationIndex": 0, "contextKeys": ["12345"] }],
  "rules":     [{ "variationIndex": 0, "attribute": "role", "values": ["admin"] }],
  "split":     [{ "variationIndex": 0, "weight": 50 }, { "variationIndex": 1, "weight": 50 }]
}'
```

Omitted keys clear that dimension. Read `flags get --json` first if you want to
preserve existing rules. Split weights must sum to 100.

## Exit codes

- `0` success
- `1` failure (auth, forbidden, validation, unreachable service, or usage error)

## Agent loop

A no-browser agent can drive the full cycle:

```sh
krillswitch flags list -p clawhub -e development --json
krillswitch flags toggle souls -p clawhub -e development --off --json
krillswitch eval -p clawhub -e development -k some-user --json   # verify the flip
krillswitch log tail --flag souls --json                          # confirm attribution
```
