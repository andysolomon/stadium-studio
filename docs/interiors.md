# Interiors: survey, data model and generator

What goes behind the seats (concourses, concessions, bars, toilets, shops, suites, lounges, press and broadcast rooms, stairs, lifts) is generated from design rules and from what built venues provide. This page says where those numbers come from, how far they can be trusted, and how the code holds them.

The first part of this page is the survey and the data model. The second is the generator: it places the modules on every level of a stadium, draws them, and reports what did not fit.

## What was gathered

| File | Holds |
|---|---|
| `docs/research/interiors/standards.json` | 353 design rules from codes, regulations and design guides. Each has its clause, a statement, the numbers, a quotation and a link. 44 more claims that could not be confirmed are listed under `unverified`. |
| `docs/research/interiors/venues.json` | 160 venues read one at a time, with 1,291 facts as their sources published them. Each fact has its unit, a quotation and a link. |
| `docs/research/interiors/wikipedia.json` | A harvest of every sports venue of 15,000 or more on Wikidata that has an English Wikipedia article: 3,171 venues read, 539 with at least one interior fact, and the full list. |
| `docs/research/interiors/survey.json` | 412 venues in 66 countries, with 2,094 facts about their concourses, tunnels, stairs, food, bars, clubs and team rooms. Each has a quotation and a link. 42 venues are listed with nothing found. |
| `docs/research/interiors/pictures.json` | 83 photographs of the inside of 44 of those venues on Wikimedia Commons: concourses, tunnels, stairs, food, bars, team rooms and clubs, each with its author and licence. Links only; no picture is kept in this repository. |

Rules by subject: 105 on toilets and accessible seating, 115 on movement (exits, stairs, ramps, escalators, lifts, concourses), 133 on rooms (concessions, hospitality, press and broadcast, shops, first aid, control). By origin: 114 from the United States, 94 from the United Kingdom, 29 UEFA, 26 FIFA, 16 Premier League, and the rest from Germany, Australia, Ireland, Spain, Concacaf and European standards.

The documents read most: the Guide to Safety at Sports Grounds (Green Guide), the UEFA Stadium Infrastructure Regulations 2025, the International Building Code 2021 and International Plumbing Code 2021, the 2010 ADA Standards, the Premier League Handbook 2025/26 (Section K), FIFA's Football Stadiums Guidelines, Accessible Stadia, Approved Documents K and M, the Muster-Versammlungsstättenverordnung, the National Construction Code 2022, and the 2002 architectural programme for a joint-use American football stadium in Minnesota, which is the only full room-by-room programme found in public.

Venues by region: 58 in North America, 52 in Europe, 16 in Asia, 12 in Oceania, 9 in South America, 8 in the Middle East, 5 in Africa. 132 are stadiums, 20 arenas, 8 ballparks.

Wikipedia text is CC BY-SA 4.0 and Wikidata is CC0. Codes and guides are quoted briefly, with a link to where each was read.

## How far to trust it

- **Rules.** 248 of the 353 were read in the primary document. 80 come from a secondary source that reproduces the rule, because the primary is paywalled or would not load: BS 6465 and the International Plumbing Code tables are the main ones. 25 are operator statements or trade press. `source` on each rule says which.
- **Quotations.** The research passes checked each quotation against the page it was read from. They were not checked again by hand. 17 quotations in the rooms group were assembled from table cells rather than copied as one run, and are marked `quoteExact: false`.
- **Editions.** The Green Guide was read in full in its fifth edition (2008). The sixth (2018) is not free to read; its flow rates, egress times and entry rate were confirmed from the Sports Grounds Safety Authority's worked example, and its other clauses were not.
- **Venue facts.** 211 of the 1,291 were read from an archived copy of a page that has since changed or gone. Some were added up from parts by the researcher and say so in their note. Sources are operators, architects, engineers, leagues and press; a marketing page that says "over 60 outlets" is recorded as 60.
- **Capacities.** 23 venues had no capacity among their facts. Theirs come from the current figure in the venue's Wikipedia infobox, read on 13 December 2026, and are listed in `scripts/interiors_survey.py`. Wikidata's own capacity is not used, because it often keeps a historic maximum (it gives Cairo International Stadium 100,500 where the infobox says 75,000).
- **The wide survey.** `survey.json` was gathered by some eighty small research agents on 14 December 2026, five venues to an agent, and then checked by a script. The script fetched every source again and looked for each quotation word for word; 2,094 of 2,103 were there and the other nine facts were left out. 310 facts carry a number, most often a year or a section, that their quotation does not, and `notInQuote` lists it. 291 names of stands and bars were dropped because no page read for that venue had them. That a quotation is on a page does not prove what was concluded from it, and the facts were sampled by hand, not read through. `look` is an agent's opinion of the finishes and says what it rests on. About 40% of the sources are Wikipedia articles.
- **The pictures.** Commons had pictures in a category for 184 of the 412 venues, and nearly all of them show the pitch or the outside. 2,485 pictures were listed, 281 had a title or description that named an indoor place, and 83 of those proved to show one when looked at. A picture with no such words in its title will have been missed.
- **The Wikipedia harvest.** Sentences matched by pattern are leads, not data: "20 new suites" may be an addition, not a total. Only one field from it reaches the app, the suite count in the infobox, for 128 venues outside the hand-read set.

