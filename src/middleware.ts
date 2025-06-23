// // middleware.ts

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const requestHeaders = new Headers(request.headers);

  // Check for both old Twitter session and new user session during migration
  const twitterSession = request.cookies.get("twitter_session")?.value;
  const userSession = request.cookies.get("user_session")?.value;
  const isAuthenticated = twitterSession || userSession;

  // Add a new cookie check for onboarding status
  const onboardingComplete =
    request.cookies.get("onboarding_complete")?.value === "true";

  // Cache control headers for auth API routes
  if (request.nextUrl.pathname.startsWith("/api/auth")) {
    requestHeaders.set(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate"
    );
    requestHeaders.set("Pragma", "no-cache");
    requestHeaders.set("Expires", "0");
  }

  const isProtectedRoute =
    request.nextUrl.pathname.startsWith("/content") ||
    request.nextUrl.pathname.startsWith("/knowledge") ||
    request.nextUrl.pathname.startsWith("/members") ||
    request.nextUrl.pathname.startsWith("/dashboard") ||
    request.nextUrl.pathname.startsWith("/pending") ||
    request.nextUrl.pathname.startsWith("/settings") ||
    request.nextUrl.pathname.startsWith("/system-config") ||
    request.nextUrl.pathname.startsWith("/team");

  // Skip onboarding check for these routes
  const isAuthOrOnboardingRoute =
    request.nextUrl.pathname.startsWith("/auth") ||
    request.nextUrl.pathname.startsWith("/onboarding");

  if (!isAuthOrOnboardingRoute) {
    // Handle authentication first
    if (!isAuthenticated && isProtectedRoute) {
      const response = NextResponse.redirect(
        new URL("/auth/signin", request.url)
      );

      response.cookies.set("returnUrl", request.url, {
        path: "/",
        httpOnly: false,
        sameSite: "lax",
      });

      return response;
    }

    // Then handle onboarding for authenticated users
    if (isAuthenticated && !onboardingComplete && isProtectedRoute) {
      const response = NextResponse.redirect(
        new URL("/onboarding", request.url)
      );

      // Store return URL only if it's not already the onboarding page
      if (!request.url.includes("/onboarding")) {
        response.cookies.set("returnUrl", request.url, {
          path: "/",
          httpOnly: false,
          sameSite: "lax",
        });
      }

      return response;
    }
  }

  // Handle authentication routes
  if (request.nextUrl.pathname.startsWith("/auth")) {
    const response = NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });

    // CORS headers for auth API routes
    if (request.nextUrl.pathname.startsWith("/api/auth")) {
      response.headers.set("Access-Control-Allow-Credentials", "true");
      response.headers.set(
        "Access-Control-Allow-Origin",
        process.env.NEXT_PUBLIC_BASE_URL || "*"
      );
      response.headers.set(
        "Access-Control-Allow-Methods",
        "GET,POST,PUT,DELETE,OPTIONS"
      );
      response.headers.set(
        "Access-Control-Allow-Headers",
        "X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version"
      );
    }

    return response;
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

// Update matcher to include onboarding route
export const config = {
  matcher: [
    // Dashboard group routes
    "/content/:path*",
    "/knowledge/:path*",
    "/members/:path*",
    "/dashboard/:path*",
    "/pending/:path*",
    "/settings/:path*",
    "/system-config/:path*",
    "/team/:path*",
    // Auth and onboarding routes
    "/auth/:path*",
    "/api/auth/:path*",
    "/onboarding/:path*",
  ],
};
