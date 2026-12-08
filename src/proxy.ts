import { createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Workspace gate. The internal workspace is for the founder only. When
 * WORKSPACE_PASSCODE is set, /workspace routes require a cookie set by the
 * unlock page. Without a passcode (local development) access is open and the
 * workspace shows a warning banner.
 *
 * This is deliberately not an auth system: no accounts, no sessions store.
 * Client data lives in the founder's browser; the gate only stops strangers
 * from seeing an empty tool.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith("/workspace") || pathname.startsWith("/workspace/unlock")) {
    return NextResponse.next();
  }
  const passcode = process.env.WORKSPACE_PASSCODE;
  if (!passcode) return NextResponse.next();

  if (tokenMatches(request.cookies.get("rt_ws")?.value, passcode)) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/workspace/unlock";
  url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

/**
 * The cookie value: a keyed SHA-256 digest of a fixed label, with the passcode as the key.
 * The passcode itself is never stored in the cookie, and the value cannot be forged without it.
 */
export function expectedToken(passcode: string): string {
  return `v2.${createHmac("sha256", passcode).update("reputrail-workspace").digest("hex")}`;
}

/** Compares in constant time, so the response time says nothing about how much of a guess was right. */
export function safeEqual(a: string, b: string): boolean {
  const x = createHmac("sha256", "compare").update(a).digest();
  const y = createHmac("sha256", "compare").update(b).digest();
  return timingSafeEqual(x, y);
}

export function tokenMatches(cookie: string | undefined, passcode: string): boolean {
  return typeof cookie === "string" && cookie.length > 0 && safeEqual(cookie, expectedToken(passcode));
}

export const config = {
  matcher: ["/workspace/:path*"],
};