### Not found

These were looked for and are not in the model. Each is in `unverified` with the reason.

- Suite floor area, frontage and depth. Suites are sized from seat width, tread depth and FIFA's lounge area per guest.
- Queue space at a counter, and kitchen area as a share of dining area. Queues are sized from Fruin's standing density.
- The plan length of an escalator's truss beyond its steps.
- A ratio of lifts to wheelchair spaces or to premium seats. Lift counts come from the survey, with a physical check beside them.
- The share of a crowd that uses the toilets at half-time.
- Concourse widths for most venues. Four were found: 18 m at Lincoln Financial Field, 14 m at Sky Stadium, 10 m at Adelaide Oval, and 9 to 12 m at two ballparks.
- The sixth Green Guide's sanitary ratios, BS 6465 itself, the UEFA Guide to Quality Stadiums, and *Stadia: A Design and Development Guide*.
- National toilet rules for Japan and the rest of Asia, which were not searched.

## From research to code

```
docs/research/interiors/*.json      what was read, as published
        │  scripts/interiors_survey.py
        ▼
src/interiors/survey.ts             one row a venue, metric units, generated
src/interiors/benchmarks.ts         quartiles by peer group
src/interiors/standards.ts          the rules as calculators
src/interiors/modules.ts            the module catalogue and the saved brief
src/interiors/program.ts            seats and a brief in, modules and reasons out
src/interiors/brief.ts              the brief a project gets when it has none
src/engine/circulation.ts           the generator: where every module goes
src/geometry/interiors.ts           what each module looks like
```

`python3 scripts/interiors_harvest.py <cache folder>` repeats the Wikipedia harvest. It takes about ten minutes, because both services rate-limit. `python3 scripts/interiors_survey.py` rebuilds `survey.ts`; add `--report` to see every row and every fact left out.

### Rules as calculators

`standards.ts` turns rules into functions. Each constant names the rule it came from, and `src/tests/interiors.test.ts` reads `standards.json` and checks that the code and the research carry the same numbers.

| Subject | Function | Codes |
|---|---|---|
| Toilets | `sanitary(code, spectators)` | IPC 2021, UEFA 2025, FIFA 2011, BS 6465, NCC 2022, MVStättVO |
| Wheelchair spaces | `wheelchairSpaces(code, seats)`, `accessibleToilets` | ADA 2010, Accessible Stadia, UEFA 2025, MVStättVO |
| Exits | `exitWidth`, `exitCapacity`, `ibcWidth`, `flowTime` | Green Guide, IBC 2021, NFPA 101 |
| Stairs and ramps | `stair(rise, code)`, `ramp(rise, code)` | Green Guide, IBC 2021 |
| Escalators | `escalator(rise, step, speed)` | EN 115-1 |
| Lifts | `liftShuttle(rise, load, speed, cars)` | EN 81-20, and round-trip time from first principles |
| Concourse and entry | `concourseArea`, `turnstiles` | Green Guide |
| Points of sale | `pointsOfSale(code, spectators, club)` | FIFA, MLS 2008, the 2002 NFL programme, Concacaf 2026 |
| Press and broadcast | `uefa`, `premierLeague`, `cameraHeight` | UEFA 2025 categories 1 to 4, Premier League, LaLiga, NFL |

The codes disagree, and the model keeps the disagreement. For 60,000 spectators:

| Code | Women's closets | Men's closets | Urinals |
|---|---|---|---|
| UEFA 2025 | 125 | 192 | 384 |
| MVStättVO | 425 | 142 | 284 |
| IPC 2021 | 513 | 86 | 172 |
| FIFA 2011 | 588 | 153 | 765 |

UEFA sizes for a crowd that is 80% men. A sports-arena study timed women at 152.5 seconds a visit and men at 83.6, which is why the plumbing code gives women twice the fixtures: 513 closets against 258 closets and urinals for the same number of men.

The lift calculation is physics, not a table. Travel time is `d/v + v/a` once the car reaches full speed, the round trip adds two door cycles and a second for each passenger in and out, and a car is taken as 80% full. A 1,600 kg car over a 4.5 m storey makes a round trip in 51 seconds and carries 93 people in five minutes.

### Benchmarks

Where no code sets a number, the model uses the middle of what comparable venues provide. Peer groups are European football (46 venues), American football (32), ballparks (10), arenas (20) and football elsewhere (52). A group's own figure is used once five of its venues state it; below that, the whole survey's.

Seats for each one, with the number of venues in brackets:

