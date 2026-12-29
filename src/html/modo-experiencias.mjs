// Local builds support the isolated test server. Pages builds are informational
// unless the exact preview deployment has been explicitly selected for Sandbox.
export function soloInformacion(env) {
  if (env.XP_INFORMATION_ONLY === "1") return true;
  if (!env.CF_PAGES) return false;
  return !(
    env.XP_SANDBOX_PREVIEW === "1" &&
    /^https:\/\/[a-z0-9-]+\.webdumdum\.pages\.dev$/.test(env.CF_PAGES_URL || "") &&
    env.CF_PAGES_URL === env.XP_PREVIEW_ORIGIN
  );
}
