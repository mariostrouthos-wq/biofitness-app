"use client";

import { useEffect } from "react";
import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase's default sign-in email (used until custom SMTP and our own template are set up)
 * sends the member back with the session in the URL hash (#access_token=…). The server never
 * sees the hash, so store the session as cookies here and go on into the app.
 */
export function HashSession() {
  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (!access_token || !refresh_token) return;
    const supabase = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    supabase.auth.setSession({ access_token, refresh_token }).then(({ error }) => {
      history.replaceState(null, "", window.location.pathname);
      if (!error) window.location.replace("/");
    });
  }, []);
  return null;
}
