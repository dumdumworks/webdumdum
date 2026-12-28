import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onRequest } from "../functions/api/experiences/[op].js";

const origin = "https://qa.webdumdum.pages.dev";
const env = {
  XP_PREVIEW_ORIGIN: origin,
  XP_WEB_BRIDGE: "test-web",
  XP_ANON_JWT: "anon",
  XP_SANDBOX_URL: "https://qa.supabase.co",
};
function call(op, options = {}) {
  const request = new Request(
    (options.host || origin) + "/api/experiences/" + op,
    {
      method: "POST",
      headers: {
        origin: options.origin || origin,
        "sec-fetch-site": options.site || "same-origin",
        "content-type": "application/json",
        cookie: "private=secret",
        authorization: "Bearer user",
        "x-xp-operation": "admin",
      },
      body: options.body || "{}",
    },
  );
  return onRequest({
    request,
    params: { op },
    env: { ...env, ...options.env },
  });
}

test("La web solo reenvía operaciones públicas sin credenciales del navegador", async (t) => {
  const send = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, env.XP_SANDBOX_URL + "/functions/v1/experiences");
    assert.equal(init.redirect, "manual");
    assert.equal(init.headers.cookie, undefined);
    assert.equal(init.headers.authorization, "Bearer anon");
    assert.equal(init.headers["x-xp-bridge"], "test-web");
    return Response.json({ app: "sandbox-test" });
  });
  for (const op of [
    "admin",
    "webhook",
    "finance",
    "cancel",
    "open",
    "attend",
    "reconcile",
    "unknown",
  ])
    assert.equal((await call(op)).status, 404);
  for (const host of [
    "https://dum-dum.es",
    "https://www.dum-dum.es",
    "https://webdumdum.pages.dev",
  ])
    assert.equal(
      (
        await call("list", {
          host,
          origin: host,
          env: { XP_PREVIEW_ORIGIN: host },
        })
      ).status,
      404,
    );
  assert.equal(
    (await call("list", { origin: "https://elsewhere.invalid" })).status,
    403,
  );
  assert.equal(
    (await call("list", { env: { XP_WEB_BRIDGE: "" } })).status,
    404,
  );
  assert.equal((await call("list", { body: "[" })).status, 400);
  assert.equal((await call("list", { site: "same-site" })).status, 403);
  const local = "http://127.0.0.1:47827";
  assert.equal(
    (
      await call("hold", {
        host: local,
        origin: local,
        env: { XP_PREVIEW_ORIGIN: local },
      })
    ).status,
    503,
  );
  assert.equal((await call("hold", { body: "a".repeat(8193) })).status, 413);
  assert.equal(send.mock.calls.length, 0);
  for (const op of [
    "list",
    "hold",
    "release",
    "pay",
    "status",
    "request-cancel",
  ]) {
    const res = await call(op);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert.equal(
      send.mock.calls.at(-1).arguments[1].headers["x-xp-operation"],
      op,
    );
  }
  send.mock.mockImplementation(async () => Response.json({ app: "live" }));
  assert.equal((await call("list")).status, 503);
  send.mock.mockImplementation(async () => new Response("<html>error</html>"));
  assert.equal((await call("pay")).status, 502);
  send.mock.mockImplementation(async () =>
    Response.redirect("https://elsewhere.invalid/", 307),
  );
  const redirect = await call("hold");
  assert.equal(redirect.status, 502);
  assert.equal(redirect.headers.has("location"), false);
});

test("El taller recibe solo sus scripts, ambos idiomas y enlaces separados para grupos", () => {
  for (const prefix of ["", "/en"]) {
    const home = readFileSync("dist" + prefix + "/experiencias.html", "utf8");
    const page = readFileSync(
      "dist" + prefix + "/experiencias/talleres.html",
      "utf8",
    );
    for (const path of ["/experiencias/talleres", "/taller-team-building"])
      assert.ok(home.includes('href="' + prefix + path + '"'));
    assert.match(page, /assets\/talleres\.[a-f0-9]+\.js/);
    for (const directive of ["form-action", "frame-src"]) {
      assert.ok(
        page
          .split(directive + " ")[1]
          .split(";")[0]
          .includes("https://api.squareupsandbox.com"),
      );
    }
    const events = readFileSync("dist" + prefix + "/eventos.html", "utf8");
    assert.ok(
      events.includes(
        'id="ev-servicio-taller" href="' + prefix + '/taller-team-building"',
      ),
    );
    assert.doesNotMatch(
      page,
      /googletagmanager|Cookiebot|assets\/islas\.|XP_WEB_BRIDGE/i,
    );
    assert.ok(page.includes('lang="' + (prefix ? "en" : "es") + '"'));
  }
});
