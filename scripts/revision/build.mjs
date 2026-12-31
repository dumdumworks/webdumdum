// Independent input for the review Worker. Never deploy dist or the Pages functions.
import {
  readFileSync,
  writeFileSync,
  readdirSync,
  mkdirSync,
  existsSync,
} from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { paginaCarta } from "../../functions/_generado/carta.js";
import { checkBuild } from "../check-experiencias.mjs";

const web = fileURLToPath(new URL("../../", import.meta.url));
if (!process.argv[2]) throw Error("Falta la carpeta de salida.");
const target = resolve(process.argv[2]);
if (target.startsWith(web) || existsSync(target))
  throw Error("Selecciona una carpeta nueva fuera de la web.");
const source = join(web, "dist");
checkBuild("info", source);
const read = (name) => readFileSync(join(source, name), "utf8");
const out = (name, value) => {
  const file = join(target, name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, value, { flag: "wx" });
};
const menu = JSON.parse(read("menu.base.json"));
function page(html, panel = false) {
  const extra = panel
    ? '<script type="module" src="/panel/privado.js"></script>'
    : '<link rel="stylesheet" href="/assets/review.css"><script type="module" src="/assets/review.js"></script>';
  const filtered = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    // The review Worker sets a single same-origin CSP on every response.
    .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/gi, "")
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, "")
    .replace(
      /<(?:meta|link)\b[^>]*(?:https?:|preconnect|dns-prefetch|canonical|alternate)[^>]*>/gi,
      "",
    )
    .replace(/\s(?:src|srcset|poster)="(?:https?:)?\/\/[^"]*"/gi, "")
    .replace(
      /\shref="(?:https?:|\/\/|mailto:|tel:|[^"]*\.pdf)[^"]*"/gi,
      ' href="#" data-inactive',
    )
    .replace(/<form\b[^>]*>/gi, "<form inert>")
    .replace(/<title>/i, "<title>Revisión privada · ")
    .replace("Guardado · en vivo", "Revisión privada")
    .replace("<html ", '<html data-review="shared" ')
    .replace("</head>", extra + "</head>");
  if (
    (filtered.match(/<script\b/g) || []).length !== 1 ||
    filtered.includes("window.dataLayer")
  )
    throw Error("Plantilla de revisión inválida");
  return filtered;
}
for (const name of readdirSync(source, { recursive: true })) {
  if (
    !name.endsWith(".html") ||
    name.startsWith("panel") ||
    name.endsWith("marco.html")
  )
    continue;
  const html = read(name).replace(
    /(<main class="xp xp-shop">[\s\S]*?<div class="xp-grid">)[\s\S]*?<\/div>\s*<\/main>/,
    "$1</div></main>",
  );
  out(name, page(html));
}
for (const lang of ["es", "en"])
  out(
    (lang === "en" ? "en/" : "") + "menu.html",
    page(paginaCarta(lang, menu)),
  );
for (const name of readdirSync(join(source, "assets")).filter((n) =>
  /^dumdum\.[\da-f]+\.css$/.test(n),
))
  out("assets/" + name, read("assets/" + name));
out("assets/review.css", readFileSync(join(web, "scripts/revision/site.css")));
out("menu.base.json", JSON.stringify(menu));
out("panel/index.html", page(read("panel/index.html"), true));
for (const file of [
  "experiencias.js",
  "experiencias.css",
  "ficha.js",
  "ficha.css",
])
  out("panel/" + file, read("panel/" + file));
out(
  "panel/privado.js",
  readFileSync(join(web, "scripts/experiencias-privado.mjs")),
);
await build({
  entryPoints: [join(web, "scripts/revision/site.mjs")],
  bundle: true,
  format: "esm",
  outfile: join(target, "assets/review.js"),
  minify: true,
});
