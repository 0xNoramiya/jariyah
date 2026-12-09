import { NextRequest, NextResponse } from "next/server";

/** Passes the path to the i18n config and keeps memorial pages out of indexes. */
export function middleware(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-jariyah-path", request.nextUrl.pathname);

  const response = NextResponse.next({ request: { headers } });
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  response.headers.set("Referrer-Policy", "same-origin");
  return response;
}

export const config = {
  matcher: ["/m/:path*", "/create", "/api/m/:path*"],
};
