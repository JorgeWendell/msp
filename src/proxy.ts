import { getSessionCookie } from "better-auth/cookies";
import { NextRequest, NextResponse } from "next/server";

const AUTH_PATHS = new Set(["/login", "/signup"]);
const PORTAL_COOKIE = "adelmsp.portal";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isServerAction =
    request.headers.has("next-action") || request.headers.has("Next-Action");
  if (isServerAction) {
    return NextResponse.next();
  }

  const portalCookie = request.cookies.get(PORTAL_COOKIE)?.value;
  if (pathname === "/portal/login" || pathname === "/portal/signup") {
    return NextResponse.next();
  }
  if (pathname === "/portal" || pathname.startsWith("/portal/")) {
    if (!portalCookie) {
      return NextResponse.redirect(new URL("/portal/login", request.url));
    }
    return NextResponse.next();
  }

  const sessionCookie = getSessionCookie(request);
  const isAuthPath = AUTH_PATHS.has(pathname);

  if (!sessionCookie && !isAuthPath) {
    const loginUrl = new URL("/login", request.url);
    if (pathname !== "/") {
      loginUrl.searchParams.set("next", pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  if (sessionCookie && isAuthPath) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (sessionCookie && pathname === "/") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  if (!sessionCookie && pathname === "/") {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|brand|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
