import { storageStatus } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Quick check of where saved data goes. Says nothing secret: no URLs, hosts, keys, counts or
 * error text, only a rough kind of host and of failure.
 */
export async function GET() {
  const status = await storageStatus();
  return Response.json({ ok: true, ...status });
}
