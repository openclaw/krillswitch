// Autocannon reports p97.5 and p99 but omits p95. Keep one count per
// whole millisecond so long runs do not retain every response.
export async function measureLoad(run) {
  const counts = new Map();
  let total = 0;
  run.on("response", (_client, _status, _bytes, elapsed) => {
    const ms = Math.floor(elapsed);
    counts.set(ms, (counts.get(ms) ?? 0) + 1);
    total++;
  });
  const load = await run;
  let rank = Math.ceil(total * 0.95);
  for (const ms of [...counts.keys()].sort((a, b) => a - b)) {
    rank -= counts.get(ms);
    if (rank <= 0) return { load, p95: ms };
  }
  return { load, p95: null };
}
