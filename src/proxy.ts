import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Keeps the sign-in session fresh. Pages cannot set cookies while rendering,
 * so an expiring session is renewed here, before the page runs. Requests with
 * no session cookie pass straight through.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const hasSession = request.cookies
    .getAll()
    .some((c) => c.name.startsWith("sb-"));

  // Signed-out visitors to an app page go straight to sign-in. This is a
  // convenience only; every page still checks the session on the server.
  const devViewer =
    process.env.NODE_ENV !== "production" &&
    !!process.env.E2E_VIEWER_EMAIL &&
    request.cookies.has("e2e-viewer");
  if (!hasSession && !devViewer && isAppPath(request.nextUrl.pathname)) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  if (!url || !key || !hasSession) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });
  await supabase.auth.getClaims();
  return response;
}

const APP_PATHS = ["/discover", "/profile", "/join", "/u", "/inbox", "/admin"];

function isAppPath(pathname: string) {
  return APP_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|images/|avatar/|api/health|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
