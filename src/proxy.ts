import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Refreshes the Supabase session cookie and sends signed-out visitors to /login.
// This is only an optimistic check: every page and action verifies the role again.
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
          Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  // /api/fnp: Fit&NutriPlans, checked with the member's own key (see src/app/api/fnp/route.ts).
  // /pay/…: the member's pay link (secret token in the address), the return from Viva/Revolut and their webhooks.
  const open = path.startsWith("/login") || path.startsWith("/auth/") || path === "/join" || path === "/privacy" || path === "/api/fnp" || path.startsWith("/pay/") || path.startsWith("/api/pay/") || path.startsWith("/lead/") || path.startsWith("/cal/");
  if (!user && !open) {
    const url = request.nextUrl.clone();
    // The shared phone app (its user agent ends with "GymApp/<version>") first asks which gym, the website defaults to BioFitness.
    // A gym's own branded app says which gym ("Gym/<code>") and goes straight to its sign-in page.
    const ua = request.headers.get("user-agent") ?? "";
    const ownGym = ua.match(/ Gym\/([a-z0-9-]+)/)?.[1];
    url.pathname = /GymApp\//.test(ua) && !request.cookies.get("gym") && !ownGym ? "/join" : "/login";
    if (ownGym) url.search = `?gym=${ownGym}`;
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
