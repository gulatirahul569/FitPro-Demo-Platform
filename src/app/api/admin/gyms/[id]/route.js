import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { auth } from "@/auth";
import { updateGym, deleteGym } from "@/lib/models/gym";
import { isSafeMediaUrl } from "@/lib/urlValidation";

export async function PATCH(request, { params }) {
  const session = await auth();

  if (!session?.user || session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid gym id." }, { status: 400 });
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const updates = {};
  if (body.name !== undefined) updates.name = String(body.name).trim();
  if (body.location !== undefined) updates.location = String(body.location).trim();
  if (body.address !== undefined) updates.address = String(body.address).trim();
  if (body.description !== undefined) updates.description = String(body.description).trim();
  if (body.phone !== undefined) updates.phone = String(body.phone).trim();
  if (body.image !== undefined) {
    const img = String(body.image || "").trim();
    if (img && !isSafeMediaUrl(img, { allowEmpty: true, allowRelative: true })) {
      return NextResponse.json({ error: "Image URL must be valid HTTPS or relative path." }, { status: 400 });
    }
    updates.image = img;
  }
  if (body.amenities !== undefined) {
    updates.amenities = Array.isArray(body.amenities)
      ? body.amenities.map((a) => String(a).trim()).filter(Boolean)
      : [];
  }

  const updated = await updateGym(id, updates);

  if (!updated) {
    return NextResponse.json({ error: "Gym not found." }, { status: 404 });
  }

  return NextResponse.json({ gym: updated });
}

export async function DELETE(request, { params }) {
  const session = await auth();

  if (!session?.user || session.user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  if (!ObjectId.isValid(id)) {
    return NextResponse.json({ error: "Invalid gym id." }, { status: 400 });
  }

  const deleted = await deleteGym(id);

  if (!deleted) {
    return NextResponse.json({ error: "Gym not found." }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
