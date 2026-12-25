import { createClient } from "@supabase/supabase-js";

// Public, publishable values — safe to ship in the browser bundle.
// VITE_KORE_SUPABASE_* point the browser at another project, for example a test one.
const env = import.meta.env ?? {};
const SUPABASE_URL: string = env.VITE_KORE_SUPABASE_URL || "https://edawcwxuenhndhpfbieh.supabase.co";
const SUPABASE_ANON_KEY: string =
  env.VITE_KORE_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVkYXdjd3h1ZW5obmRocGZiaWVoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM1MjE4MjIsImV4cCI6MjA5OTA5NzgyMn0.TGg8owwjo2Evr-KDFnehe8eF2DxsCGnSH8TS2D9ein0";

// A password link can land on any page: Supabase falls back to the home page when the
// address it was asked for is not on its allow list. Take it to the password screen
// before the client signs in and clears the link.
if (typeof window !== "undefined") {
  const { pathname, hash } = window.location;
  if (pathname !== "/reset-password" && /[#&](type=recovery|error_code=otp_expired)(&|$)/.test(hash)) {
    window.location.replace("/reset-password" + hash);
  }
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: "kore.auth",
    experimental: { passkey: true },
  },
});

export const KORE_SUPABASE_URL = SUPABASE_URL;
export const KORE_SUPABASE_ANON_KEY = SUPABASE_ANON_KEY;
