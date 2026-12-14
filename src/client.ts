import { createClient } from "@supabase/supabase-js";
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
export const client =
  url?.startsWith("https://") && key?.startsWith("sb_publishable_")
    ? createClient(url, key)
    : null;
