import { currentUser } from "@/lib/auth";
import { MODEL_LABEL } from "@/lib/llm";

export async function GET() {
  const user = await currentUser();
  if (!user) return Response.json({ user: null });
  return Response.json({ user: { id: user.id, username: user.username }, model: MODEL_LABEL });
}
