import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { markRead } from "@/lib/models/notification";

export async function POST(request) {
  const session = await auth();
  const user = session?.user;

  if (!user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    const ok = await markRead(user, {
      all: body?.all === true,
      id: typeof body?.id === "string" ? body.id : "",
    });

    return NextResponse.json({ ok });
  } catch (error) {
    console.error("Notifications read error:", error);

    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