| Seats for each | All venues | European football | American football | Ballpark | Arena | World football |
|---|---|---|---|---|---|---|
| suite | 545 (102) | 800 (31) | 478 (30) | 696 (7) | 320 (12) | 575 (22) |
| premium seat | 12 (89) | 20 (32) | 8.3 (29) | too few (3) | 19 (7) | 30 (18) |
| food and drink outlet | 1,126 (40) | 1,892 (11) | 761 (9) | none | 566 (10) | 1,618 (10) |
| point of sale | 131 (11) | too few (2) | 158 (7) | none | too few (1) | too few (1) |
| toilet fixture | 55 (17) | too few (4) | 55 (7) | none | too few (1) | 49 (5) |
| lift | 3,043 (31) | 2,489 (7) | 4,767 (8) | too few (1) | 1,734 (5) | 3,901 (10) |
| escalator | 4,300 (23) | too few (3) | 3,151 (8) | none | 1,867 (6) | 9,097 (6) |
| wheelchair space | 284 (28) | 290 (21) | too few (1) | none | none | 373 (6) |
| press seat | 243 (21) | 243 (15) | none | none | none | 237 (6) |
| bar | 1,654 (12) | 2,647 (5) | too few (1) | none | too few (4) | too few (2) |
| club lounge | 11,067 (15) | none | 20,551 (10) | too few (2) | too few (3) | none |
| m² of club shop | 36 (6) | too few (2) | too few (1) | none | too few (3) | none |

Gross floor area runs at 2.7 m² a seat across 45 venues, and 4.0 in arenas.

Suites are the one figure with a wide base, because Wikipedia infoboxes state them. Seats for each suite, hand-read venues and infoboxes together:

| Region | Venues | Lower quartile | Middle | Upper quartile | Opened since 2000 |
|---|---|---|---|---|---|
| World | 230 | 454 | 697 | 1,099 | 696 (85) |
| Europe | 89 | 565 | 778 | 1,101 | 753 (41) |
| North America | 91 | 389 | 545 | 967 | 564 (23) |
| South America | 11 | 422 | 539 | 731 | 448 (5) |
| Asia | 16 | 770 | 888 | 2,015 | 881 (8) |
| Middle East | 6 | 554 | 1,850 | 2,844 | 1,456 (2) |
| Oceania | 9 | 556 | 795 | 1,252 | 594 (5) |
| Africa | 8 | 344 | 441 | 624 | 1,080 (1) |

The thin cells are the weak part of the survey. Toilet fixtures, points of sale, bars and shop floor are published by few venues, and mostly by American ones, so a European stadium's escalator count is borrowed from a mostly American sample. Each programme line says how many venues stand behind it and which group they are.

The normaliser leaves out what does not clearly measure the metric. A count of toilet rooms is not a count of fixtures; a retail precinct is not the club shop; a World Cup press tribune is not the permanent one. 141 facts are set aside this way.

### Modules

`modules.ts` has 27 modules in seven groups:

- **Food and drink:** concession stand, walk-through market, kiosk, bar, island bar
- **Toilets:** women's, men's, accessible, Changing Places
- **Retail:** fan shop, merchandise stand
- **Hospitality:** suite, loge box, club lounge, suite pantry
- **Press and broadcast:** commentary position, television studio, main camera platform, press box
- **Circulation:** stair, escalator, lift, ramp
- **Support:** first aid room, control room, production kitchen, beer cold room

Each is sized from the thing a brief counts. A concession stand is counted in points of sale: five feet of counter each and a staff door, twenty feet deep, with clear floor in front for a queue of eight at 0.45 m² a person. A suite is counted in guests: three in four have a 22-inch seat on the balcony, and the room behind is 1.8 m² a guest. A stair is counted in 1.8 m channels. It is a switchback of two flights side by side, no flight longer than twelve risers, so a taller storey adds flights in the same shaft and not length along the wall.

A module also carries the zone it sits in (outer wall, under the rake, island, bowl edge, core, back of house), the kinds of level it belongs on (public, club, suite, media, service), the distance to keep from a vomitory mouth, the services it needs, and anything it must be near: a bar within 30 m of beer line from a cold room, an accessible toilet within 40 m of the wheelchair spaces it serves, any toilet within 152 m of a seat.

Every module has an `assumed` line that says in words what no source fixed. The walk-through market's whole plan is assumed; so are the lift shaft, the bar's depth and the width of an escalator with its balustrades.

### The brief and the programme

A project may carry an `interiors` block: the archetype, the codes for toilets, access, exits and points of sale, the UEFA category, the share of seats that are premium, what each concourse level is for, and any counts the designer fixes. It is optional, so every saved project still opens and the file version stays at 1.

`program(seats, brief)` returns one line a module: how many, their frontage and floor area, and the reason. Each reason is one of four kinds. `Rule` is a cited code or design programme. `Survey` is the middle of the peer group. `Assumed` has no source. `Fixed` was set by the designer. It also returns what is not a room: wheelchair spaces, turnstiles, concourse floor, stair width.

