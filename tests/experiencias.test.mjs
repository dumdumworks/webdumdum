import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { onRequest } from "../functions/api/experiences/[op].js";
import {
  modoExperiencias,
  soloInformacion,
} from "../src/html/modo-experiencias.mjs";
import { paginaCarta } from "../functions/_generado/carta.js";
import { checkBuild } from "../scripts/check-experiencias.mjs";

test("La revisión del artefacto rechaza el modo de publicación equivocado", () => {
  const current = modoExperiencias(process.env);
  checkBuild(current);
  for (const other of ["draft", "info", "sandbox"].filter(
    (mode) => mode !== current,
  ))
    assert.throws(
      () => checkBuild(other),
      /Modo de (compra|visibilidad) inesperado/,
    );
  const menu = JSON.parse(readFileSync("dist/menu.base.json", "utf8"));
  for (const lang of ["es", "en"]) {
    const page = paginaCarta(lang, menu);
    assert.equal(page.includes("/experiencias"), current !== "draft");
    assert.ok(
      page.includes('href="' + (lang === "en" ? "/en" : "") + '/eventos"'),
    );
  }
});

const origin = "https://qa.webdumdum.pages.dev";
const env = {
  XP_SANDBOX_PREVIEW: "1",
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
  for (const settings of [
    { XP_VISIBILITY: "draft" },
    { XP_SANDBOX_PREVIEW: "" },
    { XP_INFORMATION_ONLY: "1" },
  ])
    for (const op of [
      "list",
      "hold",
      "pay",
      "status",
      "request-cancel",
      "release",
    ])
      assert.equal((await call(op, { env: settings })).status, 404);
  const local = "http://127.0.0.1:47827";
  for (const XP_SANDBOX_URL of [
    "ftp://127.0.0.1",
    "https://user:pass@localhost",
    "https://localhost/path",
  ]) {
    const res = await call("hold", {
      host: local,
      origin: local,
      env: { XP_PREVIEW_ORIGIN: local, XP_SANDBOX_URL },
    });
    assert.equal(res.status, 503);
  }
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
  send.mock.mockImplementation(async () =>
    Response.json({ error: "limited", contact: "private" }, { status: 429 }),
  );
  const limited = await call("hold");
  assert.equal(limited.status, 429);
  assert.deepEqual(await limited.json(), { error: "limited" });
  send.mock.mockImplementation(async () => new Response("<html>error</html>"));
  assert.equal((await call("pay")).status, 502);
  send.mock.mockImplementation(async () =>
    Response.redirect("https://elsewhere.invalid/", 307),
  );
  const redirect = await call("hold");
  assert.equal(redirect.status, 502);
  assert.equal(redirect.headers.has("location"), false);
});

test("La compra transmite el idioma y el buzón queda fuera de la API pública", async (t) => {
  const send = t.mock.method(globalThis, "fetch", async (_url, init) => {
    assert.equal(JSON.parse(init.body).language, "en");
    return Response.json({ state: "held" });
  });
  for (const op of ["mail", "inbox", "messages", "retry"])
    assert.equal((await call(op)).status, 404);
  assert.equal(send.mock.calls.length, 0);
  assert.equal(
    (await call("hold", { body: JSON.stringify({ language: "en" }) })).status,
    200,
  );
  assert.equal(send.mock.calls.length, 1);
});

test("En Pages solo la vista previa elegida puede compilar la compra", () => {
  const preview = { ...env, CF_PAGES: "1", CF_PAGES_URL: origin };
  assert.equal(soloInformacion({}), false);
  assert.equal(soloInformacion({ XP_INFORMATION_ONLY: "1" }), true);
  assert.equal(soloInformacion({ CF_PAGES: "1" }), true);
  assert.equal(soloInformacion(preview), false);
  assert.equal(modoExperiencias({ CF_PAGES: "1" }), "draft");
  assert.equal(
    modoExperiencias({ CF_PAGES: "1", XP_INFORMATION_ONLY: "1" }),
    "draft",
  );
  assert.equal(modoExperiencias({ XP_INFORMATION_ONLY: "1" }), "info");
  for (const XP_VISIBILITY of ["draft", "live", "unknown"])
    assert.equal(modoExperiencias({ ...preview, XP_VISIBILITY }), "draft");
  for (const patch of [
    { XP_SANDBOX_PREVIEW: "" },
    { XP_INFORMATION_ONLY: "1" },
    { CF_PAGES_URL: "https://otra.webdumdum.pages.dev" },
    {
      CF_PAGES_URL: "https://webdumdum.pages.dev",
      XP_PREVIEW_ORIGIN: "https://webdumdum.pages.dev",
    },
    {
      CF_PAGES_URL: "https://dum-dum.es",
      XP_PREVIEW_ORIGIN: "https://dum-dum.es",
    },
  ])
    assert.equal(soloInformacion({ ...preview, ...patch }), true);
});

test("Las fichas en ambos idiomas solo se generan fuera del modo borrador", () => {
  for (const [prefix, lang, target] of [
    ["", "en", "/en/experiencias/talleres"],
    ["/en", "es", "/experiencias/talleres"],
  ]) {
    if (modoExperiencias(process.env) === "draft") {
      assert.equal(existsSync("dist" + prefix + "/experiencias.html"), false);
      assert.equal(
        existsSync("dist" + prefix + "/experiencias/talleres.html"),
        false,
      );
      continue;
    }
    const page = readFileSync(
      "dist" + prefix + "/experiencias/talleres.html",
      "utf8",
    );
    const link = page.match(/<a\b[^>]*\bid="xp-lang"[^>]*>/)?.[0];
    assert.ok(link?.includes('hreflang="' + lang + '"'), lang);
    assert.ok(link.includes('href="' + target + '"'), target);
  }
});

test("El taller recibe solo sus scripts, ambos idiomas y enlaces separados para grupos", () => {
  for (const prefix of ["", "/en"]) {
    if (modoExperiencias(process.env) === "draft") {
      const groups = readFileSync(
        "dist" + prefix + "/taller-team-building.html",
        "utf8",
      );
      assert.doesNotMatch(
        groups,
        /\/experiencias|squarecdn|catalogo-xp|assets\/talleres\./i,
      );
      assert.ok(groups.includes('href="' + prefix + '/menu"'));
      continue;
    }
    const home = readFileSync("dist" + prefix + "/experiencias.html", "utf8");
    const page = readFileSync(
      "dist" + prefix + "/experiencias/talleres.html",
      "utf8",
    );
    for (const path of ["/experiencias/talleres", "/taller-team-building"])
      assert.ok(home.includes('href="' + prefix + path + '"'));
    if (soloInformacion(process.env)) {
      assert.match(page, /mailto:dumdum@dum-dum\.es\?subject=/);
      assert.ok(page.includes(prefix ? "COMING SOON" : "PRÓXIMAMENTE"));
      assert.ok(page.includes('href="' + prefix + '/taller-team-building"'));
      assert.ok(
        home.includes(prefix ? "Explore the workshop" : "Descubrir el taller"),
      );
      assert.match(page, /connect-src 'none'/);
      assert.doesNotMatch(
        page,
        /<form|<input|<script src|sandbox|squarecdn|\/api\/experiences|googletagmanager|Cookiebot|XP_WEB_BRIDGE/i,
      );
      assert.equal(
        readdirSync("dist/assets").some((f) => f.startsWith("talleres.")),
        false,
      );
      continue;
    }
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
