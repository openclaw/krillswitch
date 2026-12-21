import {
  type EvalContext,
  type EvalResponseBody,
  evaluateFlag,
  type FlagConfig,
  type SegmentMap,
} from "@openclaw/krillswitch-core";
import type { Context } from "hono";
import { z } from "zod";

export const evalRequestSchema = z.object({
  context: z.object({
    key: z.string().min(1),
    attributes: z
      .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
      .optional(),
  }),
});

export function evaluateFlags(
  config: { flags: FlagConfig[]; segments: SegmentMap },
  context: EvalContext,
): EvalResponseBody["flags"] {
  const flags: EvalResponseBody["flags"] = {};
  for (const flag of config.flags) {
    flags[flag.key] = evaluateFlag(flag, context, config.segments);
  }
  return flags;
}

// Native and OFREP bulk responses use the same cache policy with different flag shapes.
export function conditionalEvalResponse(
  c: Context,
  flags: EvalResponseBody["flags"] | unknown[],
) {
  const serialized = JSON.stringify({ flags });
  const etag = evalBodyEtag(serialized);
  c.header("Cache-Control", "private, no-store");
  c.header("ETag", etag);
  if (matchesEtag(c.req.header("if-none-match"), etag))
    return c.body(null, 304);
  c.header("content-type", "application/json");
  return c.body(serialized, 200);
}

/** Weak ETag over the serialized response so idle polls can 304. */
function evalBodyEtag(serializedBody: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < serializedBody.length; i++) {
    hash ^= serializedBody.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `W/"${(hash >>> 0).toString(16)}"`;
}

export function bearerToken(
  authorization: string | undefined,
): string | undefined {
  const match = /^Bearer\s+(.+)$/i.exec(authorization ?? "");
  const token = match?.[1]?.trim();
  return token && token.length > 0 ? token : undefined;
}

function matchesEtag(header: string | undefined, etag: string): boolean {
  return (
    header
      ?.split(",")
      .map((value) => value.trim())
      .some((value) => value === "*" || value === etag) ?? false
  );
}

export async function recordEvalStats(
  db: D1Database,
  environmentId: string,
): Promise<void> {
  try {
    const day = Math.floor(Date.now() / 86_400_000);
    await db.batch([
      db
        .prepare(
          "UPDATE environments SET eval_count = eval_count + 1, last_eval_at = ? WHERE id = ?",
        )
        .bind(Date.now(), environmentId),
      db
        .prepare(
          "INSERT INTO eval_stats_daily (environment_id, day, count) VALUES (?, ?, 1) ON CONFLICT(environment_id, day) DO UPDATE SET count = count + 1",
        )
        .bind(environmentId, day),
    ]);
  } catch {
    // Stats must never fail an eval; the next request tries again.
  }
}
