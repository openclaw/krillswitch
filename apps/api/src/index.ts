import { Hono } from "hono";
import { cors } from "hono/cors";
import { adminRoutes } from "./admin/routes";
import { createAuth } from "./auth/auth";
import { isDevPersonaAuthEnabled } from "./auth/devAuth";
import { getEnvironmentConfig } from "./configCache";
import {
  bearerToken,
  conditionalEvalResponse,
  evalRequestSchema,
  evaluateFlags,
  recordEvalStats,
} from "./evalShared";
import { ofrepRoutes } from "./ofrep";
import { streamRoutes } from "./stream";

type Bindings = {
  DB: D1Database;
  ASSETS: Fetcher;
  BETTER_AUTH_SECRET?: string;
  BETTER_AUTH_URL?: string;
  DEV_AUTH_ENABLED?: string;
  BOOTSTRAP_ADMIN_EMAIL?: string;
};

const PUBLIC_EVAL_HOST = "flags.openclaw.ai";
const ADMIN_HOST = "switch.openclaw.ai";
const PUBLIC_EVAL_PATH = "/v1/eval";
// OpenFeature Remote Evaluation Protocol lives on the same public
// evaluation trust boundary as /v1/eval.
const OFREP_PREFIX = "/ofrep/";
// SSE change signal; GET because EventSource cannot POST.
const PUBLIC_STREAM_PATH = "/v1/stream";

const app = new Hono<{ Bindings: Bindings }>();

// Production has two distinct trust boundaries. Keep the public evaluation
// hostname from reaching admin routes or dashboard assets before Cloudflare
// Access has a chance to protect the dashboard hostname.
app.use("*", async (c, next) => {
  const hostname = new URL(c.req.url).hostname;
  const isStreamPath = c.req.path === PUBLIC_STREAM_PATH;
  const isEvalPath =
    c.req.path === PUBLIC_EVAL_PATH ||
    c.req.path.startsWith(OFREP_PREFIX) ||
    isStreamPath;
  const isPublicEvalRequest =
    isEvalPath &&
    (c.req.method === "OPTIONS" ||
      c.req.method === (isStreamPath ? "GET" : "POST"));
  if (
    (hostname === PUBLIC_EVAL_HOST && !isPublicEvalRequest) ||
    (hostname === ADMIN_HOST && isEvalPath)
  ) {
    return c.json({ error: "not_found" }, 404);
  }
  await next();
});

// Evaluation keys are public. Expose the headers browsers need for conditional polls.
const evalCors = cors({
  origin: "*",
  allowHeaders: ["authorization", "content-type", "if-none-match"],
  exposeHeaders: ["ETag", "Server-Timing"],
  maxAge: 86_400,
});
app.use("/v1/*", evalCors);
app.use("/ofrep/*", evalCors);

// better-auth owns /api/auth/* (session lookup, sign-out, future providers).
app.on(["GET", "POST"], "/api/auth/*", (c) => {
  const auth = createAuth(c.env, {
    devPersonasAllowed: isDevPersonaAuthEnabled(c.env, c.req.url),
  });
  return auth.handler(c.req.raw);
});

app.route("/admin", adminRoutes);
app.route("/ofrep", ofrepRoutes);
app.route("/", streamRoutes);

app.post(PUBLIC_EVAL_PATH, async (c) => {
  const requestStart = performance.now();
  const evalKey = bearerToken(c.req.header("authorization"));
  if (!evalKey) {
    return c.json({ error: "missing_eval_key" }, 401);
  }

  const configStart = performance.now();
  const { config, source } = await getEnvironmentConfig(c.env.DB, evalKey);
  const configMs = performance.now() - configStart;
  if (!config) {
    return c.json({ error: "invalid_eval_key" }, 401);
  }

  const parsed = evalRequestSchema.safeParse(
    await c.req.json().catch(() => null),
  );
  if (!parsed.success) {
    return c.json({ error: "invalid_request" }, 400);
  }
  const { context } = parsed.data;

  // No I/O below: in-isolate timers only advance on I/O, so a 0ms eval
  // duration is itself evidence the hot path never left the isolate.
  const evalStart = performance.now();
  const flags = evaluateFlags(config, context);
  const evalMs = performance.now() - evalStart;

  c.header(
    "Server-Timing",
    [
      `cache;desc=${source === "cache" ? "hit" : "miss"}`,
      `config;dur=${configMs.toFixed(3)}`,
      `eval;dur=${evalMs.toFixed(3)}`,
      `total;dur=${(performance.now() - requestStart).toFixed(3)}`,
    ].join(", "),
  );

  // SDK freshness bookkeeping happens after the response; a lost write only
  // understates the count.
  c.executionCtx.waitUntil(recordEvalStats(c.env.DB, config.environmentId));

  return conditionalEvalResponse(c, flags);
});

// `run_worker_first` lets the hostname policy above protect static assets.
// The configured Assets binding retains Cloudflare's SPA fallback behavior.
app.all("*", async (c) => {
  if (c.req.method !== "GET" && c.req.method !== "HEAD") {
    return c.json({ error: "not_found" }, 404);
  }
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;