For 60,000 seats on European codes it gives 75 suites, 300 points of sale in 50 stands, 125 women's closets and 576 men's fixtures, 17 accessible toilets, 85 m of stair in 24 pairs of channels, and 22,000 m² of rooms. On American codes: 126 suites, 513 women's closets, 311 wheelchair spaces and 27,700 m².

`liftsFor` is a check beside the surveyed lift count. A 1,600 kg car takes one wheelchair user and a helper at a time, so bringing 250 of them down one storey in twenty minutes needs five cars. No code sets that time.

## The generator

`planWalks` in `src/engine/circulation.ts` runs inside the layout solver. It takes the building as solved (stands, tiers, walkways, suite level) and the brief, asks `program` what the building needs, and places as much of that as the building holds. All 25 pre-built stadiums and every saved project go through it; none of them stores rooms.

### The brief a project starts with

A project with no `interiors` block gets one from `briefFor`, read from the building. The sport picks the tradition and its codes. The tiers name the concourse levels: a short tier between two longer ones (60% of the longest or less) is a club tier and its concourse a club concourse. The UEFA category follows the target seats. The suites already drawn are the suites wanted, and the premium share is those suites' guests plus the seats of any club tier. A project with suites switched off is asked for no suites, pantries or lounges.

The seven surveyed venues store a brief of their own, with the counts their sources published: suites, lifts, escalators and food outlets. So Arrowhead is measured against its real 91 suites, and the fit report says it holds 36.

The old numbers on a project's concourse (`food`, `shops`, `restrooms`) are still read from saved files and no longer place anything.

### Two bands on every concourse

Each walkway behind a tier has a band of rooms against the outer wall, up to 4.2 m deep, and a band set back under the seating rake wherever there is 2.6 m of headroom, up to 12 m deep. Between them is the route, never narrower than 1.8 m or 30% of the walkway. Toilets, accessible toilets, Changing Places and first aid go to the outer wall first; food, drink and shops face the crowd from under the seats. Rooms under the seats keep 1.5 m clear of every vomitory mouth.

Widths are measured on plan in true metres. In a surveyed venue the measured wall can stand a metre behind the rows, and then the route itself moves under the seats, 3 m wide, with rooms on one or both sides of it.

A room keeps its floor area in a shallow band and grows longer; a counter keeps its length. A walkway with no seats over it takes rooms at ground level as pavilions, which is how a single-tier ground is fitted out. Corners take rooms where they are rounded or cut.

### Stairs, lifts, escalators and ramps

Vertical circulation goes in first, as shafts in the same place on every raised level of a stand. Stairs are sized from the seats above ground: 66 people a metre a minute for eight minutes on the Green Guide, or the open-air stair width of the International Building Code. Every stand with people above ground gets a lift and a stair. Lifts and escalators beyond that come from the survey and are shared between stands by the seats each one lifts. Shafts take no more than half of a stand's outer wall, so toilets keep a place on it; stairs a stand cannot hold are owed by the stands and corners beside it. A ground all on one level is asked for no lifts.

The floor slab is cut where a stair, ramp or escalator passes through it.

### Rooms

Each level takes a share of every line of the programme in proportion to the seats it serves. The fan shop (30 m of front at most), the production kitchen, a first aid room on every level and a Changing Places toilet choose their places first. Where a level is too short for everything, every kind gives up the same share. A club concourse counts its own floor as lounge and gives a third of its frontage under the seats to lounge rooms.

A small ground asks for a smaller shop or kitchen than the catalogue's smallest and gets it, down to half that size.

### Suites, press and broadcast

The suite level keeps the suites the layout counted. On the touchline stand with the most spare frontage, the commentary positions sit on the halfway line with the main cameras on the balcony in front of them, the press box on one side and the control room and studios on the other. A room the main stand cannot hold goes to the stand that holds most of it, the other touchline first. What is left at each end of a suite level becomes a lounge, with a pantry where there is room.

A ground with no suite level on a touchline has a press and broadcast cabin behind the last row of its larger touchline stand, a step above it and under the roof trusses if the stand is roofed. Its camera deck is open, on the halfway line, with the commentary positions and press on one side and the control room and studios on the other.

The main camera's angle is checked against the rule it is built for: 12 to 15 degrees down to the centre spot for UEFA, 19 to 25 degrees to the near sideline for the NFL. The Broadcast viewpoint stands at that camera.

### What does not fit

Nothing is squeezed in and nothing overlaps. `Layout.interiors.fit` lists every kind of module with what the brief wanted and what was placed, and the Concourses panel shows the ones that fall short. The only warning the generator raises is a stand whose raised levels cannot hold one shaft.

