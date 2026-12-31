import { verifyAccessJWT } from "../_lib/access.js";

// Only an explicitly selected preview. Local rehearsals mount this panel
// behind Agenda's own authenticated adapter, never the shopping bridge.
export async function editorRequest({ request, env }, media = false) {
  const reply = (status, data = {}) =>
    Response.json(data, {
      status,
      headers: {
        "cache-control": "private, no-store",
        "x-content-type-options": "nosniff",
      },
    });
  const { origin, pathname } = new URL(request.url);
  if (
    !/^https:\/\/[a-z0-9-]+\.webdumdum\.pages\.dev$/.test(origin) ||
    origin !== env.XP_PREVIEW_ORIGIN ||
    pathname !== (media ? "/api/xp-media" : "/api/xp-editor") ||
    env.XP_SANDBOX_PREVIEW !== "1" ||
    env.XP_VISIBILITY ||
    env.XP_INFORMATION_ONLY === "1" ||
    !env.XP_EDITOR_BRIDGE ||
    env.XP_EDITOR_BRIDGE === env.XP_WEB_BRIDGE ||
    !env.XP_EDITOR_EMAILS ||
    !env.XP_ANON_JWT ||
    !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(env.XP_SANDBOX_URL)
  )
    return reply(404);
  const type = request.headers.get("content-type");
  const ext = new Map([
    ["image/jpeg", "jpg"],
    ["image/png", "png"],
    ["image/webp", "webp"],
    ["video/mp4", "mp4"],
    ["video/webm", "webm"],
  ]).get(type);
  if (media && !env.XP_PREVIEW_PHOTOS) return reply(404);
  if (
    request.method !== "POST" ||
    request.headers.get("origin") !== origin ||
    (media ? !ext : type !== "application/json") ||
    (request.headers.has("sec-fetch-site") &&
      request.headers.get("sec-fetch-site") !== "same-origin")
  )
    return reply(403);
  try {
    const auth = await verifyAccessJWT(
      request.headers.get("Cf-Access-Jwt-Assertion"),
      { teamDomain: env.ACCESS_TEAM_DOMAIN, aud: env.ACCESS_AUD },
    );
    if (
      !auth.ok ||
      !auth.claims.email ||
      !env.XP_EDITOR_EMAILS.toLowerCase()
        .split(",")
        .map((s) => s.trim())
        .includes(auth.claims.email.toLowerCase())
    )
      return reply(403);
    const reader = request.body?.getReader();
    if (!reader) return reply(400);
    const buf = new Uint8Array(media ? 8388608 : 65536);
    let used = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (used + value.length > buf.length) {
        await reader.cancel();
        return reply(413);
      }
      buf.set(value, used);
      used += value.length;
    }
    if (media) {
      if (!used) return reply(400);
      const key = "xp-" + crypto.randomUUID() + "." + ext;
      await env.XP_PREVIEW_PHOTOS.put(key, buf.slice(0, used), {
        httpMetadata: { contentType: type },
      });
      return reply(200, { url: "/img/menu/" + key });
    }
    const result = await fetch(
      env.XP_SANDBOX_URL + "/functions/v1/experiences",
      {
        method: "POST",
        redirect: "manual",
        signal: AbortSignal.timeout(15000),
        headers: {
          "content-type": "application/json",
          apikey: env.XP_ANON_JWT,
          authorization: "Bearer " + env.XP_ANON_JWT,
          "x-xp-bridge": env.XP_EDITOR_BRIDGE,
          "x-xp-operation": "panel-editor",
        },
        body: buf.slice(0, used),
      },
    );
    if (result.status >= 300 && result.status < 400) return reply(502);
    const data = await result.json();
    return reply(
      result.status,
      result.ok ? data : { error: data?.error || "unavailable" },
    );
  } catch {
    return reply(502);
  }
}
export const onRequest = (ctx) => editorRequest(ctx);
