import { createInterface } from "node:readline/promises";
import type { Readable, Writable } from "node:stream";
import { KrillswitchClient } from "../client";
import { configPathFromEnv, resolveConfig, writeConfigFile } from "../config";
import {
  type CredentialStore,
  normalizeBaseUrl,
  systemCredentialStore,
  tokenReferenceForBaseUrl,
} from "../credentials";
import { CliUsageError } from "../errors";
import type { OnboardOptions } from "../options";
import { printJson, printKeyValues, wantsJson } from "../output";

type OnboardIo = {
  stdin: Readable;
  stdout: Writable;
  stderr?: Writable;
};

type RawModeInput = Readable & {
  isRaw: boolean;
  setRawMode(mode: boolean): void;
};

// The krill-toggle mark rendered from the logo art (body + legs on the left,
// the switch track with the round knob as the gap on the right).
const KRILL_ART = [
  "",
  "   ▄▄",
  "     ▀██▄▄▄▄▄▄▄",
  "  ▄▄    ▀▀██████      ▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄",
  "   ▀▀▀███████████▄▄      ▀▀███████████████████████████████▄▄",
  " ▄▄▄▄▄███████████████▄   ▄▄   ▀▀█████████████████▀▀     ▀▀███▄",
  "   ▀█████████  ████████  ██▄ ▄▄▄ ▀▀████████████▀           ▀██▄",
  "   █████████████████████  ██  ███   ▀▀████████▀              ██▄",
  "   █████████████████████  ██  ████  ▄  ▀██████               ███",
  "   ██████▀█████████████  ▄██  ████  ██▄  ▀████               ███",
  "   ▀███▀ ▄██▀ ███▀████▀  ██▀ ▄████  ███▄   ▀██▄             ▄██▀",
  "    ▀██ ███▀ ███▀ ████  ▀██▄▄█████ ▄████  ▄  ▀█▄           ▄██▀",
  "     ▀▀ ███ ████ ████▀ ▄█████▀███ ▄█▀▀▀▀  ██▄  ▀█▄▄▄   ▄▄▄███▀",
  "        ▀██ ████ ▀█  ▄███▀▀ ▄▄████████▄  ▄  ▀    █████████▀▀",
  "",
  "   krillswitch · feature flags, straight from your terminal",
  "",
];

export async function onboard(
  options: OnboardOptions,
  env: Record<string, string | undefined>,
  credentialStore: CredentialStore = systemCredentialStore,
  io: OnboardIo = { stdin: process.stdin, stdout: process.stdout },
): Promise<void> {
  if (!wantsJson(options)) {
    io.stdout.write(`${KRILL_ART.join("\n")}\n`);
  }
  // An explicit token override avoids reading the old account from secure storage.
  const existing = await resolveConfig({ baseUrl: undefined, token: "" }, env);
  const prompted = await promptOnboardOptions(options, existing.baseUrl, io);
  const baseUrl = normalizeBaseUrl(prompted.baseUrl);
  const token = prompted.token;
  if (token.trim() === "") {
    throw new CliUsageError("onboard needs an access token");
  }

  if (!options.skipVerify) {
    await new KrillswitchClient({
      baseUrl,
      token,
      accessClientId: existing.accessClientId,
      accessClientSecret: existing.accessClientSecret,
      accessOrigin: existing.accessOrigin,
    }).request("/admin/projects");
  }

  const tokenRef = tokenReferenceForBaseUrl(baseUrl);
  await credentialStore.setToken(tokenRef, token);
  const configPath = configPathFromEnv(env);
  writeConfigFile(configPath, { baseUrl, tokenRef });

  if (wantsJson(options)) {
    printJson({ configPath, baseUrl, tokenRef }, io.stdout);
    return;
  }
  printKeyValues(
    "Onboarding complete",
    [
      ["api", baseUrl],
      ["config", configPath],
      ["token", "OS secure storage"],
    ],
    { output: io.stdout },
  );
}

async function promptOnboardOptions(
  options: OnboardOptions,
  defaultBaseUrl: string,
  io: OnboardIo,
): Promise<{ baseUrl: string; token: string }> {
  if (options.baseUrl && options.token) {
    return { baseUrl: options.baseUrl, token: options.token };
  }

  if (!supportsRawMode(io.stdin)) {
    const answers = await readBufferedLines(io.stdin);
    let answerIndex = 0;
    let baseUrl = options.baseUrl;
    if (!baseUrl) {
      if (!wantsJson(options))
        io.stdout.write(`Krillswitch URL (${defaultBaseUrl}): `);
      baseUrl = answerOrDefault(answers[answerIndex], defaultBaseUrl);
      answerIndex += 1;
    }
    let token = options.token;
    if (!token) {
      if (!wantsJson(options)) io.stdout.write("Access token: ");
      token = answers[answerIndex]?.trim() ?? "";
    }
    return { baseUrl, token };
  }

  const output = wantsJson(options) ? (io.stderr ?? process.stderr) : io.stdout;
  return {
    baseUrl:
      options.baseUrl ??
      (await promptText(io.stdin, output, "Krillswitch URL", defaultBaseUrl)),
    token: options.token ?? (await promptSecret(io.stdin, output)),
  };
}

async function readBufferedLines(input: Readable): Promise<string[]> {
  const chunks: Buffer[] = [];
  for await (const chunk of input) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
  }
  return Buffer.concat(chunks).toString("utf8").split(/\r?\n/);
}

function answerOrDefault(
  answer: string | undefined,
  defaultValue: string,
): string {
  const trimmed = answer?.trim() ?? "";
  return trimmed === "" ? defaultValue : trimmed;
}

async function promptText(
  input: Readable,
  output: Writable,
  label: string,
  defaultValue: string,
): Promise<string> {
  const rl = createInterface({ input, output });
  try {
    return answerOrDefault(
      await rl.question(`${label} (${defaultValue}): `),
      defaultValue,
    );
  } finally {
    rl.close();
  }
}

async function promptSecret(
  input: RawModeInput,
  output: Writable,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const chars: string[] = [];
    const wasRaw = input.isRaw;

    const finish = () => {
      cleanup();
      output.write("\n");
      resolve(chars.join("").trim());
    };
    const abort = () => {
      cleanup();
      output.write("\n");
      reject(new CliUsageError("onboard cancelled"));
    };
    const onData = (chunk: Buffer | string) => {
      for (const char of chunk.toString("utf8")) {
        if (char === "\u0003") {
          abort();
          return;
        }
        if (char === "\r" || char === "\n") {
          finish();
          return;
        }
        if (char === "\u007f") {
          if (chars.pop() !== undefined) {
            output.write("\b \b");
          }
          continue;
        }
        chars.push(char);
        output.write("*");
      }
    };
    const cleanup = () => {
      input.off("data", onData);
      input.setRawMode(wasRaw);
      input.pause();
    };

    output.write("Access token: ");
    input.setRawMode(true);
    input.resume();
    input.on("data", onData);
  });
}

function supportsRawMode(input: Readable): input is RawModeInput {
  return "setRawMode" in input && typeof input.setRawMode === "function";
}
