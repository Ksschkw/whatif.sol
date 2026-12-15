import App from "@/components/App";
import Landing from "@/components/Landing";
import { currentUser } from "@/lib/auth";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string; sandbox?: string }>;
}) {
  const [user, query] = await Promise.all([currentUser(), searchParams]);
  const autoDemo = query.demo === "1";
  const sandbox = query.sandbox === "1" || autoDemo;

  if (user) {
    return <App autoDemo={autoDemo} />;
  }
  if (sandbox) {
    return <App sandbox autoDemo={autoDemo} />;
  }
  return <Landing signedIn={false} />;
}
