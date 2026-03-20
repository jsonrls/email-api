import { NextRequest, NextResponse } from "next/server";

export async function middleware(request: NextRequest) {
  try {
    // CORS preflight requests (OPTIONS) don't include application headers
    // like `x-api-key`. Let them pass to the route handler.
    if (request.method === "OPTIONS") {
      return NextResponse.next();
    }

    const apiKey = request.headers.get("x-api-key");

    if (!apiKey) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Missing x-api-key header",
          },
        },
        { status: 401 },
      );
    }

    // Middleware must stay lightweight (no Supabase calls). Route handler
    // performs RPC auth + quota enforcement.
    return NextResponse.next();
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to process API key authentication",
        },
      },
      { status: 500 },
    );
  }
}

export const config = {
  matcher: ["/api/v1/:path*"],
};
