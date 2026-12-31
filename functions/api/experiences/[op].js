// Only a single selected preview or a loopback test server may use Sandbox.
const operations = new Set([
  "list",
  "hold",
  "release",
  "pay",
  "status",
  "request-cancel",
]);
const reply = (status, data = {}) =>
  Response.json(data, {
    status,
    headers: {
      "cache-control": "private, no-store",
      "x-content-type-options": "nosniff",
    },
  });

export async function onRequest({ request, env, params }) {
  const { origin, hostname, protocol, pathname } = new URL(request.url);
  const local = ["127.0.0.1", "localhost"].includes(hostname);
  const preview =
    protocol === "https:" &&
    /^[a-z0-9-]+\.webdumdum\.pages\.dev$/.test(hostname);
  const op = params.op;
  if (
    (!local && !preview) ||
    env.XP_VISIBILITY ||
    env.XP_INFORMATION_ONLY === "1" ||
    (preview && env.XP_SANDBOX_PREVIEW !== "1") ||
    origin !== env.XP_PREVIEW_ORIGIN ||
    !operations.has(op) ||
    pathname !== "/api/experiences/" + op ||
    !env.XP_WEB_BRIDGE ||
    !env.XP_ANON_JWT ||
    !env.XP_SANDBOX_URL
  )
    return reply(404);
  if (
    request.method !== "POST" ||
    request.headers.get("origin") !== origin ||
    (request.headers.has("sec-fetch-site") &&
      request.headers.get("sec-fetch-site") !== "same-origin") ||
    !/^application\/json(?:;|$)/i.test(
      request.headers.get("content-type") || "",
    )
  )
    return reply(403);
  try {
    const target = new URL(env.XP_SANDBOX_URL);
    if (
      target.href !== target.origin + "/" ||
      (local
        ? !["http:", "https:"].includes(target.protocol) ||
          !["127.0.0.1", "localhost"].includes(target.hostname)
        : !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(target.origin))
    )
      return reply(503);
    if (Number(request.headers.get("content-length")) > 8192) return reply(413);
    const reader = request.body?.getReader();
    if (!reader) return reply(400);
    const bytes = new Uint8Array(8192);
    let used = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (used + value.length > bytes.length) {
        await reader.cancel();
        return reply(413);
      }
      bytes.set(value, used);
      used += value.length;
    }
    const input = JSON.parse(new TextDecoder().decode(bytes.subarray(0, used)));
    if (!input || typeof input !== "object" || Array.isArray(input))
      return reply(400);
    const result = await fetch(target.origin + "/functions/v1/experiences", {
      method: "POST",
      // workerd admite manual, no error. Nunca reenviar las claves a otro destino.
      redirect: "manual",
      signal: AbortSignal.timeout(20000),
      headers: {
        "content-type": "application/json",
        apikey: env.XP_ANON_JWT,
        authorization: "Bearer " + env.XP_ANON_JWT,
        "x-xp-bridge": env.XP_WEB_BRIDGE,
        "x-xp-operation": op,
      },
      body: JSON.stringify(input),
    });
    if (result.status >= 300 && result.status < 400) return reply(502);
    const data = await result.json().catch(() => null);
    if (!data || typeof data !== "object" || Array.isArray(data))
      return reply(502);
    if (!result.ok)
      return reply(result.status, {
        error: ["full", "closed", "invalid", "limited"].includes(data?.error)
          ? data.error
          : "unavailable",
      });
    if (op === "list" && !data.app?.startsWith("sandbox-")) return reply(503);
    return reply(200, data);
  } catch (e) {
    return reply(e instanceof SyntaxError ? 400 : 502);
  }
}
