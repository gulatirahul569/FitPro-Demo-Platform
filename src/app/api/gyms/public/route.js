import { NextResponse } from "next/server";
import { FEATURES } from "@/lib/features";
import { getAllGyms } from "@/lib/models/gym";

export async function GET() {
  if (!FEATURES.gyms) {
    return NextResponse.json({ error: "Not available." }, { status: 404 });
  }

  const gyms = await getAllGyms();
  const serialized = gyms.map((g) => ({ _id: g._id.toString(), name: g.name, location: g.location }));
  return NextResponse.json({ gyms: serialized });
}