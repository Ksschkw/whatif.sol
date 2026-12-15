import { currentUser, errorResponse, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { createCustomSim, createGuestSim, customToDef, guestAllowed } from "@/lib/sims-server";

export const maxDuration = 120;

/** This person's AI-built benches (without code). */
export async function GET() {
  try {
    const user = await requireUser();
    return Response.json({ sims: (await db.listCustomSims(user.id)).map(customToDef) });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Build a new bench from a plain-language request. Signed in: saved to the account. Guest: returned for the browser to keep. */
export async function POST(req: Request) {
  try {
    const user = await currentUser();
    const { request, memoryOn } = (await req.json()) as { request?: string; memoryOn?: boolean };
    if (!request || request.trim().length < 8) return Response.json({ error: "Describe what you want to simulate (a sentence or two)." }, { status: 400 });
    if (user) return Response.json(await createCustomSim(user, request.trim(), { memoryOn }));
    const who = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "guest";
    if (!guestAllowed(who)) return Response.json({ error: "That's a lot of new benches for one hour. Sign in to keep building." }, { status: 429 });
    return Response.json(await createGuestSim(request.trim().slice(0, 2000)));
  } catch (e) {
    console.error("[sims] create failed", e);
    return errorResponse(e);
  }
}
