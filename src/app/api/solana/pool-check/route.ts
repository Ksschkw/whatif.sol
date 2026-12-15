import { getAppContainer } from "@/core/container";

export const dynamic = "force-dynamic";

/**
 * Next.js route adapter delegating Solana LP Reality Check requests to PoolSimulationRouter.
 */
export async function GET(request: Request): Promise<Response> {
  return await getAppContainer().poolSimulationRouter.getPoolCheck(request);
}
