import { NextRequest, NextResponse } from "next/server";
import { forwardToBackend } from "../../../../lib/backend";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// GET /api/buy-token/<request id> → sent | paid | not_paid | failed | rejected
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  if (!UUID.test(params.id)) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }
  return forwardToBackend(request, `/payments/public/buy-token/${params.id}`, {
    method: "GET",
  });
}
