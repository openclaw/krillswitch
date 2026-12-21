// @vitest-environment jsdom
/// <reference types="vitest/jsdom" />
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { ChangeLogPage } from "../src/pages/ChangeLogPage";
import { ConnectPage } from "../src/pages/ConnectPage";
import { SignIn } from "../src/pages/SignIn";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function client() {
  const cache = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: false } },
  });
  cache.setQueryData(["project-options"], {
    projects: [{ key: "demo", name: "Demo" }],
  });
  return cache;
}

it.each([
  ["https://switch.openclaw.ai", "https://flags.openclaw.ai"],
  ["http://localhost:8799", "http://localhost:8799"],
  ["https://flags.example", "https://flags.example"],
])("uses the evaluation origin in both snippets on %s", (origin, expected) => {
  const cache = client();
  cache.setQueryData(["project", "demo"], {
    environments: [{ id: "env-dev", key: "dev", name: "Development" }],
  });
  const previous = window.location.href;
  jsdom.reconfigure({ url: origin });
  try {
    const { container } = render(
      <QueryClientProvider client={cache}>
        <ConnectPage
          me={{
            user: { id: "1", name: "Demo", email: "demo@example.com" },
            role: "viewer",
            signOutUrl: null,
          }}
        />
      </QueryClientProvider>,
    );
    const snippets = [...container.querySelectorAll("pre code")].slice(0, 2);
    expect(snippets).toHaveLength(2);
    for (const snippet of snippets)
      expect(snippet.textContent).toContain(`${expected}/v1/eval`);
  } finally {
    jsdom.reconfigure({ url: previous });
  }
});

function Location() {
  return <output data-testid="path">{useLocation().search}</output>;
}

it("clears both change-log filters and pagination in one navigation", async () => {
  const cache = client();
  vi.stubGlobal("fetch", async () =>
    Response.json({ entries: [], flags: [], total: 0 }),
  );
  render(
    <QueryClientProvider client={cache}>
      <MemoryRouter
        initialEntries={["/changelog?project=demo&flag=banner&page=2&keep=1"]}
      >
        <ChangeLogPage />
        <Location />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Clear filters" }));
  const query = screen.getByTestId("path").textContent;
  expect(query).toBe("?keep=1");
});

it("describes the editor's flag permissions on the local sign-in page", () => {
  const cache = client();
  cache.setQueryData(["auth-providers"], { github: false, devPersonas: true });
  cache.setQueryData(["dev-personas"], {
    personas: [{ id: "editor", name: "Editor", role: "editor" }],
  });
  render(
    <QueryClientProvider client={cache}>
      <SignIn />
    </QueryClientProvider>,
  );
  const editor = screen.getByRole("button", { name: /Editor/ });
  expect(editor.textContent).toContain("Create and edit feature flags");
  expect(editor.textContent).not.toContain("projects");
});
