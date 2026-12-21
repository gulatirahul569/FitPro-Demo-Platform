import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { DEVICE_COOKIE, getDeviceBooking } from "@/lib/deviceBooking";
import {
  DEFAULT_FITNESS_STATE,
  getUserMobileOverview,
  saveMobileFitnessState,
} from "@/lib/models/mobileFitness";

export async function GET(request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({
        authenticated: false,
        fitness: { ...DEFAULT_FITNESS_STATE },
        bookings: [],
        enrollment: null,
        latestLead: null,
        deviceBooking: await getDeviceBooking(request.cookies.get(DEVICE_COOKIE)?.value),
      });
    }

    const overview = await getUserMobileOverview(session.user);
    return NextResponse.json({
      authenticated: true,
      ...overview,
    });
  } catch (error) {
    console.error("Mobile fitness GET error:", error);
    return NextResponse.json(
      { error: "Unable to load fitness overview." },
      { status: 500 }
    );
  }
}

export async function PATCH(request) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
    }

    const fitness = await saveMobileFitnessState(session.user.id, body);
    return NextResponse.json({ fitness });
  } catch (error) {
    console.error("Mobile fitness PATCH error:", error);
    return NextResponse.json(
      { error: "Unable to save fitness state." },
      { status: 500 }
    );
  }
}
