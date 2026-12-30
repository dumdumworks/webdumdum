import { createHash } from "node:crypto";
import { join, extname, resolve } from "node:path";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const web = fileURLToPath(new URL("../../", import.meta.url));
export function assets(folder, mediaOnly = false) {
  const files = new Map();
  const extensions = new Set([
    ".jpg",
    ".jpeg",
    ".png",
    ".woff2",
    ".ico",
    ".svg",
    ".webp",
    ".avif",
  ]);
  for (const name of readdirSync(join(web, "dist"), { recursive: true })) {
    const path = "/" + name.replaceAll("\\", "/");
    if (extensions.has(extname(path))) files.set(path, join(web, "dist", name));
  }
  if (!mediaOnly) {
    for (const name of readdirSync(folder, { recursive: true })) {
      const path = "/" + name.replaceAll("\\", "/");
      if ([".js", ".css", ".html", ".json"].includes(extname(path)))
        files.set(path, join(folder, name));
    }
  }
  const manifest = {};
  for (const [path, file] of files) {
    const data = readFileSync(file);
    const hash = createHash("sha256")
      .update(extname(path))
      .update(data)
      .digest("hex")
      .slice(0, 32);
    manifest[path] = { hash, size: data.length };
  }
  return { manifest, files };
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const { manifest } = assets(process.argv[2], process.argv[3] === "media");
  process.stdout.write(JSON.stringify(manifest));
}
