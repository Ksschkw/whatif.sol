import { storageStatus } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Quick check of where saved data goes. Says nothing secret: no URLs, keys or counts. */
export async function GET() {
  const { storage, persistent } = await storageStatus();
  return Response.json({ ok: true, storage, persistent });
}
