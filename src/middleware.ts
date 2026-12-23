import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { readSession } from "@/lib/auth/session-token";

const protectedRoutes = ["/portal", "/profile", "/orders", "/checkout", "/test-drive"];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const origin = request.headers.get("origin") || "*";

  // 1. CORS handling for all API routes (for Swagger UI, Postman, and external testers)
  if (pathname.startsWith("/api/")) {
    const isOptions = request.method === "OPTIONS";
    const allowOrigin = origin && origin !== "null" ? origin : "*";

    const corsHeaders: Record<string, string> = {
      "Access-Control-Allow-Origin": allowOrigin,
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With, Accept, Cookie, Set-Cookie",
      "Access-Control-Max-Age": "86400",
    };

    if (allowOrigin !== "*") {
      corsHeaders["Access-Control-Allow-Credentials"] = "true";
    }

    if (isOptions) {
      return new NextResponse(null, {
        status: 200,
        headers: corsHeaders,
      });
    }

    const response = NextResponse.next();
    Object.entries(corsHeaders).forEach(([key, value]) => {
      response.headers.set(key, value);
    });
    return response;
  }

  // 2. Someone already signed in must log out before signing in again
  if (pathname === "/login") {
    if (!(await readSession(request))) return NextResponse.next();
    const target = request.nextUrl.searchParams.get("redirect") || "";
    // Same-site paths only, and never back to /login
    const isSafe = /^\/(?![/\\])/.test(target) && !target.startsWith("/login");
    return NextResponse.redirect(new URL(isSafe ? target : "/catalog", request.url));
  }

  // 3. Protect browser portal & customer routes
  const isProtectedRoute = protectedRoutes.some((route) => pathname.startsWith(route));

  if (!isProtectedRoute) {
    return NextResponse.next();
  }

  if (!(await readSession(request))) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images|fonts).*)"],
};

