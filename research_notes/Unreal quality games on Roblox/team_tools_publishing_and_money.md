# Team, tools, publishing and money

*State of things on 23 December 2026. Tags: `[official]` is Roblox about itself, so also marketing; `[data]` is from an API or dataset; `[inference]` is mine. Robux is Roblox's currency: $9.99 buys 1,000 on the web but 800 in the phone or console app ([prices, 2026-08-23](https://www.thepricer.org/how-much-do-robux-cost/)) `[press]`.*

**In short.** Publishing is nearly free, and a prototype can be live in weeks. Being noticed and paid is the hard part: the median creator in Roblox's cash-out programme earned about $1,500 in a year. Realistic graphics alone do not bring players. At 01:15 UTC on 24 December 2026 the realistic shooter Frontlines Versus had 13 people playing; the stylised shooter RIVALS had 167,227 ([games API](https://games.roblox.com/v1/games?universeIds=7521877734,6035872082)) `[data]`.

## 1. Which skills does a high-quality game need, what do teams look like, and what do contractors charge?

### Takeaway
Several recent hits came from one to five people in one to three months. High-fidelity action games took experienced studios six to nine months just to reach public testing. A programmer can cover code, design, data and publishing; the skills to buy are environment art, animation and sound.

### Cited Findings

| Game | People | Time |
|---|---|---|
| Crazy Pilots | 1, with 11 years in games | Just over a month; 20 million+ visits in a month ([2026-12-09](https://www.pocketgamer.biz/what-does-it-take-to-build-and-sustain-a-game-on-roblox/)) `[press]` |
| SpongeBob Tower Defense | 4 | 6 weeks, then 52 weekly updates ([2026-04-06](https://www.deconstructoroffun.com/blog/how-to-build-a-real-business-on-roblox-in-2026)) `[press]` |
| 99 Nights in the Forest | 3 creators (design and art direction, programming, modelling), an artist, an animator | 3 months; earlier projects took 6 ([2025-10-31](https://devforum.roblox.com/t/4036940)) `[official]` |
| StarForge, action role-playing game | Veteran mobile studio | "Less than 9 months" from first opening Roblox's editor to live, against 4 years for its Unreal game. In live testing in September 2026, its day 1 return (new players back the next day) was "horrible" ([talk, 30:37 and 13:28](https://www.youtube.com/watch?v=vumAuOqSmNA)) `[developer]` |
| Drifters, shooter led by a Bungie co-founder | 5 staff plus art contractors, "10 or 12 people" | About 6 months to testing. Weapons took 5–8 weeks because Roblox has no complete weapon system ([interview](https://www.youtube.com/watch?v=Zn9u4sTNTag)) `[developer]` |
| Frontlines, realistic shooter | 2 for the prototype | Began 2017, live by [March 2023](https://www.pocketgamer.biz/maximilian-studios-on-the-success-of-frontlines-you-dont-need-a-3000-rig-or-a-500-console-you-can-boot-it-up-on-your-mobile-device). One person spent six months on weapon audio ([2026-07-01](https://about.roblox.com/newsroom/2026/07/roblox-studio-fidelity-creator-interviews-twin-atlas-fluorlite-maximillian-ecos)) `[official]` |

- Roblox calls 2–5 people ideal for its Incubator, with engineering, art and design covered ([docs](https://create.roblox.com/docs/creator-programs/incubator)) `[official]`.
- Performance work is a core skill: the most common devices are Android phones and tablets with 2–4 GB of memory ([guide, 2026-06-16](https://www.youtube.com/watch?v=m6zSJpk6neU)) `[official]`.
- AI helps code more than animation. One developer spent four full days prompting for one usable animation ([talk, 24:22](https://www.youtube.com/watch?v=KB5iAzy86Fo)) `[developer]`.

**Contractor prices, 2026.** I found no neutral survey. These sources promote agencies or sell the service, so read them as asking prices.

| Job | Price |
|---|---|
| Programmer, hourly | $15–$40 mid-level; $50–$120+ senior ([source](https://game-ace.com/blog/how-to-hire-the-best-roblox-game-developer/)) |
| 3D: a prop / a rigged character or vehicle / a pack of 5–20 models | $15–$75 / $75–$400 / $400–$2,000 ([source](https://geekvibesnation.com/cost-to-make-a-roblox-game/)) |
| Animation: one / combat set / full character set | $15–$75 / $75–$400 / $400–$1,500 (same) |
| Sound: one track / soundtrack and effects library | $15–$100 / $500–$3,000 (same) |
| Whole mid-size game from an agency | €20,000–€55,000, 2–4 months ([source](https://game-ace.com/blog/how-much-does-it-cost-to-make-a-roblox-game/)) |

### Inferences
- Art, animation and sound for one polished area: about $3,000–$18,500 at those prices (4–6 model packs, 3 rigged characters, 2 combat sets, 1 full animation set, 1 sound library).
- Plan a solo realistic game at nine months or more. The fast hits used simpler looks and people who already knew the platform.

### Gaps
No failure rate for high-fidelity games is published.

## 2. What toolchain works for a programmer?

### Takeaway
Start with Studio (Roblox's editor), Script Sync, Git, strict types and the built-in AI connection. All are LIVE. Add Rojo when the team or the number of levels grows. The worst trap: automated publishing skips realistic material maps.

### Cited Findings

| Tool | Status | Advice and trap |
|---|---|---|
| Studio | LIVE, free | Windows and Mac only ([docs](https://create.roblox.com/docs/studio/setup)) |
| Script Sync: scripts as files, for Git and VS Code | LIVE since [2026-06-17](https://devforum.roblox.com/t/4688454) | Use it; suggested for teams under five ([docs](https://create.roblox.com/docs/projects/file-based-workflows)). Only scripts and folders sync, script tags and attributes can be lost, and merging in Git does not update the game ([docs](https://create.roblox.com/docs/scripting/sync)) |
| Rojo: community tool that also handles whole projects | LIVE, 7.8.1 on [2026-12-19](https://github.com/rojo-rbx/rojo/releases) | Later. "Most teams don't need fully managed Rojo, and it adds significant complexity" ([docs](https://create.roblox.com/docs/projects/file-based-workflows)). |
| Wally: packages | LIVE | The one Roblox documents, but the last stable release is from 2023-06-05; an alpha came [2026-10-12](https://github.com/UpliftGames/wally/releases). Active rival: pesde, 0.7.6 on [2026-11-28](https://github.com/pesde-pkg/pesde/releases) |
| New type checker for Luau, Roblox's typed Lua | LIVE, default for non-strict code since [2025-11-20](https://devforum.roblox.com/t/4084991) | Start strict on it (`Workspace.UseNewLuauTypeSolver`), despite known bugs at release. The old one is promised only "through 2026" |
| roblox-ts: TypeScript to Luau, community | LIVE; stable 3.0.0 is from 2024-09-12, with near-daily test builds in [December 2026](https://www.npmjs.com/package/roblox-ts) | Skip for a first game. Roblox's docs never mention it (text search); official help is all Luau |
| Jest Roblox: Roblox's port of the Jest test library | LIVE, updated [2026-12-08](https://github.com/Roblox/jest-roblox) | Use it. Lune runs Luau outside Roblox for fast tests ([0.11.2, 2026-11-30](https://github.com/lune-org/lune/releases)) |
| Luau execution API: tests on Roblox servers from CI | LIVE | 5 minutes a task, 10 at once per place ([docs](https://create.roblox.com/docs/cloud/reference/features/luau-execution)). The sample project "has not been battle tested" ([repo](https://github.com/Roblox/place-ci-cd-demo)) |
| Publishing API | LIVE | Fine for code. Does not update `SurfaceAppearance` (realistic material maps), unions or editable meshes; publish those from Studio ([docs](https://create.roblox.com/docs/cloud/guides/usage-place-publishing)) |
| Studio MCP server: lets agents such as Claude Code edit, run, play and screenshot the game | LIVE since [2026-03-05](https://devforum.roblox.com/t/4474643) | Use it, on a test copy: it can change real player data ([docs](https://create.roblox.com/docs/studio/mcp-open-cloud)). You answer for its uploads; one developer was warned for fake blood the AI added ([reply](https://devforum.roblox.com/t/4975849)) |
| Headless Studio for agents | EARLY ACCESS since [2026-12-18](https://devforum.roblox.com/t/5038555) | Apply, but do not depend on it. Windows and Mac only, no undo |
| Branch and merge for whole levels | ROADMAP, early 2027 ([2026-09-18](https://devforum.roblox.com/t/4880208)) | Until then, scene work has no real merge |

- "Every workflow that stuck gave the AI a way to check its own work, and every workflow that failed could not." That developer keeps game rules as plain Luau modules tested outside Roblox, and publishes every commit automatically ([talk, 14:16–23:21](https://www.youtube.com/watch?v=KB5iAzy86Fo)) `[developer]`.

### Inferences
- For a TypeScript programmer, learning Luau costs less than adding a compiler and a second set of types without official help.
- Keep source models (Blender, GLB) in your own Git repository; the Roblox scene is not under Git.

### Gaps
I found no announcement, to 2026-12-18, on whether the old type checker ends in January 2027.

## 3. What are the publishing rules today?

### Takeaway
Reaching players aged 16+ is free and takes about two days. Reaching everyone costs about $10, refundable, plus government ID and 100 plays by "highly engaged" players.

### Cited Findings
In force now, from docs updated 2026-12-18 ([Kids and Select](https://create.roblox.com/docs/production/publishing/kids-and-select), [publish games](https://create.roblox.com/docs/production/publishing/publish-games-and-places)) `[official]`:

| Need | Ages 16+ and trusted friends | All ages |
|---|---|---|
| Account | Good standing, 2 days old | Same |
| Identity | Age check by face scan or ID | Government ID if you are 18+ |
| Security | – | 2-step verification |
| Content form | One question about age-restricted content | Full questionnaire; result must be Moderate or milder |
| Money | Free | 1,000 Robux once per game, refundable, **or** Roblox Plus ([$4.99 a month](https://www.thepricer.org/how-much-do-robux-cost/)) or Premium held for 2 months |
| Proof of players | None | Trial with age-checked 16+ players, safety review, and 100 unique plays by highly engaged players within 60 days |

- "Highly engaged" means an established account, enough time in your game, and a purchase anywhere on Roblox in the last 60 days. The exact minimums are secret. Your game need not sell anything.
- The bar was 500 at worldwide launch on 2026-06-16, 250 from [2026-08-19](https://devforum.roblox.com/t/4820164), and 100 from [2026-11-19](https://devforum.roblox.com/t/4930524). Staying listed needs 25, since [2026-07-16](https://devforum.roblox.com/t/4685717).
- Roblox says ads buy those plays at a median under $0.50 each, so "less than $50" for 100 ([keynote, 15:10](https://www.youtube.com/watch?v=53dj7AG3foA), September 2026).
- To skip the wait, expedited review costs 50,000 Robux (about $420–$500), refundable. It was 100,000 until [2026-09-11](https://devforum.roblox.com/t/4865780).
- Up to 10 friends of similar age can test before release. Home page recommendations require a custom thumbnail since [2026-10-19](https://devforum.roblox.com/t/4945086).
- Rules now gone: "ID or a purchase" ([December 2025](https://devforum.roblox.com/t/4143953)) and a compulsory subscription ([April 2026](https://devforum.roblox.com/t/4573166), 4,346 posts).
- **Risk.** Roblox's CEO confirmed on [2026-12-22](https://about.roblox.com/newsroom/2026/12/want-to-protect-kids-online-dont-push-them-off-the-safest-platforms) that the U.S. Federal Trade Commission has sued over child safety. Rules for young players could change again.

### Inferences
Release a realistic game to 16+ first and treat all ages as a later step.

### Gaps
The two docs pages disagree on when the 1,000 Robux come back: automatically after 90 days, or after keeping 25 highly engaged players for 60 days.

## 4. How does discovery work, and what does promotion cost?

### Takeaway
The "Recommended for You" row on the Home page decides most outcomes. It checks whether players who came from that row click, stay past three minutes, and return over 28 days. Even large games keep only about 10% to the next day.

### Cited Findings
- Most important signals: how often people play after seeing the tile, how many leave within 60 or 180 seconds, days played, and playtime (capped at 60 minutes a day). Next: playing with friends, days with spending, Robux spent. Only players who came from that row count ([docs](https://create.roblox.com/docs/discovery)). Since [2026-08-20](https://devforum.roblox.com/t/4779042) games strong in both return and spending get more exposure `[official]`.
- Roblox publishes no thresholds. Your dashboard compares you with similar games once you have 100 daily players, but ranking ignores those benchmarks ([docs](https://create.roblox.com/docs/production/analytics)) `[official]`.
- The best public benchmark covers 500+ games with over 1 million monthly players, August 2025 to July 2026 ([GameAnalytics, 2026-09-01](https://www.gameanalytics.com/reports/2026-roblox-report)) `[data]`. New games usually score lower.

| | Median | Top 25% | Top 10% | Top 1% |
|---|---|---|---|---|
| Return on day 1 | 10.3% | 12.9% | 15.9% | 22.2% |
| Return on day 7 | 1.6% | – | – | 9.1% |
| Return on day 30 | 0.5% | – | – | 4.7% |
| Average session, minutes | 9.8 | 12.0 | 14.7 | 21.1 |

- Its 2025 edition links session length to median day 1 return: about 4% for 0–3 minute games, 6% for 4–6, 8% for 7–12, 10% for 13–18 ([report](https://www.gameanalytics.com/reports/2025-roblox-report)) `[data]`.
- Ads averaged $0.008 a play in [August 2025](https://devforum.roblox.com/t/3862159) `[official]`. I found no newer average.
- Roblox says ads do not hurt recommendations, and that some of 2025's most popular games spent under $100 on them ([webinar, 20:16 and 28:46](https://www.youtube.com/watch?v=tUz_OekIIiU)). Some developers report the opposite: one saw growth only after stopping a $4,000 campaign ([replies, 2026-10-02](https://devforum.roblox.com/t/4909790)) `[developer]`.
- New games do break in: 28% of the top 100 by hours in August 2026 were under 90 days old ([keynote, 5:04](https://www.youtube.com/watch?v=53dj7AG3foA)) `[official]`.
- It stays a lottery. A studio head after 70 launches: "I still do not know what will be a winner" ([talk, 13:11](https://www.youtube.com/watch?v=bkRZeTZAvLw)) `[developer]`. A week after the ranking changed on 2026-06-15, some of his top games had lost up to 70% of revenue; three weeks later his total was higher than before ([keynote, 1:25:35](https://www.youtube.com/watch?v=3a2RbLOAl4A)).

### Inferences
A heavy scene is a discovery risk: players on weak phones who crash count as early leavers, a complaint developers already make ([replies](https://devforum.roblox.com/t/4684575)).

### Gaps
I found no public benchmark for click-through.

## 5. What does the money look like?

### Takeaway
You receive about 21–38 cents of each dollar players spend on items, or 50–70 cents if you charge dollars at the door. Income is extremely top-heavy.

### Cited Findings

| Source | Rule `[official]` | Your cash per player dollar `[inference]` |
|---|---|---|
| Items and passes | 70% of the Robux, cashed out at $0.0038 each since [2025-09-05](https://create.roblox.com/docs/production/monetization/developer-exchange) | 21 cents (phone app), 27 (web) |
| The same, bought by U.S. adults | $0.0054 each since 2026-06-08. Buyers must be age-checked; no old blocky R6 characters ([docs](https://create.roblox.com/docs/production/monetization/18-plus-devex-rate)) | 30 or 38 cents |
| Subscription priced in dollars | 70% the first month, then 100%, but paid in Robux at $0.01 each ([docs](https://create.roblox.com/docs/production/monetization/subscriptions)) | 27 cents, then 38 |
| Entry price in dollars | 50% at $9.99, 60% at $29.99, 70% at $49.99, paid in dollars; bought on desktop and web only ([docs](https://create.roblox.com/docs/production/monetization/paid-access-local-currency)) | 50–70 cents before tax |
| Creator Rewards | 5 Robux a day ($0.019) per regular spender who plays 10+ minutes, plus 35% of the first $100 from new players you bring ([docs](https://create.roblox.com/docs/creator-rewards)) | – |
| Video ads | 70% of ad revenue. Ads before free games began 2026-12-15 with no opt-out; developers object ([post](https://devforum.roblox.com/t/5032249)) | – |

- Cash-out needs 30,000 Robux ($114), once a month. Its replacement, Roblox Wallet, pays dollars every business day. Invitations began 2026-12-03 for U.S. adults working as sole proprietors; the old system ends in the U.S. in mid-2027 ([post](https://devforum.roblox.com/t/4865505)).
- Company-wide, creators received 24% of bookings in the third quarter of 2026: $403 million, down 6% on the year ([shareholder letter](https://s27.q4cdn.com/984876518/files/content_files/Q3-2026-Earnings-Shareholder-Letter.pdf)).

| Creators, 12 months to 2026-06-30 | Average earnings |
|---|---|
| Top 10 | $65.7 million |
| Top 100 | $10.8 million |
| Top 1,000 | $1.4 million |
| Ranked 1,000–10,000 | "More than $30,000" ([keynote, 2:00:13](https://www.youtube.com/watch?v=3a2RbLOAl4A)) |
| Median of 42,000+ in the cash-out programme | About $1,500 ([Dexerto](https://www.dexerto.com/roblox/robloxs-top-creators-average-65-7-million-a-year-but-most-make-far-less-3408675/)) `[press]` |

- At the end of 2025, 35,500 creators were in that programme; 23,500 took a payout that year. The rest may have kept or spent their Robux. The top 50 games took 51% of playing time in December 2025 ([annual report](https://www.sec.gov/Archives/edgar/data/1315098/000131509826000024/rblx-20251231.htm), read through a [mirror](https://www.boardroomalpha.com/sec/rblx-10-k-2026-02-11-0001315098-26-000024)).
- The market shrank: third-quarter 2026 daily users fell 9% to 138 million and hours fell 15%, but U.S. users aged 18–34 grew 26% (letter).

### Inferences
- $403 million over about 34 billion hours is 1.2 cents per player-hour. At that average, 10,000 daily players at 20 minutes each earn about $14,000 a year; $100,000 a year needs about 69,000.
- Roblox speaks of "millions of creators monetizing" ([docs](https://create.roblox.com/docs/creator-programs/convert)), so fewer than 1 in 100 reach the top 10,000.

### Gaps
A [forum post](https://devforum.roblox.com/t/4607091) says entry priced in Robux earns the adult rate since 2026-09-21; the docs page does not list it.

## 6. Which support programmes are open?

### Takeaway
All want new kinds of games, mostly for adults, which fits a realistic game. I found no cash grant.

### Cited Findings

| Programme | Status, 2026-12-18 | Offer |
|---|---|---|
| [Incubator](https://create.roblox.com/docs/creator-programs/incubator) | Deadline was 2026-12-07, but applications "are still open while we review" | Two three-month sprints from 2027-01-11. Full-time, 18+, solo welcome; a prototype gets priority |
| [Jumpstart](https://create.roblox.com/docs/creator-programs/jumpstart) | Open, rolling | Guidance, Robux for operations, promotion; "not a salary or traditional publishing deal" |
| [Standout Games](https://create.roblox.com/docs/creator-programs/standout-games) | Open | A curated Home page row seeking "Wait, that's Roblox?" looks, including "hyper-realistic 3D assets" |
| [Convert](https://create.roblox.com/docs/creator-programs/convert) | Taking applications | Roblox ports a few games already released elsewhere, free |

### Gaps
The first Incubator group (26 teams, 2026) has no published results.

## 7. What is a sensible order of work?

### Takeaway
Prove the fun and the phone performance in grey blocks. Release early to 16+ players. Buy art for one area only, and scale it after players return.

### Cited Findings
- Roblox's order: first day 1 return and session time, then day 7 and 30, then spending, "before driving too many new users" ([docs](https://create.roblox.com/docs/production/analytics)) `[official]`. Its Incubator allows three months to prove the core loop.
- RIVALS tested in grey blocks, to avoid "fleshing out a map and realizing that you wasted all your time". Friends played for two to three months. After launch the team alternated small ad bursts with fixes until recommendations picked it up around day seven or eight ([2026-12-03](https://about.roblox.com/newsroom/2026/12/publish-listen-improve-the-feedback-loop-behind-creator-success)) `[developer]`.
- Polish can fail: Overlook Bay 2 was "a more polished, more expensive sequel" that "made almost nothing" ([2026-06-16](https://zeno.fm/podcast/player-driven/episodes/betting-the-studio-zach-letter-on-surviving-the-cut-and-building-robloxs-1-licensed-game/)) `[press]`.
- StarForge's chief regrets not shipping the prototype. Graphics "matter more for adults than kids", he says, but consistency beats budget, and "sometimes photo realism can actually block meaning" ([talk, 12:28 and 24:35](https://www.youtube.com/watch?v=vumAuOqSmNA)) `[developer]`.

### Inferences: a plan with stop signs
The gates are my judgement, set from the benchmarks in section 4.

| Step | Do | Spend | Continue if | Stop or rethink if |
|---|---|---|---|---|
| 1. Weeks 1–3 | Core action and hardest physics in grey blocks | One 2–4 GB Android phone | Friends ask to play again; it runs smoothly on that phone | It is not fun in grey |
| 2. Weeks 4–10 | First session, sound, measurements; release to 16+ | $50–$200 of ads | Day 1 return 6–8%, sessions 7+ minutes, both rising | Under 4% and 4 minutes after three rounds of fixes |
| 3. Months 3–5 | One finished area in the final look | $3,000–$18,500 | Day 1 return 10%+, sessions 10+ minutes | Art improves neither clicks nor return |
| 4. Months 5–9 | More content, sales, all ages, regular updates | 1,000 Robux, plus ads from earnings | Day 7 return 1.6%+; income covers costs | Flat after three months of updates |

## Could not verify
- Contractor rates from a neutral source; player numbers for Drifters and StarForge.
- Whether ads harm recommendations.
- Details of the FTC case beyond Roblox's statement and headlines.
- Why Frontlines Versus is so empty. It is one reading in Christmas week (a second, two minutes later, matched), so it shows scale, not cause.

## What surprised me
- "100%" of a dollar subscription is worth 38 cents on the dollar at cash-out.
- Two games made almost entirely with AI, Break and Steal an Egg and Huss Valley, reached Roblox's top 20 by players in the third quarter of 2026. Users of Build, Roblox's prompt-to-game tool, published over 70,000 games during a test in four countries ([shareholder letter](https://s27.q4cdn.com/984876518/files/content_files/Q3-2026-Earnings-Shareholder-Letter.pdf)) `[official]`. Speed and novelty seem to beat polish `[inference]`.
