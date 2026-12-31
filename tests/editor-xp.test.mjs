import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { generateKeyPairSync, sign } from "node:crypto";
import { onRequest } from "../functions/api/xp-editor.js";
import { onRequest as upload } from "../functions/api/xp-media.js";
import { onRequestGet } from "../functions/img/menu/[[path]].js";
import { onRequest as drafts } from "../functions/panel/xp/[[path]].js";
import {
  modoExperiencias,
  soloInformacion,
} from "../src/html/modo-experiencias.mjs";
const origin = "https://pr.webdumdum.pages.dev";
const env = {
  XP_PREVIEW_ORIGIN: origin,
  XP_SANDBOX_PREVIEW: "1",
  XP_SANDBOX_URL: "https://stage.supabase.co",
  XP_ANON_JWT: "anon",
  XP_WEB_BRIDGE: "shop",
  XP_EDITOR_EMAILS: "qa@example.invalid",
  XP_EDITOR_BRIDGE: "editor",
  ACCESS_TEAM_DOMAIN: "https://test.invalid",
  ACCESS_AUD: "test-only",
};
const request = (options = {}, extra = {}, token = "", media = false) => {
  const host = options.host || origin;
  return (media ? upload : onRequest)({
    env: { ...env, ...extra },
    request: new Request(host + (media ? "/api/xp-media" : "/api/xp-editor"), {
      method: "POST",
      body: options.body || "{}",
      headers: {
        "content-type": media ? "image/jpeg" : "application/json",
        origin: options.origin || host,
        "Cf-Access-Jwt-Assertion": token,
        "x-xp-operation": "admin",
        cookie: "local=private",
        authorization: "Bearer user",
      },
    }),
  });
};
test("La ficha informativa conserva la web estática y el editor se sirve con el panel", () => {
  const panel = readFileSync("dist/panel/index.html", "utf8");
  assert.match(panel, /id="tabXp"/);
  if (modoExperiencias(process.env) === "draft") {
    assert.match(panel, /data-xp-mode="draft"/);
    assert.doesNotMatch(panel, /fonts\.(googleapis|gstatic)\.com/);
    assert.match(panel, /id="tabXp"[^>]+hidden/);
    return;
  }
  for (const prefix of ["", "/en"]) {
    const home = readFileSync("dist" + prefix + "/experiencias.html", "utf8");
    assert.equal(home.includes("catalogo-xp."), !soloInformacion(process.env));
    assert.doesNotMatch(home, /xp-editor|XP_EDITOR_BRIDGE/);
  }
});
test("El panel exige una configuración privada explícita y rechaza accesos sin sesión", async (t) => {
  const outbound = t.mock.method(globalThis, "fetch", () => assert.fail("red"));
  const binding = t.mock.fn(() => assert.fail("servicio"));
  const base = {
    XP_VISIBILITY: "draft",
    XP_DRAFT_ORIGIN: origin,
    XP_DRAFT_SERVICE: { fetch: binding },
    ACCESS_TEAM_DOMAIN: "https://fixture.cloudflareaccess.com",
    ACCESS_AUD: "carta",
    XP_EDITOR_EMAILS: "qa@example.invalid",
  };
  for (const extra of [
    {},
    { XP_DRAFT_SERVICE: undefined },
    { XP_DRAFT_ORIGIN: "https://other.invalid" },
    { XP_VISIBILITY: "" },
    { XP_VISIBILITY: "live" },
    { XP_SANDBOX_PREVIEW: "1" },
  ]) {
    const request = new Request(origin + "/panel/xp/config", {
      headers: Object.keys(extra).length
        ? { "cf-access-jwt-assertion": "synthetic" }
        : {},
    });
    const res = await drafts({ request, env: { ...base, ...extra } });
    assert.equal(res.status, 404);
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert.equal(await res.text(), "");
  }
  assert.equal(outbound.mock.callCount(), 0);
  assert.equal(binding.mock.callCount(), 0);
});
test("Editor y multimedia requieren la vista aislada, identidad verificada y permiso explícito", async (t) => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const jwk = { ...publicKey.export({ format: "jwk" }), kid: "local" };
  const encode = (obj) =>
    Buffer.from(JSON.stringify(obj)).toString("base64url");
  const token = (email) => {
    const data =
      encode({ alg: "RS256", kid: "local" }) +
      "." +
      encode({
        iss: env.ACCESS_TEAM_DOMAIN,
        aud: ["test-only"],
        exp: Math.floor(Date.now() / 1000) + 60,
        email,
      });
    return (
      data +
      "." +
      sign("sha256", Buffer.from(data), privateKey).toString("base64url")
    );
  };
  let requests = 0;
  t.mock.method(globalThis, "fetch", async (path, init) => {
    if (path === "https://test.invalid/cdn-cgi/access/certs")
      return Response.json({ keys: [jwk] });
    assert.equal(path, env.XP_SANDBOX_URL + "/functions/v1/experiences");
    assert.equal(init.redirect, "manual");
    assert.equal(init.headers["x-xp-operation"], "panel-editor");
    assert.equal(init.headers["x-xp-bridge"], "editor");
    assert.equal(init.headers.authorization, "Bearer anon");
    assert.ok(!init.headers.cookie);
    requests++;
    return Response.json({ items: [] });
  });
  const ok = token("qa@example.invalid");
  for (const extra of [
    { XP_VISIBILITY: "draft" },
    { XP_INFORMATION_ONLY: "1" },
    { XP_EDITOR_BRIDGE: "shop" },
    { XP_EDITOR_EMAILS: "" },
    { XP_SANDBOX_PREVIEW: "0" },
  ])
    assert.equal((await request({}, extra, ok)).status, 404);
  assert.equal(
    (await request({ host: "https://example.invalid" }, {}, ok)).status,
    404,
  );
  assert.equal(
    (await request({ origin: "https://other.invalid" }, {}, ok)).status,
    403,
  );
  assert.equal((await request({}, {})).status, 403);
  assert.equal(
    (await request({}, {}, token("another@example.invalid"))).status,
    403,
  );
  assert.equal(
    (await request({ body: "x".repeat(65537) }, {}, ok)).status,
    413,
  );
  assert.equal(requests, 0);
  assert.equal((await request({}, {}, ok)).status, 200);
  assert.equal(requests, 1);
  let key;
  const bucket = {
    put: async (name) => {
      key = name;
    },
    get: async (name) => {
      assert.equal(name, key);
      return { writeHttpMetadata() {}, body: "test", httpEtag: "test" };
    },
  };
  const isolated = {
    XP_PREVIEW_PHOTOS: bucket,
    PHOTOS: {
      get: async () => {
        throw Error("wrong bucket");
      },
    },
  };
  assert.equal((await request({}, {}, ok, true)).status, 404);
  assert.equal((await request({}, isolated, "", true)).status, 403);
  const r = await request({}, isolated, ok, true);
  const path = (await r.json()).url;
  assert.equal(path, "/img/menu/" + key);
  const get = (bindings) =>
    onRequestGet({
      env: bindings,
      params: { path: [key] },
      request: new Request(origin + path),
    });
  assert.equal((await get(env)).status, 404);
  assert.equal(
    (await get({ ...env, ...isolated, XP_VISIBILITY: "draft" })).status,
    404,
  );
  assert.equal(
    (
      await onRequestGet({
        env: isolated,
        params: { path: [key] },
        request: new Request("https://official.test" + path),
      })
    ).status,
    404,
  );
  assert.equal(await (await get({ ...env, ...isolated })).text(), "test");
});
