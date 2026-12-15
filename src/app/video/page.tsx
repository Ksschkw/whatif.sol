import type { Metadata } from "next";
import Link from "next/link";
import { InkArt } from "@/components/Doodles";
import VideoPlayerWithChapters from "@/components/VideoPlayerWithChapters";

export const metadata: Metadata = {
  title: "WhatIf.sol: demo video",
  description: "A 2:50 walkthrough of WhatIf.sol checking Solana tokens, LP positions, USDC payments, and wallets with live CoinGecko data.",
};

/** The demo video page that the "Watch demo video" buttons open. */
export default function VideoPage() {
  return (
    <main className="graph-paper min-h-dvh overflow-x-clip">
      <header className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center gap-3">
        <Link href="/" className="flex items-center gap-2 min-w-0 shrink-0">
          <InkArt name="whatif-logo" label="WhatIf.sol" className="w-8 h-8 text-navy shrink-0" />
          <span className="hand text-2xl leading-none">WhatIf.sol</span>
        </Link>
        <div className="flex-1" />
        <Link href="/?sandbox=1" className="btn-ink px-3 py-1 text-[14px] sm:text-[15px] bg-note whitespace-nowrap">
          Try it yourself →
        </Link>
      </header>

      <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-12">
        <h1 className="hand text-[32px] sm:text-[44px] leading-tight mt-2">Watch the demo</h1>
        <p className="text-[16px] text-ink-2 mt-2 max-w-[40rem]">
          See WhatIf.sol check a Solana token before a swap, weigh an LP position against just holding, and stress test a wallet, all with live CoinGecko data.
        </p>

        <VideoPlayerWithChapters />
      </section>
    </main>
  );
}
