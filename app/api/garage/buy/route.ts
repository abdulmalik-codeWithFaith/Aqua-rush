import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb, uidFromRequest } from "@/lib/firebaseAdmin";
import { VEHICLES } from "@/lib/vehicles";
import { balanceOf, changeBalance, walletRef } from "@/lib/wallet";

export async function POST(req: Request) {
  const uid = await uidFromRequest(req);
  if (!uid) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let vehicleId: unknown;
  try {
    vehicleId = ((await req.json()) as { vehicleId?: unknown }).vehicleId;
  } catch {
    return NextResponse.json({ error: "bad-request" }, { status: 400 });
  }
  // The price comes from the server's own catalog, never from the request
  const vehicle = VEHICLES.find((v) => v.id === vehicleId);
  if (!vehicle || vehicle.price <= 0) return NextResponse.json({ error: "no-vehicle" }, { status: 400 });

  const db = adminDb();
  const userRef = db.doc(`users/${uid}`);

  try {
    const out = await db.runTransaction(async (tx) => {
      const [user, wallet] = await Promise.all([tx.get(userRef), tx.get(walletRef(userRef))]);
      if (!user.exists) return { error: "no-user" as const };

      // Already owned: just report success, so a double tap can never charge twice
      const owned = (user.get("owned") as string[] | undefined) ?? [];
      if (owned.includes(vehicle.id)) return { ok: true as const };

      if (balanceOf(user, wallet) < vehicle.price) return { error: "insufficient" as const };

      changeBalance(tx, userRef, user, wallet, -vehicle.price);
      tx.update(userRef, {
        owned: FieldValue.arrayUnion(vehicle.id),
        selectedVehicle: vehicle.id,
      });
      tx.set(userRef.collection("ledger").doc(), {
        type: "purchase",
        amount: vehicle.price,
        other: vehicle.name,
        createdAt: FieldValue.serverTimestamp(),
      });
      return { ok: true as const };
    });

    if (out.error) return NextResponse.json(out, { status: out.error === "insufficient" ? 409 : 404 });
    return NextResponse.json(out);
  } catch (err) {
    console.error("garage/buy failed", err);
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}