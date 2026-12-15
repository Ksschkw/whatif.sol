import { getAppContainer } from "@/core/container";

export const dynamic = "force-dynamic";

/**
 * Next.js route adapter delegating CoinGecko RWA market comparisons to PoolSimulationRouter.
 */
export async function GET(request: Request): Promise<Response> {
  return await getAppContainer().poolSimulationRouter.getRwaMarkets(request);
}
