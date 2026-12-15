import { getAppContainer } from "@/core/container";

export const dynamic = "force-dynamic";

/**
 * Next.js route adapter delegating Solana wallet digest requests to WalletDigestRouter.
 */
export async function GET(request: Request): Promise<Response> {
  return await getAppContainer().walletDigestRouter.getWalletDigest(request);
}
