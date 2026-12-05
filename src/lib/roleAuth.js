import { NextResponse } from "next/server";
import { auth } from "@/auth";

/**
 * Checks session authentication and allowed roles.
 * Returns { user } on success or { error: NextResponse } (401/403) on failure.
 */
export async function requireRole(allowedRoles) {
  const session = await auth();
  const user = session?.user;

  if (!user?.id) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  if (!allowedRoles.includes(user.role)) {
    return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) };
  }

  return { user };
}
