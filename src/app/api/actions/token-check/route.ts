import { getAppContainer } from "@/core/container";

export const dynamic = "force-dynamic";

/**
 * Next.js route adapter for Solana Actions (Blinks) preflight, metadata GET, and transaction POST.
 */
export async function OPTIONS(request: Request): Promise<Response> {
  return getAppContainer().blinkActionRouter.optionsBlink(request);
}

export async function GET(request: Request): Promise<Response> {
  return await getAppContainer().blinkActionRouter.getBlink(request);
}

export async function POST(request: Request): Promise<Response> {
  return await getAppContainer().blinkActionRouter.postBlink(request);
}
