// Private Carta panel only. This service binding never uses a network URL,
// the purchase API, the menu store or credentials held by the browser.
import { verifyAccessJWT } from "../../_lib/access.js";

const internal = "https://panel-drafts.invalid";
const file = /^\/img\/menu\/xp-[a-f0-9-]{36}\.(jpg|png|webp|mp4|webm)$/;
const blocked = () =>
  new Response(null, {
    status: 404,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });

export async function onRequest({ request, env }) {
  const { origin, pathname, search } = new URL(request.url);
  const headers = request.headers;
  const post = request.method === "POST";
  const path = pathname.slice("/panel/xp".length);
  if (
    !pathname.startsWith("/panel/xp/") ||
    search ||
    env.XP_VISIBILITY !== "draft" ||
    !env.XP_DRAFT_SERVICE ||
    origin !== env.XP_DRAFT_ORIGIN ||
    !origin.startsWith("https://") ||
    env.XP_SANDBOX_PREVIEW === "1" ||
    !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(
      env.ACCESS_TEAM_DOMAIN,
    ) ||
    ((post || headers.has("origin")) && headers.get("origin") !== origin) ||
    (headers.has("sec-fetch-site") &&
      headers.get("sec-fetch-site") !== "same-origin") ||
    !(post
      ? ["/api/xp-editor", "/api/xp-media", "/api/review-mode"].includes(path)
      : (request.method === "GET" && path === "/config") ||
        (["GET", "HEAD"].includes(request.method) && file.test(path)))
  )
    return blocked();

  try {
    const token = headers.get("cf-access-jwt-assertion");
    if (!token || token.length > 12000) return blocked();
    const { ok, claims } = await verifyAccessJWT(token, {
      teamDomain: env.ACCESS_TEAM_DOMAIN,
      aud: env.ACCESS_AUD,
      fetcher: (url) =>
        fetch(url, { redirect: "manual", signal: AbortSignal.timeout(4500) }),
    });
    if (
      !ok ||
      claims.type !== "app" ||
      typeof claims.email !== "string" ||
      !claims.email ||
      !env.XP_EDITOR_EMAILS?.split(",").some(
        (email) => email.trim().toLowerCase() === claims.email.toLowerCase(),
      )
    )
      return blocked();

    const send = new Headers({ "cf-access-jwt-assertion": token });
    if (post) {
      send.set("origin", internal);
      send.set("content-type", headers.get("content-type") || "");
    } else if (file.test(path) && headers.has("range")) {
      send.set("range", headers.get("range"));
    }
    const result = await env.XP_DRAFT_SERVICE.fetch(internal + path, {
      method: request.method,
      headers: send,
      body: post ? request.body : undefined,
      redirect: "manual",
    });
    if (result.status >= 300 && result.status < 400) return blocked();
    const out = new Response(result.body, result);
    out.headers.set("Cache-Control", "private, no-store");
    out.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    out.headers.set("Cross-Origin-Resource-Policy", "same-origin");
    return out;
  } catch {
    return blocked();
  }
}