All 25 pre-built stadiums solve with no warning and the same suites as before. They have the same seats less those over the mouths of some tunnels, which were opened up until a person can stand in them (see [Tunnels](#tunnels)). Each has concession stands, bars, women's and men's toilets, accessible toilets, first aid, a fan shop, a kitchen, commentary positions and a camera platform. What they are short of, as of this version:

- **Concessions and bars.** Most hold 70 to 90% of the points of sale and bar counter the brief asks for. The Rose Bowl, Exchange Hall and Liberty Bowl hold a third to 60%.
- **Fan shops.** The larger stadiums have one shop of up to 360 m² where the brief asks for 500 to 2,200 m²; the small grounds have the shop they ask for. The benchmark comes from six venues.
- **Stairs.** Liberty Bowl holds 38 of 70 stair channels, Arrowhead 20 of 52 (it has eight ramps as well), Capital Ground 56 of 69.
- **Escalators.** About half of what the survey gives on most large stadiums, and none on Alton Field, Courtside, Exchange Hall and the Rose Bowl.
- **Suites on built venues.** One suite level is modelled in most. Arrowhead holds 36 of 91 suites, Hard Rock 32 of 195, SoFi 34 of 260, Mercedes-Benz 32 of 180, Tottenham 36 of 70. Crypto.com Arena is the exception: it has three floors of suites, 161 of 162, on the corners as well as the sides.
- **Press boxes.** Arrowhead and SoFi have no press box, and Hard Rock and Mercedes-Benz a token one, because suites fill every stand. Courtside's touchline stand is 22 m long, which leaves no room for a control room or press box beside the cameras.
- **Camera angles.** Ten stadiums on European codes look down 4 to 11 degrees where UEFA asks for 12 to 15; Tottenham at 14.0 is inside. Of the American ones, Liberty Bowl, The Foundry, Courtside, Exchange Hall, Hard Rock and SoFi are inside 19 to 25 degrees; the rest are between 14 and 19.

### Drawing

`src/geometry/interiors.ts` draws each module in its own frame, so one drawing serves a straight stand and a curved corner. Concession stands and bars have counters with a lowered length for a wheelchair user, toilets and service rooms have signs and doors that open (see [Team level](team-level.md#doors)), shops have glazed fronts, stairs and ramps hang below the floor they leave, and lifts and escalators stand in their shafts. On the suite level and in the cabin, lounges, commentary desks, the control room, studios and the press box's stepped desks are drawn behind the glass.

`src/geometry/concourse.ts` draws the walkway itself as a room. The lengths of wall between rooms are built with a dado, pour joints or murals; the floor has a border, joints, terrazzo strips or paving; the ceiling carries beams at the columns, a duct, a cable tray, a sprinkler main and lights, or a grid of tiles; and signs hang over the route every 24 m or so. Each vomitory has its section number over it and each way in has its gate's name.

A stadium holds only the concourses near the camera in full. They are the largest part of the model, 42 MB on average and over 100 MB in the largest grounds, and almost out of sight from outside. `concourse(ctx, deck, true)` is how one looks from there: the same drawing at its lowest detail, less every face under 20 cm wide or 1.2 m long (`Surface.slight`), at about a seventh of the size. `StadiumModel.stream` swaps one for the other as the camera moves. A concourse loads when a metre of it covers 9 pixels of the screen and is freed when that falls below 6 (`detailAt`), so a longer lens or a larger picture loads it from farther away. The rooms are drawn in a worker (`src/workers/rooms.worker.ts`), nearest first and two at a time, so the frames keep coming while the camera moves. The worker keeps the last design it was sent, and `src/geometry/transfer.ts` moves the finished arrays back to the page without copying them. A camera that jumps waits only for the rooms within about 15 m of it, which are drawn on the page. So are those within 15 m when an edit changes them: the others show their outlines until the worker is done. Where there is no worker, or it fails, every concourse is drawn on the page a few milliseconds at a time (`drawing`). The outline shows what is in the rooms as well as their walls, so Cutaway and the exploded view go by distance too. An export never streams. The tunnels are small beside the rooms and show from the bowl, so they are always held.

Everything lettered is one image. `src/geometry/signage.ts` lays out every sign, menu board, mural, poster and map a venue needs on one sheet (`signLayout`, which needs no canvas and is what the tests use) and paints it (`signAtlas`). The model draws the lot as a single part, so a concourse with two hundred signs costs one draw call.

A concourse is taller than its rooms. Rooms are 3.4 m at most. The route is as tall as the back of its tier and the floor above leave it, up to twice the height of its rooms or the height a brief gives, and never more than 1.3 times its own width, which would make it a slot. The wall over the rooms has a strip of window on the outer side and banners under the seats, a way in has glass over its doors, and lights hang down to a storey above the floor. Main concourses of the larger grounds come out at 4.5 to 6.8 m.

Nothing behind a surveyed stand rises past the wall measured for it, so a ceiling there stops under the lowest point of that wall.

The main aisle follows the outer wall. Where the tier leaves room for a second aisle behind the concessions, the public floor continues under the seating to the [block entrances](#tunnels). Streaming measures distance to both aisles.

A surveyed outline stores a direction at each point that can lean up to 20° from square to the wall. A frame on such an outline takes its facing from the wall itself, or boxes turn against the wall and signs sink into it.

The ceiling is drawn at its lit colour on a part the scene's lights do not touch. The sky light reaches a surface that faces down at about a quarter of its colour, which turned every ceiling black.

### Tests

`src/tests/fitout.test.ts` checks every pre-built stadium: no warnings, rooms inside their walkway and clear of each other and of the vomitories, a route at least 1.8 m wide, the same shafts on every raised level, press and broadcast on the halfway line, the cabin where there is no suite level, the briefs of the built venues, a project saved before it had a brief, and that the drawings build finite geometry inside the building.

`src/tests/character.test.ts` checks the looks: each of the seven parses as something a project can save, each named place is on the stand and level it is given, no room or shaft covers a way in, every name has a sign inside the sheet and no two signs share part of it, vomitories number by the hundred or in one run, and the concourse draws its walls, ceiling and signs as finite geometry at both levels of detail. It also checks heights (rooms a storey tall, the route no lower than a room and clear of the floor above) and the open concourses: at the top of the lowest tier on every stand, one level all the way round, nothing but suites between the route and the bowl, and walked along the rail on the tour.

## The character of a venue

The generator gives a ground the right rooms. What makes Hard Rock Stadium look like itself and not like Arrowhead is a `Look` (`src/interiors/look.ts`): ten colours, the kind of ceiling, wall, floor and wall graphics, how the ways in are named, what a block of seats is called and how it is numbered, the names over the stands and bars, and up to 24 named places.

Two parts of a look change the building and not only its finishes. `height` is the height of the main concourse where the building has room for it. `overlook` puts the main concourse at the top of the lowest tier, open to the bowl over the back row.

A look is optional at every point. `lookFor` fills what is missing from the tradition (American or European wording and prices) and the venue's colour, so a new project has a full look without setting anything.

### The seven surveyed venues

`src/interiors/character.ts` holds a look for each venue built from a survey. It is found from the survey a project was built from and not stored in the project, so a project saved before this existed gets it too. A project that sets `interiors.look` uses its own.

| Venue | Walls, floor and ceiling | Named places |
| --- | --- | --- |
| Arrowhead Stadium | Bare concrete, framed art, open to the sky on the top level | Hall of Honor, Kingdom Club, Founder's Club, North Club, Tower Club, Foolish Club, The Huddle |
| Hard Rock Stadium | Painted, street-art murals, gates named by the compass | The Nine, 72 Club, North Sideline Club, four Corner Terraces, four Corner Clubs, four Party Terraces |
| Tottenham Hotspur Stadium | Bare concrete, polished floor, timber counters, numbered entrances | Goal Line Bar, The Market Place, Taproom, The Shelf, The White Hart, The Dispensary, The H Club |
| SoFi Stadium | Open to the bowl, glass guards and no outer wall, open kitchens, numbered entries | Two Executive Clubs, Beach House, The Equipment Room |
| Rose Bowl | Bare concrete, paving, open sky, tunnels numbered in one run, lettered gates | Field Club, Loge Lounge |
| Mercedes-Benz Stadium | Open to the bowl at the ends and corners, painted, framed art, dark ceiling, fan-first prices | Biergarten, 100 Yard Club, two Red Zone Bars |
| Crypto.com Arena | Terrazzo, finished ceiling, aisles numbered with a letter for the level | City View Terrace, Brew House, team store |

A named place goes in before the programme is spread, on the stand and level it has in the building, and counts toward the programme (a museum does not). Where the wall is broken up by vomitories or ways in it is built smaller than the real room, down to a quarter of the module's smallest size. The Goal Line Bar is 32 m long here and 65 m in the building.

### A concourse open to the bowl

At SoFi Stadium and Mercedes-Benz Stadium the main concourse looks into the bowl. The generator builds that as a floor at the top of the lowest tier, from behind its back row to the outer wall, and not as a walled route at the level of the tier's tunnels.

- The inner edge is a glass guard with a ledge for a drink, standing tables behind it, and a board over the head of each block of seats with its number.
- Rooms stand on the outer wall only. The floor above covers the route in front of them, and that strip has the ceiling, lights and hung signs. The rest of the floor is under the tiers above, with their columns coming down through it.
- Carts stand out on the floor. They are furniture and the programme does not count them.
- Where a stand has suites behind its lowest tier, as the two long sides of Mercedes-Benz Stadium do here, the suites stand between the concourse and the bowl and the inner edge is their back wall.
- The lowest tier keeps its openings below the concourse, with a guest services desk at the back. The visit stays on the overlook. **Tunnels and stairs** visits the connected upper levels.

The seats, the rooms that fit and the warnings are the same as with a walled concourse.

### Where the looks come from

Two files hold what was found, each fact with its page and the words it rests on: `docs/research/interiors/character-a.json` (Arrowhead, Hard Rock, SoFi, Mercedes-Benz; 287 facts) and `character-b.json` (Tottenham, Rose Bowl, Crypto.com; 365 facts).

| | |
| --- | --- |
| From a source | The names of clubs, bars and stands; which side and level most of them are on; how gates and sections are named and numbered; team colours; the materials named in architects' and builders' accounts |
| Estimates | Every colour that is not a team colour; the sizes of named places, which sources give in guests or square metres and seldom both |
| Not sourced | The side of the Biergarten at Mercedes-Benz; the Mercedes-Benz menu beyond the $2 soft drink, which is from memory of the 2017 announcement |
| Left out | Sponsors' names. A stand is named for what it sells and a club for its own name, with the sponsor dropped |

### What it does not do

1. No source gave a concourse height for any of the seven, so each is as tall as the model's own structure leaves it. The floors of the model are 7 to 17 m apart, further than in the buildings, which have levels between that the model does not.
2. An open concourse is 27 to 47 m from the back row to the outer wall, because the model keeps its rooms on the outer wall. The real ones are not that deep.
3. Nothing below the lowest tier is drawn, so field-level clubs (The Nine, the 72 Club, the Field Club) sit on the lowest concourse. At Mercedes-Benz Stadium the suites behind the lowest tier are where the preset has always had them, and the building has its suites higher up.
4. Tottenham's south atrium, the spiral ramps at Hard Rock and Arrowhead, and SoFi's canopy over the concourse are missing. So is any real venue's players' tunnel: each has the generated one, in the place and at the size the generator gives it.
5. No source gave a concourse width or a ceiling finish for any of the seven. Those come from the generator and the look's best reading of photographs described in the sources.
6. The suite level and the press cabin still use one look for every venue.

## How the interiors differ from one venue to the next

Every venue used to share one tunnel, one stair, one counter and one lounge. A look now also picks how these are built.

| Part | Kinds |
| --- | --- |
| Tunnels | Precast, Arched, Canted, Hoops, Timber, Tiled, Steel, Mural |
| Stairs, escalators and lifts | Concrete, Core, Steel, Glass, Curved, Brick |
| Walls | Painted, Concrete, Open, Brick, Tile, Timber, Metal |
| Floors | Concrete, Polished, Terrazzo, Paving, Checker, Timber, Lanes, Route |
| Ceilings | Exposed, Finished, Open, Baffles, Vaulted, Panels |
| Lights | Linear, Pendants, Rings, Zigzag, Bulkheads |
| Frames | None, Portals, Arches, Fins, Struts |
| Clubs, bars and suites | Classic, Modern, Loft, Coastal |

`characterOf` in `src/interiors/character.ts` decides, from the general to the particular: what suits the architecture (`suited` in `src/interiors/houses.ts`), then what is known of a surveyed venue, then what the designer chose under **Concourses, Finishes**. The 18 invented venues each have a set of their own, and a test holds them to it. These sets are design choices and not research. So are the finishes of the tunnels and stairs of the seven real venues, apart from what the table above credits to a source.

### Tunnels

The **Covered length** in **Tunnels and stairs** runs from the block doorway to the point where the roof of the passage ends between the rows. The approach from the shops and the open landing between the seats are separate parts of the walk. The first tread at the landing stays open to either side, so the visitor can turn into the row.

Previously the generator enclosed the entire distance from the main aisle to the seating opening. Moving the outer wall away from the pitch could add tens of metres to a lower-tier tunnel. Now `seatingGallery` in `src/engine/circulation.ts` fits a cross aisle after the rooms and stairs have been placed. It looks at least two treads behind the opening for enough headroom under the rake, allowing up to 3.2 m for the hall. It checks for 2.4 m of clear floor behind the rooms, breaks the aisle at deep rooms and the players' stair, and keeps the direct route on tiers too tight to fit the extra aisle. These are working dimensions for the model.

`src/geometry/gallery.ts` connects the two aisles through wide openings between the rooms. Its floor and ceiling also set the openings through surveyed structures such as Arrowhead's press tower. On a curve the doorway follows the arc at the last row of the seating cut, while the opening between shops follows the original room layout. `src/geometry/tunnels.ts` draws the short lined passage, its fittings and the open landing. The precast finish takes its row and seat numbers from the actual seat spans to either side.

At Tottenham, the [Level 1 map](https://eventshospitality.co.uk/wp-content/uploads/2022/05/Tottenham-Hotspur-Stadium-Map.pdf#page=2) shows the public concourse alongside the North Stand blocks. [Populous's wayfinding photograph](https://populous.com/uploads/2020/09/POPULOUS_THFC_Media-Kit_Digital.pdf#page=14) shows pale walls, small direction signs and metal handrails at a seating entrance. The preset uses those cues. The map and photograph give no measured length for the North Stand passage. Its roughly 4 m of cover and its seat numbers come from the generated tier.

Where the roof ends, the passage ends. The lining, the wall handrails and the floor finish stop at that line. Beyond it the walk is an open landing between the seats: the seating slab's own concrete underfoot, the stepped ends of the rows to either side, and a slim steel guard on the rake that leaves the seats in view. `portals` in `src/geometry/bowl.ts` draws those sides and guards. The tour walks on from the roof edge to the first open row and stops 0.9 m short of the seats in front.

The first row that spans an opening has a flat underside over it, set by `portalSoffit` in `src/engine/layout.ts`. It used to carry on the slope of the row below, which only exists to either side of the opening. Across the 25 presets this raised the ceiling at the end of 454 of 490 passages, by 0.35 m at the median, and lowered none. Tottenham's North Stand exit went from 1.97 m to 2.27 m. Seat counts and passage lengths did not change.

An opening runs down as many rows as it takes to leave 1.9 m under the rows behind it. It used to be set from the nominal rise of a row, which left as little as 1.5 m where the rake came out shallow. The rows given up are 0.1 to 0.5% of the seats, so a project saved earlier opens with slightly fewer. The 1.9 m is a working figure, a little under the 2.03 m (80 in) the International Building Code asks for. A walkway across a stand, and the beam under it, stop at each side of an opening.

### Food, drink and shops

`src/geometry/food.ts` fits out a stand from the name over its counter. `cuisineOf` finds one of fourteen kitchens in the name, and each has its own counter, wall, fascia and equipment: a brick oven, a smoker, a flat-top, an espresso bar, ice, steamers. A named place can also be a **Market**, which people walk through, or a **Carvery**, a buffet with tables round it. Clubs have a buffet on one side of the door and a bar on the other.

### The team's rooms

`src/geometry/players.ts` draws a home dressing room and a press conference room. Every venue is given both on its ground floor where there is space. No source gives their place or size for any of these venues, so 100 and 80 m² and their places at the ends of the longest stand are assumed.

### The players' tunnel

`src/geometry/walkout.ts` draws the teams' way to the field. Most venues have the teams' rooms at field level, and the way runs flat from there: `docs/team-level.md` covers that, and the choice of position, field entrance and passage. At a ground too low for it, the way leaves through the concourse wall of the stand with the dressing room, goes down flights of steps, and comes out under the lowest tier through an opening of its own, 3.4 m wide, cut down through the rows until 2.35 m is left under them. `teamsOut` in `src/engine/layout.ts` places it in a block with no public tunnel, or beside one when every block has one. The passage has eight finishes, and `src/geometry/mouths.ts` draws the eight field entrances. All of these sizes, the 0.17 m risers and 0.3 m treads and the 1.5 m landings are working figures; no source gives them for any venue.

21 of the 25 pre-built stadiums have one. Cedar Green's lowest tier is too shallow to stand in. Ridge High's and Willow Track's open pavilions have none. Every block of the Rose Bowl already has a public tunnel and none is wide enough to go beside. The rows over the opening cost 36 to 83 seats a venue, and a project saved before the tunnel opens with that many fewer. **Concourses, Players' tunnel** turns it off and gives them back. No wheelchair space is lost.

### Frames and rooms

A raker that would cross a room under the seats at head height moves to the nearest wall between rooms, or to the walls of a room split into three, five or more equal parts if it is longer than 1.6 bays. Where that leaves two frames more than 1.7 bays apart, another stands between them, at a room wall if it can be and anywhere if the gap is over 2.2 bays. The widest gap left is about 2.4 bays, at Hard Rock.

Where a raker still passes over a concourse it is cut back to a shallower beam, never less than a fifth of its depth, so its underside stays at the ceiling. The beam along under the tier rises into the slab there or is left out. Diagonal braces and the beam back to the outer wall are left out where they would cross a concourse below its ceiling. The heights of the rooms under the seats follow the stepped underside of the rows, which is lowest at the front of each row.

### Tours

`planTours` in `src/render/tours.ts` offers the visit and up to four shorter tours: **Food and drink**, **Tunnels and stairs**, **Clubs and suites**, and **With the team**, which goes from the dressing room down the players' tunnel and out onto the field, then to the press conference room. Stops come from the rooms the design has, so a venue with no club has no club stop, and a ground with no enclosed concourse has only the visit. On a tall, narrow screen a stop before a counter walks up to it from one end, because looking straight at it would show only the middle.

### What it costs to draw

The rooms hold about three times the triangles they did, 0.1 to 1.2 million a venue. Half of those faces are under 12 cm across. `Surface.finish(true)` puts them last in each mesh and `StadiumModel.lod` leaves them out beyond 90 m, where one is about a pixel wide. Exports and scale drawings keep them all.

## What comes next

1. More than one suite level, so the built venues can hold the suites they have.
2. A press tribune in the seating bowl, which is where most European stadiums seat the written press.
3. Plan and section drawings of the fitted levels.
4. Loge boxes, kiosks and island bars, which are in the catalogue and not yet placed.
