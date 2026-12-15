import { getAppContainer } from "@/core/container";

export const dynamic = "force-dynamic";

/**
 * Next.js route adapter delegating pre-swap Solana token checks to TokenSafetyRouter.
 */
export async function GET(request: Request): Promise<Response> {
  return await getAppContainer().tokenSafetyRouter.getTokenCheck(request);
}
