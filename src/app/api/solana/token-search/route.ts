import { getAppContainer } from "@/core/container";

export const dynamic = "force-dynamic";

/**
 * Next.js route adapter delegating Solana token/pool search to TokenSafetyRouter.
 */
export async function GET(request: Request): Promise<Response> {
  return await getAppContainer().tokenSafetyRouter.getTokenSearch(request);
}
