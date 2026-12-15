import { getAppContainer } from "@/core/container";

export const dynamic = "force-dynamic";

/**
 * Next.js route adapter delegating live CoinGecko fiat FX rates to PoolSimulationRouter.
 */
export async function GET(request: Request): Promise<Response> {
  return await getAppContainer().poolSimulationRouter.getFiatRates(request);
}
