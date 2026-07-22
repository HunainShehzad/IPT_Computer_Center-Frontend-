import { getToken } from "next-auth/jwt";
import { NextResponse } from "next/server";

export async function middleware(request) {
  const { pathname } = request.nextUrl;

  let token = null;
  try {
    token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  } catch {
    token = null;
  }

  // ── Already logged-in users should not see the login page ──────────────
  // Redirect them to their correct portal instead of rendering the login UI.
  if (pathname === "/") {
    if (token?.role === "admin") {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    if (token?.role === "teacher") {
      return NextResponse.redirect(new URL("/teacher", request.url));
    }
    return NextResponse.next();
  }

  // ── Logged-in users should not reach /forgot-password ─────────────────
  if (pathname.startsWith("/forgot-password")) {
    if (token) {
      const dest = token.role === "admin" ? "/dashboard" : "/teacher";
      return NextResponse.redirect(new URL(dest, request.url));
    }
    return NextResponse.next();
  }

  // ── /dashboard/* — admin only ──────────────────────────────────────────
  if (pathname.startsWith("/dashboard")) {
    if (!token) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    if (token.role !== "admin") {
      // Teacher ended up on admin route — send them home
      return NextResponse.redirect(new URL("/teacher", request.url));
    }
    return NextResponse.next();
  }

  // ── /teacher/* — teacher only ──────────────────────────────────────────
  if (pathname.startsWith("/teacher")) {
    if (!token) {
      return NextResponse.redirect(new URL("/", request.url));
    }
    if (token.role !== "teacher") {
      // Admin ended up on teacher route — send them home
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  // Include "/" and "/forgot-password" so the login redirect logic above runs
  matcher: ["/", "/forgot-password/:path*", "/dashboard/:path*", "/teacher/:path*"],
};
