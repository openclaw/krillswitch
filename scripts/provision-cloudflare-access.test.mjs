import assert from "node:assert/strict";
import test from "node:test";

const app = {
  id: "app-id",
  name: "Krillswitch Admin",
  domain: "switch.openclaw.ai",
};
const policy = { id: "policy-id", name: "OpenClaw admins", precedence: 1 };
const github = { id: "github-idp", name: "GitHub", type: "github" };
const google = { id: "google-idp", name: "Google", type: "google" };
const appPath = `apps/${app.id}`;

async function provision(t, env, routes) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const prefix = "/client/v4/accounts/account-id/access/";
    const url = new URL(input);
    assert.equal(url.origin, "https://api.cloudflare.com");
    assert.ok(url.pathname.startsWith(prefix));
    const route = `${init.method} ${url.pathname.slice(prefix.length)}`;
    assert.ok(Object.hasOwn(routes, route), `Unexpected request: ${route}`);
    const body = init.body ? JSON.parse(init.body) : undefined;
    calls.push({ route, body });
    const result = routes[route];
    return Response.json({
      success: true,
      result: body ? { ...result, ...body } : result,
      result_info: { total_pages: 1 },
      errors: [],
    });
  });

  // Run each import with only the fixture's settings. Node caches by URL.
  const previous = process.env;
  try {
    process.env = {
      CLOUDFLARE_ACCOUNT_ID: "account-id",
      CLOUDFLARE_API_TOKEN: "fixture",
      KRILLSWITCH_ACCESS_APP_ID: app.id,
      KRILLSWITCH_ACCESS_GITHUB_ORGS: "openclaw",
      ...env,
    };
    await import(
      `./provision-cloudflare-access.mjs?test=${encodeURIComponent(t.name)}`
    );
  } finally {
    process.env = previous;
  }
  return (route) => {
    const matches = calls.filter((call) => call.route === route);
    assert.equal(matches.length, 1, `Expected one request: ${route}`);
    return matches[0].body;
  };
}

test("resolves reusable Access policies through the account endpoint", async (t) => {
  const update = `PUT policies/${policy.id}`;
  const request = await provision(
    t,
    {
      KRILLSWITCH_ACCESS_ALLOWED_DOMAINS: "openclaw.ai",
      KRILLSWITCH_ACCESS_GITHUB_ORGS: "",
    },
    {
      "GET apps": [app],
      [`PUT ${appPath}`]: app,
      [`GET ${appPath}/policies`]: [policy],
      "GET policies": [{ ...policy, reusable: true, app_count: 1 }],
      [update]: policy,
    },
  );
  const body = request(update);
  assert.equal(body.name, "OpenClaw admins");
  assert.equal("precedence" in body, false);
  assert.equal("reusable" in body, false);
});

test("provisions GitHub organization Access policy from the app identity provider", async (t) => {
  const update = `PUT ${appPath}/policies/${policy.id}`;
  const request = await provision(
    t,
    {},
    {
      "GET apps": [{ ...app, allowed_idps: [google.id] }],
      "GET identity_providers": [google, github],
      [`PUT ${appPath}`]: app,
      [`GET ${appPath}/policies`]: [policy],
      "GET policies": [],
      [update]: policy,
    },
  );
  assert.deepEqual(request(`PUT ${appPath}`).allowed_idps, [
    google.id,
    github.id,
  ]);
  assert.deepEqual(request(update).include, [
    {
      "github-organization": {
        identity_provider_id: github.id,
        name: "openclaw",
      },
    },
  ]);
});

test("keeps unrestricted Access app identity providers unrestricted", async (t) => {
  const request = await provision(
    t,
    {},
    {
      "GET apps": [app],
      "GET identity_providers": [github],
      [`PUT ${appPath}`]: app,
      [`GET ${appPath}/policies`]: [],
      "GET policies": [],
      [`POST ${appPath}/policies`]: {},
    },
  );
  assert.equal("allowed_idps" in request(`PUT ${appPath}`), false);
});

test("rejects empty GitHub team components", async (t) => {
  await assert.rejects(
    provision(t, { KRILLSWITCH_ACCESS_GITHUB_TEAMS: "openclaw/" }, {}),
    /non-empty org and team/,
  );
});
