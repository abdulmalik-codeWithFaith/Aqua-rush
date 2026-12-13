import { NextResponse } from "next/server";
import { adminDb, uidFromRequest } from "@/lib/firebaseAdmin";
import { DEFAULT_VEHICLE, VEHICLES } from "@/lib/vehicles";


export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let vehicleId: unknown;
  try {
    vehicleId = ((await req.json()) as { vehicleId?: unknown }).vehicleId;
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  const vehicle = VEHICLES.find((v) => v.id === vehicleId);
  if (!vehicle) return NextResponse.json({ error: "no-vehicle" }, { status: 400 });

  const db = adminDb();
  const userRef = db.doc(`users/${uid}`);

  try {
    const out = await db.runTransaction(async (tx) => {
      const user = await tx.get(userRef);
      if (!user.exists) return { error: "no-user" as const };
      const owned = (user.get("owned") as string[] | undefined) ?? [];
      if (vehicle.id !== DEFAULT_VEHICLE && !owned.includes(vehicle.id)) return { error: "not-owned" as const };
      tx.update(userRef, { selectedVehicle: vehicle.id });
      return { ok: true as const };
    });

    if (out.error) return NextResponse.json(out, { status: out.error === "not-owned" ? 403 : 404 });
    return NextResponse.json(out);
  } catch (err) {
    console.error("garage/select failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}