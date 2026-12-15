import { currentUser, errorResponse } from "@/lib/auth";
import type { ParamSpec } from "@/lib/sims";
import { guestAllowed, reviseCustomSim, reviseGuestSim } from "@/lib/sims-server";

export const maxDuration = 120;

type Ctx = { params: Promise<{ id: string }> };

/** { error } = the browser saw it crash, fix it. { change } = the person wants it different. */
export async function POST(req: Request, { params }: Ctx) {
  try {
    const user = await currentUser();
    const { id } = await params;
    const body = (await req.json()) as {
      error?: string;
      change?: string;
      /** guests only: the bench as their browser holds it */
      guest?: { name?: string; tagline?: string; brief?: string; params?: ParamSpec[]; code?: string; version?: number };
    };
    if (!body.error && !body.change) return Response.json({ error: "Nothing to change" }, { status: 400 });
    const how = { error: body.error?.slice(0, 600), change: body.change?.slice(0, 800) };
    if (user) return Response.json(await reviseCustomSim(user, id, how));
    const g = body.guest;
    if (!g?.code || !Array.isArray(g.params) || !id.startsWith("c-g")) return Response.json({ error: "Not signed in" }, { status: 401 });
    const who = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "guest";
    if (!guestAllowed(who)) return Response.json({ error: "That's a lot of rebuilds for one hour. Sign in to keep going." }, { status: 429 });
    const base = { spec: { name: String(g.name ?? "Bench").slice(0, 80), tagline: String(g.tagline ?? "").slice(0, 200), brief: String(g.brief ?? "").slice(0, 1500), params: g.params.slice(0, 16), keywords: [] }, code: g.code.slice(0, 60000) };
    return Response.json(await reviseGuestSim(id, base, Number(g.version) || 1, how));
  } catch (e) {
    console.error("[sims] revise failed", e);
    return errorResponse(e);
  }
}
