// Check the generated output without contacting a deployment or reading .env.
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import assert from "node:assert/strict";

export function checkBuild(
  mode,
  dist = fileURLToPath(new URL("../dist/", import.meta.url)),
) {
  assert.ok(
    ["draft", "info", "sandbox"].includes(mode),
    "Indica draft, info o sandbox",
  );
  const read = (file) =>
    readFileSync(join(dist, file), "utf8").replaceAll("\r", "");
  const assets = readdirSync(join(dist, "assets")).filter((f) =>
    /^talleres\..*\.js$/.test(f),
  );
  assert.equal(
    assets.length,
    mode === "sandbox" ? 1 : 0,
    "Modo de compra inesperado",
  );
  if (assets.length) {
    const bytes = readFileSync(join(dist, "assets", assets[0]));
    const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 8);
    assert.equal(assets[0], "talleres." + digest + ".js");
    assert.ok(bytes.includes("https://sandbox.web.squarecdn.com/"));
    assert.ok(!bytes.includes("https://web.squarecdn.com/"));
  }
  const headers = read("_headers");
  const draft = read("panel/index.html").includes('data-xp-mode="draft"');
  assert.equal(draft, mode === "draft", "Modo de visibilidad inesperado");
  if (draft) {
    const files = readdirSync(dist, { recursive: true }).map((name) =>
      name.replaceAll("\\", "/"),
    );
    for (const name of files) {
      if (name.startsWith("panel/")) continue;
      assert.doesNotMatch(
        name,
        /(^|\/)(experiencias\b|catalogo-xp\.|talleres\.|xp-[0-9a-f-]{36}\.)/i,
      );
      if (
        /\.(html|js|json|xml|txt)$/.test(name) ||
        ["_headers", "_redirects"].includes(name)
      )
        assert.doesNotMatch(
          read(name),
          /\/experiencias\b|\/api\/experiences\b|\/api\/xp-editor|\/panel\/xp\/|squarecdn\.com/i,
          name,
        );
    }
    assert.doesNotMatch(
      read("../functions/_generado/sitemap.js"),
      /\/experiencias\b/i,
    );
    for (const prefix of ["", "/en"]) {
      assert.match(read(prefix + "/eventos.html"), /\/taller-team-building/);
      assert.ok(read(prefix + "/404.html"));
    }
    return;
  }
  for (const prefix of ["", "/en"]) {
    const home = prefix + "/experiencias";
    const workshop = home + "/talleres";
    const lang = prefix ? "en" : "es";
    const other = (prefix ? "" : "/en") + "/experiencias/talleres";
    for (const route of [home, workshop]) {
      const html = read(route + ".html");
      assert.ok(html.includes('<html lang="' + lang + '">'), route);
      assert.ok(
        headers.includes("\n" + route + "\n  Cache-Control: no-cache\n"),
        route,
      );
      assert.ok(
        !/XP_(WEB_BRIDGE|ANON_JWT|SANDBOX_ACCESS)|\/stage\/inbox/i.test(html),
      );
      for (const [, path] of html.matchAll(
        /(?:src|href)="(\/(?:assets|img|fonts)\/[\w./-]+)"/g,
      )) {
        assert.ok(
          !path.includes("..") && readFileSync(join(dist, path)).length > 0,
          path,
        );
      }
      if (route === home) {
        assert.ok(html.includes('href="' + workshop + '"'));
        assert.ok(html.includes('href="' + prefix + '/taller-team-building"'));
        continue;
      }
      assert.ok(html.includes('name="referrer" content="no-referrer"'));
      assert.ok(html.includes('href="' + home + '"'));
      const link = html.match(/<a\b[^>]*\bid="xp-lang"[^>]*>/)?.[0];
      assert.ok(link?.includes('href="' + other + '"'), "Selector de idioma");
      assert.ok(!/googletagmanager|Cookiebot|assets\/islas\./i.test(html));
      if (mode === "info") {
        assert.ok(
          html.includes("connect-src 'none'") && html.includes("mailto:"),
        );
        assert.ok(
          !/<script[^>]+src=|<form|<input|squarecdn|\/api\/experiences/i.test(
            html,
          ),
        );
      } else {
        assert.ok(html.includes('src="/assets/' + assets[0] + '"'));
        assert.ok(html.includes("https://api.squareupsandbox.com"));
      }
    }
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const mode = process.argv[2] || "draft";
  checkBuild(mode);
  console.log(
    "OK · Experiencias · " +
      (mode === "draft" ? "sin rutas públicas" : "cuatro rutas") +
      " · " +
      mode,
  );
}
