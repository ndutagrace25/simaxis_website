import { NextRequest } from "next/server";
import { forwardToBackend } from "../../../lib/backend";

export const dynamic = "force-dynamic";

// GET /api/check-token?meter_number=XXXXXXXXXXX → last 3 tokens for a meter.
export async function GET(request: NextRequest) {
  const meterNumber = request.nextUrl.searchParams.get("meter_number") || "";
  return forwardToBackend(
    request,
    `/tokens/public/last-token?meter_number=${encodeURIComponent(meterNumber)}`,
    { method: "GET" }
  );
}
