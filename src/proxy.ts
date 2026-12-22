import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "./auth";
import {
  isComingSoonApiAllowed,
  isComingSoonEnabled,
} from "./lib/launchMode";

const PROTECTED_PREFIXES = [
  "/trainer",
  "/admin",
  "/user",
  "/gym-owner",
  "/sales",
];

function isProtectedDashboardPath(pathname: string) {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isComingSoonEnabled()) {
    if (pathname.startsWith("/api/")) {
      if (isComingSoonApiAllowed(pathname)) {
        return NextResponse.next();
      }
      return NextResponse.json(
        { error: "Platform is launching soon.", comingSoon: true },
        {
          status: 503,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const requestHeaders = new Headers(request.headers);
    requestHeaders.set("x-coming-soon", "1");

    if (pathname === "/coming-soon") {
      return NextResponse.next({
        request: { headers: requestHeaders },
      });
    }

    if (pathname === "/") {
      return NextResponse.rewrite(new URL("/coming-soon", request.url), {
        request: { headers: requestHeaders },
      });
    }

    const redirectRes = NextResponse.redirect(new URL("/", request.url));
    redirectRes.headers.set("Cache-Control", "no-store");
    return redirectRes;
  }

  // Launch mode active (COMING_SOON_MODE=false):
  if (pathname === "/coming-soon") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (isProtectedDashboardPath(pathname)) {
    return (auth as unknown as (req: NextRequest) => Promise<Response>)(
      request
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|robots\\.txt|sitemap\\.xml|.*\\.(?:webp|png|jpg|jpeg|gif|svg|ico|woff|woff2|ttf|eot)$).*)",
  ],
};
