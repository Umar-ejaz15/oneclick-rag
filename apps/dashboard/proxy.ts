import { NextResponse, type NextRequest } from "next/server";

/** Send signed-out visitors to the login page (the session itself is verified on the server) */
export function proxy(req: NextRequest) {
  if (!req.cookies.get("ocr_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(req.nextUrl.pathname)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/dashboard/:path*"] };
