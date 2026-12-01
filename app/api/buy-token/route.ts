import { NextRequest, NextResponse } from "next/server";
import { forwardToBackend } from "../../../lib/backend";

export const dynamic = "force-dynamic";

// POST /api/buy-token { meter_number, phone, amount } → sends an M-Pesa STK
// push. Only these three fields are passed on to the backend.
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ message: "Invalid request." }, { status: 400 });
  }
  const { meter_number, phone, amount } = body as Record<string, unknown>;
  return forwardToBackend(request, "/payments/public/buy-token", {
    method: "POST",
    body: { meter_number, phone, amount },
  });
}
