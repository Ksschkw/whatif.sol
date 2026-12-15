# WhatIf.sol design philosophy

WhatIf.sol is built for someone who is new to crypto and has nobody to ask.
Every screen should make sense to that person on first sight, without a glossary.

## The seven rules

1. **One human question per screen.** Each bench opens with the question a newcomer
   would actually ask ("If I buy this token, can I get my money back out?"), never with
   the name of a metric.
2. **An everyday picture first.** Under the question sits one "Think of it like..." line
   that maps the idea onto something from ordinary life: checking the exits of a building,
   renting coins to a market stall, a weather forecast for your wallet, an umbrella,
   an exchange booth.
3. **Plain words first, jargon second.** Every row leads with a plain question and a
   plain answer. The real term (mint authority, slippage, impermanent loss) is shown
   small and grey beside it, so people learn the word without needing it.
4. **Traffic lights, not scores.** Green means fine, amber means be careful, red means
   stop. A number is always paired with what it means for the person's money.
5. **Show it happening.** Checks light up one by one, money flows between "before" and
   "after", the storm hits the wallet. Motion explains cause and effect better than a table.
6. **Always finish the sentence.** The strip at the bottom of every bench completes
   "In plain words: ..." with the outcome and one concrete next step
   ("try a much smaller amount", "add dollar coins to soften it").
7. **Be honest about the data.** Live numbers from CoinGecko and Solana RPC are labelled
   live; anything else is labelled sample. Never present a guess as a fact, and never
   tell someone a trade is safe, only what the checks found.

## Shared building blocks

All four Solana benches use `public/sims/solana_kit.js` so they look and behave the same:

| Piece | What it does |
| --- | --- |
| `SK.banner(D, question, t, analogy)` | The guide, the one question, and the "Think of it like..." line |
| `SK.TOP` | Where content starts under the banner, so every bench keeps the same rhythm |
| `SK.rows(D, rows, top, stage)` | Inspection rows that light up one by one while a test runs |
| `SK.row(D, o)` | Icon, plain question, grey jargon tag, plain answer, traffic light |
| `SK.light(D, x, y, state)` | Green tick, amber "!", red cross |
| `SK.meter(D, x, y, w, v, o)` | A green / amber / red zone meter with a pointer |
| `SK.plain(D, text, state, stamp)` | The "In plain words" strip and the verdict stamp |

### Scenes: show it happening, not a chart

Each bench acts its check out as a small scene, the way the Playbook benches do: people, coins, tanks and
weather that move while the test runs, with a short checklist beside them that lights up step by step.
A newcomer should understand what happened from the picture alone; the numbers are labels on it.

| Piece | What it draws |
|---|---|
| `SK.frame(D, top, {panel, rows})` | Splits the page into a scene (left) and a checklist panel (right), or stacks them on narrow screens |
| `SK.checks(D, list, box, stage)` | The compact checklist; on very short screens it becomes a strip of lights plus the newest answer |
| `SK.phase(prog, a, b)` | Eased 0..1 progress of one act of the animation |
| `SK.coin` / `SK.flow` | A sketched coin, and a stream of coins flying along an arc from one thing to another |
| `SK.gauge` | A half-dial with green / amber / red zones (how far the price moved) |
| `SK.padlock`, `SK.say`, `SK.rain`, `SK.hint` | A lock that snaps shut, a speech bubble, falling rain, the "press RUN TEST" hint |

The four scenes:

- **Pre-swap:** you trade through a two-tank pool; the creator's coin press and lock key are crossed out or
  red; big holders swim in the token tank as fish and one jumps out; then you try to sell back.
- **LP:** a market stall keeps a SOL jar and a dollar jar level in value, shoppers pay fees into a tip jar,
  and a balance weighs the fees against the price-swing cost. Two coin piles compare pocket and stall.
- **Wallet:** three jars under a storm (or sun); the dollar coins sit under an umbrella. A tall tank shows
  the whole wallet against your safety floor.
- **Pay / hedge:** coins go from you through an exchange booth to a shop that hands you a receipt, or spill
  when the pool is too thin; the hedge puts a crypto jar in the rain beside a real-world jar under an umbrella.

The home page runs these same benches in place of screenshots (`LiveScene`), so what people see first is
exactly what the app does.

When adding a bench, start from these pieces and the seven rules above.
