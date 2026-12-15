import { getAppContainer } from "@/core/container";

export const dynamic = "force-dynamic";

/**
 * Next.js route adapter for the Solana token browser (trending or busiest tokens).
 */
export async function GET(request: Request): Promise<Response> {
  return await getAppContainer().tokenSafetyRouter.getTokenBrowse(request);
}
