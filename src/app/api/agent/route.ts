/**
 * Autonomous multi-step AI agent endpoint powering live Demo, Sandbox, and instant quick checks.
 * Grounded in CoinGecko + Solana RPC domain services with zero login friction.
 */

import { nanoid } from "nanoid";
import { getAppContainer } from "@/core/container";
import { cleanLiveContext, runAutonomousAgentPipeline } from "@/lib/agent-tools";

export const maxDuration = 60;

export async function POST(req: Request) {
  const correlationId = `ag-${nanoid(8)}`;
  const { rateLimiter } = getAppContainer();
  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";

  try {
    rateLimiter.assertAllowed(`agent:${clientIp}`, correlationId, "agent.run");
    const body = (await req.json()) as {
      prompt?: string;
      simId?: string;
      memoryOn?: boolean;
      live?: unknown;
    };
    const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 1200) : "";
    if (!prompt) {
      return Response.json(
        { error: "Tell the agent what Solana token, pool, payment, or wallet to inspect." },
        { status: 400 },
      );
    }

    const outcome = await runAutonomousAgentPipeline({
      prompt,
      currentSimId: typeof body.simId === "string" && body.simId ? body.simId : "solana_preswap",
      memoryOn: body.memoryOn !== false,
      live: cleanLiveContext(body.live),
    });

    return Response.json(outcome);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not complete autonomous check.";
    return Response.json({ error: message }, { status: 429 });
  }
}
