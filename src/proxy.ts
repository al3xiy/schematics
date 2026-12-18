import { NextResponse, type NextRequest } from "next/server"

import { auth } from "@/lib/auth/server"

const protect = auth.middleware({ loginUrl: "/sign-in" })

export default async function proxy(request: NextRequest) {
  // Guests can use the blank board and the AI-free parts of the editor.
  if (request.nextUrl.pathname === "/design/new") {
    return NextResponse.next()
  }

  return protect(request)
}

export const config = {
  matcher: ["/dashboard/:path*", "/design/:id*", "/settings"],
}
