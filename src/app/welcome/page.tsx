import type { Metadata } from "next";
import Landing from "@/components/Landing";
import { currentUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "WhatIf.sol: test Solana swaps, LPs & wallets before you spend a cent",
};

/** The landing page, reachable when signed in too (linked from settings). */
export default async function Welcome() {
  const user = await currentUser();
  return <Landing signedIn={!!user} />;
}
