import { NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  listNotifications,
  countUnread,
  deleteNotification,
  deleteAllNotifications,
} from "@/lib/models/notification";

// ?count=1 returns only the unread number (used by the bell every minute).
export async function GET(request) {
  const session = await auth();
  const user = session?.user;

  if (!user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);

    if (searchParams.get("count")) {
      return NextResponse.json({ unread: await countUnread(user) });
    }

    const [items, unread] = await Promise.all([
      listNotifications(user, { limit: 20 }),
      countUnread(user),
    ]);

    return NextResponse.json({ items, unread });
  } catch (error) {
    console.error("Notifications fetch error:", error);

    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}

// DELETE /api/notifications?id=...  removes one alert from the person's bell
// DELETE /api/notifications?all=1   clears the person's whole bell
export async function DELETE(request) {
  const session = await auth();
  const user = session?.user;

  if (!user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);

    if (searchParams.get("all")) {
      await deleteAllNotifications(user);

      return NextResponse.json({ ok: true });
    }

    const ok = await deleteNotification(user, searchParams.get("id") || "");

    return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
  } catch (error) {
    console.error("Notifications delete error:", error);

    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
