import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/require-admin";
import { refreshUsageSnapshots } from "@/lib/usage/collector";

export async function POST(request: Request) {
  const session = await getAdminSession();

  if (!session) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(request.url);
  const force = url.searchParams.get("force") === "1";
  const result = await refreshUsageSnapshots(force);

  return NextResponse.json({
    ok: result.ok,
    inserted: result.inserted,
    message: result.message,
    snapshots: result.snapshots
  });
}
