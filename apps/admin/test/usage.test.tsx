// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DAY_MS, Sparkline, usageSeries } from "../src/components/Sparkline";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("buckets only matching traffic and draws the endpoint at the final count", () => {
  const day = 20000;
  vi.spyOn(Date, "now").mockReturnValue(day * DAY_MS);
  const row = { day, projectKey: "demo", environmentKey: "dev", count: 2 };
  const counts = usageSeries(
    [
      row,
      { ...row, day: day - 1, count: 4 },
      { ...row, day: day - 3 },
      { ...row, environmentKey: "prod" },
    ],
    3,
    (stat) => stat.environmentKey === "dev",
  );
  expect(counts).toEqual([0, 4, 2]);
  const { container } = render(
    <Sparkline counts={counts} width={90} height={16} label="Requests" />,
  );
  expect(container.querySelector("path")?.getAttribute("d")).toBe(
    "M0 14 H30 V4 H60 V9 H90",
  );
  expect(container.querySelector("rect")?.getAttribute("y")).toBe("7");
});
