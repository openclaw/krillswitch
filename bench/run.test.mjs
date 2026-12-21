import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { measureLoad } from "./latency.mjs";

test("the default probe uses the local Worker port", async (t) => {
  const config = readFileSync(
    new URL("../apps/api/wrangler.jsonc", import.meta.url),
    "utf8",
  );
  const port = config.match(/"port"\s*:\s*(\d+)/)?.[1];
  assert.ok(port);
  const saved = process.env.TARGET_URL;
  delete process.env.TARGET_URL;
  t.after(() => {
    if (saved !== undefined) process.env.TARGET_URL = saved;
  });
  const stop = new Error("stop after the probe");
  const probe = t.mock.method(globalThis, "fetch", async () => {
    throw stop;
  });
  await assert.rejects(import("./run.mjs"), (error) => error === stop);
  assert.equal(
    probe.mock.calls[0].arguments[0],
    `http://localhost:${port}/v1/eval`,
  );
});

test("sustained p95 uses the 95th ranked response, including sub-millisecond samples", async () => {
  const stream = new EventEmitter();
  const run = Object.assign(
    Promise.resolve({ latency: { p97_5: 50, p99: 50 } }),
    { on: stream.on.bind(stream) },
  );
  const done = measureLoad(run);
  for (const ms of [50, 50, 50, 50, 50, 1, ...Array(94).fill(0.2)]) {
    stream.emit("response", {}, 200, 100, ms);
  }
  assert.equal((await done).p95, 1);
});

test("no completed requests have no measured percentile", async () => {
  const stream = new EventEmitter();
  const run = Object.assign(Promise.resolve({}), {
    on: stream.on.bind(stream),
  });
  assert.equal((await measureLoad(run)).p95, null);
});
