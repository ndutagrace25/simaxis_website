import { NextRequest, NextResponse } from "next/server";

// Server-side only. The browser talks to this site's /api routes, which call
// the backend from here, so the backend URL never appears in the visitor's
// network tab. Neither setting below is NEXT_PUBLIC_, so neither reaches the
// browser bundle.
//   BACKEND_API_URL       backend base URL
//   WEBSITE_PROXY_SECRET  shared secret; must match the backend's value
const BACKEND_API_URL =
  process.env.BACKEND_API_URL || "https://simaxis-backend.onrender.com";

// The visitor's IP, so the backend can rate-limit each visitor separately.
const clientIp = (request: NextRequest) =>
  request.headers.get("x-real-ip") ||
  request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
  "";

// Calls `path` on the backend and relays its status and JSON body.
export const forwardToBackend = async (
  request: NextRequest,
  path: string,
  init: { method: "GET" | "POST"; body?: unknown }
) => {
  try {
    const response = await fetch(`${BACKEND_API_URL}${path}`, {
      method: init.method,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-Website-Proxy-Secret": process.env.WEBSITE_PROXY_SECRET || "",
        "X-Website-Client-Ip": clientIp(request),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });

    const data = await response.json().catch(() => ({}));
    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    console.error("Backend request failed:", path, error);
    return NextResponse.json(
      { message: "The service is unavailable right now. Please try again shortly." },
      { status: 502 }
    );
  }
};
