import { SELF } from "cloudflare:test";
import { env } from "cloudflare:workers";
import seedSql from "../seed/seed.sql?raw";

export const BASE = "http://localhost";
export const DEV_EVAL_KEY = "ks_clawhub_development_local";

// The local D1 seed contains one statement per line.
export async function applySeed(): Promise<void> {
  const statements = seedSql
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("--"));
  for (const statement of statements) {
    await env.DB.prepare(statement).run();
  }
}

export async function loginResponse(persona: string): Promise<{
  response: Response;
  cookie: string;
}> {
  const response = await SELF.fetch(`${BASE}/admin/dev-login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ persona }),
  });
  const cookie = response.headers
    .getSetCookie()
    .map((entry) => entry.split(";")[0])
    .join("; ");
  return { response, cookie };
}

export async function devLogin(persona: string): Promise<string> {
  const { response, cookie } = await loginResponse(persona);
  if (!response.ok || !cookie)
    throw new Error(
      `Failed to sign in test persona ${persona} (${response.status})`,
    );
  return cookie;
}

export function jsonInit(cookie: string, method: string, body?: unknown) {
  return {
    method,
    headers: { cookie, "content-type": "application/json" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  };
}
