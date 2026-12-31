// The only supported visibility override is draft. Typos also fail closed.
// The informational build is an offline input for the separate private site.
export function modoExperiencias(env) {
  if (env.XP_VISIBILITY) return "draft";
  if (!env.CF_PAGES)
    return env.XP_INFORMATION_ONLY === "1" ? "info" : "sandbox";
  return env.XP_INFORMATION_ONLY !== "1" &&
    env.XP_SANDBOX_PREVIEW === "1" &&
    /^https:\/\/[a-z0-9-]+\.webdumdum\.pages\.dev$/.test(
      env.CF_PAGES_URL || "",
    ) &&
    env.CF_PAGES_URL === env.XP_PREVIEW_ORIGIN
    ? "sandbox"
    : "draft";
}

export function soloInformacion(env) {
  return modoExperiencias(env) !== "sandbox";
}
