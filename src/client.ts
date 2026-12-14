import { createClient } from "@supabase/supabase-js";

function configuredClient() {
  const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
    import.meta.env;
  if (!url?.startsWith("https://") || !key?.startsWith("sb_publishable_"))
    return null;
  try {
    const endpoint = new URL(url);
    if (
      endpoint.username ||
      endpoint.password ||
      endpoint.origin !== url.replace(/\/$/, "")
    )
      return null;
    return createClient(endpoint.origin, key, {
      auth: {
        storageKey: "vac_" + endpoint.hostname + "_session",
        detectSessionInUrl: false,
      },
    });
  } catch {
    return null;
  }
}

export const client = configuredClient();
