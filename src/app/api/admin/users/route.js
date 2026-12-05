import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { auth } from "@/auth";
import { createUser, getAllUsers, getUserByEmail } from "@/lib/models/user";

const VALID_ROLES = ["user", "trainer", "admin", "gym-owner", "sales"];

export async function GET() {
  const session = await auth();

  if (!session?.user || session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const users = await getAllUsers();

  // Never send password hashes to the client, even an admin client
  const safeUsers = users.map(({ password, ...rest }) => ({
    ...rest,
    _id: rest._id.toString(),
    createdAt: rest.createdAt?.toISOString(),
    updatedAt: rest.updatedAt?.toISOString(),
  }));

  return NextResponse.json({ users: safeUsers });
}

export async function POST(request) {
  const session = await auth();

  if (!session?.user || session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");
    const role = String(body?.role || "sales").trim();

    if (!name) {
      return NextResponse.json({ error: "Name is required." }, { status: 400 });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Valid email is required." }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }
    if (!VALID_ROLES.includes(role)) {
      return NextResponse.json({ error: "Invalid role." }, { status: 400 });
    }

    const existing = await getUserByEmail(email);
    if (existing) {
      return NextResponse.json(
        { error: "A user with this email already exists." },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const insertedId = await createUser({
      name,
      email,
      hashedPassword,
      role,
    });

    return NextResponse.json(
      {
        user: {
          _id: insertedId.toString(),
          name,
          email,
          role,
          createdAt: new Date().toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/admin/users error:", error);
    return NextResponse.json(
      { error: "Failed to create user account." },
      { status: 500 }
    );
  }
}