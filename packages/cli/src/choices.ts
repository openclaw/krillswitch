import type { Readable, Writable } from "node:stream";
import { isCancel, select } from "@clack/prompts";
import { CliError, flagsBase, type KrillswitchClient } from "./client";
import { CliUsageError } from "./errors";

type ChoiceIo = {
  stdin: Readable;
  stdout: Writable;
};

type Choice = {
  key: string;
  name?: string | null;
};

type ChoiceInput = {
  commandName: string;
  syntax: string;
  json: boolean;
  io: ChoiceIo;
};

type ProjectInput = ChoiceInput & { project: string | undefined };
type ProjectEnvInput = ProjectInput & { env: string | undefined };
type FixedChoiceInput = ChoiceInput & {
  missingOption: string;
  label: string;
  choices: Choice[];
};

export async function resolveProjectChoice(
  client: KrillswitchClient,
  input: ProjectInput,
  missingOption = "--project",
): Promise<string> {
  if (input.project) return input.project;

  const { projects } = await fetchChoices(input.syntax, () =>
    client.request<{ projects: Choice[] }>("/admin/projects"),
  );
  return chooseOrExplain(input, missingOption, "project", projects);
}

export async function resolveProjectEnvChoice(
  client: KrillswitchClient,
  input: ProjectEnvInput,
): Promise<{ project: string; env: string }> {
  const project = await resolveProjectChoice(
    client,
    input,
    !input.project && !input.env ? "--project and --env" : "--project",
  );
  if (input.env) return { project, env: input.env };

  const { environments } = await fetchChoices(
    input.syntax,
    () =>
      client.request<{ environments: Choice[] }>(
        `/admin/projects/${encodeURIComponent(project)}`,
      ),
    `for ${project}`,
  );
  const env = await chooseOrExplain(
    input,
    "--env",
    `environment for ${project}`,
    environments,
  );
  return { project, env };
}

export async function resolveFlagChoice(
  client: KrillswitchClient,
  input: ChoiceInput & {
    project: string;
    env: string;
    flagKey: string | undefined;
  },
): Promise<string> {
  if (input.flagKey) return input.flagKey;

  const { flags } = await fetchChoices(
    input.syntax,
    () => client.request<{ flags: Choice[] }>(flagsBase(input)),
    `in ${input.project}/${input.env}`,
  );
  return chooseOrExplain(
    input,
    "<key>",
    `flag in ${input.project}/${input.env}`,
    flags,
  );
}

export async function resolveFixedChoice(
  input: FixedChoiceInput,
): Promise<string> {
  if (!input.json && isInteractive(input.io)) {
    return promptChoice(input.io, input.label, input.choices);
  }
  throw new CliUsageError(
    [
      `${input.commandName} needs ${input.missingOption}`,
      `Available ${pluralize(input.label)}: ${input.choices.map((choice) => choice.key).join(", ")}`,
      `Usage: ${input.syntax}`,
    ].join("\n"),
  );
}

async function fetchChoices<T>(
  syntax: string,
  fetcher: () => Promise<T>,
  labelSuffix = "",
): Promise<T> {
  try {
    return await fetcher();
  } catch (error: unknown) {
    if (error instanceof CliError) {
      const failure = choiceLookupFailure({
        syntax,
        labelSuffix,
        cause: error.message,
      });
      throw new CliUsageError(failure.lines.join("\n"), failure.title);
    }
    throw error;
  }
}

function choiceLookupFailure(input: {
  syntax: string;
  labelSuffix: string;
  cause: string;
}): { title: string; lines: string[] } {
  if (input.cause.startsWith("could not reach krillswitch at ")) {
    const baseUrl = input.cause.slice("could not reach krillswitch at ".length);
    return {
      title: "API unavailable",
      lines: [
        `Could not reach krillswitch at ${baseUrl}.`,
        "Run: krillswitch onboard",
        `Or:  ${input.syntax} --base-url <url>`,
      ],
    };
  }
  if (input.cause.startsWith("no access token:")) {
    return {
      title: "No access token",
      lines: [
        "No access token is configured.",
        "Run: krillswitch onboard",
        `Or:  ${input.syntax} --token <ksat_...>`,
      ],
    };
  }
  return {
    title: "Cannot choose options",
    lines: [
      `Could not list choices${input.labelSuffix ? ` ${input.labelSuffix}` : ""}: ${input.cause}`,
      "Run: krillswitch onboard",
      `Or:  ${input.syntax} --base-url <url> --token <ksat_...>`,
    ],
  };
}

async function chooseOrExplain(
  input: ChoiceInput,
  missingOption: string,
  label: string,
  choices: Choice[],
): Promise<string> {
  if (choices.length === 0) {
    throw new CliUsageError(
      [
        `${input.commandName} needs ${missingOption}`,
        `No ${label}s found.`,
        `Usage: ${input.syntax}`,
      ].join("\n"),
    );
  }

  const [onlyChoice] = choices;
  if (choices.length === 1 && onlyChoice) {
    return onlyChoice.key;
  }

  return resolveFixedChoice({ ...input, missingOption, label, choices });
}

async function promptChoice(
  io: ChoiceIo,
  label: string,
  choices: Choice[],
): Promise<string> {
  const selected = await select({
    message: choiceTitle(label),
    options: choices.map((choice) => ({
      value: choice.key,
      label: choiceLabel(choice),
    })),
    input: io.stdin,
    output: io.stdout,
    maxItems: 8,
    withGuide: true,
  });
  if (isCancel(selected)) {
    throw new CliUsageError(`${choiceTitle(label)} selection cancelled`);
  }
  io.stdout.write("\n");
  return selected;
}

function choiceTitle(label: string): string {
  if (label.startsWith("environment for ")) {
    return "Environment";
  }
  if (label.startsWith("flag in ")) {
    return "Flag";
  }
  return `${label.charAt(0).toUpperCase()}${label.slice(1)}`;
}

function choiceLabel(choice: Choice): string {
  if (!choice.name) return choice.key;
  return `${choice.key}  ${choice.name}`;
}

function pluralize(label: string): string {
  if (label.startsWith("environment for ")) {
    return label.replace("environment", "environments");
  }
  if (label.startsWith("flag in ")) {
    return label.replace("flag", "flags");
  }
  return `${label}s`;
}

function isInteractive(io: ChoiceIo): boolean {
  return (
    Reflect.get(io.stdin, "isTTY") === true &&
    Reflect.get(io.stdout, "isTTY") === true
  );
}
