import { NextResponse, type NextRequest } from "next/server";

// Defence-in-depth for the admin pages (SECURITY-PENTEST, Finding 3). This is an *optimistic* gate:
// it only checks that a session cookie is present, so a missing cookie never renders an admin page.
// The real check stays server-side in requireAdmin(), which validates the session against the
// database — middleware cannot, and must not be trusted to, do that.
//
// The admin API (/api/admin/*) is deliberately left to its own adminGuard(): the guard checks the
// Origin and returns 403 for cross-site before 401 for signed-out, a distinction middleware here
// would flatten. Every admin API route already calls it.

// Better Auth names the cookie "sv.session_token", or "__Secure-sv.session_token" over HTTPS.
const SESSION_COOKIES = ["__Secure-sv.session_token", "sv.session_token"];

export function middleware(req: NextRequest) {
  if (req.nextUrl.pathname === "/admin/login") return NextResponse.next(); // sign-in must stay reachable
  if (SESSION_COOKIES.some((name) => req.cookies.has(name))) return NextResponse.next();

  const url = req.nextUrl.clone();
  url.pathname = "/admin/login";
  return NextResponse.redirect(url);
}

export const config = {
  // Admin pages only. The admin API, public pages, private /invoice links and static assets are untouched.
  matcher: ["/admin/:path*"],
};
